import { readFileSync } from 'node:fs';
import { TARGET, test, expect, open, settle, screen, fingerprint } from './fixtures.js';

// Every export: the file downloads, is valid, holds what it should and is a sane size.
test.skip(TARGET === 'original', 'the original has no exports');

const hub = (page, fn, arg) => page.evaluate(fn, arg);

/** Clicks something that downloads a file. Returns its name and bytes. */
async function grab(page, selector) {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  return { name: d.suggestedFilename(), bytes: readFileSync(await d.path()) };
}

/** Exports the view from the Export menu, which it opens first when it is closed. */
async function exportView(page, kind) {
  if (await page.locator('#expPop').isHidden()) await page.click('#expBtn');
  const f = await grab(page, kind === 'svg' ? '#expSvg' : '#expPng');
  await expect(page.locator('#expNote')).toHaveText(new RegExp(`^Saved ${f.name.replace('.', '\\.')}, [\\d.]+ [KM]B$`));
  return f;
}

/** Reads an SVG the way another program would: as XML, with no styles from the app. */
const inspect = (page, bytes) =>
  page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml'),
      all = [...doc.querySelectorAll('*')],
      root = doc.documentElement,
      vb = (root.getAttribute('viewBox') || '').split(' ').map(Number);
    return {
      valid: !doc.querySelector('parsererror') && root.namespaceURI === 'http://www.w3.org/2000/svg',
      w: vb[2],
      h: vb[3],
      paths: doc.querySelectorAll('path').length,
      buildings: doc.querySelectorAll('#buildings path').length,
      blocks: doc.querySelectorAll('g[id^="block-"]').length,
      ids: all.map((e) => e.id).filter(Boolean),
      texts: [...doc.querySelectorAll('text')].map((t) => t.textContent.trim()),
      fonts: [...new Set([...doc.querySelectorAll('text')].map((t) => t.getAttribute('font-family')))],
      tags: [...new Set(all.map((e) => e.tagName))],
      // anything that only means something inside the app, or that a drawing program can't read
      bad: text.match(/class=|style=|var\(|light-dark|rgba?\(|color\(|url\(|href|NaN|Infinity|undefined/g) || [],
    };
  }, bytes.toString('utf8'));

/** Width, height and the opacity of the top left pixel of a PNG. */
const readPng = (page, bytes) =>
  page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    return { w: img.naturalWidth, h: img.naturalHeight, corner: g.getImageData(0, 0, 1, 1).data[3] };
  }, bytes.toString('base64'));

/**
 * How much of the SVG looks different from the PNG of the same view: the share of pixels off by more than 30
 * out of 255. At this window size both use 3 units for a screen pixel. The SVG is cropped to the drawing, so this finds where it
 * sits first. Both are read at a third of their size.
 */
const apart = (page, svg, png) =>
  page.evaluate(
    async ([s, p]) => {
      const load = async (src) => {
        const i = new Image();
        i.src = src;
        await i.decode();
        const c = document.createElement('canvas');
        c.width = Math.round(i.naturalWidth / 3);
        c.height = Math.round(i.naturalHeight / 3);
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(i, 0, 0, c.width, c.height);
        return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
      };
      const a = await load('data:image/svg+xml;base64,' + s),
        b = await load('data:image/png;base64,' + p),
        diff = (ox, oy, step) => {
          let t = 0,
            n = 0;
          for (let y = 0; y < a.h && y + oy < b.h; y += step)
            for (let x = 0; x < a.w && x + ox < b.w; x += step)
              for (let k = 0; k < 3; k++, n++)
                t += Math.abs(a.d[(y * a.w + x) * 4 + k] - b.d[((y + oy) * b.w + x + ox) * 4 + k]);
          return t / n;
        };
      let best = [Infinity, 0, 0];
      for (let oy = 0; oy <= b.h - a.h; oy++)
        for (let ox = 0; ox <= b.w - a.w; ox++) {
          const v = diff(ox, oy, 17);
          if (v < best[0]) best = [v, ox, oy];
        }
      const [, ox, oy] = best;
      let off = 0;
      for (let y = 0; y < a.h; y++)
        for (let x = 0; x < a.w; x++) {
          const i = (y * a.w + x) * 4,
            j = ((y + oy) * b.w + x + ox) * 4;
          if (Math.abs(a.d[i] - b.d[j]) + Math.abs(a.d[i + 1] - b.d[j + 1]) + Math.abs(a.d[i + 2] - b.d[j + 2]) > 90)
            off++;
        }
      return off / (a.w * a.h);
    },
    [svg.toString('base64'), png.toString('base64')],
  );

