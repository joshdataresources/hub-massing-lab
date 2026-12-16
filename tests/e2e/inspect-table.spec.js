import { TARGET, test, expect, open, settle } from './fixtures.js';

// Inspect tool, the ring-zone table on the map, Ring rules laid out like that table, dimensions. Build only.
test.skip(TARGET === 'original', 'new layout only');

const hub = (page, fn, arg) => page.evaluate(fn, arg);
const parkPointer = (page) => page.mouse.move(1250, 790);

// Taps the roof of the tallest building in a block, so a neighbour cannot take the tap.
async function tapRoof(page, i, k) {
  const p = await hub(
    page,
    ([i, k]) => {
      let best = null;
      for (const b of __hub.B)
        if (b.i === i && b.k === k && b.fk) for (const w of b.wb || []) if (!best || w[3] > best[3]) best = w;
      return __hub.screen((best[0] + best[1]) / 2, best[3], (best[4] + best[5]) / 2);
    },
    [i, k],
  );
  await page.mouse.click(p.x, p.y);
  await settle(page);
}

test('Inspect is the first tool, its menu starts folded and opens on hover', async ({ page }) => {
  await open(page);
  await expect(page.locator('.rail .ri').first()).toHaveAttribute('data-rt', 'inspect');
  await expect(page.locator('[data-rt="inspect"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#addPop')).toBeHidden();
  await page.hover('[data-rt="inspect"]');
  await expect(page.locator('#addPop')).toBeVisible();
  await expect(page.locator('#addTitle')).toHaveText('Inspect');
  await expect(page.locator('#scope button')).toHaveText(['Building', 'Row', 'Block']);
  await expect(page.locator('#measBtn')).toHaveCount(0);
  await expect(page).toHaveScreenshot('inspect-menu.png');
});

test('every Inspect tap isolates, zooms and measures, also after using the Building tool', async ({ page }) => {
  await open(page);
  await page.click('[data-rt="one"]');
  await settle(page);
  await page.click('[data-rt="inspect"]');
  await settle(page);
  expect(await hub(page, () => __hub.S.tool)).toBe('inspect');
  await tapRoof(page, 4, 4);
  const s = await hub(page, () => ({
    sel: __hub.sel && __hub.sel.kind,
    zoom: __hub.cam().zoom,
    ghost: __hub.B.length,
  }));
  expect(s.sel).toBe('b');
  expect(s.zoom).toBeGreaterThan(3);
  expect(await page.evaluate(() => __hub.S.isolate && __hub.S.measure)).toBe(true);
  // row and block scopes isolate too
  await page.click('#fit');
  await page.hover('[data-rt="inspect"]'); // opens the Inspect menu
  await page.click('#scope [data-s="block"]');
  await settle(page);
  await tapRoof(page, 4, 4);
  expect(await hub(page, () => __hub.sel.kind)).toBe('blk');
  expect(await hub(page, () => __hub.cam().zoom)).toBeGreaterThan(1.5);
});

test('older saves with Isolate or Measurements off load with both on', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('hub-massing-lab-v2'));
    Object.assign(s, { isolate: false, measure: false, rearFromR: ['g', 'c', 'g'] });
    localStorage.setItem('hub-massing-lab-v2', JSON.stringify(s));
  });
  await page.reload();
  await open(page, { keepStorage: true });
  // 'c' becomes the ring's commercial floors: 2 in Ring 2
  expect(await hub(page, () => [__hub.S.isolate, __hub.S.measure, __hub.S.rearFromR])).toEqual([true, true, [1, 2, 1]]);
});

