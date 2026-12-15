import { TARGET, test, expect, open, settle } from './fixtures.js';

// Elevated rail: its tracks, and stations that sit on it.
test.skip(TARGET === 'original', 'the original has no tracks or station switch');

/** Every box of a ground color, as [x0, x1, y0, y1, z0, z1]. A box is 5 faces of 4 points. */
const boxes = (page, key) =>
  page.evaluate((key) => {
    const A = window.__hub.app.gaccs.get(key),
      out = [];
    for (let q = 0; A && q < A.p.length; q += 60) {
      const at = (o) => Array.from({ length: 20 }, (_, j) => A.p[q + j * 3 + o]);
      out.push([0, 1, 2].flatMap((o) => [Math.min(...at(o)), Math.max(...at(o))]));
    }
    return out;
  }, key);

/** Sets elevated lines and stations, then rebuilds the board. */
async function set(page, elev, stations) {
  await page.evaluate(
    ([elev, stations]) => {
      const { S } = window.__hub;
      S.elev = elev;
      if (stations) S.stations = stations;
      const c = document.getElementById('c-outlines');
      c.click();
      c.click();
    },
    [elev, stations],
  );
  await settle(page);
}

const stations = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__hub.S.stations)));
/** Where corner [avenue, street] is on the board, and the rail deck height. */
const corner = (page, q) =>
  page.evaluate(([i, k]) => {
    const { G, S } = window.__hub;
    return { x: G.ax[i] + G.aw[i] / 2, z: G.az[k] + G.sw[k] / 2, aw: G.aw[i], sw: G.sw[k], h: S.elevRailH };
  }, q);

/** Roofs of elevated stations: the long light boxes over the rails. */
const roofs = async (page, h) => (await boxes(page, 'lane')).filter((q) => q[2] > h + 10);

test('elevated rail has two tracks with ties, and the ties stop where two lines cross', async ({ page }) => {
  await open(page);
  await set(page, { a3: 'rail' });
  const c = await corner(page, [3, 6]),
    ties = await boxes(page, 'tie'),
    w = c.aw * 0.45;
  expect(ties.length).toBeGreaterThan(200);
  for (const q of ties) {
    expect(q[2]).toBeCloseTo(c.h + 5, 3);
    expect(q[0]).toBeGreaterThan(c.x - w / 2);
    expect(q[1]).toBeLessThan(c.x + w / 2);
  }
  // half of them on each side of the middle: two tracks
  expect(ties.filter((q) => q[1] < c.x).length).toBe(ties.length / 2);

  await set(page, { a3: 'rail', s6: 'rail' });
  const sw = c.sw * 0.45;
  for (const q of await boxes(page, 'tie')) {
    const inX = q[1] > c.x - w / 2 + 0.01 && q[0] < c.x + w / 2 - 0.01,
      inZ = q[5] > c.z - sw / 2 + 0.01 && q[4] < c.z + sw / 2 - 0.01;
    expect(inX && inZ).toBe(false);
  }
});

test('a station can be elevated from its panel, and sits on the rail line', async ({ page }) => {
  await open(page);
  await set(page, { a5: 'rail' }, [
    [5, 6],
    [2, 3],
  ]);
  const pin = page.locator('.pin[data-idx="0"]'),
    low = await pin.boundingBox(),
    c = await corner(page, [5, 6]);
  await pin.click();
  await expect(page.locator('#stEl')).not.toBeChecked();
  await expect(page.locator('#rmst')).toBeVisible();
  expect(await roofs(page, c.h)).toEqual([]);

  await page.locator('#stEl').click();
  await settle(page);
  expect(await stations(page)).toEqual([
    [5, 6, 'e'],
    [2, 3],
  ]);
  await expect(page.locator('#stEl')).toBeChecked();
  await expect(page.locator('#stElN')).toHaveText('It sits on the elevated rail line along this avenue.');
  // a roof over a platform on each side of the deck, clear of the tracks, running along the avenue
  const up = await roofs(page, c.h),
    deck = (c.aw * 0.45) / 2;
  expect(up.length).toBe(2);
  for (const q of up) {
    expect(q[5] - q[4]).toBeGreaterThan(q[1] - q[0]);
    expect((q[4] + q[5]) / 2).toBeCloseTo(c.z, 1);
    // inside its street
    expect(Math.max(Math.abs(q[0] - c.x), Math.abs(q[1] - c.x))).toBeLessThan(c.aw / 2);
    expect(Math.min(Math.abs(q[0] - c.x), Math.abs(q[1] - c.x))).toBeGreaterThan(deck * 0.8);
  }
  // the pin rises to the roof
  expect((await pin.boundingBox()).y).toBeLessThan(low.y - 2);

  // it stays up after a reload, and comes down again
  await open(page, { keepStorage: true });
  expect((await stations(page))[0]).toEqual([5, 6, 'e']);
  await page.locator('.pin[data-idx="0"]').click();
  await page.locator('#stEl').click();
  await settle(page);
  expect((await stations(page))[0]).toEqual([5, 6]);
  expect(await roofs(page, c.h)).toEqual([]);
});

test('an elevated station turns to a line on a cross street, and says when it has no line', async ({ page }) => {
  await open(page);
  await set(page, { s6: 'rail' }, [[5, 6, 'e']]);
  const c = await corner(page, [5, 6]),
    up = await roofs(page, c.h);
  expect(up.length).toBe(2);
  for (const q of up) expect(q[1] - q[0]).toBeGreaterThan(q[5] - q[4]);
  await page.locator('.pin[data-idx="0"]').click();
  await expect(page.locator('#stElN')).toHaveText('It sits on the elevated rail line along this street.');

  // with no line it stands on a short deck of its own
  await set(page, {}, [[5, 6, 'e']]);
  await expect(page.locator('#stElN')).toHaveText(
    'No elevated rail line runs through this corner yet. Add one with Features.',
  );
  expect((await boxes(page, 'tie')).length).toBeGreaterThan(0);
});

test('dragging an elevated station keeps it elevated', async ({ page }) => {
  await open(page);
  await set(page, { a5: 'rail' }, [[5, 6, 'e']]);
  const b = await page.locator('.pin[data-idx="0"]').boundingBox(),
    to = await page.evaluate(() => {
      const { G, S } = window.__hub;
      return window.__hub.screen(G.ax[5] + G.aw[5] / 2, S.elevRailH, G.az[8] + G.sw[8] / 2);
    });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
  await settle(page);
  const [q] = await stations(page);
  expect(q[1]).not.toBe(6);
  expect(q[2]).toBe('e');
});

test('an elevated station up close', async ({ page }) => {
  await open(page);
  await set(page, { a5: 'rail' }, [[5, 6, 'e']]);
  await page.evaluate(() => {
    const a = window.__hub.app,
      { G } = a,
      d = a.cam.position.clone().sub(a.ctl.target);
    a.ctl.target.set(G.ax[5] + G.aw[5] / 2, 30, G.az[6] + G.sw[6] / 2);
    a.cam.position.copy(a.ctl.target).add(d);
    a.cam.zoom = 8;
    a.cam.updateProjectionMatrix();
    a.ctl.update();
    // the tall blocks in front would hide it
    a.pickables.forEach((m) => (m.visible = false));
    a.world.children.forEach((m) => m.isLineSegments && (m.visible = false));
  });
  // over the panel, so nothing on the board is outlined
  await page.mouse.move(1200, 20);
  await settle(page);
  await expect(page).toHaveScreenshot('station-on-rail.png');
});
