import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API, createIdempotencyKey } from '../services/api';
import { useStore } from '../context/StoreContext';
import { formatIDR, resolveAssetUrl } from '../config/constants';
import BrandText from '../components/BrandText';

const COURIERS = [
  { name: 'JNE Reguler', cost: 15000 },
  { name: 'SiCepat BEST', cost: 20000 },
  { name: 'GoSend Same Day', cost: 40000 },
];

export default function CheckoutPage() {
  const navigate = useNavigate();
  const {
    t,
    user,
    isAuthenticated,
    updateUser,
    cartTotals,
    clearCart,
    voucher,
    triggerRetentionPromo,
    openSnapPayment,
    openTracker,
    showToast,
  } = useStore();

  const [deliveryMethod, setDeliveryMethod] = useState('Delivery');
  const [courier, setCourier] = useState(COURIERS[0].name);
  const [shippingCost, setShippingCost] = useState(COURIERS[0].cost);
  const [paymentMethod, setPaymentMethod] = useState('QRIS');

  const [recipientName, setRecipientName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [postalCode, setPostalCode] = useState(user?.postalCode || '');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);

  // Per-intent Checkout Idempotency-Key: stays identical on double-submit/network retry,
  // and resets cleanly whenever the user edits checkout parameters.
  const checkoutIdempotencyKeyRef = useRef(null);

  useEffect(() => {
    document.title = t.pageTitles.checkout;
  }, [t.pageTitles.checkout]);

  useEffect(() => {
    checkoutIdempotencyKeyRef.current = null;
  }, [
    cartTotals.items,
    voucher?.code,
    deliveryMethod,
    courier,
    paymentMethod,
    recipientName,
    phone,
    address,
    city,
    postalCode,
    notes,
  ]);

  useEffect(() => {
    if (!isAuthenticated) {
      showToast(t.checkout.signInWarn, 'warning');
      navigate('/cart', { replace: true });
      return;
    }

    if (cartTotals.items.length === 0 && !completedOrder && !submitting) {
      navigate('/cart', { replace: true });
      return;
    }

    API.auth
      .me()
      .then((fresh) => {
        updateUser(fresh);
        setRecipientName((prev) => prev || fresh.name || '');
        setPhone((prev) => prev || fresh.phone || '');
        setAddress((prev) => prev || fresh.address || '');
        setCity((prev) => prev || fresh.city || '');
        setPostalCode((prev) => prev || fresh.postalCode || '');
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const { items, subtotal, discountAmount, totalAfterDiscount } = cartTotals;
  const effectiveShipping = deliveryMethod === 'Pickup' ? 0 : shippingCost;
  const grandTotal = totalAfterDiscount + effectiveShipping;

  const handleCourierChange = (e) => {
    const chosen = COURIERS.find((c) => c.name === e.target.value) || COURIERS[0];
    setCourier(chosen.name);
    setShippingCost(chosen.cost);
  };

  const handleExitCheckout = (e) => {
    if (!voucher) {
      e.preventDefault();
      const shown = triggerRetentionPromo({
        forceIfNoVoucher: true,
        onDismissCallback: () => navigate('/cart'),
      });
      if (!shown) navigate('/cart');
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (deliveryMethod === 'Delivery' && !address.trim()) {
      showToast(t.checkout.addressWarn, 'warning');
      return;
    }

    if (!checkoutIdempotencyKeyRef.current) {
      checkoutIdempotencyKeyRef.current = createIdempotencyKey('checkout');
    }
    const idemKey = checkoutIdempotencyKeyRef.current;

    setSubmitting(true);
    try {
      const createdOrder = await API.orders.checkout(
        {
          cartItems: items,
          recipientName: recipientName.trim(),
          recipientEmail: user?.email || '',
          phone: phone.trim(),
          deliveryMethod,
          shippingAddress: address.trim(),
          shippingCity: city.trim(),
          shippingPostalCode: postalCode.trim(),
          courier: deliveryMethod === 'Delivery' ? courier : 'Pickup',
          shippingCost: effectiveShipping,
          voucherCode: voucher?.code || null,
          paymentMethod,
          simulateInstantPayment: false,
          notes: notes.trim(),
        },
        idemKey
      );

      clearCart();
      checkoutIdempotencyKeyRef.current = null;

      const showReceipt = (finalOrder) => {
        setCompletedOrder(finalOrder);
        setSubmitting(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };

      openSnapPayment(createdOrder.id, {
        orderSnapshot: createdOrder,
        onSuccess: (settledOrder) => showReceipt(settledOrder),
        onPending: (pendingOrder) => showReceipt(pendingOrder),
        onError: (failedOrder) => showReceipt(failedOrder),
        onClose: () => showReceipt(createdOrder),
      });
    } catch (err) {
      showToast(err.message || t.checkout.orderFailed, 'error');
      setSubmitting(false);
    }
  };

  const isPaid = completedOrder?.paymentStatus === 'Paid';

  return (
    <main className="checkout-wrapper">
      <div className="checkout-header">
        <div className="guided-flow-steps">
          <Link to="/cart" className="flow-step done">
            {t.checkout.step1Done}
          </Link>
          <span className="flow-sep">&rarr;</span>
          <span className={`flow-step ${!completedOrder ? 'active' : 'done'}`}>
            {t.checkout.step2}
          </span>
          <span className="flow-sep">&rarr;</span>
          <span className={`flow-step ${completedOrder ? 'active' : ''}`}>
            {t.checkout.step3}
          </span>
        </div>
        <h1 className="section-title" style={{ marginBottom: 10 }}>
          {t.checkout.title}
        </h1>
        <p style={{ fontSize: 14, color: '#666' }}>{t.checkout.subtitle}</p>
      </div>

      {completedOrder ? (
        <div className="order-success-card">
          <div className="success-check-badge">{isPaid ? '✓' : '•'}</div>
          <p className="section-eyebrow">
            {isPaid ? t.checkout.receiptVerified : t.checkout.receiptPending}
          </p>
          <h2
            style={{
              fontWeight: 300,
              fontSize: 24,
              textTransform: 'uppercase',
              letterSpacing: 1.5,
              marginBottom: 10,
            }}
          >
            {t.checkout.thankYou(completedOrder.recipientName)}
          </h2>
          <p
            className="justify-copy"
            style={{ color: '#666', fontSize: 13, maxWidth: 520, margin: '0 auto' }}
          >
            {t.checkout.receiptRefLead} <strong>{completedOrder.orderNumber}</strong>{' '}
            <BrandText text={t.checkout.receiptRefMid} />{' '}
            {isPaid ? t.checkout.receiptPaidTail : t.checkout.receiptUnpaidTail}
          </p>

          <div className="receipt-meta-grid">
            <div>
              <span
                style={{
                  color: '#888',
                  fontSize: 11,
                  textTransform: 'uppercase',
                  display: 'block',
                }}
              >
                {t.checkout.metaOrderNo}
              </span>
              <strong>{completedOrder.orderNumber}</strong>
            </div>
            <div>
              <span
                style={{
                  color: '#888',
                  fontSize: 11,
                  textTransform: 'uppercase',
                  display: 'block',
                }}
              >
                {t.checkout.metaTotal}
              </span>
              <strong>{formatIDR(completedOrder.grandTotal)}</strong>
            </div>
            <div>
              <span
                style={{
                  color: '#888',
                  fontSize: 11,
                  textTransform: 'uppercase',
                  display: 'block',
                }}
              >
                {t.checkout.metaPayStatus}
              </span>
              <strong>
                {t.statuses.payment[completedOrder.paymentStatus] || completedOrder.paymentStatus} (
                {completedOrder.paymentMethod})
              </strong>
            </div>
            <div>
              <span
                style={{
                  color: '#888',
                  fontSize: 11,
                  textTransform: 'uppercase',
                  display: 'block',
                }}
              >
                {t.checkout.metaShipStatus}
              </span>
              <strong>
                {t.statuses.shipping[completedOrder.shippingStatus] ||
                  completedOrder.shippingStatus}{' '}
                ({completedOrder.courier})
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-solid-full"
              style={{ maxWidth: 290 }}
              onClick={() => openTracker(completedOrder.orderNumber)}
            >
              {t.checkout.trackBtn}
            </button>
            <Link
              to="/account?tab=orders"
              className="btn-outline-dark"
              style={{ maxWidth: 230 }}
            >
              {t.checkout.viewAccountBtn}
            </Link>
          </div>
        </div>
      ) : (
        items.length > 0 && (
          <form className="checkout-grid" onSubmit={handlePlaceOrder}>
            <div className="checkout-left">
              {/* Step 1: Recipient & Delivery Method */}
              <section className="checkout-step-card">
                <h2 className="step-card-title">{t.checkout.card1Title}</h2>

                <div className="choice-grid">
                  <button
                    type="button"
                    className={`choice-tile ${deliveryMethod === 'Delivery' ? 'active' : ''}`}
                    onClick={() => setDeliveryMethod('Delivery')}
                  >
                    <strong>{t.checkout.deliveryTileTitle}</strong>
                    <span>
                      <BrandText text={t.checkout.deliveryTileSub} />
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`choice-tile ${deliveryMethod === 'Pickup' ? 'active' : ''}`}
                    onClick={() => setDeliveryMethod('Pickup')}
                  >
                    <strong>{t.checkout.pickupTileTitle}</strong>
                    <span>{t.checkout.pickupTileSub}</span>
                  </button>
                </div>

                <div className="form-row-2">
                  <div className="form-group">
                    <label htmlFor="shipRecipientName">{t.checkout.recipientName}</label>
                    <input
                      type="text"
                      id="shipRecipientName"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="shipRecipientPhone">{t.checkout.recipientPhone}</label>
                    <input
                      type="tel"
                      id="shipRecipientPhone"
                      placeholder="0812xxxxxxxx"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {deliveryMethod === 'Delivery' ? (
                  <div>
                    <div className="form-group">
                      <label htmlFor="shipAddress">{t.checkout.fullAddress}</label>
                      <textarea
                        id="shipAddress"
                        rows={3}
                        placeholder={t.checkout.fullAddressPh}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>
                    <div className="form-row-2">
                      <div className="form-group">
                        <label htmlFor="shipCity">{t.checkout.city}</label>
                        <input
                          type="text"
                          id="shipCity"
                          placeholder={t.checkout.cityPh}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="shipPostalCode">{t.checkout.postalCode}</label>
                        <input
                          type="text"
                          id="shipPostalCode"
                          placeholder="12730"
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="shipCourierSelect">{t.checkout.courierLabel}</label>
                      <select
                        id="shipCourierSelect"
                        value={courier}
                        onChange={handleCourierChange}
                      >
                        {COURIERS.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name} — {formatIDR(c.cost)} ({t.checkout.couriers[c.name]})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="payment-instructions justify-copy">
                    <strong>
                      <BrandText text={t.checkout.pickupNoticeLead} />
                    </strong>{' '}
                    <BrandText text={t.checkout.pickupNoticeBody} />
                  </div>
                )}
              </section>

              {/* Step 2: Payment Channel Preference */}
              <section className="checkout-step-card">
                <h2 className="step-card-title">{t.checkout.card2Title}</h2>
                <p style={{ fontSize: 13.5, color: '#555', margin: '-8px 0 16px' }}>
                  {t.checkout.card2Sub}
                </p>

                <div className="choice-grid">
                  {t.checkout.payMethods.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      className={`choice-tile ${paymentMethod === ch.id ? 'active' : ''}`}
                      onClick={() => setPaymentMethod(ch.id)}
                    >
                      <strong>{ch.title}</strong>
                      <span>{ch.sub}</span>
                    </button>
                  ))}
                </div>

                <div className="payment-instructions justify-copy">
                  <strong>{t.checkout.reassureLead}</strong>{' '}
                  <BrandText text={t.checkout.reassureBody} />
                </div>

                <div className="form-group" style={{ marginTop: 16, marginBottom: 0 }}>
                  <label htmlFor="orderNotes">{t.checkout.notesLabel}</label>
                  <input
                    type="text"
                    id="orderNotes"
                    placeholder={t.checkout.notesPh}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </section>
            </div>

            {/* Right Column: Order Summary */}
            <aside className="checkout-summary-card">
              <h2 className="step-card-title">{t.checkout.summaryTitle}</h2>

              <div className="checkout-items-list">
                {items.map((item) => (
                  <div className="checkout-item-row" key={item.cartKey}>
                    <img src={resolveAssetUrl(item.image)} alt={item.name} />
                    <div className="checkout-item-meta">
                      <strong>{item.name}</strong>
                      <div>
                        {t.checkout.sizeLabel}: {item.size} &times; {item.quantity}
                      </div>
                      <div>{formatIDR(item.price * item.quantity)}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="summary-line">
                <span>{t.checkout.subtotal}</span>
                <span>{formatIDR(subtotal)}</span>
              </div>
              {discountAmount > 0 && voucher && (
                <div className="summary-line discount">
                  <span>{t.checkout.discount(voucher.code)}</span>
                  <span>-{formatIDR(discountAmount)}</span>
                </div>
              )}
              <div className="summary-line">
                <span>{t.checkout.shipping}</span>
                <span>
                  {effectiveShipping === 0 ? t.checkout.free : formatIDR(effectiveShipping)}
                </span>
              </div>

              <div className="summary-line grand">
                <span>{t.checkout.grandTotal}</span>
                <span>{formatIDR(grandTotal)}</span>
              </div>

              <button
                type="submit"
                className="btn-solid-full"
                disabled={submitting}
                style={{ marginTop: 18, padding: 16, fontSize: 13 }}
              >
                {submitting
                  ? t.checkout.openingGateway
                  : t.checkout.payNowBtn(formatIDR(grandTotal))}
              </button>
              <p style={{ fontSize: 11.5, color: '#666', textAlign: 'center', marginTop: 10 }}>
                {t.checkout.lockNote}
              </p>
              <Link
                to="/cart"
                onClick={handleExitCheckout}
                className="text-link-muted"
                style={{ display: 'block', textAlign: 'center', marginTop: 14 }}
              >
                {t.checkout.cancelBack}
              </Link>
            </aside>
          </form>
        )
      )}
    </main>
  );
}