test('Export menu: the board as an SVG, one polygon for each face in view', async ({ page }) => {
  await open(page);
  const before = await fingerprint(page),
    cam = await hub(page, () => __hub.cam()),
    canvas = () => hub(page, () => [__hub.app.VW, document.querySelector('#stage canvas').width]),
    size = await canvas();
  const f = await exportView(page, 'svg');
  expect(f.name).toBe('hub-massing-iso.svg');
  const q = await inspect(page, f.bytes);
  expect(q.valid).toBe(true);
  expect(q.bad).toEqual([]);
  // two triangles for every face, hidden ones too, would be over 45,000
  const boxes = await hub(page, () => [...__hub.app.accs.values()].reduce((n, A) => n + A.p.length / 60, 0));
  expect(q.buildings).toBeGreaterThan(boxes);
  expect(q.buildings).toBeLessThan(boxes * 3);
  // each block is its own group. On the default board every one has buildings, or the park's trees
  expect(q.blocks).toBe(await hub(page, () => __hub.G.nbx * __hub.G.nbz));
  expect(q.ids).toEqual(expect.arrayContaining(['ground', 'street-lines', 'shadows', 'buildings', 'labels']));
  expect(q.texts).toEqual(['Station', 'Hub center']);
  expect(f.bytes.length).toBeGreaterThan(300_000);
  expect(f.bytes.length).toBeLessThan(1_500_000);
  // cropped to the drawing, so it lands on a board without empty margins
  expect(q.w).toBeLessThan(1440 * 3);
  // the export changes nothing on screen
  expect(await fingerprint(page)).toBe(before);
  expect(await hub(page, () => __hub.cam())).toEqual(cam);
  expect(await canvas()).toEqual(size);
});

test('Export menu: the SVG looks like the board on screen, and labels can be left out', async ({ page }) => {
  await open(page);
  await page.click('#expBtn');
  await page.click('label[for="expLab"]');
  await page.click('label[for="expBack"]');
  const svg = await exportView(page, 'svg'),
    png = await exportView(page, 'png');
  const q = await inspect(page, svg.bytes);
  expect(q.texts).toEqual([]);
  expect(q.ids).not.toContain('labels');
  // 2.8% when right, from floor lines and soft shadow edges. A wrong drawing order is 4.8%, walls a fifth too dark 4%
  expect(await apart(page, svg.bytes, png.bytes)).toBeLessThan(0.034);
});

test('Export menu: lanes and rails stay on their decks where elevated lines cross', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const { S } = window.__hub;
    Object.assign(S, { elev: { a2: 'hwy', s8: 'hwy', a6: 'rail' }, elevHwyH: 78 });
    const c = document.getElementById('c-outlines');
    c.click();
    c.click();
  });
  await settle(page);
  const svg = await exportView(page, 'svg');
  // Nothing drawn after a median, a lane dash or a rail may be a deck that lies over the middle of it.
  const r = await page.evaluate((text) => {
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = text.slice(text.indexOf('<svg'));
    const light = (c) => [1, 3, 5].reduce((n, i) => n + parseInt(c.slice(i, i + 2), 16), 0),
      area = (b) => b.width * b.height,
      // elevated lines are loose shapes here. Buildings are in a group for each block
      all = [...host.querySelectorAll('#buildings > path')].map((p) => ({
        p,
        b: p.getBBox(),
        f: p.getAttribute('fill'),
      })),
      deck = all.reduce((m, q) => (area(q.b) > area(m.b) ? q : m)).f,
      lane = all.reduce((m, q) => (light(q.f) > light(m.f) ? q : m)).f,
      on = all.map((q, i) => ({ ...q, i })).filter((q) => q.f === lane),
      covered = on.filter(({ b, i }) => {
        const c = new DOMPoint(b.x + b.width / 2, b.y + b.height / 2);
        return all.slice(i + 1).some((q) => q.f === deck && q.p.isPointInFill(c));
      });
    host.remove();
    return { same: deck === lane, on: on.length, covered: covered.length };
  }, svg.bytes.toString('utf8'));
  expect(r.same).toBe(false);
  expect(r.on).toBeGreaterThan(100);
  expect(r.covered).toBe(0);
});

