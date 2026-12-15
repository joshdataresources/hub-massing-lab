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