test('the Table button docks the attribute table on the map, rows highlight zones', async ({ page }) => {
  await open(page);
  await expect(page.locator('#attrDock')).toBeHidden();
  await page.click('#tableBtn');
  await expect(page.locator('#attrDock')).toBeVisible();
  await expect(page.locator('#tableBtn')).toHaveAttribute('aria-pressed', 'true');
  const rows = page.locator('#attrBody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).locator('td').nth(0)).toHaveText(/^Ring 1/);
  // counts come from the board
  const blocks = await hub(page, () => __hub.S.zones.filter((z) => z === 'r1').length);
  await expect(rows.nth(0).locator('td').nth(1)).toHaveText(String(blocks));
  await rows.nth(0).click();
  expect(await hub(page, () => __hub.app.attrZone)).toBe('r1');
  await expect(rows.nth(0)).toHaveClass(/on/);
  await rows.nth(0).click();
  expect(await hub(page, () => __hub.app.attrZone)).toBe(null);
  // Ring rules Submit updates the docked table
  await page.click('#ringBtn');
  await page.fill('#rtb2 [data-d="capW"][data-r="1"]', '180');
  await page.click('#rdOK');
  await settle(page);
  await expect(rows.nth(1).locator('[data-c="capN"]')).toHaveText('150');
  await expect(rows.nth(1).locator('[data-c="capW"]')).toHaveText('180');
  await rows.nth(2).click();
  await parkPointer(page);
  await settle(page);
  await expect(page).toHaveScreenshot('attribute-table.png');
  await page.click('#attrX');
  await expect(page.locator('#attrDock')).toBeHidden();
  expect(await hub(page, () => __hub.app.attrZone)).toBe(null);
});

test('the attribute table has every building rule: each ring, the whole board, and what they add up to', async ({
  page,
}) => {
  await open(page);
  await page.click('#tableBtn');
  await page.click('#ringBtn');
  // every rule in Ring rules is in the table, with the board's value and in the same order
  const num = (v) => (v >= 1000 ? Math.round(v).toLocaleString('en-US') : String(+(+v).toFixed(2))),
    keys = await page.locator('#rtb2 tr:first-child [data-d]').evaluateAll((es) => es.map((e) => e.dataset.d)),
    S = await hub(page, () => JSON.parse(JSON.stringify(__hub.S)));
  expect(keys.length).toBe(11);
  for (const r of [0, 1, 2]) {
    const row = page.locator('#attrBody tr').nth(r),
      shown = await row.locator('[data-c]').evaluateAll((es) => es.map((e) => [e.dataset.c, e.textContent]));
    const at = keys.map((k) => shown.findIndex(([c]) => c === k));
    expect(at.every((i, j) => i >= 0 && (!j || i > at[j - 1]))).toBe(true);
    for (const k of [...keys, 'hold'])
      expect(shown.find(([c]) => c === k)[1], `${k}, Ring ${r + 1}`).toBe(num(S[k][r]));
    expect(shown.find(([c]) => c === 'slopeW')[1]).toBe(num(2 * S.mW[r]));
  }
  // the results are the ones Ring rules shows
  const results = await page.locator('#rtd2 tr:first-child td').allTextContents();
  expect((await page.locator('#attrBody tr:first-child td').allTextContents()).slice(-7)).toEqual(results.slice(1));
  // one value for the whole board: the ones under Ring rules, then every one on the Massing and Uses tabs
  for (const k of await page.locator('#rglob [data-d]').evaluateAll((es) => es.map((e) => e.dataset.d)))
    await expect(page.locator(`#attrGlob [data-c="${k}"]`)).toHaveCount(1);
  for (const k of ['swMode', 'swVarMin', 'cornerUp', 'reach', 'minAreaUp', 'varMin', 'ptsShare', 'comMode', 'comWhere'])
    await expect(page.locator(`#attrGlob [data-c="${k}"]`)).toHaveCount(1);
  for (const k of ['bayW', 'comH', 'resH', 'mfgShare', 'mfgFl', 'mfgH'])
    await expect(page.locator(`#attrGlob [data-c="${k}"] dd`)).toContainText(String(S[k]));
  await expect(page.locator('#attrGlob [data-c="minAreaUp"] dd')).toHaveText('No minimum');
  await expect(page.locator('#attrGlob [data-c="ptsSetback"] dd')).toHaveText('Ignore');
  await page.click('#ringX');

  // it stays in its panel: the rules scroll sideways and the ring names stay in view
  const side = page.locator('#attrDock .scroll'),
    name = page.locator('#attrBody tr:first-child td:first-child'),
    x0 = (await name.boundingBox()).x;
  await side.evaluate((e) => (e.scrollLeft = 300));
  expect((await name.boundingBox()).x).toBeCloseTo(x0, 0);
  const [dock, legend] = [await page.locator('#attrDock').boundingBox(), await page.locator('#legend').boundingBox()];
  expect(dock.y + dock.height).toBeLessThanOrEqual(legend.y);
  // a second line of colors moves the table up
  await page.locator('#dispMod label', { hasText: 'Storefront colors' }).click();
  await settle(page);
  await expect
    .poll(async () => {
      const [d, l] = [await page.locator('#attrDock').boundingBox(), await page.locator('#legend').boundingBox()];
      return l.height > legend.height && d.y + d.height <= l.y;
    })
    .toBe(true);
});

test('Ring rules: one row per ring and one column per rule, like the attribute table', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  const rows = page.locator('#rtb2 tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.locator('td:first-child')).toHaveText([/^Ring 1/, /^Ring 2/, /^Ring 3/]);
  // narrow and wide pairs under one heading each
  await expect(page.locator('#rth2 th.grp')).toHaveText([
    'Street wall multiple',
    'Cap, ft',
    'Slope, ft up per ft back',
  ]);
  await expect(page.locator('#rth2 tr.nw th')).toHaveText(['Narrow', 'Wide', 'Narrow', 'Wide', 'Narrow', 'Wide']);
  // every ring row has the same inputs, in the attribute table's order
  const order = [
    'minLotSF',
    'lotsMax',
    'mN',
    'mW',
    'minWallR',
    'capN',
    'capW',
    'stepMinR',
    'rearR',
    'rearFromR',
    'comFl',
  ];
  for (const r of [0, 1, 2])
    expect(
      await rows
        .nth(r)
        .locator('input')
        .evaluateAll((es) => es.map((e) => e.dataset.d + e.dataset.r)),
    ).toEqual(order.map((k) => k + r));
  // the slope is not an input: twice the multiple, read only, following the multiple as it is typed
  await expect(page.locator('#rtb2 output')).toHaveText(['3', '3', '2.5', '2.5', '2', '2']);
  await page.fill('#rtb2 [data-d="mW"][data-r="1"]', '1.6');
  await expect(page.locator('#rtb2 output[data-sl="w"][data-r="1"]')).toHaveText('3.2');
  await expect(page.locator('#ringSvg svg').nth(3)).toContainText('slope 3.2:1');
  await page.fill('#rtb2 [data-d="mW"][data-r="1"]', '1.25');
  // whole-board values sit under the table
  await expect(page.locator('#rglob [data-d]')).toHaveCount(5);
  await expect(page.locator('#rglob label')).toHaveText([
    /^Street wall height/,
    /^Points available/,
    /^Setback with points/,
    /^Slope starts at/,
    /^Corner buildings/,
  ]);
  // the result rows are rings too
  await expect(page.locator('#rtd2 tr')).toHaveCount(3);
  // floors that fill the whole lot: whole floors from 1 to the ring's commercial floors
  const full = page.locator('#rtb2 [data-d="rearFromR"][data-r="0"]');
  await expect(full).toHaveAttribute('min', '1');
  await expect(full).toHaveAttribute('max', '3');
  await full.fill('2');
  expect(await hub(page, () => __hub.app.D.rearFromR[0])).toBe(2);
  await full.fill('7');
  expect(await hub(page, () => __hub.app.D.rearFromR[0])).toBe(3);
  // the attribute table is on the map only. Lots needed moved into the result rows.
  await expect(page.locator('#ringDlg .rt.at')).toHaveCount(0);
  await expect(page.locator('#rth3 th').nth(1)).toHaveText('Lotsneeded');
  await expect(page.locator('#rtd2 tr').first().locator('td').nth(1)).toHaveText('3');
  // filling more floors to the back of the lot adds floor area in Ring 1
  const gfa = () => hub(page, () => __hub.B.filter((b) => b.zone === 'r1').reduce((a, b) => a + (b.gfa || 0), 0));
  const before = await gfa();
  await page.click('#rdOK');
  await settle(page);
  expect(await hub(page, () => __hub.S.rearFromR)).toEqual([3, 1, 1]);
  expect(await gfa()).toBeGreaterThan(before);
  await page.click('#ringBtn');
  await page.locator('#rtb2').scrollIntoViewIfNeeded();
  await parkPointer(page);
  await expect(page).toHaveScreenshot('ring-rules-table.png');
});

test('a reload always starts on Inspect, even after using another tool', async ({ page }) => {
  await open(page);
  for (const t of ['one', 'zone', 'block']) {
    await page.click(`[data-rt="${t}"]`);
    await settle(page);
    await page.reload();
    await open(page, { keepStorage: true });
    expect(await hub(page, () => __hub.S.tool)).toBe('inspect');
    await expect(page.locator('[data-rt="inspect"]')).toHaveAttribute('aria-pressed', 'true');
  }
});

test('Ring rules inputs line up in columns under their headings and fit the dialog', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  const box = (sel) => page.locator(sel).evaluate((e) => e.getBoundingClientRect().toJSON());
  for (const k of ['minLotSF', 'mN', 'mW', 'capW', 'rearFromR', 'comFl']) {
    const xs = [];
    for (const r of [0, 1, 2]) xs.push(Math.round((await box(`#rtb2 [data-d="${k}"][data-r="${r}"]`)).left));
    expect(new Set(xs).size).toBe(1);
  }
  // Narrow sits left of Wide inside each pair
  expect((await box('#rtb2 [data-d="capN"][data-r="0"]')).right).toBeLessThan(
    (await box('#rtb2 [data-d="capW"][data-r="0"]')).left,
  );
  expect(
    await page
      .locator('#rtb2 input')
      .first()
      .evaluate((e) => getComputedStyle(e).textAlign),
  ).toBe('right');
  // on a laptop the whole table fits without scrolling sideways
  const sc = page.locator('#rtb2').locator('xpath=ancestor::div[contains(@class,"scroll")][1]');
  expect(await sc.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
});

test('Block tool can make a whole block Existing row houses, outside the rings', async ({ page }) => {
  await open(page);
  await page.click('[data-rt="block"]');
  await settle(page);
  await expect(page.locator('#rpickT')).toHaveText('Zone for the block');
  await expect(page.locator('#rpick button')).toHaveText(['Walk time', 'Ring 1', 'Ring 2', 'Ring 3', 'Existing']);
  await page.click('#rpick [data-rp="ex"]');
  expect(await hub(page, () => __hub.S.addRing)).toBe('ex');
  // the pointer stays on the menu: moving it over the board folds the menu away
  await expect(page.locator('#addPop')).toHaveScreenshot('block-existing-menu.png');
  // block 4,4 is Ring 1 with buildings. The Block tool rebuilds it right away, no question first.
  await tapRoof(page, 4, 4);
  await expect(page.locator('#ringWarn')).toBeHidden();
  expect(await hub(page, () => __hub.S.zones[4 * 9 + 4])).toBe('ex');
  const types = await hub(page, () => [...new Set(__hub.B.filter((b) => b.i === 4 && b.k === 4).map((b) => b.type))]);
  expect(types).toEqual(['exist']);
  // the Building tool places single buildings in a ring, so it does not offer Existing
  await page.click('[data-rt="one"]');
  await settle(page);
  expect(await hub(page, () => __hub.S.addRing)).toBe('auto');
  await expect(page.locator('#rpickT')).toHaveText('Ring for the block');
  await expect(page.locator('#rpick [data-rp="ex"]')).toHaveCount(0);
  // and the attribute table stops counting the block as Ring 1
  await page.click('#tableBtn');
  const r1 = await hub(page, () => __hub.S.zones.filter((z) => z === 'r1').length);
  await expect(page.locator('#attrBody tr').nth(0).locator('td').nth(1)).toHaveText(String(r1));
});

test('Block tool switches a built block to another ring without asking', async ({ page }) => {
  await open(page);
  await page.click('[data-rt="block"]');
  await settle(page);
  await page.click('#rpick [data-rp="r3"]');
  expect(await hub(page, () => __hub.S.zones[4 * 9 + 4])).toBe('r1');
  await tapRoof(page, 4, 4);
  await expect(page.locator('#ringWarn')).toBeHidden();
  expect(await hub(page, () => __hub.S.zones[4 * 9 + 4])).toBe('r3');
  expect(
    await hub(page, () => [...new Set(__hub.B.filter((b) => b.i === 4 && b.k === 4 && b.fk).map((b) => b.zone))]),
  ).toEqual(['r3']);
});

test('the pressed Inspect button or Escape turns Inspect off, taps then select nothing', async ({ page }) => {
  await open(page);
  const insp = page.locator('[data-rt="inspect"]');
  await tapRoof(page, 4, 4);
  expect(await hub(page, () => __hub.sel && __hub.sel.kind)).toBe('b');
  // pressed again: off, nothing selected, nothing isolated
  await insp.click();
  await settle(page);
  expect(await hub(page, () => __hub.S.tool)).toBe('view');
  await expect(insp).toHaveAttribute('aria-pressed', 'false');
  expect(await hub(page, () => __hub.sel)).toBe(null);
  await expect(page.locator('#addPop')).toBeHidden();
  await expect(page.locator('#hint')).toHaveText(/Pick Inspect or another tool/);
  await tapRoof(page, 4, 4);
  expect(await hub(page, () => __hub.sel)).toBe(null);
  // pressed once more: on, with its menu open
  await insp.click();
  await settle(page);
  expect(await hub(page, () => __hub.S.tool)).toBe('inspect');
  await expect(page.locator('#addPop')).toBeVisible();
  // Escape turns it off too
  await page.mouse.move(700, 400);
  await page.keyboard.press('Escape');
  await settle(page);
  expect(await hub(page, () => __hub.S.tool)).toBe('view');
  await expect(insp).toHaveAttribute('aria-pressed', 'false');
});

test('Escape closes Ring rules before it turns Inspect off', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  await page.mouse.move(700, 400);
  await page.keyboard.press('Escape');
  await expect(page.locator('#ringDlg')).toBeHidden();
  expect(await hub(page, () => __hub.S.tool)).toBe('inspect');
});

