import { describe, expect, it } from 'vitest';
import {
  backToFront,
  backWalls,
  clip,
  cutCrossings,
  drawFirst,
  faceCorners,
  facesToward,
  grid,
  shadowOn,
} from '../../src/export/painter.js';
import { cssColor, num, pathOf } from '../../src/export/svg.js';
import { sizeText } from '../../src/export/download.js';

// The default view looks from the west and south, from above: -x, +y, +z.
const ISO = [-Infinity, Infinity, Infinity];

describe('drawing order', () => {
  it('draws the box farther along an axis first', () => {
    const west = [0, 10, 0, 10, 0, 10],
      east = [10, 20, 0, 10, 0, 10];
    expect(drawFirst(east, west, ISO)).toBe(-1);
    expect(drawFirst(west, east, ISO)).toBe(1);
    // from the other side the order turns round
    expect(drawFirst(west, east, [Infinity, Infinity, Infinity])).toBe(-1);
  });

  it('draws what stands on a roof after the roof', () => {
    expect(drawFirst([0, 10, 0, 10, 0, 10], [2, 8, 10, 30, 2, 8], ISO)).toBe(-1);
  });

  it('leaves the order open when neither box can cover the other', () => {
    // b is nearer along x, a is nearer along z
    expect(drawFirst([10, 20, 0, 10, 10, 20], [0, 10, 0, 10, 0, 10], ISO)).toBe(0);
    // straight down, side by side
    expect(drawFirst([0, 10, 0, 10, 0, 10], [10, 20, 0, 50, 0, 10], [NaN, Infinity, NaN])).toBe(0);
  });

  it('puts the taller of two overlapping boxes on top, like a pier in the water', () => {
    const water = [0, 100, -14, -2, 0, 100],
      pier = [50, 100, -14, -0.5, 40, 60];
    expect(drawFirst(water, pier, ISO)).toBe(-1);
    expect(drawFirst(pier, water, ISO)).toBe(1);
  });

  it('uses the side of the eye in perspective', () => {
    const a = [0, 10, 0, 10, 0, 10],
      b = [20, 30, 0, 10, 0, 10];
    expect(drawFirst(a, b, [100, 5, 5])).toBe(-1);
    expect(drawFirst(a, b, [-100, 5, 5])).toBe(1);
    // standing between them, neither covers the other
    expect(drawFirst(a, b, [15, 5, 5])).toBe(0);
  });

  it('sorts a block of buildings so no box is drawn before one it covers', () => {
    const boxes = [];
    for (let x = 0; x < 6; x++)
      for (let z = 0; z < 6; z++) {
        const h = 20 + ((x * 7 + z * 13) % 5) * 30;
        boxes.push([x * 20, x * 20 + 20, 0, h, z * 30, z * 30 + 30]);
        boxes.push([x * 20 + 4, x * 20 + 16, h, h + 40, z * 30 + 5, z * 30 + 25]);
      }
    const whole = [-1e9, -1e9, 1e9, 1e9],
      { order, loops } = backToFront(
        boxes.map((box, i) => ({ box, at: whole, far: (i * 37) % 11 })),
        ISO,
      );
    expect(loops).toBe(0);
    expect(order).toHaveLength(boxes.length);
    order.forEach((a, i) => order.slice(i + 1).forEach((b) => expect(drawFirst(a.box, b.box, ISO)).not.toBe(1)));
  });

  it('still returns every box when three cover each other in a circle', () => {
    const boxes = [
      [0, 30, 0, 10, 10, 20],
      [20, 30, 5, 30, 0, 10],
      [0, 20, 10, 20, 0, 30],
    ];
    const whole = [0, 0, 1, 1],
      r = backToFront(
        boxes.map((box, i) => ({ box, at: whole, far: i })),
        ISO,
      );
    expect(new Set(r.order).size).toBe(3);
  });
});

