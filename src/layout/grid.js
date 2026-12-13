import { app } from '../app.js';
import { autoZones } from './hub.js';

export function layout() {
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
  }
}

/** How far water reaches out from the board's edge, on each side that has it. */
export const WATER_REACH = 520;

/** Sides of the board with water: north, south, east, west. */
export const waterSides = (S) => ({ n: !!S.waterN, s: !!S.waterS, e: !!S.waterE, w: !!S.waterW });

export function init() {
  /* ---------- board layout ---------- */
  app.G = {};
}
