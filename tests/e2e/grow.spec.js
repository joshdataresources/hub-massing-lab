import { TARGET, test, expect, open, settle } from './fixtures.js';

// Sections across and Sections deep keep the layout: stations, streets, parks and every building
// stay on their blocks. Deep sections go north, then south. Across grows inland, away from the water.
test.skip(TARGET === 'original', 'new behavior: the original resets the board');

/** Every block's buildings, as type, height and floor area, keyed by block. */
const blocks = (page) =>
  page.evaluate(() => {
    const m = {};
    for (const b of window.__hub.B)
      (m[`${b.i},${b.k}`] ||= []).push(`${b.type}:${Math.round(b.H)}:${Math.round(b.gfa)}`);
    for (const k in m) m[k] = m[k].sort().join('|');
    return m;
  });

const state = (page) =>
  page.evaluate(() => {
    const S = window.__hub.S;
    return {
      sec: [S.secX, S.secZ],
      grow: S.grow,
      stations: S.stations,
      st: S.st,
      av: S.av,
      elev: S.elev,
      zones: S.zones,
    };
  });

/** Types a section count into the Board tab and enters it, as a person would. */
async function sections(page, which, v) {
  const box = page.locator(which === 'deep' ? '#n-secZ' : '#n-secX');
  await box.fill(String(v));
  await box.press('Enter');
  await settle(page);
}

test('more sections keep the layout and every building', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await open(page);
  // a layout of your own: two stations, a wide street, a narrow avenue, elevated lines, two parks
  await page.evaluate(async () => {
    const S = window.__hub.S;
    S.stations = [
      [4, 5],
      [7, 9, 'elev'],
    ];
    S.st[6] = 'w';
    S.av[5] = 'n';
    S.elev = { s3: 'hwy', a7: 'rail' };
    S.zones[2 * 9 + 5] = 'park';
    S.zones[10 * 9 + 3] = 'park';
    const c = document.getElementById('c-outlines');
    c.click();
    c.click();
  });
  await settle(page);
  const b0 = await blocks(page),
    s0 = await state(page);
  expect(Object.keys(b0).length).toBeGreaterThan(100);

  // one more deep section: three rows on the north, so everything moves three rows down
  await sections(page, 'deep', 5);
  let s = await state(page),
    b = await blocks(page);
  expect(s.sec).toEqual([3, 5]);
  expect(s.grow).toEqual({ n: 3, s: 0, w: 0, e: 0 });
  expect(s.stations).toEqual(s0.stations.map((q) => [q[0], q[1] + 3, ...q.slice(2)]));
  expect(s.st).toEqual(['n', 'n', 'n', ...s0.st]);
  expect(s.elev).toEqual({ s6: 'hwy', a7: 'rail' });
  for (const key in b0) {
    const [i, k] = key.split(',').map(Number);
    expect(b[`${i},${k + 3}`], `block ${key}`).toBe(b0[key]);
  }
  // the waterfront's industrial strip carries on into the new rows
  expect([0, 9, 18].map((j) => s.zones[j])).toEqual(['ind', 'ind', 'ind']);

  // a second: on the south, so nothing moves
  await sections(page, 'deep', 6);
  s = await state(page);
  expect(s.grow).toEqual({ n: 3, s: 3, w: 0, e: 0 });
  expect(s.zones.slice(27, 27 + 108)).toEqual(s0.zones);
  await page.mouse.move(700, 790);
  await settle(page);
  await expect(page).toHaveScreenshot('six-deep.png');

  // one more across: on the east, away from the waterfront on the west
  await sections(page, 'across', 4);
  s = await state(page);
  expect(s.grow).toEqual({ n: 3, s: 3, w: 0, e: 3 });
  expect(s.av).toEqual([...s0.av, 'w', 'w', 'w']);
  b = await blocks(page);
  for (const key in b0) {
    const [i, k] = key.split(',').map(Number);
    expect(b[`${i},${k + 3}`], `block ${key}`).toBe(b0[key]);
  }

  // it is saved, and going back gives the board you started with
  await open(page, { keepStorage: true });
  expect((await state(page)).grow).toEqual({ n: 3, s: 3, w: 0, e: 3 });
  await sections(page, 'across', 3);
  await sections(page, 'deep', 4);
  expect(await state(page)).toEqual(s0);
  expect(await blocks(page)).toEqual(b0);
});

