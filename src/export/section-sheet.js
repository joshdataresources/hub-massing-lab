// The street sections in the Ring rules dialog as SVG files: all six on one sheet, or one at a time. Reads the
// drawings as they are on screen and writes every color and font into the file, so it looks the same without
// the app's styles. Text stays text. The font is named, not included.
import { isDark } from './download.js';
import { attrs, cssColor, esc, num, svgFile } from './svg.js';
import { $ } from '../util.js';

const PAD = 24,
  GAP = 24;
// What places and shapes each element. Colors, lines and type come from the computed style instead.
const SHAPE = [
  'x',
  'y',
  'width',
  'height',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'points',
  'd',
  'text-anchor',
];

const alpha = (v) => (v < 0.995 ? num(v, 2) : null);

/** Fill and stroke as attributes a drawing program reads: a plain color and an opacity apart. */
function paint(cs) {
  const f = cssColor(cs.fill),
    s = cssColor(cs.stroke),
    dash = cs.strokeDasharray === 'none' ? null : cs.strokeDasharray.match(/[\d.]+/g).join(' ');
  return {
    fill: f ? f.c : 'none',
    'fill-opacity': f && alpha(f.a * cs.fillOpacity),
    stroke: s && s.c,
    'stroke-width': s && num(parseFloat(cs.strokeWidth), 2),
    'stroke-opacity': s && alpha(s.a * cs.strokeOpacity),
    'stroke-dasharray': s && dash,
    'stroke-linejoin': s && cs.strokeLinejoin !== 'miter' ? cs.strokeLinejoin : null,
  };
}

