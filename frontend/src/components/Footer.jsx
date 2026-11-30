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
      {/* Subscribe Section with Concave Warm Brown Horizon Gradient */}
      <section className="footer-newsletter newsletter-concave-brown">
        <div className="newsletter-top-cap" aria-hidden="true" />
        <div className="newsletter-dome-top" aria-hidden="true" />
        <div className="newsletter-horizon-beam" aria-hidden="true" />
        <div className="newsletter-dome-bottom" aria-hidden="true" />
        <div className="newsletter-bottom-cap" aria-hidden="true" />

        <div className="footer-newsletter-inner newsletter-concave-inner">
          <div className="newsletter-copy newsletter-copy-centered">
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

        <div className="newsletter-concave-stage" aria-hidden="true">
          <div className="newsletter-bottom-pill-row">
            <span className="newsletter-pill-line newsletter-pill-line-left" />
            <span className="newsletter-bottom-pill">
              <BrandText text={t.footer.horizonBadge} />
            </span>
            <span className="newsletter-pill-line newsletter-pill-line-right" />
          </div>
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
