/* Pure: draws axis-aligned boxes back to front. No three.js and no page in here, so unit tests can run it. */

// How far two boxes may overlap and still count as touching, in ft. Positions are stored as 32-bit floats.
const EPS = 0.02;

/**
 * Which of two boxes to draw first: -1 a, 1 b, 0 either. A box is [x0, x1, y0, y1, z0, z1]. eye is where the
 * view looks from, one number per axis: infinite in an isometric view, NaN on an axis the view runs square to.
 *
 * Two boxes that don't overlap have a plane between them. The one on the far side of that plane from the
 * eye can never cover the other, so it goes first. When two such planes disagree, neither covers the other.
 * Boxes that do overlap (a block on its sidewalk, a pier in the water) go lowest top first.
 */
export function drawFirst(a, b, eye) {
  let safe = 0,
    apart = false;
  for (let k = 0; k < 3; k++) {
    const lo = 2 * k,
      hi = lo + 1,
      aLow = a[hi] <= b[lo] + EPS;
    if (!aLow && b[hi] > a[lo] + EPS) continue;
    apart = true;
    const [low, high] = aLow ? [a, b] : [b, a],
      // 1: a can go first. 2: b can go first. 3: the eye sits between them, or looks along the plane.
      lowFirst = aLow ? 1 : 2;
    if (eye[k] >= high[lo]) safe |= lowFirst;
    else if (eye[k] <= low[hi]) safe |= 3 - lowFirst;
    else safe |= 3;
  }
  if (!apart) return a[3] <= b[3] ? -1 : 1;
  return safe === 1 ? -1 : safe === 2 ? 1 : 0;
}

/** Whether two rectangles on screen, [x0, y0, x1, y1], share any area. */
const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Sorts items back to front. Each item has box, at (its rectangle on screen) and far (larger is farther).
 * Returns the items in drawing order, and how many had to be placed by distance alone because the order
 * runs in a circle (three long boxes can each cover the next).
 */
export function backToFront(items, eye) {
  const n = items.length,
    after = items.map(() => []),
    waits = new Int32Array(n);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = items[i],
        b = items[j];
      if (!meet(a.at, b.at)) continue;
      const d = drawFirst(a.box, b.box, eye);
      if (d < 0) {
        after[i].push(j);
        waits[j]++;
      } else if (d > 0) {
        after[j].push(i);
        waits[i]++;
      }
    }
  const byFar = items.map((_, i) => i).sort((i, j) => items[j].far - items[i].far),
    done = new Uint8Array(n),
    out = [];
  let loops = 0;
  const take = (i) => {
    done[i] = 1;
    out.push(items[i]);
    for (const j of after[i]) waits[j]--;
  };
  let left = byFar;
  while (left.length) {
    const before = out.length;
    for (const i of left) if (!waits[i]) take(i);
    if (out.length === before) {
      loops++;
      take(left[0]);
    }
    left = left.filter((i) => !done[i]);
  }
  return { order: out, loops };
}

// Shorter boxes (ties, lane dashes, pillars) never reach across a street, so they can't run in a circle.
const LONG = 100;

/**
 * Cuts long boxes where another long box crosses them, over or under. Two crossing decks and the buildings
 * around them can't be put back to front as they are: each deck is in front of one building and behind the
 * next, and the buildings tie them in a circle. Cut at the crossing, every piece has a place in the order.
 * Returns the pieces of each box.
 */
export function cutCrossings(boxes) {
  const size = (b, k) => b[k + 1] - b[k],
    long = boxes.filter((b) => Math.max(size(b, 0), size(b, 4)) >= LONG);
  return boxes.map((b) => {
    const k = size(b, 0) >= size(b, 4) ? 0 : 4,
      w = 4 - k;
    if (size(b, k) < LONG) return [b];
    // what reaches all the way across b, and stops short of b's own ends
    const over = long
        .filter((a) => a[w] <= b[w] && a[w + 1] >= b[w + 1] && a[k] > b[k] && a[k + 1] < b[k + 1])
        .map((a) => [a[k], a[k + 1]])
        .sort((p, q) => p[0] - q[0]),
      ends = [];
    // a deck and what lies on it count as one crossing
    for (const [lo, hi] of over) {
      const last = ends[ends.length - 1];
      if (last && lo <= last[1]) last[1] = Math.max(last[1], hi);
      else ends.push([lo, hi]);
    }
    const cuts = [b[k], ...ends.flat(), b[k + 1]];
    return cuts.slice(1).map((hi, i) => {
      const q = b.slice();
      q[k] = cuts[i];
      q[k + 1] = hi;
      return q;
    });
  });
}

/** The faces of a box turned toward the eye: [axis, side], side 1 for the face at the high end. */
export function facesToward(b, eye) {
  const out = [];
  for (let k = 0; k < 3; k++) {
    if (eye[k] > b[2 * k + 1]) out.push([k, 1]);
    else if (eye[k] < b[2 * k]) out.push([k, 0]);
  }
  return out;
}

