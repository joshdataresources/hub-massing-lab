export const TICO = {
  orbit: `<path d="M12 4a8 8 0 1 0 8 8"/><path d="M20 4v8h-8"/>`,
  pan: `<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>`,
  iso: `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>`,
  persp: `<path d="M3 20L9 6h6l6 14z"/><path d="M6 13h12"/>`,
};

export const tbtn = (k, l, t) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TICO[k]}</svg><span>${l}</span>`;
