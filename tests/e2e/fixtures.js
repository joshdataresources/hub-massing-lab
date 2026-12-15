import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

export const TARGET = process.env.TARGET === 'original' ? 'original' : 'dist';
// Tests run on the plain board, so the board the app opens with can change without touching them. START opens that one.
export const START = '/dist/hub-massing-lab.html';
export const PAGE = TARGET === 'original' ? '/reference/original.html' : '/dist/hub-massing-lab.html?board=plain';
const three = (p) => readFileSync(`node_modules/three/${p}`, 'utf8');

export const test = base.extend({
  errors: async ({}, use) => use([]),
  page: async ({ page, errors }, use) => {
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    // The original loads three.js from CDNs. Serve the same r128 files from node_modules so runs are offline and repeatable.
    await page.route('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', (r) =>
      r.fulfill({ contentType: 'text/javascript', body: three('build/three.min.js') }),
    );
    await page.route('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/**', (r) => {
      const p = new URL(r.request().url()).pathname.replace('/npm/three@0.128.0/', '');
      return r.fulfill({ contentType: 'text/javascript', body: three(p) });
    });
    // Web fonts are blocked so text renders the same on every run.
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: '' }));
    await use(page);
    expect(errors, 'console or page errors').toEqual([]);
  },
});
export { expect };

/** Fresh load with empty storage, waits until the board is built and the camera is still. */
export async function open(page, { keepStorage = false } = {}) {
  if (!keepStorage) {
    await page.goto(PAGE);
    await page.evaluate(() => localStorage.clear());
  }
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__hub && window.__hub.B && window.__hub.B.length > 0);
  await settle(page);
}

/** Waits until no rebuild is pending and the camera has stopped easing. */
export async function settle(page) {
  await page.waitForFunction(() => !window.__hub.busy);
  let last = '';
  for (let i = 0; i < 60; i++) {
    const now = JSON.stringify(await page.evaluate(() => window.__hub.cam()));
    if (now === last) break;
    last = now;
    await page.waitForTimeout(50);
  }
  await page.waitForFunction(() => !window.__hub.busy);
}

/** Screen point for a world point. */
export const screen = (page, x, y, z) => page.evaluate(([x, y, z]) => window.__hub.screen(x, y, z), [x, y, z]);

/** A short tap at a world point on the ground. */
export async function tapWorld(page, x, z, y = 1) {
  const p = await screen(page, x, y, z);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.up();
  await settle(page);
  return p;
}

/** Stable summary of the board for before and after comparisons. */
export const fingerprint = (page) =>
  page.evaluate(() => {
    const h = window.__hub;
    return JSON.stringify({
      zones: h.S.zones,
      groups: h.S.groups,
      bo: h.S.bo,
      areas: h.S.areas,
      B: h.B.map((b) => [b.type, b.i, b.k, b.f, b.start, Math.round((b.Hall || 0) * 100)]),
    });
  });
