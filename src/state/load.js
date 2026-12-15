import { app } from '../app.js';
import { DEF, KEY } from './defaults.js';
import { startBoard } from './start-board.js';
import { copy } from '../util.js';

export function init() {
  app.S = (() => {
    let d = startBoard();
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      // a saved board is filled in from the defaults, not from the starting board
      if (s && typeof s === 'object') d = copy(DEF);
      if (s && typeof s === 'object')
        for (const k in d) if (k in s && (typeof s[k] === typeof d[k] || s[k] === null)) d[k] = s[k];
    } catch (e) {}
    if (!d.groups) d.groups = {};
    if (!d.bo) d.bo = {};
    return d;
  })();
}
