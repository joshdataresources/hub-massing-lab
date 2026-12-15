/* Pure: every input is passed in. cfg is the board settings (app.S or a draft of it). */
import { SF } from '../state/catalog.js';
import { hash, seedIK } from './random.js';

/** A shop type by the weights in cfg.mix. a and b are the block's column and row, c and d the place on it. */
export function pickSF(cfg, a, b, c, d) {
  [a, b] = seedIK(cfg, a, b);
  const set = SF.map((t) => Math.max(0, +cfg.mix[t[0]] || 0)),
    // with every weight at 0, each type is as likely as the next
    w = set.some((v) => v > 0) ? set : SF.map(() => 1);
  let x = hash(cfg.seed, a, b, c, d, 41) * w.reduce((n, v) => n + v, 0),
    last = null;
  for (let i = 0; i < SF.length; i++) {
    if (!w[i]) continue;
    last = SF[i][0];
    x -= w[i];
    if (x < 0) break;
  }
  return last;
}

/** Every shop type on a building: the ground floor's, then the commercial floors above it. */
export const shopTypes = (b) => [...(b.sfTypes || []), ...Object.values(b.sfUp || {}).flat()];

/**
 * Joins bays of the same type that touch, so a shop reads as wide or as tall as it is. rows holds the
 * type of each bay on each floor, from the ground up, or null for a floor without any. flush(j) says
 * whether floor j + 1 stands right over floor j, in one wall.
 *
 * shops: bays q0 up to q1 on floors j0 to j1. links: where two shops of one type on floors j and j + 1
 * overlap without being the same stretch, the bays they share.
 */
export function joinShops(rows, flush) {
  const shops = [],
    links = [];
  let under = [];
  rows.forEach((row, j) => {
    const runs = [];
    (row || []).forEach((t, q) => {
      const r = runs[runs.length - 1];
      if (r && r.t === t) r.q1 = q + 1;
      else runs.push({ t, q0: q, q1: q + 1 });
    });
    for (const r of runs) {
      const on = j && flush(j - 1) ? under.filter((u) => u.t === r.t && u.q0 < r.q1 && r.q0 < u.q1) : [];
      if (on.length === 1 && on[0].q0 === r.q0 && on[0].q1 === r.q1) {
        r.shop = on[0].shop;
        r.shop.j1 = j;
        continue;
      }
      r.shop = { t: r.t, q0: r.q0, q1: r.q1, j0: j, j1: j };
      shops.push(r.shop);
      for (const u of on) links.push({ t: r.t, q0: Math.max(u.q0, r.q0), q1: Math.min(u.q1, r.q1), j: j - 1 });
    }
    under = runs;
  });
  return { shops, links };
}

/* ---------- board layout ---------- */