test('Export menu: the ferry is in the SVG, and looks as it does on screen from both ends', async ({ page }) => {
  await open(page);
  await page.click('#expBtn');
  await page.click('label[for="expLab"]');
  await page.click('label[for="expBack"]');
  for (const [dx, dz] of [
    [-1, 1],
    [-1, -1],
    [1, 1],
  ]) {
    await page.evaluate(
      ([dx, dz]) => {
        const { app } = window.__hub,
          t = [-app.G.W / 2 - 360, 8, -app.G.Z / 2 + (5 * app.G.Z) / 6];
        app.ctl.target.set(...t);
        app.cam.position.set(t[0] + dx * 4000, t[1] + 3200, t[2] + dz * 4000);
        app.cam.zoom = 14;
        app.cam.updateProjectionMatrix();
        app.ctl.update();
      },
      [dx, dz],
    );
    await settle(page);
    const svg = await exportView(page, 'svg'),
      png = await exportView(page, 'png'),
      q = await inspect(page, svg.bytes);
    expect(q.valid).toBe(true);
    expect(q.bad).toEqual([]);
    expect(q.ids).toContain('ferry');
    expect(await apart(page, svg.bytes, png.bytes)).toBeLessThan(0.034);
  }
});

test('Export menu: a PNG at 3 times the window, with or without the background', async ({ page }) => {
  await open(page);
  await page.click('#expBtn');
  await expect(page.locator('#expPngN')).toHaveText('4320 × 2400 px, for slides');
  const f = await exportView(page, 'png');
  expect(f.name).toBe('hub-massing-iso.png');
  expect(await readPng(page, f.bytes)).toEqual({ w: 4320, h: 2400, corner: 255 });
  expect(f.bytes.length).toBeGreaterThan(500_000);
  expect(f.bytes.length).toBeLessThan(15_000_000);
  await page.click('label[for="expBack"]');
  expect((await readPng(page, (await exportView(page, 'png')).bytes)).corner).toBe(0);
});

test('Export menu: a selected building keeps its envelope and measurements', async ({ page }) => {
  await open(page);
  const w = await hub(page, () => {
    const b = __hub.B.find((b) => b.i === 4 && b.k === 3 && b.swA);
    return b.wb[b.wb.length - 1];
  });
  const p = await screen(page, (w[0] + w[1]) / 2, w[3], (w[4] + w[5]) / 2);
  await page.mouse.click(p.x, p.y);
  await settle(page);
  expect(await hub(page, () => __hub.sel && __hub.sel.kind)).toBe('b');
  await page.waitForTimeout(200);
  const f = await exportView(page, 'svg'),
    q = await inspect(page, f.bytes);
  expect(q.valid).toBe(true);
  expect(q.bad).toEqual([]);
  expect(q.texts).toEqual(expect.arrayContaining(['Max height', 'Street wall']));
  expect(q.ids).toContain('selection');
  const text = f.bytes.toString('utf8'),
    sel = text.slice(text.indexOf('<g id="selection"'));
  // the red envelope, and dashes where the slope runs on above the cap
  expect(sel).toContain('stroke="#ef4444"');
  expect(sel).toContain('stroke-dasharray=');
  // zoomed in, only what is in the window is in the file
  expect(f.bytes.length).toBeLessThan(800_000);
});

test('Export menu: perspective exports under its own name', async ({ page }) => {
  await open(page);
  await page.click('#camTog');
  await settle(page);
  const f = await exportView(page, 'svg');
  expect(f.name).toBe('hub-massing-persp.svg');
  const q = await inspect(page, f.bytes);
  expect(q.valid).toBe(true);
  expect(q.bad).toEqual([]);
  expect(q.buildings).toBeGreaterThan(5000);
  expect(f.bytes.length).toBeLessThan(1_500_000);
});

