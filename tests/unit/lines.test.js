// Elevated lines: where each one runs, moving it to another street, its length, and removing it.
import { describe, test, expect } from 'vitest';
import { railAt } from '../../src/layout/decks.js';
import { PAST, dropLine, endAt, fit, linesOf, moveLine, nearLine, setEnd, stepEnd } from '../../src/layout/lines.js';
import { resizeLayout } from '../../src/layout/resize.js';

// 3 blocks of 600 ft across and 4 of 200 ft deep, every street 60 ft wide
const cut = (n, len) => Array.from({ length: n + 1 }, (_, i) => i * (len + 60) - (n * (len + 60) + 60) / 2),
  G = {
    nbx: 3,
    nbz: 4,
    W: 3 * 660 + 60,
    Z: 4 * 260 + 60,
    ax: cut(3, 600),
    az: cut(4, 200),
    aw: Array(4).fill(60),
    sw: Array(5).fill(60),
  },
  mid = (k, av) => (av ? G.ax : G.az)[k] + 30,
  board = (o) => ({ elev: {}, elevEnds: {}, stations: [], elevRailH: 25, elevHwyH: 35, ...o });

describe('where a line runs', () => {
  test('a line with no ends of its own runs edge to edge', () => {
    const [a, s] = linesOf(board({ elev: { a1: 'rail', s2: 'hwy' } }), G);
    expect(a).toMatchObject({ key: 'a1', kind: 'rail', isA: true, a0: -G.Z / 2, a1: G.Z / 2, h: 25, full: true });
    expect(a.c).toBeCloseTo(mid(1, true), 9);
    expect(a.w).toBeCloseTo(60 * 0.45, 9);
    expect(s).toMatchObject({ key: 's2', kind: 'hwy', isA: false, a0: -G.W / 2, a1: G.W / 2, h: 35, full: true });
    expect(s.w).toBeCloseTo(60 * 0.7, 9);
  });

  test('an end stops just past its corner, so a station there sits on the line', () => {
    const [q] = linesOf(board({ elev: { s2: 'rail' }, elevEnds: { s2: [1, 2] } }), G);
    expect(q.a0).toBeCloseTo(mid(1, true) - PAST, 9);
    expect(q.a1).toBeCloseTo(mid(2, true) + PAST, 9);
    expect(q.full).toBe(false);
    // half of a station is 120 ft
    expect(PAST).toBeGreaterThan(120);
  });

  test('an end can stop partway down a block, and never runs off the board', () => {
    const at = (ends) => linesOf(board({ elev: { s2: 'rail' }, elevEnds: { s2: ends } }), G)[0];
    expect(at([null, 1.5]).a1).toBeCloseTo((mid(1, true) + mid(2, true)) / 2 + PAST, 9);
    expect(at([null, 1.5]).a0).toBe(-G.W / 2);
    expect(at([0, 3])).toMatchObject({ a0: -G.W / 2, a1: G.W / 2 });
  });

  test('lines past the edge of the board are left out', () => {
    expect(linesOf(board({ elev: { a4: 'rail', s5: 'hwy' } }), G)).toEqual([]);
  });

  test('a station is on a line only as far as the line runs', () => {
    const elev = { a1: 'rail' };
    expect(railAt(elev, [1, 3])).toBe('a1');
    expect(railAt(elev, [1, 3], { a1: [0, 2] })).toBe(null);
    expect(railAt(elev, [1, 2], { a1: [null, 2] })).toBe('a1');
  });
});

describe('moving a line', () => {
  test('it takes its length and its stations to the new street', () => {
    const S = board({
      elev: { a1: 'rail', s0: 'hwy' },
      elevEnds: { a1: [0.5, 3] },
      stations: [
        [1, 2, 'e'],
        [1, 3],
        [1, 4],
        [2, 1],
      ],
    });
    expect(moveLine(S, G, 'a1', 3)).toBe('a3');
    expect(S.elev).toEqual({ s0: 'hwy', a3: 'rail' });
    expect(S.elevEnds).toEqual({ a3: [0.5, 3] });
    // the one at [1, 4] is past the end of the line, so it stays
    expect(S.stations).toEqual([
      [3, 2, 'e'],
      [3, 3],
      [1, 4],
      [2, 1],
    ]);
  });

  test('a highway leaves stations where they are', () => {
    const S = board({ elev: { a1: 'hwy' }, stations: [[1, 2]] });
    moveLine(S, G, 'a1', 2);
    expect(S.stations).toEqual([[1, 2]]);
  });

  test('a station stays when another is already on its new corner', () => {
    const S = board({
      elev: { s1: 'rail' },
      stations: [
        [2, 1, 'e'],
        [2, 3],
      ],
    });
    moveLine(S, G, 's1', 3);
    expect(S.stations).toEqual([
      [2, 1, 'e'],
      [2, 3],
    ]);
  });

  test('it never lands on a street that has a line, or off the board', () => {
    const S = board({ elev: { a1: 'rail', a2: 'hwy' } });
    expect(moveLine(S, G, 'a1', 2)).toBe(null);
    expect(moveLine(S, G, 'a1', 4)).toBe(null);
    expect(moveLine(S, G, 'a1', 1)).toBe(null);
    expect(S.elev).toEqual({ a1: 'rail', a2: 'hwy' });
    // the nearest street skips it too
    expect(nearLine(S, G, 'a1', mid(2, true) + 5)).toBe(3);
    expect(nearLine(S, G, 'a1', mid(0, true))).toBe(0);
    expect(nearLine(S, G, 'a1', mid(1, true) + 20)).toBe(1);
  });
});

