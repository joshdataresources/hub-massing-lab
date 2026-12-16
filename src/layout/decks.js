/* Pure: what sits on an elevated deck. Shares of the deck's width, a look, not measurements. */

/**
 * Two lanes each way with a median between the directions. The lanes fill the deck, so they widen with
 * the street under it. lines are the offsets from the deck's middle of the dashed line between the two
 * lanes of each direction.
 */
export function hwyDeck(w) {
  const median = 0.07 * w,
    lane = (w - median) / 4,
    q = median / 2 + lane;
  return { median, lane, lines: [-q, q] };
}

/** The stretches of a to b left once the gaps are taken out. */
export function runs(a, b, gaps) {
  const out = [];
  let x = a;
  for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (g0 > x) out.push([x, Math.min(g0, b)]);
    x = Math.max(x, g1);
    if (x >= b) return out;
  }
  out.push([x, b]);
  return out;
}

/**
 * Two tracks, one each way. tracks are the offsets of their middles from the deck's middle, gauge the
 * distance between the two rails of a track and tie how far a tie reaches across.
 */
export function railDeck(w) {
  return { tracks: [-0.24 * w, 0.24 * w], gauge: 0.16 * w, tie: 0.27 * w };
}

/** An elevated station, in ft: its length, and how far its platforms and roof stand over the deck height. A look. */
export const PLATFORM = { len: 240, up: 9, roof: 20 };

/**
 * The elevated rail line a station's corner is on: its avenue, else its street, else null. ends says where the
 * shorter lines stop (layout/lines.js).
 */
export function railAt(elev, q, ends) {
  const on = (key, f) => {
    const [lo, hi] = (ends || {})[key] || [];
    return (elev || {})[key] === 'rail' && f >= (lo ?? 0) && f <= (hi ?? Infinity);
  };
  return on(`a${q[0]}`, q[1]) ? `a${q[0]}` : on(`s${q[1]}`, q[0]) ? `s${q[1]}` : null;
}
