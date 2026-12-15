// Each rule runs on a grid of inputs in both the refactored module and the original prototype
// (reference/original.html, via oracle.js). They must agree exactly. The snapshot file records
// what the code computes today, so later changes to the rules show up as a reviewable diff.
import { describe, test, expect } from 'vitest';
import { original } from './oracle.js';
import { floorsFor, sumH } from '../../src/rules/floors.js';
import { alignRow, heightShare, massing, pointsOf, slopeOf, wallOf } from '../../src/rules/massing.js';
import { prof } from '../../src/rules/envelope.js';
import { lotsFor, defSizes, defType } from '../../src/rules/lots.js';
import { areaSnap } from '../../src/rules/areas.js';
import { joinShops, pickSF } from '../../src/rules/storefronts.js';
import { hash } from '../../src/rules/random.js';
import { fullLotFloors } from '../../src/state/migrate.js';
import { DEF } from '../../src/state/defaults.js';

// Settings variants. Values come from the app's own options (DEF and the controls' ranges), not new numbers.
const VARIANTS = {
  defaults: {},
  fixedWalls: { swMode: 'fixed' },
  slopeFromAllowed: { slopeFrom: 'allowed' },
  fullDepthCommercial: { rearFromR: ['c', 'c', 'c'] },
  cornerNoRear: { cornerRear: 'none' },
  minAreaUp: { minAreaUp: 6000 },
  commercialShare: { comMode: 'pct' },
  wideOnlyCommercial: { comWhere: 'wide' },
  noPoints: { pts: 0 },
  stGeorge: { lotW: 31, avenue: 100, street: 60 },
  seed7: { seed: 7 },
  // Gentle slopes push setbacks deep enough to trigger the floor cut-back path. The slope is twice the
  // multiple, so low multiples make them.
  gentleSlopes: { mN: [0.5, 0.5, 0.5], mW: [0.5, 0.5, 0.5], stepMinR: [20, 20, 20] },
};
const pairs = (fn) => Object.entries(VARIANTS).map(([name, o]) => [name, o, fn]);
// The original sets the floors that fill the whole lot as 'g' or 'c'. The new code takes a floor number,
// converted the same way old saves are: 'g' is 1, 'c' is the ring's commercial floors.
// The original reads its slopes from settings. Now the slope is always twice the multiple, so the
// original gets slopes set that way: the same rule in both.
const run = (overrides) => {
  const o = original(overrides);
  o.S.slopeN = o.S.mN.map((m) => 2 * m);
  o.S.slopeW = o.S.mW.map((m) => 2 * m);
  const cfg = JSON.parse(JSON.stringify(o.S));
  cfg.rearFromR = cfg.rearFromR.map((v, r) => fullLotFloors(v, cfg.comFl[r]));
  return { o, cfg };
};

test('hash matches the original rnd', () => {
  for (const seed of [1, 2, 7, 9973]) {
    const o = original({ seed });
    for (let a = 0; a < 6; a++)
      for (const e of [5, 11, 12, 13, 41, 61])
        expect(hash(seed, a, a * 3, 2, a + 1, e)).toBe(o.rnd(a, a * 3, 2, a + 1, e));
  }
});

describe('floorsFor', () => {
  for (const [name, ov] of pairs()) {
    test(name, () => {
      const { o, cfg } = run(ov);
      const out = [];
      for (const type of ['mixed', 'res', 'office', 'mfg'])
        for (const r of [0, 1, 2])
          for (const n of [0, 1, 2, 3, 8, 20])
            for (const wide of [false, true]) {
              const got = floorsFor(cfg, type, r, n, wide);
              expect(got).toEqual(o.floorsFor(type, r, n, wide));
              out.push([type, r, n, wide, sumH(got), got.map((f) => f[1][0]).join('')]);
            }
      expect(out).toMatchSnapshot();
    });
  }
});

// Building records shaped like the ones genFace makes before calling massing.
function buildings() {
  const list = [];
  for (const r of [0, 1, 2])
    for (const [W, wide] of [
      [60, false],
      [80, true],
      [100, true],
    ])
      for (const [u0, u1] of [
        [0, 20],
        [0, 60],
        [40, 140],
        [0, 200],
      ])
        for (const [endA, endB] of [
          [false, false],
          [true, false],
          [false, true],
        ])
          for (const [pts, frac, swFrac, type] of [
            [false, 1, 1, 'mixed'],
            [true, 0.55, 0.7, 'mixed'],
            [true, 1, 1, 'mixed'],
            [false, 0.8, 0.9, 'res'],
            [false, 1, 1, 'office'],
            [false, 1, 1, 'mfg'],
          ])
            list.push({ r, W, wide, u0, u1, endA, endB, pts, frac, swFrac, type });
  return list;
}

