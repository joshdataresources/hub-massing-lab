import THREE from '../three-global.js';
import { app } from '../app.js';

export function geom(A, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
  g.setIndex(A.ix);
  return g;
}

export function clearGroup(g) {
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
  while (g.children.length) g.remove(g.children[0]);
}

export function lineSeg(arr, color, op, top) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  const l = new THREE.LineSegments(
    g,
    new THREE.LineBasicMaterial({
      color,
      transparent: op < 1,
      opacity: op,
      depthTest: !top,
    }),
  );
  if (top) l.renderOrder = 6;
  return l;
}

export const boxEdges = (E, w) => {
  const [x0, x1, y0, y1, z0, z1] = w;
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
};

/** Screen-width lines drawn on top. dash: [dash, gap] in ft for a dashed line. */
export function fat(arr, color, px, dash) {
  if (!THREE.LineSegments2 || !THREE.LineMaterial)
    return dash ? dashSeg(arr, color, dash) : lineSeg(arr, color, 1, true);
  const g = new THREE.LineSegmentsGeometry();
  g.setPositions(arr);
  const m = new THREE.LineMaterial({
    color: new THREE.Color(color).getHex(),
    linewidth: px,
    depthTest: false,
    transparent: true,
  });
  if (dash) {
    // three r128 turns dashes on through the shader define
    m.defines.USE_DASH = '';
    m.dashed = true;
    m.dashScale = 1;
    m.dashSize = dash[0];
    m.gapSize = dash[1];
  }
  m.resolution.set(app.VW, app.VH);
  const o = new THREE.LineSegments2(g, m);
  if (dash) o.computeLineDistances();
  o.renderOrder = 7;
  return o;
}

/** Thin dashed line segments drawn on top. dash: [dash, gap] in ft. */
export function dashSeg(arr, color, dash) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  const l = new THREE.LineSegments(
    g,
    new THREE.LineDashedMaterial({ color, dashSize: dash[0], gapSize: dash[1], depthTest: false }),
  );
  l.computeLineDistances();
  l.renderOrder = 6;
  return l;
}
