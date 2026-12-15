// The building rules as table columns, one row per ring, and the rules that cover the whole board.
// The Ring rules dialog edits them and the attribute table shows them, so both always list the same rules.
import { lotsFor } from '../rules/lots.js';

/**
 * Columns for cfg, in order. k is one key per ring, or a [narrow, wide] pair of keys that takes two columns
 * under one heading. h is the column heading, l the input's spoken label. ro marks a read-only narrow and
 * wide pair: the slope, which follows the multiples.
 */
export function ringCols(cfg) {
  return [
    { k: 'minLotSF', h: 'Smallest lot,<br>sq ft', l: 'Smallest lot per building, sq ft', st: 500 },
    { k: 'lotsMax', h: 'Most<br>lots', l: 'Most lots per building', st: 1 },
    { k: ['mN', 'mW'], h: 'Street wall multiple', l: 'Street wall multiple', st: 0.05 },
    ...(cfg.swMode === 'fixed'
      ? [{ k: ['swFN', 'swFW'], h: 'Fixed street wall, ft', l: 'Fixed street wall, ft', st: 5 }]
      : []),
    { k: 'minWallR', h: 'Min wall,<br>ft', l: 'Minimum street wall, ft', st: 5 },
    { k: ['capN', 'capW'], h: 'Cap, ft', l: 'Cap, ft', st: 5 },
    { ro: 'slope', h: 'Slope, ft up per ft back', l: 'Slope, ft up per ft back' },
    { k: 'stepMinR', h: 'Smallest<br>setback, ft', l: 'Smallest setback, ft', st: 1 },
    { k: 'rearR', h: 'Rear yard,<br>ft', l: 'Rear yard depth, ft', st: 5 },
    { k: 'rearFromR', h: 'Fills the<br>whole lot, floors', l: 'Floors that fill the whole lot', st: 1, min: 1 },
    cfg.comMode === 'pct'
      ? { k: 'comPct', h: 'Commercial<br>share, %', l: 'Commercial share, %', st: 1 }
      : { k: 'comFl', h: 'Commercial<br>floors', l: 'Commercial floors', st: 1 },
  ];
}

/** One value for the whole board. */
export const GLOBALS = [
  {
    k: 'swAlign',
    l: 'Street wall height',
    opts: [
      ['row', 'Same in each row'],
      ['building', 'Each building its own'],
    ],
  },
  { k: 'pts', l: 'Points available, 10 ft each', st: 1 },
  {
    k: 'ptsSetback',
    l: 'Setback with points',
    opts: [
      ['single', 'Single'],
      ['layered', 'Layered'],
      ['ignore', 'Ignore'],
    ],
  },
  {
    k: 'slopeFrom',
    l: 'Slope starts at',
    opts: [
      ['built', 'The built street wall'],
      ['allowed', 'The allowed street wall'],
    ],
  },
  {
    k: 'cornerRear',
    l: 'Corner buildings',
    opts: [
      ['std', 'Rear yard like any lot'],
      ['none', 'No rear yard'],
    ],
  },
];

const f1 = (x) => Math.round(x);

/** What the rules add up to on a narrow or a wide street. f takes a profile from rules/envelope.js. */
export const RESULTS = [
  { h: 'Street wall built,<br>max / min', f: (p) => `${f1(p.swMax)} / ${f1(p.mw)}` },
  { h: 'Setback at<br>max wall', f: (p) => `${f1(p.A.d)}` },
  { h: 'Tallest with<br>points', f: (p) => `${f1(p.lim)}` },
];

/** Lots a building needs to reach the ring's smallest lot. */
export const lotsNeeded = (cfg, r) => lotsFor(cfg, r, cfg.minLotSF[r]);

/**
 * Two heading rows: rule names, then Narrow and Wide under each pair. first is the first column's heading,
 * and cls a class for a column's heading.
 */
export const twoRowHead = (first, cols) =>
  `<tr><th rowspan="2">${first}</th>${cols.map((c) => (c.pair ? `<th colspan="2" class="grp">${c.h}</th>` : `<th rowspan="2"${c.cls ? ` class="${c.cls}"` : ''}>${c.h}</th>`)).join('')}</tr>` +
  `<tr class="nw">${cols
    .filter((c) => c.pair)
    .map(() => '<th class="n">Narrow</th><th>Wide</th>')
    .join('')}</tr>`;

export const ringName = (r) =>
  `<span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1}<span class="wk">${['5', '10', '20'][r]} min</span>`;
