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
  const free = w - 88 - 384,
    px = w > 760 ? (384 - 88) / 2 : 0;
  if (px) f *= Math.min(2, w / Math.max(360, free));
  ocam.left = -f * a;
  ocam.right = f * a;
  ocam.top = f;
  ocam.bottom = -f;
  if (px) {
    ocam.setViewOffset(w, h, px, 0, w, h);
    pcam.setViewOffset(w, h, px, 0, w, h);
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
