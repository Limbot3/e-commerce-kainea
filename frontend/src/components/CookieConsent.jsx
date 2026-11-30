import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import ZaraCloseButton from './ZaraCloseButton';
import BrandText from './BrandText';

export default function CookieConsent() {
  const {
    t,
    cookieConsent,
    cookieModalOpen,
    openCookieModal,
    closeCookieModal,
    saveCookieConsent,
    showToast,
  } = useStore();

  const [bannerReady, setBannerReady] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(true);

  useEffect(() => {
    // Wait briefly so the initial Zara splash veil finishes smoothly first
    const timer = setTimeout(() => setBannerReady(true), 950);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (cookieConsent) {
      setAnalytics(Boolean(cookieConsent.analytics));
      setMarketing(Boolean(cookieConsent.marketing));
    } else {
      setAnalytics(true);
      setMarketing(true);
    }
  }, [cookieConsent, cookieModalOpen]);

  const handleAcceptAll = () => {
    saveCookieConsent({ analytics: true, marketing: true });
    showToast(t.cookies.acceptedToast, 'success');
  };

  const handleEssentialOnly = () => {
    saveCookieConsent({ analytics: false, marketing: false });
    showToast(t.cookies.essentialToast, 'info');
  };

  const handleSaveCustom = (e) => {
    e.preventDefault();
    saveCookieConsent({ analytics, marketing });
    showToast(t.cookies.savedToast, 'success');
  };

  const showBanner = bannerReady && !cookieConsent && !cookieModalOpen;

  return (
    <>
      {/* Editorial Bottom Cookie Consent Banner */}
      {showBanner && (
        <aside
          className="cookie-banner"
          role="region"
          aria-label={t.cookies.bannerEyebrow}
        >
          <div className="cookie-banner-inner">
            <div className="cookie-banner-copy">
              <span className="cookie-banner-eyebrow">{t.cookies.bannerEyebrow}</span>
              <h4 className="cookie-banner-title">
                <BrandText text={t.cookies.bannerTitle} />
              </h4>
              <p className="cookie-banner-desc">
                <BrandText text={t.cookies.bannerBody} />{' '}
                <Link to="/privacy-policy" className="cookie-inline-link">
                  {t.cookies.privacyLink}
                </Link>
                {' · '}
                <Link to="/cookie-policy" className="cookie-inline-link">
                  {t.cookies.cookieLink}
                </Link>
              </p>
            </div>

            <div className="cookie-banner-actions">
              <button
                type="button"
                className="cookie-btn cookie-btn-ghost"
                onClick={openCookieModal}
              >
                {t.cookies.customize}
              </button>
              <button
                type="button"
                className="cookie-btn cookie-btn-outline"
                onClick={handleEssentialOnly}
              >
                {t.cookies.essentialOnly}
              </button>
              <button
                type="button"
                className="cookie-btn cookie-btn-solid"
                onClick={handleAcceptAll}
              >
                {t.cookies.acceptAll}
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Cookie Preferences Center Modal */}
      <div
        className={`modal ${cookieModalOpen ? 'active' : ''}`}
        style={{ zIndex: 4200 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeCookieModal();
        }}
      >
        <div
          className="modal-content cookie-modal-box"
          role="dialog"
          aria-modal="true"
          aria-label={t.cookies.modalTitle}
        >
          <ZaraCloseButton
            size={18}
            className="close-modal-pos"
            onClick={closeCookieModal}
          />

          <form onSubmit={handleSaveCustom}>
            <p className="section-eyebrow" style={{ marginBottom: 6 }}>
              {t.cookies.modalEyebrow}
            </p>
            <h2 className="cookie-modal-title">
              <BrandText text={t.cookies.modalTitle} />
            </h2>
            <p className="cookie-modal-intro">
              <BrandText text={t.cookies.modalIntro} />
            </p>

            <div className="cookie-pref-list">
              {/* Strictly Necessary */}
              <div className="cookie-pref-item">
                <div className="cookie-pref-head">
                  <strong>{t.cookies.categories.necessary.title}</strong>
                  <span className="cookie-always-badge">{t.cookies.alwaysActive}</span>
                </div>
                <p>
                  <BrandText text={t.cookies.categories.necessary.desc} />
                </p>
              </div>

              {/* Analytics */}
              <div className="cookie-pref-item">
                <div className="cookie-pref-head">
                  <label htmlFor="cookieAnalyticsToggle">
                    <strong>{t.cookies.categories.analytics.title}</strong>
                  </label>
                  <label className="cookie-switch" aria-label={t.cookies.categories.analytics.title}>
                    <input
                      id="cookieAnalyticsToggle"
                      type="checkbox"
                      checked={analytics}
                      onChange={(e) => setAnalytics(e.target.checked)}
                    />
                    <span className="cookie-switch-slider" />
                  </label>
                </div>
                <p>
                  <BrandText text={t.cookies.categories.analytics.desc} />
                </p>
              </div>

              {/* Personalization & Editorial */}
              <div className="cookie-pref-item">
                <div className="cookie-pref-head">
                  <label htmlFor="cookieMarketingToggle">
                    <strong>{t.cookies.categories.marketing.title}</strong>
                  </label>
                  <label className="cookie-switch" aria-label={t.cookies.categories.marketing.title}>
                    <input
                      id="cookieMarketingToggle"
                      type="checkbox"
                      checked={marketing}
                      onChange={(e) => setMarketing(e.target.checked)}
                    />
                    <span className="cookie-switch-slider" />
                  </label>
                </div>
                <p>
                  <BrandText text={t.cookies.categories.marketing.desc} />
                </p>
              </div>
            </div>

            <div className="cookie-modal-footer">
              <button
                type="button"
                className="btn-outline-dark"
                onClick={handleEssentialOnly}
              >
                {t.cookies.essentialOnly}
              </button>
              <button type="submit" className="btn-solid-full">
                {t.cookies.savePrefs}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
