import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import BrandText from '../components/BrandText';

export default function LegalPage({ docType = 'privacy' }) {
  const { t, openCookieModal } = useStore();
  const isCookies = docType === 'cookies';
  const doc = isCookies ? t.legal.cookies : t.legal.privacy;

  useEffect(() => {
    document.title = isCookies ? t.pageTitles.cookies : t.pageTitles.privacy;
  }, [isCookies, t]);

  return (
    <main className="legal-page">
      <div className="legal-hero">
        <div className="legal-hero-inner">
          <p className="section-eyebrow">{t.legal.eyebrow}</p>
          <h1 className="legal-title">
            <BrandText text={doc.title} />
          </h1>
          <p className="legal-updated">{t.legal.updated}</p>

          <div className="legal-tabs">
            <Link
              to="/privacy-policy"
              className={`legal-tab ${!isCookies ? 'active' : ''}`}
            >
              {t.legal.tabPrivacy}
            </Link>
            <Link
              to="/cookie-policy"
              className={`legal-tab ${isCookies ? 'active' : ''}`}
            >
              {t.legal.tabCookies}
            </Link>
          </div>
        </div>
      </div>

      <div className="legal-body">
        <p className="legal-lead justify-copy">
          <BrandText text={doc.lead} />
        </p>

        {isCookies && (
          <div className="legal-cookie-cta-bar">
            <span>
              <BrandText text={t.cookies.modalIntro} />
            </span>
            <button
              type="button"
              className="btn-outline-dark legal-cookie-pref-btn"
              onClick={openCookieModal}
            >
              {t.legal.manageCookiesBtn}
            </button>
          </div>
        )}

        {doc.sections.map((sec, idx) => (
          <section className="legal-section" key={idx}>
            <h2>
              <BrandText text={sec.heading} />
            </h2>
            {(sec.paragraphs || []).map((p, pIdx) => (
              <p key={pIdx} className="justify-copy">
                <BrandText text={p} />
              </p>
            ))}
            {sec.bullets && sec.bullets.length > 0 && (
              <ul className="legal-bullets">
                {sec.bullets.map((b, bIdx) => (
                  <li key={bIdx}>
                    <BrandText text={b} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {isCookies && doc.storageRows && (
          <section className="legal-section">
            <h2>
              <BrandText text={doc.storageHeading} />
            </h2>
            <div className="table-scroll">
              <table className="legal-storage-table">
                <thead>
                  <tr>
                    <th>{doc.colKey}</th>
                    <th>{doc.colCategory}</th>
                    <th>{doc.colPurpose}</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.storageRows.map((row, idx) => (
                    <tr key={idx}>
                      <td>
                        <code>{row.key}</code>
                      </td>
                      <td>{row.category}</td>
                      <td>
                        <BrandText text={row.purpose} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <div className="legal-contact-card">
          <h3>
            <BrandText text={t.legal.contactCardTitle} />
          </h3>
          <p>
            <BrandText text={t.legal.contactCardCopy} />
          </p>
          <div className="legal-contact-meta">
            <span>
              <span className="kainea-brand">KAINÈA</span> Flagship Atelier — Jl. Kemang Raya No. 18, Jakarta Selatan
            </span>
            <a href="mailto:concierge@kainea.id">concierge@kainea.id</a>
          </div>
        </div>

        <div style={{ marginTop: 32 }}>
          <Link to="/#catalog" className="text-link-muted">
            <BrandText text={t.legal.backToShop} />
          </Link>
        </div>
      </div>
    </main>
  );
}
