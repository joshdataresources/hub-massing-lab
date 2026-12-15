/* Pure: small pieces of SVG text. */

/** A number with at most d decimals and no extra zeros: 12.50 is 12.5, 0.4 is .4. */
export function num(x, d = 1) {
  const s = String(+x.toFixed(d));
  return s === '-0' ? '0' : s.replace(/^(-?)0\./, '$1.');
}

/** Two numbers in path data. A minus sign is enough to part them. */
const pair = (x, y) => (y[0] === '-' ? x + y : `${x} ${y}`);

/**
 * Path data for one shape: the first point where it is, the rest as steps from the point before, which is
 * shorter. Steps run between rounded points, so rounding never adds up. Returns '' for a shape that
 * rounds away to nothing.
 */
export function pathOf(pts, close = true) {
  const r = (v) => Math.round(v * 10) / 10;
  let [x, y] = [r(pts[0][0]), r(pts[0][1])],
    d = `M${pair(num(x), num(y))}`,
    steps = '';
  for (let i = 1; i < pts.length; i++) {
    const nx = r(pts[i][0]),
      ny = r(pts[i][1]);
    if (nx === x && ny === y) continue;
    const s = pair(num(nx - x), num(ny - y));
    steps += steps && s[0] !== '-' ? ' ' + s : s;
    x = nx;
    y = ny;
  }
  return steps ? d + 'l' + steps + (close ? 'z' : '') : '';
}

const h2 = (v) =>
  Math.round(Math.min(1, Math.max(0, v)) * 255)
    .toString(16)
    .padStart(2, '0');

/** #rrggbb from red, green and blue between 0 and 1. */
export const hex = (r, g, b) => `#${h2(r)}${h2(g)}${h2(b)}`;

/**
 * A color as the browser reports it, split for SVG: { c: '#rrggbb', a: opacity }. Returns null for no
 * color. Illustrator reads neither rgba() nor color(), so both are written as a color and an opacity.
 */
export function cssColor(s) {
  if (!s || s === 'none' || s === 'transparent') return null;
  if (s[0] === '#') return { c: s, a: 1 };
  const m = s.match(/[\d.]+(e-?\d+)?/g);
  if (!m || m.length < 3) return null;
  const n = m.map(Number),
    unit = /^color\(/.test(s) ? 1 : 255,
    a = n.length > 3 ? n[3] : 1;
  return a === 0 ? null : { c: hex(n[0] / unit, n[1] / unit, n[2] / unit), a };
}

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Attributes from an object. Leaves out null, undefined and ''. */
export const attrs = (o) =>
  Object.entries(o)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => ` ${k}="${esc(String(v))}"`)
    .join('');

/** A whole file. bg fills the background, null leaves it clear. */
export const svgFile = (w, h, title, body, bg) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${num(w)}" height="${num(h)}" viewBox="0 0 ${num(w)} ${num(h)}">\n<title>${esc(title)}</title>\n${bg ? `<rect id="background" width="${num(w)}" height="${num(h)}" fill="${bg}"/>\n` : ''}${body}\n</svg>\n`;
