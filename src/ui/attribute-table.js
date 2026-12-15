// The attribute table docked on the map: one row per ring with every building rule on the board, what the
// rules add up to, and the rules that cover the whole board. Read only. Ring rules and the tabs change them.
import { app } from '../app.js';
import { prof } from '../rules/envelope.js';
import { slopeOf } from '../rules/massing.js';
import { GLOBALS, RESULTS, lotsNeeded, ringCols, ringName, twoRowHead } from './ring-cols.js';
import { SPEC } from './spec.js';
import { fmt } from '../util.js';

const ZONES = ['r1', 'r2', 'r3'];

/** A rule's number as it was set: 6,000 with a comma, 1.75 with its decimals. */
const num = (v) => (v >= 1000 ? fmt(v) : String(+(+v).toFixed(2)));

/** The rules for each ring: the Ring rules columns, plus the holdout share, which is set on the Massing tab. */
const ruleCols = (cfg) => [...ringCols(cfg), { k: 'hold', h: 'Holdouts,<br>%' }];

/** Header rows: what is on the board, the rules, then what they add up to. */
export const attrHead = (cfg) =>
  twoRowHead('Zone', [
    { h: 'Blocks' },
    { h: 'New<br>buildings' },
    ...ruleCols(cfg).map((d) => ({
      h: d.h,
      pair: Array.isArray(d.k) || !!d.ro,
      // its long heading would stack one word to a line
      cls: d.k === 'rearFromR' ? 'roomy' : '',
    })),
    { h: 'Lots<br>needed' },
    ...RESULTS.map(({ h }) => ({ h, pair: true })),
  ]);

/** Narrow and wide street sections for each ring, from a settings object. */
export const profiles = (cfg) => [0, 1, 2].map((r) => ({ n: prof(cfg, r, false), w: prof(cfg, r, true) }));

/**
 * One row per ring zone. cfg is the board settings, P its profiles, counts { r1: { blocks, buildings }, ... }
 * and on the highlighted zone. data-c names the rule a cell shows.
 */
export function zoneRows(cfg, P, counts, on) {
  const td = (v, key, narrow) => `<td${key ? ` data-c="${key}"` : ''}${narrow ? ' class="n"' : ''}>${v}</td>`;
  return P.map((q, r) => {
    const z = ZONES[r],
      rules = ruleCols(cfg).map((d) =>
        d.ro
          ? td(num(slopeOf(cfg, r, false)), 'slopeN', true) + td(num(slopeOf(cfg, r, true)), 'slopeW')
          : Array.isArray(d.k)
            ? td(num(cfg[d.k[0]][r]), d.k[0], true) + td(num(cfg[d.k[1]][r]), d.k[1])
            : td(num(cfg[d.k][r]), d.k),
      );
    return `<tr data-zone="${z}"${on === z ? ' class="on" aria-selected="true"' : ''}><td>${ringName(r)}</td>${td(fmt(counts[z].blocks), 'blocks')}${td(fmt(counts[z].buildings), 'buildings')}${rules.join('')}${td(lotsNeeded(cfg, r), 'lotsNeeded')}${RESULTS.map(({ f }) => td(f(q.n), '', true) + td(f(q.w))).join('')}</tr>`;
  }).join('');
}

/** The rules with one value for the whole board: Ring rules first, then the Massing and Uses tabs. */
export function wholeBoard(cfg) {
  const seen = new Set(GLOBALS.map((d) => d.k)),
    tab = { massing: true, uses: true },
    rest = [];
  let on = false;
  for (const s of SPEC) {
    if (s.h) on = !!tab[s.tab];
    else if (on && s.k && !seen.has(s.k)) rest.push(s);
  }
  return [...GLOBALS, ...rest]
    .map((d) => {
      const v = cfg[d.k],
        none = d.k === 'minAreaUp' && !v,
        opt = d.opts && d.opts.find((o) => o[0] === v),
        unit = d.u ? (d.u[0] === '%' ? d.u : ` ${d.u === 'floors' && +v === 1 ? 'floor' : d.u}`) : '';
      return `<div data-c="${d.k}"><dt>${d.l}</dt><dd>${none ? 'No minimum' : opt ? opt[1] : `${num(v)}${unit}`}</dd></div>`;
    })
    .join('');
}

/** Blocks and new buildings per ring zone on the current board. */
export function zoneCounts() {
  const out = {};
  for (const z of ZONES) out[z] = { blocks: 0, buildings: 0 };
  for (const z of app.S.zones || []) if (out[z]) out[z].blocks++;
  for (const b of app.B || []) if (out[b.zone] && b.fk && b.swA != null) out[b.zone].buildings++;
  return out;
}

export const attrNote = (cfg, draft) =>
  `Heights, walls and yards in ft. Lots needed uses ${cfg.lotW} by ${cfg.lotD} ft lots, rounded up. Narrow street ${cfg.street} ft, wide street ${Math.max(cfg.avenue, 75)} ft.${draft ? ' Draft values until you press Submit.' : ''}`;
