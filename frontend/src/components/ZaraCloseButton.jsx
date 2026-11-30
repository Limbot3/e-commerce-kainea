import React from 'react';

/**
 * Zara-Inspired Architectural `X` Close Button
 * Two ultra-thin 1px hairlines that scissor open on mount and spin 90° smoothly on hover.
 */
export default function ZaraCloseButton({
  onClick,
  variant = 'dark',
  size = 20,
  className = '',
  ariaLabel = 'Close',
  title,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`zara-x-btn zara-x-${variant} ${className}`.trim()}
      aria-label={ariaLabel}
      title={title || ariaLabel}
    >
      <span
        className="zara-x-icon"
        style={{ width: `${size}px`, height: `${size}px` }}
        aria-hidden="true"
      >
        <span className="zara-x-line zara-x-line-a" />
        <span className="zara-x-line zara-x-line-b" />
      </span>
    </button>
  );
}
