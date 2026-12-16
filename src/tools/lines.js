// Elevated highways and trains: tap one to select or remove it, drag it to another street, and drag its ends
// to change its length.
import THREE from '../three-global.js';
import { app } from '../app.js';
import { autoZones } from '../layout/hub.js';
import {
  deckBox,
  dropLine,
  endAt,
  linesOf,
  moveLine,
  nearLine,
  setEnd,
  stationDeck,
  stepEnd,
} from '../layout/lines.js';
import { rebuild } from '../scene/build.js';
import { clearGroup } from '../scene/geometry.js';
import { addFill, addLoop, boxQuads, hovG, HC } from '../scene/hover.js';
import { highlight } from '../scene/highlight.js';
import { ocam, renderer } from '../scene/renderer.js';
import { cast, castAt, ray } from './pointer.js';
import { card } from '../ui/building-card.js';
import { $, fmt } from '../util.js';

export const LINE_NAME = { rail: 'Elevated rail', hwy: 'Elevated highway' };

/** Where a line is, in words: "Avenue 3 of 16, from the west". Counted like blocks, from 1. */
export const lineWhere = ({ isA, j }) =>
  isA ? `Avenue ${j + 1} of ${app.G.nbx + 1}, from the west` : `Street ${j + 1} of ${app.G.nbz + 1}, from the north`;

export const lineOf = (key) => linesOf(app.S, app.G).find((q) => q.key === key);

/* ---------- finding a line on screen ---------- */
const box = new THREE.Box3(),
  at = new THREE.Vector3(),
  onRay = new THREE.Vector3(),
  onSeg = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  side = new THREE.Vector3();

/**
 * The elevated deck under the pointer: a line, or an elevated station standing on a short deck of its own
 * ({ idx }). It looks at the deck where it is drawn, not at the ground behind it. near is how many pixels off
 * the deck still counts, for a line that is thin on screen. With Inspect, a building in front covers it.
 */
export function lineAt(e, near = 0, rc = cast(e)) {
  const r = ray.ray,
    // with the line's own tool, buildings don't get in the way
    clear = rc.hit && !lineTool() ? at.copy(rc.hit).sub(r.origin).dot(r.direction) : Infinity,
    decks = [
      ...linesOf(app.S, app.G),
      ...(app.S.stations || []).flatMap((q, idx) => {
        if (q[2] !== 'e') return [];
        const d = stationDeck(app.S, app.G, q);
        return d.on ? [] : [{ ...d, idx }];
      }),
    ];
  let best = null;
  for (const q of decks) {
    const [x0, x1, y0, y1, z0, z1] = deckBox(q);
    box.min.set(x0, y0, z0);
    box.max.set(x1, y1, z1);
    let depth = r.intersectBox(box, at) ? at.sub(r.origin).dot(r.direction) : null,
      off = 0;
    if (depth === null) {
      if (!near) continue;
      const p = (a) => (q.isA ? new THREE.Vector3(q.c, q.h + 4, a) : new THREE.Vector3(a, q.h + 4, q.c)),
        d = Math.sqrt(r.distanceSqToSegment(p(q.a0), p(q.a1), onRay, onSeg));
      depth = onRay.sub(r.origin).dot(r.direction);
      // how far the deck reaches to the side the pointer is on, and how many feet a pixel covers there
      side.copy(r.direction).cross(dir.set(q.isA ? 0 : 1, 0, q.isA ? 1 : 0));
      if (side.lengthSq() < 1e-6) continue;
      side.normalize();
      const half = (q.w / 2) * Math.abs(q.isA ? side.x : side.z) + 4 * Math.abs(side.y),
        ft =
          (app.cam === ocam
            ? (ocam.top - ocam.bottom) / ocam.zoom
            : 2 * depth * Math.tan(THREE.MathUtils.degToRad(app.cam.fov / 2))) / app.VH;
      off = Math.max(0.01, (d - half) / ft);
      if (off > near) continue;
    }
    if (clear < depth) continue;
    // right on a deck beats near one, and then the closer one
    if (!best || off < best.off || (off === best.off && depth < best.depth)) best = { q, off, depth };
  }
  return best && best.q;
}

