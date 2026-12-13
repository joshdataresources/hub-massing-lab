import { app } from '../app.js';

export const Acc = () => ({
  p: [],
  n: [],
  uv: [],
  ix: [],
  bids: [],
});

export function pushBox(A, x0, x1, y0, y1, z0, z1, fh, bid, E) {
  const F = [
    [
      [0, 1, 0],
      [
        [x0, y1, z0],
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
      ],
      1,
    ],
    [
      [1, 0, 0],
      [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ],
    ],
    [
      [-1, 0, 0],
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
    ],
    [
      [0, 0, 1],
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
    ],
    [
      [0, 0, -1],
      [
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
      ],
    ],
  ];
  const t = (y1 - y0) / (fh || 1e9);
  for (const [nm, vs, top] of F) {
    const b = A.p.length / 3;
    vs.forEach((v, q) => {
      A.p.push(...v);
      A.n.push(...nm);
      A.uv.push(top ? 0.5 : q === 1 || q === 2 ? 1 : 0, top ? 0.5 : q >= 2 ? t : 0);
    });
    A.ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  if (bid != null) A.bids.push(bid);
  if (E)
    E.push(
      x0,
      y1,
      z0,
      x1,
      y1,
      z0,
      x1,
      y1,
      z0,
      x1,
      y1,
      z1,
      x1,
      y1,
      z1,
      x0,
      y1,
      z1,
      x0,
      y1,
      z1,
      x0,
      y1,
      z0,
      x0,
      y0,
      z0,
      x0,
      y1,
      z0,
      x1,
      y0,
      z0,
      x1,
      y1,
      z0,
      x1,
      y0,
      z1,
      x1,
      y1,
      z1,
      x0,
      y0,
      z1,
      x0,
      y1,
      z1,
    );
}

export function colKey(kind, r, type) {
  if (kind === 'pts') return 'pts';
  if (kind === 'row') return 'row';
  if (kind === 'ind') return 'ind';
  if (app.S.colorBy === 'ring') return 'g' + (kind === 'tower' ? 0 : r);
  if (kind === 'res' || kind === 'tower')
    return type === 'mixed' ? 'resMix' : type === 'mfg' ? 'resMfg' : type === 'office' ? 'off' : 'res';
  return kind;
}

export function acc(key) {
  if (!app.accs.has(key)) app.accs.set(key, Acc());
  return app.accs.get(key);
}

export function gbox(x0, x1, z0, z1, y0, y1, k) {
  if (!app.gaccs.has(k)) app.gaccs.set(k, Acc());
  pushBox(app.gaccs.get(k), x0, x1, y0, y1, z0, z1, 0, null, null);
}

export function obox(F, u0, u1, v0, v1, y0, y1, k) {
  const p1 = F.pt(u0, v0),
    p2 = F.pt(u1, v1);
  if (!app.oaccs.has(k)) app.oaccs.set(k, Acc());
  pushBox(
    app.oaccs.get(k),
    Math.min(p1[0], p2[0]),
    Math.max(p1[0], p2[0]),
    y0 + 0.8,
    y1 + 0.8,
    Math.min(p1[1], p2[1]),
    Math.max(p1[1], p2[1]),
    0,
    null,
    null,
  );
}

/* ---------- rules ---------- */

export function init() {
  /* ---------- geometry accumulators ---------- */
  app.lotFill = [];
  app.lotLines = [];
  app.boardSF = {};
  app.accs = undefined;
  app.gaccs = undefined;
  app.oaccs = undefined;
  app.edges = undefined;
  app.gedges = undefined;
  app.trees = undefined;
  app.dashes = undefined;
  app.B = undefined;
  app.blockH = undefined;
}