test('dragging the slider down and back up keeps the layout', async ({ page }) => {
  await open(page);
  const s0 = await state(page),
    b0 = await blocks(page);
  // input events while dragging, one change when it's let go
  await page.evaluate(() => {
    const r = document.getElementById('c-secZ');
    for (const v of [3, 2, 1, 2, 3, 4]) {
      r.value = v;
      r.dispatchEvent(new Event('input', { bubbles: true }));
    }
    r.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(page);
  expect(await state(page)).toEqual(s0);
  expect(await blocks(page)).toEqual(b0);
});

test('Sections deep goes to 8, and a bigger number is held there', async ({ page }) => {
  await open(page);
  const b0 = await blocks(page);
  await sections(page, 'deep', 12);
  const s = await state(page),
    b = await blocks(page);
  expect(s.sec).toEqual([3, 8]);
  expect(s.grow).toEqual({ n: 6, s: 6, w: 0, e: 0 });
  for (const key in b0) {
    const [i, k] = key.split(',').map(Number);
    expect(b[`${i},${k + 6}`], `block ${key}`).toBe(b0[key]);
  }
});

test('elevated highways have a median and two lanes each way, open where they cross', async ({ page }) => {
  await open(page);
  const run = (elev) =>
    page.evaluate(async (elev) => {
      window.__hub.S.elev = elev;
      const c = document.getElementById('c-outlines');
      c.click();
      c.click();
    }, elev);
  /** The marking boxes on the decks, as [x0, x1, y0, y1, z0, z1]. Every box is 5 faces of 4 points. */
  const marks = () =>
    page.evaluate(() => {
      const A = window.__hub.app.gaccs.get('lane');
      if (!A) return [];
      const out = [];
      for (let q = 0; q < A.p.length; q += 60) {
        const at = (o) => Array.from({ length: 20 }, (_, j) => A.p[q + j * 3 + o]);
        out.push([0, 1, 2].flatMap((o) => [Math.min(...at(o)), Math.max(...at(o))]));
      }
      return out;
    });
  // an elevated train has rails the length of the board in place of lanes: two tracks of two
  await run({ a3: 'rail' });
  await settle(page);
  const rails = await marks(),
    Z = await page.evaluate(() => window.__hub.G.Z);
  expect(rails.length).toBe(4);
  for (const q of rails) expect(q[5] - q[4]).toBeCloseTo(Z, 1);

  await run({ a3: 'hwy', s6: 'hwy' });
  await settle(page);
  const m = await marks(),
    g = await page.evaluate(() => {
      const { G, S } = window.__hub.app;
      return {
        x: G.ax[3] + G.aw[3] / 2,
        z: G.az[6] + G.sw[6] / 2,
        wa: G.aw[3] * 0.7,
        ws: G.sw[6] * 0.7,
        top: S.elevHwyH + 7,
      };
    });
  // two medians, each in two runs, either side of the crossing
  const med = m.filter((q) => q[3] - q[2] > 1);
  expect(med.length).toBe(4);
  for (const q of m) {
    expect(q[2]).toBeCloseTo(g.top, 3);
    // nothing is drawn inside the crossing
    const inX = q[1] > g.x - g.wa / 2 + 0.01 && q[0] < g.x + g.wa / 2 - 0.01,
      inZ = q[5] > g.z - g.ws / 2 + 0.01 && q[4] < g.z + g.ws / 2 - 0.01;
    expect(inX && inZ).toBe(false);
  }
  // on the avenue: one dashed line on each side of the median, so two lanes each way
  const av = m.filter((q) => q[3] - q[2] < 1 && q[5] - q[4] > q[1] - q[0]).map((q) => (q[0] + q[1]) / 2 - g.x),
    off = [...new Set(av.map((v) => Math.round(v)))].sort((a, b) => a - b);
  expect(off.length).toBe(2);
  expect(off[0]).toBe(-off[1]);

  // a close look at the crossing
  await page.evaluate(({ x, z, top }) => {
    const a = window.__hub.app,
      d = a.cam.position.clone().sub(a.ctl.target);
    a.ctl.target.set(x, top, z);
    a.cam.position.copy(a.ctl.target).add(d);
    a.cam.zoom = 8;
    a.cam.updateProjectionMatrix();
    a.ctl.update();
  }, g);
  await page.mouse.move(700, 790);
  await settle(page);
  await expect(page).toHaveScreenshot('highway-crossing.png');
});
