/* Pure: an NYC Ferry boat and its floating landing at the end of a pier, as simple solids. */

// Published sizes, in ft. Boat: the 150 passenger boats, 85.3 long and 26.3 wide (Hornblower Marine, John Deere).
export const BOAT = { len: 85.3, beam: 26.3 };
// Landing: the 2026 design for Hunters Point South, with one of its two gangways (NYS Dept of State, F-2026-0372).
export const LANDING = { barge: [35, 90], gangway: [76, 8], pile: 3, piles: 6 };
// Heights, and where the decks and windows fall, follow a picture of the boat. A look, not measurements.
const SEA = -2,
  DECK = 4,
  FLOAT = 3;

// A solid is 8 corners: 4 around the bottom, then the 4 above them. Each side lists its corners as seen
// from outside: bottom left, bottom right, top right, top left.
const BOTTOM_TO_TOP = { w: [0, 3, 7, 4], e: [2, 1, 5, 6], s: [3, 2, 6, 7], n: [1, 0, 4, 5], top: [7, 6, 5, 4] };
export const SIDES = Object.keys(BOTTOM_TO_TOP);

/** The corners of one side of a solid. */
export const corners = (c, side) => BOTTOM_TO_TOP[side].map((i) => c[i]);

/** A point on a side: u across from its left, v up from its bottom, both 0 to 1. */
export function spot(c, side, u, v) {
  const [a, b, d, e] = corners(c, side);
  return [0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (e[k] * (1 - u) + d[k] * u) * v);
}

/** The direction a side faces, or null for a side with no area. */
export function facing(c, side) {
  const [a, b, d, e] = corners(c, side),
    p = d.map((v, k) => v - a[k]),
    q = e.map((v, k) => v - b[k]),
    n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
    l = Math.hypot(...n);
  return l < 1e-6 ? null : n.map((v) => v / l);
}

/** The four corners of a window, as seen from outside. */
export const pane = (c, { side, at: [u0, u1, v0, v1] }) => [
  spot(c, side, u0, v0),
  spot(c, side, u1, v0),
  spot(c, side, u1, v1),
  spot(c, side, u0, v1),
];

/**
 * The boat and its landing off the end of a pier, which stops at x with its middle at z. The gangway runs
 * out from the pier to the barge, and the boat lies along the far side of the barge with its bow north.
 * Each solid is { c, k, part, panes, edge }: corners, color, what it belongs to, windows, and whether it is outlined.
 */
