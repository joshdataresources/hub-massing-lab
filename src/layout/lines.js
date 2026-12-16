/* Pure: the elevated lines on a board. S.elev holds each one by its street, a3 for avenue 3 and s5 for street 5,
   as 'hwy' or 'rail'. S.elevEnds holds where the shorter ones start and stop, counted in blocks along the line:
   [1, 2.5] runs from the first crossing after the edge to halfway down the block after the second. null is the edge of the board. */
import { PLATFORM, railAt } from './decks.js';

/** How far a line runs past the corner it ends at, in ft, so a station on that corner sits on it whole. */
export const PAST = PLATFORM.len / 2 + 10;

// Ends snap to quarters of a block, and stay at least a block apart. A look, not a rule.
const STEP = 4,
  LEAST = 1;

const parse = (key) => ({ isA: key[0] === 'a', j: +key.slice(1) });

/** The middles of the streets a line runs along (own), or of the ones that cross it. */
function middles(G, isA, own) {
  const av = isA === own;
  return (av ? G.ax : G.az).map((v, i) => v + (av ? G.aw : G.sw)[i] / 2);
}

/** How many blocks a line runs past from edge to edge. */
const blocks = (G, isA) => (isA ? G.nbz : G.nbx);

/** Where a line starts and stops along its street, in ft. */
export function spanOf(G, isA, ends) {
  const m = middles(G, isA, false),
    half = (isA ? G.Z : G.W) / 2,
    [lo, hi] = ends || [null, null],
    at = (f) => {
      const i = Math.min(m.length - 2, Math.max(0, Math.floor(f)));
      return m[i] + (m[i + 1] - m[i]) * (f - i);
    };
  return [lo == null ? -half : Math.max(-half, at(lo) - PAST), hi == null ? half : Math.min(half, at(hi) + PAST)];
}

/**
 * Every elevated line on the board. c is the middle of its deck and w the deck's width, across its street.
 * a0 and a1 are its ends along the street, and h how high the deck is.
 */
export function linesOf(S, G) {
  return Object.keys(S.elev || {}).flatMap((key) => {
    const { isA, j } = parse(key),
      kind = S.elev[key];
    if (j > (isA ? G.nbx : G.nbz)) return [];
    const ends = (S.elevEnds || {})[key],
      [a0, a1] = spanOf(G, isA, ends),
      // a highway widens the street it moves to
      street = Math.max((isA ? G.aw : G.sw)[j], kind === 'hwy' ? S.hwyW || 0 : 0);
    return [
      {
        key,
        kind,
        isA,
        j,
        c: middles(G, isA, true)[j],
        w: street * (kind === 'hwy' ? 0.7 : 0.45),
        a0,
        a1,
        h: kind === 'hwy' ? S.elevHwyH : S.elevRailH,
        full: !ends,
      },
    ];
  });
}

/** The box around a line's deck, with the trains or cars on it: [x0, x1, y0, y1, z0, z1]. */
export const deckBox = ({ isA, c, w, a0, a1, h }) =>
  isA ? [c - w / 2, c + w / 2, h, h + 8, a0, a1] : [a0, a1, h, h + 8, c - w / 2, c + w / 2];

/** The street nearest to p that a line can move to: its own, or one with no line on it. */
export function nearLine(S, G, key, p) {
  const { isA } = parse(key);
  let best = null;
  middles(G, isA, true).forEach((m, j) => {
    const k = key[0] + j;
    if (k !== key && (S.elev || {})[k]) return;
    if (best === null || Math.abs(m - p) < best.d) best = { j, d: Math.abs(m - p) };
  });
  return best.j;
}

/**
 * Moves a line to avenue or street j. Its length goes with it, and so do the stations on a rail line. A station
 * stays when its new corner already has one. Returns the line's new key, or null when it can't go there.
 */