test('arrow keys move the board the way they point', async ({ page }) => {
  await open(page);
  await page.mouse.move(700, 400);
  const at = () => hub(page, () => __hub.screen(0, 0, 0));
  for (const [key, dx, dy] of [
    ['ArrowUp', 0, -1],
    ['ArrowDown', 0, 1],
    ['ArrowLeft', -1, 0],
    ['ArrowRight', 1, 0],
  ]) {
    const a = await at();
    await page.keyboard.press(key);
    await settle(page);
    const b = await at();
    if (dy) expect(Math.sign(Math.round(b.y - a.y))).toBe(dy);
    if (dx) expect(Math.sign(Math.round(b.x - a.x))).toBe(dx);
  }
});

test('inspecting a building turns to its street and draws its dimensions from its rules', async ({ page }) => {
  await open(page);
  await tapRoof(page, 4, 4);
  const b = await hub(page, () => {
    const b = __hub.B.find((x) => x.fk === __hub.sel.fk && x.start === __hub.sel.start);
    return {
      W: b.W,
      m: b.m,
      swA: b.swA,
      swBuilt: b.swBuilt,
      cap: b.cap,
      H: b.H,
      lim: b.lim,
      slope: b.slope,
      rear: b.rear,
    };
  });
  const labels = await page.locator('#labels .lbl').allInnerTexts();
  const all = labels.join('\n');
  const f = (n) => Math.round(n).toLocaleString('en-US');
  expect(all).toContain(`Street wall\n${f(b.W)} ft × ${b.m} = ${f(b.swA)} ft max\n${f(b.swBuilt)} ft built`);
  expect(all).toContain(`Max height\n${f(b.cap)} ft cap\n${f(b.H)} ft built`);
  expect(all).toContain(`Setback slope ${b.slope}:1`);
  // cap, slope and corner height come from your rules, so they carry no placeholder tag
  expect(all).not.toContain('placeholder');
  expect(all).toContain(`${f(b.rear)} ft rear yard:`);
  expect(all).toContain(`Street width ${f(b.W)} ft`);
  if (b.lim > b.cap) expect(all).toContain(`= ${f(b.lim)} ft`);
  // the envelope (red) is what the rules allow. This building's own slope, from its lower built wall,
  // is a blue measurement.
  if (b.swBuilt < b.swA - 0.5) expect(all).toContain(`${b.slope}:1 from the ${f(b.swBuilt)} ft built wall`);
  const blue = await page.locator('#labels .lbl', { hasText: 'Max height' }).evaluate((e) => getComputedStyle(e).color);
  expect(blue).toBe('rgb(37, 99, 235)');
  // the street wall label sits left of the height label, like the diagram
  const x = async (t) => (await page.locator('#labels .lbl', { hasText: t }).first().boundingBox()).x;
  expect(await x('Street wall')).toBeLessThan(await x('Max height'));
  await parkPointer(page);
  await settle(page);
  await expect(page).toHaveScreenshot('inspect-dimensions.png');
});

