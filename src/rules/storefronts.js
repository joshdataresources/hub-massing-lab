/* Pure: every input is passed in. cfg is the board settings (app.S or a draft of it). */
import { SF } from '../state/catalog.js';
import { hash } from './random.js';

export function pickSF(cfg, a, b, c, d) {
  const w = (t) => Math.max(0, +cfg.mix[t[0]] || 0),
    tot = SF.reduce((x, t) => x + w(t), 0);
  if (!tot) return 'vac';
  let x = hash(cfg.seed, a, b, c, d, 41) * tot;
  for (const t of SF) {
    x -= w(t);
    if (x < 0) return t[0];
  }
  return 'vac';
}

/* ---------- board layout ---------- */
