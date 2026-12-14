import { app } from '../app.js';
import { lotsFor } from '../rules/lots.js';
import { slopeOf } from '../rules/massing.js';
import { rebuild } from '../scene/build.js';
import { DEF } from '../state/defaults.js';
import { save } from '../state/save.js';
import { attrNote, profiles } from './attribute-table.js';
import { isoSvg, pairSvg } from './section-svg.js';
import { syncUI } from './sync.js';
import { $ } from '../util.js';

export const RK = [
  'mN',
  'mW',
  'swFN',
  'swFW',
  'minWallR',
  'capN',
  'capW',
  'stepMinR',
  'rearR',
  'rearFromR',
  'comFl',
  'comPct',
  'minLotSF',
  'lotsMax',
  'slopeFrom',
  'cornerRear',
  'pts',
  'ptsSetback',
  'swAlign',
];

export const jc = (v) => JSON.parse(JSON.stringify(v));

export function withD(fn) {
  const S0 = app.S;
  app.S = Object.assign({}, app.S, app.D);
  try {
    return fn();
  } finally {
    app.S = S0;
  }
}

// Ring rules inputs, laid out like the attribute table: one row per ring, one column per rule,
// in the attribute table's order. k is one key per ring, or a [narrow, wide] pair of keys that
// takes two columns under one heading. h is the column heading, l the input's spoken label. ro marks a
// read-only narrow and wide pair: the slope, which follows the multiples.
export function dlgCols() {
  const fx = app.S.swMode === 'fixed',
    pc = app.S.comMode === 'pct';
  return [
    { k: 'minLotSF', h: 'Smallest lot,<br>sq ft', l: 'Smallest lot per building, sq ft', st: 500 },
    { k: 'lotsMax', h: 'Most<br>lots', l: 'Most lots per building', st: 1 },
    { k: ['mN', 'mW'], h: 'Street wall multiple', l: 'Street wall multiple', st: 0.05 },
    ...(fx ? [{ k: ['swFN', 'swFW'], h: 'Fixed street wall, ft', l: 'Fixed street wall, ft', st: 5 }] : []),
    { k: 'minWallR', h: 'Min wall,<br>ft', l: 'Minimum street wall, ft', st: 5 },
    { k: ['capN', 'capW'], h: 'Cap, ft', l: 'Cap, ft', st: 5 },
    { ro: 'slope', h: 'Slope, ft up per ft back', l: 'Slope, ft up per ft back' },
    { k: 'stepMinR', h: 'Smallest<br>setback, ft', l: 'Smallest setback, ft', st: 1 },
    { k: 'rearR', h: 'Rear yard,<br>ft', l: 'Rear yard depth, ft', st: 5 },
    {
      k: 'rearFromR',
      h: 'Fills the<br>whole lot, floors',
      l: 'Floors that fill the whole lot',
      st: 1,
      min: 1,
      max: fullLotMax,
    },
    pc
      ? { k: 'comPct', h: 'Commercial<br>share, %', l: 'Commercial share, %', st: 1 }
      : { k: 'comFl', h: 'Commercial<br>floors', l: 'Commercial floors', st: 1 },
  ];
}