/** Type as attributes. The faint outline labels have on screen is left out: Illustrator draws it over the letters. */
const type = (cs) => ({
  'font-family': cs.fontFamily.replace(/"/g, "'"),
  'font-size': num(parseFloat(cs.fontSize), 2),
  'font-weight': cs.fontWeight,
  fill: (cssColor(cs.fill) || { c: '#000000' }).c,
});

/** One element of a drawing on screen, with everything inside it. */
function plain(el) {
  const tag = el.tagName,
    shape = Object.fromEntries(SHAPE.map((k) => [k, el.getAttribute(k)]));
  if (tag === 'title') return `<title>${esc(el.textContent)}</title>`;
  if (tag === 'g') return `<g>${[...el.children].map(plain).join('')}</g>`;
  const cs = getComputedStyle(el);
  if (tag === 'text') return `<text${attrs({ ...shape, ...type(cs) })}>${esc(el.textContent)}</text>`;
  const p = paint(cs);
  // a line has nothing to fill
  if (tag === 'line') delete p.fill;
  return `<${tag}${attrs({ ...shape, ...p })}/>`;
}

const drawing = (svg) => [...svg.children].map(plain).join('');

/** The six drawings on screen, by ring: { figure, views: [{ svg, w, h, name, street }] }. */
const rings = () =>
  [...$('ringSvg').querySelectorAll('figure')].map((figure, r) => ({
    figure,
    views: [...figure.querySelectorAll('svg.rs')].map((svg, i) => {
      const v = svg.viewBox.baseVal;
      return { svg, w: v.width, h: v.height, name: `ring-${r + 1}-${i ? 'wide' : 'narrow'}` };
    }),
  }));

// A dark drawing needs its dark background to read. A light one is left clear, to sit on any board.
const backdrop = () => (isDark() ? (cssColor(getComputedStyle($('ringDlg')).backgroundColor) || {}).c : null);

/** One drawing. ring counts from 0, i is 0 for the narrow street and 1 for the wide one. */
export function viewFile(ring, i) {
  const v = rings()[ring].views[i];
  return { name: v.name, svg: svgFile(v.w, v.h, v.svg.getAttribute('aria-label'), drawing(v.svg), backdrop()) };
}

/** The key under the drawings, laid out in rows no wider than w. Returns { body, h }. */
function key(w) {
  const pen = document.createElement('canvas').getContext('2d');
  let x = 0,
    y = 0,
    body = '';
  for (const el of document.querySelectorAll('#ringDlg .rkey > span')) {
    const cs = getComputedStyle(el),
      mark = getComputedStyle(el.querySelector('i')),
      words = el.textContent.trim();
    pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const wide = 24 + pen.measureText(words).width;
    if (x && x + wide > w) {
      x = 0;
      y += 20;
    }
    const line = cssColor(mark.borderTopColor),
      bw = parseFloat(mark.borderTopWidth) || 0,
      fill = cssColor(mark.backgroundColor),
      stroke = {
        stroke: bw && line ? line.c : null,
        'stroke-width': bw ? num(bw, 2) : null,
        'stroke-dasharray': mark.borderTopStyle === 'dashed' ? '4 3' : null,
      };
    body +=
      parseFloat(mark.borderLeftWidth) || fill
        ? `<rect${attrs({ x: num(x + bw / 2), y: num(y + 3 + bw / 2), width: num(18 - bw), height: num(10 - bw), rx: 2, fill: fill ? fill.c : 'none', 'fill-opacity': fill && alpha(fill.a), ...stroke })}/>`
        : `<line${attrs({ x1: num(x), y1: num(y + 8), x2: num(x + 18), y2: num(y + 8), ...stroke })}/>`;
    body += `<text${attrs({ x: num(x + 24), y: num(y + 12), ...type(cs), fill: cssColor(cs.color).c })}>${esc(words)}</text>`;
    x += wide + 16;
  }
  return { body: `<g id="key" transform="translate(${PAD} KEY)">${body}</g>`, h: y + 16 };
}

/** All six drawings on one sheet: a column for each ring, the narrow street over the wide one, and the key. */
export function sheetFile() {
  const R = rings(),
    w = R[0].views[0].w,
    rows = [0, 1].map((i) => Math.max(...R.map((q) => q.views[i].h))),
    W = 2 * PAD + R.length * w + (R.length - 1) * GAP,
    HEAD = 26,
    SUB = 20;
  let body = '';
  R.forEach(({ figure, views }, r) => {
    const cap = figure.querySelector('figcaption'),
      cs = getComputedStyle(cap),
      [, walk] = cap.querySelectorAll('span'),
      ws = getComputedStyle(walk),
      sw = cssColor(getComputedStyle(cap.querySelector('.sw')).backgroundColor);
    let y = PAD + HEAD,
      s =
        `<rect x="0" y="${PAD}" width="12" height="12" rx="3" fill="${sw.c}"/>` +
        `<text${attrs({ x: 18, y: PAD + 11, ...type(cs), fill: cssColor(cs.color).c })}>${esc(`Ring ${r + 1} `)}` +
        `<tspan${attrs({ 'font-weight': ws.fontWeight, fill: cssColor(ws.color).c })}>${esc(walk.textContent)}</tspan></text>`;
    views.forEach((v, i) => {
      const label = figure.querySelectorAll('.sub')[i].firstChild,
        ls = getComputedStyle(label.parentElement);
      s += `<text${attrs({ x: 0, y: y + 12, ...type(ls), fill: cssColor(ls.color).c })}>${esc(label.textContent.trim())}</text>`;
      s += `<g id="${v.name}" transform="translate(0 ${num(y + SUB)})">${drawing(v.svg)}</g>`;
      y += SUB + rows[i] + 12;
    });
    body += `<g id="ring-${r + 1}" transform="translate(${num(PAD + r * (w + GAP))} 0)">${s}</g>\n`;
  });
  const top = PAD + HEAD + rows[0] + rows[1] + 2 * (SUB + 12) + 4,
    k = key(W - 2 * PAD);
  return svgFile(
    W,
    top + k.h + PAD,
    'Hub Massing Lab, street sections by ring',
    body + k.body.replace('KEY', num(top)),
    backdrop(),
  );
}
