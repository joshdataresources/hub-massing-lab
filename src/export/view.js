// The current camera for the SVG export: where points land on screen, the light on each face, and what shows.
import THREE from '../three-global.js';
import { app } from '../app.js';
import { ocam, renderer, scene, sun } from '../scene/renderer.js';

/** Where points land on screen, what faces the camera, and how far things are. */
export function viewOf(cam) {
  cam.updateMatrixWorld();
  const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements,
    back = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 2),
    pos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld),
    W = app.VW,
    H = app.VH;
  // an axis the view runs square to gives no side, so it is neither in front nor behind
  const inf = (v) => (Math.abs(v) < 1e-6 ? NaN : v > 0 ? Infinity : -Infinity);
  const at = ([x, y, z]) => [
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14],
      m[3] * x + m[7] * y + m[11] * z + m[15],
    ],
    px = (p) => [((p[0] / p[3] + 1) / 2) * W, ((1 - p[1] / p[3]) / 2) * H];
  return {
    W,
    H,
    // at gives clip space, px a pixel on screen from that, size the pixels between two points
    at,
    px,
    size: (a, b) => {
      const p = at(a),
        q = at(b);
      if (p[3] <= 0 || q[3] <= 0) return 0;
      const [c, d] = [px(p), px(q)];
      return Math.hypot(c[0] - d[0], c[1] - d[1]);
    },
    eye: cam === ocam ? [inf(back.x), inf(back.y), inf(back.z)] : [pos.x, pos.y, pos.z],
    far: (b) =>
      -((b[0] + b[1]) / 2 - pos.x) * back.x -
      ((b[2] + b[3]) / 2 - pos.y) * back.y -
      ((b[4] + b[5]) / 2 - pos.z) * back.z,
  };
}

/** The light on a face turned along n: what the scene's two lights add up to, as red, green and blue factors. */
export function lighting() {
  let hemi = null;
  scene.traverse((o) => {
    if (o.isHemisphereLight) hemi = o;
  });
  const to = sun.position.clone().sub(sun.target.position).normalize();
  return (n, shade = false) => {
    const up = n.y * 0.5 + 0.5,
      s = shade ? 0 : Math.max(0, n.dot(to)) * sun.intensity;
    return ['r', 'g', 'b'].map((c) => (hemi.groundColor[c] * (1 - up) + hemi.color[c] * up) * hemi.intensity + s);
  };
}

/** Flat shapes as one mesh, each in the color that is its number, counting from 1. under draws them all as 0. */
function numbered(shapes, under) {
  const pos = [],
    col = [],
    ix = [];
  shapes.forEach((pts, i) => {
    const b = pos.length / 3,
      id = under ? 0 : i + 1;
    for (const p of pts) {
      pos.push(...p);
      col.push(id & 255, (id >> 8) & 255, id >> 16);
    }
    for (let j = 2; j < pts.length; j++) ix.push(b, b + j - 1, b + j);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(col), 3, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  return m;
}

/**
 * Which shapes show at least a couple of pixels, as true or false for each. Draws them off screen, cropped
 * to the drawing, each in its own number, and reads the numbers back. With over, the shapes lie on those
 * others: one shape over another hides it, and shapes behind the others don't show.
 */
export function shows(shapes, view, crop, over) {
  if (!shapes.length) return [];
  const sc = new THREE.Scene(),
    cam = new THREE.Camera(),
    meshes = [numbered(shapes)];
  if (over) {
    meshes[0].material.depthWrite = false;
    meshes[0].renderOrder = 1;
    meshes.push(numbered(over, true));
  }
  meshes.forEach((m) => sc.add(m));
  // the same camera, zoomed to the crop
  const [x0, y0, x1, y1] = crop,
    nx = (x) => (x / view.W) * 2 - 1,
    ny = (y) => 1 - (y / view.H) * 2,
    sx = 2 / (nx(x1) - nx(x0)),
    sy = 2 / (ny(y0) - ny(y1));
  cam.projectionMatrix
    .set(sx, 0, 0, -sx * ((nx(x0) + nx(x1)) / 2), 0, sy, 0, -sy * ((ny(y0) + ny(y1)) / 2), 0, 0, 1, 0, 0, 0, 0, 1)
    .multiply(app.cam.projectionMatrix);
  cam.matrixAutoUpdate = false;
  cam.matrix.copy(app.cam.matrixWorld);
  cam.matrixWorldNeedsUpdate = true;
  const most = Math.min(4096, renderer.capabilities.maxTextureSize),
    k = most / Math.max(x1 - x0, y1 - y0),
    w = Math.max(1, Math.round((x1 - x0) * k)),
    h = Math.max(1, Math.round((y1 - y0) * k)),
    // a stencil buffer brings a 24-bit depth buffer with it. The plain one is 16-bit, too coarse for a whole board.
    rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      stencilBuffer: true,
    }),
    buf = new Uint8Array(w * h * 4),
    count = new Uint32Array(shapes.length + 1);
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(sc, cam);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  renderer.setRenderTarget(null);
  rt.dispose();
  meshes.forEach((m) => {
    m.geometry.dispose();
    m.material.dispose();
  });
  for (let i = 0; i < buf.length; i += 4) count[buf[i] | (buf[i + 1] << 8) | (buf[i + 2] << 16)]++;
  return shapes.map((_, i) => count[i + 1] > 1);
}
