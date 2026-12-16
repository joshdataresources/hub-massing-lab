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

/* ---------- moving, shortening and removing lines ---------- */

/** Where a point on a line's deck is on screen. f is how far along the board, -0.5 to 0.5. */
const onDeck = (page, key, f) =>
  page.evaluate(
    ([key, f]) => {
      const { G, S } = window.__hub,
        isA = key[0] === 'a',
        j = +key.slice(1),
        c = isA ? G.ax[j] + G.aw[j] / 2 : G.az[j] + G.sw[j] / 2,
        a = f * (isA ? G.Z : G.W),
        h = (S.elev[key] === 'hwy' ? S.elevHwyH + 2 : 0) || S.elevRailH + 5;
      return window.__hub.screen(isA ? c : a, h, isA ? a : c);
    },
    [key, f],
  );
const saved = (page) =>
  page.evaluate(() => {
    const { elev, elevEnds, stations } = window.__hub.S;
    return JSON.parse(JSON.stringify({ elev, elevEnds, stations }));
  });
/** Waits for the view to stop. Opening a panel slides it over, which the camera itself doesn't show. */
async function still(page) {
  await settle(page);
  let last = '',
    same = 0;
  for (let i = 0; i < 80 && same < 3; i++) {
    const now = JSON.stringify(await page.evaluate(() => window.__hub.screen(0, 0, 0)));
    same = now === last ? same + 1 : 0;
    last = now;
    await page.waitForTimeout(60);
  }
}
async function tap(page, p) {
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.up();
  await still(page);
}
async function pull(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await still(page);
}
/** Turns on Elevated rail or Elevated highway from Features. */
async function pick(page, kind) {
  await page.click('[data-rt="station"]');
  await page.click(`[data-so="${kind}"]`);
  await settle(page);
}
/** Decks in the air, as boxes. */
const decks = async (page) =>
  (await boxes(page, 'elevS')).filter((q) => q[2] > 5 && Math.max(q[1] - q[0], q[5] - q[4]) > 200);
/** High decks over a low board, close up, so every tap has room to miss. */
async function high(page, elev, stations) {
  await page.evaluate(() => {
    const { S } = window.__hub;
    S.zones = S.zones.map(() => 'blank');
    S.elevRailH = 60;
  });
  await set(page, elev, stations);
  await page.evaluate(() => {
    const a = window.__hub.app;
    a.cam.zoom = 1.6;
    a.cam.updateProjectionMatrix();
    a.ctl.update();
  });
  await settle(page);
}

test('a tap on a train removes it wherever it is tapped, and adds nothing', async ({ page }) => {
  await open(page);
  // the pin is out of the way of the taps
  await high(page, { s6: 'rail', a2: 'hwy' }, [[8, 11]]);
  await pick(page, 'rail');
  // near avenues and in the middle of blocks: the deck is drawn well away from the street under it
  for (let f = -0.2; f < 0.13; f += 0.03) {
    await set(page, { s6: 'rail', a2: 'hwy' });
    await tap(page, await onDeck(page, 's6', f));
    expect((await saved(page)).elev, `tapped at ${f.toFixed(2)}`).toEqual({ a2: 'hwy' });
  }
  expect((await decks(page)).every((q) => q[5] - q[4] > q[1] - q[0])).toBe(true);
  // the highway is a different kind, so the rail tool opens it and leaves it alone
  await tap(page, await onDeck(page, 'a2', 0.2));
  expect((await saved(page)).elev).toEqual({ a2: 'hwy' });
  await expect(page.locator('#card h3')).toHaveText('Elevated highway');
});

test('Inspect opens a line, and its panel and the Delete key remove it', async ({ page }) => {
  await open(page);
  await high(page, { s6: 'rail' }, [
    [4, 6, 'e'],
    [2, 3, 'e'],
  ]);
  await tap(page, await onDeck(page, 's6', -0.3));
  await expect(page.locator('#mtitle')).toHaveText('Elevated rail');
  await expect(page.locator('#mini .where')).toContainText('Street 7 of 13, from the north.');
  await expect(page.locator('#mini .where')).toContainText('edge to edge');
  await expect(page.locator('.lend')).toHaveCount(3);
  await page.click('#lnDel');
  await settle(page);
  // its own station comes down. The one that never had a line keeps its short deck
  expect(await saved(page)).toEqual({
    elev: {},
    elevEnds: {},
    stations: [
      [4, 6],
      [2, 3, 'e'],
    ],
  });
  await expect(page.locator('#mini')).toBeHidden();
  await expect(page.locator('#lends')).toBeHidden();

  await set(page, { s6: 'rail' });
  await tap(page, await onDeck(page, 's6', -0.3));
  await page.keyboard.press('Delete');
  await settle(page);
  expect((await saved(page)).elev).toEqual({});
  // a tap on the short deck of a station opens that station
  const c = await corner(page, [2, 3]);
  await tap(page, await page.evaluate(([x, y, z]) => window.__hub.screen(x, y, z), [c.x, c.h + 5, c.z + 60]));
  await expect(page.locator('#mtitle')).toHaveText('Station 2');
});

