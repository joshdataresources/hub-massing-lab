import { build } from './build.js';
import { readColors } from './materials.js';

export function retheme() {
  readColors();
  build();
}

export function init() {
  new MutationObserver(retheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);
  } catch (e) {}
}
