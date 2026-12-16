// Growing the board keeps its layout: zones, streets, stations, areas and per-lot edits move with
// their blocks, and seeds count from the block that was first.
import { describe, test, expect } from 'vitest';
import { resizeLayout, sideFor } from '../../src/layout/resize.js';
import { seedIK } from '../../src/rules/random.js';
import { defSizes, defType } from '../../src/rules/lots.js';
import { pickSF } from '../../src/rules/storefronts.js';
import { DEF } from '../../src/state/defaults.js';

// A 3 × 3 board with a little of everything on it.
const board = () => ({
  zones: ['ind', 'r1', 'r2', 'ind', 'park', 'r2', 'ind', 'r1', 'r3'],
  av: ['w', 'n', 'w', 'n'],
  st: ['n', 'w', 'n', 'w'],
  elev: { a1: 'rail', s2: 'hwy', s3: 'rail' },
  elevEnds: { s2: [1, 2] },
  stations: [
    [1, 1],
    [2, 3, 'elev'],
  ],
  areas: [{ i: 1, k: 2, a0: 10, a1: 90, t: 'park' }],
  groups: { '1,1,0': [2, 3], '2,2,3': [1] },
  bo: { '1,1,0:0': { type: 'empty' }, '0,2,2:4': { ring: 'r1' } },
  sf: { '1,1,0:2:1': 'groc' },
});

describe('resizeLayout', () => {
  test('rows added on the south keep every block where it was', () => {
    const S = board();
    resizeLayout(S, 3, 3, { s: 3 });
    expect(S.zones.slice(0, 9)).toEqual(board().zones);
    expect(S.zones.slice(9)).toEqual(Array(9).fill(null));
    expect(S.st).toEqual(['n', 'w', 'n', 'w', 'n', 'n', 'n']);
    expect(S.av).toEqual(board().av);
    expect(S.elev).toEqual(board().elev);
    expect(S.stations).toEqual(board().stations);
    expect(S.groups).toEqual(board().groups);
    expect(S.bo).toEqual(board().bo);
    expect(S.sf).toEqual(board().sf);
    expect(S.grow).toEqual({ n: 0, s: 3, w: 0, e: 0 });
  });

  test('rows added on the north move everything three rows down', () => {
    const S = board();
    resizeLayout(S, 3, 3, { n: 3 });
    expect(S.zones.slice(0, 9)).toEqual(Array(9).fill(null));
    expect(S.zones.slice(9)).toEqual(board().zones);
    expect(S.st).toEqual(['n', 'n', 'n', 'n', 'w', 'n', 'w']);
    expect(S.elev).toEqual({ a1: 'rail', s5: 'hwy', s6: 'rail' });
    expect(S.stations).toEqual([
      [1, 4],
      [2, 6, 'elev'],
    ]);
    expect(S.areas).toEqual([{ i: 1, k: 5, a0: 10, a1: 90, t: 'park' }]);
    expect(S.groups).toEqual({ '1,4,0': [2, 3], '2,5,3': [1] });
    expect(S.bo).toEqual({ '1,4,0:0': { type: 'empty' }, '0,5,2:4': { ring: 'r1' } });
    expect(S.sf).toEqual({ '1,4,0:2:1': 'groc' });
    expect(S.grow).toEqual({ n: 3, s: 0, w: 0, e: 0 });
  });

  test('columns added on the east keep the waterfront column first', () => {
    const S = board();
    resizeLayout(S, 3, 3, { e: 3 });
    const z = S.zones;
    expect([z[0], z[6], z[12]]).toEqual(['ind', 'ind', 'ind']);
    expect([z[3], z[4], z[5]]).toEqual([null, null, null]);
    expect(S.av).toEqual(['w', 'n', 'w', 'n', 'w', 'w', 'w']);
  });

  test('taking rows off drops what was on them and keeps the rest', () => {
    const S = board();
    resizeLayout(S, 3, 3, { n: -1 });
    expect(S.zones).toEqual(board().zones.slice(3));
    expect(S.st).toEqual(['w', 'n', 'w']);
    expect(S.elev).toEqual({ a1: 'rail', s1: 'hwy', s2: 'rail' });
    expect(S.stations).toEqual([
      [1, 0],
      [2, 2, 'elev'],
    ]);
    expect(S.groups).toEqual({ '1,0,0': [2, 3], '2,1,3': [1] });
    expect(S.bo).toEqual({ '1,0,0:0': { type: 'empty' }, '0,1,2:4': { ring: 'r1' } });
    expect(S.grow.n).toBe(-1);
  });

  test('growing then shrinking the same side gives the board back', () => {
    const S = board();
    resizeLayout(S, 3, 3, { n: 3 });
    resizeLayout(S, 3, 6, { n: -3 });
    expect({ ...S, grow: undefined, station: undefined }).toEqual({ ...board(), grow: undefined, station: undefined });
  });
});

describe('sideFor', () => {
  test('across grows inland, away from the water', () => {
    expect(sideFor({ waterW: true }, 'secX', true)).toBe('e');
    expect(sideFor({ waterE: true }, 'secX', true)).toBe('w');
    expect(sideFor({}, 'secX', false)).toBe('e');
  });

  test('deep alternates north then south, and takes sections back in reverse', () => {
    const S = { waterW: true, grow: { n: 0, s: 0 } },
      step = (more) => {
        const side = sideFor(S, 'secZ', more);
        S.grow[side] += more ? 3 : -3;
        return side;
      };
    expect([step(true), step(true), step(true)]).toEqual(['n', 's', 'n']);
    expect([step(false), step(false), step(false)]).toEqual(['n', 's', 'n']);
    expect(S.grow).toEqual({ n: 0, s: 0 });
  });

  test('deep grows away from water on the north or south', () => {
    expect(sideFor({ waterN: true }, 'secZ', true)).toBe('s');
    expect(sideFor({ waterS: true }, 'secZ', true)).toBe('n');
  });
});

describe('seeds follow their block', () => {
  const cfg = { ...DEF, seed: 3 },
    grown = { ...cfg, grow: { n: 3, s: 0, w: 0, e: 0 } };
  test('a block moved three rows down draws what it drew before', () => {
    expect(seedIK(grown, 2, 5)).toEqual([2, 2]);
    for (let p = 0; p < 12; p++) {
      expect(defType(grown, 1, 2, 5, p % 4, p)).toBe(defType(cfg, 1, 2, 2, p % 4, p));
      expect(pickSF(grown, 2, 5, p % 4, p * 64 + 1)).toBe(pickSF(cfg, 2, 2, p % 4, p * 64 + 1));
    }
    expect(defSizes(grown, 30, 0, 2, 5, 1)).toEqual(defSizes(cfg, 30, 0, 2, 2, 1));
  });
  test('a board that never grew draws as before', () => {
    expect(seedIK(cfg, 4, 7)).toEqual([4, 7]);
    expect(seedIK({ seed: 1 }, 4, 7)).toEqual([4, 7]);
  });
});