test('points setback: Single, Layered and Ignore place the floors above the cap', async ({ page }) => {
  await open(page);
  await page.click('[data-tab="massing"]');
  await expect(page.locator('#ctrls [aria-label="Setback with points"] button')).toHaveText([
    'Single',
    'Layered',
    'Ignore',
  ]);
  // Ignore is the default: straight up
  await expect(page.locator('#ctrls [aria-label="Setback with points"] [data-v="ignore"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // the same building in each mode: one that uses points and rises above the cap
  const pick = () =>
    hub(page, () => {
      const b = __hub.B.find((b) => b.fk && b.ptsUsed && b.H > b.cap && !b.endA && !b.endB && b.zone === 'r2');
      return { fk: b.fk, start: b.start };
    });
  const id = await pick();
  const read = () =>
    hub(
      page,
      (s) => {
        const b = __hub.B.find((b) => b.fk === s.fk && b.start === s.start);
        return {
          d: b.d,
          d2: b.d2,
          above: [...new Set(b.boxes.filter((q) => q.kind === 'pts').map((q) => q.v0))],
          below: [...new Set(b.boxes.filter((q) => q.kind !== 'pts' && q.v0 > 0).map((q) => q.v0))],
        };
      },
      id,
    );
  await page.click('#ctrls [aria-label="Setback with points"] [data-v="ignore"]');
  await settle(page);
  const ig = await read();
  expect(ig.above).toEqual([ig.d]);
  await page.click('#ctrls [aria-label="Setback with points"] [data-v="single"]');
  await settle(page);
  const si = await read();
  expect(si.d).toBeGreaterThan(ig.d);
  expect(si.above).toEqual([si.d]);
  expect(si.below).toEqual([si.d]);
  await page.click('#ctrls [aria-label="Setback with points"] [data-v="layered"]');
  await settle(page);
  const la = await read();
  expect(la.d).toBe(ig.d);
  expect(la.below).toEqual([ig.d]);
  expect(la.above).toEqual([la.d2]);
  expect(la.d2).toBeGreaterThan(la.d);
  // Ring rules offers the same choice and starts from the board's
  await page.click('#ringBtn');
  await expect(page.locator('#rg-ptsSetback')).toHaveValue('layered');
  await page.selectOption('#rg-ptsSetback', 'single');
  await expect(page.locator('#rdOK')).toBeEnabled();
  await page.click('#rdOK');
  await settle(page);
  expect(await hub(page, () => __hub.S.ptsSetback)).toBe('single');
  // the inspected building shows its second step
  await page.click('[data-tab="massing"]').catch(() => {});
  await page.click('#ctrls [aria-label="Setback with points"] [data-v="layered"]');
  await settle(page);
  const p = await hub(
    page,
    (s) => {
      const b = __hub.B.find((b) => b.fk === s.fk && b.start === s.start);
      const w = b.wb.reduce((a, w) => (w[3] > a[3] ? w : a));
      return __hub.screen((w[0] + w[1]) / 2, w[3], (w[4] + w[5]) / 2);
    },
    id,
  );
  await page.mouse.click(p.x, p.y);
  await settle(page);
  await expect(page.locator('#labels .lbl', { hasText: 'points setback' })).toHaveCount(1);
  await expect(page.locator('#mbody')).toContainText('ft above the cap');
  await parkPointer(page);
  await settle(page);
  await expect(page).toHaveScreenshot('points-layered.png');
});

test('selected building panel: docked on the left, the title Building, a close button, no zoom button', async ({
  page,
}) => {
  await open(page);
  await tapRoof(page, 4, 4);
  await expect(page.locator('#mtitle')).toHaveText('Building');
  await expect(page.locator('#mzoom')).toHaveCount(0);
  // the rules stay in view on the right, so the card closes rather than going back to them
  await expect(page.locator('#rulesMod')).toBeVisible();
  await expect(page.locator('#mclose')).toHaveAttribute('aria-label', 'Close');
  const a = await page.locator('#mclose').boundingBox(),
    t = await page.locator('#mtitle').boundingBox(),
    m = await page.locator('#mini').boundingBox();
  expect(a.x).toBeGreaterThan(t.x);
  expect(m.x + m.width - (a.x + a.width)).toBeLessThan(16);
  // the zoom centers the building between the docked card and the right column
  const c = await hub(page, () => {
    const t = __hub.app.ctl.target;
    return __hub.screen(t.x, t.y, t.z);
  });
  expect(Math.abs(c.x - (m.x + m.width + 12 + (1440 - 384)) / 2)).toBeLessThan(1);
  await page.click('#mclose');
  await expect(page.locator('#mini')).toBeHidden();
  await expect(page.locator('#rulesMod')).toBeVisible();
  // rows and blocks are titled the same way
  await page.hover('[data-rt="inspect"]');
  await page.click('#scope [data-s="row"]');
  await parkPointer(page);
  await tapRoof(page, 4, 4);
  await expect(page.locator('#mtitle')).toHaveText('Row');
});

test('every commercial floor has a use picker per bay, shown on the board', async ({ page }) => {
  await open(page);
  // a Ring 1 mixed-use building: 3 commercial floors
  const id = await hub(page, () => {
    const b = __hub.B.find((b) => b.fk && b.zone === 'r1' && b.type === 'mixed' && b.nCom === 3 && b.bays === 3);
    return { fk: b.fk, start: b.start, i: b.i, k: b.k };
  });
  const p = await hub(
    page,
    (s) => {
      const b = __hub.B.find((b) => b.fk === s.fk && b.start === s.start);
      const w = b.wb.reduce((a, w) => (w[3] > a[3] ? w : a));
      return __hub.screen((w[0] + w[1]) / 2, w[3], (w[4] + w[5]) / 2);
    },
    id,
  );
  await page.mouse.click(p.x, p.y);
  await settle(page);
  // 3 floors by 3 bays: 9 pickers, top floor first
  await expect(page.locator('#mbody .sfgrid select')).toHaveCount(9);
  await expect(page.locator('#mbody .sffloor .sfl')).toHaveText(['Floor 3', 'Floor 2', 'Ground floor']);
  // each starts with a type, and neither upper commercial nor vacant is one
  const types = ['groc', 'food', 'shop', 'serv', 'health', 'care', 'civic'];
  for (const v of await page.locator('#mbody .sfgrid select').evaluateAll((es) => es.map((e) => e.value)))
    expect(types).toContain(v);
  expect(
    await page
      .locator('#mbody .sfgrid select')
      .first()
      .locator('option')
      .evaluateAll((es) => es.map((e) => e.value)),
  ).toEqual(types);
  const floor3 = () => hub(page, (s) => __hub.B.find((b) => b.fk === s.fk && b.start === s.start).sfUp[2], id),
    was = await floor3(),
    use = was[0] === 'health' ? 'care' : 'health';
  // pick a use for floor 3, bay 1: it is saved and drawn
  await page.selectOption('#mbody select[data-j="2"][data-q="0"]', use);
  await settle(page);
  expect(await hub(page, (s) => __hub.S.sf[`${s.fk}:${s.start}:2:0`], id)).toBe(use);
  // the other bays keep theirs
  expect(await floor3()).toEqual([use, ...was.slice(1)]);
  await expect(page.locator('#mbody select[data-j="2"][data-q="0"]')).toHaveValue(use);
});

test('storefront colors: a type on every commercial floor, no doors, and neighbors of one type joined', async ({
  page,
}) => {
  await open(page);
  // a save from when vacant was a type
  await hub(page, () => {
    const S = JSON.parse(localStorage.getItem('hub-massing-lab-v2')),
      b = __hub.B.find((b) => b.nCom === 3 && b.bays === 3);
    S.mix.vac = 1;
    S.sf = { [`${b.fk}:${b.start}:0`]: 'vac', [`${b.fk}:${b.start}:1:1`]: 'care' };
    S.sfo = true;
    localStorage.setItem('hub-massing-lab-v2', JSON.stringify(S));
  });
  await open(page, { keepStorage: true });
  expect(Object.values(await hub(page, () => __hub.S.sf))).toEqual(['care']);
  const board = await hub(page, () => ({
    colors: [...__hub.app.oaccs.keys()],
    types: [...new Set(__hub.B.flatMap((b) => [...(b.sfTypes || []), ...Object.values(b.sfUp || {}).flat()]))],
    floors: __hub.B.filter((b) => b.fl && b.storefronts).every(
      (b) => Object.keys(b.sfUp).length === b.nCom - 1 && Object.values(b.sfUp).every((f) => f.length === b.bays),
    ),
  }));
  expect(board.types.sort()).toEqual(['care', 'civic', 'food', 'groc', 'health', 'serv', 'shop']);
  expect(board.floors).toBe(true);
  for (const c of board.colors) expect(c).toMatch(/^(sf_(care|civic|food|groc|health|serv|shop)|fm)$/);
  const legend = page.locator('#legend');
  await expect(legend).toContainText('Grocery');
  await expect(legend).not.toContainText('Vacant');
  await expect(legend).not.toContainText('Upper commercial');

  // Every bay of one 3 floor, 3 bay building set by hand. The fronts drawn on it, by color.
  const fronts = async (rows) => {
    await hub(
      page,
      (rows) => {
        const b = __hub.B.find((b) => b.nCom === 3 && b.bays === 3 && b.np >= 3),
          S = __hub.S;
        S.sf = {};
        rows.forEach((row, j) =>
          row.forEach((t, q) => (S.sf[j ? `${b.fk}:${b.start}:${j}:${q}` : `${b.fk}:${b.start}:${q}`] = t)),
        );
        const c = document.getElementById('c-outlines');
        c.click();
        c.click();
      },
      rows,
    );
    await settle(page);
    return hub(page, () => {
      const b = __hub.B.find((b) => b.nCom === 3 && b.bays === 3 && b.np >= 3),
        w = b.wb.reduce((a, q) => q.map((v, i) => (i % 2 ? Math.max(v, a[i]) : Math.min(v, a[i])))),
        out = [];
      for (const [key, A] of __hub.app.oaccs)
        for (let q = 0; q < A.p.length; q += 60) {
          const at = (o) => Array.from({ length: 20 }, (_, j) => A.p[q + j * 3 + o]),
            [x, y, z] = [0, 1, 2].map((o) => [Math.min(...at(o)), Math.max(...at(o))]),
            mid = (v) => (v[0] + v[1]) / 2;
          if (mid(x) < w[0] - 2 || mid(x) > w[1] + 2 || mid(z) < w[4] - 2 || mid(z) > w[5] + 2) continue;
          out.push({ key, wide: Math.max(x[1] - x[0], z[1] - z[0]), tall: y[1] - y[0] });
        }
      return { out, bay: (b.u1 - b.u0) / 3, h: __hub.S.comH };
    });
  };
  // one type everywhere is one shop, 3 bays wide and 3 floors tall
  const one = await fronts([0, 1, 2].map(() => ['groc', 'groc', 'groc']));
  expect(one.out).toHaveLength(1);
  expect(one.out[0].wide).toBeCloseTo(3 * one.bay - 1.6, 1);
  expect(one.out[0].tall).toBeCloseTo(3 * one.h - 2.4, 1);
  // a shop 2 bays wide, one 2 floors tall, and the rest on their own
  const some = await fronts([
      ['groc', 'groc', 'food'],
      ['shop', 'care', 'food'],
      ['serv', 'civic', 'health'],
    ]),
    of = (t) => some.out.filter((q) => q.key === `sf_${t}`);
  expect(some.out).toHaveLength(7);
  expect(of('groc')[0].wide).toBeCloseTo(2 * some.bay - 1.6, 1);
  expect(of('food')[0].tall).toBeCloseTo(2 * some.h - 2.4, 1);
  // nine different neighbors stay nine fronts
  const none = await fronts([
    ['groc', 'food', 'groc'],
    ['food', 'groc', 'food'],
    ['groc', 'food', 'groc'],
  ]);
  expect(none.out).toHaveLength(9);
});

// extents of a ground layer, from the geometry the board was drawn with
const extent = (page, k) =>
  hub(
    page,
    (k) => {
      const A = __hub.app.gaccs.get(k);
      if (!A) return null;
      const r = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
      for (let i = 0; i < A.p.length; i += 3) {
        r[0] = Math.min(r[0], A.p[i]);
        r[1] = Math.max(r[1], A.p[i]);
        r[2] = Math.min(r[2], A.p[i + 1]);
        r[3] = Math.max(r[3], A.p[i + 1]);
        r[4] = Math.min(r[4], A.p[i + 2]);
        r[5] = Math.max(r[5], A.p[i + 2]);
      }
      return r.map(Math.round);
    },
    k,
  );

test('the board sits on a base, and water can be on any side', async ({ page }) => {
  await open(page);
  const side = (k) => page.locator(`#c-water${k}`);
  for (const [k, on] of [
    ['N', false],
    ['S', false],
    ['E', false],
    ['W', true],
  ])
    if (on) await expect(side(k)).toBeChecked();
    else await expect(side(k)).not.toBeChecked();
  const { W, Z } = await hub(page, () => ({ W: __hub.app.G.W, Z: __hub.app.G.Z }));
  const r = 520,
    R = Math.round;
  // the base runs under the land and the water, 1.5% of the board's longer side deep
  const base = await extent(page, 'base');
  expect(base[2]).toBe(-R(0.015 * Math.max(W, Z)));
  expect(await extent(page, 'water')).toEqual([R(-W / 2 - r), R(-W / 2), -14, -2, R(-Z / 2), R(Z / 2)]);
  // north and east too: water and base reach out on those sides, and the corner between them fills
  await side('N').check({ force: true });
  await side('E').check({ force: true });
  await settle(page);
  expect(await hub(page, () => [__hub.S.waterN, __hub.S.waterS, __hub.S.waterE, __hub.S.waterW])).toEqual([
    true,
    false,
    true,
    true,
  ]);
  expect(await extent(page, 'water')).toEqual([R(-W / 2 - r), R(W / 2 + r), -14, -2, R(-Z / 2 - r), R(Z / 2)]);
  const b2 = await extent(page, 'base');
  expect([b2[0], b2[1], b2[4], b2[5]]).toEqual([R(-W / 2 - r), R(W / 2 + r), R(-Z / 2 - r), R(Z / 2)]);
  await side('S').check({ force: true });
  await settle(page);
  await page.click('#fit');
  await parkPointer(page);
  await settle(page);
  await expect(page).toHaveScreenshot('water-all-sides.png');
  // no water at all
  for (const k of ['N', 'S', 'E', 'W']) await side(k).uncheck({ force: true });
  await settle(page);
  expect(await extent(page, 'water')).toBe(null);
  const b3 = await extent(page, 'base');
  expect([b3[0], b3[1], b3[4], b3[5]]).toEqual([R(-W / 2), R(W / 2), R(-Z / 2), R(Z / 2)]);
});

test('a ferry waits at the end of the last pier, and goes when the west side has no water', async ({ page }) => {
  await open(page);
  const q = await hub(page, () => {
    const { ferry, G } = __hub.app,
      at = (k) => ferry.flatMap((s) => s.c.map((p) => p[k]));
    return {
      pier: -G.W / 2 - 300,
      edge: -G.W / 2 - 520,
      mid: -G.Z / 2 + (5 * G.Z) / 6,
      x: [Math.min(...at(0)), Math.max(...at(0))],
      z: [Math.min(...at(2)), Math.max(...at(2))],
    };
  });
  expect(q.x[1]).toBeCloseTo(q.pier, 3);
  expect(q.x[0]).toBeGreaterThan(q.edge);
  expect((q.z[0] + q.z[1]) / 2).toBeCloseTo(q.mid, 3);
  await page.locator('#c-waterW').uncheck({ force: true });
  await settle(page);
  expect(await hub(page, () => __hub.app.ferry.length)).toBe(0);
});

test('older saves keep their water: the west switch off, or None, West side or All sides', async ({ page }) => {
  await open(page);
  const load = async (patch) => {
    await page.evaluate((patch) => {
      const s = JSON.parse(localStorage.getItem('hub-massing-lab-v2'));
      for (const k of ['waterN', 'waterS', 'waterE', 'waterW', 'waterSides']) delete s[k];
      Object.assign(s, patch);
      localStorage.setItem('hub-massing-lab-v2', JSON.stringify(s));
    }, patch);
    await page.reload();
    await open(page, { keepStorage: true });
    return hub(page, () => [__hub.S.waterN, __hub.S.waterS, __hub.S.waterE, __hub.S.waterW]);
  };
  expect(await load({ water: false })).toEqual([false, false, false, false]);
  expect(await load({ water: true, waterSides: 'all' })).toEqual([true, true, true, true]);
  expect(await load({ water: true, waterSides: 'none' })).toEqual([false, false, false, false]);
  expect(await load({ water: true })).toEqual([false, false, false, true]);
  // once converted, a side turned on stays on after a reload
  await page.locator('#c-waterN').check({ force: true });
  await settle(page);
  await page.reload();
  await open(page, { keepStorage: true });
  expect(await hub(page, () => __hub.S.waterN)).toBe(true);
});

test('no placeholder tags or wording anywhere', async ({ page }) => {
  await open(page);
  for (const tab of ['board', 'streets', 'massing', 'uses']) {
    await page.click(`[data-tab="${tab}"]`);
    await expect(page.locator('#pscroll')).not.toContainText(/placeholder|test value|not data/i);
  }
  await expect(page.locator('.t-ph')).toHaveCount(0);
  await page.click('#ringBtn');
  await expect(page.locator('#ringDlg')).not.toContainText(/placeholder/i);
});

test('walking speed is fixed at 3 mph, with no slider, also for older saves', async ({ page }) => {
  await open(page);
  await expect(page.locator('#n-walk')).toHaveCount(0);
  await expect(page.locator('#pane-board')).not.toContainText(/Walksheds|Walking speed/);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('hub-massing-lab-v2'));
    s.walk = 3.6;
    localStorage.setItem('hub-massing-lab-v2', JSON.stringify(s));
  });
  await page.reload();
  await open(page, { keepStorage: true });
  expect(await hub(page, () => __hub.S.walk)).toBe(3);
});

