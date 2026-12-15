/* Pure: every input is passed in. cfg is the board settings (app.S or a draft of it). */
import { hash, seedIK } from './random.js';

/** Default building type for a lot group: holdout, manufacturing (Ring 3 only), mixed use or residential. */
export function defType(cfg, r, i, k, f, p) {
  [i, k] = seedIK(cfg, i, k);
  if (hash(cfg.seed, i, k, f, p, 11) < cfg.hold[r] / 100) return 'hold';
  if (r === 2 && hash(cfg.seed, i, k, f, p, 12) < cfg.mfgShare / 100) return 'mfg';
  return (cfg.comMode === 'pct' ? cfg.comPct[r] : cfg.comFl[r]) > 0 ? 'mixed' : 'res';
}

/** Lots one building needs to reach the ring's smallest lot area (or sf when given). */
export const lotsFor = (cfg, r, sf) =>
  Math.max(1, Math.ceil(((sf != null ? sf : cfg.minLotSF[r]) - 0.01) / (cfg.lotW * cfg.lotD)));

/** Splits n lots on a face into buildings of seeded sizes. */
export function defSizes(cfg, n, r, i, k, f) {
  [i, k] = seedIK(cfg, i, k);
  const a = [];
  let p = 0;
  const mn = Math.max(1, Math.min(lotsFor(cfg, r), cfg.lotsMax[r])),
    mx = Math.max(mn, cfg.lotsMax[r]);
  while (p < n) {
    const c = Math.min(n - p, mn + Math.floor(hash(cfg.seed, i, k, f, p, 5) * (mx - mn + 1)));
    a.push(c);
    p += c;
  }
  return a;
}

export const RI = {
  r1: 0,
  r2: 1,
  r3: 2,
};
