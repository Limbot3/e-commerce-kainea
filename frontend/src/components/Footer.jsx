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
      {/* Sculpted Biconcave Curved Brown Gradient Divider (Non-Rectangular) */}
      <section className="footer-newsletter newsletter-concave-brown">
        <svg
          className="newsletter-biconcave-svg"
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="kaineaBrownOuter" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#c99b72" stopOpacity="0.85" />
              <stop offset="22%" stopColor="#7c4c2b" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#26150b" stopOpacity="1" />
              <stop offset="78%" stopColor="#7c4c2b" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#c99b72" stopOpacity="0.85" />
            </linearGradient>

            <linearGradient id="kaineaBrownCore" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#5a351d" />
              <stop offset="24%" stopColor="#24140b" />
              <stop offset="50%" stopColor="#140b06" />
              <stop offset="76%" stopColor="#24140b" />
              <stop offset="100%" stopColor="#5a351d" />
            </linearGradient>

            <linearGradient id="kaineaRimGlow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f5dfc6" stopOpacity="0.35" />
              <stop offset="50%" stopColor="#fff7ed" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#f5dfc6" stopOpacity="0.35" />
            </linearGradient>

            <filter id="kaineaSoftFeather" x="-8%" y="-20%" width="116%" height="140%">
              <feGaussianBlur stdDeviation="11" />
            </filter>

            <filter id="kaineaCoreSoft" x="-5%" y="-12%" width="110%" height="124%">
              <feGaussianBlur stdDeviation="3.5" />
            </filter>
          </defs>

          {/* Soft Feathered Bronze-Caramel Outer Biconcave Aura */}
          <path
            d="M -60,20 C 430,80 1010,80 1500,20 L 1500,220 C 1010,160 430,160 -60,220 Z"
            fill="url(#kaineaBrownOuter)"
            filter="url(#kaineaSoftFeather)"
          />

          {/* Rich Espresso-Chocolate Biconcave Sculpted Body */}
          <path
            d="M -60,28 C 430,84 1010,84 1500,28 L 1500,212 C 1010,156 430,156 -60,212 Z"
            fill="url(#kaineaBrownCore)"
            filter="url(#kaineaCoreSoft)"
          />

          {/* Subtle Luminous Champagne-Ivory Curved Rim Highlights */}
          <path
            d="M 0,30 C 430,85 1010,85 1440,30"
            fill="none"
            stroke="url(#kaineaRimGlow)"
            strokeWidth="1.5"
          />
          <path
            d="M 0,210 C 430,155 1010,155 1440,210"
            fill="none"
            stroke="url(#kaineaRimGlow)"
            strokeWidth="1.5"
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
