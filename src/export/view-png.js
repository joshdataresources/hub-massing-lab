// The current view as a large PNG: the same scene and camera, drawn once at a higher resolution.
import THREE from '../three-global.js';
import { app } from '../app.js';
import { background } from '../scene/background.js';
import { fat } from '../scene/geometry.js';
import { hovG } from '../scene/hover.js';
import { ocam, renderer, scene } from '../scene/renderer.js';
import { readLabels } from './labels.js';

// The most pixels an iPad will hold in one canvas, 4096 by 4096.
const MOST = 4096 * 4096;

/** The PNG's size: 2 to 4 times the window, as large as fits. */
export function pngSize() {
  const k = Math.min(4, Math.max(2, Math.floor(Math.sqrt(MOST / (app.VW * app.VH)))));
  return { k, w: app.VW * k, h: app.VH * k };
}

/** Labels and pins, drawn where they are on screen. g is scaled so 1 unit is a screen pixel. */
function drawWords(g, { texts, pills }) {
  for (const p of pills) {
    const r = Math.min(p.r, p.h / 2),
      { x, y, w, h } = p;
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fillStyle = p.fill;
    g.fill();
    if (p.stroke) {
      g.strokeStyle = p.stroke;
      g.lineWidth = p.bw;
      g.stroke();
    }
    if (p.tip) {
      g.beginPath();
      g.moveTo(p.tip[0] - 6, p.tip[2]);
      g.lineTo(p.tip[0], p.tip[1]);
      g.lineTo(p.tip[0] + 6, p.tip[2]);
      g.fillStyle = p.stroke || p.fill;
      g.fill();
    }
  }
  g.textAlign = 'center';
  for (const t of texts) {
    g.font = `${t.weight} ${t.size}px ${t.family}`;
    g.fillStyle = t.fill;
    g.fillText(t.t, t.x, t.y);
  }
}

/** How many ft one screen pixel covers at a point. */
function pixelFt(x, y, z) {
  if (app.cam === ocam) return (ocam.right - ocam.left) / ocam.zoom / app.VW;
  const far = Math.hypot(x - app.cam.position.x, y - app.cam.position.y, z - app.cam.position.z);
  return (2 * far * Math.tan(THREE.MathUtils.degToRad(app.cam.fov / 2))) / app.VH;
}

/**
 * Lines on the ground as flat strips about a pixel wide. They lie on the ground, so buildings cover them
 * as they cover the lines.
 */
function strips(pos, m) {
  const p = [];
  for (let i = 0; i < pos.length; i += 6) {
    const y = pos[i + 1],
      w = 0.75 * pixelFt((pos[i] + pos[i + 3]) / 2, y, (pos[i + 2] + pos[i + 5]) / 2),
      x0 = Math.min(pos[i], pos[i + 3]) - w,
      x1 = Math.max(pos[i], pos[i + 3]) + w,
      z0 = Math.min(pos[i + 2], pos[i + 5]) - w,
      z1 = Math.max(pos[i + 2], pos[i + 5]) + w;
    p.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      color: m.color,
      transparent: m.transparent,
      opacity: m.opacity,
      side: THREE.DoubleSide,
    }),
  );
}

/**
 * WebGL draws a plain line one pixel wide at any size, which would be a hair in the PNG. Swaps zone outlines,
 * dimensions and measurements for lines of one screen pixel. Returns a function that puts them back.
 */
function widenLines() {
  const swaps = [];
  scene.traverse((o) => {
    const m = o.material;
    if (!o.isLineSegments || !o.visible) return;
    const pos = o.geometry.attributes.position.array;
    // the edges of buildings stay fine, there are thousands
    if (!pos.length || (m.depthTest && (pos.length === app.edges.length || pos.length === app.gedges.length))) return;
    const flat = m.depthTest && pos.every((v, i) => i % 3 !== 1 || v <= 2),
      f = flat ? strips(pos, m) : fat(pos, m.color, 1, m.isLineDashedMaterial ? [m.dashSize, m.gapSize] : null);
    if (!flat) {
      f.material.depthTest = m.depthTest;
      f.material.uniforms.opacity.value = m.opacity;
    }
    f.renderOrder = o.renderOrder;
    swaps.push([o, f]);
  });
  for (const [o, f] of swaps) {
    o.visible = false;
    o.parent.add(f);
  }
  return () => {
    for (const [o, f] of swaps) {
      o.visible = true;
      f.parent.remove(f);
      f.geometry.dispose();
      f.material.dispose();
    }
  };
}

/** Resolves to { blob, w, h }. back false leaves the background clear. */
export function viewPng({ labels = true, back = true } = {}) {
  const { k, w, h } = pngSize(),
    ratio = renderer.getPixelRatio(),
    size = renderer.getSize(new THREE.Vector2()),
    bg = background(),
    seen = [bg.visible, hovG.visible],
    out = document.createElement('canvas'),
    g = out.getContext('2d');
  out.width = w;
  out.height = h;
  let thin = () => {};
  // All in one go, before the next frame: the view on screen never shows the large size.
  try {
    bg.visible = back;
    hovG.visible = false;
    thin = widenLines();
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    renderer.render(scene, app.cam);
    g.drawImage(renderer.domElement, 0, 0, w, h);
  } finally {
    thin();
    [bg.visible, hovG.visible] = seen;
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.x, size.y, false);
    renderer.render(scene, app.cam);
  }
  if (labels) {
    g.scale(k, k);
    drawWords(g, readLabels());
  }
  return new Promise((done, fail) =>
    out.toBlob((blob) => (blob ? done({ blob, w, h }) : fail(new Error('The PNG came out empty'))), 'image/png'),
  );
}