describe('the shadow of a glass floor on the roof it stands on', () => {
  // a 20 by 20 ft glass box, 10 ft tall, on a 60 by 60 ft roof at 50 ft, with the sun in the west and south
  const glass = [20, 40, 50, 60, 20, 40],
    roof = { box: [0, 60, 0, 50, 0, 60], axis: 1, side: 1 },
    sun = [-0.5, 1, 0.5],
    inside = (pts, x, z) =>
      pts.length > 2 &&
      new Set(
        pts.map((p, i) => {
          const q = pts[(i + 1) % pts.length];
          return Math.sign((q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0]));
        }),
      ).size === 1,
    darkIn = (boxes) => {
      const shapes = boxes.map((b) => shadowOn(roof, b, sun));
      return (x, z) => shapes.some((p) => inside(p, x, z));
    };

  it('falls beside the glass and leaves the roof under it lit', () => {
    const dark = darkIn(backWalls(glass, sun));
    expect(dark(30, 30)).toBe(false);
    expect(dark(21, 39)).toBe(false);
    // away from the sun, to the east and north
    expect(dark(42, 30)).toBe(true);
    expect(dark(30, 18)).toBe(true);
    // toward it, and past the tip of the shadow
    expect(dark(18, 30)).toBe(false);
    expect(dark(47, 30)).toBe(false);
    // a solid box covers the roof under it as well
    expect(darkIn([glass])(30, 30)).toBe(true);
  });
});

describe('elevated lines that cross', () => {
  // four buildings around a crossing, each 100 to 300 ft out from it
  const corners = [-300, 100].flatMap((x) => [-300, 100].map((z) => [x, x + 200, 0, 120, z, z + 200])),
    avenue = (w, y0, y1) => [-w / 2, w / 2, y0, y1, -400, 400],
    street = (w, y0, y1) => [-400, 400, y0, y1, -w / 2, w / 2],
    sort = (boxes) =>
      backToFront(
        boxes.map((box, i) => ({ box, at: [0, 0, 1, 1], far: i })),
        ISO,
      );

  it('run in a circle with the buildings between them until they are cut', () => {
    for (const [a, b] of [
      // two highways at one height, then a highway over a train
      [avenue(170, 78, 85), street(170, 78, 85)],
      [avenue(170, 78, 85), street(36, 25, 30)],
    ]) {
      expect(sort([a, b, ...corners]).loops).toBeGreaterThan(0);
      const { order, loops } = sort([...cutCrossings([a, b]).flat(), ...corners]);
      expect(loops).toBe(0);
      order.forEach((p, i) => order.slice(i + 1).forEach((q) => expect(drawFirst(p.box, q.box, ISO)).not.toBe(1)));
    }
  });

  it('are cut at the edges of what crosses them, and keep their full length', () => {
    const a = avenue(100, 78, 85),
      median = avenue(8, 85, 88),
      b = street(40, 25, 30),
      [pa, pm, pb] = cutCrossings([a, median, b]);
    // the median lies inside its deck, so it adds no cuts of its own
    expect(pb.map((q) => q.slice(0, 2))).toEqual([
      [-400, -50],
      [-50, 50],
      [50, 400],
    ]);
    for (const p of [pa, pm])
      expect(p.map((q) => q.slice(4))).toEqual([
        [-400, -20],
        [-20, 20],
        [20, 400],
      ]);
  });

  it('leaves everything else whole', () => {
    const tie = [-5, 5, 30, 31, 0, 2],
      pier = [-400, 0, -14, -0.5, 200, 240],
      deck = avenue(100, 78, 85);
    expect(cutCrossings([tie, deck, pier])).toEqual([[tie], [deck], [pier]]);
  });
});

describe('faces', () => {
  it('keeps the three faces toward an isometric view, and only the roof from straight above', () => {
    const b = [0, 10, 0, 10, 0, 10];
    expect(facesToward(b, ISO)).toEqual([
      [0, 0],
      [1, 1],
      [2, 1],
    ]);
    expect(facesToward(b, [NaN, Infinity, NaN])).toEqual([[1, 1]]);
  });

  it('drops a wall seen from inside its plane in perspective', () => {
    expect(facesToward([0, 10, 0, 10, 0, 10], [5, 50, 5])).toEqual([[1, 1]]);
  });

  it('gives the corners in order around the face', () => {
    const c = faceCorners([0, 10, 0, 20, 0, 30], 1, 1);
    expect(c.every((p) => p[1] === 20)).toBe(true);
    // each corner shares one coordinate with the next
    c.forEach((p, i) => {
      const q = c[(i + 1) % 4];
      expect((p[0] === q[0]) !== (p[2] === q[2])).toBe(true);
    });
  });
});