describe('massing', () => {
  for (const [name, ov] of pairs()) {
    test(name, () => {
      const { o, cfg } = run(ov);
      const summary = [];
      let cuts = 0;
      for (const b of buildings()) {
        const mine = { ...b },
          // the original also has towers, which the app dropped: points are the only way above the cap
          theirs = { ...b, tower: false };
        massing(cfg, mine);
        o.massing(theirs);
        if (mine.cut) cuts++;
        // d2, the setback above the cap, is new. With the default points setback (Ignore) it is d.
        expect(mine.d2).toBe(mine.d);
        delete mine.d2;
        // ptsN, how many points it uses, is new. On or off, as the original has it, means all or none.
        expect(mine.ptsN).toBe(theirs.ptsUsed ? cfg.pts : 0);
        delete mine.ptsN;
        expect(theirs.tH).toBe(0);
        for (const k of ['tower', 'tH', 'towerBlocked']) delete theirs[k];
        if (name === 'fullDepthCommercial' && b.type === 'office') {
          // The one intended change: an all-commercial building now fills the whole lot for the
          // number of floors set (here the ring's commercial floors), not on every floor.
          expect(mine.full).toBe(Math.min(cfg.rearFromR[b.r], Math.max(1, mine.nf)));
        } else expect(mine).toEqual(JSON.parse(JSON.stringify(theirs)));
        summary.push([
          b.r,
          b.W,
          b.u1 - b.u0,
          +b.endA,
          +b.endB,
          +b.pts,
          b.frac,
          b.type,
          mine.nf,
          mine.np,
          mine.H,
          mine.Hall,
          Math.round(mine.d * 100) / 100,
          mine.gfa,
        ]);
      }
      // the gentle slopes reach the path that cuts floors back to fit behind the slope
      if (name === 'gentleSlopes') expect(cuts).toBeGreaterThan(0);
      expect(summary).toMatchSnapshot();
    });
  }
});

test('floors that fill the whole lot: a number from 1 up to the commercial floors', () => {
  const { cfg } = run({});
  const b0 = {
    r: 0,
    W: 80,
    wide: true,
    u0: 0,
    u1: 60,
    endA: false,
    endB: false,
    pts: false,
    frac: 1,
    swFrac: 1,
    type: 'mixed',
  };
  const at = (n) => {
    const c = { ...cfg, rearFromR: [n, 1, 1] },
      b = { ...b0 };
    massing(c, b);
    return { full: b.full, deep: b.boxes.filter((q) => q.v1 === cfg.lotD).length };
  };
  expect(at(1).full).toBe(1);
  expect(at(2).full).toBe(2);
  expect(at(3).full).toBe(3); // Ring 1 has 3 commercial floors
  expect(at(9).full).toBe(3); // never more than the commercial floors
  expect(at(2).deep).toBeGreaterThan(at(1).deep - 1);
  expect([fullLotFloors('g', 3), fullLotFloors('c', 3), fullLotFloors('c', 0), fullLotFloors(2, 3)]).toEqual([
    1, 3, 1, 2,
  ]);
});

