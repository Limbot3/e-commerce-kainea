import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import BrandText from './BrandText';

export default function Footer() {
  const { t, showToast, openTracker, openCookieModal } = useStore();
  const [email, setEmail] = useState('');

  const handleNewsletter = (e) => {
    e.preventDefault();
    if (email.trim()) {
      showToast(t.footer.newsletterToast, 'success');
      setEmail('');
    }
  };

  return (
    <footer id="siteFooter">
      {/* Crisp Blur-Free Biconcave Warm-Cream Subscribe Divider */}
      <section className="footer-newsletter newsletter-concave-cream">
        <svg
          className="newsletter-biconcave-svg"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="kaineaCreamWave" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f2ede4" />
              <stop offset="50%" stopColor="#f8f6f1" />
              <stop offset="100%" stopColor="#efe9de" />
            </linearGradient>
          </defs>

          {/* Clean Sharp Biconcave Cream Curve (Zero Blur) */}
          <path
            d="M 0,4 C 440,46 1000,46 1440,4 L 1440,216 C 1000,174 440,174 0,216 Z"
            fill="url(#kaineaCreamWave)"
          />
        </svg>

        <div className="footer-newsletter-inner newsletter-concave-inner">
          <div className="newsletter-copy newsletter-copy-compact">
            <h4>{t.footer.newsletterTitle}</h4>
            <p>{t.footer.newsletterCopy}</p>
          </div>

          <form className="newsletter-form newsletter-form-cream" onSubmit={handleNewsletter}>
            <input
              type="email"
              className="newsletter-line-input"
              placeholder={t.footer.newsletterPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <button type="submit">{t.footer.newsletterBtn}</button>
          </form>
        </div>
      </section>

      <div className="footer-main">
        <div className="footer-brand-col">
          <div className="footer-wordmark">KAINÈA</div>
          <p className="footer-brand-text justify-copy">
            <BrandText text={t.footer.brandText} />
          </p>
        </div>

        <div className="footer-column">
          <h3>{t.footer.colCollections}</h3>
          <ul>
            <li>
              <Link to="/#catalog">{t.footer.allCollections}</Link>
            </li>
            <li>
              <Link to="/?category=women#catalog">{t.footer.womenPillar}</Link>
            </li>
            <li>
              <Link to="/?category=men#catalog">{t.footer.menPillar}</Link>
            </li>
            <li>
              <Link to="/?category=accessories#catalog">{t.footer.accPillar}</Link>
            </li>
          </ul>
        </div>

        <div className="footer-column">
          <h3>{t.footer.colService}</h3>
          <ul>
            <li>
              <Link to="/cart">{t.footer.bagAndVoucher}</Link>
            </li>
            <li>
              <a
                href="#lacak"
                onClick={(e) => {
                  e.preventDefault();
                  openTracker();
                }}
              >
                {t.footer.trackAndResi}
              </a>
            </li>
            <li>
              <Link to="/account?tab=orders">{t.footer.myOrderHistory}</Link>
            </li>
            <li>
              <Link to="/account?tab=profile">{t.footer.addressSettings}</Link>
            </li>
            <li>
              <Link to="/privacy-policy">{t.footer.privacyLink}</Link>
            </li>
            <li>
              <Link to="/cookie-policy">{t.footer.cookieLink}</Link>
            </li>
          </ul>
        </div>

        <div className="footer-column">
          <h3>{t.footer.colAtelier}</h3>
          <ul className="footer-contact-list">
            <li>KAINÈA Flagship Atelier</li>
            <li>Jl. Kemang Raya No. 18, Jakarta Selatan</li>
            <li>{t.footer.atelierHours}</li>
            <li>
              <a href="mailto:concierge@kainea.id">concierge@kainea.id</a>
            </li>
          </ul>
          <div className="social-links">
            <a href="#siteFooter">INSTAGRAM</a>
            <a href="#siteFooter">TIKTOK</a>
            <a href="#siteFooter">PINTEREST</a>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-bottom-inner footer-bottom-split">
          <p>
            <BrandText text={t.footer.copyright} />
          </p>
          <div className="footer-legal-links">
            <Link to="/privacy-policy">{t.footer.privacyLink}</Link>
            <span className="footer-legal-sep" aria-hidden="true">
              &bull;
            </span>
            <Link to="/cookie-policy">{t.footer.cookieLink}</Link>
            <span className="footer-legal-sep" aria-hidden="true">
              &bull;
            </span>
            <button type="button" className="footer-cookie-btn" onClick={openCookieModal}>
              {t.footer.cookieSettingsLink}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
