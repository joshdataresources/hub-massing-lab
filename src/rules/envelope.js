import { app } from '../app.js';
import { floorsFor, sumH } from './floors.js';
import { clamp } from '../util.js';

export function prof(r, wide) {
  const m = wide ? app.S.mW[r] : app.S.mN[r],
    W = wide ? Math.max(app.S.avenue, 75) : app.S.street,
    swA = app.S.swMode === 'fixed' ? (wide ? app.S.swFW : app.S.swFN)[r] : clamp(W, 60, 100) * m;
  const cap = (wide ? app.S.capW : app.S.capN)[r],
    sl = Math.max(0.1, (wide ? app.S.slopeW : app.S.slopeN)[r]),
    swMax = Math.min(swA, cap),
    mw = Math.min(app.S.minWallR[r], swMax),
    Ld = app.S.lotD,
    rear = Math.min(app.S.rearR[r], Ld - 15),
    vr = Ld - rear,
    stp = Math.min(app.S.stepMinR[r], vr),
    lim = cap + app.S.pts * 10;
  const fF = (n) => floorsFor('mixed', r, n, wide);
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
        d = n > np ? Math.max((H - (app.S.slopeFrom === 'built' ? wb : swA)) / sl, stp) : 0;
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
    full = app.S.rearFromR[r] === 'c' ? Math.max(1, nc) : 1,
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