for (const [name, w, h] of [
  ['laptop', 1440, 800],
  ['ipad-landscape', 1180, 820],
  ['ipad-portrait', 820, 1180],
]) {
  test(`Export menu fits the window, and closes with Escape or a tap elsewhere: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    const menu = page.locator('#expPop');
    await expect(menu).toBeHidden();
    await page.click('#expBtn');
    await expect(menu).toBeVisible();
    const r = await menu.boundingBox();
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(w);
    expect(r.y + r.height).toBeLessThanOrEqual(h);
    // it opens just over the Display panel and covers none of it
    const d = await page.locator('#dispMod').boundingBox();
    expect(Math.round(d.y - (r.y + r.height))).toBe(8);
    expect(Math.round(d.x + d.width - (r.x + r.width))).toBe(0);
    if (name === 'laptop') await expect(menu).toHaveScreenshot('export-menu.png');
    // Escape closes the menu before it turns Inspect off
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    expect(await hub(page, () => __hub.S.tool)).toBe('inspect');
    await page.click('#expBtn');
    await page.click('#rulesMod h1');
    await expect(menu).toBeHidden();
  });
}

test('Ring rules: all six side views on one SVG sheet, with the draft values', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  await page.fill('#rtb2 [data-d="capN"][data-r="0"]', '120');
  const f = await grab(page, '#rdSvg');
  expect(f.name).toBe('hub-massing-rings-side.svg');
  const q = await inspect(page, f.bytes);
  expect(q.valid).toBe(true);
  expect(q.bad).toEqual([]);
  expect(q.ids.filter((id) => /^ring-\d-(narrow|wide)$/.test(id))).toEqual([
    'ring-1-narrow',
    'ring-1-wide',
    'ring-2-narrow',
    'ring-2-wide',
    'ring-3-narrow',
    'ring-3-wide',
  ]);
  expect(q.tags).toContain('text');
  expect(q.texts).toEqual(
    expect.arrayContaining(['Ring 1 5 min walk', 'cap 120', '60 ft street', 'Commercial floors']),
  );
  // the font is named in the file, not loaded by it
  expect(q.fonts).toEqual(['Inter, sans-serif']);
  // every drawing holds the same words as the one in the dialog
  const shown = await page
    .locator('#ringSvg svg')
    .evaluateAll((ss) => ss.flatMap((s) => [...s.querySelectorAll('text')].map((t) => t.textContent)));
  for (const t of shown) expect(q.texts).toContain(t);
  expect(f.bytes.length).toBeGreaterThan(20_000);
  expect(f.bytes.length).toBeLessThan(150_000);
});

test('Ring rules: the drawings keep their colors and lines outside the app', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  // the same color, opacity, line and type for every element of the first drawing, in the app and in the file
  const look = (el) => {
    const n = (v) => +parseFloat(v).toFixed(2),
      c = getComputedStyle(el),
      alpha = (s) => (s === 'none' ? 0 : +(s.match(/[\d.]+/g)[3] ?? 1)),
      rgb = (s) =>
        s === 'none'
          ? s
          : s
              .match(/[\d.]+/g)
              .slice(0, 3)
              .join(),
      text = el.tagName === 'text',
      line = el.tagName === 'line';
    return [
      el.tagName,
      line ? '' : rgb(c.fill),
      line ? 0 : n(alpha(c.fill) * c.fillOpacity),
      text || c.stroke === 'none'
        ? ''
        : [rgb(c.stroke), n(c.strokeWidth), n(alpha(c.stroke) * c.strokeOpacity), c.strokeDasharray],
      text ? [c.fontSize, c.fontWeight, c.fontFamily] : '',
    ].join('|');
  };
  const seen = await page.evaluate(
    (fn) => [...document.querySelector('#ringSvg svg').querySelectorAll('rect,line,polygon,circle,text')].map(eval(fn)),
    `(${look})`,
  );
  const f = await grab(page, '[data-sec="00"]');
  expect(f.name).toBe('hub-massing-ring-1-narrow-side.svg');
  const q = await inspect(page, f.bytes);
  expect(q.valid).toBe(true);
  expect(q.bad).toEqual([]);
  const alone = await page.context().newPage();
  await alone.setContent(f.bytes.toString('utf8').replace(/^<\?xml.*\?>/, ''));
  const there = await alone.evaluate(
    (fn) => [...document.querySelector('svg').querySelectorAll('rect,line,polygon,circle,text')].map(eval(fn)),
    `(${look})`,
  );
  expect(there).toEqual(seen);
});

test('Ring rules: the iso drawings export too, each drawing on its own', async ({ page }) => {
  await open(page);
  await page.click('#ringBtn');
  await page.click('[data-rv="iso"]');
  const sheet = await grab(page, '#rdSvg');
  expect(sheet.name).toBe('hub-massing-rings-iso.svg');
  expect((await inspect(page, sheet.bytes)).bad).toEqual([]);
  const one = await grab(page, '[data-sec="21"]'),
    q = await inspect(page, one.bytes);
  expect(one.name).toBe('hub-massing-ring-3-wide-iso.svg');
  expect(q.valid).toBe(true);
  expect(q.bad).toEqual([]);
  expect(q.texts).toContain('80 ft street');
  // downloading leaves the dialog and its draft as they were
  await expect(page.locator('#ringDlg')).toBeVisible();
  await expect(page.locator('#rdState')).toHaveText('Same as the board');
});
