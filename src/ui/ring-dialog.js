import { app } from '../app.js';
import { lotsFor } from '../rules/lots.js';
import { rebuild } from '../scene/build.js';
import { DEF } from '../state/defaults.js';
import { save } from '../state/save.js';
import { attrHead, attrNote, profiles, zoneRows } from './attribute-table.js';
import { isoSvg, secSvg } from './section-svg.js';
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

// Ring rules rows. k is one key per ring, or a [narrow, wide] pair of keys that fills two columns per ring.
// glob rows are one value for the whole board.
export function dlgDefs() {
  const fx = app.S.swMode === 'fixed',
    pc = app.S.comMode === 'pct';
  return [
    [
      'Street wall',
      [
        { k: ['mN', 'mW'], l: 'Street wall multiple', st: 0.05 },
        ...(fx ? [{ k: ['swFN', 'swFW'], l: 'Fixed street wall, ft', st: 5 }] : []),
        { k: 'minWallR', l: 'Minimum street wall, ft', st: 5 },
      ],
    ],
    [
      'Height',
      [
        { k: ['capN', 'capW'], l: 'Cap, ft', st: 5 },
        { k: ['slopeN', 'slopeW'], l: 'Slope, ft up per ft back', st: 0.25 },
      ],
    ],
    [
      'Setback and rear yard',
      [
        { k: 'stepMinR', l: 'Smallest setback, ft', st: 1 },
        { k: 'rearR', l: 'Rear yard depth, ft', st: 5 },
        { k: 'rearFromR', l: 'Floors that fill the whole lot', st: 1, min: 1, max: fullLotMax },
      ],
    ],
    [
      'Floors and lots',
      [
        { k: pc ? 'comPct' : 'comFl', l: pc ? 'Commercial share, %' : 'Commercial floors', st: 1 },
        { k: 'minLotSF', l: 'Smallest lot per building, sq ft', st: 500 },
        { k: 'lotsMax', l: 'Most lots per building', st: 1 },
      ],
    ],
    [
      'Whole board',
      [
        { k: 'pts', l: 'Points available, 10 ft each', st: 1, glob: true },
        {
          k: 'slopeFrom',
          l: 'Slope starts at',
          opts: [
            ['built', 'The built street wall'],
            ['allowed', 'The allowed street wall'],
          ],
          glob: true,
        },
        {
          k: 'cornerRear',
          l: 'Corner buildings',
          opts: [
            ['std', 'Rear yard like any lot'],
            ['none', 'No rear yard'],
          ],
          glob: true,
        },
      ],
    ],
  ];
}

/** Most floors that can fill the whole lot: the ring's commercial floors, at least 1. No limit when commercial is a share. */
export const fullLotMax = (r) => (app.S.comMode === 'pct' ? null : Math.max(1, app.D.comFl[r] | 0));

export function dlgRows() {
  const ctl = (k, d, r) => {
    const v = r == null ? app.D[k] : app.D[k][r],
      dr = r == null ? '' : ` data-r="${r}"`,
      mx = typeof d.max === 'function' ? d.max(r) : d.max,
      lim = `min="${d.min ?? 0}"${mx != null ? ` max="${mx}"` : ''}`;
    return d.opts
      ? `<select data-d="${k}"${dr}>${d.opts.map(([a, l]) => `<option value="${a}"${a === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`
      : `<input type="number" inputmode="decimal" data-d="${k}"${dr} step="${d.st}" ${lim} value="${v}" aria-label="${d.l}${r == null ? '' : `, Ring ${r + 1}`}${Array.isArray(d.k) ? (k === d.k[0] ? ', narrow' : ', wide') : ''}">`;
  };
  $('rtb2').innerHTML = dlgDefs()
    .map(
      ([g, rows]) =>
        `<tr class="grp"><td colspan="7">${g}</td></tr>` +
        rows
          .map((d) => {
            const cells = d.glob
              ? `<td colspan="6" class="wide">${ctl(d.k, d)}</td>`
              : [0, 1, 2]
                  .map((r) =>
                    Array.isArray(d.k)
                      ? `<td>${ctl(d.k[0], d, r)}</td><td>${ctl(d.k[1], d, r)}</td>`
                      : `<td colspan="2" class="pair">${ctl(d.k, d, r)}</td>`,
                  )
                  .join('');
            return `<tr><td>${d.l}</td>${cells}</tr>`;
          })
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
      : Math.min(240 / (Wmax + Ld), 370 / topW),
    sv = (q, t, r) => (iso ? isoSvg(q, k, t, F(r), Wmax, Fm) : secSvg(q, k, t, false, 0, Wmax));
  $('ringSvg').innerHTML = P.map(
    (q, r) =>
      `<figure><figcaption><span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1} <span style="font-weight:500;color:var(--mute)">${['5', '10', '20'][r]} min walk</span></figcaption><div class="sub">Narrow street</div>${sv(q.n, topN, r)}<div class="sub">Wide street</div>${sv(q.w, topW, r)}</figure>`,
  ).join('');
  const f1 = (x) => Math.round(x),
    rows = [
      ['Street wall built, max / min', (p) => `${f1(p.swMax)} / ${f1(p.mw)}`],
      ['Setback at max wall', (p) => `${f1(p.A.d)}`],
      ['Tallest with points', (p) => `${f1(p.lim)}`],
    ];
  $('rattr').innerHTML = zoneRows(cfg, P, null);
  $('rattrN').textContent = attrNote(cfg, true);
  $('rtd2').innerHTML =
    `<tr class="grp"><td colspan="7">Result, ft</td></tr>` +
    rows
      .map(
        ([l, f]) =>
          `<tr class="der"><td>${l}</td>${P.map((q) => `<td>${f(q.n)}</td><td>${f(q.w)}</td>`).join('')}</tr>`,
      )
      .join('');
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
  $('rattr').parentElement.tHead.innerHTML = attrHead(false);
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
        if (k === 'rearFromR') {
          const mx = fullLotMax(+t.dataset.r);
          v = Math.max(1, Math.round(v));
          if (mx != null) v = Math.min(mx, v);
        }
      }
      if (t.dataset.r != null) app.D[k][+t.dataset.r] = v;
      else app.D[k] = v;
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
