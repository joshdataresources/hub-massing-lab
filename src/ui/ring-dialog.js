import { app } from '../app.js';
import { prof } from '../rules/envelope.js';
import { lotsFor } from '../rules/lots.js';
import { rebuild } from '../scene/build.js';
import { DEF } from '../state/defaults.js';
import { save } from '../state/save.js';
import { isoSvg, secSvg } from './section-svg.js';
import { syncUI } from './sync.js';
import { $, fmt } from '../util.js';

export const RK = [
  'mN',
  'mW',
  'swFN',
  'swFW',
  'minWallR',
  'capN',
  'capW',
  'slopeN',
  'slopeW',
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

export function dlgDefs() {
  const fx = app.S.swMode === 'fixed',
    pc = app.S.comMode === 'pct';
  return [
    [
      'Street wall',
      [
        ['mN', 'Narrow street multiple', 0.05],
        ['mW', 'Wide street multiple', 0.05],
        ...(fx
          ? [
              ['swFN', 'Fixed wall, narrow, ft', 5],
              ['swFW', 'Fixed wall, wide, ft', 5],
            ]
          : []),
        ['minWallR', 'Minimum street wall, ft', 5],
      ],
    ],
    [
      'Height',
      [
        ['capN', 'Cap, narrow street, ft', 5],
        ['capW', 'Cap, wide street, ft', 5],
        ['slopeN', 'Slope, narrow, ft up per ft back', 0.25],
        ['slopeW', 'Slope, wide, ft up per ft back', 0.25],
      ],
    ],
    [
      'Setback and rear yard',
      [
        ['stepMinR', 'Smallest setback, ft', 1],
        ['rearR', 'Rear yard depth, ft', 5],
        [
          'rearFromR',
          'Building fills the whole lot up to',
          0,
          [
            ['g', 'Ground floor'],
            ['c', 'Commercial floors'],
          ],
        ],
      ],
    ],
    [
      'Floors and lots',
      [
        [pc ? 'comPct' : 'comFl', pc ? 'Commercial share, %' : 'Commercial floors', 1],
        ['minLotSF', 'Smallest lot per building, sq ft', 500],
        ['lotsMax', 'Most lots per building', 1],
      ],
    ],
    [
      'Whole board',
      [
        ['pts', 'Points available, 10 ft each', 1, null, 1],
        [
          'slopeFrom',
          'Slope starts at',
          0,
          [
            ['built', 'The built street wall'],
            ['allowed', 'The allowed street wall'],
          ],
          1,
        ],
        [
          'cornerRear',
          'Corner buildings',
          0,
          [
            ['std', 'Rear yard like any lot'],
            ['none', 'No rear yard'],
          ],
          1,
        ],
      ],
    ],
  ];
}

export function dlgRows() {
  const ctl = (k, st, opts, r) => {
    const v = r == null ? app.D[k] : app.D[k][r],
      dr = r == null ? '' : ` data-r="${r}"`;
    return opts
      ? `<select data-d="${k}"${dr}>${opts.map(([a, l]) => `<option value="${a}"${a === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`
      : `<input type="number" inputmode="decimal" data-d="${k}"${dr} step="${st}" min="0" value="${v}">`;
  };
  $('rtb2').innerHTML = dlgDefs()
    .map(
      ([g, rows]) =>
        `<tr class="grp"><td colspan="4">${g}</td></tr>` +
        rows
          .map(
            ([k, l, st, opts, glob]) =>
              `<tr><td>${l}</td>${glob ? `<td colspan="3" class="wide">${ctl(k, st, opts)}</td>` : [0, 1, 2].map((r) => `<td>${ctl(k, st, opts, r)}</td>`).join('')}</tr>`,
          )
          .join(''),
    )
    .join('');
}

export function ringDraw() {
  if (!app.D) return;
  const iso = app.S.ringView === 'iso';
  document
    .querySelectorAll('#rview button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.rv === app.S.ringView));
  const P = withD(() =>
    [0, 1, 2].map((r) => ({
      n: prof(app.S, r, false),
      w: prof(app.S, r, true),
    })),
  );
  const Wmax = Math.max(...P.map((q) => q.w.W), app.S.street),
    Ld = app.S.lotD,
    tp = (q) => Math.max(q.cap, app.S.pts > 0 ? q.cap + app.D.pts * 10 : 0),
    topN = Math.max(...P.map((q) => tp(q.n))),
    topW = Math.max(...P.map((q) => tp(q.w)));
  const F = (r) => Math.min(80, Math.max(20, lotsFor(app.S, r, app.D.minLotSF[r]) * app.S.lotW)),
    Fm = Math.max(F(0), F(1), F(2)),
    k = iso
      ? Math.min(220 / ((Wmax + Fm + Ld) * 0.866), 380 / (topW + (Ld + Wmax + Fm) * 0.5))
      : Math.min(240 / (Wmax + Ld), 370 / topW),
    sv = (q, t, r) => (iso ? isoSvg(q, k, t, F(r), Wmax, Fm) : secSvg(q, k, t, false, 0, Wmax));
  $('ringSvg').innerHTML = P.map(
    (q, r) =>
      `<figure><figcaption><span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1} <span style="font-weight:500;color:var(--mute)">${['5', '10', '20'][r]} min walk</span></figcaption><div class="sub">Narrow street</div>${sv(q.n, topN, r)}<div class="sub">Wide street</div>${sv(q.w, topW, r)}</figure>`,
  ).join('');
  const f1 = (x) => Math.round(x),
    rows = [
      ['Street wall built, max / min', (q) => `${f1(q.n.swMax)} / ${f1(q.n.mw)} · ${f1(q.w.swMax)} / ${f1(q.w.mw)}`],
      ['Setback at max wall, narrow · wide', (q) => `${f1(q.n.A.d)} · ${f1(q.w.A.d)}`],
      ['Tallest with points, narrow · wide', (q) => `${f1(q.n.lim)} · ${f1(q.w.lim)}`],
    ];
  {
    const n0 = (x) => Math.round(x),
      pc = app.S.comMode === 'pct';
    $('rattr').innerHTML = P.map(
      (q, r) =>
        `<tr><td><span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1}</td><td>${fmt(app.D.minLotSF[r])}</td><td>${lotsFor(app.S, r, app.D.minLotSF[r])}</td><td>${n0(q.n.swMax)} / ${n0(q.w.swMax)}</td><td>${n0(app.D.minWallR[r])}</td><td>${n0(q.n.cap)} / ${n0(q.w.cap)}</td><td>${q.n.sl}:1 / ${q.w.sl}:1</td><td>${n0(app.D.stepMinR[r])}</td><td>${n0(q.n.rear)}</td><td>${app.D.rearFromR[r] === 'c' ? 'Commercial' : 'Ground floor'}</td><td>${pc ? app.D.comPct[r] + '%' : app.D.comFl[r]}</td><td>+${n0(app.D.pts * 10)}</td></tr>`,
    ).join('');
    $('rattrN').textContent =
      `Heights, walls and yards in ft. Lots needed uses ${app.S.lotW} by ${app.S.lotD} ft lots, rounded up. Narrow street ${app.S.street} ft, wide street ${Math.max(app.S.avenue, 75)} ft. Draft values until you press Submit.`;
  }
  $('rtd2').innerHTML =
    `<tr class="grp"><td colspan="4">Result, ft</td></tr>` +
    rows.map(([l, f]) => `<tr class="der"><td>${l}</td>${P.map((q) => `<td>${f(q)}</td>`).join('')}</tr>`).join('');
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
      app.D.slopeN[r] = +(2 * app.D.mN[r]).toFixed(2);
      app.D.slopeW[r] = +(2 * app.D.mW[r]).toFixed(2);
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
      }
      if (t.dataset.r != null) app.D[k][+t.dataset.r] = v;
      else app.D[k] = v;
      ringDraw();
    };
    $('ringDlg').addEventListener('input', rdIn);
    $('ringDlg').addEventListener('change', rdIn);
  }
}
