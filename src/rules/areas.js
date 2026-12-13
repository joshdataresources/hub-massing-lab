/* Pure: every input is passed in. cfg is the board settings (app.S or a draft of it). */
import { clamp } from '../util.js';

export function areaSnap(cfg, G, i, k, x) {
  const L = G.L,
    Ld = cfg.lotD,
    inner = L - 2 * Ld,
    c = [0];
  if (inner >= cfg.lotW) {
    const n = Math.max(1, Math.floor(inner / cfg.lotW)),
      uw = inner / n;
    for (let j = 0; j <= n; j++) c.push(Ld + j * uw);
  } else c.push(L / 2);
  c.push(L);
  if (cfg.areaShare >= 1) return [0, L];
  const w = cfg.areaShare * L,
    cx = clamp(x - G.bx[i], w / 2, L - w / 2),
    sn = (v) => c.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  let a0 = sn(cx - w / 2),
    a1 = sn(cx + w / 2);
  if (a1 <= a0 + 0.1) a1 = c.find((v) => v > a0 + 0.1) || L;
  return [a0, a1];
}
