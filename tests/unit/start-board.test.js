// The board a first visit opens with, and who keeps their own.
import { describe, expect, test } from 'vitest';
import { DEF } from '../../src/state/defaults.js';
import { startBoard, untouched } from '../../src/state/start-board.js';
import BOARD from '../../src/state/start-board.json';
import { copy } from '../../src/util.js';

describe('startBoard', () => {
  test('is the saved Sunset Park board, with the tools as on any first visit', () => {
    const S = startBoard(false);
    for (const k of [
      'secX',
      'secZ',
      'grow',
      'zones',
      'stations',
      'elev',
      'center',
      'areas',
      'bo',
      'groups',
      'sf',
      'mN',
    ])
      expect(S[k], k).toEqual(BOARD[k]);
    for (const k of ['tool', 'ptab', 'drag', 'scope', 'addType', 'open']) expect(S[k], k).toEqual(DEF[k]);
    // every setting the app knows, and nothing else
    expect(Object.keys(S)).toEqual(Object.keys(DEF));
  });

  test('holds together: zones, streets and stations fit its size', () => {
    const S = startBoard(false),
      [nx, nz] = [S.secX * 3, S.secZ * 3];
    expect(S.zones).toHaveLength(nx * nz);
    expect([S.av.length, S.st.length]).toEqual([nx + 1, nz + 1]);
    for (const q of S.stations) expect(q[0] <= nx && q[1] <= nz).toBe(true);
    for (const key in S.elev) expect(+key.slice(1)).toBeLessThanOrEqual(key[0] === 'a' ? nx : nz);
  });

  test('is a new copy each time, so a reset is not affected by later edits', () => {
    const S = startBoard(false);
    S.zones[0] = 'r1';
    S.bo = {};
    expect(startBoard(false).zones[0]).toBe(BOARD.zones[0]);
    expect(startBoard(false).bo).toEqual(BOARD.bo);
  });

  test('plain is the defaults', () => {
    expect(startBoard(true)).toEqual(DEF);
  });
});

describe('untouched', () => {
  const fresh = { ...copy(DEF), zones: ['ind', 'r3'], stations: [[5, 6]], av: ['w'], st: ['n'] };
  test('the plain board, whatever tool or tab was open', () => {
    expect(untouched(copy(fresh), fresh)).toBe(true);
    expect(untouched({ ...copy(fresh), ptab: 'uses', drag: 'pan', scope: 'block', station: [5, 6] }, fresh)).toBe(true);
  });
  test('not once a block, building, station, rule or display switch is changed', () => {
    for (const ch of [
      { zones: ['ind', 'r2'] },
      { bo: { '4,4,0:0': { pts: 2 } } },
      { stations: [[5, 7]] },
      { mW: [2, 1.25, 1] },
      { secZ: 5 },
      { sfo: true },
      { seed: 2 },
    ])
      expect(untouched({ ...copy(fresh), ...ch }, fresh)).toBe(false);
  });
});