// One value for the whole board, under the table.
export const dlgGlob = () => [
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

/** Most floors that can fill the whole lot: the ring's commercial floors, at least 1. No limit when commercial is a share. */
export const fullLotMax = (r) => (app.S.comMode === 'pct' ? null : Math.max(1, app.D.comFl[r] | 0));

const RING = (r) =>
  `<span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1}<span class="wk">${['5', '10', '20'][r]} min</span>`;

/** The slope in the draft, ft up per ft back: twice the multiple. */
const slopeTxt = (r, wide) => String(+slopeOf(app.D, r, wide).toFixed(2));

/** The read-only slope cells follow the multiples as they are typed. */
function syncSlopes() {
  document.querySelectorAll('#rtb2 output[data-sl]').forEach((o) => {
    o.value = slopeTxt(+o.dataset.r, o.dataset.sl === 'w');
  });
}

/** Two heading rows: rule names, then Narrow and Wide under each pair. first is the first column's heading. */
const twoRowHead = (first, cols) =>
  `<tr><th rowspan="2">${first}</th>${cols.map((c) => (c.pair ? `<th colspan="2" class="grp">${c.h}</th>` : `<th rowspan="2">${c.h}</th>`)).join('')}</tr>` +
  `<tr class="nw">${cols
    .filter((c) => c.pair)
    .map(() => '<th class="n">Narrow</th><th>Wide</th>')
    .join('')}</tr>`;

export function dlgRows() {
  const ctl = (k, d, r) => {
    const v = r == null ? app.D[k] : app.D[k][r],
      dr = r == null ? '' : ` data-r="${r}"`,
      mx = typeof d.max === 'function' ? d.max(r) : d.max,
      lim = `min="${d.min ?? 0}"${mx != null ? ` max="${mx}"` : ''}`,
      id = r == null ? ` id="rg-${k}"` : '';
    return d.opts
      ? `<select data-d="${k}"${dr}${id}>${d.opts.map(([a, l]) => `<option value="${a}"${a === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`
      : `<input type="number" inputmode="decimal" data-d="${k}"${dr}${id} step="${d.st}" ${lim} value="${v}" aria-label="${d.l}${r == null ? '' : `, Ring ${r + 1}`}${Array.isArray(d.k) ? (k === d.k[0] ? ', narrow' : ', wide') : ''}">`;
  };
  const out = (d, r, w) =>
    `<output data-sl="${w ? 'w' : 'n'}" data-r="${r}" aria-label="${d.l}, Ring ${r + 1}, ${w ? 'wide' : 'narrow'}">${slopeTxt(r, w)}</output>`;
  const cols = dlgCols();
  $('rth2').innerHTML = twoRowHead(
    'Zone',
    cols.map((d) => ({ h: d.h, pair: Array.isArray(d.k) || !!d.ro })),
  );
  $('rtb2').innerHTML = [0, 1, 2]
    .map(
      (r) =>
        `<tr><td>${RING(r)}</td>${cols
          .map((d) =>
            d.ro
              ? `<td class="n ro">${out(d, r, false)}</td><td class="ro">${out(d, r, true)}</td>`
              : Array.isArray(d.k)
                ? `<td class="n">${ctl(d.k[0], d, r)}</td><td>${ctl(d.k[1], d, r)}</td>`
                : `<td>${ctl(d.k, d, r)}</td>`,
          )
          .join('')}</tr>`,
    )
    .join('');
  $('rglob').innerHTML = dlgGlob()
    .map((d) => `<label for="rg-${d.k}"><span>${d.l}</span>${ctl(d.k, d)}</label>`)
    .join('');
}

export function ringDraw() {
  if (!app.D) return;
  const iso = app.S.ringView === 'iso';
  document
    .querySelectorAll('#rview button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.rv === app.S.ringView));
  // the board settings with the draft on top
  const cfg = withD(() => app.S),
    P = profiles(cfg);
  const Wmax = Math.max(...P.map((q) => q.w.W), app.S.street),
    Ld = app.S.lotD,
    tp = (q) => Math.max(q.cap, app.S.pts > 0 ? q.cap + app.D.pts * 10 : 0),
    topN = Math.max(...P.map((q) => tp(q.n))),
    topW = Math.max(...P.map((q) => tp(q.w)));
  const F = (r) => Math.min(80, Math.max(20, lotsFor(app.S, r, app.D.minLotSF[r]) * app.S.lotW)),
    Fm = Math.max(F(0), F(1), F(2)),
    k = iso
      ? Math.min(220 / ((Wmax + Fm + Ld) * 0.866), 380 / (topW + (Ld + Wmax + Fm) * 0.5))
      : // side: a lot on each side of the widest street, about 340 px across, labels inside
        Math.min(318 / (2 * Ld + Wmax), 370 / topW),
    sv = (q, t, r) => (iso ? isoSvg(q, k, t, F(r), Wmax, Fm) : pairSvg(q, k, t, Wmax));
  $('ringSvg').innerHTML = P.map(
    (q, r) =>
      `<figure><figcaption><span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1} <span style="font-weight:500;color:var(--mute)">${['5', '10', '20'][r]} min walk</span></figcaption><div class="sub">Narrow street</div>${sv(q.n, topN, r)}<div class="sub">Wide street</div>${sv(q.w, topW, r)}</figure>`,
  ).join('');
  const f1 = (x) => Math.round(x),
    cols = [
      ['Street wall built,<br>max / min', (p) => `${f1(p.swMax)} / ${f1(p.mw)}`],
      ['Setback at<br>max wall', (p) => `${f1(p.A.d)}`],
      ['Tallest with<br>points', (p) => `${f1(p.lim)}`],
    ];
  $('rattrN').textContent = attrNote(cfg, true);
  $('rth3').innerHTML = twoRowHead('Zone', [
    { h: 'Lots<br>needed', pair: false },
    ...cols.map(([h]) => ({ h, pair: true })),
  ]);
  $('rtd2').innerHTML = P.map(
    (q, r) =>
      `<tr class="der"><td>${RING(r)}</td><td>${lotsFor(cfg, r, cfg.minLotSF[r])}</td>${cols.map(([, f]) => `<td class="n">${f(q.n)}</td><td>${f(q.w)}</td>`).join('')}</tr>`,
  ).join('');
  const c = RK.some((k) => JSON.stringify(app.D[k]) !== JSON.stringify(app.S[k]));
  $('rdOK').disabled = !c;
  $('rdState').textContent = c ? 'Draft, not on the board yet' : 'Same as the board';
}

export function openRD() {
  app.D = jc(Object.fromEntries(RK.map((k) => [k, app.S[k]])));
  $('ringDlg').hidden = false;
  $('ringBtn').setAttribute('aria-pressed', true);
  dlgRows();
  ringDraw();
}

export function closeRD() {
  app.D = null;
  $('ringDlg').hidden = true;
  $('ringBtn').setAttribute('aria-pressed', false);
}

export function init() {
  app.D = null;
  $('ringBtn').onclick = () => {
    if ($('ringDlg').hidden) openRD();
    else closeRD();
  };
  $('ringX').onclick = closeRD;
  $('rdCancel').onclick = closeRD;
  $('rdOK').onclick = () => {
    if (!app.D) return;
    const lots = ['minLotSF', 'lotsMax'].some((k) => JSON.stringify(app.D[k]) !== JSON.stringify(app.S[k]));
    RK.forEach((k) => (app.S[k] = jc(app.D[k])));
    if (lots) app.S.groups = {};
    closeRD();
    syncUI();
    rebuild();
  };
  $('rdDef').onclick = () => {
    RK.forEach((k) => (app.D[k] = jc(DEF[k])));
    dlgRows();
    ringDraw();
  };
  $('rdMult').onclick = () => {
    for (let r = 0; r < 3; r++) {
      app.D.capN[r] = Math.round(100 * app.D.mN[r]);
      app.D.capW[r] = Math.round(100 * app.D.mW[r]);
    }
    dlgRows();
    ringDraw();
  };
  $('rview').onclick = (e) => {
    const b = e.target.closest('[data-rv]');
    if (!b) return;
    app.S.ringView = b.dataset.rv;
    save();
    ringDraw();
  };
  {
    const rdIn = (e) => {
      const t = e.target,
        k = t.dataset.d;
      if (!k || !app.D) return;
      let v = t.value;
      if (t.tagName !== 'SELECT') {
        v = parseFloat(v);
        if (isNaN(v)) return;
        v = Math.max(0, v);
        if (k === 'rearFromR') {
          const mx = fullLotMax(+t.dataset.r);
          v = Math.max(1, Math.round(v));
          if (mx != null) v = Math.min(mx, v);
        }
      }
      if (t.dataset.r != null) app.D[k][+t.dataset.r] = v;
      else app.D[k] = v;
      if (k === 'mN' || k === 'mW') syncSlopes();
      // fewer commercial floors lowers the most floors that can fill the whole lot
      if (k === 'comFl' && e.type === 'change') {
        const r = +t.dataset.r,
          mx = fullLotMax(r);
        if (mx != null && app.D.rearFromR[r] > mx) app.D.rearFromR[r] = mx;
        dlgRows();
      }
      ringDraw();
    };
    $('ringDlg').addEventListener('input', rdIn);
    $('ringDlg').addEventListener('change', rdIn);
  }
}