describe('points setback: Single, Layered, Ignore', () => {
  // A Ring 1 building on a wide street that uses points, so floors rise above the cap.
  const b0 = {
    r: 0,
    W: 80,
    wide: true,
    u0: 0,
    u1: 80,
    endA: false,
    endB: false,
    pts: true,
    frac: 1,
    swFrac: 1,
    type: 'mixed',
  };
  const at = (mode, extra = {}) => {
    const { cfg } = run({}),
      b = { ...b0, ...extra };
    massing({ ...cfg, ptsSetback: mode }, b);
    const above = b.boxes.filter((q) => q.kind === 'pts'),
      upper = b.boxes.filter((q) => q.v0 > 0 && q.kind !== 'pts');
    return { cfg, b, above, upper };
  };
  test('the building rises above the cap in every mode', () => {
    for (const m of ['ignore', 'single', 'layered']) {
      const { b } = at(m);
      expect(b.H).toBeGreaterThan(b.cap);
    }
  });
  test('Ignore keeps today: floors above the cap share the setback of the floors below', () => {
    const { b, above, upper } = at('ignore');
    expect(b.d2).toBe(b.d);
    for (const q of [...above, ...upper]) expect(q.v0).toBe(b.d);
    // the top floors break through the slope
    const base = b.swBuilt;
    expect(b.H - base).toBeGreaterThan(b.d * b.slope + 0.01);
  });
  test('Single: one deeper setback for the whole mass above the street wall, the top meets the slope', () => {
    const ig = at('ignore').b,
      { b, above, upper } = at('single');
    expect(b.d).toBeGreaterThan(ig.d);
    expect(b.d2).toBe(b.d);
    for (const q of [...above, ...upper]) expect(q.v0).toBe(b.d);
    expect(b.H - b.swBuilt).toBeLessThanOrEqual(b.d * b.slope + 0.01);
  });
  test('Layered: the mass below the cap keeps its setback, the floors above step back again', () => {
    const ig = at('ignore').b,
      { cfg, b, above, upper } = at('layered');
    expect(b.d).toBe(ig.d);
    expect(b.d2).toBeGreaterThanOrEqual(b.d + cfg.stepMinR[0]);
    expect(b.H - b.swBuilt).toBeLessThanOrEqual(b.d2 * b.slope + 0.01);
    for (const q of upper) expect(q.v0).toBe(b.d);
    for (const q of above) expect(q.v0).toBe(b.d2);
    expect(above.length).toBeGreaterThan(0);
  });
  test('on a corner, the floors above the cap are as wide as the floors they sit on', () => {
    for (const m of ['ignore', 'single', 'layered']) {
      const { b, above, upper } = at(m, { endA: true });
      expect(above.length).toBeGreaterThan(0);
      const under = upper[upper.length - 1];
      for (const q of above) expect([q.a0, q.a1]).toEqual([under.a0, under.a1]);
      if (m === 'layered') expect(b.d2).toBeGreaterThan(b.d);
    }
  });
  test('without points nothing rises above the cap, so every mode builds the same', () => {
    const r = ['ignore', 'single', 'layered'].map((m) => at(m, { pts: false }).b);
    expect(r[1].boxes).toEqual(r[0].boxes);
    expect(r[2].boxes).toEqual(r[0].boxes);
  });
});

describe('a building that uses points fills its height', () => {
  test('its share of the allowed height is all of it, the rest draw between the shortest and the full', () => {
    for (const t of [0, 0.3, 0.99]) {
      expect(heightShare(DEF, true, t)).toBe(1);
      expect(heightShare(DEF, false, t)).toBe((DEF.varMin + t * (100 - DEF.varMin)) / 100);
    }
  });
  test('mid-block, every ring and street: to the cap, then six floors straight up', () => {
    expect(DEF.ptsSetback).toBe('ignore');
    for (const r of [0, 1, 2])
      for (const [W, wide] of [
        [60, false],
        [80, true],
      ]) {
        const b = { r, W, wide, u0: 0, u1: 60, endA: false, endB: false, pts: true, swFrac: 1, type: 'mixed' };
        b.frac = heightShare(DEF, b.pts, 0);
        massing(DEF, b);
        const above = b.boxes.filter((q) => q.kind === 'pts'),
          upper = b.boxes.filter((q) => q.v0 > 0 && q.kind !== 'pts');
        expect(b.nPts).toBe(6);
        expect(b.H).toBeGreaterThan(b.cap + 50);
        for (const q of [...above, ...upper]) expect(q.v0).toBe(b.d);
      }
  });
  test('with a number picked, each point is one more floor above the cap', () => {
    for (const r of [0, 1, 2]) {
      const at = (pts, cfg = DEF) => {
        const b = {
          r,
          W: 80,
          wide: true,
          u0: 0,
          u1: 60,
          endA: false,
          endB: false,
          pts,
          swFrac: 1,
          frac: 1,
          type: 'mixed',
        };
        massing(cfg, b);
        return b;
      };
      for (let n = 0; n <= DEF.pts; n++) {
        const b = at(n);
        expect([b.ptsN, b.nPts, b.lim]).toEqual([n, n, b.cap + 10 * n]);
        expect(b.H).toBe(at(0).H + 10 * n);
      }
      // true is an older save, or a building the board picked: every point there is
      expect(at(true).H).toBe(at(DEF.pts).H);
      // never more than the board has
      expect(at(6, { ...DEF, pts: 4 }).ptsN).toBe(4);
      // a site too small to build above its street wall uses none
      expect(at(3, { ...DEF, minAreaUp: 1e6 }).ptsN).toBe(0);
    }
  });
  test('pointsOf reads a pick, an older save and a missing value', () => {
    expect([true, false, 0, 2, 9, -1, undefined, null].map((v) => pointsOf(DEF, v))).toEqual([6, 0, 0, 2, 6, 0, 0, 0]);
  });
});

