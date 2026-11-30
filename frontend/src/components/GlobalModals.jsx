import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { API } from '../services/api';
import { formatIDR, resolveAssetUrl } from '../config/constants';

export default function GlobalModals() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    t,
    isAuthenticated,
    setSession,
    cart,
    cartTotals,
    updateCartQuantity,
    removeFromCart,
    voucher,
    setVoucher,
    wishlist,
    toggleWishlist,
    toasts,
    showToast,
    dismissToast,
    confirmState,
    miniCartOpen,
    setMiniCartOpen,
    wishlistOpen,
    setWishlistOpen,
    authModal,
    openAuthModal,
    closeAuthModal,
    retentionModal,
    triggerRetentionPromo,
    closeRetentionPromo,
  } = useStore();

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regLoading, setRegLoading] = useState(false);

  const [wishlistProducts, setWishlistProducts] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [retentionSeconds, setRetentionSeconds] = useState(599);

  useEffect(() => {
    const anyOpen =
      miniCartOpen || wishlistOpen || authModal.open || retentionModal.open || Boolean(confirmState);
    document.body.style.overflow = anyOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [miniCartOpen, wishlistOpen, authModal.open, retentionModal.open, confirmState]);

  useEffect(() => {
    const onMouseOut = (e) => {
      if (e.relatedTarget || e.toElement) return;
      if (e.clientY <= 8) {
        triggerRetentionPromo();
      }
    };
    document.addEventListener('mouseout', onMouseOut);
    return () => document.removeEventListener('mouseout', onMouseOut);
  }, [triggerRetentionPromo]);

  useEffect(() => {
    if (!retentionModal.open) return undefined;
    setRetentionSeconds(599);
    const interval = setInterval(() => {
      setRetentionSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [retentionModal.open]);

  useEffect(() => {
    if (!wishlistOpen) return;
    if (wishlist.length === 0) {
      setWishlistProducts([]);
      return;
    }
    let active = true;
    setWishlistLoading(true);
    API.catalog.getProducts().then((all) => {
      if (!active) return;
      setWishlistProducts(all.filter((p) => wishlist.includes(Number(p.id))));
      setWishlistLoading(false);
    });
    return () => {
      active = false;
    };
  }, [wishlistOpen, wishlist]);

  const handleCloseMiniCartX = () => {
    setMiniCartOpen(false);
    if (cart.length > 0 && !voucher) {
      triggerRetentionPromo({ forceIfNoVoucher: true });
    }
  };

  const handleProceedCheckout = () => {
    setMiniCartOpen(false);
    if (cart.length === 0) {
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

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const result = await API.auth.login({ email: loginEmail.trim(), password: loginPassword });
      setSession({ token: result.token, user: result.user });
      const redirectTo = authModal.redirectTo;
      closeAuthModal();
      showToast(t.modals.welcomeToast(result.user.name), 'success');

      if (result.user.role === 'admin' && !redirectTo) {
        navigate('/admin');
        return;
      }
      if (redirectTo) {
        navigate(redirectTo);
      }
    } catch (err) {
      showToast(err.message || t.modals.loginFailed, 'error');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (regPassword !== regConfirm) {
      showToast(t.modals.pwMismatch, 'warning');
      return;
    }
    setRegLoading(true);
    try {
      const result = await API.auth.register({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        password: regPassword,
      });
      setSession({ token: result.token, user: result.user });
      const redirectTo = authModal.redirectTo;
      closeAuthModal();
      showToast(t.modals.accountCreatedToast(result.user.name), 'success');
      if (redirectTo) {
        navigate(redirectTo);
      }
    } catch (err) {
      showToast(err.message || t.modals.regFailed, 'error');
    } finally {
      setRegLoading(false);
    }
  };

  const handleClaimRetentionPromo = async () => {
    const promoPayload = {
      code: 'STAY15',
      description: t.modals.retPromoDesc,
      discountType: 'percentage',
      discountValue: 15,
      maxDiscount: 300000,
    };

    const { subtotal, items } = cartTotals;
    if (items.length > 0 && subtotal >= 500000) {
      try {
        const validated = await API.catalog.validateVoucher('STAY15', subtotal);
        setVoucher(validated);
      } catch {
        setVoucher(promoPayload);
      }
    } else {
      setVoucher(promoPayload);
    }

    navigator.clipboard?.writeText('STAY15');
    closeRetentionPromo(false);
    showToast(t.modals.retClaimToast, 'success');

    if (
      items.length > 0 &&
      !location.pathname.startsWith('/checkout') &&
      !location.pathname.startsWith('/cart')
    ) {
      setMiniCartOpen(true);
    }
  };

  const handleDeclineRetentionPromo = () => {
    sessionStorage.setItem('kainea_retention_declined', '1');
    closeRetentionPromo(true);
  };

  const retentionMin = String(Math.floor(retentionSeconds / 60)).padStart(2, '0');
  const retentionSec = String(retentionSeconds % 60).padStart(2, '0');

  return (
    <>
      {/* Slide-Over Mini-Cart Backdrop & Drawer */}
      <div
        className={`drawer-backdrop ${miniCartOpen ? 'active' : ''}`}
        onClick={() => setMiniCartOpen(false)}
      />
      <aside
        className={`cart-drawer ${miniCartOpen ? 'active' : ''}`}
        aria-label={t.modals.drawerTitle}
      >
        <div className="drawer-header">
          <h3>{t.modals.drawerTitle}</h3>
          <button
            type="button"
            className="close-icon-btn"
            onClick={handleCloseMiniCartX}
            aria-label="Close"
          >
            &times;
          </button>
        </div>
        <div className="drawer-body">
          {cartTotals.items.length === 0 ? (
            <div className="empty-drawer-state">
              <p>{t.modals.drawerEmpty}</p>
              <Link
                to="/#catalog"
                className="btn-outline-dark"
                onClick={() => setMiniCartOpen(false)}
              >
                {t.modals.shopCollection}
              </Link>
            </div>
          ) : (
            cartTotals.items.map((item) => (
              <div className="drawer-cart-item" key={item.cartKey}>
                <img src={resolveAssetUrl(item.image)} alt={item.name} />
                <div className="drawer-item-info">
                  <Link
                    to={`/product/${encodeURIComponent(item.slug || item.id)}`}
                    className="drawer-item-name"
                    onClick={() => setMiniCartOpen(false)}
                  >
                    {item.name}
                  </Link>
                  <div className="drawer-item-meta">
                    {t.modals.size}: {item.size} &bull; {formatIDR(item.price)}
                  </div>
                  <div className="drawer-qty-controls">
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
                    <button
                      type="button"
                      className="drawer-remove-link"
                      onClick={() => removeFromCart(item.cartKey)}
                    >
                      {t.modals.remove}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        {cartTotals.items.length > 0 && (
          <div className="drawer-footer">
            <div className="drawer-summary-row">
              <span>{t.modals.subtotal}</span>
              <strong>{formatIDR(cartTotals.subtotal)}</strong>
            </div>
            {cartTotals.discountAmount > 0 && (
              <>
                <div className="drawer-summary-row discount-text">
                  <span>
                    {t.modals.promo} ({cartTotals.voucher?.code || ''})
                  </span>
                  <span>-{formatIDR(cartTotals.discountAmount)}</span>
                </div>
                <div className="drawer-summary-row">
                  <span>{t.modals.total}</span>
                  <strong>{formatIDR(cartTotals.totalAfterDiscount)}</strong>
                </div>
              </>
            )}
            <p className="drawer-shipping-note">{t.modals.shippingNote}</p>
            <div className="drawer-actions">
              <Link
                to="/cart"
                className="btn-outline-dark"
                onClick={() => setMiniCartOpen(false)}
              >
                {t.modals.viewBag}
              </Link>
              <button
                type="button"
                className="btn-solid-full"
                onClick={handleProceedCheckout}
              >
                {t.modals.checkout}
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Wishlist Modal */}
      <div
        className={`modal ${wishlistOpen ? 'active' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setWishlistOpen(false);
        }}
      >
        <div className="modal-content modal-wide">
          <button
            type="button"
            className="close-modal"
            onClick={() => setWishlistOpen(false)}
          >
            &times;
          </button>
          <h2 className="modal-heading">{t.modals.wishlistTitle}</h2>
          <div className="wishlist-list">
            {wishlistLoading ? (
              <p className="empty-state-text">{t.modals.loading}</p>
            ) : wishlistProducts.length === 0 ? (
              <p className="empty-state-text">{t.modals.wishlistEmpty}</p>
            ) : (
              wishlistProducts.map((p) => (
                <div className="wishlist-row" key={p.id}>
                  <img src={resolveAssetUrl(p.image)} alt={p.name} />
                  <div className="wishlist-info">
                    <Link
                      to={`/product/${encodeURIComponent(p.slug || p.id)}`}
                      className="wishlist-title"
                      onClick={() => setWishlistOpen(false)}
                    >
                      {p.name}
                    </Link>
                    <div className="wishlist-meta">{formatIDR(p.price)}</div>
                  </div>
                  <div className="wishlist-actions">
                    <Link
                      to={`/product/${encodeURIComponent(p.slug || p.id)}`}
                      className="btn-outline-sm"
                      onClick={() => setWishlistOpen(false)}
                    >
                      {t.modals.selectSize}
                    </Link>
                    <button
                      type="button"
                      className="remove-link-sm"
                      onClick={() => toggleWishlist(p)}
                    >
                      {t.modals.remove}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Login Modal */}
      <div
        className={`modal ${authModal.open && authModal.mode === 'login' ? 'active' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeAuthModal();
        }}
      >
        <div className="modal-content">
          <button type="button" className="close-modal" onClick={closeAuthModal}>
            &times;
          </button>
          <form className="auth-form" onSubmit={handleLoginSubmit}>
            <h2 className="modal-heading">{t.modals.loginTitle}</h2>

            <div className="demo-credentials-box">
              <span>{t.modals.quickDemo}</span>
              <div className="demo-btns">
                <button
                  type="button"
                  className="demo-fill-btn"
                  onClick={() => {
                    setLoginEmail('customer@kainea.id');
                    setLoginPassword('Customer123!');
                  }}
                >
                  {t.modals.demoCustomer}
                </button>
                <button
                  type="button"
                  className="demo-fill-btn"
                  onClick={() => {
                    setLoginEmail('admin@kainea.id');
                    setLoginPassword('Admin123!');
                  }}
                >
                  {t.modals.demoAdmin}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="loginEmail">{t.modals.email}</label>
              <input
                type="email"
                id="loginEmail"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="loginPassword">{t.modals.password}</label>
              <input
                type="password"
                id="loginPassword"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn-solid-full" disabled={loginLoading}>
              {loginLoading ? t.modals.signingIn : t.modals.signInBtn}
            </button>
            <div className="auth-switch">
              {t.modals.noAccountPrompt}{' '}
              <a
                href="#register"
                onClick={(e) => {
                  e.preventDefault();
                  openAuthModal('register', authModal.redirectTo);
                }}
              >
                {t.modals.createOne}
              </a>
            </div>
          </form>
        </div>
      </div>

      {/* Register Modal */}
      <div
        className={`modal ${authModal.open && authModal.mode === 'register' ? 'active' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeAuthModal();
        }}
      >
        <div className="modal-content">
          <button type="button" className="close-modal" onClick={closeAuthModal}>
            &times;
          </button>
          <form className="auth-form" onSubmit={handleRegisterSubmit}>
            <h2 className="modal-heading">{t.modals.registerTitle}</h2>
            <div className="form-group">
              <label htmlFor="regName">{t.modals.name}</label>
              <input
                type="text"
                id="regName"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="regEmail">{t.modals.email}</label>
              <input
                type="email"
                id="regEmail"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="regPhone">{t.modals.phoneOpt}</label>
              <input
                type="tel"
                id="regPhone"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="regPassword">{t.modals.password}</label>
              <input
                type="password"
                id="regPassword"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <div className="form-group">
              <label htmlFor="regConfirmPassword">{t.modals.confirmPassword}</label>
              <input
                type="password"
                id="regConfirmPassword"
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <button type="submit" className="btn-solid-full" disabled={regLoading}>
              {regLoading ? t.modals.registering : t.modals.registerBtn}
            </button>
            <div className="auth-switch">
              {t.modals.hasAccountPrompt}{' '}
              <a
                href="#login"
                onClick={(e) => {
                  e.preventDefault();
                  openAuthModal('login', authModal.redirectTo);
                }}
              >
                {t.modals.signInLink}
              </a>
            </div>
          </form>
        </div>
      </div>

      {/* Exit-Intent & Abandonment Retention Psychology Modal */}
      <div className={`modal ${retentionModal.open ? 'active' : ''}`}>
        <div className="modal-content retention-modal-box">
          <button
            type="button"
            className="close-modal"
            onClick={handleDeclineRetentionPromo}
          >
            &times;
          </button>
          <div className="retention-eyebrow">
            {t.modals.retEyebrowPrefix}{' '}
            <span>
              {retentionMin}:{retentionSec}
            </span>
          </div>
          <h2 className="retention-heading">{t.modals.retHeading}</h2>
          <p className="retention-copy justify-copy">
            {t.modals.retCopyLead} <strong>{t.modals.retCopyStrong}</strong>{' '}
            {t.modals.retCopyTail}
          </p>

          <div className="retention-code-card">
            <span className="retention-code-label">{t.modals.retCodeLabel}</span>
            <strong className="retention-code-value">STAY15</strong>
            <span className="retention-code-sub">{t.modals.retCodeSub}</span>
          </div>

          <button
            type="button"
            className="btn-solid-full"
            onClick={handleClaimRetentionPromo}
          >
            {t.modals.retClaimBtn}
          </button>
          <button
            type="button"
            className="retention-decline-btn"
            onClick={handleDeclineRetentionPromo}
          >
            {retentionModal.dismissText || t.modals.retDefaultDecline}
          </button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {confirmState && (
        <div
          className="modal active"
          style={{ zIndex: 4500 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) confirmState.resolve(false);
          }}
        >
          <div className="modal-content confirm-dialog-box" role="alertdialog" aria-modal="true">
            <h3 className="confirm-dialog-title">{confirmState.title}</h3>
            <p className="confirm-dialog-msg">{confirmState.message}</p>
            <div className="confirm-dialog-actions">
              <button
                type="button"
                className="btn-outline-dark"
                onClick={() => confirmState.resolve(false)}
              >
                {confirmState.cancelText}
              </button>
              <button
                type="button"
                className="btn-solid-full"
                onClick={() => confirmState.resolve(true)}
              >
                {confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification Stack */}
      <div className="toast-container" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast-item toast-${toast.type} visible`}>
            <span className={`toast-badge toast-badge-${toast.type}`}>{toast.meta.icon}</span>
            <div className="toast-body">
              <strong className="toast-title">{toast.meta.title}</strong>
              <span className="toast-msg">{toast.message}</span>
            </div>
            <button
              type="button"
              className="toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label={t.modals.closeNotificationAria}
            >
              &times;
            </button>
            <span
              className="toast-progress"
              style={{ animationDuration: `${toast.duration}ms` }}
            />
          </div>
        ))}
      </div>
    </>
  );
}