/** How close a tap has to be. Looser for a finger, and in the tool that only works on lines. */
export const slack = (e) => (e.pointerType === 'touch' ? 14 : 6) / (app.S.tool === 'street' ? 1 : 2);

export const lineTool = () => app.S.tool === 'street' && !!app.streetMode;

/* ---------- tapping ---------- */
/** Clears the outline and the note by the pointer, which said what a tap would do. */
function unhover() {
  app.hovKey = '';
  clearGroup(hovG);
  $('hchip').hidden = true;
}

export function selectLine(q) {
  unhover();
  app.sel = q.key ? { kind: 'line', key: q.key } : { kind: 'station', idx: q.idx };
}

export function removeLine(key) {
  dropLine(app.S, key);
  app.sel = null;
  unhover();
  rebuild();
}

/** A tap with Elevated rail or Elevated highway picked: removes a line of that kind, and selects anything else. */
export function tapLine(q) {
  if (q.kind === app.streetMode) {
    removeLine(q.key);
    return;
  }
  selectLine(q);
  highlight();
  card();
}

/* ---------- dragging ---------- */
const along = (q, p) => (q.isA ? p.z : p.x),
  across = (q, p) => (q.isA ? p.x : p.z);

/** Draws where a line would go, with a note by the pointer. */
function preview(e, S, key, words) {
  const q = linesOf(S, app.G).find((o) => o.key === key);
  if (!q) return;
  const quads = boxQuads(deckBox(q));
  app.hovKey = 'line drag';
  clearGroup(hovG);
  addFill([quads[1]], HC.hi, 0.35);
  addLoop(quads, HC.hi, 1, true);
  app.lineDrag.now = q;
  const r = renderer.domElement.getBoundingClientRect(),
    hc = $('hchip');
  hc.textContent = words(q);
  hc.style.left = e.clientX - r.left + 14 + 'px';
  hc.style.top = e.clientY - r.top - 18 + 'px';
  hc.hidden = false;
}

/** Starts dragging line q: end null moves it to another street, 0 or 1 pulls that end. */
function start(e, q, end) {
  const p = castAt(e, q.h);
  if (!p) return false;
  app.lineDrag = {
    key: q.key,
    end,
    h: q.h,
    isA: q.isA,
    // where on the line it was picked up, so it doesn't jump to the pointer
    off: end === null ? across(q, p) - q.c : along(q, p) - (end ? q.a1 : q.a0),
    x: e.clientX,
    y: e.clientY,
    to: undefined,
    moved: false,
  };
  app.ctl.enabled = false;
  return true;
}

function drag(e) {
  const d = app.lineDrag;
  if (!d || !e.isPrimary) return;
  if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
  d.moved = true;
  const p = castAt(e, d.h);
  if (!p) return;
  const { S, G } = app;
  if (d.end === null) {
    d.to = nearLine(S, G, d.key, across(d, p) - d.off);
    const key = d.key[0] + d.to;
    preview(
      e,
      { ...S, elev: { [key]: S.elev[d.key] }, elevEnds: { [key]: (S.elevEnds || {})[d.key] } },
      key,
      lineWhere,
    );
  } else {
    d.to = endAt(S, G, d.key, d.end, along(d, p) - d.off);
    const T = { ...S, elevEnds: { ...S.elevEnds } };
    setEnd(T, d.key, d.end, d.to);
    preview(e, T, d.key, (q) => `${fmt(q.a1 - q.a0)} ft long`);
  }
}

/** Moves a line and selects it where it lands. */
function place(key, j) {
  const to = moveLine(app.S, app.G, key, j);
  if (!to) return;
  app.sel = { kind: 'line', key: to };
  if (app.S.ringFollow && app.S.centerAuto) autoZones('follow');
  rebuild();
}