describe('one street wall per row', () => {
  // Three new buildings on one narrow street in Ring 1, with different heights and street walls of their own.
  const mk = (o) => ({
    r: 0,
    W: 60,
    wide: false,
    endA: false,
    endB: false,
    pts: false,
    type: 'mixed',
    ...o,
  });
  const row = () => [
    mk({ u0: 0, u1: 40, frac: 0, swFrac: 0.7 }),
    mk({ u0: 40, u1: 100, frac: 1, swFrac: 1 }),
    mk({ u0: 100, u1: 180, frac: 0.8, swFrac: 0.85 }),
  ];
  test('each building on its own: the walls differ', () => {
    const { cfg } = run({}),
      bs = row();
    bs.forEach((b) => massing(cfg, b));
    expect(new Set(bs.map((b) => b.swBuilt)).size).toBeGreaterThan(1);
    for (const b of bs) expect(b.swRow).toBeUndefined();
  });
  test('the same floors build one wall, under the row share of the allowed wall', () => {
    const { cfg } = run({}),
      bs = row();
    alignRow(cfg, bs, 0.85);
    const sw = bs.map((b) => b.swBuilt),
      h = 0.85 * wallOf(cfg, bs[0]).swA;
    expect(new Set(sw).size).toBe(1);
    expect(sw[0]).toBeLessThanOrEqual(h + 0.01);
    expect(sw[0]).toBeGreaterThan(h - cfg.comH);
  });
  test('a building shorter than the wall rises to meet it', () => {
    const { cfg } = run({}),
      alone = row()[0],
      bs = row();
    massing(cfg, alone);
    alignRow(cfg, bs, 1);
    expect(alone.H).toBeLessThan(bs[0].swBuilt);
    expect(bs[0].H).toBeGreaterThanOrEqual(bs[0].swBuilt);
    expect(bs[0].swBuilt).toBe(bs[1].swBuilt);
  });
  test('a row across two rings stays under the lowest allowed wall and over the highest minimum', () => {
    const { cfg } = run({}),
      bs = [mk({ u0: 0, u1: 60, frac: 1, swFrac: 1 }), mk({ r: 1, u0: 60, u1: 120, frac: 1, swFrac: 1 })],
      ws = bs.map((b) => wallOf(cfg, b));
    alignRow(cfg, bs, 1);
    const hi = Math.min(...ws.map((w) => w.swA));
    for (const b of bs) {
      expect(b.swRow).toBe(hi);
      expect(b.swBuilt).toBeLessThanOrEqual(hi + 0.01);
      expect(b.swBuilt).toBeGreaterThan(hi - cfg.comH);
    }
    alignRow(cfg, bs, 0);
    expect(bs[0].swRow).toBe(Math.max(...ws.map((w) => Math.min(w.mw, w.swA))));
  });
  test('a different floor stack sits at most one floor under the wall, never above it', () => {
    const { cfg } = run({}),
      bs = [mk({ u0: 0, u1: 60, frac: 1, swFrac: 1 }), mk({ u0: 60, u1: 120, frac: 1, swFrac: 1, type: 'office' })];
    alignRow(cfg, bs, 0.85);
    for (const b of bs) {
      expect(b.swBuilt).toBeLessThanOrEqual(b.swRow + 0.01);
      expect(b.swBuilt).toBeGreaterThan(b.swRow - cfg.comH);
    }
  });
});

