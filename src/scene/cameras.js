import THREE from '../three-global.js';
import { app } from '../app.js';
import { cfgCtl } from './controls.js';
import { waterSides, WATER_REACH } from '../layout/grid.js';
import { ocam, pcam, renderer, stage } from './renderer.js';
import { tbtn } from '../ui/icons.js';
import { $, clamp } from '../util.js';

export function zoomBy(k) {
  if (app.cam === ocam) {
    ocam.zoom = clamp(ocam.zoom * k, 0.3, 40);
    ocam.updateProjectionMatrix();
  } else {
    app.cam.position
      .sub(app.ctl.target)
      .multiplyScalar(1 / k)
      .add(app.ctl.target);
  }
  app.ctl.update();
}

export function camPressed() {
  const b = $('camTog');
  if (b) {
    b.innerHTML = app.cam === ocam ? tbtn('persp', 'Persp') : tbtn('iso', 'Iso');
    b.title = app.cam === ocam ? 'Isometric now. Switch to perspective' : 'Perspective now. Switch to isometric';
  }
}

export function useCam(c) {
  if (app.cam === c) {
    camPressed();
    return;
  }
  const t = app.ctl.target.clone();
  app.ctl.dispose();
  app.cam = c;
  app.ctl = new THREE.OrbitControls(app.cam, renderer.domElement);
  cfgCtl();
  app.ctl.target.copy(t);
  size();
  camPressed();
}

export function fitView() {
  const d = Math.max(app.G.W, app.G.Z) * 1.2;
  pcam.fov = 32;
  pcam.near = 20;
  pcam.far = 60000;
  pcam.updateProjectionMatrix();
  if (app.cam === ocam) {
    app.cam.position.set(-d, d * 0.816, d);
    app.cam.zoom = 1;
  } else {
    const e = Math.hypot(app.G.W, app.G.Z) * 0.62;
    app.cam.position.set(-e * 0.75, e * 0.62, e * 0.75);
  }
  app.ctl.target.set(0, 40, 0);
  size();
  app.ctl.update();
}

export function streetView(p, dir) {
  useCam(pcam);
  pcam.fov = 60;
  pcam.near = 1;
  pcam.far = 20000;
  pcam.updateProjectionMatrix();
  app.cam.position.set(p[0], 6, p[1]);
  app.ctl.target.set(p[0] + dir[0] * 400, 40, p[1] + dir[1] * 400);
  cfgCtl();
  app.ctl.update();
}

// Screen width the side columns cover, so the view's center sits between them: the tool rail, or on a
// desktop the rail and the docked selection panel (src/ui/dock.js), on the left, the right column on the right.
const RAIL = 88,
  DOCKED = 476,
  RIGHT = 384;
const offsetX = () => (RIGHT - (app.docked ? DOCKED : RAIL)) / 2;
/** How much further out a zoom to the selection sits, so it fits between the columns: 1 on a 1440 px laptop. */
export const roomFactor = () => (app.docked ? Math.max(1, (1440 - DOCKED - RIGHT) / (app.VW - DOCKED - RIGHT)) : 1);

/**
 * Moves the view's center when the docked panel opens or closes, and moves the orbit center to the
 * point now shown where the view's center is going, so the board stays where it is on screen.
 */
export function shiftView() {
  const w = app.VW,
    h = app.VH,
    c = app.cam;
  if (w <= 760) return;
  const d = offsetX() - (c.view && c.view.enabled ? c.view.offsetX : 0);
  if (!d) return;
  const t = app.ctl.target,
    q = t.clone().project(c);
  q.x -= (2 * d) / w;
  q.unproject(c);
  // slide the camera with it: exact in isometric, and in perspective exact at the orbit center's depth
  c.position.add(q.clone().sub(t));
  t.copy(q);
  ocam.setViewOffset(w, h, offsetX(), 0, w, h);
  pcam.setViewOffset(w, h, offsetX(), 0, w, h);
  app.ctl.update();
}

/**
 * After a zoom to the selection, zooms out just enough that its dimension labels clear the side columns,
 * the top of the view and the legend. Labels keep their size on screen, so only their distance from
 * the view's center shrinks as the view zooms out.
 */
export function fitLabels() {
  const w = app.VW,
    h = app.VH,
    c = app.cam;
  if (w <= 760 || $('labels').hidden) return;
  const o = $('labels').getBoundingClientRect(),
    t = app.ctl.target.clone().project(c),
    cx = ((t.x + 1) / 2) * w,
    cy = ((1 - t.y) / 2) * h,
    L = (app.docked ? DOCKED : RAIL) + 8,
    R = w - RIGHT - 8,
    T = 8,
    B = h - 44;
  let k = 1;
  // the largest share of each label's distance from the center that keeps it inside [lo, hi]
  const fit = (a, lo, hi, c0, before, after) => {
    if (a < c0 - 1 && a - before < lo) k = Math.min(k, (c0 - lo - before) / (c0 - a));
    if (a > c0 + 1 && a + after > hi) k = Math.min(k, (hi - c0 - after) / (a - c0));
  };
  for (const e of app.labelEls) {
    if (!e || e.hidden) continue;
    const r = e.getBoundingClientRect();
    if (!r.width) continue;
    const ax = parseFloat(e.style.left),
      ay = parseFloat(e.style.top);
    fit(ax, L, R, cx, ax - (r.left - o.left), r.right - o.left - ax);
    fit(ay, T, B, cy, ay - (r.top - o.top), r.bottom - o.top - ay);
  }
  k = clamp(k, 0.4, 1);
  if (k > 0.99) return;
  if (c === ocam) {
    ocam.zoom *= k;
    ocam.updateProjectionMatrix();
  } else c.position.sub(app.ctl.target).divideScalar(k).add(app.ctl.target);
  app.ctl.update();
}

export function size() {
  const w = stage.clientWidth,
    h = stage.clientHeight,
    a = w / Math.max(h, 1);
  app.VW = w;
  app.VH = h;
  app.selG.traverse((o) => {
    if (o.material && o.material.resolution) o.material.resolution.set(w, h);
  });
  renderer.setSize(w, h, false);
  pcam.aspect = a;
  pcam.updateProjectionMatrix();
  // the board, and the water on each side that has it. West water has always fit in the frame's margin,
  // so only the other sides widen it, and the board with west water frames as it always has.
  const ws = waterSides(app.S),
    span = 0.707 * (app.G.W + app.G.Z + (ws.n + ws.s + ws.e) * WATER_REACH);
  let f = Math.max(span / (2 * a), span * 0.27 + 260) * 1.06;
  const free = w - RAIL - RIGHT,
    wide = w > 760;
  // the board fits the space between the rail and the right column, docked panel or not
  if (wide) f *= Math.min(2, w / Math.max(360, free));
  ocam.left = -f * a;
  ocam.right = f * a;
  ocam.top = f;
  ocam.bottom = -f;
  if (wide) {
    ocam.setViewOffset(w, h, offsetX(), 0, w, h);
    pcam.setViewOffset(w, h, offsetX(), 0, w, h);
  } else {
    ocam.clearViewOffset();
    pcam.clearViewOffset();
  }
  ocam.updateProjectionMatrix();
}

export function init1() {
  camPressed();
}

export function init2() {
  app.VW = 1;
  app.VH = 1;
}

export function init3() {
  new ResizeObserver(size).observe(stage);
}
