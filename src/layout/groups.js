import { app } from '../app.js';
import { rebuild } from '../scene/build.js';
import { clamp } from '../util.js';

export function setBo(b, o) {
  const k = b.fk + ':' + b.start;
  app.S.bo[k] = Object.assign(app.S.bo[k] || {}, o);
}

export function pinMe(gs, b) {
  const m = gs.find((g) => g.me);
  if (m) {
    m.o = m.o || {
      type: b.type,
    };
    if (m.o.rp == null) m.o.rp = b.start;
  }
}

export function readGroups(fk, gi) {
  const old = app.G.faceSizes[fk].slice(),
    st = [];
  let p = 0;
  for (const c of old) {
    st.push(p);
    p += c;
  }
  return old.map((c, j) => ({
    n: c,
    o: app.S.bo[fk + ':' + st[j]] ? Object.assign({}, app.S.bo[fk + ':' + st[j]]) : null,
    me: j === gi,
  }));
}

export function writeGroups(fk, gs, b) {
  gs = gs.filter((g) => g.n > 0);
  for (const key in app.S.bo) if (key.startsWith(fk + ':')) delete app.S.bo[key];
  let p = 0,
    ns = 0,
    ng = 0;
  gs.forEach((g, j) => {
    if (g.o) app.S.bo[fk + ':' + p] = g.o;
    if (g.me) {
      ns = p;
      ng = j;
    }
    p += g.n;
  });
  app.S.groups[fk] = gs.map((g) => g.n);
  app.G.faceSizes[fk] = app.S.groups[fk].slice();
  app.sel = {
    kind: 'b',
    fk,
    start: ns,
    lot: null,
    i: b.i,
    k: b.k,
  };
  rebuild();
  return ng;
}

export const isE = (g) => !!(g && g.o && g.o.type === 'empty');

export function moveBy(b, dir) {
  const gs = readGroups(b.fk, b.gi),
    gi = b.gi,
    nb = gs[gi + dir];
  if (!isE(nb)) return null;
  pinMe(gs, b);
  nb.n -= 1;
  const other = gs[gi - dir];
  if (isE(other)) other.n += 1;
  else
    gs.splice(dir > 0 ? gi : gi + 1, 0, {
      n: 1,
      o: {
        type: 'empty',
      },
    });
  return writeGroups(b.fk, gs, b);
}

export function setLots(b, nn) {
  const fk = b.fk,
    old = app.G.faceSizes[fk].slice(),
    total = old.reduce((a, c) => a + c, 0);
  let gi = b.gi;
  nn = clamp(nn, 1, total);
  const st = [];
  {
    let p = 0;
    for (const c of old) {
      st.push(p);
      p += c;
    }
  }
  let gs = old.map((c, j) => ({
    n: c,
    o: app.S.bo[fk + ':' + st[j]] ? Object.assign({}, app.S.bo[fk + ':' + st[j]]) : null,
    me: j === gi,
  }));
  const cur = gs[gi].n;
  if (nn < cur) {
    const d = cur - nn;
    gs[gi].n = nn;
    const nx = gs[gi + 1];
    if (nx && nx.o && nx.o.type === 'empty') nx.n += d;
    else
      gs.splice(gi + 1, 0, {
        n: d,
        o: {
          type: 'empty',
        },
      });
  } else if (nn > cur) {
    let d = nn - cur;
    for (let j = gi + 1; j < gs.length && d > 0; j++) {
      const t = Math.min(gs[j].n, d);
      gs[j].n -= t;
      d -= t;
    }
    for (let j = gi - 1; j >= 0 && d > 0; j--) {
      const t = Math.min(gs[j].n, d);
      gs[j].n -= t;
      d -= t;
    }
    gs[gi].n = nn - d;
  }
  pinMe(gs, b);
  writeGroups(fk, gs, b);
}

/* ---------- picking and painting ---------- */

export function clearKeys(fk) {
  for (const o of [app.S.bo, app.S.sf]) for (const key in o) if (key.startsWith(fk + ':')) delete o[key];
}

export function emptyBlock(i, k) {
  for (let f = 0; f < 4; f++) {
    const fk = `${i},${k},${f}`,
      sz = app.G.faceSizes[fk];
    if (!sz) continue;
    const n = sz.reduce((a, c) => a + c, 0);
    clearKeys(fk);
    app.S.groups[fk] = [n];
    app.S.bo[fk + ':0'] = {
      type: 'empty',
    };
  }
}

export function fillBlock(i, k) {
  for (let f = 0; f < 4; f++) {
    const fk = `${i},${k},${f}`;
    clearKeys(fk);
    delete app.S.groups[fk];
  }
}

export const blockHasEmpty = (i, k) =>
  Object.keys(app.S.bo).some((key) => key.startsWith(`${i},${k},`) && app.S.bo[key].type === 'empty');