export function moveLine(S, G, key, j) {
  const { isA, j: j0 } = parse(key),
    to = key[0] + j;
  if (j === j0 || !S.elev[key] || S.elev[to] || !(j >= 0 && j <= (isA ? G.nbx : G.nbz))) return null;
  if (S.elev[key] === 'rail') {
    const taken = new Set((S.stations || []).map((q) => `${q[0]},${q[1]}`));
    S.stations = (S.stations || []).map((q) => {
      if (railAt({ [key]: 'rail' }, q, S.elevEnds) !== key) return q;
      const n = isA ? [j, ...q.slice(1)] : [q[0], j, ...q.slice(2)];
      return taken.has(`${n[0]},${n[1]}`) ? q : n;
    });
  }
  S.elev[to] = S.elev[key];
  delete S.elev[key];
  if ((S.elevEnds || {})[key]) {
    S.elevEnds[to] = S.elevEnds[key];
    delete S.elevEnds[key];
  }
  return to;
}

/**
 * Where an end goes when its deck is pulled to p: 0 the start, 1 the far end. In quarters of a block, at least
 * a block from the other end, or null at the edge of the board.
 */
export function endAt(S, G, key, side, p) {
  const { isA } = parse(key),
    n = blocks(G, isA),
    m = middles(G, isA, false),
    q = side ? p - PAST : p + PAST,
    // the block it falls in
    i = Math.min(n - 1, Math.max(0, m.filter((v) => v <= q).length - 1)),
    f = Math.round((i + (q - m[i]) / (m[i + 1] - m[i])) * STEP) / STEP;
  return fit(S, G, key, side, f);
}

/** An end at f, kept a block from the other end, or null when its deck reaches the edge of the board. */
export function fit(S, G, key, side, f) {
  const { isA } = parse(key),
    [lo, hi] = (S.elevEnds || {})[key] || [null, null],
    v = side ? Math.max(f, (lo ?? 0) + LEAST) : Math.min(f, (hi ?? blocks(G, isA)) - LEAST),
    span = spanOf(G, isA, side ? [null, v] : [v, null]),
    whole = spanOf(G, isA);
  return span[side] === whole[side] ? null : v;
}

/** An end one step along, d 1 or -1: the next place it can stop that changes the line. */
export function stepEnd(S, G, key, side, d) {
  const n = blocks(G, parse(key).isA),
    now = ((S.elevEnds || {})[key] || [])[side] ?? null;
  for (let f = (now ?? (side ? n : 0)) + d / STEP; f >= 0 && f <= n; f += d / STEP) {
    const v = fit(S, G, key, side, f);
    if (v !== now) return v;
  }
  return now;
}

/** Sets one end of a line. A line open at both ends has none saved, so it grows with the board. */
export function setEnd(S, key, side, f) {
  const ends = ((S.elevEnds = S.elevEnds || {})[key] || [null, null]).slice();
  ends[side] = f;
  if (ends[0] == null && ends[1] == null) delete S.elevEnds[key];
  else S.elevEnds[key] = ends;
}

/** Takes a line away. Elevated stations that stood on it come down, unless another line holds them up. */
export function dropLine(S, key) {
  const ends = S.elevEnds || {},
    on = (elev, q) => railAt(elev, q, ends) !== null,
    was = { [key]: S.elev[key] };
  delete S.elev[key];
  S.stations = (S.stations || []).map((q) => (q[2] === 'e' && on(was, q) && !on(S.elev, q) ? q.slice(0, 2) : q));
  if (S.elevEnds) delete S.elevEnds[key];
}

/**
 * The piece of deck an elevated station stands on: the rail line at its corner (on), or a short one of its own
 * along the avenue. c is across it, m along it and w the deck's width.
 */
export function stationDeck(S, G, q) {
  const on = railAt(S.elev, q, S.elevEnds),
    isA = !on || on[0] === 'a',
    x = G.ax[q[0]] + G.aw[q[0]] / 2,
    z = G.az[q[1]] + G.sw[q[1]] / 2,
    street = isA ? G.aw[q[0]] : G.sw[q[1]],
    [m, c] = isA ? [z, x] : [x, z];
  return {
    on,
    isA,
    m,
    c,
    w: (on ? street : Math.min(street, S.avenue)) * 0.45,
    h: S.elevRailH,
    a0: m - PLATFORM.len / 2,
    a1: m + PLATFORM.len / 2,
  };
}
