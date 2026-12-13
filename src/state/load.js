import { app } from '../app.js';
import { DEF, KEY } from './defaults.js';
import { copy } from '../util.js';

export function init() {
  app.S = (() => {
    const d = copy(DEF);
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object')
        for (const k in d) if (k in s && (typeof s[k] === typeof d[k] || s[k] === null)) d[k] = s[k];
    } catch (e) {}
    if (!d.groups) d.groups = {};
    if (!d.bo) d.bo = {};
    return d;
  })();
}
