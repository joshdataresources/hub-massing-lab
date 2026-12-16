// The NYC Ferry boat and its landing at the end of a pier.
import { test, expect } from 'vitest';
import { BOAT, LANDING, SIDES, ferryAt, facing, spot } from '../../src/layout/ferry.js';

const PIER = -1000,
  REACH = 220, // water past the end of a pier, in ft
  all = ferryAt(PIER, 500),
  of = (part) => all.filter((q) => q.part === part),
  span = (list, k) => {
    const v = list.flatMap((q) => q.c.map((p) => p[k]));
    return [Math.min(...v), Math.max(...v)];
  },
  size = (list, k) => span(list, k)[1] - span(list, k)[0];

test('the boat, barge, gangway and piles are their published sizes', () => {
  expect(size(of('hull'), 2)).toBeCloseTo(85.3, 6);
  expect(size(of('hull'), 0)).toBeCloseTo(26.3, 6);
  expect([size(of('barge'), 0), size(of('barge'), 2)]).toEqual([35, 90]);
  expect(size(of('gangway'), 0)).toBeCloseTo(76, 6);
  expect(size(of('gangway'), 2)).toBeCloseTo(8, 6);
  expect(of('pile')).toHaveLength(6);
  for (const p of of('pile')) expect([size([p], 0), size([p], 2)]).toEqual([3, 3]);
  expect(BOAT).toEqual({ len: 85.3, beam: 26.3 });
  expect(LANDING).toEqual({ barge: [35, 90], gangway: [76, 8], pile: 3, piles: 6 });
});

test('it floats past the end of the pier, in the water, with the boat beside the barge', () => {
  const [x0, x1] = span(all, 0);
  expect(x1).toBeLessThanOrEqual(PIER);
  expect(x0).toBeGreaterThan(PIER - REACH);
  // everything sits on the water or above it
  expect(span(all, 1)[0]).toBe(-2);
  expect(span(of('hull'), 0)[1]).toBeLessThan(span(of('barge'), 0)[0]);
  // centered on the pier
  const [z0, z1] = span(of('barge'), 2);
  expect((z0 + z1) / 2).toBe(500);
});

test('every side of every piece faces out', () => {
  for (const q of all) {
    const mid = [0, 1, 2].map((k) => q.c.reduce((s, p) => s + p[k], 0) / 8);
    for (const side of SIDES) {
      const n = facing(q.c, side);
      // the bow comes to a point, so one side of it has no width
      if (!n) continue;
      const at = spot(q.c, side, 0.5, 0.5);
      expect([0, 1, 2].reduce((s, k) => s + n[k] * (at[k] - mid[k]), 0)).toBeGreaterThan(0);
    }
  }
});

test('windows stay on the side they belong to', () => {
  const panes = all.flatMap((q) => q.panes.map((p) => [q, p]));
  expect(panes.length).toBeGreaterThan(10);
  for (const [q, { side, at }] of panes) {
    expect(facing(q.c, side)).not.toBe(null);
    for (const v of at) expect(v >= 0 && v <= 1).toBe(true);
    expect(at[1]).toBeGreaterThan(at[0]);
    expect(at[3]).toBeGreaterThan(at[2]);
  }
});