/** Ends a drag. Returns whether the line moved, so a press that stayed put still counts as a tap. */
export function dropDrag(keep = true) {
  const d = app.lineDrag;
  if (!d) return false;
  app.lineDrag = null;
  app.ctl.enabled = true;
  renderer.domElement.style.cursor = '';
  if (!d.moved) return false;
  unhover();
  if (keep && d.to !== undefined) {
    if (d.end === null) place(d.key, d.to);
    else {
      setEnd(app.S, d.key, d.end, d.to);
      rebuild();
    }
  }
  return true;
}

/* ---------- handles ---------- */
let el;
const put = new THREE.Vector3();

/** Round handles on the selected line: one at each end, and one in the middle that moves it. Runs every frame. */
export function renderHandles() {
  const q =
    app.sel && app.sel.kind === 'line' && (app.S.tool === 'inspect' || lineTool())
      ? (app.lineDrag && app.lineDrag.now) || lineOf(app.sel.key)
      : null;
  if (el.hidden !== !q) el.hidden = !q;
  if (!q) return;
  for (const b of el.children) {
    const a = b.dataset.end === '0' ? q.a0 : b.dataset.end === '1' ? q.a1 : (q.a0 + q.a1) / 2;
    put.set(q.isA ? q.c : a, q.h + 8, q.isA ? a : q.c).project(app.cam);
    b.hidden = put.z > 1 || put.z < -1;
    b.style.left = ((put.x + 1) / 2) * app.VW + 'px';
    b.style.top = ((1 - put.y) / 2) * app.VH + 'px';
  }
}

/** Arrow keys on a handle: an end moves a quarter of a block, the middle moves the line to the next free street. */
function nudge(end, d) {
  const { S, G } = app,
    { key } = app.sel,
    q = lineOf(key);
  if (end === null) {
    const n = q.isA ? G.nbx : G.nbz;
    let j = q.j + d;
    while (j >= 0 && j <= n && S.elev[key[0] + j]) j += d;
    if (j >= 0 && j <= n) place(key, j);
    return;
  }
  setEnd(S, key, end, stepEnd(S, G, key, end, d));
  rebuild();
}

export function init() {
  app.lineDrag = null;
  el = $('lends');
  const cv = renderer.domElement,
    endOf = (b) => (b.dataset.end === 'm' ? null : +b.dataset.end);
  // A selected line drags from anywhere on its deck. With its own tool picked, any line of that kind does.
  cv.addEventListener('pointerdown', (e) => {
    if (app.lineDrag) {
      // a second finger means zoom or pan, so the line goes back
      dropDrag(false);
      app.down = null;
      return;
    }
    const mine = app.sel && app.sel.kind === 'line' && app.sel.key;
    if (e.button !== 0 || !e.isPrimary || !(lineTool() || (app.S.tool === 'inspect' && mine))) return;
    const q = lineAt(e, slack(e));
    if (!q || !q.key || (q.key !== mine && q.kind !== app.streetMode) || !start(e, q, null)) return;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    cv.style.cursor = 'grabbing';
    $('hchip').hidden = true;
  });
  cv.addEventListener('pointermove', drag);
  cv.addEventListener('pointercancel', () => dropDrag(false));
  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.lend'),
      q = b && lineOf(app.sel.key);
    if (!q || app.lineDrag) return;
    e.preventDefault();
    e.stopPropagation();
    b.focus({ preventScroll: true });
    if (!start(e, q, endOf(b))) return;
    try {
      b.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  el.addEventListener('pointermove', drag);
  el.addEventListener('pointerup', () => dropDrag());
  el.addEventListener('pointercancel', () => dropDrag(false));
  el.addEventListener('keydown', (e) => {
    const b = e.target.closest('.lend'),
      d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!b || !d || app.pend) return;
    e.preventDefault();
    e.stopPropagation();
    nudge(endOf(b), d);
  });
}
