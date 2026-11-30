import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { API, createIdempotencyKey } from '../services/api';
import { useStore } from '../context/StoreContext';
import { formatIDR, formatDateID, resolveAssetUrl } from '../config/constants';
import ZaraCloseButton from '../components/ZaraCloseButton';
import { ZaraInlineLoader } from '../components/ZaraLoader';
import BrandText from '../components/BrandText';

function statusClass(status) {
  return `status-${String(status || '').toLowerCase()}`;
}

export default function AccountPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    lang,
    t,
    user,
    isAuthenticated,
    updateUser,
    clearSession,
    openSnapPayment,
    openTracker,
    confirmDialog,
    showToast,
  } = useStore();

  const activeTab = searchParams.get('tab') === 'profile' ? 'profile' : 'orders';

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  const [profName, setProfName] = useState(user?.name || '');
  const [profEmail, setProfEmail] = useState(user?.email || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');
  const [profCity, setProfCity] = useState(user?.city || '');
  const [profAddress, setProfAddress] = useState(user?.address || '');
  const [profPostal, setProfPostal] = useState(user?.postalCode || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const syncProfileFields = useCallback((u) => {
    if (!u) return;
    setProfName(u.name || '');
    setProfEmail(u.email || '');
    setProfPhone(u.phone || '');
    setProfCity(u.city || '');
    setProfAddress(u.address || '');
    setProfPostal(u.postalCode || '');
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const data = await API.orders.myOrders();
      setOrders(data);
    } catch (err) {
      setOrdersError(err.message || t.account.loadFailed);
    } finally {
      setOrdersLoading(false);
    }
  }, [t.account.loadFailed]);

  useEffect(() => {
    document.title = t.pageTitles.account;
  }, [t.pageTitles.account]);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/', { replace: true });
      return;
    }

    syncProfileFields(user);

    API.auth
      .me()
      .then((fresh) => {
        updateUser(fresh);
        syncProfileFields(fresh);
      })
      .catch(() => {});

    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const switchTab = (tabName) => {
    setSearchParams({ tab: tabName });
  };

  const handleConfirmReceived = async (orderId) => {
    try {
      await API.orders.confirmDelivery(orderId, createIdempotencyKey(`recv-${orderId}`));
      showToast(t.account.receivedToast, 'success');
      loadOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCancelOrder = async (orderId) => {
    const ok = await confirmDialog({
      title: t.account.cancelTitle,
      message: t.account.cancelMsg,
      confirmText: t.account.cancelOk,
      cancelText: t.account.cancelBack,
    });
    if (!ok) return;
    try {
      await API.orders.cancel(orderId, createIdempotencyKey(`cancel-${orderId}`));
      showToast(t.account.cancelledToast, 'info');
      loadOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await API.auth.updateProfile({
        name: profName.trim(),
        phone: profPhone.trim(),
        city: profCity.trim(),
        address: profAddress.trim(),
        postalCode: profPostal.trim(),
      });
      updateUser(updated);
      syncProfileFields(updated);
      showToast(t.account.savedToast, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const renderStepper = (order) => {
    if (order.shippingStatus === 'Cancelled') {
      return (
        <div
          style={{
            fontSize: 12,
            color: 'var(--danger)',
            marginBottom: 14,
            fontWeight: 600,
          }}
        >
          {t.account.cancelledBanner}
        </div>
      );
    }

    const paid = order.paymentStatus === 'Paid';
    const processing =
      paid && ['Processing', 'Shipped', 'Delivered'].includes(order.shippingStatus);
    const shipped = ['Shipped', 'Delivered'].includes(order.shippingStatus);
    const delivered = order.shippingStatus === 'Delivered';

    return (
      <div className="order-stepper">
        <div className="step-node done">{t.account.step1}</div>
        <div className={`step-node ${paid ? 'done' : ''}`}>{t.account.step2}</div>
        <div className={`step-node ${processing || shipped ? 'done' : ''}`}>
          {t.account.step3}
        </div>
        <div className={`step-node ${delivered ? 'done' : ''}`}>{t.account.step4}</div>
      </div>
    );
  };

  const avatarInitial = (user?.name || 'K').charAt(0).toUpperCase();

  return (
    <main className="account-wrapper">
      <aside className="account-sidebar">
        <div className="account-user-card">
          <div className="account-avatar">{avatarInitial}</div>
          <div>
            <strong>{user?.name || '-'}</strong>
            <span>{user?.email || '-'}</span>
          </div>
        </div>

        <ul className="account-menu">
          <li>
            <button
              type="button"
              className={`account-tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => switchTab('orders')}
            >
              {t.account.tabOrders}
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`account-tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => switchTab('profile')}
            >
              {t.account.tabProfile}
            </button>
          </li>
          <li>
            <button
              type="button"
              className="account-tab-btn logout-item"
              onClick={() => {
                clearSession();
                navigate('/');
              }}
            >
              {t.account.logout}
            </button>
          </li>
        </ul>
      </aside>

      <section className="account-main">
        {activeTab === 'orders' ? (
          <div className="account-panel active">
            <div className="panel-heading-row">
              <div>
                <p className="section-eyebrow">{t.account.eyebrowOrders}</p>
                <h1 className="panel-title">{t.account.titleOrders}</h1>
              </div>
              <Link to="/#catalog" className="btn-outline-sm">
                {t.account.shopMore}
              </Link>
            </div>

            <div>
              {ordersLoading ? (
                <ZaraInlineLoader label={t.account.loadingOrders} />
              ) : ordersError ? (
                <p style={{ color: 'var(--danger)' }}>{ordersError}</p>
              ) : orders.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '48px 20px',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <p style={{ marginBottom: 16 }}>
                    <BrandText text={t.account.emptyOrders} />
                  </p>
                  <Link
                    to="/#catalog"
                    className="btn-solid-full"
                    style={{ maxWidth: 240 }}
                  >
                    {t.account.exploreBtn}
                  </Link>
                </div>
              ) : (
                orders.map((order) => {
                  const canPay =
                    order.paymentStatus === 'Pending' && order.shippingStatus !== 'Cancelled';
                  const canCancel =
                    order.paymentStatus === 'Pending' && order.shippingStatus !== 'Cancelled';
                  const canConfirmReceived = order.shippingStatus === 'Shipped';

                  return (
                    <article className="order-card" key={order.id}>
                      <div className="order-card-top">
                        <div>
                          <span className="order-ref">
                            {order.orderNumber || `ORDER-#${order.id}`}
                          </span>
                          <span className="order-date">
                            {formatDateID(order.createdAt, lang)}
                          </span>
                          {order.trackingNumber && (
                            <div style={{ fontSize: 12, color: '#555', marginTop: 3 }}>
                              {t.account.resiLabel} ({order.courier}):{' '}
                              <strong>{order.trackingNumber}</strong>
                            </div>
                          )}
                        </div>
                        <div className="status-badges">
                          <span className={`status-pill ${statusClass(order.paymentStatus)}`}>
                            {t.account.payBadge}:{' '}
                            {t.statuses.payment[order.paymentStatus] || order.paymentStatus}
                          </span>
                          <span className={`status-pill ${statusClass(order.shippingStatus)}`}>
                            {t.account.shipBadge}:{' '}
                            {t.statuses.shipping[order.shippingStatus] || order.shippingStatus}
                          </span>
                        </div>
                      </div>

                      {renderStepper(order)}

                      <div className="order-items-preview">
                        {(order.items || []).map((item, idx) => (
                          <div className="order-preview-item" key={item.id || idx}>
                            <img src={resolveAssetUrl(item.image)} alt={item.name} />
                            <div style={{ flex: 1, fontSize: 13 }}>
                              <strong>{item.name}</strong>
                              <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                                {t.account.sizeLabel}: {item.size} &times; {item.quantity} &bull;{' '}
                                {formatIDR(item.unitPrice)}
                              </div>
                            </div>
                            <strong style={{ fontSize: 13 }}>{formatIDR(item.lineTotal)}</strong>
                          </div>
                        ))}
                      </div>

                      <div className="order-card-bottom">
                        <div>
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {t.account.totalBill} ({order.paymentMethod}):
                          </span>
                          <strong style={{ fontSize: 16, marginLeft: 6 }}>
                            {formatIDR(order.grandTotal)}
                          </strong>
                        </div>
                        <div className="order-btn-group">
                          {order.shippingStatus !== 'Cancelled' && (
                            <button
                              type="button"
                              className="btn-sm-outline"
                              onClick={() =>
                                openTracker(order.orderNumber, { onUpdate: loadOrders })
                              }
                            >
                              {t.account.btnTrack}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-sm-outline"
                            onClick={() => setInvoiceOrder(order)}
                          >
                            {t.account.btnInvoice}
                          </button>
                          {canPay && (
                            <button
                              type="button"
                              className="btn-sm-dark"
                              onClick={() =>
                                openSnapPayment(order.id, {
                                  orderSnapshot: order,
                                  onSuccess: loadOrders,
                                  onPending: loadOrders,
                                  onError: loadOrders,
                                })
                              }
                            >
                              {t.account.btnPay}
                            </button>
                          )}
                          {canConfirmReceived && (
                            <button
                              type="button"
                              className="btn-sm-dark"
                              onClick={() => handleConfirmReceived(order.id)}
                            >
                              {t.account.btnReceived}
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              className="btn-sm-danger"
                              onClick={() => handleCancelOrder(order.id)}
                            >
                              {t.account.btnCancel}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="account-panel active">
            <p className="section-eyebrow">{t.account.eyebrowProfile}</p>
            <h2 className="panel-title">{t.account.titleProfile}</h2>
            <p className="panel-subtitle">{t.account.subProfile}</p>

            <form className="profile-form-card" onSubmit={handleProfileSubmit}>
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="profName">{t.account.profName}</label>
                  <input
                    type="text"
                    id="profName"
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="profEmail">{t.account.profEmail}</label>
                  <input
                    type="email"
                    id="profEmail"
                    value={profEmail}
                    disabled
                    style={{
                      background: 'var(--bg-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="profPhone">{t.account.profPhone}</label>
                  <input
                    type="tel"
                    id="profPhone"
                    placeholder="0812xxxxxxxx"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="profCity">{t.account.profCity}</label>
                  <input
                    type="text"
                    id="profCity"
                    placeholder={t.account.profCityPh}
                    value={profCity}
                    onChange={(e) => setProfCity(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="profAddress">{t.account.profAddress}</label>
                <textarea
                  id="profAddress"
                  rows={3}
                  placeholder={t.account.profAddressPh}
                  value={profAddress}
                  onChange={(e) => setProfAddress(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ maxWidth: 240 }}>
                <label htmlFor="profPostal">{t.account.profPostal}</label>
                <input
                  type="text"
                  id="profPostal"
                  placeholder="12730"
                  value={profPostal}
                  onChange={(e) => setProfPostal(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn-solid-full"
                disabled={savingProfile}
                style={{ maxWidth: 260 }}
              >
                {savingProfile ? t.account.savingBtn : t.account.saveBtn}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Official Order Invoice Modal */}
      {invoiceOrder && (
        <div
          className="modal active"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInvoiceOrder(null);
          }}
        >
          <div className="modal-content modal-wide">
            <ZaraCloseButton
              size={18}
              className="close-modal-pos"
              onClick={() => setInvoiceOrder(null)}
            />
            <div>
              <p className="section-eyebrow">
                <BrandText text={t.account.invoiceEyebrow} />
              </p>
              <h2 className="modal-heading" style={{ marginBottom: 4 }}>
                {invoiceOrder.orderNumber}
              </h2>
              <p className="modal-subtext">
                {t.account.invoiceDate}: {formatDateID(invoiceOrder.createdAt, lang)} &bull;{' '}
                {t.account.invoicePayment}: {invoiceOrder.paymentMethod} (
                {t.statuses.payment[invoiceOrder.paymentStatus] || invoiceOrder.paymentStatus})
              </p>

              <div
                style={{
                  background: 'var(--bg-page)',
                  padding: 14,
                  borderRadius: 4,
                  fontSize: 13,
                  marginBottom: 14,
                }}
              >
                <strong>{t.account.invoiceRecipient}:</strong> {invoiceOrder.recipientName} (
                {invoiceOrder.phone || '-'})
                <br />
                <strong>
                  {t.account.invoiceShipping} ({invoiceOrder.courier}):
                </strong>{' '}
                {invoiceOrder.shippingAddress || '-'} {invoiceOrder.shippingCity || ''}{' '}
                {invoiceOrder.shippingPostalCode || ''}
              </div>

              <div className="table-scroll">
                <table className="invoice-table">
                  <thead>
                    <tr>
                      <th>{t.account.invItem}</th>
                      <th>{t.account.invSize}</th>
                      <th>{t.account.invQty}</th>
                      <th>{t.account.invPrice}</th>
                      <th>{t.account.invSubtotal}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(invoiceOrder.items || []).map((item, idx) => (
                      <tr key={item.id || idx}>
                        <td>
                          <strong>{item.name}</strong>
                          <br />
                          <small style={{ color: 'var(--text-muted)' }}>{item.sku}</small>
                        </td>
                        <td>{item.size}</td>
                        <td>{item.quantity}</td>
                        <td>{formatIDR(item.unitPrice)}</td>
                        <td>{formatIDR(item.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ textAlign: 'right', fontSize: 13, lineHeight: 1.8 }}>
                <div>
                  {t.account.invProdSubtotal}: <strong>{formatIDR(invoiceOrder.subtotal)}</strong>
                </div>
                {invoiceOrder.discountAmount > 0 && (
                  <div style={{ color: 'var(--success)' }}>
                    {t.account.invDiscount} ({invoiceOrder.voucherCode || ''}):{' '}
                    <strong>-{formatIDR(invoiceOrder.discountAmount)}</strong>
                  </div>
                )}
                <div>
                  {t.account.invShipCost}:{' '}
                  <strong>
                    {invoiceOrder.shippingCost === 0
                      ? t.account.invFree
                      : formatIDR(invoiceOrder.shippingCost)}
                  </strong>
                </div>
                <div style={{ fontSize: 16, marginTop: 6 }}>
                  {t.account.invGrandTotal}: <strong>{formatIDR(invoiceOrder.grandTotal)}</strong>
                </div>
              </div>

              <div
                style={{
                  marginTop: 20,
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  className="btn-sm-outline"
                  onClick={() => window.print()}
                >
                  {t.account.printBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