test('a line drags to another street with its stations, and skips streets that have one', async ({ page }) => {
  await open(page);
  await high(page, { s6: 'rail', s4: 'hwy' }, [
    [4, 6, 'e'],
    [2, 2],
  ]);
  const from = await onDeck(page, 's6', -0.3),
    to = (k) =>
      page.evaluate((k) => {
        const { G, S } = window.__hub;
        return window.__hub.screen(-0.3 * G.W, S.elevRailH + 5, G.az[k] + G.sw[k] / 2);
      }, k);
  // not selected yet: a drag moves the view, as everywhere else
  await pull(page, from, await to(8));
  expect((await saved(page)).elev).toEqual({ s6: 'rail', s4: 'hwy' });
  await page.click('#fit');
  await still(page);
  await tap(page, await onDeck(page, 's6', -0.3));
  await pull(page, await onDeck(page, 's6', -0.3), await to(8));
  expect(await saved(page)).toEqual({
    elev: { s4: 'hwy', s8: 'rail' },
    elevEnds: {},
    stations: [
      [4, 8, 'e'],
      [2, 2],
    ],
  });
  await expect(page.locator('#mini .where')).toContainText('Street 9 of 13');
  // the highway's street is taken, so it lands beside it
  await pull(page, await onDeck(page, 's8', -0.3), await to(4));
  const { elev } = await saved(page);
  expect(elev.s4).toBe('hwy');
  expect(elev.s3 || elev.s5).toBe('rail');
  // and it is there after a reload. The board is empty, so there are no buildings to wait for
  await page.reload();
  await page.waitForFunction(() => window.__hub && window.__hub.G);
  await settle(page);
  expect((await saved(page)).elev).toEqual(elev);
});

test('the ends of a line drag to change its length', async ({ page }) => {
  await open(page);
  await high(page, { s6: 'rail' }, [[7, 6, 'e']]);
  await page.click('#fit');
  await still(page);
  await tap(page, await onDeck(page, 's6', -0.3));
  const dot = async (end) => {
      await expect(page.locator('#lends')).toBeVisible();
      const b = await page.locator(`.lend[data-end="${end}"]`).boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    },
    spot = (i) =>
      page.evaluate((i) => {
        const { G, S } = window.__hub;
        return window.__hub.screen(G.ax[i] + G.aw[i] / 2 + 130, S.elevRailH, G.az[6] + G.sw[6] / 2);
      }, i);
  await pull(page, await dot(1), await spot(5));
  expect((await saved(page)).elevEnds).toEqual({ s6: [null, 5] });
  const G = await page.evaluate(() => ({ W: window.__hub.G.W, x5: window.__hub.G.ax[5] + window.__hub.G.aw[5] / 2 })),
    line = (await decks(page)).find((q) => q[1] - q[0] > 1000);
  expect(line[0]).toBeCloseTo(-G.W / 2, 1);
  expect(line[1]).toBeCloseTo(G.x5 + 130, 1);
  // the station past the new end is off the line and says so
  await page.locator('.pin[data-idx="0"]').click();
  await expect(page.locator('#stElN')).toContainText('No elevated rail line runs through this corner yet.');

  // arrow keys do the same a quarter of a block at a time, and leave the view alone
  await tap(page, await onDeck(page, 's6', -0.3));
  await expect(page.locator('#lends')).toBeVisible();
  const cam = await page.evaluate(() => window.__hub.cam().target);
  await page.locator('.lend[data-end="1"]').focus();
  await page.keyboard.press('ArrowLeft');
  await settle(page);
  expect((await saved(page)).elevEnds).toEqual({ s6: [null, 4.75] });
  await page.locator('.lend[data-end="m"]').focus();
  await page.keyboard.press('ArrowDown');
  await settle(page);
  expect(await saved(page)).toMatchObject({ elev: { s7: 'rail' }, elevEnds: { s7: [null, 4.75] } });
  expect(await page.evaluate(() => window.__hub.cam().target)).toEqual(cam);

  await page.click('#lnFull');
  await settle(page);
  expect((await saved(page)).elevEnds).toEqual({});
  await expect(page.locator('#mini .where')).toContainText('edge to edge');
});

test('a new line is ready to drag, and the rail tool drags any train', async ({ page }) => {
  await open(page);
  await high(page, {});
  await pick(page, 'rail');
  const road = await page.evaluate(() => {
    const { G } = window.__hub;
    return window.__hub.screen(G.bx[3] + G.L / 2, 0, G.az[6] + G.sw[6] / 2);
  });
  await tap(page, road);
  expect((await saved(page)).elev).toEqual({ s6: 'rail' });
  await expect(page.locator('#card h3')).toHaveText('Elevated rail');
  await expect(page.locator('#lends')).toBeVisible();
  const to = await page.evaluate(() => {
    const { G, S } = window.__hub;
    return window.__hub.screen(-0.3 * G.W, S.elevRailH + 5, G.az[8] + G.sw[8] / 2);
  });
  await pull(page, await onDeck(page, 's6', -0.3), to);
  expect((await saved(page)).elev).toEqual({ s8: 'rail' });
});
