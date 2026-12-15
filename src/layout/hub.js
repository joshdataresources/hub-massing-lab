import { app } from '../app.js';

export const interXY = (q) => [app.G.ax[q[0]] + app.G.aw[q[0]] / 2, app.G.az[q[1]] + app.G.sw[q[1]] / 2];

/** An elevated station, in ft: its length, and how far its platforms and roof stand over the deck height. A look. */
export const PLATFORM = { len: 240, up: 9, roof: 20 };

/** How high a station's pin points: the ground, or the roof of an elevated one. */
export const stationY = (q) => (q[2] === 'e' ? app.S.elevRailH + PLATFORM.roof + 2 : 0);

export function centerXY() {
  if (!app.S.centerAuto && Array.isArray(app.S.center)) return app.S.center;
  const p = (app.S.stations || []).map(interXY);
  if (!p.length) return [0, 0];
  return [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
}

export function stationXY() {
  return centerXY();
}

export function ringOf(i, k) {
  const [sx, sz] = stationXY(),
    m = (Math.abs(app.G.bx[i] + app.G.L / 2 - sx) + Math.abs(app.G.bz[k] + app.G.D / 2 - sz)) / (app.S.walk * 88);
  return m <= 5 ? 'r1' : m <= 10 ? 'r2' : m <= 20 ? 'r3' : 'ex';
}

export function autoZones(keep) {
  for (let k = 0; k < app.G.nbz; k++)
    for (let i = 0; i < app.G.nbx; i++) {
      const j = k * app.G.nbx + i;
      if (
        keep &&
        (app.S.zones[j] === 'park' || app.S.zones[j] === 'ind' || (keep === 'follow' && app.S.zones[j] === 'blank'))
      )
        continue;
      app.S.zones[j] = ringOf(i, k);
    }
}

/* ---------- geometry accumulators ---------- */
