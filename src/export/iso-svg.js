// The board as vector SVG, seen from the current camera. Each face of a box is one filled polygon in its
// color on screen, drawn back to front. Faces turned away, faces hidden behind other buildings and anything
// outside the view are left out, so the file stays small enough to edit.
import THREE from '../three-global.js';
import { app } from '../app.js';
import { ocam, sun } from '../scene/renderer.js';
import { C, PTS_GLASS } from '../scene/materials.js';
import {
  backToFront,
  backWalls,
  clip,
  cutCrossings,
  faceCorners,
  facesToward,
  grid,
  hull,
  shadowOn,
} from './painter.js';
import { isDark } from './download.js';
import { readLabels } from './labels.js';
import { readLines } from './scene-lines.js';
import { corners, facing, pane, SIDES } from '../layout/ferry.js';
import { attrs, esc, hex, num, pathOf, svgFile } from './svg.js';
import { lighting, shows, viewOf } from './view.js';

// Units in the file for each pixel on screen. The default board comes out about 36 in wide at 72 to the inch.
const K = 3;
// How see-through a floor won with points is, as the file writes it.
const GLASS = num(PTS_GLASS, 2);
// Room around the drawing, in screen pixels.
const MARGIN = 8;
// Floors are drawn as lines once they are this far apart on screen. Closer than that they merge into the
// color of the wall, as they do in the app.
const FLOOR_PX = 2.5;
// The ground and everything lying flat on it sits under this height, in ft.
const GROUND = 2;

/** Twice the area of a shape on screen, in square pixels. Below zero for a side turned toward the eye. */
const turnOf = (pts) =>
  pts.reduce((s, [x, y], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0);
const areaOf = (pts) => Math.abs(turnOf(pts)) / 2;

/** Every box in a set of geometry, as [x0, x1, y0, y1, z0, z1]. pushBox in scene/accum.js writes 5 faces of 4 points. */
function boxesOf(A) {
  const out = [],
    p = A.p;
  for (let o = 0; o < p.length; o += 60) out.push([p[o], p[o + 6], p[o + 13], p[o + 1], p[o + 2], p[o + 8]]);
  return out;
}

/**
 * A pier runs down through the water, and a block down through its sidewalk. Lifts the bottom of each box to
 * the top of any lower one around it, so the part inside is not drawn.
 */
function standUp(boxes) {
  for (const a of boxes)
    for (const b of boxes)
      if (b[3] < a[3] && b[3] > a[2] && a[0] >= b[0] && a[1] <= b[1] && a[4] >= b[4] && a[5] <= b[5]) a[2] = b[3];
}

const span = (boxes) => {
  const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const q of boxes)
    for (let k = 0; k < 6; k += 2) {
      b[k] = Math.min(b[k], q[k]);
      b[k + 1] = Math.max(b[k + 1], q[k + 1]);
    }
  return b;
};

