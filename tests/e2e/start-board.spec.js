import { readFileSync } from 'node:fs';
import { START, TARGET, test, expect, open, settle } from './fixtures.js';

// The board the app opens with. Every other test runs on the plain board (see fixtures.js).
test.skip(TARGET === 'original', 'the original opens with its own board');

const BOARD = JSON.parse(readFileSync('src/state/start-board.json', 'utf8'));
const LAYOUT = ['secX', 'secZ', 'zones', 'stations', 'elev', 'center', 'areas', 'bo', 'groups', 'avenue', 'mN', 'mW'];
const pick = (S) => Object.fromEntries(LAYOUT.map((k) => [k, S[k]]));

const state = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__hub.S)));

/** Goes to the app the way a visitor does, keeping whatever this browser has saved. */
async function visit(page) {
  await page.goto(START);
  await page.waitForFunction(() => window.__hub && window.__hub.B && window.__hub.B.length > 0);
  await settle(page);
}

test('a first visit opens with the Sunset Park board, and Reset goes back to it', async ({ page }) => {
  await visit(page);
  const S = await state(page);
  expect(pick(S)).toEqual(pick(BOARD));
  // the tools start as they always do, not as they were left when the board was saved
  expect([S.tool, S.ptab, S.drag, S.scope]).toEqual(['inspect', 'board', 'orbit', 'building']);
  await expect(page.locator('.pin[data-kind="station"]')).toHaveCount(BOARD.stations.length);

  // change it, come back to it, then reset
  await page.evaluate(() => {
    window.__hub.S.zones[0] = 'park';
    const c = document.getElementById('c-outlines');
    c.click();
    c.click();
  });
  await settle(page);
  await visit(page);
  expect((await state(page)).zones[0]).toBe('park');
  await page.click('#resetBtn');
  await page.click('#resetPop [data-reset="all"]');
  await settle(page);
  expect(pick(await state(page))).toEqual(pick(BOARD));
});

test('someone who only looked before moves to it, and a changed board stays', async ({ page }) => {
  // looking at the app saves the plain board
  await open(page);
  await page.click('#ptabs [data-tab="uses"]');
  expect((await state(page)).secZ).toBe(4);
  await visit(page);
  expect(pick(await state(page))).toEqual(pick(BOARD));

  // one block of their own is enough to keep theirs
  await open(page);
  await page.evaluate(() => {
    window.__hub.S.zones[40] = 'park';
    const c = document.getElementById('c-outlines');
    c.click();
    c.click();
  });
  await settle(page);
  const mine = await state(page);
  await visit(page);
  expect(pick(await state(page))).toEqual(pick(mine));
});