test('Inspect zooms to the building in the perspective view too', async ({ page }) => {
  await open(page);
  await page.click('#camTog');
  await settle(page);
  expect(await hub(page, () => __hub.cam().ortho)).toBe(false);
  const dist = () =>
    hub(page, () => {
      const c = __hub.cam();
      return Math.hypot(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]);
    });
  const before = await dist();
  await tapRoof(page, 4, 4);
  expect(await hub(page, () => __hub.sel && __hub.sel.kind)).toBe('b');
  const after = await dist();
  expect(after).toBeLessThan(before / 3);
  // the view centres on the building
  const { c, wb } = await hub(page, () => {
    const b = __hub.B.find((x) => x.fk === __hub.sel.fk && x.start === __hub.sel.start);
    return { c: __hub.cam().target, wb: b.wb };
  });
  const cx = (Math.min(...wb.map((w) => w[0])) + Math.max(...wb.map((w) => w[1]))) / 2;
  expect(Math.abs(c[0] - cx)).toBeLessThan(1);
});

test('saves from before points went straight up move to Ignore once, later picks stay', async ({ page }) => {
  await open(page);
  expect(await hub(page, () => __hub.S.ptsSetback)).toBe('ignore');
  const pressed = (v) => page.locator(`#ctrls [aria-label="Setback with points"] [data-v="${v}"]`);
  // older saves on Layered: one from when it was the default, one from before the marker
  for (const marker of [1, null]) {
    await page.evaluate((m) => {
      const s = JSON.parse(localStorage.getItem('hub-massing-lab-v2'));
      s.ptsSetback = 'layered';
      if (m) s.ptsSetbackV = m;
      else delete s.ptsSetbackV;
      localStorage.setItem('hub-massing-lab-v2', JSON.stringify(s));
    }, marker);
    await page.reload();
    await open(page, { keepStorage: true });
    expect(await hub(page, () => __hub.S.ptsSetback)).toBe('ignore');
    // Layered picked now stays Layered after a reload
    await page.click('[data-tab="massing"]');
    await pressed('layered').click();
    await settle(page);
    await page.reload();
    await open(page, { keepStorage: true });
    expect(await hub(page, () => __hub.S.ptsSetback)).toBe('layered');
  }
});

