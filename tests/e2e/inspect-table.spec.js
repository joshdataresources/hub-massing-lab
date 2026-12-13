import { TARGET, test, expect, open, settle } from './fixtures.js';

// Inspect tool, the ring-zone table on the map, and the six-column Ring rules. Build only.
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

test('Inspect is the first tool, its menu starts folded and opens from the button', async ({ page }) => {
  await open(page);
  await expect(page.locator('.rail .ri').first()).toHaveAttribute('data-rt', 'inspect');
  await expect(page.locator('[data-rt="inspect"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#addPop')).toBeHidden();
  await page.click('[data-rt="inspect"]');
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
  await page.click('[data-rt="inspect"]'); // opens the Inspect menu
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
  expect(await hub(page, () => [__hub.S.isolate, __hub.S.measure, __hub.S.rearFromR])).toEqual([true, true, [1, 1, 1]]);
});

test('the Table button docks the ring-zone table on the map, rows highlight zones', async ({ page }) => {
  await open(page);
  await expect(page.locator('#attrDock')).toBeHidden();
  await page.click('#tableBtn');
  await expect(page.locator('#attrDock')).toBeVisible();
  await expect(page.locator('#tableBtn')).toHaveAttribute('aria-pressed', 'true');
  const rows = page.locator('#attrBody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).locator('td').nth(0)).toHaveText('Ring 1');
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
  await expect(rows.nth(1).locator('td').nth(7)).toHaveText('150 / 180');
  await rows.nth(2).click();
  await parkPointer(page);
  await settle(page);
  await expect(page).toHaveScreenshot('attribute-table.png');
  await page.click('#attrX');
  await expect(page.locator('#attrDock')).toBeHidden();
  expect(await hub(page, () => __hub.app.attrZone)).toBe(null);
});

test('Ring rules has narrow and wide columns for each ring', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  const row = (l) => page.locator('#rtb2 tr', { has: page.locator('td', { hasText: l }) }).first();
  await expect(page.locator('#ringDlg thead tr.nw th')).toHaveText([
    'Narrow',
    'Wide',
    'Narrow',
    'Wide',
    'Narrow',
    'Wide',
  ]);
  for (const l of ['Street wall multiple', 'Cap, ft', 'Slope, ft up per ft back'])
    await expect(row(l).locator('input')).toHaveCount(6);
  for (const l of [
    'Minimum street wall, ft',
    'Smallest setback, ft',
    'Floors that fill the whole lot',
    'Commercial floors',
  ])
    await expect(row(l).locator('input')).toHaveCount(3);
  // narrow, wide order per ring
  const caps = await row('Cap, ft')
    .locator('input')
    .evaluateAll((es) => es.map((e) => e.dataset.d + e.dataset.r));
  expect(caps).toEqual(['capN0', 'capW0', 'capN1', 'capW1', 'capN2', 'capW2']);
  // floors that fill the whole lot: whole floors from 1 to the ring's commercial floors
  const full = page.locator('#rtb2 [data-d="rearFromR"][data-r="0"]');
  await expect(full).toHaveAttribute('min', '1');
  await expect(full).toHaveAttribute('max', '3');
  await full.fill('2');
  expect(await hub(page, () => __hub.app.D.rearFromR[0])).toBe(2);
  await full.fill('7');
  expect(await hub(page, () => __hub.app.D.rearFromR[0])).toBe(3);
  await expect(page.locator('#rattr tr').first().locator('td').nth(9)).toHaveText('Floors 1 to 3');
  // filling more floors to the back of the lot adds floor area in Ring 1
  const gfa = () => hub(page, () => __hub.B.filter((b) => b.zone === 'r1').reduce((a, b) => a + (b.gfa || 0), 0));
  const before = await gfa();
  await page.click('#rdOK');
  await settle(page);
  expect(await hub(page, () => __hub.S.rearFromR)).toEqual([3, 1, 1]);
  expect(await gfa()).toBeGreaterThan(before);
  await page.click('#ringBtn');
  await parkPointer(page);
  await expect(page).toHaveScreenshot('ring-rules-columns.png');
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

test('Ring rules inputs are right-justified, one-per-ring values sit under Wide', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  const right = (sel) => page.locator(sel).evaluate((e) => Math.round(e.getBoundingClientRect().right));
  for (const r of [0, 1, 2]) {
    const wide = await right(`#rtb2 [data-d="capW"][data-r="${r}"]`);
    for (const k of ['minWallR', 'stepMinR', 'rearR', 'rearFromR', 'comFl', 'minLotSF', 'lotsMax'])
      expect(Math.abs((await right(`#rtb2 [data-d="${k}"][data-r="${r}"]`)) - wide)).toBeLessThanOrEqual(1);
  }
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
  // block 4,4 is Ring 1 with buildings, so the app asks first
  await tapRoof(page, 4, 4);
  await expect(page.locator('#ringWarn')).toBeVisible();
  await expect(page.locator('#wConv')).toHaveText('Rebuild the block as Existing');
  await page.click('#wConv');
  await settle(page);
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
