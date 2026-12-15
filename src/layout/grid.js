import { app } from '../app.js';
import { autoZones, ringOf } from './hub.js';

/** Sets the board's geometry from S. fill false leaves blocks a resize just added without a zone. */
export function layout(fill = true) {
  const nbx = app.S.secX * 3,
    nbz = app.S.secZ * 3,
    L = app.S.blockLen,
    D = 2 * app.S.lotD;
  if (!Array.isArray(app.S.av) || app.S.av.length !== nbx + 1) app.S.av = Array(nbx + 1).fill('w');
  if (!Array.isArray(app.S.st) || app.S.st.length !== nbz + 1) app.S.st = Array(nbz + 1).fill('n');
  const EV = app.S.elev || {},
    aw = app.S.av.map((t, i) => {
      const w = t === 'w' ? app.S.avenue : app.S.street;
      return EV['a' + i] === 'hwy' ? Math.max(w, app.S.hwyW) : w;
    }),
    sw = app.S.st.map((t, k) => {
      const w = t === 'w' ? app.S.avenue : app.S.street;
      return EV['s' + k] === 'hwy' ? Math.max(w, app.S.hwyW) : w;
    });
  const ax = [],
    bx = [],
    az = [],
    bz = [];
  let x = 0,
    z = 0;
  for (let i = 0; i <= nbx; i++) {
    ax.push(x);
    x += aw[i];
    if (i < nbx) {
      bx.push(x);
      x += L;
    }
  }
  for (let k = 0; k <= nbz; k++) {
    az.push(z);
    z += sw[k];
    if (k < nbz) {
      bz.push(z);
      z += D;
    }
  }
  const sx = (v) => v - x / 2,
    sz = (v) => v - z / 2;
  app.G = {
    nbx,
    nbz,
    L,
    D,
    aw,
    sw,
    ax: ax.map(sx),
    bx: bx.map(sx),
    az: az.map(sz),
    bz: bz.map(sz),
    W: x,
    Z: z,
    faceSizes: {},
  };
  if (!Array.isArray(app.S.stations) || !app.S.stations.length)
    app.S.stations = [Array.isArray(app.S.station) ? app.S.station : [Math.round(nbx * 0.55), Math.round(nbz / 2)]];
  app.S.stations = app.S.stations.filter((q) => Array.isArray(q) && q[0] <= nbx && q[1] <= nbz);
  if (!app.S.stations.length) app.S.stations = [[Math.round(nbx * 0.55), Math.round(nbz / 2)]];
  if (!Array.isArray(app.S.zones) || app.S.zones.length !== nbx * nbz) {
    app.S.zones = Array(nbx * nbz).fill('r3');
    autoZones(false);
    if (app.S.waterW) for (let k = 0; k < nbz; k++) app.S.zones[k * nbx] = 'ind';
    const pi = app.S.stations[0][0] - 1,
      pk = app.S.stations[0][1];
    if (pi > 0 && pk < nbz) app.S.zones[pk * nbx + pi] = 'park';
  } else if (fill && app.S.zones.includes(null)) fillNew(nbx, nbz);
}

/**
 * Zones for blocks a bigger board just gained (resize.js leaves them null): the ring they fall in,
 * as on a fresh board. Along a waterfront a new block continues the industrial strip when the
 * nearest block on that edge is industrial.
 */
function fillNew(nbx, nbz) {
  const Z = app.S.zones,
    ws = waterSides(app.S),
    nearest = (cells) => cells.map((j) => Z[j]).find((z) => z != null),
    edge = (i, k) => {
      const byDist = (a, b) => a.d - b.d,
        col = (ii) =>
          Array.from({ length: nbz }, (_, kk) => ({ j: kk * nbx + ii, d: Math.abs(kk - k) }))
            .sort(byDist)
            .map((c) => c.j),
        row = (kk) =>
          Array.from({ length: nbx }, (_, ii) => ({ j: kk * nbx + ii, d: Math.abs(ii - i) }))
            .sort(byDist)
            .map((c) => c.j);
      return (
        (ws.w && i === 0 && nearest(col(0)) === 'ind') ||
        (ws.e && i === nbx - 1 && nearest(col(nbx - 1)) === 'ind') ||
        (ws.n && k === 0 && nearest(row(0)) === 'ind') ||
        (ws.s && k === nbz - 1 && nearest(row(nbz - 1)) === 'ind')
      );
    };
  const fresh = [];
  for (let k = 0; k < nbz; k++) for (let i = 0; i < nbx; i++) if (Z[k * nbx + i] == null) fresh.push([i, k]);
  // decide every new block before setting any, so new blocks don't copy each other
  const ind = fresh.map(([i, k]) => edge(i, k));
  fresh.forEach(([i, k], q) => (Z[k * nbx + i] = ind[q] ? 'ind' : ringOf(i, k)));
}

/** How far water reaches out from the board's edge, on each side that has it. */
export const WATER_REACH = 520;

/** Sides of the board with water: north, south, east, west. */
export const waterSides = (S) => ({ n: !!S.waterN, s: !!S.waterS, e: !!S.waterE, w: !!S.waterW });

export function init() {
  /* ---------- board layout ---------- */
  app.G = {};
}
