// The board the app opens with: the Sunset Park layout in start-board.json, as the app saved it. To open with
// another one, put another saved board in that file. ?board=plain on the address opens the plain board of
// defaults.js instead, which is what the tests run on.
import { DEF } from './defaults.js';
import BOARD from './start-board.json';
import { copy } from '../util.js';

/** How the tools were left when a board was saved. That is not part of the board, so it starts at the defaults. */
const TOOLS = new Set([
  'tool',
  'ptab',
  'open',
  'drag',
  'scope',
  'paint',
  'addType',
  'addRing',
  'addLots',
  'areaShare',
  'ringView',
]);

export const plainOnly = () =>
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('board') === 'plain';

/** A fresh copy of the board a first visit, or a reset, opens with. */
export function startBoard(plain = plainOnly()) {
  const S = copy(DEF);
  if (!plain) for (const k in S) if (k in BOARD && !TOOLS.has(k)) S[k] = copy(BOARD[k]);
  return S;
}

/**
 * Whether S is still the plain board as it was first laid out. The app saves on every build, so someone who
 * only looked has it saved without choosing anything. fresh is the plain board after layout().
 */
export const untouched = (S, fresh) =>
  Object.keys(DEF).every((k) => TOOLS.has(k) || k === 'station' || JSON.stringify(S[k]) === JSON.stringify(fresh[k]));
