import { TARGET, test, expect, open, settle, fingerprint } from './fixtures.js';

// The right column and toolbar from docs/ux-discovery/2026-12-12-right-column-layout.md.
// The original prototype has the old layout, so these run only against the build.
test.skip(TARGET === 'original', 'new layout only');

const hub = (page, fn, arg) => page.evaluate(fn, arg);
const parkPointer = (page) => page.mouse.move(1250, 790);

test('header, tabs and Display are fixed, only the settings scroll', async ({ page }) => {
  await open(page);
  await expect(page.locator('#rulesMod .phead')).toBeVisible();
  await expect(page.locator('#ringBtn')).toHaveClass(/primary/);
  await expect(page.locator('#statsAcc')).toHaveCount(0);
  await page.click('#ptabs [data-tab="massing"]');
  const box = await page.evaluate(() => {
    const r = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
    const ps = document.getElementById('pscroll'),
      dm = document.getElementById('dispMod');
    return {
      head: r('rulesMod').top,
      disp: r('dispMod'),
      mods: r('mods'),
      scrolls: ps.scrollHeight > ps.clientHeight,
      dispScrolls: dm.scrollHeight > dm.clientHeight,
      modsScrolls: document.getElementById('mods').scrollHeight > document.getElementById('mods').clientHeight,
    };
  });
  expect(box.scrolls).toBe(true);
  expect(box.dispScrolls).toBe(false);
  expect(box.modsScrolls).toBe(false);
  expect(Math.abs(box.disp.bottom - box.mods.bottom)).toBeLessThan(1);
  // scrolling the settings leaves the header and Display where they are
  const before = await page.locator('#dispMod').boundingBox();
  await page.locator('#pscroll').evaluate((e) => (e.scrollTop = 400));
  expect(await page.locator('#dispMod').boundingBox()).toEqual(before);
  await expect(page.locator('#rulesMod .phead')).toBeInViewport();
});

test('tabs show one group at a time and are remembered', async ({ page }) => {
  await open(page);
  const visible = () => page.locator('#ctrls .tabpane:not([hidden])').getAttribute('data-tab');
  expect(await visible()).toBe('board');
  for (const t of ['streets', 'massing', 'uses', 'board', 'massing']) {
    await page.click(`#ptabs [data-tab="${t}"]`);
    expect(await visible()).toBe(t);
    await expect(page.locator(`#ptabs [data-tab="${t}"]`)).toHaveAttribute('aria-selected', 'true');
  }
  await page.reload();
  await open(page, { keepStorage: true });
  expect(await visible()).toBe('massing');
});

test('Display has the display switches only, titles only', async ({ page }) => {
  await open(page);
  const d = page.locator('#dispMod');
  await expect(d.locator('label')).toHaveText([
    'Zone volumes and use colors',
    'Storefront colors',
    'Zone outlines on the ground',
    'Street and block dimensions',
  ]);
  await expect(d.locator('.tag, #scope, #iso, #meas')).toHaveCount(0);
  await d.locator('label', { hasText: 'Zone outlines on the ground' }).click();
  expect(await hub(page, () => __hub.S.outlines)).toBe(false);
});

test('no all-caps text anywhere', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  const caps = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((e) => getComputedStyle(e).textTransform === 'uppercase')
      .map((e) => e.id || e.className),
  );
  expect(caps).toEqual([]);
});

test('Storefront types shows in Uses only with Storefront colors on', async ({ page }) => {
  await open(page);
  await page.click('#ptabs [data-tab="uses"]');
  const sec = page.locator('[data-sec="Storefront types"]');
  await expect(sec).toBeHidden();
  await page.locator('#dispMod label', { hasText: 'Storefront colors' }).click();
  await settle(page);
  await expect(sec).toBeVisible();
  await expect(sec.locator('#mixb tr td:first-child')).toHaveText([
    'Grocery',
    'Restaurant or café',
    'Shop',
    'Services',
    'Health',
    'Childcare',
    'Community',
  ]);
});

test('toolbar: Reset asks first, Cancel keeps the board, Reset restores defaults', async ({ page }) => {
  await open(page);
  await page.click('#shuffleBtn');
  await settle(page);
  expect(await hub(page, () => __hub.S.seed)).toBe(2);
  await page.click('#ptabs [data-tab="uses"]');
  const shuffled = await fingerprint(page);
  await page.click('#resetBtn');
  await expect(page.locator('#resetPop')).toBeVisible();
  await parkPointer(page);
  await expect(page).toHaveScreenshot('reset-confirm.png');
  await page.click('#resetPop [data-reset="cancel"]');
  await expect(page.locator('#resetPop')).toBeHidden();
  expect(await fingerprint(page)).toBe(shuffled);
  await page.click('#resetBtn');
  await page.keyboard.press('Escape');
  await expect(page.locator('#resetPop')).toBeHidden();
  await page.click('#resetBtn');
  await page.click('#resetPop [data-reset="all"]');
  await settle(page);
  expect(await hub(page, () => [__hub.S.seed, __hub.S.ptab])).toEqual([1, 'board']);
  expect(await fingerprint(page)).not.toBe(shuffled);
});

