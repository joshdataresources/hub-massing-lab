// Lines and see-through fills in the scene, for the SVG export.
import { app } from '../app.js';
import { hovG } from '../scene/hover.js';
import { scene } from '../scene/renderer.js';
import { clip, faceCorners } from './painter.js';
import { attrs, num } from './svg.js';

/** Flat rectangles made of two triangles each, as boxes with no thickness. */
function rectsOf(pos) {
  const out = [];
  for (let o = 0; o < pos.length; o += 18) {
    const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < 18; i++) {
      const k = 2 * (i % 3);
      b[k] = Math.min(b[k], pos[o + i]);
      b[k + 1] = Math.max(b[k + 1], pos[o + i]);
    }
    out.push(b);
  }
  return out;
}

/**
 * Reads every line and see-through fill in view: zone outlines, street dimensions and empty lots on the ground (flat),
 * zone volumes standing on the board (up), and the selection's outline, envelope and measurements (top).
 * K is the file's units for each pixel on screen, GROUND the height, in ft, that counts as lying on the ground.
 */
export function readLines(view, { K, GROUND }) {
  const flat = [],
    up = [],
    top = [];
  const line = (o, pos) => {
    const m = o.material,
      px = m.linewidth > 1 ? m.linewidth : 1,
      dash = m.dashSize && (m.dashed || m.isLineDashedMaterial) ? [m.dashSize, m.gapSize] : null,
      // one path for each dash length: a dash is set in ft, so it shortens as a line turns away
      by = new Map();
    let key0 = null;
    for (let i = 0; i + 5 < pos.length; i += 6) {
      const a = [pos[i], pos[i + 1], pos[i + 2]],
        b = [pos[i + 3], pos[i + 4], pos[i + 5]],
        seg = clip([view.at(a), view.at(b)], true);
      if (seg.length < 2) continue;
      const s = seg.map(view.px),
        len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
        f = dash && len ? view.size(a, b) / len : 0,
        key = dash ? dash.map((v) => num(Math.max(0.3, v * f) * K)).join(' ') : '';
      if (!by.has(key)) by.set(key, []);
      const runs = by.get(key),
        last = runs[runs.length - 1],
        tail = key === key0 && last && last[last.length - 1],
        // carry on from the last piece when it ended here, and wasn't cut at the edge of the window
        joins = tail && Math.hypot(tail[0] - s[0][0], tail[1] - s[0][1]) < 0.05;
      if (joins) last.push(s[1]);
      else runs.push(s);
      key0 = key;
    }
    return {
      runs: [...by.values()].flat(),
      draw: (path) =>
        [...by]
          .map(
            ([key, runs]) =>
              `<path d="${runs.map((r) => path(r, false)).join('')}"${attrs({
                fill: 'none',
                stroke: '#' + m.color.getHexString(),
                'stroke-width': num(px * K),
                'stroke-opacity': m.opacity < 1 ? num(m.opacity, 2) : null,
                'stroke-dasharray': key,
                'stroke-linejoin': 'round',
                'stroke-linecap': m.linewidth > 1 && !dash ? 'round' : null,
              })}/>`,
          )
          .join(''),
    };
  };
  const visit = (o) => {
    if (!o.visible || o === hovG) return;
    o.children.forEach(visit);
    const m = o.material;
    if (!m || o.isInstancedMesh) return;
    if (m.isLineMaterial) {
      top.push(line(o, o.geometry.attributes.instanceStart.data.array));
      return;
    }
    if (!o.isLineSegments && !m.isMeshBasicMaterial) return;
    const pos = o.geometry.attributes.position.array;
    if (o.isLineSegments) {
      // the edges of buildings are drawn with their faces
      if (m.depthTest && (pos.length === app.edges.length || pos.length === app.gedges.length)) return;
      let high = -Infinity;
      for (let i = 1; i < pos.length; i += 3) high = Math.max(high, pos[i]);
      if (!m.depthTest) top.push(line(o, pos));
      else if (high <= GROUND) flat.push(line(o, pos));
      else
        for (let i = 0; i + 5 < pos.length; i += 6) {
          const l = line(o, pos.slice(i, i + 6));
          if (l.runs.length)
            up.push({
              ...l,
              box: rectsOf([...pos.slice(i, i + 6), ...pos.slice(i, i + 6), ...pos.slice(i, i + 6)])[0],
              faces: [{ pts: l.runs[0] }],
            });
        }
      return;
    }
    const a = { fill: '#' + m.color.getHexString(), 'fill-opacity': num(m.opacity, 2) };
    for (const b of rectsOf(pos)) {
      const axis = b[0] === b[1] ? 0 : b[2] === b[3] ? 1 : 2,
        pts = clip(faceCorners(b, axis, 1).map(view.at)).map(view.px);
      if (pts.length < 3) continue;
      const draw = (path) => `<path d="${path(pts)}"${attrs(a)}/>`;
      if (b[3] <= GROUND) flat.push({ runs: [], draw });
      else up.push({ box: b, faces: [{ pts }], draw });
    }
  };
  scene.children.forEach(visit);
  return { flat, up, top };
}
