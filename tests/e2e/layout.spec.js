import { TARGET, test, expect, open, settle } from './fixtures.js';

// First screen on a laptop and on an iPad: nothing cropped, panels stay inside the window.
for (const [name, w, h] of [
  ['laptop', 1440, 800],
  ['ipad-landscape', 1180, 820],
  ['ipad-portrait', 820, 1180],
]) {
  test(`first screen fits: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    await page.mouse.move(w - 5, h - 5);
    await settle(page);
    const out = await page.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll('.rail, #rulesMod, #dispMod')) {
        if (el.hidden || !el.offsetParent) continue;
        const r = el.getBoundingClientRect();
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
          bad.push(`${el.id || el.className} ${JSON.stringify(r)}`);
      }
      const se = document.scrollingElement;
      return { bad, sw: se.scrollWidth, sh: se.scrollHeight, iw: innerWidth, ih: innerHeight };
    });
    expect(out.bad).toEqual([]);
    expect(out.sw).toBeLessThanOrEqual(out.iw);
    if (TARGET === 'dist') await expect(page).toHaveScreenshot(`first-screen-${name}.png`, { fullPage: true });
  });
}