describe('prof (Ring rules sections)', () => {
  for (const [name, ov] of pairs()) {
    test(name, () => {
      const { o, cfg } = run(ov);
      const out = [];
      for (const r of [0, 1, 2])
        for (const wide of [false, true]) {
          const got = prof(cfg, r, wide),
            theirs = o.prof(r, wide);
          // m, the street wall multiple, is new: the side view labels the wall with it
          const { m, ...data } = JSON.parse(JSON.stringify(got));
          expect(m).toBe(wide ? cfg.mW[r] : cfg.mN[r]);
          expect(data).toEqual(JSON.parse(JSON.stringify(theirs)));
          // prof also returns two helpers, vAt and env: compare them on sample heights
          const fns = Object.keys(got)
            .filter((k) => typeof got[k] === 'function')
            .sort();
          expect(fns).toEqual(
            Object.keys(theirs)
              .filter((k) => typeof theirs[k] === 'function')
              .sort(),
          );
          const samples = {};
          for (const k of fns)
            for (const h of [0, 45, 60, 90, 120, 150, 200, 260])
              for (const w0 of [45, 60, 120]) {
                const a = got[k](h, w0);
                expect(JSON.parse(JSON.stringify(a))).toEqual(JSON.parse(JSON.stringify(theirs[k](h, w0))));
                samples[`${k}(${h},${w0})`] = a;
              }
          out.push({ r, wide, ...data, samples });
        }
      expect(out).toMatchSnapshot();
    });
  }
});

describe('the setback slope follows the street wall multiple', () => {
  test('the slope is twice the multiple, on every ring and street', () => {
    const cfg = { ...DEF, mN: [1.5, 1.25, 1], mW: [2, 1.1, 0.75] };
    for (const r of [0, 1, 2]) {
      expect(slopeOf(cfg, r, false)).toBe(2 * cfg.mN[r]);
      expect(slopeOf(cfg, r, true)).toBe(2 * cfg.mW[r]);
    }
  });
  test('the line runs from the street centerline at the ground through the wall top', () => {
    for (const W of [60, 80, 100])
      for (const r of [0, 1, 2]) {
        const q = prof({ ...DEF, street: W, avenue: W }, r, false);
        expect(q.swA / (W / 2)).toBeCloseTo(q.sl, 9);
      }
  });
  test('the defaults on a 60 ft and a 100 ft street: wall, and how far behind it the line reaches the cap', () => {
    // ring, street: wall height, ft behind the wall at the cap, the cap. From the Ring rules brief of 2026-12-13.
    const want = [
      [0, false, 90, 36.7, 200],
      [0, true, 150, 33.3, 250],
      [1, false, 75, 30, 150],
      [1, true, 125, 30, 200],
      [2, false, 60, 20, 100],
      [2, true, 100, 12.5, 125],
    ];
    const cfg = { ...DEF, street: 60, avenue: 100 };
    for (const [r, wide, wall, back, cap] of want) {
      const q = prof(cfg, r, wide);
      expect(q.W).toBe(wide ? 100 : 60);
      expect(q.swMax).toBeCloseTo(wall, 9);
      expect(q.cap).toBe(cap);
      expect((q.cap - q.swMax) / q.sl).toBeCloseTo(back, 1);
    }
  });
  test('the narrow section uses the narrow street width, the wide one the wide width', () => {
    const cfg = { ...DEF, street: 60, avenue: 80 };
    for (const r of [0, 1, 2]) {
      expect(prof(cfg, r, false).W).toBe(60);
      expect(prof(cfg, r, true).W).toBe(80);
    }
  });
});

describe('lots', () => {
  for (const [name, ov] of [...pairs(), ['tightLots', { minLotSF: [8000, 2500, 1000], lotsMax: [8, 3, 2] }]]) {
    test(name, () => {
      const { o, cfg } = run(ov);
      const out = [];
      for (const r of [0, 1, 2]) {
        for (const sf of [undefined, 1000, 2000, 2001, 6000, 12500]) {
          expect(lotsFor(cfg, r, sf)).toBe(o.lotsFor(r, sf));
          out.push(['lotsFor', r, sf ?? null, lotsFor(cfg, r, sf)]);
        }
        for (const n of [1, 5, 10, 20, 27])
          for (const [i, k, f] of [
            [0, 0, 0],
            [4, 4, 1],
            [7, 2, 3],
          ]) {
            expect(defSizes(cfg, n, r, i, k, f)).toEqual(o.defSizes(n, r, i, k, f));
            out.push(['defSizes', r, n, i, k, f, defSizes(cfg, n, r, i, k, f).join(',')]);
          }
        for (let p = 0; p < 12; p++) {
          expect(defType(cfg, r, 3, 5, p % 4, p)).toBe(o.defType(r, 3, 5, p % 4, p));
          out.push(['defType', r, p, defType(cfg, r, 3, 5, p % 4, p)]);
        }
      }
      expect(out).toMatchSnapshot();
    });
  }
});

