// The words drawn over the board are page elements, not part of the 3D view: dimensions, building names and
// the Station and Hub center pins. This reads where they are on screen, for the SVG and PNG exports.
import { $ } from '../util.js';
import { cssColor } from './svg.js';

let ruler;

/** The distance from the top of a line of text to its baseline. */
function ascent(cs) {
  ruler = ruler || document.createElement('canvas').getContext('2d');
  ruler.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return ruler.measureText('x').fontBoundingBoxAscent;
}

/** Every line of text in an element: its middle, baseline, words and type. Measured from the corner o. */
export function textLines(el, o) {
  const out = [],
    walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = n.textContent.trim();
    if (!t) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const cs = getComputedStyle(n.parentElement),
      col = cssColor(cs.color) || { c: '#000000' };
    out.push({
      t,
      x: r.left + r.width / 2 - o.left,
      y: r.top + ascent(cs) - o.top,
      w: r.width,
      size: parseFloat(cs.fontSize),
      weight: cs.fontWeight,
      family: cs.fontFamily,
      fill: col.c,
    });
  }
  return out;
}

/** The labels in view: { texts, pills }. A pill is the shape behind a pin or a building's name. */
export function readLabels() {
  const o = $('stage').getBoundingClientRect(),
    texts = [],
    pills = [],
    seen = (el) => !el.hidden && el.offsetParent !== null;
  for (const id of ['labels', 'dims', 'tags', 'pins']) {
    if ($(id).hidden) continue;
    for (const el of $(id).children) {
      if (!seen(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right < o.left || r.left > o.right || r.bottom < o.top || r.top > o.bottom) continue;
      texts.push(...textLines(el, o));
      if (id !== 'tags' && id !== 'pins') continue;
      const cs = getComputedStyle(el),
        x = r.left - o.left,
        y = r.top - o.top,
        mid = x + r.width / 2,
        bw = parseFloat(cs.borderTopWidth) || 0;
      pills.push({
        x: x + bw / 2,
        y: y + bw / 2,
        w: r.width - bw,
        h: r.height - bw,
        r: Math.min(parseFloat(cs.borderTopLeftRadius) || 0, r.height / 2),
        fill: (cssColor(cs.backgroundColor) || { c: '#437efc' }).c,
        // the hub center's blue ring shows. The station's is a faint white line, left out.
        stroke: bw > 1 ? (cssColor(cs.borderTopColor) || {}).c : null,
        bw,
        // the point of a pin: the hub center's is on top, the station's below
        tip:
          id !== 'pins'
            ? null
            : el.classList.contains('center')
              ? [mid, y - 6, y + 1]
              : [mid, y + r.height + 6, y + r.height - 1],
      });
    }
  }
  return { texts, pills };
}
