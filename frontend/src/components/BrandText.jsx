import React from 'react';

export function renderBrandText(text) {
  if (typeof text !== 'string' || !/kain[eè]a/i.test(text)) {
    return text;
  }

  const parts = text.split(/(KAINÈA|Kainea|KAINEA)/g);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (part === 'KAINÈA' || part === 'Kainea' || part === 'KAINEA') {
      const prev = parts[idx - 1] || '';
      const next = parts[idx + 1] || '';
      // Keep email domains (@kainea.id) and promo codes (KAINEA10) untouched
      if (prev.endsWith('@') || next.startsWith('.') || /^\d/.test(next)) {
        return part;
      }
      return (
        <span key={idx} className="kainea-brand">
          {part}
        </span>
      );
    }
    return part;
  });
}

export default function BrandText({ text, children }) {
  const value = text !== undefined ? text : children;
  return <>{renderBrandText(value)}</>;
}
