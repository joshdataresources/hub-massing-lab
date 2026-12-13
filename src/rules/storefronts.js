import { app } from '../app.js';
import { SF } from '../state/catalog.js';
import { rnd } from '../state/random.js';

export function pickSF(a, b, c, d) {
  const w = (t) => Math.max(0, +app.S.mix[t[0]] || 0),
    tot = SF.reduce((x, t) => x + w(t), 0);
  if (!tot) return 'vac';
  let x = rnd(a, b, c, d, 41) * tot;
  for (const t of SF) {
    x -= w(t);
    if (x < 0) return t[0];
  }
  return 'vac';
}

/* ---------- board layout ---------- */