/** The current view of the board as the text of an SVG file. */
export function isoSvg({ labels = true } = {}) {
  const view = viewOf(app.cam),
    light = lighting(),
    { eye } = view,
    G = app.G;

  /* ---------- what is on the board ---------- */
  // shape on screen, cut at the edges of the window
  const shape = (corners) => clip(corners.map(view.at)).map(view.px);
  const ground = [],
    solid = [],
    ghosts = [];
  const add = (list, box, o) => {
    const q = { box, ...o, faces: [] };
    for (const [axis, side] of facesToward(box, eye)) {
      const pts = shape(faceCorners(box, axis, side));
      if (pts.length > 2) q.faces.push({ box, axis, side, pts, of: q });
    }
    if (q.faces.length) list.push(q);
  };
  const land = [...app.gaccs].flatMap(([k, A]) => boxesOf(A).map((box) => ({ box, col: C[k] })));
  standUp(land.map((q) => q.box).filter((b) => b[3] <= GROUND));
  const flat = land.filter((q) => q.box[3] <= GROUND),
    tall = land.filter((q) => q.box[3] > GROUND);
  for (const { box, col } of flat) add(ground, box, { col });
  // elevated lines, in pieces where they cross each other
  cutCrossings(tall.map((q) => q.box)).forEach((list, i) =>
    list.forEach((box) => add(solid, box, { col: tall[i].col })),
  );
  for (const [k, A] of app.accs)
    boxesOf(A).forEach((b, j) => {
      const id = A.bids[j];
      if (k === 'ghost') add(ghosts, b, { id });
      else {
        // how many floors the wall has: the floor texture repeats once for each
        const fl = Math.round(A.uv[(j * 20 + 6) * 2 + 1]);
        // floors won with points are glass, as on screen (scene/build.js)
        add(solid, b, { id, col: C[k], fl, edge: true, glass: k === 'pts' });
      }
    });
  for (const [k, A] of app.oaccs) for (const b of boxesOf(A)) add(solid, b, { col: C[k], panel: true });

  // how many pixels a foot covers at the middle of the view
  const ft = view.size(
      app.ctl.target.toArray(),
      app.ctl.target.clone().add(new THREE.Vector3().setFromMatrixColumn(app.cam.matrixWorld, 0)).toArray(),
    ),
    // hairlines on a whole board, up to the width on screen close up
    thin = Math.min(1, Math.max(0.3, ft)) * K;

  /* ---------- leave out what is hidden ---------- */
  const all = [...ground, ...solid].flatMap((q) => q.faces),
    bounds = [Infinity, Infinity, -Infinity, -Infinity],
    grow = (pts) => {
      for (const [x, y] of pts) {
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], y);
        bounds[2] = Math.max(bounds[2], x);
        bounds[3] = Math.max(bounds[3], y);
      }
    };
  all.forEach((f) => grow(f.pts));
  if (!all.length) bounds.splice(0, 4, 0, 0, view.W, view.H);
  // Glass hides nothing, so what is behind it counts as in view. Glass itself is hidden by whatever is in front.
  const cornersOf = (list) => list.map((f) => faceCorners(f.box, f.axis, f.side)),
    glass = all.filter((f) => f.of.glass),
    clear = all.filter((f) => !f.of.glass),
    clearC = cornersOf(clear),
    everyC = glass.length ? [...clearC, ...cornersOf(glass)] : clearC,
    clearSeen = shows(clearC, view, bounds),
    glassSeen = glass.length ? shows(everyC, view, bounds).slice(clear.length) : [],
    shown = new Set([...clear.filter((_, i) => clearSeen[i]), ...glass.filter((_, i) => glassSeen[i])]),
    shade = shadowShapes(
      solid.filter((q) => q.edge),
      all.filter((f) => f.of.edge && shown.has(f)),
      thin / K / 2 / Math.max(ft, 1e-3),
    ),
    onGlass = (q) => !!q.on && q.on.of.glass,
    groundShade = [];
  // A shadow stays in the file when it darkens something in view that no other shadow does. The ones on glass
  // are counted apart, since a shadow behind the glass shows as well.
  for (const [list, over] of [
    [shade.filter((q) => !onGlass(q)), clearC],
    [shade.filter(onGlass), everyC],
  ]) {
    const seen = shows(
      list.map((q) => q.pts),
      view,
      bounds,
      over,
    );
    list.forEach((q, i) => {
      if (!seen[i]) return;
      if (q.on) (q.on.shade = q.on.shade || []).push(q.pts);
      else groundShade.push(q.pts);
    });
  }
  for (const list of [ground, solid])
    for (let i = list.length - 1; i >= 0; i--) {
      list[i].faces = list[i].faces.filter((f) => shown.has(f));
      if (!list[i].faces.length) list.splice(i, 1);
    }

  /* ---------- drawing ---------- */
  const words = labels ? readLabels() : { texts: [], pills: [] };
  words.pills.forEach((p) =>
    grow([
      [p.x - 2, p.y - 8],
      [p.x + p.w + 2, p.y + p.h + 8],
    ]),
  );
  words.texts.forEach((t) =>
    grow([
      [t.x - t.w / 2, t.y - t.size],
      [t.x + t.w / 2, t.y + t.size / 3],
    ]),
  );
  const lines = readLines(view, { K, GROUND });
  for (const l of [...lines.flat, ...lines.top]) l.runs.forEach(grow);
  const boat = ferry(shape);
  boat.forEach((q) => q.faces.forEach((f) => grow(f.pts)));
  const ox = Math.max(0, Math.floor(bounds[0] - MARGIN)),
    oy = Math.max(0, Math.floor(bounds[1] - MARGIN)),
    w = Math.min(view.W, Math.ceil(bounds[2] + MARGIN)) - ox,
    h = Math.min(view.H, Math.ceil(bounds[3] + MARGIN)) - oy,
    out = ([x, y]) => [(x - ox) * K, (y - oy) * K],
    path = (pts, close) => pathOf(pts.map(out), close);

  const n = new THREE.Vector3(),
    fills = new Map(),
    // the thin line at each floor is a sixteenth of the wall, in this color (scene/materials.js floorTex)
    LINE = [161 / 255, 154 / 255, 150 / 255];
  /** A face's color on screen. part: 'line' for its floor lines, 'wall' between them, 'all' for both blended. */
  const fillOf = (col, f, part, shaded = false) => {
    const key = `${col.getHex()} ${f.axis}${f.side}${part}${shaded}`;
    if (!fills.has(key)) {
      n.set(0, 0, 0).setComponent(f.axis, f.side ? 1 : -1);
      const L = light(n, shaded),
        t = LINE.map((v) => (part === 'line' ? v : part === 'all' ? 1 - (1 - v) / 16 : 1));
      fills.set(key, hex(col.r * L[0] * t[0], col.g * L[1] * t[1], col.b * L[2] * t[2]));
    }
    return fills.get(key);
  };
  const poly = (f, fill) => {
    const d = path(f.pts);
    return d && `<path d="${d}" fill="${fill}"/>`;
  };
  // Floor lines are on for the whole view or off for it: on when half the walls in view have room for them.
  const gapOf = (f) => {
      const c = faceCorners(f.box, f.axis, f.side);
      return view.size(c[0], c[3]) / f.of.fl;
    },
    gaps = solid.flatMap((q) => (q.fl > 1 ? q.faces.filter((f) => f.axis !== 1).map(gapOf) : [])).sort((a, b) => a - b),
    floorsOn = gaps.length > 0 && gaps[gaps.length >> 1] >= FLOOR_PX;
  /** The lines between floors on a wall. */
  const floorLines = (f) => {
    const { box: b, fl } = f.of,
      c = faceCorners(b, f.axis, f.side),
      gap = gapOf(f);
    if (!floorsOn || !(fl > 1) || gap < 1) return '';
    let d = '';
    for (let j = 1; j < fl; j++) {
      const y = b[2] + ((b[3] - b[2]) * j) / fl,
        seg = clip(
          [c[0], c[1]].map(([x, , z]) => view.at([x, y, z])),
          true,
        );
      if (seg.length > 1) d += path(seg.map(view.px), false);
    }
    return (
      d &&
      `<path d="${d}" fill="none" stroke="${fillOf(f.of.col, f, 'line')}"${f.of.glass ? ` stroke-opacity="${GLASS}"` : ''} stroke-width="${num((gap / 16) * K, 2)}"/>`
    );
  };
  /** The shadows on a wall or roof: its own color in shade, or see-through over floor lines and on glass. */
  const shadeOf = (f, part, lined) => {
    const d = (f.shade || [])
      .map((pts) => shape(pts))
      .filter((p) => p.length > 2 && areaOf(p) > 0.3)
      .map((p) => path(p))
      .join('');
    if (!d) return '';
    const full = fillOf(f.of.col, f, part),
      dim = fillOf(f.of.col, f, part, true);
    if (!lined && !f.of.glass) return `<path d="${d}" fill="${dim}" stroke="none"/>`;
    const lum = (c) => parseInt(c.slice(3, 5), 16),
      dark = (1 - lum(dim) / lum(full)) * (f.of.glass ? PTS_GLASS : 1);
    return `<path d="${d}" fill="#000000" fill-opacity="${num(dark, 2)}" stroke="none"/>`;
  };
  const drawBox = (q) =>
    q.faces
      .map((f) => {
        const wall = q.edge && f.axis !== 1,
          fl = wall ? floorLines(f) : '',
          part = wall && !fl ? 'all' : 'wall';
        return poly(f, fillOf(q.col, f, part)) + fl + shadeOf(f, part, !!fl);
      })
      .join('');
  // see-through, so the overlaps build up as they do on screen
  const WHITE = new THREE.Color(0xffffff),
    drawGhost = (q) => q.faces.map((f) => poly(f, fillOf(WHITE, f, 'wall'))).join('');

  /* ---------- sort ---------- */
  const rect = (list) => {
    const r = [Infinity, Infinity, -Infinity, -Infinity];
    for (const pts of list)
      for (const [x, y] of pts) {
        r[0] = Math.min(r[0], x);
        r[1] = Math.min(r[1], y);
        r[2] = Math.max(r[2], x);
        r[3] = Math.max(r[3], y);
      }
    return r;
  };
  const sort = (items) => {
      for (const q of items) {
        q.at = q.at || rect(q.faces.map((f) => f.pts));
        q.far = view.far(q.box);
      }
      return backToFront(items, eye).order;
    },
    groupOf = (kids) => ({
      kids,
      box: span(kids.map((q) => q.box)),
      at: kids
        .map((q) => q.at || rect(q.faces.map((f) => f.pts)))
        .reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]),
    });

  // Blocks, then buildings in a block, then boxes in a building. Streets part the blocks and lot lines part
  // the buildings, so each group is sorted on its own and the file keeps buildings together as groups.
  const blockOf = (x, z) => {
      const i = G.bx.findIndex((b) => x > b - 2 && x < b + G.L + 2),
        k = G.bz.findIndex((b) => z > b - 2 && z < b + G.D + 2);
      return i < 0 || k < 0 ? null : `${i},${k}`;
    },
    blocks = new Map(),
    spans = new Map(),
    loose = [];
  const put = (q, bk, id) => {
    if (!bk) return loose.push(q);
    if (!blocks.has(bk)) blocks.set(bk, new Map());
    const B = blocks.get(bk);
    if (!B.has(id)) B.set(id, []);
    B.get(id).push(q);
  };
  const mid = (b) => blockOf((b[0] + b[1]) / 2, (b[4] + b[5]) / 2);
  for (const q of [...solid, ...ghosts]) if (q.id != null) put(q, mid(q.box), q.id);
  for (const q of solid) {
    if (q.id != null) continue;
    const bk = mid(q.box);
    let id = `x${loose.length}`;
    // storefronts belong to the building they are on
    if (bk && q.panel)
      for (const b of app.B)
        if (`${b.i},${b.k}` === bk && b.wb) {
          if (!spans.has(b)) spans.set(b, span(b.wb));
          const s = spans.get(b),
            c = [(q.box[0] + q.box[1]) / 2, (q.box[4] + q.box[5]) / 2];
          if (c[0] > s[0] - 2 && c[0] < s[1] + 2 && c[1] > s[4] - 2 && c[1] < s[5] + 2) {
            id = b.id;
            break;
          }
        }
    put(q, bk, id);
  }
  trees(view).forEach((t, j) => put(t, mid(t.box), `t${j}`));

  // Edges are 55% of the edge color over the wall (scene/build.js). Written as the color that gives, since
  // thousands of see-through lines slow Illustrator down.
  const edges = new Map(),
    edgeOf = ({ col, glass }) => {
      const k = `${col.getHex()}${glass ? ' glass' : ''}`;
      if (!edges.has(k)) {
        const L = light(new THREE.Vector3(0, 0, 1)),
          mix = (c, i) => C.edge[c] * 0.55 + Math.min(1, col[c] * L[i]) * 0.45;
        edges.set(
          k,
          attrs({
            stroke: hex(mix('r', 0), mix('g', 1), mix('b', 2)),
            ...(glass && { 'fill-opacity': GLASS }),
          }),
        );
      }
      return edges.get(k);
    };
  const ghostA = attrs({
    'fill-opacity': '.07',
    stroke: '#' + C.dash.getHexString(),
    'stroke-opacity': '.1',
    'stroke-width': num(thin / 2, 2),
  });
  /** Neighbors drawn the same way share one group and its attributes. */
  const gather = (list) => {
    const runs = [];
    for (const { a, s } of list) {
      const last = runs[runs.length - 1];
      if (!s) continue;
      if (last && last.a === a && a !== null) last.s += s;
      else runs.push({ a, s });
    }
    return runs;
  };
  const wrap = (r) => (r.a === null ? r.s : `<g${r.a}>${r.s}</g>`);
  /** A building: one group, or one for each way its boxes are drawn inside a group. */
  const drawBuilding = (g) => {
    const runs = gather(
      sort(g.kids).map((q) => ({
        a: q.edge ? edgeOf(q) : q.col || q.tree ? '' : ghostA,
        s: q.tree ? q.tree(path) : q.col ? drawBox(q) : drawGhost(q),
      })),
    );
    // see-through buildings side by side share a group. Solid ones each keep their own.
    if (runs.length === 1 && runs[0].a === ghostA) return runs[0];
    return { a: null, s: runs.length > 1 ? `<g>${runs.map(wrap).join('')}</g>` : runs.map(wrap).join('') };
  };
  const tops = [...blocks].map(([bk, B]) => ({ ...groupOf([...B.values()].map(groupOf)), bk }));
  // the ferry is one group, sorted on its own
  if (boat.length) {
    const drawFace = ({ pts, k, n: to, edge }) => {
      const L = light(n.set(...to)),
        d = path(pts);
      return (
        d &&
        `<path d="${d}" fill="${hex(C[k].r * L[0], C[k].g * L[1], C[k].b * L[2])}"${edge ? edgeOf({ col: C[k] }) : ''}/>`
      );
    };
    loose.push({
      ...groupOf(boat),
      draw: () =>
        `<g id="ferry">${sort(boat)
          .flatMap((q) => q.faces.map(drawFace))
          .join('')}</g>`,
    });
  }
  const body = sort([...tops, ...loose, ...lines.up])
    .map((q) => {
      if (q.draw) return q.draw(path);
      if (!q.bk) return drawBox(q);
      const [i, k] = q.bk.split(',');
      return `<g id="block-${+i + 1}-${+k + 1}">${gather(sort(q.kids).map(drawBuilding)).map(wrap).join('')}</g>`;
    })
    .join('\n');

  /* ---------- file ---------- */
  const parts = [
    `<g id="ground">${sort(ground).map(drawBox).join('')}</g>`,
    marks(shape, path),
    drawShadows(groundShade, shape, light, path),
    lines.flat.length ? `<g id="ground-lines">${lines.flat.map((l) => l.draw(path)).join('')}</g>` : '',
    `<g id="buildings"${attrs({ 'stroke-width': num(thin, 2), 'stroke-linejoin': 'round' })}>\n${body}\n</g>`,
    lines.top.length ? `<g id="selection" fill="none">${lines.top.map((l) => l.draw(path)).join('')}</g>` : '',
    wordsSvg(words, out),
  ];
  return svgFile(
    w * K,
    h * K,
    `Hub Massing Lab, ${app.cam === ocam ? 'isometric' : 'perspective'} view`,
    parts.filter(Boolean).join('\n'),
    isDark() ? '#' + C.scene.getHexString() : null,
  );
}

