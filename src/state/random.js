import { app } from '../app.js';

export function rnd(a, b, c, d, e) {
  let h = Math.imul((app.S.seed | 0) + 1, 0x9e3779b1);
  for (const v of [a, b, c, d, e]) {
    h = Math.imul(h ^ ((v | 0) + 0x7f4a7c15), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}