export function ferryAt(x, z) {
  const out = [],
    [bw, bl] = LANDING.barge,
    [gl, gw] = LANDING.gangway,
    { len, beam } = BOAT;
  const solid = (part, k, c, { panes = [], edge = true } = {}) => out.push({ part, k, c, panes, edge });
  const box = (part, k, x0, x1, z0, z1, y0, y1, o) =>
    solid(
      part,
      k,
      [y0, y1].flatMap((y) => [
        [x0, y, z0],
        [x1, y, z0],
        [x1, y, z1],
        [x0, y, z1],
      ]),
      o,
    );

  /* ---------- landing ---------- */
  const b1 = x - gl,
    b0 = b1 - bw,
    r = LANDING.pile / 2;
  // the gangway slopes from the pier to the barge, with a side rail along each edge
  const ramp = (z0, z1, up0, up1, k, edge) => {
    const [lo, hi] = [FLOAT, 0];
    solid(
      'gangway',
      k,
      [up0, up1].flatMap((u) => [
        [b1, lo + u, z0],
        [x, hi + u, z0],
        [x, hi + u, z1],
        [b1, lo + u, z1],
      ]),
      { edge },
    );
  };
  ramp(z - gw / 2, z + gw / 2, 0, 0.6, 'elevS', true);
  for (const e of [z - gw / 2, z + gw / 2 - 0.4]) ramp(e, e + 0.4, 0.6, 4, 'ferry', false);
  box('barge', 'elevS', b0, b1, z - bl / 2, z + bl / 2, SEA, FLOAT);
  for (const [px, pz] of [
    [b1 - 3, -41],
    [b1 - 3, -18],
    [b1 - 3, 18],
    [b1 - 3, 41],
    [b0 + 3, -41],
    [b0 + 3, 41],
  ])
    box('pile', 'tie', px - r, px + r, z + pz - r, z + pz + r, FLOAT, 18);
  // the shelter: a roof on four posts
  const s0 = b1 - 22,
    s1 = b1 - 8;
  for (const px of [s0 + 1, s1 - 1])
    for (const pz of [9, 35])
      box('shelter', 'tie', px - 0.4, px + 0.4, z + pz - 0.4, z + pz + 0.4, FLOAT, 12, { edge: false });
  box('shelter', 'ferryB', s0, s1, z + 7, z + 37, 12, 13.5);

  /* ---------- boat ---------- */
  // s runs from the bow back, t across from the west side
  const x0 = b0 - 1 - beam,
    z0 = z - len / 2,
    mid = beam / 2,
    nose = (y) => 13 + ((y - DECK) * 11) / 17,
    glass = (side, v0, v1, ...us) =>
      us.map(([u0, u1, k = 'ferryG', v = v0]) => ({
        side,
        k,
        // u runs from the bow on both sides
        at: side === 'e' ? [1 - u1, 1 - u0, v, v1] : [u0, u1, v, v1],
      })),
    both = (v0, v1, ...us) => [...glass('w', v0, v1, ...us), ...glass('e', v0, v1, ...us)],
    front = (v0, v1) => glass('n', v0, v1, [0.05, 0.33], [0.36, 0.64], [0.67, 0.95]);
  const hull = (k, s0, s1, t0, t1, y0, y1, o) => box('hull', k, x0 + t0, x0 + t1, z0 + s0, z0 + s1, y0, y1, o);
  // the open decks are white, with blue only around their edges
  const deck = (...at) => ({ panes: [{ side: 'top', k: 'ferry', at }] });
  /** A deck of the cabin, its front leaning back along one line. */
  const cabin = (k, s1, y0, y1, o) =>
    solid(
      'hull',
      k,
      [y0, y1].flatMap((y) => [
        [x0 + 1.5, y, z0 + nose(y)],
        [x0 + beam - 1.5, y, z0 + nose(y)],
        [x0 + beam - 1.5, y, z0 + s1],
        [x0 + 1.5, y, z0 + s1],
      ]),
      o,
    );
  // a pointed bow that leans out over the water
  solid(
    'hull',
    'ferryB',
    [
      [x0 + mid, SEA, z0 + 4],
      [x0 + mid, SEA, z0 + 4],
      [x0 + beam, SEA, z0 + 9],
      [x0, SEA, z0 + 9],
      [x0 + mid, DECK, z0],
      [x0 + mid, DECK, z0],
      [x0 + beam, DECK, z0 + 9],
      [x0, DECK, z0 + 9],
    ],
    deck(0.06, 0.94, 0, 0.88),
  );
  hull('ferry', 9, len, 0, beam, SEA, 1.5);
  hull('ferryB', 9, len - 3, 0, beam, 1.5, DECK, deck(0.03, 0.97, 0.01, 1));
  cabin('ferry', 74, DECK, 11.5, {
    panes: [
      ...both(0.3, 0.82, [0.06, 0.17], [0.2, 0.28, 'tie', 0], [0.32, 0.46], [0.48, 0.62], [0.64, 0.78]),
      ...front(0.3, 0.82),
    ],
  });
  cabin('ferryB', 78, 11.5, 14, deck(0.03, 0.97, 0.01, 1));
  cabin('ferry', 62, 14, 21, {
    panes: [...both(0.25, 0.8, [0.04, 0.25], [0.28, 0.5], [0.53, 0.74], [0.77, 0.97]), ...front(0.25, 0.8)],
  });
  // the wheelhouse and its mast
  hull('ferry', 30, 42, mid - 6, mid + 6, 21, 27, { panes: [...both(0.4, 0.85, [0.08, 0.92]), ...front(0.4, 0.85)] });
  hull('tie', 35.6, 36.4, mid - 0.4, mid + 0.4, 27, 34, { edge: false });
  hull('tie', 35.6, 36.4, mid - 3, mid + 3, 34, 34.7, { edge: false });
  // rails around the open decks at the back
  const rail = (s0, s1, y) => {
    const w = 0.35,
      a = 1.5,
      b = beam - 1.5,
      bar = (p0, p1, t0, t1, y0, y1) => hull('tie', p0, p1, t0, t1, y0, y1, { edge: false });
    for (const t of [a, b - w]) {
      for (let j = 0; j < 4; j++) {
        const s = s0 + ((s1 - w - s0) * j) / 3;
        bar(s, s + w, t, t + w, y, y + 3.2);
      }
      bar(s0, s1, t, t + w, y + 3.2, y + 3.5);
    }
    bar(s1 - w, s1, a + w, b - w, y + 3.2, y + 3.5);
  };
  rail(62, 78, 14);
  rail(43, 62, 21);
  return out;
}
