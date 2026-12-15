import { app } from '../app.js';
import { resizeBoard } from '../layout/resize.js';
import { rebuild } from '../scene/build.js';
import { highlight } from '../scene/highlight.js';
import { SF } from '../state/catalog.js';
import { slopeOf } from '../rules/massing.js';
import { SITES } from '../state/defaults.js';
import { save } from '../state/save.js';
import { card } from './building-card.js';
import { SPEC, TABS, TAG } from './spec.js';
import { syncUI } from './sync.js';
import { $, clamp, fmt } from '../util.js';

export function tagH(s) {
  // the source tag, except values not sourced yet, which carry no tag
  const tg = s.t && s.t !== 'ph' ? TAG[s.t] : null;
  return tg || s.n ? `<div class="tag">${tg ? `<em class="${tg[0]}">${tg[1]}</em>` : ''}${s.n || ''}</div>` : '';
}

export function ctrlH(s, i) {
  if (s.mix)
    return `<div class="scroll"><table class="rt"><thead><tr><th>Type</th><th>Weight</th><th>Share</th><th>On board</th></tr></thead><tbody id="mixb"></tbody></table></div>`;
  if (s.note) return `<p class="note" style="margin:4px 0 6px">${s.note}</p>`;
  if (s.ring)
    return `<div class="scroll"><table class="rt"><thead><tr><th></th><th>Ring 1<br>5 min</th><th>Ring 2<br>10 min</th><th>Ring 3<br>20 min</th></tr></thead><tbody id="rtb"></tbody><tbody id="rtd"></tbody></table></div><p class="note" style="margin:4px 0 4px" id="rtn"></p>`;
  if (s.type === 'chk')
    return `<div class="row"><label for="c-${s.k}">${s.l}</label><input type="checkbox" id="c-${s.k}" data-i="${i}">${tagH(s)}</div>`;
  if (s.type === 'sel')
    return `<div class="row"><label for="c-${s.k}">${s.l}</label><select id="c-${s.k}" data-i="${i}">${s.opts.map((o) => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>${tagH(s)}</div>`;
  if (s.type === 'seg')
    return `<div class="row"><span>${s.l}</span><span></span><div class="seg" role="group" aria-label="${s.l}">${s.opts.map((o) => `<button data-i="${i}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>${tagH(s)}</div>`;
  return `<div class="row"><label for="n-${s.k}">${s.l}</label><span class="num"><input type="number" inputmode="decimal" id="n-${s.k}" data-i="${i}" min="${s.min}" max="${s.max}" step="${s.st}">${s.u}</span><input type="range" id="c-${s.k}" data-i="${i}" min="${s.min}" max="${s.max}" step="${s.st}" aria-label="${s.l}">${tagH(s)}</div>`;
}

/** Settings tabs and Display rows, all rendered once. Only the current tab shows. */
export function renderCtrls() {
  const panes = {};
  let tab = null,
    open = false;
  SPEC.forEach((s, i) => {
    if (s.h) {
      if (open) panes[tab] += '</section>';
      tab = s.tab;
      panes[tab] = panes[tab] || '';
      open = tab !== 'display';
      if (open)
        panes[tab] +=
          `<section class="psec" data-sec="${s.h}"${s.when ? ` data-when="${s.when}"` : ''}><h3>${s.h}</h3>`;
      return;
    }
    panes[tab] += ctrlH(s, i);
  });
  if (open) panes[tab] += '</section>';
  $('ptabs').innerHTML = TABS.map(
    ([k, l]) => `<button role="tab" data-tab="${k}" aria-controls="pane-${k}">${l}</button>`,
  ).join('');
  $('ctrls').innerHTML = TABS.map(
    ([k]) => `<div class="tabpane" id="pane-${k}" role="tabpanel" data-tab="${k}">${panes[k] || ''}</div>`,
  ).join('');
  $('dispCtrls').innerHTML = panes.display || '';
}

/** Shows the current tab, and sections that depend on a display switch. */
export function syncTabs() {
  if (!TABS.some(([k]) => k === app.S.ptab)) app.S.ptab = TABS[0][0];
  document.querySelectorAll('#ptabs [data-tab]').forEach((b) => {
    const on = b.dataset.tab === app.S.ptab;
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-selected', on);
  });
  document.querySelectorAll('#ctrls .tabpane').forEach((p) => (p.hidden = p.dataset.tab !== app.S.ptab));
  document.querySelectorAll('#ctrls [data-when]').forEach((sec) => (sec.hidden = !app.S[sec.dataset.when]));
}

export function mixRows() {
  const mb = $('mixb');
  if (!mb || mb.contains(document.activeElement)) return;
  const tot = SF.reduce((x, t) => x + Math.max(0, +app.S.mix[t[0]] || 0), 0);
  mb.innerHTML = SF.map(
    (t) =>
      `<tr><td><span class="sw" style="background:${t[2]};display:inline-block;vertical-align:-1px;margin-right:6px"></span>${t[1]}</td><td><input type="number" inputmode="decimal" data-m="${t[0]}" min="0" step="1" value="${app.S.mix[t[0]]}" aria-label="${t[1]} weight"></td><td>${tot ? Math.round((Math.max(0, +app.S.mix[t[0]] || 0) / tot) * 100) : 0}%</td><td>${fmt(app.boardSF[t[0]] || 0)}</td></tr>`,
  ).join('');
}

