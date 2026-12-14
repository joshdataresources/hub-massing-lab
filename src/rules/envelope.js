/* Pure: every input is passed in. cfg is the board settings (app.S or a draft of it). */
import { floorsFor, sumH } from './floors.js';
import { slopeOf } from './massing.js';
import { clamp } from '../util.js';

export function prof(cfg, r, wide) {
  const m = wide ? cfg.mW[r] : cfg.mN[r],
    W = wide ? Math.max(cfg.avenue, 75) : cfg.street,
    swA = cfg.swMode === 'fixed' ? (wide ? cfg.swFW : cfg.swFN)[r] : clamp(W, 60, 100) * m;
  const cap = (wide ? cfg.capW : cfg.capN)[r],
    sl = Math.max(0.1, slopeOf(cfg, r, wide)),
    swMax = Math.min(swA, cap),
    mw = Math.min(cfg.minWallR[r], swMax),
    Ld = cfg.lotD,
    rear = Math.min(cfg.rearR[r], Ld - 15),
    vr = Ld - rear,
    stp = Math.min(cfg.stepMinR[r], vr),
    lim = cap + cfg.pts * 10;
  const fF = (n) => floorsFor(cfg, 'mixed', r, n, wide);
  let nMax = 0;
  while (nMax < 200 && sumH(fF(nMax + 1)) <= cap + 0.01) nMax++;
  const mk = (minMode) => {
    let n = nMax;
    for (;;) {
      const fl = fF(n);
      let np = 0,
        y = 0;
      if (minMode) {
        while (np < n && y < mw - 0.01) {
          y += fl[np][0];
          np++;
        }
        if (y > swMax + 0.01) {
          np = 0;
          y = 0;
        }
      }
      if (!minMode || !np) {
        np = 0;
        y = 0;
        for (const f of fl) {
          if (y + f[0] <= swMax + 0.01) {
            y += f[0];
            np++;
          } else break;
        }
      }
      if (!np && n) np = 1;
      const H = sumH(fl),
        wb = sumH(fl.slice(0, np)),
        d = n > np ? Math.max((H - (cfg.slopeFrom === 'built' ? wb : swA)) / sl, stp) : 0;
      if (n > np && vr - d < 15) {
        n--;
        continue;
      }
      return {
        fl,
        n,
        np,
        H,
        wb,
        d,
      };
    }
  };
  const A = mk(0),
    B = mk(1),
    nc = A.fl.filter((f) => f[1] !== 'res').length,
    full = Math.min(Math.max(1, Math.round(+cfg.rearFromR[r]) || 1), Math.max(1, nc)),
    fullH = sumH(A.fl.slice(0, full));
  const vAt = (h, w0) => Math.min(vr, Math.max(stp, (h - w0) / sl));
  const env = (w0) => {
    const a = [[0, w0]];
    if (w0 < cap) {
      const v = (cap - w0) / sl;
      a.push(v <= vr ? [v, cap] : [vr, w0 + sl * vr]);
    }
    return a;
  };
  return {
    r,
    wide,
    W,
    m,
    swA,
    swMax,
    mw,
    cap,
    sl,
    lim,
    Ld,
    rear,
    vr,
    stp,
    A,
    B,
    nc,
    full,
    fullH,
    comTop: sumH(A.fl.slice(0, nc)),
    vAt,
    env,
  };
}
