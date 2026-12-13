import { TARGET, test, expect, open, settle, tapWorld, screen, fingerprint } from './fixtures.js';

const hub = (page, fn, arg) => page.evaluate(fn, arg);
// Moves the pointer onto the side panel so no hover outline or chip is drawn on the board.
const parkPointer = (page) => page.mouse.move(1250, 620);

// Block 4,4 is Ring 1 on the default board, 4,1 is Ring 2, 3,0 is Ring 2.
const B44 = (page) =>
  hub(page, () => ({ bx: __hub.G.bx[4], bz: __hub.G.bz[4], L: __hub.G.L, D: __hub.G.D, Ld: __hub.S.lotD }));

async function placeBuilding(page) {
  await page.click('[data-rt="one"]');
  await settle(page);
  const b = await B44(page);
  await tapWorld(page, b.bx + b.Ld / 2, b.bz + b.D / 4);
  const sel = await hub(page, () => __hub.sel);
  expect(sel).toMatchObject({ kind: 'b', fk: '4,4,0', i: 4, k: 4 });
  return sel;
}

test('load and fit the board', async ({ page }) => {
  await open(page);
  expect(await page.locator('#load').isHidden()).toBe(true);
  expect(await hub(page, () => __hub.B.length)).toBeGreaterThan(1000);
  await page.click('#fit');
  await settle(page);
  await parkPointer(page);
  await settle(page);
  expect(await hub(page, () => __hub.cam())).toMatchObject({ target: [0, 40, 0], zoom: 1, ortho: true });
  if (TARGET === 'dist') await expect(page).toHaveScreenshot('load-fit.png');
});

test('place a building with the Building tool', async ({ page }) => {
  await open(page);
  const sel = await placeBuilding(page);
  const b = await hub(page, (s) => __hub.B.find((b) => b.fk === s.fk && b.start === s.start), sel);
  expect(b.type).toBe('mixed');
  expect(b.n).toBe(3); // Ring 1 smallest lot 6,000 sq ft on 20 by 100 ft lots
  expect(await hub(page, (s) => __hub.S.bo[s.fk + ':' + s.start], sel)).toEqual({ type: 'mixed' });
  // the original titles the panel with the type, the new layout with what is selected
  await expect(page.locator('#mtitle')).toHaveText(TARGET === 'original' ? 'Mixed use' : 'Building');
  await parkPointer(page);
  await settle(page);
  if (TARGET === 'dist') await expect(page).toHaveScreenshot('building-placed.png');
});

test('drag a selected building along its face without moving the camera', async ({ page }) => {
  await open(page);
  const sel = await placeBuilding(page);
  const cam0 = await hub(page, () => __hub.cam());
  const box = await hub(page, (s) => __hub.B.find((b) => b.fk === s.fk && b.start === s.start).wb[0], sel);
  const top = box[3];
  const from = await screen(page, (box[0] + box[1]) / 2, top, (box[4] + box[5]) / 2);
  const lot = sel.start + 1; // the lot under the pointer is the middle one of three
  const target = await hub(page, ([fk, l]) => __hub.lotPoint(fk, l), [sel.fk, lot + 2]);
  const to = await screen(page, target.x, top, target.z);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let s = 1; s <= 8; s++)
    await page.mouse.move(from.x + ((to.x - from.x) * s) / 8, from.y + ((to.y - from.y) * s) / 8);
  await page.mouse.up();
  await settle(page);
  const after = await hub(page, () => __hub.sel);
  expect(after).toMatchObject({ kind: 'b', fk: sel.fk, start: sel.start + 2 });
  expect(await hub(page, (k) => __hub.S.bo[k], `${sel.fk}:${sel.start + 2}`)).toMatchObject({ type: 'mixed' });
  const cam1 = await hub(page, () => __hub.cam());
  for (const k of ['pos', 'target']) cam1[k].forEach((v, j) => expect(Math.abs(v - cam0[k][j])).toBeLessThan(0.01));
  expect(cam1.zoom).toBeCloseTo(cam0.zoom, 5);
});

