// What sits on an elevated deck: a highway's median and lanes, a rail line's tracks, and the station on it.
import { test, expect } from 'vitest';
import { hwyDeck, railAt, railDeck, runs } from '../../src/layout/decks.js';

test('a median down the middle and two equal lanes each way, filling the deck', () => {
  for (const w of [56, 98, 175]) {
    const { median, lane, lines } = hwyDeck(w);
    expect(median + 4 * lane).toBeCloseTo(w, 9);
    // one line each way, between that direction's two lanes
    expect(lines).toEqual([-(median / 2 + lane), median / 2 + lane]);
    expect(median).toBeLessThan(lane);
  }
});

test('the median and lane lines stop where another highway crosses', () => {
  expect(runs(-100, 100, [])).toEqual([[-100, 100]]);
  expect(runs(-100, 100, [[-20, 30]])).toEqual([
    [-100, -20],
    [30, 100],
  ]);
  // crossings out of order, touching, and off one end
  expect(
    runs(-100, 100, [
      [60, 80],
      [-120, -50],
      [40, 60],
    ]),
  ).toEqual([
    [-50, 40],
    [80, 100],
  ]);
  expect(runs(-100, 100, [[-200, 200]])).toEqual([]);
});

test('two tracks side by side, with their ties inside the deck and apart from each other', () => {
  for (const w of [27, 36]) {
    const { tracks, gauge, tie } = railDeck(w);
    expect(tracks).toEqual([-tracks[1], tracks[1]]);
    expect(tie).toBeGreaterThan(gauge);
    expect(tracks[1] + tie / 2).toBeLessThan(w / 2);
    expect(tracks[1] - tie / 2).toBeGreaterThan(0);
  }
});

test('a station sits on the rail line at its corner, the avenue first', () => {
  const elev = { a5: 'rail', s6: 'rail', a2: 'hwy' };
  expect(railAt(elev, [5, 6, 'e'])).toBe('a5');
  expect(railAt(elev, [3, 6, 'e'])).toBe('s6');
  // a highway does not carry trains
  expect(railAt(elev, [2, 1, 'e'])).toBe(null);
  expect(railAt(undefined, [2, 1])).toBe(null);
});