export function rtDefs() {
  const d = [
    ['mN', 'Narrow street multiple', 0.05],
    ['mW', 'Wide street multiple', 0.05],
  ];
  if (app.S.swMode === 'fixed')
    d.push(['swFN', 'Street wall, narrow street, ft', 5], ['swFW', 'Street wall, wide street, ft', 5]);
  d.push(
    [
      app.S.comMode === 'pct' ? 'comPct' : 'comFl',
      app.S.comMode === 'pct' ? 'Commercial share, %' : 'Commercial floors',
      1,
    ],
    ['minLotSF', 'Smallest lot per building, sq ft', 500],
    ['lotsMax', 'Most lots per building', 1],
    ['hold', 'Holdouts, %', 5],
  );
  return d;
}

export function ringRows() {
  const RH = rtDefs()
    .map(
      ([k, l, st]) =>
        `<tr><td>${l}</td>${[0, 1, 2].map((r) => `<td><input type="number" inputmode="decimal" data-a="${k}" data-r="${r}" step="${st}" min="0" value="${app.S[k][r]}" aria-label="${l}, Ring ${r + 1}"></td>`).join('')}</tr>`,
    )
    .join('');
  $('rtb').innerHTML = RH;
  $('rtn').innerHTML = `<span class="pill t-rule">your rule</span>multiples, caps, slopes and commercial floors.`;
}

export function ringDer() {
  const sw = (w, m) => Math.round(clamp(w, 60, 100) * m),
    aw = app.S.avenue >= 75,
    rows = [];
  if (app.S.swMode === 'mult')
    rows.push(
      ['Street wall, narrow', (r) => sw(app.S.street, app.S.mN[r]) + ' ft'],
      ['Street wall, wide', (r) => sw(app.S.avenue, aw ? app.S.mW[r] : app.S.mN[r]) + ' ft'],
    );
  rows.push(
    ['Cap, narrow / wide', (r) => `${app.S.capN[r]} / ${app.S.capW[r]}`],
    ['Slope, narrow / wide', (r) => `${+slopeOf(app.S, r, false).toFixed(2)} / ${+slopeOf(app.S, r, true).toFixed(2)}`],
  );
  $('rtd').innerHTML = rows
    .map(([l, f]) => `<tr class="der"><td>${l}</td>${[0, 1, 2].map((r) => `<td>${f(r)}</td>`).join('')}</tr>`)
    .join('');
}

export let ctr;

export function init1() {
  renderCtrls();
}

export function init2() {
  $('ptabs').onclick = (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    app.S.ptab = b.dataset.tab;
    syncTabs();
    $('pscroll').scrollTop = 0;
    save();
  };
  ctr = $('mods');
  ['input', 'change'].forEach((t) => $('mini').addEventListener(t, (e) => e.stopPropagation()));
  ctr.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.m) {
      const v = parseFloat(t.value);
      if (isNaN(v)) return;
      app.S.mix[t.dataset.m] = Math.max(0, v);
      rebuild();
      return;
    }
    if (t.dataset.a) {
      const v = parseFloat(t.value);
      if (isNaN(v)) return;
      app.S[t.dataset.a][+t.dataset.r] = Math.max(0, v);
      if (t.dataset.a === 'minLotSF' || t.dataset.a === 'lotsMax') app.S.groups = {};
      ringDer();
      rebuild();
      return;
    }
    const s = SPEC[+t.dataset.i];
    if (!s || !s.k) return;
    if (s.type === 'chk') app.S[s.k] = t.checked;
    else if (s.type === 'sel') {
      app.S[s.k] = t.value;
      if (s.k === 'site' && SITES[t.value]) {
        Object.assign(app.S, SITES[t.value]);
        app.S.groups = {};
      }
    } else {
      const v = parseFloat(t.value);
      if (isNaN(v)) return;
      if (s.k === 'secX' || s.k === 'secZ') {
        // The board resizes when the slider is let go or the number is entered (change, below), so
        // dragging the slider down and back up doesn't trim the layout on the way.
        const o = $((t.type === 'range' ? 'n-' : 'c-') + s.k);
        if (o) o.value = v;
        return;
      }
      app.S[s.k] = clamp(v, s.min, s.max * 4);
      if (['lotW', 'street', 'avenue'].includes(s.k)) app.S.site = 'custom';
      if (['lotW', 'blockLen', 'lotD'].includes(s.k)) app.S.groups = {};
    }
    syncUI(t.type === 'number' ? t : null);
    rebuild();
  });
  ctr.addEventListener('change', (e) => {
    const t = e.target,
      s = SPEC[+t.dataset.i];
    if (s && (s.k === 'secX' || s.k === 'secZ') && !t.dataset.a && !t.dataset.m) {
      const v = parseFloat(t.value);
      // whole sections, no more than the slider allows. The layout stays on the blocks that remain.
      if (!isNaN(v) && Math.round(clamp(v, s.min, s.max)) !== app.S[s.k]) {
        resizeBoard(s.k, Math.round(clamp(v, s.min, s.max)));
        app.sel = null;
        syncUI();
        rebuild();
      } else syncUI();
      return;
    }
    if (t.type === 'number' && !t.dataset.a) syncUI();
  });
  ctr.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    const s = SPEC[+b.dataset.i];
    app.S[s.k] = b.dataset.v;
    if (s.k === 'comMode' || s.k === 'swMode') ringRows();
    syncUI();
    rebuild();
  });
  $('scope').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    app.S.scope = b.dataset.s;
    app.sel = null;
    syncUI();
    if (app.S.isolate) rebuild();
    else {
      highlight();
      card();
    }
  };
  $('pal').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    app.S.paint = b.dataset.p;
    syncUI();
  };
}