test('zoom to building', async ({ page }) => {
  await open(page);
  const sel = await placeBuilding(page);
  // The original zooms from the panel's button. The new layout has no button: Inspect zooms on a tap.
  const zoom = async () => {
    if (TARGET === 'original') return page.click('#mzoom');
    const p = await hub(
      page,
      (s) => {
        const b = __hub.B.find((b) => b.fk === s.fk && b.start === s.start);
        const w = b.wb.reduce((a, w) => (w[3] > a[3] ? w : a));
        return __hub.screen((w[0] + w[1]) / 2, w[3], (w[4] + w[5]) / 2);
      },
      sel,
    );
    await page.click('[data-rt="inspect"]');
    await settle(page);
    await page.mouse.click(p.x, p.y);
  };
  await zoom();
  await settle(page);
  const cam = await hub(page, () => __hub.cam());
  const wb = await hub(page, (s) => __hub.B.find((b) => b.fk === s.fk && b.start === s.start).wb, sel);
  const cx = (Math.min(...wb.map((w) => w[0])) + Math.max(...wb.map((w) => w[1]))) / 2;
  const cz = (Math.min(...wb.map((w) => w[4])) + Math.max(...wb.map((w) => w[5]))) / 2;
  expect(Math.abs(cam.target[0] - cx)).toBeLessThan(1);
  expect(Math.abs(cam.target[2] - cz)).toBeLessThan(1);
  expect(cam.zoom).toBeGreaterThan(TARGET === 'original' ? 5 : 3);
  if (TARGET === 'original') {
    await page.click('#mzoom');
    await settle(page);
    const again = await hub(page, () => __hub.cam());
    again.target.forEach((v, j) => expect(Math.abs(v - cam.target[j])).toBeLessThan(0.01));
  } else await expect(page.locator('#mzoom')).toHaveCount(0);
  await parkPointer(page);
  await settle(page);
  if (TARGET === 'dist') await expect(page).toHaveScreenshot('zoom-to-building.png');
});

test('place a park at half a block, then tap it again to remove it', async ({ page }) => {
  await open(page);
  await page.click('[data-rt="station"]');
  await page.click('[data-so="park"]');
  await page.click('[data-sh="0.5"]');
  await settle(page);
  const b = await B44(page);
  await tapWorld(page, b.bx + b.L / 2, b.bz + b.D / 2);
  const areas = await hub(page, () => __hub.S.areas);
  expect(areas).toHaveLength(1);
  expect(areas[0]).toMatchObject({ i: 4, k: 4, t: 'park', var: false });
  expect(areas[0].a1 - areas[0].a0).toBeGreaterThan(0);
  await tapWorld(page, b.bx + (areas[0].a0 + areas[0].a1) / 2, b.bz + b.D / 2);
  expect(await hub(page, () => __hub.S.areas)).toEqual([]);
});

test('industrial outside Ring 3 is flagged as a variance', async ({ page }) => {
  await open(page);
  await page.click('[data-rt="one"]');
  await page.click('[data-at="ind"]');
  await settle(page);
  const b = await B44(page);
  await tapWorld(page, b.bx + b.L / 2, b.bz + b.D / 2);
  const areas = await hub(page, () => __hub.S.areas);
  expect(areas).toHaveLength(1);
  expect(areas[0]).toMatchObject({ i: 4, k: 4, t: 'ind', var: true });
});

// Taps the roof of the tallest building in a block, so the ray cannot land on a neighbour first.
async function tapBlockRoof(page, i, k) {
  const w = await hub(
    page,
    ([i, k]) => {
      let best = null;
      for (const b of __hub.B)
        if (b.i === i && b.k === k) for (const w of b.wb || []) if (!best || w[3] > best[3]) best = w;
      return best;
    },
    [i, k],
  );
  return tapWorld(page, (w[0] + w[1]) / 2, (w[4] + w[5]) / 2, w[3]);
}

