import { app } from '../app.js';

export /* ---------- rules ---------- */
function floorsFor(type, r, n, wide) {
  const out = [];
  let nb = 0,
    bh = app.S.comH,
    bk = 'com';
  if (type === 'office') {
    nb = n;
    bk = 'off';
  } else if (type === 'mfg') {
    nb = Math.min(n, app.S.mfgFl);
    bh = app.S.mfgH;
    bk = 'mfg';
  } else if (type === 'mixed' && !(app.S.comWhere === 'wide' && !wide))
    nb = Math.min(n, app.S.comMode === 'pct' ? Math.round((app.S.comPct[r] / 100) * n) : app.S.comFl[r]);
  for (let j = 0; j < n; j++) out.push(j < nb ? [bh, bk] : [app.S.resH, 'res']);
  return out;
}

export const sumH = (fl) => fl.reduce((a, f) => a + f[0], 0);