/** The dashes down the middle of wide streets, as one shape. */
function marks(shape, path) {
  const d = app.dashes
    .map(([x, z, sx, sz]) => {
      const p = shape(faceCorners([x - sx / 2, x + sx / 2, 0, 0.5, z - sz / 2, z + sz / 2], 1, 1));
      return p.length > 2 ? path(p) : '';
    })
    .join('');
  return d && `<path id="street-lines" d="${d}" fill="#${C.dash.getHexString()}"/>`;
}

/**
 * The shadows buildings cast on the ground, and on the walls and roofs in view, as shapes just off what they
 * fall on: { pts, on }, with on the face, or null for the ground. inset is half the outline of a face, in ft.
 * Shadows of trees are left out.
 */
function shadowShapes(list, faces, inset) {
  const to = sun.position.clone().sub(sun.target.position).normalize().toArray(),
    { W, Z } = app.G,
    land = { box: [-W / 2, W / 2, 0, 0.8, -Z / 2, Z / 2], axis: 1, side: 1 },
    LIFT = 0.4,
    out = [],
    casters = list.map((q) => q.box),
    glass = new Set(list.filter((q) => q.glass).map((q) => q.box)),
    near = grid(casters),
    top = casters.reduce((m, b) => Math.max(m, b[3]), 0);
  // shortest first, so the tallest of two that overlap is the one that counts
  for (const b of casters.slice().sort((a, c) => a[3] - c[3])) {
    const pts = shadowOn(land, b, to, LIFT);
    if (pts.length) out.push({ pts, on: null });
  }
  for (const f of faces) {
    const b = f.box,
      at = b[2 * f.axis + f.side];
    if (to[f.axis] * (f.side ? 1 : -1) <= 0) continue;
    // everything between this face and the sun, up to the tallest roof
    const reach = b.slice(),
      up = (top - b[2]) / to[1];
    reach[2 * f.axis] = reach[2 * f.axis + 1] = at;
    for (const k of [0, 1, 2]) reach[2 * k + (to[k] > 0 ? 1 : 0)] += to[k] * up;
    for (const c of near(reach)) {
      if (c === b) continue;
      // the roof under a glass floor shows through it, and stays lit
      const under = f.axis === 1 && glass.has(c) && Math.abs(c[2] - at) < 0.1;
      for (const w of under ? backWalls(c, to) : [c]) {
        const pts = shadowOn(f, w, to, LIFT, inset);
        if (pts.length) out.push({ pts, on: f });
      }
    }
  }
  return out;
}