test('convert blocks with Zones: Ring 3 and Vacant lots', async ({ page }) => {
  await open(page);
  await page.click('[data-rt="zone"]');
  await page.click('#pal [data-p="r3"]');
  await settle(page);
  await tapBlockRoof(page, 4, 4);
  expect(await hub(page, () => __hub.S.zones[4 * 9 + 4])).toBe('r3');
  expect(await hub(page, () => __hub.B.filter((b) => b.i === 4 && b.k === 4 && b.fk).every((b) => b.r === 2))).toBe(
    true,
  );

  await page.hover('[data-rt="zone"]'); // the flyout folds while the pointer is on the board, hovering the tool reopens it
  await expect(page.locator('#addPop')).toBeVisible();
  await page.click('#pal [data-p="vac"]');
  await tapBlockRoof(page, 3, 1);
  expect(await hub(page, () => __hub.S.zones[1 * 9 + 3])).toBe('r2');
  expect(await hub(page, () => __hub.B.filter((b) => b.i === 3 && b.k === 1).length)).toBe(0);
  expect(
    await hub(page, () => ['0', '1', '2', '3'].every((f) => (__hub.S.bo[`3,1,${f}:0`] || {}).type === 'empty')),
  ).toBe(true);
});

test('Ring rules: edit, drawings update, Submit changes the board', async ({ page }) => {
  await open(page);
  const before = await fingerprint(page);
  await page.click('#ringBtn');
  await expect(page.locator('#ringDlg')).toBeVisible();
  await expect(page.locator('#rdState')).toHaveText('Same as the board');
  await expect(page.locator('#rdOK')).toBeDisabled();
  await parkPointer(page);
  if (TARGET === 'dist') await expect(page).toHaveScreenshot('ring-rules-open.png');
  const svg0 = await page.locator('#ringSvg').innerHTML();
  await page.fill('#rtb2 [data-d="capN"][data-r="0"]', '120');
  await expect(page.locator('#rdState')).toHaveText('Draft, not on the board yet');
  expect(await page.locator('#ringSvg').innerHTML()).not.toBe(svg0);
  expect(await hub(page, () => __hub.S.capN)).toEqual([200, 150, 100]);
  await page.click('#rdOK');
  await settle(page);
  await expect(page.locator('#ringDlg')).toBeHidden();
  expect(await hub(page, () => __hub.S.capN)).toEqual([120, 150, 100]);
  expect(await fingerprint(page)).not.toBe(before);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hub-massing-lab-v2')).capN)).toEqual([
    120, 150, 100,
  ]);
});

test('Cancel in Ring rules leaves the board unchanged', async ({ page }) => {
  await open(page);
  const before = await fingerprint(page);
  await page.click('#ringBtn');
  await page.fill('#rtb2 [data-d="capN"][data-r="0"]', '120');
  await page.fill('#rtb2 [data-d="rearR"][data-r="1"]', '20');
  await page.click('#rdCancel');
  await settle(page);
  await expect(page.locator('#ringDlg')).toBeHidden();
  expect(await hub(page, () => [__hub.S.capN, __hub.S.rearR])).toEqual([
    [200, 150, 100],
    [30, 30, 30],
  ]);
  expect(await fingerprint(page)).toBe(before);
});

test('Clear board', async ({ page }) => {
  await open(page);
  const st0 = await hub(page, () => JSON.stringify([__hub.S.stations, __hub.S.av, __hub.S.st]));
  await page.click('#clear2');
  await expect(page.locator('#clearPop')).toBeVisible();
  await page.click('#clearPop [data-clear="all"]');
  await settle(page);
  expect(await hub(page, () => __hub.S.zones.every((z) => z === 'blank'))).toBe(true);
  expect(await hub(page, () => __hub.B.length)).toBe(0);
  expect(await hub(page, () => JSON.stringify([__hub.S.stations, __hub.S.av, __hub.S.st]))).toBe(st0);
  await parkPointer(page);
  await settle(page);
  if (TARGET === 'dist') await expect(page).toHaveScreenshot('cleared.png');
});

test('reload keeps state', async ({ page }) => {
  await open(page);
  const sel = await placeBuilding(page);
  await page.click('[data-rt="zone"]');
  await page.click('#pal [data-p="r3"]');
  await tapBlockRoof(page, 3, 1);
  expect(await hub(page, () => __hub.S.zones[1 * 9 + 3])).toBe('r3');
  const before = await fingerprint(page);
  await open(page, { keepStorage: true });
  await page.reload();
  await open(page, { keepStorage: true });
  expect(await fingerprint(page)).toBe(before);
  expect(await hub(page, (k) => __hub.S.bo[k], `${sel.fk}:${sel.start}`)).toEqual({ type: 'mixed' });
});