test('the ring defaults are the table of 2026-12-13, older saves on the old defaults move to it', async ({ page }) => {
  await open(page);
  const rules = () =>
    hub(page, () => {
      const S = __hub.S;
      return [S.minLotSF, S.lotsMax, S.mN, S.mW, S.minWallR, S.capN, S.capW, S.stepMinR, S.rearR, S.rearFromR, S.comFl];
    });
  const table = [
    [6000, 4000, 2000],
    [6, 4, 3],
    [1.5, 1.25, 1],
    [1.5, 1.25, 1],
    [60, 45, 30],
    [200, 150, 100],
    [250, 200, 125],
    [10, 10, 10],
    [30, 30, 30],
    [1, 1, 1],
    [3, 2, 0],
  ];
  expect(await rules()).toEqual(table);
  // the slopes follow the multiples, twice each
  expect(await hub(page, () => __hub.B.filter((b) => b.swA).every((b) => b.slope === 2 * b.m))).toBe(true);
  // an older save: the old defaults, one value typed by hand, and no marker
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('hub-massing-lab-v2'));
    Object.assign(s, { mN: [2, 1.5, 1.1], mW: [2.5, 2, 1.25], minWallR: [45, 45, 45], comFl: [3, 1, 0] });
    delete s.rulesV;
    localStorage.setItem('hub-massing-lab-v2', JSON.stringify(s));
  });
  await page.reload();
  await open(page, { keepStorage: true });
  const r = await rules();
  expect(r[2]).toEqual([1.5, 1.25, 1.1]); // the typed value stays
  expect([r[3], r[4], r[10]]).toEqual([table[3], table[4], table[10]]);
  // a save from the table of 2026-12-13: Ring 1's wide multiple was 1.75. Typed values stay.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('hub-massing-lab-v2'));
    Object.assign(s, { mW: [1.75, 1.3, 1], rulesV: 1 });
    localStorage.setItem('hub-massing-lab-v2', JSON.stringify(s));
  });
  await page.reload();
  await open(page, { keepStorage: true });
  expect((await rules())[3]).toEqual([1.5, 1.3, 1]);
});