describe('clipping', () => {
  it('cuts a shape at the edge of the view', () => {
    const sq = [
      [0, 0, 0, 1],
      [2, 0, 0, 1],
      [2, 0.5, 0, 1],
      [0, 0.5, 0, 1],
    ];
    const out = clip(sq);
    expect(Math.max(...out.map((p) => p[0]))).toBeCloseTo(1);
    expect(out).toHaveLength(4);
  });

  it('cuts a line without closing it, and drops what is behind the eye', () => {
    expect(
      clip(
        [
          [-3, 0, 0, 1],
          [3, 0, 0, 1],
        ],
        true,
      ).map((p) => p[0]),
    ).toEqual([-1, 1]);
    expect(
      clip(
        [
          [0, 0, -5, 1],
          [0, 1, -5, 1],
          [1, 1, -5, 1],
        ],
        false,
      ),
    ).toEqual([]);
  });
});

describe('shadows', () => {
  // light from straight above and 45 degrees west
  const sun = [-1, 1, 0],
    roof = { box: [0, 100, 0, 10, 0, 100], axis: 1, side: 1 };

  it('stretches away from the light by the height of the box', () => {
    const s = shadowOn(roof, [10, 20, 10, 30, 40, 60], sun);
    expect(Math.min(...s.map((p) => p[0]))).toBeCloseTo(10);
    expect(Math.max(...s.map((p) => p[0]))).toBeCloseTo(40);
    expect(s.every((p) => p[1] === 10)).toBe(true);
  });

  it('stops at the edge of the roof, and misses a roof as tall as the box', () => {
    const s = shadowOn(roof, [80, 90, 10, 60, 40, 60], sun);
    expect(Math.max(...s.map((p) => p[0]))).toBeCloseTo(100);
    expect(shadowOn(roof, [10, 20, 0, 10, 40, 60], sun)).toEqual([]);
  });

  it('falls on a wall that faces the light, not on one turned away', () => {
    const box = [50, 100, 0, 100, 0, 100],
      caster = [0, 20, 0, 80, 20, 40];
    const s = shadowOn({ box, axis: 0, side: 0 }, caster, sun);
    // the far edge of the box, 50 ft from the wall, lands 50 ft lower, the near edge 30 ft lower
    expect(Math.max(...s.map((p) => p[1]))).toBeCloseTo(50);
    expect(shadowOn({ box, axis: 0, side: 1 }, caster, sun)).toEqual([]);
  });

  it('finds the boxes near a place', () => {
    const a = [0, 10, 0, 10, 0, 10],
      b = [500, 900, 0, 10, 0, 10];
    const near = grid([a, b]);
    expect([...near([5, 20, 0, 5, 5, 20])]).toEqual([a]);
    expect([...near([850, 870, 0, 5, 5, 20])]).toEqual([b]);
    expect([...near([20, 30, 0, 5, 5, 20])]).toEqual([]);
  });
});

describe('svg text', () => {
  it('writes short numbers', () => {
    expect([12.5, 0.4, -0.4, -0.01, 7].map((x) => num(x))).toEqual(['12.5', '.4', '-.4', '0', '7']);
  });

  it('writes a shape as steps that never drift, and nothing for a shape that rounds away', () => {
    expect(
      pathOf([
        [10, 10],
        [20, 10],
        [20, 5],
      ]),
    ).toBe('M10 10l10 0 0-5z');
    expect(
      pathOf([
        [1, 1],
        [1.01, 1.01],
        [1, 1.02],
      ]),
    ).toBe('');
    const pts = Array.from({ length: 60 }, (_, i) => [i * 0.333, i * 0.777]),
      n = pathOf(pts, false)
        .match(/-?\d*\.?\d+/g)
        .map(Number);
    let x = 0,
      y = 0;
    for (let i = 0; i < n.length; i += 2) {
      x += n[i];
      y += n[i + 1];
    }
    expect(x).toBeCloseTo(59 * 0.333, 0);
    expect(Math.abs(x - 59 * 0.333)).toBeLessThan(0.051);
    expect(Math.abs(y - 59 * 0.777)).toBeLessThan(0.051);
  });

  it('splits a color into a plain color and an opacity', () => {
    expect(cssColor('rgb(226, 232, 240)')).toEqual({ c: '#e2e8f0', a: 1 });
    expect(cssColor('rgba(251, 113, 133, 0.08)')).toEqual({ c: '#fb7185', a: 0.08 });
    expect(cssColor('color(srgb 1 0.5 0 / 0.25)')).toEqual({ c: '#ff8000', a: 0.25 });
    expect(cssColor('none')).toBe(null);
    expect(cssColor('rgba(0, 0, 0, 0)')).toBe(null);
  });

  it('says a file size in KB or MB', () => {
    expect([400, 59831, 927000, 1640000].map(sizeText)).toEqual(['1 KB', '60 KB', '927 KB', '1.6 MB']);
  });
});
