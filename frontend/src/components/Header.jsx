import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import ZaraCloseButton from './ZaraCloseButton';

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    lang,
    setLang,
    t,
    user,
    isAuthenticated,
    clearSession,
    cart,
    cartTotals,
    voucher,
    wishlist,
    setMiniCartOpen,
    setWishlistOpen,
    openAuthModal,
    triggerRetentionPromo,
    openTracker,
    showToast,
  } = useStore();

  const isHome = location.pathname === '/';
  const [isScrolled, setIsScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 36 : false
  );
  const [leftMenuOpen, setLeftMenuOpen] = useState(false);

  const activeCat = (searchParams.get('category') || 'all').toLowerCase();
  const [searchText, setSearchText] = useState(searchParams.get('search') || '');

  useEffect(() => {
    setSearchText(searchParams.get('search') || '');
  }, [searchParams]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 36);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  useEffect(() => {
    if (!leftMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLeftMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [leftMenuOpen]);

  const toggleLanguage = () => {
    setLang(lang === 'id' ? 'en' : 'id');
  };

  const executeLogout = () => {
    clearSession();
    showToast(t.nav.loggedOutToast, 'info');
    if (
      location.pathname.startsWith('/account') ||
      location.pathname.startsWith('/admin') ||
      location.pathname.startsWith('/checkout')
    ) {
      navigate('/');
    }
  };

  const handleLogoutClick = () => {
    if (cart.length > 0 && !voucher) {
      const shown = triggerRetentionPromo({
        forceIfNoVoucher: true,
        dismissText: t.nav.logoutRetentionDismiss,
        onDismissCallback: executeLogout,
      });
      if (shown) return;
    }
    executeLogout();
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchText(val);
    if (isHome) {
      const next = new URLSearchParams(searchParams);
      if (val.trim()) next.set('search', val.trim());
      else next.delete('search');
      setSearchParams(next, { replace: true });
    }
  };

  const handleClearSearch = () => {
    setSearchText('');
    if (isHome) {
      const next = new URLSearchParams(searchParams);
      next.delete('search');
      setSearchParams(next, { replace: true });
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchText.trim();
    if (isHome) {
      const next = new URLSearchParams(searchParams);
      if (q) next.set('search', q);
      else next.delete('search');
      setSearchParams(next);
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(q ? `/?search=${encodeURIComponent(q)}#catalog` : '/#catalog');
    }
  };

  const firstName = user?.name ? user.name.split(' ')[0] : t.nav.account;
  const accountHref = user?.role === 'admin' ? '/admin' : '/account';
  const accountLabel = user?.role === 'admin' ? t.nav.admin : firstName;

  const isTransparent = isHome && !isScrolled;
  const headerClass = isHome
    ? `site-header is-home ${isTransparent ? 'is-transparent' : 'is-scrolled'}`
    : 'site-header is-solid';

  const navItems = [
    { key: 'all', num: '01', label: t.nav.all, to: '/#catalog' },
    { key: 'women', num: '02', label: t.nav.women, to: '/?category=women#catalog' },
    { key: 'men', num: '03', label: t.nav.men, to: '/?category=men#catalog' },
    { key: 'accessories', num: '04', label: t.nav.accessories, to: '/?category=accessories#catalog' },
  ];

  return (
    <>
      <header id="siteHeader" className={headerClass}>
        <div className="top-bar">
          <div className="header-left">
            <button
              type="button"
              className={`zara-menu-btn ${leftMenuOpen ? 'is-open' : ''}`}
              onClick={() => setLeftMenuOpen((prev) => !prev)}
              aria-label={leftMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={leftMenuOpen}
            >
              <span className="zara-menu-bars" aria-hidden="true">
                <span className="zara-menu-bar zara-menu-bar-1" />
                <span className="zara-menu-bar zara-menu-bar-2" />
                <span className="zara-menu-bar zara-menu-bar-3" />
              </span>
            </button>

            <Link to="/" className="logo" aria-label="KAINÈA Home">
              <span className="logo-wordmark">KAINÈA</span>
            </Link>
          </div>

          <form className="search-container" onSubmit={handleSearchSubmit} role="search">
            <input
              type="search"
              className="search-box"
              placeholder={t.nav.searchPlaceholder}
              value={searchText}
              onChange={handleSearchChange}
              aria-label={t.nav.searchPlaceholder}
            />
            {searchText && (
              <ZaraCloseButton
                size={12}
                variant={isTransparent ? 'light' : 'dark'}
                className="search-clear-x"
                onClick={handleClearSearch}
                ariaLabel="Clear search"
              />
            )}
          </form>

          <div className="user-actions">
            <button
              type="button"
              className="lang-single-btn"
              onClick={toggleLanguage}
              title={lang === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
              aria-label={lang === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
            >
              {lang.toUpperCase()}
            </button>

            {isAuthenticated && user ? (
              <>
                <Link to={accountHref} className="action-link">
                  {accountLabel}
                </Link>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setWishlistOpen(true)}
                >
                  {t.nav.wishlist} ({wishlist.length})
                </button>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setMiniCartOpen(true)}
                >
                  {t.nav.cart} ({cartTotals.itemCount})
                </button>
                <button
                  type="button"
                  className="action-btn action-muted"
                  onClick={handleLogoutClick}
                >
                  {t.nav.logout}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => openAuthModal('login')}
                >
                  {t.nav.login}
                </button>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => openAuthModal('register')}
                >
                  {t.nav.register}
                </button>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setWishlistOpen(true)}
                >
                  {t.nav.wishlist} ({wishlist.length})
                </button>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setMiniCartOpen(true)}
                >
                  {t.nav.cart} ({cartTotals.itemCount})
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Zara-Style Left Slide-Over Navigation Drawer with Animated X Mode */}
      <div
        className={`zara-left-backdrop ${leftMenuOpen ? 'active' : ''}`}
        onClick={() => setLeftMenuOpen(false)}
      />
      <aside
        className={`zara-left-drawer ${leftMenuOpen ? 'active' : ''}`}
        aria-label="Main Navigation"
      >
        <div className="zara-left-drawer-head">
          <ZaraCloseButton
            size={20}
            onClick={() => setLeftMenuOpen(false)}
            ariaLabel="Close menu"
          />
          <Link
            to="/"
            className="zara-left-drawer-wordmark"
            onClick={() => setLeftMenuOpen(false)}
          >
            KAINÈA
          </Link>
        </div>

        <nav className="zara-left-nav">
          <ul className="zara-left-nav-list">
            {navItems.map((item) => (
              <li key={item.key}>
                <Link
                  to={item.to}
                  className={`zara-left-nav-link ${isHome && activeCat === item.key ? 'active' : ''}`}
                  onClick={() => setLeftMenuOpen(false)}
                >
                  <span className="zara-left-nav-index">{item.num}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}

            <li className="zara-left-nav-divider" aria-hidden="true" />

            <li>
              <Link
                to="/#heritage"
                className="zara-left-nav-link"
                onClick={() => setLeftMenuOpen(false)}
              >
                <span className="zara-left-nav-index">05</span>
                <span>{t.nav.heritage}</span>
              </Link>
            </li>
            <li>
              <a
                href="#lacak"
                className="zara-left-nav-link"
                onClick={(e) => {
                  e.preventDefault();
                  setLeftMenuOpen(false);
                  openTracker();
                }}
              >
                <span className="zara-left-nav-index">06</span>
                <span>{t.nav.trackOrder}</span>
              </a>
            </li>
          </ul>
        </nav>

        <div className="zara-left-drawer-foot">
          <div className="zara-left-legal">
            <Link to="/privacy-policy" onClick={() => setLeftMenuOpen(false)}>
              {t.footer.privacyLink}
            </Link>
            <span>·</span>
            <Link to="/cookie-policy" onClick={() => setLeftMenuOpen(false)}>
              {t.footer.cookieLink}
            </Link>
          </div>
          <button
            type="button"
            className="lang-single-btn"
            onClick={toggleLanguage}
          >
            {lang.toUpperCase()}
          </button>
        </div>
      </aside>
    </>
  );
}