test('points are the only way above the cap: translucent floors as wide as the building, no towers', async ({
  page,
}) => {
  await open(page);
  // a building that uses points fills its height: mid-block that is the cap, then six floors straight up
  const mid = await hub(page, () =>
    __hub.B.filter((b) => b.boxes && b.ptsUsed && !b.endA && !b.endB && !b.cut).map((b) => [
      b.frac,
      b.nPts,
      b.d2 - b.d,
    ]),
  );
  expect(mid.length).toBeGreaterThan(0);
  for (const m of mid) expect(m).toEqual([1, 6, 0]);
  const out = await hub(page, () => {
    const B = __hub.B.filter((b) => b.boxes),
      P = B.filter((b) => b.boxes.some((q) => q.kind === 'pts')),
      wide = (b) => {
        // each points floor against the floor under it
        const i = b.boxes.findIndex((q) => q.kind === 'pts'),
          u = b.boxes[i - 1];
        return b.boxes.slice(i).every((q) => q.a0 === u.a0 && q.a1 === u.a1);
      };
    const m = __hub.app.world.children.filter((o) => o.material && o.material.transparent && o.material.map);
    return {
      n: P.length,
      corners: P.filter((b) => b.endA || b.endB).length,
      allWide: P.every(wide),
      tower: B.some((b) => b.boxes.some((q) => q.kind === 'tower')),
      overCap: B.filter((b) => !b.endA && !b.endB && !b.ptsUsed && b.H > b.cap + 0.01).length,
      most: Math.max(...P.map((b) => b.nPts)),
      glass: m.map((o) => o.material.opacity),
    };
  });
  expect(out.n).toBeGreaterThan(0);
  expect(out.corners).toBeGreaterThan(0);
  expect(out.allWide).toBe(true);
  expect(out.tower).toBe(false);
  // no building without points rises above the cap, except the corner height
  expect(out.overCap).toBe(0);
  // at most 6 floors of points, plus 2 floors of corner height
  expect(out.most).toBeLessThanOrEqual(8);
  expect(out.glass).toEqual([0.55]);
  // the settings and the building panel no longer offer towers
  expect(await page.locator('#c-tower, #c-towerPct, #c-towerArea, #c-towerShare, #c-towerFl').count()).toBe(0);
});

test('points are picked for each building, one floor at a time', async ({ page }) => {
  await open(page);
  // a mid-block building in Ring 2 that uses no points, under its cap
  const id = await hub(page, () => {
      const b = __hub.B.find(
        (b) => b.zone === 'r2' && b.fk && b.np && !b.pts && !b.endA && !b.endB && b.H < b.cap - 25,
      );
      return { fk: b.fk, start: b.start };
    }),
    read = () =>
      hub(
        page,
        (s) => {
          const b = __hub.B.find((b) => b.fk === s.fk && b.start === s.start),
            { H, cap, lim, ptsN, nPts, frac } = b;
          return { H, cap, lim, ptsN, nPts, frac, saved: (__hub.S.bo[`${s.fk}:${s.start}`] || {}).pts };
        },
        id,
      ),
    others = () =>
      hub(
        page,
        (s) =>
          JSON.stringify(__hub.B.filter((b) => b.fk !== s.fk || b.start !== s.start).map((b) => [b.id, b.H, b.gfa])),
        id,
      ),
    was = await read(),
    rest = await others(),
    text = page.locator('#ptn');
  await hub(
    page,
    (s) => {
      const b = __hub.B.find((b) => b.fk === s.fk && b.start === s.start);
      __hub.app.sel = { kind: 'b', i: b.i, k: b.k, fk: b.fk, start: b.start, lot: null };
      const c = document.getElementById('c-outlines');
      c.click();
      c.click();
    },
    id,
  );
  await settle(page);
  await expect(text).toHaveText('0 of 6, +0 ft');
  await expect(page.locator('#ptm')).toBeDisabled();

  // the first point takes it up to the cap and one floor over, and each one after adds a floor
  let last = null;
  for (let n = 1; n <= 6; n++) {
    await page.click('#ptp');
    await settle(page);
    await expect(text).toHaveText(`${n} of 6, +${n * 10} ft`);
    const b = await read();
    expect([b.ptsN, b.nPts, b.saved, b.lim]).toEqual([n, n, n, b.cap + n * 10]);
    if (last) expect(b.H).toBe(last.H + 10);
    last = b;
  }
  await expect(page.locator('#ptp')).toBeDisabled();
  await expect(page.locator('#mbody dl').last()).toContainText('ft with 6 points');
  // down again: 0 points stands at the cap, with no floor over it
  for (let n = 5; n >= 0; n--) {
    await page.click('#ptm');
    await settle(page);
  }
  const none = await read();
  expect([none.ptsN, none.nPts, none.saved, none.frac]).toEqual([0, 0, 0, 1]);
  expect(none.H).toBe(last.H - 60);
  // no other building moved
  expect(await others()).toBe(rest);

  // it is saved, and stays inside what the board has
  await page.click('#ptp');
  await page.click('#ptp');
  await page.click('#ptp');
  await settle(page);
  await open(page, { keepStorage: true });
  expect((await read()).ptsN).toBe(3);
  await page.click('#ringBtn');
  await page.fill('#rglob [data-d="pts"]', '2');
  await page.click('#rdOK');
  await settle(page);
  expect((await read()).ptsN).toBe(2);
  await page.click('#ringBtn');
  await page.fill('#rglob [data-d="pts"]', '6');
  await page.click('#rdOK');
  await settle(page);
  expect((await read()).ptsN).toBe(3);

  // a height set by hand can stop it short, and the panel says so
  await hub(
    page,
    (s) => {
      const b = __hub.B.find((b) => b.fk === s.fk && b.start === s.start);
      __hub.app.sel = { kind: 'b', i: b.i, k: b.k, fk: b.fk, start: b.start, lot: null };
      const c = document.getElementById('c-outlines');
      c.click();
      c.click();
    },
    id,
  );
  await settle(page);
  await page.fill('#ohn', '50');
  await page.press('#ohn', 'Enter');
  await settle(page);
  await expect(page.locator('#mbody')).toContainText(/The height set below stops it at \d+ ft\./);
  // Back to the ring rules undoes all of it
  await page.click('#oreset');
  await settle(page);
  expect(await read()).toEqual(was);
});

