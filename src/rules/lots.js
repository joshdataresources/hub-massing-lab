import { app } from '../app.js';
import { rnd } from '../state/random.js';

export /* ---------- blocks ---------- */
function defType(r, i, k, f, p) {
  if (rnd(i, k, f, p, 11) < app.S.hold[r] / 100) return 'hold';
  if (r === 2 && rnd(i, k, f, p, 12) < app.S.mfgShare / 100) return 'mfg';
  return (app.S.comMode === 'pct' ? app.S.comPct[r] : app.S.comFl[r]) > 0 ? 'mixed' : 'res';
}

export const lotsFor = (r, sf) =>
  Math.max(1, Math.ceil(((sf != null ? sf : app.S.minLotSF[r]) - 0.01) / (app.S.lotW * app.S.lotD)));

export function defSizes(n, r, i, k, f) {
  const a = [];
  let p = 0;
  const mn = Math.max(1, Math.min(lotsFor(r), app.S.lotsMax[r])),
    mx = Math.max(mn, app.S.lotsMax[r]);
  while (p < n) {
    const c = Math.min(n - p, mn + Math.floor(rnd(i, k, f, p, 5) * (mx - mn + 1)));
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

export const RLOTS = new Proxy(
  {},
  {
    get: (o, z) => (RI[z] != null ? lotsFor(RI[z]) : undefined),
  },
);