describe('the length of a line', () => {
  test('an end snaps to quarters of a block, and opens up at the edge of the board', () => {
    const S = board({ elev: { s2: 'rail' } });
    // where the end of the deck is dragged to
    expect(endAt(S, G, 's2', 1, mid(2, true) + PAST + 8)).toBe(2);
    expect(endAt(S, G, 's2', 1, mid(1, true) + 660 * 0.5 + PAST - 20)).toBe(1.5);
    expect(endAt(S, G, 's2', 1, G.W)).toBe(null);
    expect(endAt(S, G, 's2', 0, mid(1, true) - PAST)).toBe(1);
    expect(endAt(S, G, 's2', 0, -G.W)).toBe(null);
  });

  test('the ends keep at least a block between them', () => {
    const S = board({ elev: { s2: 'rail' }, elevEnds: { s2: [1, 3] } });
    expect(endAt(S, G, 's2', 1, -G.W)).toBe(2);
    expect(endAt(S, G, 's2', 0, G.W)).toBe(2);
  });

  test('an end counts as open once its deck reaches the edge, even short of the last corner', () => {
    // a quarter of a 260 ft block is less than the line runs past its corner
    const S = board({ elev: { a1: 'rail' } });
    expect(fit(S, G, 'a1', 1, 3.75)).toBe(null);
    expect(fit(S, G, 'a1', 0, 0.25)).toBe(null);
    expect(fit(S, G, 'a1', 1, 3.5)).toBe(3.5);
    expect(stepEnd(S, G, 'a1', 1, -1)).toBe(3.5);
    expect(stepEnd(S, G, 'a1', 0, 1)).toBe(0.5);
    expect(stepEnd(S, G, 'a1', 1, 1)).toBe(null);
    S.elevEnds.a1 = [null, 3.5];
    expect(stepEnd(S, G, 'a1', 1, -1)).toBe(3.25);
    expect(stepEnd(S, G, 'a1', 1, 1)).toBe(null);
  });

  test('setting an end keeps the other one, and a line open at both ends has none saved', () => {
    const S = board({ elev: { s2: 'rail' } });
    setEnd(S, 's2', 1, 2);
    expect(S.elevEnds).toEqual({ s2: [null, 2] });
    setEnd(S, 's2', 0, 1);
    expect(S.elevEnds).toEqual({ s2: [1, 2] });
    setEnd(S, 's2', 0, null);
    setEnd(S, 's2', 1, null);
    expect(S.elevEnds).toEqual({});
  });
});

describe('removing a line', () => {
  test('its elevated stations come down, unless another line holds them up', () => {
    const S = board({
      elev: { a1: 'rail', s2: 'rail' },
      elevEnds: { a1: [0, 3] },
      stations: [
        [1, 1, 'e'],
        [1, 2, 'e'],
        [3, 4, 'e'],
      ],
    });
    dropLine(S, 'a1');
    expect(S.elev).toEqual({ s2: 'rail' });
    expect(S.elevEnds).toEqual({});
    expect(S.stations).toEqual([
      [1, 1],
      [1, 2, 'e'],
      [3, 4, 'e'],
    ]);
  });
});

describe('when the board grows or shrinks', () => {
  const S0 = () => ({ ...board({ elev: { s2: 'rail', a1: 'hwy' }, elevEnds: { s2: [0.5, 2], a1: [1, null] } }) });
  test('the ends stay at their corners', () => {
    const S = S0();
    resizeLayout(S, 3, 4, { n: 3, w: 3 });
    expect(S.elev).toEqual({ s5: 'rail', a4: 'hwy' });
    expect(S.elevEnds).toEqual({ s5: [3.5, 5], a4: [4, null] });
  });

  test('an end that falls off opens up, and a line with nothing left goes', () => {
    const S = S0();
    resizeLayout(S, 3, 4, { e: -2 });
    expect(S.elev).toEqual({ s2: 'rail', a1: 'hwy' });
    expect(S.elevEnds).toEqual({ s2: [0.5, null], a1: [1, null] });
    const T = S0();
    T.elevEnds.s2 = [2, 3];
    resizeLayout(T, 3, 4, { e: -2 });
    expect(T.elev).toEqual({ a1: 'hwy' });
    expect(T.elevEnds).toEqual({ a1: [1, null] });
  });

  test('a save from before lines had ends still resizes', () => {
    const S = board({ elev: { s2: 'rail' } });
    delete S.elevEnds;
    resizeLayout(S, 3, 4, { n: 3 });
    expect(S.elev).toEqual({ s5: 'rail' });
    expect(S.elevEnds).toEqual({});
  });
});