test('points picked as on or off in an older save still mean all or none', async ({ page }) => {
  await open(page);
  const ids = await hub(page, () => {
    const M = __hub.B.filter((b) => b.zone === 'r2' && b.fk && b.np && !b.endA && !b.endB && !b.cut),
      key = (b) => `${b.fk}:${b.start}`,
      on = key(M.find((b) => !b.pts)),
      off = key(M.find((b) => b.pts)),
      S = JSON.parse(localStorage.getItem('hub-massing-lab-v2'));
    S.bo = { [on]: { pts: true }, [off]: { pts: false } };
    localStorage.setItem('hub-massing-lab-v2', JSON.stringify(S));
    return [on, off];
  });
  await open(page, { keepStorage: true });
  expect(await hub(page, (ids) => ids.map((id) => __hub.B.find((b) => `${b.fk}:${b.start}` === id).ptsN), ids)).toEqual(
    [6, 0],
  );
});

test('Ring rules side view: the same building across the street, the setback line a V from its centerline', async ({
  page,
}) => {
  await open(page);
  await page.click('#ringBtn');
  await page.click('#rview [data-rv="side"]');
  const read = () =>
    page.locator('#ringSvg svg').evaluateAll((ss) =>
      ss.map((s) => {
        const t = [...s.querySelectorAll('text')].map((x) => x.textContent.replace(/\s+/g, ' '));
        return [/street$/, /^wall /, /×|fixed/, /ft back$/, /^slope /].map((re) => t.find((x) => re.test(x)));
      }),
    );
  // narrow streets are the narrow width, 60 ft. Sunset Park's wide streets are 80 ft.
  expect(await read()).toEqual([
    ['60 ft street', 'wall 90', '1.5 × 60 ft', '36.7 ft back', 'slope 3:1'],
    ['80 ft street', 'wall 120', '1.5 × 80 ft', '43.3 ft back', 'slope 3:1'],
    ['60 ft street', 'wall 75', '1.25 × 60 ft', '30 ft back', 'slope 2.5:1'],
    ['80 ft street', 'wall 100', '1.25 × 80 ft', '40 ft back', 'slope 2.5:1'],
    ['60 ft street', 'wall 60', '1 × 60 ft', '20 ft back', 'slope 2:1'],
    ['80 ft street', 'wall 80', '1 × 80 ft', '22.5 ft back', 'slope 2:1'],
  ]);
  // one scale: every panel is the same width
  const vb = await page.locator('#ringSvg svg').evaluateAll((ss) => ss.map((s) => s.viewBox.baseVal.width));
  expect(new Set(vb).size).toBe(1);
  // the setback lines start at the street's centerline at the ground, and the 6 ft person stands on the sidewalk
  const v = await page
    .locator('#ringSvg svg')
    .first()
    .evaluate((s) => {
      const red = [...s.querySelectorAll('line.vl')].map((l) => [+l.getAttribute('x1'), +l.getAttribute('y1')]);
      return { starts: red, person: !!s.querySelector('title') && s.querySelector('title').textContent };
    });
  expect(v.starts).toHaveLength(2);
  expect(v.starts[0]).toEqual(v.starts[1]);
  expect(v.person).toBe('A 6 ft person');
  // with 100 ft wide streets, as in St. George, the wide panels match the brief's numbers
  await page.click('#ringX');
  await page.click('[data-tab="streets"]');
  await page.locator('#n-avenue').fill('100');
  await page.locator('#n-avenue').dispatchEvent('change');
  await settle(page);
  await page.click('#ringBtn');
  expect((await read()).filter((_, j) => j % 2).map((q) => q.slice(0, 2).concat(q[3]))).toEqual([
    ['100 ft street', 'wall 150', '33.3 ft back'],
    ['100 ft street', 'wall 125', '30 ft back'],
    ['100 ft street', 'wall 100', '12.5 ft back'],
  ]);
});

test('every row builds one street wall, or each building its own with the switch', async ({ page }) => {
  await open(page);
  expect(await hub(page, () => __hub.S.swAlign)).toBe('row');
  const walls = () =>
    hub(page, () => {
      const rows = {};
      for (const b of __hub.B) if (b.fk && b.swBuilt != null) (rows[b.fk] = rows[b.fk] || []).push(b);
      const out = { rows: 0, shared: 0, same: 0, mixedStack: 0, spread: 0, over: 0 };
      for (const bs of Object.values(rows)) {
        if (bs.length < 2) continue;
        out.rows++;
        const sw = bs.map((b) => b.swBuilt),
          d = Math.max(...sw) - Math.min(...sw);
        if (bs.every((b) => b.swRow != null)) out.shared++;
        if (d < 0.01) out.same++;
        else if (new Set(bs.map((b) => b.type + b.r)).size > 1) out.mixedStack++;
        out.spread = Math.max(out.spread, d);
        out.over += bs.filter((b) => b.swRow != null && b.swBuilt > b.swRow + 0.01).length;
      }
      return out;
    });
  const on = await walls();
  expect(on.rows).toBeGreaterThan(50);
  expect(on.shared).toBe(on.rows);
  expect(on.over).toBe(0);
  // a row only differs where its floors differ, and then by less than one floor
  expect(on.same + on.mixedStack).toBe(on.rows);
  expect(on.spread).toBeLessThan(15);
  // the building panel: the street wall slider moves the whole row
  await tapRoof(page, 4, 4);
  await expect(page.locator('label[for="ow"]')).toHaveText('Row street wall');
  await page.locator('#own').fill('100');
  await page.locator('#own').dispatchEvent('change');
  await settle(page);
  const row = await hub(page, () => {
    const fk = __hub.sel.fk;
    return __hub.B.filter((b) => b.fk === fk && b.swRow != null).map((b) => b.swFrac);
  });
  expect(row.length).toBeGreaterThan(1);
  expect(new Set(row)).toEqual(new Set([1]));
  // Each building: no shared wall, and rows differ again
  await page.click('#mclose');
  await page.click('[data-tab="massing"]');
  await page.click('#ctrls [aria-label="Street wall height"] [data-v="building"]');
  await settle(page);
  const off = await walls();
  expect(off.shared).toBe(0);
  expect(off.same).toBeLessThan(on.same);
});
