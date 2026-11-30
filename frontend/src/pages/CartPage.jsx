import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API } from '../services/api';
import { useStore } from '../context/StoreContext';
import { formatIDR, resolveAssetUrl } from '../config/constants';

export default function CartPage() {
  const navigate = useNavigate();
  const {
    t,
    isAuthenticated,
    cartTotals,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    setVoucher,
    clearVoucher,
    openAuthModal,
    confirmDialog,
    showToast,
  } = useStore();

  const { items, itemCount, subtotal, voucher, discountAmount, totalAfterDiscount } = cartTotals;
  const [voucherInput, setVoucherInput] = useState(voucher?.code || '');

  useEffect(() => {
    document.title = t.pageTitles.cart;
  }, [t.pageTitles.cart]);

  useEffect(() => {
    setVoucherInput(voucher?.code || '');
  }, [voucher?.code]);

  const handleApplyVoucher = async () => {
    const code = voucherInput.trim();
    if (!code) {
      showToast(t.cart.voucherEmptyToast, 'warning');
      return;
    }

    try {
      const validated = await API.catalog.validateVoucher(code, subtotal);
      setVoucher(validated);
      showToast(t.cart.voucherAppliedToast(validated.code), 'success');
    } catch (err) {
      showToast(err.message || t.cart.voucherInvalidToast, 'error');
    }
  };

  const handleClearCart = async () => {
    const ok = await confirmDialog({
      title: t.cart.clearConfirmTitle,
      message: t.cart.clearConfirmMsg,
      confirmText: t.cart.clearConfirmOk,
      cancelText: t.cart.clearConfirmCancel,
    });
    if (ok) {
      clearCart();
      showToast(t.cart.clearedToast, 'info');
    }
  };

  const handleProceedCheckout = () => {
    if (items.length === 0) {
      showToast(t.cart.emptyBagToast, 'warning');
      return;
    }
    if (!isAuthenticated) {
      showToast(t.pdp.signInCheckoutToast, 'info');
      openAuthModal('login', '/checkout');
      return;
    }
    navigate('/checkout');
  };

  return (
    <main className="cart-wrapper">
      <div className="cart-page-header">
        <div className="guided-flow-steps">
          <span className="flow-step active">{t.cart.step1}</span>
          <span className="flow-sep">&rarr;</span>
          <span className="flow-step">{t.cart.step2}</span>
          <span className="flow-sep">&rarr;</span>
          <span className="flow-step">{t.cart.step3}</span>
        </div>
        <h1 className="section-title" style={{ marginBottom: 10 }}>
          {t.cart.title}
        </h1>
        <p style={{ fontSize: 14, color: '#666' }}>{t.cart.subtitle}</p>
      </div>

      <div className="cart-layout">
        {items.length === 0 ? (
          <div className="empty-cart-box">
            <h2 style={{ fontWeight: 300, marginBottom: 10 }}>{t.cart.emptyTitle}</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 26 }}>{t.cart.emptyCopy}</p>
            <Link to="/#catalog" className="btn-solid-full" style={{ maxWidth: 260 }}>
              {t.cart.startShopping}
            </Link>
          </div>
        ) : (
          <>
            <div className="cart-items-panel">
              <table className="cart-table">
                <thead>
                  <tr>
                    <th>{t.cart.colProduct}</th>
                    <th>{t.cart.colPrice}</th>
                    <th>{t.cart.colQty}</th>
                    <th>{t.cart.colSubtotal}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const lineTotal = Number(item.price) * Number(item.quantity);
                    const detailPath = `/product/${encodeURIComponent(item.slug || item.id)}`;

                    return (
                      <tr key={item.cartKey}>
                        <td>
                          <div className="cart-product-cell">
                            <Link to={detailPath}>
                              <img src={resolveAssetUrl(item.image)} alt={item.name} />
                            </Link>
                            <div>
                              <Link to={detailPath} className="cart-prod-title">
                                {item.name}
                              </Link>
                              <div className="cart-prod-meta">
                                {t.cart.sizeLabel}: <strong>{item.size}</strong>
                              </div>
                              <div className="cart-prod-meta">SKU: {item.sku}</div>
                            </div>
                          </div>
                        </td>
                        <td data-label={t.cart.colPrice}>{formatIDR(item.price)}</td>
                        <td data-label={t.cart.colQty}>
                          <div className="cart-qty-box">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.cartKey, item.quantity - 1)}
                            >
                              &minus;
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.cartKey, item.quantity + 1)}
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td data-label={t.cart.colSubtotal}>
                          <strong>{formatIDR(lineTotal)}</strong>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="cart-remove-btn"
                            onClick={() => removeFromCart(item.cartKey)}
                          >
                            {t.cart.remove}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="cart-panel-footer">
                <Link to="/#catalog" className="text-link-muted">
                  {t.cart.continueShopping}
                </Link>
                <button type="button" className="text-link-muted" onClick={handleClearCart}>
                  {t.cart.clearCart}
                </button>
              </div>
            </div>

            <aside className="cart-summary-panel">
              <h3 className="summary-panel-title">{t.cart.summaryTitle(itemCount)}</h3>

              <div className="voucher-box">
                <label
                  htmlFor="voucherInput"
                  style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 8 }}
                >
                  {t.cart.voucherLabel}
                </label>
                <div className="voucher-input-row">
                  <input
                    type="text"
                    id="voucherInput"
                    placeholder={t.cart.voucherPlaceholder}
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="voucher-apply-btn"
                    onClick={handleApplyVoucher}
                  >
                    {t.cart.voucherApply}
                  </button>
                </div>
                <div className="voucher-hints">
                  {t.cart.voucherHintPrefix}{' '}
                  <code onClick={() => setVoucherInput('KAINEA10')}>KAINEA10</code> (10%){' '}
                  {t.cart.voucherHintOr}{' '}
                  <code onClick={() => setVoucherInput('NUSANTARA100')}>NUSANTARA100</code>{' '}
                  {t.cart.voucherHint100k}
                </div>
                {voucher && (
                  <div className="applied-voucher-pill">
                    <span>{t.cart.voucherActive(voucher.code, formatIDR(discountAmount))}</span>
                    <button
                      type="button"
                      onClick={() => {
                        clearVoucher();
                        setVoucherInput('');
                        showToast(t.cart.voucherRemovedToast, 'info');
                      }}
                    >
                      {t.cart.voucherCancel}
                    </button>
                  </div>
                )}
              </div>

              <div className="summary-line">
                <span>{t.cart.subtotalLabel}</span>
                <span>{formatIDR(subtotal)}</span>
              </div>
              {discountAmount > 0 && voucher && (
                <div className="summary-line discount">
                  <span>{t.cart.discountLabel(voucher.code)}</span>
                  <span>-{formatIDR(discountAmount)}</span>
                </div>
              )}
              <div className="summary-line">
                <span>{t.cart.shippingLabel}</span>
                <span>{t.cart.shippingCalc}</span>
              </div>

              <div className="summary-line grand">
                <span>{t.cart.grandTotalLabel}</span>
                <span>{formatIDR(totalAfterDiscount)}</span>
              </div>

              <p className="summary-note">{t.cart.verifyNote}</p>

              <button
                type="button"
                className="btn-solid-full"
                onClick={handleProceedCheckout}
              >
                {t.cart.proceedBtn}
              </button>
            </aside>
          </>
        )}
      </div>
    </main>
  );
}