/** The shadows on the ground as one see-through shape. Every outline runs the same way round, so overlaps fill once. */
function drawShadows(list, shape, light, path) {
  const d = list
    .map((pts) => shape(pts))
    .filter((p) => p.length > 2)
    .map((p) => path(p))
    .join('');
  if (!d) return '';
  const up = new THREE.Vector3(0, 1, 0);
  return `<path id="shadows" d="${d}" fill="#000000" fill-opacity="${num(1 - light(up, true)[1] / light(up)[1], 2)}"/>`;
}

/**
 * The ferry and its landing, as items to sort: each solid with its sides turned toward the eye, and the
 * windows on them right after.
 */
function ferry(shape) {
  const out = [];
  for (const { c, k, panes, edge } of app.ferry) {
    const faces = [];
    for (const side of SIDES) {
      const n = facing(c, side),
        pts = n ? shape(corners(c, side)) : [];
      if (pts.length < 3 || turnOf(pts) >= 0) continue;
      faces.push({ pts, k, n, edge });
      for (const w of panes) if (w.side === side) faces.push({ pts: shape(pane(c, w)), k: w.k, n });
    }
    if (faces.length)
      out.push({ faces, box: [0, 1, 2].flatMap((i) => [Math.min, Math.max].map((f) => f(...c.map((p) => p[i])))) });
  }
  return out;
}

