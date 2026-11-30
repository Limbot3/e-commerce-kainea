import React from 'react';

export function renderBrandText(text) {
  if (typeof text !== 'string') return text;
  // Use Parisian font ONLY when KAINÈA appears standalone/independent,
  // keeping the original font when KAINÈA is part of a sentence or paragraph.
  if (/^kain[eè]a$/i.test(text.trim())) {
    return <span className="kainea-brand">{text}</span>;
  }
  return text;
}

export default function BrandText({ text, children }) {
  const value = text !== undefined ? text : children;
  return <>{renderBrandText(value)}</>;
}
