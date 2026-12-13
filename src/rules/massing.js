import { app } from '../app.js';
import { floorsFor, sumH } from './floors.js';
import { clamp } from '../util.js';

export function massing(b) {
  const r = b.r,
    m = b.wide ? app.S.mW[r] : app.S.mN[r],
    Wc = clamp(b.W, 60, 100),
    Ld = app.S.lotD,
    w = b.u1 - b.u0,
    area = w * Ld;
  const swA = app.S.swMode === 'fixed' ? (b.wide ? app.S.swFW : app.S.swFN)[r] : Wc * m,
    cap = (b.wide ? app.S.capW : app.S.capN)[r],
    slope = Math.max(0.1, (b.wide ? app.S.slopeW : app.S.slopeN)[r]),
    mw = app.S.minWallR[r],
    stp = app.S.stepMinR[r];
  const small = app.S.minAreaUp > 0 && area < app.S.minAreaUp,
    pts = b.pts && !small,
    cu = (b.endA || b.endB) && !small ? app.S.cornerUp : 0,
    lim = small ? Math.min(swA, cap) : cap + (pts ? app.S.pts * 10 : 0) + cu;
  const fF = (n) => floorsFor(b.type, r, n, b.wide),
    tgt = Math.min(lim, Math.max(Math.min(mw, lim), lim * b.frac) + cu),
    swT = Math.max(Math.min(mw, swA), swA * (b.swFrac || 1));
  let n = 0;
  while (n < 300 && sumH(fF(n + 1)) <= tgt + 0.01) n++;
  while (n < 300 && sumH(fF(n)) < mw - 0.01 && sumH(fF(n + 1)) <= lim + 0.01) n++;
  const cRear = app.S.cornerRear === 'none' && (b.endA || b.endB),
    rear = cRear ? 0 : Math.min(app.S.rearR[r], Ld - 15);
  let fl,
    np,
    H,
    d,
    cut = false;
  for (;;) {
    fl = fF(n);
    let y = 0;
    np = 0;
    for (const f of fl) {
      if (y + f[0] <= swT + 0.01) {
        y += f[0];
        np++;
      } else break;
    }
    if (!np && n) np = 1;
    H = sumH(fl);
    d =
      n > np
        ? Math.max((Math.min(H, cap) - (app.S.slopeFrom === 'built' ? sumH(fl.slice(0, np)) : swA)) / slope, stp)
        : 0;
    if (n > np && (Ld - rear - d < 15 || w - (b.endA ? d : 0) - (b.endB ? d : 0) < 15)) {
      n--;
      cut = true;
      continue;
    }
    break;
  }
  const nBase = fl.filter((f) => f[1] !== 'res').length,
    full = app.S.rearFromR[r] === 'c' ? Math.max(1, nBase) : 1;
  const bx = [];
  let y = 0;
  fl.forEach((f, j) => {
    const up = j >= np,
      top = y + f[0],
      kind = top > cap + 0.01 ? 'pts' : f[1];
    const v0 = up ? d : 0,
      v1 = !up && j < full ? Ld : Ld - rear,
      a0 = b.u0 + (up && b.endA ? d : 0),
      a1 = b.u1 - (up && b.endB ? d : 0),
      l = bx[bx.length - 1];
    if (l && l.kind === kind && l.v0 === v0 && l.v1 === v1 && l.a0 === a0 && l.a1 === a1 && l.fh === f[0]) l.y1 = top;
    else
      bx.push({
        a0,
        a1,
        v0,
        v1,
        y0: y,
        y1: top,
        kind,
        fh: f[0],
      });
    y = top;
  });
  let tH = 0;
  const towerOK = b.tower && !small && area >= app.S.towerArea;
  if (towerOK) {
    const ta = (app.S.towerPct / 100) * area,
      A0 = b.u0 + (n > np && b.endA ? d : 0),
      A1 = b.u1 - (n > np && b.endB ? d : 0),
      V0 = n > np ? d : 0,
      V1 = Ld - rear;
    const tw = Math.min(A1 - A0, Math.sqrt(ta)),
      td = Math.min(V1 - V0, ta / Math.max(tw, 1));
    if (tw >= 15 && td >= 15 && app.S.towerFl > 0) {
      const cu = (A0 + A1) / 2,
        cv = (V0 + V1) / 2;
      tH = app.S.towerFl * app.S.resH;
      bx.push({
        a0: cu - tw / 2,
        a1: cu + tw / 2,
        v0: cv - td / 2,
        v1: cv + td / 2,
        y0: H,
        y1: H + tH,
        kind: 'tower',
        fh: app.S.resH,
      });
    }
  }
  let gfa = 0;
  for (const q of bx) gfa += (q.a1 - q.a0) * (q.v1 - q.v0) * Math.round((q.y1 - q.y0) / q.fh);
  const cnt = (k) => fl.filter((f) => f[1] === k).length,
    bays = Math.max(1, Math.floor(w / app.S.bayW + 1e-6)),
    gCom = fl[0] && fl[0][1] === 'com';
  Object.assign(b, {
    m,
    swA,
    swT,
    cap,
    slope,
    lim,
    area,
    small,
    ptsUsed: pts,
    towerBlocked: b.tower && !towerOK,
    fl,
    nf: n,
    np,
    H,
    Hall: H + tH,
    tH,
    d,
    rear,
    full,
    swBuilt: sumH(fl.slice(0, np)),
    gfa,
    boxes: bx,
    nCom: cnt('com'),
    nOff: cnt('off'),
    nRes: cnt('res'),
    nMfg: cnt('mfg'),
    nPts: fl.reduce((a, f, j) => a + (sumH(fl.slice(0, j + 1)) > cap + 0.01 ? 1 : 0), 0),
    cut,
    bays,
    storefronts: gCom ? bays : 0,
    upperCom: Math.max(0, cnt('com') - (gCom ? 1 : 0)) * bays,
  });
}

/* ---------- selection ---------- */