let ico;

/** Trees, as items to sort with the buildings. Small ones are one outline, larger ones show their facets. */
function trees(view) {
  const light = lighting(),
    out = [];
  ico = ico || [...new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array];
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (const [tx, tz, r] of app.trees) {
    const at = [],
      facets = [];
    for (let i = 0; i < ico.length; i += 3)
      at.push([tx + ico[i] * r, r + 1 + ico[i + 1] * r * 0.9, tz + ico[i + 2] * r]);
    const proj = at.map(view.at);
    if (proj.some((p) => p[3] <= 0)) continue;
    const px = proj.map(view.px),
      cut = proj.some((p) => Math.abs(p[0]) > p[3] || Math.abs(p[1]) > p[3]);
    for (let i = 0; i < px.length; i += 3) {
      const [p, q, s] = [px[i], px[i + 1], px[i + 2]];
      // facets facing the eye run counterclockwise, which is clockwise turned over on screen
      const turn = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
      if (turn >= 0) continue;
      a.set(...at[i]);
      b.set(...at[i + 1]).sub(a);
      c.set(...at[i + 2]).sub(a);
      const pts = cut ? clip(proj.slice(i, i + 3)).map(view.px) : [p, q, s];
      if (pts.length > 2) facets.push({ pts, area: -turn, L: light(b.cross(c).normalize()) });
    }
    if (!facets.length) continue;
    const xs = px.map((p) => p[0]),
      ys = px.map((p) => p[1]),
      wide = Math.max(...xs) - Math.min(...xs),
      fill = (L) => hex(C.tree.r * L[0], C.tree.g * L[1], C.tree.b * L[2]),
      mean = [0, 1, 2].map(
        (k) => facets.reduce((s, f) => s + f.L[k] * f.area, 0) / facets.reduce((s, f) => s + f.area, 0),
      );
    out.push({
      box: [tx - r, tx + r, 1 + r * 0.1, 1 + r * 1.9, tz - r, tz + r],
      at: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      tree: (path) =>
        (wide < 10 && !cut ? [{ pts: hull(px), L: mean }] : facets)
          .map((f) => {
            const d = path(f.pts);
            return d && `<path d="${d}" fill="${fill(f.L)}"/>`;
          })
          .join(''),
    });
  }
  return out;
}

