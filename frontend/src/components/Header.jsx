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

  return (
    <header id="siteHeader" className={headerClass}>
      <div className="top-bar">
        <Link to="/" className="logo" aria-label="KAINÈA Home">
          <img src="/assets/images/stecu.png" alt="KAINÈA Logo" />
        </Link>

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
          <div className="lang-text-switch" role="group" aria-label="Language Switcher">
            <button
              type="button"
              className={`lang-text-btn ${lang === 'id' ? 'active' : ''}`}
              onClick={() => setLang('id')}
            >
              ID
            </button>
            <span className="lang-text-sep" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              className={`lang-text-btn ${lang === 'en' ? 'active' : ''}`}
              onClick={() => setLang('en')}
            >
              EN
            </button>
          </div>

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

      <nav className="main-nav" aria-label="Main Navigation">
        <ul className="nav-links">
          <li>
            <Link
              to="/#catalog"
              className={isHome && activeCat === 'all' ? 'active' : ''}
            >
              {t.nav.all}
            </Link>
          </li>
          <li>
            <Link
              to="/?category=women#catalog"
              className={isHome && activeCat === 'women' ? 'active' : ''}
            >
              {t.nav.women}
            </Link>
          </li>
          <li>
            <Link
              to="/?category=men#catalog"
              className={isHome && activeCat === 'men' ? 'active' : ''}
            >
              {t.nav.men}
            </Link>
          </li>
          <li>
            <Link
              to="/?category=accessories#catalog"
              className={isHome && activeCat === 'accessories' ? 'active' : ''}
            >
              {t.nav.accessories}
            </Link>
          </li>
          <li>
            <Link to="/#heritage">{t.nav.heritage}</Link>
          </li>
          <li>
            <a
              href="#lacak"
              onClick={(e) => {
                e.preventDefault();
                openTracker();
              }}
            >
              {t.nav.trackOrder}
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}
