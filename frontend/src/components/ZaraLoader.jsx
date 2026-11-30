import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Initial Editorial Splash Curtain — Zara Minimalist Runway Reveal
 */
export function ZaraInitialLoader() {
  const [phase, setPhase] = useState('visible'); // 'visible' -> 'exiting' -> 'done'

  useEffect(() => {
    const exitTimer = setTimeout(() => setPhase('exiting'), 520);
    const doneTimer = setTimeout(() => setPhase('done'), 1020);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      className={`zara-splash-veil ${phase === 'exiting' ? 'is-exiting' : ''}`}
      aria-hidden="true"
    >
      <div className="zara-splash-inner">
        <span className="zara-splash-wordmark">KAINÈA</span>
        <div className="zara-hairline-track">
          <span className="zara-hairline-runner" />
        </div>
      </div>
    </div>
  );
}

/**
 * Top Viewport Hairline Progress Bar on SPA Route Transitions
 */
export function ZaraRouteProgress() {
  const location = useLocation();
  const [active, setActive] = useState(false);

  useEffect(() => {
    setActive(true);
    const timer = setTimeout(() => setActive(false), 460);
    return () => clearTimeout(timer);
  }, [location.pathname, location.search]);

  return (
    <div className={`zara-top-progress ${active ? 'is-active' : ''}`} aria-hidden="true">
      <span className="zara-top-progress-bar" />
    </div>
  );
}

/**
 * Inline Minimalist Zara Loader for PDP, Orders, Wishlist & Courier Lookup
 */
export function ZaraInlineLoader({ label = 'LOADING' }) {
  return (
    <div className="zara-inline-loader" role="status" aria-live="polite">
      <span className="zara-inline-loader-text">{label}</span>
      <div className="zara-hairline-track">
        <span className="zara-hairline-runner" />
      </div>
    </div>
  );
}

/**
 * Architectural Product Grid Shimmer Skeleton (Zara Catalog Feel)
 */
export function ZaraProductGridSkeleton({ count = 4 }) {
  return (
    <div className="products-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div className="zara-skeleton-card" key={idx}>
          <div className="zara-skeleton-media" />
          <div className="zara-skeleton-line zara-skeleton-w70" />
          <div className="zara-skeleton-line zara-skeleton-w40" />
        </div>
      ))}
    </div>
  );
}