/** Labels and pins, as text that stays text. */
function wordsSvg({ texts, pills }, out) {
  if (!texts.length) return '';
  const pin = (p) => {
    const [x, y] = out([p.x, p.y]),
      tip = p.tip && [
        [p.tip[0] - 6, p.tip[2]],
        [p.tip[0], p.tip[1]],
        [p.tip[0] + 6, p.tip[2]],
      ];
    return (
      `<rect${attrs({ x: num(x), y: num(y), width: num(p.w * K), height: num(p.h * K), rx: num(p.r * K), fill: p.fill, stroke: p.stroke, 'stroke-width': p.stroke ? num(p.bw * K) : null })}/>` +
      (tip ? `<path d="${pathOf(tip.map(out))}" fill="${p.stroke || p.fill}"/>` : '')
    );
  };
  return `<g id="labels">${pills.map(pin).join('')}${texts
    .map((t) => {
      const [x, y] = out([t.x, t.y]);
      return `<text${attrs({
        x: num(x),
        y: num(y),
        'text-anchor': 'middle',
        'font-family': t.family.replace(/"/g, "'"),
        'font-size': num(t.size * K),
        'font-weight': t.weight,
        fill: t.fill,
      })}>${esc(t.t)}</text>`;
    })
    .join('')}</g>`;
}