describe('areaSnap (park and industrial shares)', () => {
  for (const [name, ov] of [
    ['defaults', {}],
    ['stGeorge', VARIANTS.stGeorge],
    ['longBlock', { blockLen: 900 }],
    ['shortBlock', { blockLen: 300 }],
  ]) {
    test(name, () => {
      const out = [];
      for (const areaShare of [0.25, 0.5, 0.75, 1]) {
        const { o, cfg } = run({ ...ov, areaShare });
        const G = JSON.parse(JSON.stringify(o.G));
        for (const [i, k] of [
          [0, 0],
          [4, 4],
        ])
          for (let t = 0; t <= 10; t++) {
            const x = o.G.bx[i] + (o.G.L * t) / 10;
            const got = areaSnap(cfg, G, i, k, x);
            expect(got).toEqual(o.areaSnap(i, k, x));
            out.push([areaShare, i, k, t, ...got.map((v) => Math.round(v * 1000) / 1000)]);
          }
      }
      expect(out).toMatchSnapshot();
    });
  }
});

test('pickSF (storefront types): the original draw with vacant left out', () => {
  const out = [];
  // the original has a vacant type with a weight of its own, 0 here
  const even = { groc: 1, food: 1, shop: 1, serv: 1, health: 1, care: 1, civic: 1, vac: 0 };
  for (const ov of [
    { mix: even },
    { seed: 7, mix: even },
    { mix: { groc: 5, food: 0, shop: 2, serv: 0, health: 1, care: 0, civic: 0, vac: 0 } },
  ]) {
    const { o, cfg } = run(ov);
    for (let q = 0; q < 24; q++) {
      const got = pickSF(cfg, q % 9, q % 12, q % 4, q * 64 + 1);
      expect(got).toBe(o.pickSF(q % 9, q % 12, q % 4, q * 64 + 1));
      out.push(got);
    }
  }
  expect(out).toMatchSnapshot();
  expect(out).not.toContain('vac');
});

test('pickSF never leaves a shop without a type', () => {
  const none = { seed: 1, mix: { groc: 0, food: 0, shop: 0, serv: 0, health: 0, care: 0, civic: 0 } },
    // a save from when vacant was a type
    old = { seed: 1, mix: { ...none.mix, shop: 1, vac: 50 } },
    draw = (cfg) => new Set(Array.from({ length: 200 }, (_, q) => pickSF(cfg, q % 9, q % 12, q % 4, q)));
  // with every weight at 0, each type is as likely as the next
  expect([...draw(none)].sort()).toEqual(['care', 'civic', 'food', 'groc', 'health', 'serv', 'shop']);
  expect([...draw(old)]).toEqual(['shop']);
});

describe('joinShops', () => {
  const all = () => true;

  test('joins neighbors of one type along a floor and keeps the rest apart', () => {
    expect(joinShops([['a', 'a', 'b', 'a']], all)).toEqual({
      shops: [
        { t: 'a', q0: 0, q1: 2, j0: 0, j1: 0 },
        { t: 'b', q0: 2, q1: 3, j0: 0, j1: 0 },
        { t: 'a', q0: 3, q1: 4, j0: 0, j1: 0 },
      ],
      links: [],
    });
  });

  test('makes one taller shop of the same stretch on floors above each other', () => {
    const { shops, links } = joinShops(
      [
        ['a', 'b'],
        ['a', 'c'],
        ['a', 'b'],
      ],
      all,
    );
    expect(shops[0]).toEqual({ t: 'a', q0: 0, q1: 1, j0: 0, j1: 2 });
    // b is on floors 1 and 3 with c between them, so it stays two shops
    expect(shops.filter((q) => q.t === 'b')).toHaveLength(2);
    expect(links).toEqual([]);
  });

  test('links stretches that only partly overlap', () => {
    const { shops, links } = joinShops(
      [
        ['a', 'a', 'a'],
        ['b', 'a', 'a'],
      ],
      all,
    );
    expect(shops).toHaveLength(3);
    expect(links).toEqual([{ t: 'a', q0: 1, q1: 3, j: 0 }]);
  });

  test('does not join across a setback or a floor without shops', () => {
    expect(joinShops([['a'], ['a']], () => false).shops).toHaveLength(2);
    const gap = joinShops([['a'], null, ['a']], all);
    expect(gap.shops).toHaveLength(2);
    expect(gap.links).toEqual([]);
  });
});