/** The four corners of one face of a box, in order around it. */
export function faceCorners(b, axis, side) {
  const c = b[2 * axis + side],
    [p, q] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1],
    at = (i, j) => {
      const v = [0, 0, 0];
      v[axis] = c;
      v[p] = b[2 * p + i];
      v[q] = b[2 * q + j];
      return v;
    };
  return [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
}

// A point is in view when -w <= x <= w, -w <= y <= w and z >= -w, with the point in clip space.
const PLANES = [(p) => p[3] + p[2], (p) => p[3] + p[0], (p) => p[3] - p[0], (p) => p[3] + p[1], (p) => p[3] - p[1]];

/**
 * Cuts a shape at the edges of the view and at the plane in front of the eye. Points are [x, y, z, w] in
 * clip space. open keeps a line a line, instead of closing it. planes cuts at other edges: each gives a
 * point's distance inside one of them. Returns [] when nothing is left.
 */
export function clip(points, open = false, planes = PLANES) {
  let pts = points;
  for (const f of planes) {
    if (pts.every((p) => f(p) >= 0)) continue;
    const out = [];
    pts.forEach((b, i) => {
      const a = i ? pts[i - 1] : open ? null : pts[pts.length - 1],
        fb = f(b);
      if (a) {
        const fa = f(a);
        if (fa >= 0 !== fb >= 0) {
          const t = fa / (fa - fb);
          out.push(a.map((v, k) => v + (b[k] - v) * t));
        }
      }
      if (fb >= 0) out.push(b);
    });
    pts = out;
    if (!pts.length) return pts;
  }
  return pts;
}

/** The corners of the outline around loose points in a plane. */
export function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    side = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    half = (list) => {
      const h = [];
      for (const q of list) {
        while (h.length > 1 && side(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
        h.push(q);
      }
      return h.slice(0, -1);
    };
  return [...half(p), ...half(p.reverse())];
}

/**
 * The shadow one box casts on one face of another, cut at the face's edges, as points. sun points toward the
 * light. Only the part of the box on the lit side of the face casts. Returns [] when the shadow misses.
 * The points stand lift ft off the face, so they can be told apart from it, and inset ft in from its edges, to
 * leave room for its outline.
 */
export function shadowOn(face, caster, sun, lift = 0, inset = 0) {
  const { box: b, axis: k, side } = face,
    c = b[2 * k + side],
    out = side ? 1 : -1;
  if (sun[k] * out <= 1e-6) return [];
  const near = side ? Math.max(caster[2 * k], c) : Math.min(caster[2 * k + 1], c),
    far = caster[2 * k + side];
  if ((far - near) * out < 0.1) return [];
  const [p, q] = [0, 1, 2].filter((i) => i !== k),
    pts = [];
  for (const h of [near, far]) {
    const t = (h - c) / sun[k];
    for (const i of [0, 1])
      for (const j of [0, 1]) pts.push([caster[2 * p + i] - sun[p] * t, caster[2 * q + j] - sun[q] * t]);
  }
  const edges = [
      (v) => v[0] - b[2 * p] - inset,
      (v) => b[2 * p + 1] - inset - v[0],
      (v) => v[1] - b[2 * q] - inset,
      (v) => b[2 * q + 1] - inset - v[1],
    ],
    cut = clip(hull(pts), false, edges);
  if (cut.length < 3) return [];
  return cut.map((v) => {
    const r = [0, 0, 0];
    r[k] = c + out * lift;
    r[p] = v[0];
    r[q] = v[1];
    return r;
  });
}

/**
 * The two walls of a box turned away from the sun, as flat boxes. Together they cast its shadow without the
 * part right under it, the way the app lights a roof through the glass floor standing on it.
 */
export function backWalls(b, sun) {
  const x = b[sun[0] > 0 ? 0 : 1],
    z = b[sun[2] > 0 ? 4 : 5];
  return [
    [x, x, b[2], b[3], b[4], b[5]],
    [b[0], b[1], b[2], b[3], z, z],
  ];
}

/** Finds boxes near a place: a grid of cells, each listing the boxes over it. */
export function grid(boxes, cell = 200) {
  const cells = new Map(),
    each = (b, f) => {
      for (let x = Math.floor(b[0] / cell); x <= Math.floor(b[1] / cell); x++)
        for (let z = Math.floor(b[4] / cell); z <= Math.floor(b[5] / cell); z++) f(`${x},${z}`);
    };
  for (const b of boxes)
    each(b, (key) => {
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(b);
    });
  /** Boxes that overlap box b on every axis. */
  return (b) => {
    const out = new Set();
    each(b, (key) => {
      for (const q of cells.get(key) || [])
        if (q[0] < b[1] && q[1] > b[0] && q[2] < b[3] && q[3] > b[2] && q[4] < b[5] && q[5] > b[4]) out.add(q);
    });
    return out;
  };
}
