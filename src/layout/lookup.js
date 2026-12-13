import { app } from '../app.js';
import { clamp } from '../util.js';

export function blockAt(x, z) {
  const i = app.G.bx.findIndex((v) => x >= v && x <= v + app.G.L),
    k = app.G.bz.findIndex((v) => z >= v && z <= v + app.G.D);
  return i >= 0 && k >= 0
    ? {
        i,
        k,
      }
    : null;
}

/* ---------- hover ---------- */

export function vLot(x, z) {
  const bk = blockAt(x, z);
  if (!bk) return null;
  const { i, k } = bk,
    x0 = app.G.bx[i],
    z0 = app.G.bz[k],
    L = app.G.L,
    D = app.G.D,
    Ld = app.S.lotD,
    lx = x - x0,
    lz = z - z0,
    inner = L - 2 * Ld;
  let f, u;
  if (lx < Ld) {
    f = 0;
    u = lz;
  } else if (lx > L - Ld) {
    f = 1;
    u = lz;
  } else if (inner < app.S.lotW)
    return {
      bk,
    };
  else if (lz < D / 2) {
    f = 2;
    u = lx - Ld;
  } else {
    f = 3;
    u = lx - Ld;
  }
  const len = f < 2 ? D : inner,
    n = Math.max(1, Math.floor(len / app.S.lotW)),
    uw = len / n,
    pt = [
      (a, b) => [x0 + b, z0 + a],
      (a, b) => [x0 + L - b, z0 + a],
      (a, b) => [x0 + Ld + a, z0 + b],
      (a, b) => [x0 + Ld + a, z0 + D - b],
    ][f];
  return {
    bk,
    f,
    n,
    uw,
    pt,
    lot: clamp(Math.floor(u / uw), 0, n - 1),
  };
}

export function lotAt(x, z) {
  const bk = blockAt(x, z);
  if (!bk) return null;
  const { i, k } = bk,
    x0 = app.G.bx[i],
    z0 = app.G.bz[k],
    L = app.G.L,
    D = app.G.D,
    Ld = app.S.lotD,
    lx = x - x0,
    lz = z - z0;
  let f, u;
  if (lx < Ld) {
    f = 0;
    u = lz;
  } else if (lx > L - Ld) {
    f = 1;
    u = lz;
  } else if (lz < D / 2) {
    f = 2;
    u = lx - Ld;
  } else {
    f = 3;
    u = lx - Ld;
  }
  const fk = `${i},${k},${f}`,
    F = app.G.faces[fk],
    sizes = app.G.faceSizes[fk];
  if (!F || !sizes) return null;
  const n = sizes.reduce((a, c) => a + c, 0),
    uw = F.len / n,
    lot = clamp(Math.floor(u / uw), 0, n - 1);
  let p = 0;
  for (const c of sizes) {
    if (lot < p + c)
      return {
        i,
        k,
        f,
        fk,
        lot,
        gStart: p,
        gSize: c,
        uw,
        n,
      };
    p += c;
  }
  return null;
}

export const isEmptyLot = (lt) => lt && (app.S.bo[lt.fk + ':' + lt.gStart] || {}).type === 'empty';

export function nearStreet(x, z) {
  let ai = -1,
    da = 1e9,
    sj = -1,
    ds = 1e9;
  app.G.ax.forEach((v, i) => {
    const d = Math.abs(x - (v + app.G.aw[i] / 2)) - app.G.aw[i] / 2;
    if (d < da) {
      da = d;
      ai = i;
    }
  });
  app.G.az.forEach((v, k) => {
    const d = Math.abs(z - (v + app.G.sw[k] / 2)) - app.G.sw[k] / 2;
    if (d < ds) {
      ds = d;
      sj = k;
    }
  });
  if (Math.min(da, ds) > 60)
    return {
      ai: -1,
      sj: -1,
    };
  return da <= ds
    ? {
        ai,
        sj: -1,
      }
    : {
        ai: -1,
        sj,
      };
}

export function areaAt(i, k, x) {
  const lx = x - app.G.bx[i];
  return (app.S.areas || []).find((a) => a.i === i && a.k === k && lx >= a.a0 && lx <= a.a1);
}