for (const tab of ['board', 'streets', 'massing', 'uses']) {
  test(`tab screenshot: ${tab}`, async ({ page }) => {
    await open(page);
    await page.click(`#ptabs [data-tab="${tab}"]`);
    await parkPointer(page);
    await settle(page);
    await expect(page.locator('#mods')).toHaveScreenshot(`tab-${tab}.png`);
  });
}

// Places a building with the Building tool on block 4, 4. It stays selected.
async function placeBuilding(page) {
  await page.click('[data-rt="one"]');
  await settle(page);
  const b = await hub(page, () => ({ bx: __hub.G.bx[4], bz: __hub.G.bz[4], D: __hub.G.D, Ld: __hub.S.lotD }));
  const p = await hub(page, ([x, z]) => __hub.screen(x, 1, z), [b.bx + b.Ld / 2, b.bz + b.D / 4]);
  await page.mouse.click(p.x, p.y);
  await settle(page);
  return b;
}

// Inspects the tallest building on block 4, 4, which zooms to it.
async function inspectBuilding(page) {
  const p = await hub(page, () => {
    let best = null;
    for (const b of __hub.B)
      if (b.i === 4 && b.k === 4 && b.fk) for (const w of b.wb || []) if (!best || w[3] > best[3]) best = w;
    return __hub.screen((best[0] + best[1]) / 2, best[3], (best[4] + best[5]) / 2);
  });
  await page.mouse.click(p.x, p.y);
  await settle(page);
  await expect(page.locator('#mini')).toBeVisible();
}

test('Inspect on a desktop: the card docks left by the rail, settings and Display stay right', async ({ page }) => {
  await open(page);
  await inspectBuilding(page);
  await expect(page.locator('#rulesMod')).toBeVisible();
  const rail = await page.locator('.rail').boundingBox(),
    mini = await page.locator('#mini').boundingBox(),
    disp = await page.locator('#dispMod').boundingBox(),
    mods = await page.locator('#mods').boundingBox();
  expect(Math.abs(mini.x - (rail.x + rail.width + 12))).toBeLessThan(1);
  expect(Math.abs(mini.y - rail.y)).toBeLessThan(1);
  expect(mini.width).toBe(360);
  expect(mini.y + mini.height).toBeLessThanOrEqual(rail.y + rail.height + 0.5);
  expect(Math.abs(disp.y + disp.height - (mods.y + mods.height))).toBeLessThan(1);
  // every dimension label clears the card and the right column
  const lab = await page.evaluate(() =>
    [...document.querySelectorAll('#labels .lbl')]
      .filter((e) => !e.hidden && e.offsetWidth)
      .map((e) => e.getBoundingClientRect())
      .map((r) => [r.left, r.right]),
  );
  expect(lab.length).toBeGreaterThan(3);
  for (const [l, r] of lab) {
    expect(l).toBeGreaterThan(mini.x + mini.width);
    expect(r).toBeLessThan(mods.x);
  }
  await parkPointer(page);
  await settle(page);
  await expect(page).toHaveScreenshot('building-docked.png');
  // closing the card leaves the board where it is on screen
  const at = () => hub(page, () => __hub.screen(__hub.G.bx[4], 0, __hub.G.bz[4]));
  const p0 = await at();
  await page.click('#mclose');
  await settle(page);
  await expect(page.locator('#mini')).toBeHidden();
  const p1 = await at();
  expect(Math.hypot(p1.x - p0.x, p1.y - p0.y)).toBeLessThan(0.5);
});

test("Building tool: the card takes the settings' place, Display stays at the bottom", async ({ page }) => {
  await open(page);
  await placeBuilding(page);
  await expect(page.locator('#mini')).toBeVisible();
  await expect(page.locator('#rulesMod')).toBeHidden();
  await expect(page.locator('body')).not.toHaveClass(/docked/);
  const disp = await page.locator('#dispMod').boundingBox();
  const mods = await page.locator('#mods').boundingBox();
  expect(Math.abs(disp.y + disp.height - (mods.y + mods.height))).toBeLessThan(1);
  await parkPointer(page);
  await settle(page);
  await expect(page.locator('#mods')).toHaveScreenshot('building-card.png');
});

for (const [name, opts] of [
  ['an iPad', { viewport: { width: 1366, height: 1024 }, hasTouch: true }],
  ['a desktop window under 1360 px', { viewport: { width: 1280, height: 800 } }],
])
  test.describe(name, () => {
    test.use(opts);
    test(`Inspect on ${name}: the card takes the settings' place in the right column`, async ({ page }) => {
      await open(page);
      await inspectBuilding(page);
      await expect(page.locator('#rulesMod')).toBeHidden();
      await expect(page.locator('body')).not.toHaveClass(/docked/);
      await expect(page.locator('#mclose')).toHaveAttribute('aria-label', 'Back to rules');
      const mini = await page.locator('#mini').boundingBox(),
        disp = await page.locator('#dispMod').boundingBox(),
        mods = await page.locator('#mods').boundingBox();
      expect(Math.abs(mini.x - mods.x)).toBeLessThan(1);
      expect(Math.abs(disp.y + disp.height - (mods.y + mods.height))).toBeLessThan(1);
    });
  });
