import { app } from '../app.js';
import { layout } from './grid.js';

/* ---------- growing the board without losing its layout ---------- */

/**
 * Pure: moves everything saved by block, street or lot position when the board gains or loses
 * blocks. add gives the blocks each side gains, negative when it loses them: w and e are columns,
 * n and s rows. What falls off the board is dropped. New blocks get a null zone, which layout()
 * fills as on a fresh board. S.grow keeps the running count, so seeded choices stay with their block.
 */
export function resizeLayout(S, nbx, nbz, add) {
  const w = add.w || 0,
    e = add.e || 0,
    n = add.n || 0,
    s = add.s || 0,
    nx = nbx + w + e,
    nz = nbz + n + s,
    inBoard = (i, k) => i >= 0 && i < nx && k >= 0 && k < nz;

  const zones = Array(nx * nz).fill(null);
  if (Array.isArray(S.zones) && S.zones.length === nbx * nbz)
    for (let k = 0; k < nbz; k++)
      for (let i = 0; i < nbx; i++) if (inBoard(i + w, k + n)) zones[(k + n) * nx + i + w] = S.zones[k * nbx + i];
  S.zones = zones;

  // Street lines sit between blocks, so a board nx blocks across has nx + 1 avenues. New ones are
  // set as on a fresh board.
  const lines = (old, len, d, fresh, nlen) => {
    const out = Array(nlen + 1).fill(fresh);
    if (Array.isArray(old) && old.length === len + 1)
      old.forEach((t, j) => {
        if (j + d >= 0 && j + d <= nlen) out[j + d] = t;
      });
    return out;
  };
  S.av = lines(S.av, nbx, w, 'w', nx);
  S.st = lines(S.st, nbz, n, 'n', nz);

  // Elevated lines are keyed by street: a3 is avenue 3, s5 is street 5. Where one stops moves with its blocks.
  // An end that falls off the board opens up to the new edge, and a line with nothing left on the board goes.
  const elev = {},
    ends = {};
  for (const key in S.elev || {}) {
    const av = key[0] === 'a',
      j = +key.slice(1) + (av ? w : n),
      [d, len] = av ? [n, nz] : [w, nx];
    if (j < 0 || j > (av ? nx : nz)) continue;
    const [lo, hi] = ((S.elevEnds || {})[key] || [null, null]).map((f) => (f == null ? null : f + d));
    if ((lo != null && lo >= len) || (hi != null && hi <= 0)) continue;
    const e2 = [lo > 0 ? lo : null, hi != null && hi < len ? hi : null];
    elev[key[0] + j] = S.elev[key];
    if (e2[0] != null || e2[1] != null) ends[key[0] + j] = e2;
  }
  S.elev = elev;
  S.elevEnds = ends;

  // Stations stand on street corners, so a corner on the board's edge counts.
  S.stations = (S.stations || [])
    .map((q) => [q[0] + w, q[1] + n, ...q.slice(2)])
    .filter((q) => q[0] >= 0 && q[0] <= nx && q[1] >= 0 && q[1] <= nz);
  S.station = null;

  S.areas = (S.areas || []).map((a) => ({ ...a, i: a.i + w, k: a.k + n })).filter((a) => inBoard(a.i, a.k));

  // Lot groups, building edits and storefront picks are keyed "column,row,face..." for their block.
  const rekey = (o) => {
    const out = {};
    for (const key in o || {}) {
      const m = /^(-?\d+),(-?\d+),(.*)$/.exec(key);
      if (!m) continue;
      const i = +m[1] + w,
        k = +m[2] + n;
      if (inBoard(i, k)) out[`${i},${k},${m[3]}`] = o[key];
    }
    return out;
  };
  S.groups = rekey(S.groups);
  S.bo = rekey(S.bo);
  S.sf = rekey(S.sf);

  const g = S.grow || {};
  S.grow = { n: (g.n || 0) + n, s: (g.s || 0) + s, w: (g.w || 0) + w, e: (g.e || 0) + e };
}

/**
 * Pure: the side a section is added to (more > 0) or taken from. Across grows inland, away from
 * the water. Deep grows on the side without water. With water on both or neither, it alternates
 * north then south, and takes sections back in the reverse order.
 */
export function sideFor(S, key, more) {
  if (key === 'secX') return S.waterE && !S.waterW ? 'w' : 'e';
  if (S.waterN && !S.waterS) return 's';
  if (S.waterS && !S.waterN) return 'n';
  const g = S.grow || {},
    n = g.n || 0,
    s = g.s || 0;
  return more ? (n <= s ? 'n' : 's') : n > s ? 'n' : 's';
}

/** Sets Sections across or Sections deep to v, keeping the layout on the blocks that stay. */
export function resizeBoard(key, v) {
  const S = app.S,
    from = S[key];
  if (!(v !== from && v >= 1)) return;
  layout();
  const G0 = app.G,
    sum = { n: 0, s: 0, w: 0, e: 0 };
  let nbx = G0.nbx,
    nbz = G0.nbz;
  for (let c = from; c !== v; c += v > from ? 1 : -1) {
    const d = v > from ? 3 : -3,
      side = sideFor(S, key, d > 0);
    resizeLayout(S, nbx, nbz, { [side]: d });
    sum[side] += d;
    if (key === 'secX') nbx += d;
    else nbz += d;
  }
  S[key] = v;
  // A center placed by hand is a point on the board. The board stays centered on the origin, so the
  // point moves with the blocks around it.
  const i0 = Math.max(0, -sum.w),
    k0 = Math.max(0, -sum.n),
    bx0 = G0.bx[i0],
    bz0 = G0.bz[k0];
  // geometry first, then the new blocks' zones, which depend on where the center is
  layout(false);
  if (!S.centerAuto && Array.isArray(S.center))
    S.center = [S.center[0] + app.G.bx[i0 + sum.w] - bx0, S.center[1] + app.G.bz[k0 + sum.n] - bz0];
  layout();
}
