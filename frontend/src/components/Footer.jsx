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
      {/* Natural Soft-Feathered Biconcave Muted-Brown Gradient Divider */}
      <section className="footer-newsletter newsletter-concave-brown">
        <svg
          className="newsletter-biconcave-svg"
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="kaineaMutedHalo" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8f7766" stopOpacity="0.34" />
              <stop offset="50%" stopColor="#705949" stopOpacity="0.46" />
              <stop offset="100%" stopColor="#967e6d" stopOpacity="0.34" />
            </linearGradient>

            <linearGradient id="kaineaMutedBody" x1="0%" y1="15%" x2="100%" y2="85%">
              <stop offset="0%" stopColor="#5d493c" stopOpacity="0.82" />
              <stop offset="36%" stopColor="#4c3b30" stopOpacity="0.88" />
              <stop offset="70%" stopColor="#6b5546" stopOpacity="0.80" />
              <stop offset="100%" stopColor="#594639" stopOpacity="0.82" />
            </linearGradient>

            <filter id="kaineaMistOuter" x="-15%" y="-35%" width="130%" height="170%">
              <feGaussianBlur stdDeviation="24" />
            </filter>

            <filter id="kaineaMistInner" x="-12%" y="-30%" width="124%" height="160%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>

          {/* Diffused Outer Taupe-Brown Mist (No Hard Edge) */}
          <path
            d="M -90,48 C 430,104 1010,104 1530,48 L 1530,272 C 1010,216 430,216 -90,272 Z"
            fill="url(#kaineaMutedHalo)"
            filter="url(#kaineaMistOuter)"
          />

          {/* Muted Warm Cocoa-Taupe Biconcave Gradient Body (Zero Stroke Lines) */}
          <path
            d="M -90,62 C 430,112 1010,112 1530,62 L 1530,258 C 1010,208 430,208 -90,258 Z"
            fill="url(#kaineaMutedBody)"
            filter="url(#kaineaMistInner)"
          />
        </svg>

        <div className="footer-newsletter-inner newsletter-concave-inner">
          <div className="newsletter-copy newsletter-copy-compact">
            <h4>
              <BrandText text={t.footer.newsletterTitle} />
            </h4>
            <p>
              <BrandText text={t.footer.newsletterCopy} />
            </p>
          </div>

          <form className="newsletter-form newsletter-form-concave" onSubmit={handleNewsletter}>
            <input
              type="email"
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
            <li>
              <span className="kainea-brand">KAINÈA</span> Flagship Atelier
            </li>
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
