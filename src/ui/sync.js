import { app } from '../app.js';
import { RLOTS } from '../state/derived.js';
import { cfgCtl } from '../scene/controls.js';
import { AREA, SHARES, ZCOL, ZN } from '../state/catalog.js';
import { ringDer, ringRows, syncTabs } from './rules-module.js';
import { SPEC } from './spec.js';
import { $, fmt } from '../util.js';

export function syncUI(skip) {
  SPEC.forEach((s) => {
    if (!s.k) return;
    const c = $('c-' + s.k);
    if (s.type === 'chk') {
      c.checked = !!app.S[s.k];
      return;
    }
    if (s.type === 'sel') {
      c.value = app.S[s.k];
      return;
    }
    if (s.type === 'seg') {
      document
        .querySelectorAll(`#ctrls button[data-i="${SPEC.indexOf(s)}"]`)
        .forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === app.S[s.k]));
      return;
    }
    c.value = app.S[s.k];
    c.style.setProperty('--p', ((app.S[s.k] - s.min) / (s.max - s.min)) * 100 + '%');
    const n = $('n-' + s.k);
    if (n !== skip) n.value = app.S[s.k];
  });
  document.querySelectorAll('#tools button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === app.S.tool));
  document
    .querySelectorAll('#scope button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === app.S.scope));
  syncTabs();
  $('pal').hidden = app.S.tool !== 'zone';
  document.querySelectorAll('[data-rt]').forEach((b) => {
    const v = b.dataset.rt;
    b.setAttribute(
      'aria-pressed',
      v === 'one'
        ? app.oneMode && app.S.tool === 'custom' && !app.featMode
        : v === 'block'
          ? app.blockMode && app.S.tool === 'custom'
          : v === 'station'
            ? app.S.tool === 'stn' ||
              !!app.streetMode ||
              (app.featMode && app.S.tool === 'custom') ||
              (app.S.tool === 'zone' && app.parkMode)
            : v === 'street'
              ? app.S.tool === 'street' && !app.streetMode
              : v === 'zone'
                ? app.S.tool === 'zone' && !app.parkMode
                : app.S.tool === v,
    );
  });
  $('rpickW').hidden = app.S.tool !== 'custom';
  $('stnOpts').hidden = !(app.S.tool === 'stn' || (app.featMode && app.S.tool === 'custom'));
  $('stnOpts')
    .querySelectorAll('[data-so]')
    .forEach((b) =>
      b.setAttribute(
        'aria-pressed',
        (app.featMode && app.S.tool === 'custom' && b.dataset.so === app.S.addType) || app.streetMode === b.dataset.so,
      ),
    );
  $('tpickW').hidden = !(app.oneMode && app.S.tool === 'custom' && !app.featMode);
  $('ringWarn').hidden = !app.ringWarn;
  const isA = !!AREA[app.S.addType];
  $('shareW').hidden = !(isA && app.oneMode && app.S.tool === 'custom');
  $('rpickW').hidden = app.S.tool !== 'custom' || (app.oneMode && (isA || app.S.addType === 'vac'));
  $('sharePick').innerHTML = SHARES.map(
    ([v, l]) => `<button data-sh="${v}" aria-pressed="${app.S.areaShare === v}">${l}</button>`,
  ).join('');
  $('tpick').innerHTML = [
    ['mixed', 'Mixed use'],
    ['res', 'Residential'],
    ['office', 'Office'],
    ['mfg', 'Manufacturing'],
    ['hold', 'Holdout'],
    ['ind', 'Industrial'],
  ]
    .map(([v, l]) => `<button data-at="${v}" aria-pressed="${app.S.addType === v}">${l}</button>`)
    .join('');
  $('tpickN').textContent =
    app.S.addType === 'vac'
      ? 'Tap a building to clear it to vacant lots. Works in any zone.'
      : app.S.addType === 'park'
        ? 'Tap a block to lay a park across this share of it, street to street. Tap a park again to remove it.'
        : app.S.addType === 'ind'
          ? 'Tap a block to put industrial sheds across this share of it. Allowed in Ring 3. In Ring 1 or 2 it is marked as a variance. Context only, no zoning rules yet. Tap it again to remove it.'
          : app.S.addType === 'mfg'
            ? 'Manufacturing is allowed in Ring 3. Anywhere else it is placed as a variance.'
            : app.S.addType === 'hold'
              ? 'A holdout keeps an existing 2 to 3 story building that does not redevelop.'
              : '';
  // The Block tool can also make a whole block Existing: row houses outside the rings.
  const bm = app.blockMode && app.S.tool === 'custom';
  $('rpickT').textContent = bm ? 'Zone for the block' : 'Ring for the block';
  $('rpick').innerHTML = [
    ['auto', 'Walk time'],
    ['r1', 'Ring 1'],
    ['r2', 'Ring 2'],
    ['r3', 'Ring 3'],
    ...(bm ? [['ex', 'Existing']] : []),
  ]
    .map(
      ([v, l]) =>
        `<button data-rp="${v}" aria-pressed="${app.S.addRing === v}">${v === 'auto' ? '' : `<span class="sw" style="background:var(${v === 'ex' ? '--row' : `--z${v[1]}`})"></span>`}${l}</button>`,
    )
    .join('');
  const am = ['inspect', 'zone', 'street', 'custom', 'stn'].includes(app.S.tool);
  $('inspW').hidden = app.S.tool !== 'inspect';
  $('addTitle').textContent =
    app.S.tool === 'inspect'
      ? 'Inspect'
      : app.S.tool === 'zone'
        ? 'Zones'
        : app.S.tool === 'street' && !app.streetMode
          ? 'Streets'
          : app.S.tool === 'stn' || app.streetMode || app.featMode
            ? 'Features'
            : app.blockMode
              ? 'Block'
              : app.oneMode
                ? 'Building'
                : 'Add to the board';
  $('addMode').hidden = !am;
  if (am) $('addPop').hidden = app.popFold && !app.ringWarn && !app.pendPlace;
  if (!am) app.popFold = false;
  $('addNote').textContent =
    app.featMode && app.S.tool === 'custom'
      ? app.S.addType === 'vac'
        ? 'Vacant lot: tap a building to clear it to empty lots. Works in any zone.'
        : 'Park: pick how much of the block it takes, then tap a block. Tap a park again to remove it. Works in any zone.'
      : app.oneMode && app.S.tool === 'custom' && AREA[app.S.addType]
        ? 'Pick how much of the block it takes, then tap a block. It replaces the lots it covers.'
        : app.blockMode && app.S.tool === 'custom'
          ? 'Tap a block to build it out with the ring rules: a full row of buildings on every frontage. Pick Walk time to let the hub center set the ring, or pick a ring for the block. Pick Existing for a block of row houses outside the rings.'
          : app.oneMode && app.S.tool === 'custom'
            ? `Tap any lot to place one mixed-use building. Its smallest lot is ${fmt(app.S.minLotSF[0])} sq ft in Ring 1 (${RLOTS.r1} lots), ${fmt(app.S.minLotSF[1])} in Ring 2 (${RLOTS.r2}) and ${fmt(app.S.minLotSF[2])} in Ring 3 (${RLOTS.r3}). Change these in Ring rules. Pick Walk time to let the hub center set the ring, or pick a ring for the block. Tapping a full block clears it first.`
            : app.S.tool === 'street' && app.streetMode
              ? app.streetMode === 'rail'
                ? 'Tap an avenue or street to run an elevated rail line along it. Drag the line to move it, or drag its ends to change its length. Tap it again to remove it. The structure is schematic.'
                : `Tap an avenue or street to run an elevated highway along it. It widens that street to at least ${app.S.hwyW} ft. Drag it to move it, or drag its ends to change its length. Tap it again to remove it.`
              : {
                  inspect:
                    'Pick what a tap selects. The selection is isolated, zoomed in and measured. Tap a street to show everything again.',
                  stn: 'Add a station, an elevated rail line or highway, a park or a vacant lot. Rules next to elevated structures do not change yet.',
                  zone: 'Pick a zone, then tap a block to convert it. Drag to move the view.',
                  street: 'Tap a street to switch it between narrow and wide.',
                  custom:
                    'Tap any block to empty it. Its lots turn blue. Tap a blue lot to place a building, or tap a building to change it.',
                }[app.S.tool] || '';
  $('eyeBtn').setAttribute('aria-pressed', app.S.tool === 'eye');
  $('add').setAttribute('aria-pressed', am);
  if (app.S.paint === 'park' || app.S.paint === 'ind') app.S.paint = 'r1';
  $('pal').innerHTML = [...Object.keys(ZN).filter((q) => q !== 'park' && q !== 'ind'), 'vac']
    .map(
      (q) =>
        `<button data-p="${q}" aria-pressed="${q === app.S.paint}"><span class="sw" style="background:var(${q === 'vac' ? '--block' : ZCOL[q]});${q === 'vac' ? 'outline:1.5px dashed var(--brand);outline-offset:-2px' : ''}"></span>${q === 'vac' ? 'Vacant lots' : ZN[q][0]}</button>`,
    )
    .join('');
  $('hint').textContent = {
    inspect:
      'Tap a building, row or block, or a train line or highway. Drag the Station and Hub center pins to move them.',
    view: 'Drag to move the view. Pick Inspect or another tool to work on the board.',
    zone: 'Pick a zone, then tap a block to convert it. Drag to move the view.',
    street: app.streetMode
      ? 'Tap a street to add a line. Drag a line to move it. Tap it again to remove it.'
      : 'Tap a street to switch it between narrow and wide.',
    station: 'Drag the Station pin, or press and drag anywhere on the board. Right-drag or two fingers to orbit.',
    eye: 'Tap a street to stand in it at eye level. Drag to look around. Pick another tool to go back.',
  }[app.S.tool];
  if (!$('rtb').contains(document.activeElement)) ringRows();
  ringDer();
  cfgCtl();
}
