/* The rest of the prototype script, still to be split into modules. */
import THREE from './three-global.js';
import { app } from './app.js';
import { layout } from './layout/grid.js';
import { blockHasEmpty, emptyBlock, fillBlock, isE, moveBy, readGroups, setBo, setLots } from './layout/groups.js';
import { autoZones, centerXY, ringOf } from './layout/hub.js';
import { areaAt, blockAt, isEmptyLot, lotAt, nearStreet } from './layout/lookup.js';
import { areaSnap } from './rules/areas.js';
import { prof } from './rules/envelope.js';
import { RLOTS, lotsFor } from './rules/lots.js';
import { build, focusSel, rebuild } from './scene/build.js';
import { fitView, streetView, useCam, zoomBy } from './scene/cameras.js';
import { cfgCtl } from './scene/controls.js';
import { highlight } from './scene/highlight.js';
import { readColors } from './scene/materials.js';
import { renderDims, renderTags } from './scene/overlays.js';
import { ocam, pcam, renderer } from './scene/renderer.js';
import { AREA, FN, SF, SFN, SHARES, TYPES, ZCOL, ZN } from './state/catalog.js';
import { DEF, SITES } from './state/defaults.js';
import { save } from './state/save.js';
import { ghosting, selList } from './state/selection.js';
import { $, clamp, copy, fmt } from './util.js';

export const TICO = {
  orbit: `<path d="M12 4a8 8 0 1 0 8 8"/><path d="M20 4v8h-8"/>`,
  pan: `<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>`,
  iso: `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>`,
  persp: `<path d="M3 20L9 6h6l6 14z"/><path d="M6 13h12"/>`,
};

export const tbtn = (k, l, t) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TICO[k]}</svg><span>${l}</span>`;

export const blockName = (i, k) => `Block ${i + 1} across, ${k + 1} down`;

export const median = (a) => {
  const s = a.slice().sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

export function statsHTML(list, lotArea) {
  const nb = list.filter((b) => b.swA),
    hold = list.filter((b) => b.type === 'hold').length,
    gfa = list.reduce((a, b) => a + (b.gfa || 0), 0),
    hs = nb.map((b) => b.Hall),
    sw = nb.map((b) => b.swBuilt);
  const sf = nb.reduce((a, b) => a + b.storefronts, 0),
    up = nb.reduce((a, b) => a + b.upperCom, 0),
    small = nb.filter((b) => b.small).length,
    tw = nb.filter((b) => b.tH).length;
  return `<dl><dt>Buildings</dt><dd>${nb.length} new, ${hold} holdouts${list.some((b) => b.type === 'exist') ? `, ${list.filter((b) => b.type === 'exist').length} existing` : ''}</dd>
 ${nb.length ? `<dt>Height</dt><dd>${fmt(Math.min(...hs))} to ${fmt(Math.max(...hs))} ft, median ${fmt(median(hs))} ft</dd><dt>Street wall</dt><dd>${fmt(Math.min(...sw))} to ${fmt(Math.max(...sw))} ft built</dd>` : ''}
 ${tw ? `<dt>Towers</dt><dd>${tw}</dd>` : ''}
 <dt>Storefronts</dt><dd>${sf} on the ground floor${up ? `, ${up} commercial units above` : ''}</dd>
 ${app.S.minAreaUp > 0 && nb.length ? `<dt>Small sites</dt><dd>${small} of ${nb.length} stop at the street wall</dd>` : ''}
 <dt>Floor area</dt><dd>${fmt(gfa)} sq ft${lotArea ? `, FAR ${(gfa / lotArea).toFixed(1)}` : ''}</dd></dl>${mixHTML(nb)}`;
}

export function mixHTML(nb) {
  const c = {};
  nb.forEach((b) => (b.sfTypes || []).forEach((t) => (c[t] = (c[t] || 0) + 1)));
  const tot = Object.values(c).reduce((a, v) => a + v, 0);
  if (!tot) return '';
  const ts = SF.filter((t) => c[t[0]]);
  return `<div class="sfbar" role="img" aria-label="Storefront mix">${ts.map((t) => `<i style="width:${(c[t[0]] / tot) * 100}%;background:${t[2]}"></i>`).join('')}</div><div class="sflist">${ts.map((t) => `<span><span class="sw" style="background:${t[2]}"></span>${t[1]} ${c[t[0]]}</span>`).join('')}</div>`;
}

export function oppKey(i, k, f) {
  const t = f === 0 ? [i - 1, k, 1] : f === 1 ? [i + 1, k, 0] : f === 2 ? [i, k - 1, 3] : [i, k + 1, 2];
  return t[0] >= 0 && t[0] < app.G.nbx && t[1] >= 0 && t[1] < app.G.nbz ? t.join(',') : null;
}

export function sideStats(list) {
  const nb = list.filter((b) => b.swA);
  if (nb.length)
    return {
      sw: median(nb.map((b) => b.swBuilt)),
      H: median(nb.map((b) => b.H)),
      d: median(nb.map((b) => (b.nf > b.np ? b.d : 0))),
    };
  const h = list.filter((b) => b.H);
  return h.length
    ? {
        sw: median(h.map((b) => b.H)),
        H: median(h.map((b) => b.H)),
        d: 0,
      }
    : null;
}

export function sectionHTML(W, Lt, Rt) {
  const dep = 70,
    base = W >= 75 ? 0.41 : 0.53,
    maxH = Math.max(Lt ? Lt.H : 0, Rt ? Rt.H : 0, 40),
    s = 200 / maxH,
    ww = (W + 2 * dep) * s,
    vw = Math.max(ww + 40, 300),
    ox = (vw - ww) / 2,
    gy = 232,
    xl = ox + dep * s,
    xr = ox + (dep + W) * s,
    tod = base * W;
  const side = (o, xs, g) => {
    if (!o)
      return `<text x="${xs + (g * dep * s) / 2}" y="${gy - 8}" text-anchor="middle" font-size="13" fill="currentColor" opacity=".6">no row</text>`;
    const xf = xs + g * dep * s,
      xd = xs + g * o.d * s;
    return `<path d="M${xf},${gy}L${xs},${gy}L${xs},${gy - o.sw * s}L${xd},${gy - o.sw * s}L${xd},${gy - o.H * s}L${xf},${gy - o.H * s}Z" fill="#a3a3a3" stroke="#0a0a0a"/><text x="${xs + (g * dep * s) / 2}" y="${gy - (o.sw * s) / 2 + 5}" text-anchor="middle" font-size="13" font-weight="600" fill="#141414">${fmt(o.sw)}</text><text x="${(xd + xf) / 2}" y="${gy - o.H * s - 5}" text-anchor="middle" font-size="13" fill="currentColor">${fmt(o.H)} ft</text>`;
  };
  const walls = [Lt, Rt].filter(Boolean),
    ratio = walls.length ? walls.reduce((a, o) => a + o.sw, 0) / walls.length / W : 0;
  return `<div class="sec"><svg viewBox="0 0 ${vw} 256" role="img" aria-label="Street section to scale"><line x1="${ox}" y1="${gy}" x2="${ox + ww}" y2="${gy}" stroke="currentColor"/>${side(Lt, xl, -1)}${side(Rt, xr, 1)}
 <line x1="${ox}" y1="${gy - tod * s}" x2="${ox + ww}" y2="${gy - tod * s}" stroke="#60a5fa" stroke-width="2" stroke-dasharray="5 4"/><text x="${xl + (xr - xl) / 2}" y="${gy + 18}" text-anchor="middle" font-size="13" fill="currentColor">${W} ft</text></svg>
 <p class="note" style="margin:6px 0 0">Section to scale, median buildings on each side. Street wall ÷ street width: <b>${ratio.toFixed(2)}</b>. Blue dashed line: today's median, ${base} × ${W} ft = ${fmt(tod)} ft, from your baseline (${W >= 75 ? 'wide' : 'narrow'} streets).</p></div>`;
}

export function card() {
  const toMini = !!app.sel && (app.S.tool === 'inspect' || app.S.tool === 'custom');
  $('mini').hidden = !toMini;
  $('card').hidden = toMini || app.S.tool === 'inspect' || app.S.tool === 'custom';
  const el = toMini ? $('mbody') : $('card');
  if (app.sel && app.sel.kind === 'station') {
    const q = app.S.stations[app.sel.idx];
    if (!q) {
      app.sel = null;
      return card();
    }
    el.innerHTML = `<h3>Station ${app.sel.idx + 1}</h3><p class="where">Drag the pin to move it. It snaps to the nearest intersection. ${app.S.stations.length > 1 ? `There are ${app.S.stations.length} stations. The hub center sits between them unless you moved it.` : ''}</p><label class="chk"><input type="checkbox" id="rf" ${app.S.ringFollow ? 'checked' : ''}>Rings follow the pins</label>${app.S.stations.length > 1 ? '<div class="btns"><button class="btn" id="rmst">Remove this station</button></div>' : ''}`;
    $('rf').onchange = (e) => {
      app.S.ringFollow = e.target.checked;
      save();
    };
    if ($('rmst'))
      $('rmst').onclick = () => {
        app.S.stations.splice(app.sel.idx, 1);
        app.sel = null;
        if (app.S.ringFollow && app.S.centerAuto) autoZones('follow');
        rebuild();
      };
    return;
  }
  if (app.sel && app.sel.kind === 'center') {
    el.innerHTML = `<h3>Hub center</h3><p class="where">Walking rings are measured from this point. ${app.S.centerAuto ? `It sits at the midpoint of ${app.S.stations.length > 1 ? 'the stations' : 'the station'}.` : 'You placed it by hand.'}</p><label class="chk"><input type="checkbox" id="rf" ${app.S.ringFollow ? 'checked' : ''}>Rings follow the pins</label><div class="btns"><button class="btn" id="ctr">Reset to the stations</button><button class="btn" id="redraw">Redraw rings now</button></div><p class="note">Redrawing keeps parks and industrial blocks and repaints every other block.</p>`;
    $('rf').onchange = (e) => {
      app.S.ringFollow = e.target.checked;
      save();
    };
    $('ctr').onclick = () => {
      app.S.centerAuto = true;
      app.S.center = null;
      if (app.S.ringFollow) autoZones('follow');
      rebuild();
    };
    $('redraw').onclick = () => {
      autoZones(true);
      rebuild();
    };
    return;
  }
  if (app.sel && app.sel.kind === 'lot') {
    const avail = app.sel.gStart + app.sel.gSize - app.sel.lot,
      z = ZN[app.S.zones[app.sel.k * app.G.nbx + app.sel.i]],
      r = {
        r1: 0,
        r2: 1,
        r3: 2,
      }[app.S.zones[app.sel.k * app.G.nbx + app.sel.i]];
    app.sel.ntake = clamp(app.sel.ntake, 1, avail);
    el.innerHTML = `<h3>Empty lot</h3><p class="where">${blockName(app.sel.i, app.sel.k)}, ${z[0]}. ${avail} empty lot${avail > 1 ? 's' : ''} from here along the street, ${fmt(app.sel.uw)} ft each.</p><div class="crow"><label for="nty">Build</label><select id="nty">${typeOpts(r, 'mixed').replace(/<option value="empty"[^>]*>[^<]*<\/option>/, '')}</select></div><div class="crow frow"><span>Lots</span><span class="step"><button id="nm" aria-label="One lot fewer">−</button><span>${app.sel.ntake} ${app.sel.ntake > 1 ? 'lots' : 'lot'}, ${fmt(app.sel.ntake * app.sel.uw)} ft</span><button id="np" aria-label="One lot more">+</button></span></div><div class="btns"><button class="btn primary" id="nb">Build here</button></div>`;
    $('nm').onclick = () => {
      app.sel.ntake = Math.max(1, app.sel.ntake - 1);
      card();
      highlight();
    };
    $('np').onclick = () => {
      app.sel.ntake = Math.min(avail, app.sel.ntake + 1);
      card();
      highlight();
    };
    $('nb').onclick = () => buildOnLot($('nty').value);
    return;
  }
  if (app.S.tool === 'eye') {
    if (!app.eye) {
      el.innerHTML = `<h3>Street view</h3><p class="where" style="margin:2px 0 0">Tap any street or avenue to stand in the middle of it at eye level.</p>`;
      return;
    }
    const Lb = app.eye.L ? app.B.filter((b) => b.fk === app.eye.L) : [],
      Rb = app.eye.R ? app.B.filter((b) => b.fk === app.eye.R) : [];
    el.innerHTML = `<h3>On a ${app.eye.W} ft ${app.eye.W >= 75 ? 'wide' : 'narrow'} ${app.eye.name}</h3><p class="where">The two rows facing each other here. Drag to look around.</p>${sectionHTML(app.eye.W, Lb.length ? sideStats(Lb) : null, Rb.length ? sideStats(Rb) : null)}`;
    return;
  }
  if (app.S.tool === 'station') {
    el.innerHTML = `<h3>Station</h3><p class="where">Drag the station, or tap an intersection. It snaps to the nearest one. Rings are walking time along the street grid to each block centre at ${app.S.walk} mph.</p><label class="chk"><input type="checkbox" id="rf" ${app.S.ringFollow ? 'checked' : ''}>Rings follow the station</label><div class="btns" style="margin-top:6px"><button class="btn" id="redraw">Redraw rings now</button></div><p class="note">Redrawing keeps parks and industrial blocks and repaints every other block, so hand-painted rings are replaced.</p>`;
    $('redraw').onclick = () => {
      autoZones(true);
      rebuild();
    };
    $('rf').onchange = (e) => {
      app.S.ringFollow = e.target.checked;
      save();
    };
    return;
  }
  if (app.S.tool === 'street' && app.streetMode) {
    el.innerHTML = `<h3>${app.streetMode === 'rail' ? 'Elevated rail' : 'Elevated highway'}</h3><p class="where">Tap an avenue or street to add or remove it. The structure is schematic, and its heights are test values under Lots and streets. Zoning next to it does not change yet.</p>`;
    return;
  }
  if (app.S.tool === 'street') {
    el.innerHTML = `<h3>Streets</h3><p class="where">Tap a street to switch it between narrow (${app.S.street} ft) and wide (${app.S.avenue} ft). Wide means 75 ft or more, so it gets the wide street multiple and dashed lanes.</p>`;
    return;
  }
  if (app.sel && app.sel.kind === 'blk') {
    const { i, k } = app.sel,
      z = app.S.zones[k * app.G.nbx + i],
      bs = app.B.filter((b) => b.i === i && b.k === k);
    el.innerHTML = `<h3>${ZN[z][0]}, ${ZN[z][1]}</h3><p class="where">${blockName(i, k)}. ${fmt(app.G.L)} × ${fmt(app.G.D)} ft</p>
  <dl><dt>Avenues</dt><dd>${app.G.aw[i]} ft west, ${app.G.aw[i + 1]} ft east</dd><dt>Streets</dt><dd>${app.G.sw[k]} ft north, ${app.G.sw[k + 1]} ft south</dd></dl>
  ${z[0] === 'r' || z === 'ex' ? statsHTML(bs, app.G.L * app.G.D) : ''}
  <div class="chips">${Object.keys(ZN)
    .filter((q) => (q !== 'park' && q !== 'ind') || q === z)
    .map(
      (q) =>
        `<button data-z="${q}" aria-pressed="${q === z}"><span class="sw" style="background:var(${ZCOL[q]})"></span>${ZN[q][0]}</button>`,
    )
    .join('')}</div>`;
    if (z[0] === 'r') {
      el.insertAdjacentHTML(
        'beforeend',
        `<div class="btns"><button class="btn" id="bempty">Start this block empty</button>${blockHasEmpty(i, k) ? '<button class="btn" id="bfill">Refill with ring rules</button>' : ''}</div><p class="note">Empty lots show in blue. Tap one to place a building.</p>`,
      );
      $('bempty').onclick = () => {
        emptyBlock(i, k);
        rebuild();
      };
      if ($('bfill'))
        $('bfill').onclick = () => {
          fillBlock(i, k);
          rebuild();
        };
    }
    el.querySelectorAll('[data-z]').forEach(
      (x) =>
        (x.onclick = () => {
          app.S.zones[k * app.G.nbx + i] = x.dataset.z;
          fillBlock(i, k);
          app.S.areas = (app.S.areas || []).filter((a) => a.i !== i || a.k !== k);
          rebuild();
        }),
    );
    return;
  }
  if (app.sel && app.sel.kind === 'row') {
    const bs = selList(),
      F = bs[0] && bs[0].face;
    if (!F) {
      app.sel = null;
      return card();
    }
    const z = ZN[app.S.zones[app.sel.k * app.G.nbx + app.sel.i]];
    const op = oppKey(app.sel.i, app.sel.k, F.f),
      ol = op ? app.B.filter((b) => b.fk === op) : [];
    el.innerHTML = `<h3>${FN[F.f]}</h3><p class="where">${blockName(app.sel.i, app.sel.k)}, ${z[0]}. ${fmt(F.len)} ft of frontage on a ${F.W} ft ${F.W >= 75 ? 'wide' : 'narrow'} street</p>${statsHTML(bs, F.len * app.S.lotD)}${sectionHTML(F.W, ol.length ? sideStats(ol) : null, sideStats(bs))}`;
    return;
  }
  const list = selList(),
    b = app.sel && app.sel.kind !== 'row' ? list[0] : null;
  if (!b) {
    el.innerHTML = `<h3>Nothing selected</h3><p class="where" style="margin:2px 0 0">${app.S.tool === 'zone' ? 'Tap a block to convert it to the zone picked in the menu. It resets the block.' : `Tap a ${app.S.scope} to see its stats.`}</p>`;
    return;
  }
  if (b.type === 'ind') {
    el.innerHTML = `<h3>Industrial building</h3><p class="where">${blockName(b.i, b.k)}. Context massing only, ${b.H} ft. These heights are a placeholder, not data.</p>`;
    return;
  }
  const z = ZN[b.zone];
  if (b.type === 'exist' || b.type === 'hold' || b.type === 'today') {
    el.innerHTML = `<h3>${TYPES[b.type]}</h3><p class="where">${blockName(b.i, b.k)}, ${z[0]}</p>
  <dl><dt>Lot</dt><dd>1 lot, ${fmt(b.u1 - b.u0)} ft wide</dd><dt>Height</dt><dd>${b.nf} floors, ${b.H} ft</dd>${b.type !== 'exist' ? `<dt>Run</dt><dd>One of ${b.nGroup} lots in this site</dd>` : ''}</dl>
  ${b.type !== 'exist' ? `<div class="crow frow"><label for="ty">Redevelop as</label><select id="ty">${typeOpts(b.r, 'mixed')}</select></div>` : ''}`;
    if (b.type !== 'exist')
      $('ty').onchange = (e) => {
        setBo(b, {
          type: e.target.value,
        });
        app.sel.lot = null;
        rebuild();
      };
    return;
  }
  const via =
      b.src === 3
        ? ` Faces the ${b.W} ft side street, so its street wall and height use that street's rules. Storefronts are still drawn on the avenue side.`
        : b.src
          ? ` Uses the ${b.W} ft street's rules, within ${app.S.reach} ft of it.`
          : '',
    fr = b.u1 - b.u0,
    swHow = app.S.swMode === 'fixed' ? 'fixed height' : `${clamp(b.W, 60, 100)} × ${b.m}`;
  el.innerHTML = `<h3>${TYPES[b.type]}</h3><p class="where">${blockName(b.i, b.k)}, ${z[0]} (${z[1]})</p>
 <div class="crow frow"><label for="bring">Ring</label><select id="bring">${[
   ['r1', 'Ring 1, 5 min'],
   ['r2', 'Ring 2, 10 min'],
   ['r3', 'Ring 3, 20 min'],
 ]
   .map(([v, l]) => `<option value="${v}" ${b.zone === v ? 'selected' : ''}>${l}</option>`)
   .join('')}</select></div>
 <div class="crow frow"><label for="ty">Type</label><select id="ty">${typeOpts(b.r, b.type)}</select></div>
 <div class="crow frow"><span>Lots</span><span class="step"><button id="lm" aria-label="One lot fewer">−</button><span>${b.n} ${b.n > 1 ? 'lots' : 'lot'}, ${fmt(fr)} ft</span><button id="lp" aria-label="One lot more">+</button></span></div>
 <div class="crow frow"><span>Move</span><span class="step"><button id="mvl" aria-label="Move one lot back">←</button><span>along the ${b.face.front === 'avenue' ? 'avenue' : 'street'}</span><button id="mvr" aria-label="Move one lot forward">→</button></span></div>
 <p class="note" style="margin:0 0 6px">Lots are added and moved along the ${b.face.front === 'avenue' ? 'avenue' : 'street'} it fronts, only into empty lots on this block. You can also drag the building itself. Drag anywhere else to move the view.</p>
 <div class="crow">${app.S.pts > 0 ? `<label class="chk"><input type="checkbox" id="cp" ${b.pts ? 'checked' : ''}>Uses points</label>` : ''}${app.S.tower && b.r === 0 ? `<label class="chk"><input type="checkbox" id="ct" ${b.tower ? 'checked' : ''}>Tower</label>` : ''}</div>
 <div class="crow frow"><label for="bvar">Variance</label><select id="bvar"><option value="">None, block rules</option>${['r1', 'r2', 'r3'].map((v) => `<option value="${v}" ${(app.S.bo[b.fk + ':' + b.start] || {}).ring === v ? 'selected' : ''}>${ZN[v][0]} rules</option>`).join('')}</select></div>${b.variance ? `<p class="note warn" style="margin:0 0 8px">Variance: ${b.variance}.</p>` : ''}
 ${b.endA || b.endB ? `<div class="row"><span>Corner faces</span><div class="seg" role="group" aria-label="Corner faces"><button id="fav" aria-pressed="${b.src !== 3}">Avenue</button><button id="fst" aria-pressed="${b.src === 3}">Side street</button></div></div>` : ''}
 <div class="own"><p class="eyebrow">This building only</p>
 <div class="row"><label for="oh">Height</label><span class="num"><input type="number" id="ohn" min="0" max="100" step="5" value="${Math.round(b.frac * 100)}">% of allowed</span><input type="range" id="oh" min="0" max="100" step="5" value="${Math.round(b.frac * 100)}" style="--p:${Math.round(b.frac * 100)}%" aria-label="Height, percent of allowed"></div>
 <div class="row"><label for="ow">Street wall</label><span class="num"><input type="number" id="own" min="30" max="100" step="5" value="${Math.round((b.swFrac || 1) * 100)}">% of allowed</span><input type="range" id="ow" min="30" max="100" step="5" value="${Math.round((b.swFrac || 1) * 100)}" style="--p:${Math.round((((b.swFrac || 1) * 100 - 30) / 70) * 100)}%" aria-label="Street wall, percent of allowed"></div>
 <div class="crow frow"><label for="otag">Label</label><input type="text" id="otag" maxlength="24" placeholder="Iteration A" value=""></div>
 ${b.own || b.tag ? '<button class="btn" id="oreset">Back to the ring rules</button>' : ''}
 <p class="note">Changes here move only this building. Rules still cap it: height stops at the allowed height, and the setback follows the slope.</p></div>
 <dl><dt>Fronts</dt><dd>${b.face.front === 'avenue' ? 'Avenue' : 'Street'}, ${b.face.W} ft, ${b.face.W >= 75 ? 'wide' : 'narrow'}.${via}</dd>
 <dt>Lot area</dt><dd>${fmt(b.area)} sq ft, ${app.S.lotD} ft deep${b.small ? `. <span class="warn">Under the ${fmt(app.S.minAreaUp)} sq ft minimum, so it stops at the street wall</span>` : ''}</dd>
 <dt>Multiple</dt><dd>${b.m} (${b.wide ? 'wide' : 'narrow'} street, ${z[0]})</dd>
 <dt>Street wall</dt><dd>${fmt(b.swA)} ft allowed (${swHow}), ${fmt(b.swBuilt)} ft built</dd>
 <dt>Setback</dt><dd>${b.nf > b.np ? `${b.d.toFixed(1)} ft, one step above the street wall, slope ${b.slope}:1` : 'None, the building stays under the street wall'}</dd>
 <dt>Height</dt><dd>${fmt(b.H)} ft of ${fmt(b.cap)} ft cap${b.ptsUsed ? `, ${fmt(b.lim)} ft with points` : ''}${b.tH ? `, tower to ${fmt(b.Hall)} ft` : ''}${b.cut ? '. Trimmed so the upper floors fit behind the slope and rear yard' : ''}${b.towerBlocked ? `. <span class="warn">A tower needs ${fmt(app.S.towerArea)} sq ft of lot</span>` : ''}</dd>
 <dt>Floors</dt><dd>${[b.nCom && `${b.nCom} commercial at ${app.S.comH} ft`, b.nOff && `${b.nOff} office at ${app.S.comH} ft`, b.nMfg && `${b.nMfg} manufacturing at ${app.S.mfgH} ft`, b.nRes && `${b.nRes} residential at ${app.S.resH} ft`].filter(Boolean).join(', ')}${b.nPts ? `. Top ${b.nPts} in points height` : ''}${b.tH ? `. Tower adds ${app.S.towerFl}` : ''}</dd>
 <dt>Storefronts</dt><dd>${b.storefronts ? `${b.storefronts} on the ground floor, ${fmt(fr / b.bays)} ft each` : 'None on the ground floor'}${b.upperCom ? `, ${b.upperCom} commercial units above` : ''}</dd>
 <dt>Rear yard</dt><dd>${b.rear} ft, above floor ${Math.min(b.full, b.np)}</dd>
 <dt>Floor area</dt><dd>${fmt(b.gfa)} sq ft, FAR ${(b.gfa / b.area).toFixed(1)} on its lot</dd></dl>${b.storefronts ? `<p class="note" style="margin:12px 0 6px">Ground-floor storefronts, in order along the street</p><div class="sfgrid">${b.sfTypes.map((t, q) => `<label><span class="sw" style="background:${SFN[t][2]}"></span><select data-q="${q}" aria-label="Storefront ${q + 1}">${SF.map((o) => `<option value="${o[0]}" ${o[0] === t ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>`).join('')}</div>` : ''}`;
  el.querySelectorAll('.sfgrid select').forEach(
    (x) =>
      (x.onchange = () => {
        app.S.sf[b.fk + ':' + b.start + ':' + x.dataset.q] = x.value;
        rebuild();
      }),
  );
  $('ty').onchange = (e) => {
    setBo(b, {
      type: e.target.value,
    });
    if (e.target.value === 'hold') app.sel.lot = b.start;
    if (e.target.value === 'empty') app.sel = null;
    rebuild();
  };
  $('lm').onclick = () => setLots(b, b.n - 1);
  $('lp').onclick = () => setLots(b, b.n + 1);
  if ($('mvl')) {
    $('mvl').onclick = () => moveBy(b, -1);
    $('mvr').onclick = () => moveBy(b, 1);
    $('mvl').disabled = !isE(readGroups(b.fk, b.gi)[b.gi - 1]);
    $('mvr').disabled = !isE(readGroups(b.fk, b.gi)[b.gi + 1]);
  }
  if ($('cp'))
    $('cp').onchange = (e) => {
      setBo(b, {
        pts: e.target.checked,
      });
      rebuild();
    };
  if ($('ct'))
    $('ct').onchange = (e) => {
      setBo(b, {
        tower: e.target.checked,
      });
      rebuild();
    };
  const own = (k, v) => {
    setBo(b, {
      [k]: v,
    });
    rebuild();
  };
  if ($('bring'))
    $('bring').onchange = (e) => {
      app.S.zones[b.k * app.G.nbx + b.i] = e.target.value;
      rebuild();
    };
  if ($('bvar'))
    $('bvar').onchange = (e) => {
      setBo(b, {
        ring: e.target.value || null,
      });
      rebuild();
    };
  if ($('fav')) {
    $('fav').onclick = () => own('side', false);
    $('fst').onclick = () => own('side', true);
  }
  if ($('oh')) {
    $('otag').value = b.tag;
    $('oh').onchange = $('ohn').onchange = (e) => own('frac', clamp(+e.target.value, 0, 100) / 100);
    $('ow').onchange = $('own').onchange = (e) => own('swFrac', clamp(+e.target.value, 30, 100) / 100);
    $('oh').oninput = (e) => {
      $('ohn').value = e.target.value;
      e.target.style.setProperty('--p', e.target.value + '%');
    };
    $('ow').oninput = (e) => {
      $('own').value = e.target.value;
      e.target.style.setProperty('--p', ((e.target.value - 30) / 70) * 100 + '%');
    };
    $('otag').onchange = (e) => own('label', e.target.value.trim().slice(0, 24));
    if ($('oreset'))
      $('oreset').onclick = () => {
        const k = b.fk + ':' + b.start,
          o = app.S.bo[k] || {};
        delete o.frac;
        delete o.swFrac;
        delete o.label;
        rebuild();
      };
  }
}

export function typeOpts(r, cur) {
  return ['empty', 'mixed', 'res', 'office', ...(r === 2 ? ['mfg'] : []), 'hold']
    .map((t) => `<option value="${t}" ${t === cur ? 'selected' : ''}>${TYPES[t]}</option>`)
    .join('');
}

/* ---------- picking and painting ---------- */
export const ray = new THREE.Raycaster();

export const mv = new THREE.Vector2();

export const gp = new THREE.Vector3();

export const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export function cast(e) {
  const rc = renderer.domElement.getBoundingClientRect();
  mv.set(((e.clientX - rc.left) / rc.width) * 2 - 1, (-(e.clientY - rc.top) / rc.height) * 2 + 1);
  ray.setFromCamera(mv, app.cam);
  const hits = ray.intersectObjects(app.pickables, false),
    bld = hits.length ? app.B[hits[0].object.userData.bids[Math.floor(hits[0].faceIndex / 10)]] : null;
  return {
    bld,
    hit: hits.length ? hits[0].point : null,
    g: ray.ray.intersectPlane(plane, gp)
      ? {
          x: gp.x,
          z: gp.z,
        }
      : null,
  };
}

export const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export const dragPt = new THREE.Vector3();

export function castAt(e, y) {
  cast(e);
  dragPlane.constant = -y;
  return ray.ray.intersectPlane(dragPlane, dragPt)
    ? {
        x: dragPt.x,
        z: dragPt.z,
      }
    : null;
}

export function stationAt(e, ground) {
  const rc = cast(e);
  let x, z;
  if (rc.hit && !ground) {
    x = rc.hit.x;
    z = rc.hit.z;
  } else if (rc.g) {
    x = rc.g.x;
    z = rc.g.z;
  } else return;
  let bi = 0,
    bj = 0,
    bd = 1e9,
    be = 1e9;
  app.G.ax.forEach((v, i) => {
    const d = Math.abs(v + app.G.aw[i] / 2 - x);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  });
  app.G.az.forEach((v, k) => {
    const d = Math.abs(v + app.G.sw[k] / 2 - z);
    if (d < be) {
      be = d;
      bj = k;
    }
  });
  if (app.S.station[0] !== bi || app.S.station[1] !== bj) {
    app.S.station = [bi, bj];
    if (app.S.ringFollow) {
      layout();
      autoZones('follow');
    }
    rebuild();
  }
}

export let pinsEl;

export function renderPins() {
  if (!Array.isArray(app.S.stations)) return;
  const want = app.S.stations.length + 1;
  if (pinsEl.children.length !== want) {
    pinsEl.innerHTML =
      app.S.stations
        .map(
          (q, ix) =>
            `<button class="pin" data-kind="station" data-idx="${ix}" aria-label="Station ${ix + 1}. Drag to move it">Station${app.S.stations.length > 1 ? ' ' + (ix + 1) : ''}</button>`,
        )
        .join('') +
      '<button class="pin center" data-kind="center" aria-label="Hub center. Drag to move it">Hub center</button>';
  }
}

export const endPin = () => {
  const d = app.pinDrag;
  if (!d) return;
  app.pinDrag = null;
  app.ctl.enabled = true;
  d.el.classList.remove('drag');
  if (!d.moved) {
    app.sel =
      d.kind === 'center'
        ? {
            kind: 'center',
          }
        : {
            kind: 'station',
            idx: d.idx,
          };
    highlight();
    card();
  } else save();
};

export let paintSeen;

export function paintAt(e) {
  const { bld, g } = cast(e),
    bk = bld
      ? {
          i: bld.i,
          k: bld.k,
        }
      : g && blockAt(g.x, g.z);
  if (!bk) return;
  const j = bk.k * app.G.nbx + bk.i,
    pk = bk.i + ',' + bk.k;
  if (paintSeen.has(pk)) return;
  paintSeen.add(pk);
  app.S.areas = (app.S.areas || []).filter((a) => a.i !== bk.i || a.k !== bk.k);
  app.sel = {
    kind: 'blk',
    ...bk,
  };
  if (app.S.paint === 'vac') {
    const z = app.S.zones[j];
    if (!(z && z[0] === 'r')) {
      const rr = ringOf(bk.i, bk.k);
      app.S.zones[j] = rr[0] === 'r' ? rr : 'r3';
    }
    fillBlock(bk.i, bk.k);
    rebuild();
    emptyBlock(bk.i, bk.k);
    rebuild();
    return;
  }
  app.S.zones[j] = app.S.paint;
  fillBlock(bk.i, bk.k);
  rebuild();
}

export const foldNow = () => {
  if (app.overPop || app.ringWarn || app.pendPlace || $('addPop').hidden) return;
  app.popFold = true;
  $('addPop').hidden = true;
};

export const lotSel = (lt) => {
  const t = RLOTS[app.S.zones[lt.k * app.G.nbx + lt.i]] || 1,
    lot = Math.max(lt.gStart, Math.min(lt.lot, lt.gStart + lt.gSize - t));
  return {
    kind: 'lot',
    ...lt,
    lot,
    ntake: Math.min(t, lt.gStart + lt.gSize - lot),
  };
};

export function placeAt(x, z, bk) {
  if (bk && bk.i != null) {
    x = clamp(x, app.G.bx[bk.i] + 1, app.G.bx[bk.i] + app.G.L - 1);
    z = clamp(z, app.G.bz[bk.k] + 1, app.G.bz[bk.k] + app.G.D - 1);
  }
  const lt = lotAt(x, z);
  if (!lt || !isEmptyLot(lt)) {
    app.sel = {
      kind: 'blk',
      ...bk,
    };
    highlight();
    card();
    return;
  }
  app.sel = lotSel(lt);
  buildOnLot(app.S.addType || 'mixed', (bk && bk.v) || app.pendVar);
  app.pendVar = null;
}

export function buildOnLot(type, vring) {
  const t = app.sel,
    arr = app.G.faceSizes[t.fk].slice();
  let gi = -1,
    p = 0;
  for (let j = 0; j < arr.length; j++) {
    if (p === t.gStart) {
      gi = j;
      break;
    }
    p += arr[j];
  }
  if (gi < 0) return;
  const before = t.lot - t.gStart,
    n = Math.max(1, Math.min(t.ntake, t.gStart + t.gSize - t.lot)),
    after = t.gSize - before - n,
    parts = [];
  if (before > 0) parts.push(before);
  parts.push(n);
  if (after > 0) parts.push(after);
  arr.splice(gi, 1, ...parts);
  app.S.groups[t.fk] = arr;
  {
    const zb = app.S.zones[t.k * app.G.nbx + t.i],
      o = {
        type,
      };
    if (vring && vring !== zb) o.ring = vring;
    if (type === 'mfg' && (vring || zb) !== 'r3') o.var = true;
    app.S.bo[t.fk + ':' + t.lot] = o;
  }
  if (after > 0)
    app.S.bo[t.fk + ':' + (t.lot + n)] = {
      type: 'empty',
    };
  app.sel = {
    kind: 'b',
    fk: t.fk,
    start: t.lot,
    lot: null,
    i: t.i,
    k: t.k,
  };
  rebuild();
}

export function addStation(kind) {
  const tx = app.ctl.target.x,
    tz = app.ctl.target.z;
  let ai = 0,
    sj = 0,
    bd = 1e9,
    be = 1e9;
  app.G.ax.forEach((v, i) => {
    const d = Math.abs(v + app.G.aw[i] / 2 - tx);
    if (d < bd) {
      bd = d;
      ai = i;
    }
  });
  app.G.az.forEach((v, k) => {
    const d = Math.abs(v + app.G.sw[k] / 2 - tz);
    if (d < be) {
      be = d;
      sj = k;
    }
  });
  while (app.S.stations.some((q) => q[0] === ai && q[1] === sj) && ai < app.G.nbx) ai++;
  app.S.stations.push(kind ? [ai, sj, kind] : [ai, sj]);
  if (app.S.ringFollow && app.S.centerAuto) autoZones('follow');
  app.sel = {
    kind: 'station',
    idx: app.S.stations.length - 1,
  };
  rebuild();
}

export function addArea(bk, x) {
  app.S.areas = app.S.areas || [];
  const ex = areaAt(bk.i, bk.k, x);
  if (ex && ex.t === app.S.addType) app.S.areas = app.S.areas.filter((a) => a !== ex);
  else {
    const [a0, a1] = areaSnap(bk.i, bk.k, x);
    app.S.areas = app.S.areas.filter((a) => !(a.i === bk.i && a.k === bk.k && a.a0 < a1 - 0.1 && a.a1 > a0 + 0.1));
    const zz = app.S.zones[bk.k * app.G.nbx + bk.i];
    app.S.areas.push({
      i: bk.i,
      k: bk.k,
      a0,
      a1,
      t: app.S.addType,
      var: app.S.addType === 'ind' && zz !== 'r3' && !!zz && zz[0] === 'r',
    });
  }
  app.sel = {
    kind: 'blk',
    i: bk.i,
    k: bk.k,
  };
  app.hovKey = '';
  rebuild();
}

export function customTap(bld, g) {
  if (app.oneMode && app.S.addType === 'vac') {
    if (bld && bld.fk) {
      app.S.bo[bld.fk + ':' + bld.start] = {
        type: 'empty',
      };
      app.sel = {
        kind: 'blk',
        i: bld.i,
        k: bld.k,
      };
      app.hovKey = '';
      rebuild();
    }
    return;
  }
  if (app.oneMode && AREA[app.S.addType]) {
    const ab =
      (g && blockAt(g.x, g.z)) ||
      (bld && bld.i != null
        ? {
            i: bld.i,
            k: bld.k,
          }
        : null);
    if (ab && g) addArea(ab, g.x);
    return;
  }
  if (app.oneMode && g) {
    const ab = blockAt(g.x, g.z);
    if (ab && areaAt(ab.i, ab.k, g.x)) return;
  }
  const gb = g && blockAt(g.x, g.z),
    bk = app.oneMode
      ? gb ||
        (bld && bld.i != null
          ? {
              i: bld.i,
              k: bld.k,
            }
          : null)
      : bld && bld.i != null
        ? {
            i: bld.i,
            k: bld.k,
          }
        : gb;
  if (!bk) return;
  {
    const j = bk.k * app.G.nbx + bk.i,
      old = app.S.zones[j];
    if (
      !app.bypassWarn &&
      app.S.addRing !== 'auto' &&
      old[0] === 'r' &&
      old !== app.S.addRing &&
      app.B.some((b) => b.i === bk.i && b.k === bk.k && b.fk && b.boxes && b.type !== 'today')
    ) {
      app.ringWarn = {
        bld,
        g: g && {
          x: g.x,
          z: g.z,
        },
        bk,
        old,
        target: app.S.addRing,
      };
      $('ringWarnT').textContent = `This block is ${ZN[old][0]}, and its buildings follow ${ZN[old][0]} rules.`;
      $('wConv').textContent = app.blockMode
        ? `Rebuild the block as ${ZN[app.S.addRing][0]}`
        : `Make the whole block ${ZN[app.S.addRing][0]}`;
      $('wVar').textContent = `Variance: only the new building is ${ZN[app.S.addRing][0]}`;
      $('wVar').hidden = !!app.blockMode;
      syncUI();
      return;
    }
    app.bypassWarn = false;
    if (app.pendVar) {
    } else if (app.S.addRing !== 'auto') {
      if (app.S.zones[j] !== app.S.addRing) app.S.zones[j] = app.S.addRing;
    } else if (old[0] !== 'r') {
      const rg = ringOf(bk.i, bk.k);
      app.S.zones[j] = rg[0] === 'r' ? rg : 'r3';
    }
  }
  if (app.blockMode) {
    fillBlock(bk.i, bk.k);
    app.sel = {
      kind: 'blk',
      ...bk,
    };
    rebuild();
    return;
  }
  if (app.oneMode) {
    if (bld && bld.fk && bld.i === bk.i && bld.k === bk.k && blockHasEmpty(bk.i, bk.k)) {
      app.sel = {
        kind: 'b',
        fk: bld.fk,
        start: bld.start,
        lot: null,
        i: bld.i,
        k: bld.k,
      };
      highlight();
      card();
      return;
    }
    if (!g) return;
    if (!blockHasEmpty(bk.i, bk.k) || !app.G.faces[`${bk.i},${bk.k},0`]) {
      emptyBlock(bk.i, bk.k);
      app.pendPlace = {
        x: g.x,
        z: g.z,
        i: bk.i,
        k: bk.k,
        v: app.pendVar,
      };
      app.pendVar = null;
      rebuild();
      return;
    }
    placeAt(g.x, g.z, bk);
    return;
  }
  if (!blockHasEmpty(bk.i, bk.k)) {
    emptyBlock(bk.i, bk.k);
    app.sel = {
      kind: 'blk',
      ...bk,
    };
    rebuild();
    return;
  }
  if (bld && bld.fk) {
    app.sel = {
      kind: 'b',
      fk: bld.fk,
      start: bld.start,
      lot: null,
      i: bld.i,
      k: bld.k,
    };
  } else {
    const lt = g && lotAt(g.x, g.z);
    app.sel = isEmptyLot(lt)
      ? lotSel(lt)
      : {
          kind: 'blk',
          ...bk,
        };
  }
  highlight();
  card();
  return;
}

export function pick(e) {
  if (app.S.tool === 'zone') return;
  const { bld, g } = cast(e);
  if (app.S.tool === 'custom') {
    customTap(bld, g);
    return;
  }
  if (app.S.tool === 'inspect') {
    if (bld) {
      if (bld.type === 'ind')
        app.sel =
          app.S.scope === 'building'
            ? {
                kind: 'ind',
                i: bld.i,
                k: bld.k,
                q: bld.q,
              }
            : {
                kind: 'blk',
                i: bld.i,
                k: bld.k,
              };
      else if (app.S.scope === 'block')
        app.sel = {
          kind: 'blk',
          i: bld.i,
          k: bld.k,
        };
      else if (app.S.scope === 'row')
        app.sel = {
          kind: 'row',
          fk: bld.fk,
          i: bld.i,
          k: bld.k,
        };
      else
        app.sel = {
          kind: 'b',
          fk: bld.fk,
          start: bld.start,
          lot: bld.type === 'hold' || bld.type === 'exist' ? bld.lot : null,
          i: bld.i,
          k: bld.k,
        };
    } else {
      const lt = g && lotAt(g.x, g.z);
      if (isEmptyLot(lt)) app.sel = lotSel(lt);
      else {
        const bk = g && blockAt(g.x, g.z);
        app.sel = bk
          ? {
              kind: 'blk',
              ...bk,
            }
          : null;
      }
    }
    if (app.S.isolate) {
      app.focusNext = true;
      rebuild();
    } else if (ghosting() || app.lastGh) {
      rebuild();
    } else {
      highlight();
      card();
    }
    return;
  }
  if (!g) return;
  if (app.S.tool === 'eye') {
    const ai = app.G.ax.findIndex((v, i) => g.x >= v - 8 && g.x <= v + app.G.aw[i] + 8),
      sj = app.G.az.findIndex((v, k) => g.z >= v - 8 && g.z <= v + app.G.sw[k] + 8),
      near = (arr, len, v) => {
        let bi = 0,
          bd = 1e9;
        arr.forEach((a, j) => {
          const d = Math.abs(a + len / 2 - v);
          if (d < bd) {
            bd = d;
            bi = j;
          }
        });
        return bi;
      };
    if (ai >= 0) {
      const x = app.G.ax[ai] + app.G.aw[ai] / 2,
        k = near(app.G.bz, app.G.D, g.z);
      app.eye = {
        W: app.G.aw[ai],
        L: ai > 0 ? `${ai - 1},${k},1` : null,
        R: ai < app.G.nbx ? `${ai},${k},0` : null,
        name: 'avenue',
      };
      streetView([x, g.z], [0, g.z > 0 ? -1 : 1]);
    } else if (sj >= 0) {
      const z = app.G.az[sj] + app.G.sw[sj] / 2,
        i = near(app.G.bx, app.G.L, g.x);
      app.eye = {
        W: app.G.sw[sj],
        L: sj > 0 ? `${i},${sj - 1},3` : null,
        R: sj < app.G.nbz ? `${i},${sj},2` : null,
        name: 'street',
      };
      streetView([g.x, z], [g.x > 0 ? -1 : 1, 0]);
    }
    card();
    return;
  }
  if (app.S.tool === 'street') {
    if (!g) return;
    const { ai, sj } = nearStreet(g.x, g.z);
    if (app.streetMode) {
      const key = ai >= 0 ? 'a' + ai : sj >= 0 ? 's' + sj : null;
      if (key) {
        app.S.elev = app.S.elev || {};
        if (app.S.elev[key] === app.streetMode) delete app.S.elev[key];
        else app.S.elev[key] = app.streetMode;
        rebuild();
      }
      return;
    }
    if (ai >= 0) {
      app.S.av[ai] = app.S.av[ai] === 'w' ? 'n' : 'w';
      rebuild();
    } else if (sj >= 0) {
      app.S.st[sj] = app.S.st[sj] === 'w' ? 'n' : 'w';
      rebuild();
    }
    return;
  }
  if (app.S.tool === 'station') {
    let bi = 0,
      bj = 0,
      bd = 1e9,
      be = 1e9;
    app.G.ax.forEach((v, i) => {
      const d = Math.abs(v + app.G.aw[i] / 2 - g.x);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    app.G.az.forEach((v, k) => {
      const d = Math.abs(v + app.G.sw[k] / 2 - g.z);
      if (d < be) {
        be = d;
        bj = k;
      }
    });
    app.S.station = [bi, bj];
    rebuild();
  }
}

/* ---------- panel ---------- */

/* ---------- panel ---------- */
export const SPEC = [
  {
    h: 'Lots and streets',
  },
  {
    k: 'site',
    l: 'Site',
    type: 'sel',
    opts: [
      ['sp', 'Sunset Park'],
      ['sg', 'St. George'],
      ['custom', 'Custom'],
    ],
    t: 'data',
    n: 'Sets lot width and street widths from your deck',
  },
  {
    k: 'secX',
    l: 'Sections across',
    min: 1,
    max: 5,
    st: 1,
    u: '× 3 blocks',
  },
  {
    k: 'secZ',
    l: 'Sections deep',
    min: 1,
    max: 5,
    st: 1,
    u: '× 3 blocks',
  },
  {
    k: 'blockLen',
    l: 'Block length, avenue to avenue',
    min: 300,
    max: 1000,
    st: 20,
    u: 'ft',
    t: 'ph',
    n: 'Waiting on PLUTO block lengths',
  },
  {
    k: 'lotW',
    l: 'Lot width',
    min: 15,
    max: 60,
    st: 1,
    u: 'ft',
    t: 'data',
    n: 'Sunset Park 20 ft (60% of lots), St. George 31 ft median',
  },
  {
    k: 'lotD',
    l: 'Lot depth',
    min: 60,
    max: 150,
    st: 5,
    u: 'ft',
    t: 'nyc',
    n: 'Block depth is two lots, back to back',
  },
  {
    k: 'street',
    l: 'Narrow street width',
    min: 40,
    max: 100,
    st: 5,
    u: 'ft',
    t: 'data',
    n: '60 ft at both sites',
  },
  {
    k: 'avenue',
    l: 'Wide street width',
    min: 60,
    max: 150,
    st: 5,
    u: 'ft',
    t: 'data',
    n: '80 ft avenues in Sunset Park, 100 ft in St. George',
  },
  {
    k: 'sidewalk',
    l: 'Sidewalk width',
    min: 0,
    max: 30,
    st: 1,
    u: 'ft',
    t: 'ph',
    n: 'Drawn inside each street, on both sides. A test value',
  },
  {
    k: 'hwyW',
    l: 'Street width under an elevated highway',
    min: 80,
    max: 250,
    st: 10,
    u: 'ft',
    t: 'ph',
    n: 'An elevated highway widens its street to at least this. A test value',
  },
  {
    k: 'elevRailH',
    l: 'Elevated rail deck height',
    min: 12,
    max: 60,
    st: 1,
    u: 'ft',
    t: 'ph',
    n: 'Schematic. A test value',
  },
  {
    k: 'elevHwyH',
    l: 'Elevated highway deck height',
    min: 12,
    max: 80,
    st: 1,
    u: 'ft',
    t: 'ph',
    n: 'Schematic. A test value',
  },
  {
    k: 'water',
    l: 'Waterfront edge',
    type: 'chk',
  },
  {
    h: 'Infill',
  },
  {
    k: 'infill',
    l: 'Show infill',
    type: 'chk',
    n: 'Off shows the board as it is today, every site as an existing row house',
  },
  {
    k: 'infillPct',
    l: 'Sites rebuilt',
    min: 0,
    max: 100,
    st: 5,
    u: '%',
    t: 'ph',
    n: 'Share of building sites rebuilt under the rules. The rest stay as they are today',
  },
  {
    k: 'infillNear',
    l: 'Sites near the hub center rebuild first',
    type: 'chk',
    t: 'ph',
    n: 'A test assumption, not data',
  },
  {
    rnd: true,
  },
  {
    h: 'Walksheds',
  },
  {
    k: 'walk',
    l: 'Walking speed',
    min: 2,
    max: 4,
    st: 0.1,
    u: 'mph',
    t: 'ph',
    n: 'A common planning assumption. Used by Station, Redraw rings',
  },
  {
    h: 'Street wall and height',
  },
  {
    k: 'swMode',
    l: 'Street wall set by',
    type: 'seg',
    opts: [
      ['mult', 'Width × multiple'],
      ['fixed', 'Fixed heights'],
    ],
    t: 'rule',
    n: 'Your rule is width × multiple. Fixed heights test a ceiling per ring',
  },
  {
    ring: true,
  },
  {
    k: 'swVarMin',
    l: 'Lowest built street wall',
    min: 30,
    max: 100,
    st: 5,
    u: '% of allowed',
    t: 'ph',
    n: 'Each building builds its wall somewhere between this and the full allowed height. 100 means every wall is at the max',
  },
  {
    k: 'pts',
    l: 'Points available',
    min: 0,
    max: 6,
    st: 1,
    u: 'points',
    t: 'rule',
    n: '10 ft each, so 6 points add 60 ft above the cap',
  },
  {
    k: 'cornerUp',
    l: 'Extra height on corners',
    min: 0,
    max: 60,
    st: 5,
    u: 'ft',
    t: 'ph',
    n: 'Corner buildings on the avenues rise this much higher. 0 turns it off. A test value until the corner rule is written',
  },
  {
    k: 'reach',
    l: 'Wide street rules reach',
    min: 0,
    max: 200,
    st: 10,
    u: 'ft',
    t: 'rule',
    n: 'Street lots that start closer than this to a wide street use its rules. Your notes: 100 ft, 150 ft on corners',
  },
  {
    k: 'minAreaUp',
    l: 'Lot area to build above the street wall',
    min: 0,
    max: 20000,
    st: 500,
    u: 'sq ft',
    t: 'ph',
    n: '0 means no minimum. Smaller sites stop at the street wall',
  },
  {
    h: 'Floors and storefronts',
  },
  {
    k: 'comMode',
    l: 'Commercial set by',
    type: 'seg',
    opts: [
      ['floors', 'Number of floors'],
      ['pct', 'Share of floors'],
    ],
    n: 'Share lets commercial and offices rise above the street wall',
  },
  {
    k: 'comWhere',
    l: 'Commercial floors on',
    type: 'sel',
    opts: [
      ['all', 'Every frontage'],
      ['wide', 'Wide streets only'],
    ],
    t: 'ph',
    n: 'Wide streets only keeps side streets residential',
  },
  {
    k: 'bayW',
    l: 'Storefront width',
    min: 10,
    max: 60,
    st: 1,
    u: 'ft',
    t: 'ph',
    n: 'Each commercial floor splits into units of about this width',
  },
  {
    k: 'comH',
    l: 'Commercial and office floor',
    min: 10,
    max: 20,
    st: 1,
    u: 'ft',
    t: 'rule',
    n: '15 ft',
  },
  {
    k: 'resH',
    l: 'Residential floor',
    min: 8,
    max: 14,
    st: 0.5,
    u: 'ft',
    t: 'rule',
    n: '10 ft',
  },
  {
    k: 'mfgShare',
    l: 'Ring 3 buildings with manufacturing',
    min: 0,
    max: 100,
    st: 5,
    u: '%',
    t: 'ph',
    n: 'Manufacturing is allowed only in Ring 3',
  },
  {
    k: 'mfgFl',
    l: 'Manufacturing floors',
    min: 1,
    max: 4,
    st: 1,
    u: 'floors',
    t: 'ph',
  },
  {
    k: 'mfgH',
    l: 'Manufacturing floor height',
    min: 12,
    max: 30,
    st: 1,
    u: 'ft',
    t: 'ph',
  },
  {
    h: 'Storefront mix',
  },
  {
    note: 'Each ground-floor storefront gets a type, picked at random by these weights. Tap a building to set its storefronts by hand. The weights are placeholders, not data.',
  },
  {
    mix: true,
  },
  {
    h: 'Rear yard and setback',
  },
  {
    note: 'Minimum street wall, caps, slopes, setbacks and rear yards are set for each ring in Ring rules, at the top of this panel.',
  },
  {
    h: 'Variety',
  },
  {
    k: 'varMin',
    l: 'Shortest new building',
    min: 20,
    max: 100,
    st: 5,
    u: '% of allowed',
    t: 'ph',
    n: 'Each building takes a height between this and the full envelope',
  },
  {
    k: 'ptsShare',
    l: 'Buildings that use points',
    min: 0,
    max: 100,
    st: 5,
    u: '%',
    t: 'ph',
  },
  {
    h: 'Towers, Ring 1 only',
  },
  {
    k: 'tower',
    l: 'Allow towers',
    type: 'chk',
    t: 'rule',
    n: 'Towers only in the 5 min ring',
  },
  {
    k: 'towerPct',
    l: 'Tower footprint',
    min: 10,
    max: 50,
    st: 5,
    u: '% of lot',
    t: 'rule',
    n: '25% of the lot',
  },
  {
    k: 'towerArea',
    l: 'Lot area needed for a tower',
    min: 0,
    max: 40000,
    st: 500,
    u: 'sq ft',
    t: 'ph',
  },
  {
    k: 'towerShare',
    l: 'Eligible buildings with a tower',
    min: 0,
    max: 100,
    st: 5,
    u: '%',
    t: 'ph',
  },
  {
    k: 'towerFl',
    l: 'Tower floors above the building',
    min: 0,
    max: 40,
    st: 1,
    u: 'floors',
    t: 'ph',
    n: 'No tower limit is set in your rules yet',
  },
  {
    h: 'Display',
  },
  {
    k: 'zv',
    l: 'Zone volumes and use colours',
    type: 'chk',
    n: 'Off shows every building in its ring tone',
  },
  {
    k: 'sfo',
    l: 'Storefronts',
    type: 'chk',
    n: 'Ground-floor storefronts in their type colours',
  },
  {
    k: 'outlines',
    l: 'Zone outlines on the ground',
    type: 'chk',
  },
  {
    k: 'edgeDims',
    l: 'Street and block dimensions on the board edge',
    type: 'chk',
  },
];

export const TAG = {
  rule: ['t-rule', 'your rule'],
  ph: ['t-ph', 'placeholder'],
  nyc: ['t-nyc', 'NYC typical'],
  data: ['t-data', 'your data'],
};

export function tagH(s) {
  return s.t || s.n
    ? `<div class="tag">${s.t ? `<em class="${TAG[s.t][0]}">${TAG[s.t][1]}</em>` : ''}${s.n || ''}</div>`
    : '';
}

export function ctrlH(s, i) {
  if (s.rnd)
    return `<div class="btns" style="margin-top:4px"><button class="btn primary" id="rnd">Randomize</button></div><p class="note">Redraws which sites rebuild, their heights and how lots are assembled.</p>`;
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

export function renderCtrls() {
  let h = '',
    open = false;
  SPEC.forEach((s, i) => {
    if (s.h) {
      if (open) h += '</div></details>';
      h += `<details class="acc" data-sec="${s.h}" ${app.S.open[s.h] ? 'open' : ''}><summary>${s.h}</summary><div class="body">`;
      open = true;
      return;
    }
    h += ctrlH(s, i);
  });
  if (open) h += '</div></details>';
  $('ctrls').innerHTML = h;
  $('ctrls')
    .querySelectorAll('details.acc')
    .forEach((d) =>
      d.addEventListener('toggle', () => {
        app.S.open[d.dataset.sec] = d.open;
        save();
      }),
    );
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
  $('rtn').innerHTML =
    `<span class="pill t-rule">your rule</span>multiples and commercial floors. <span class="pill t-ph">placeholder</span>${app.S.swMode === 'fixed' ? 'fixed street walls, ' : ''}lots per building and holdouts.`;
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
    ['Slope, narrow / wide', (r) => `${app.S.slopeN[r]} / ${app.S.slopeW[r]}`],
  );
  $('rtd').innerHTML = rows
    .map(([l, f]) => `<tr class="der"><td>${l}</td>${[0, 1, 2].map((r) => `<td>${f(r)}</td>`).join('')}</tr>`)
    .join('');
}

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
  $('scopeBox').hidden = app.S.tool !== 'inspect';
  $('iso').checked = app.S.isolate;
  $('meas').checked = app.S.measure;
  $('pal').hidden = app.S.tool !== 'zone';
  if ($('measBtn')) $('measBtn').setAttribute('aria-pressed', !!app.S.measure);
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
  $('rpick').innerHTML = [
    ['auto', 'Walk time'],
    ['r1', 'Ring 1'],
    ['r2', 'Ring 2'],
    ['r3', 'Ring 3'],
  ]
    .map(
      ([v, l]) =>
        `<button data-rp="${v}" aria-pressed="${app.S.addRing === v}">${v === 'auto' ? '' : `<span class="sw" style="background:var(--z${v[1]})"></span>`}${l}</button>`,
    )
    .join('');
  const am = ['zone', 'street', 'custom', 'stn'].includes(app.S.tool);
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
          ? 'Tap a block to build it out with the ring rules: a full row of buildings on every frontage. Pick Walk time to let the hub center set the ring, or pick a ring for the block.'
          : app.oneMode && app.S.tool === 'custom'
            ? `Tap any lot to place one mixed-use building. Its smallest lot is ${fmt(app.S.minLotSF[0])} sq ft in Ring 1 (${RLOTS.r1} lots), ${fmt(app.S.minLotSF[1])} in Ring 2 (${RLOTS.r2}) and ${fmt(app.S.minLotSF[2])} in Ring 3 (${RLOTS.r3}). Change these in Ring rules. Pick Walk time to let the hub center set the ring, or pick a ring for the block. Tapping a full block clears it first.`
            : app.S.tool === 'street' && app.streetMode
              ? app.streetMode === 'rail'
                ? 'Tap an avenue or street to run an elevated rail line along it. Tap it again to remove it. The structure is schematic.'
                : `Tap an avenue or street to run an elevated highway along it. It widens that street to at least ${app.S.hwyW} ft. Tap it again to remove it.`
              : {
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
    inspect: 'Tap a building, row or block. Drag the Station and Hub center pins to move them.',
    zone: 'Pick a zone, then tap a block to convert it. Drag to move the view.',
    street: 'Tap a street to switch it between narrow and wide.',
    station: 'Drag the Station pin, or press and drag anywhere on the board. Right-drag or two fingers to orbit.',
    eye: 'Tap a street to stand in it at eye level. Drag to look around. Pick another tool to go back.',
  }[app.S.tool];
  if (!$('rtb').contains(document.activeElement)) ringRows();
  ringDer();
  cfgCtl();
}

export let ctr;

export function setClear(o) {
  $('clearPop').hidden = !o;
  $('clearScrim').hidden = !o;
  if (o) {
    $('addPop').hidden = true;
    setTimeout(() => $('clearPop').querySelector('[data-clear="cancel"]').focus(), 0);
  }
}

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

export function secSvg(q, k, top, iso, Fr, Wmax) {
  const ox = iso ? Fr * 0.5 * k : 0,
    oy = iso ? Fr * 0.3 * k : 0,
    L = 8 + Wmax * k,
    TOP = 14 + oy,
    HH = TOP + top * k + 22,
    VW = L + q.Ld * k + ox + 108,
    R0 = L + q.Ld * k + ox + 6;
  const X = (v) => L + v * k,
    Y = (h) => TOP + (top - h) * k,
    pt = (v, h, b) => `${(X(v) + (b ? ox : 0)).toFixed(1)},${(Y(h) - (b ? oy : 0)).toFixed(1)}`,
    pl = (a, b) => a.map(([v, h]) => pt(v, h, b)).join(' '),
    f1 = (x) => Math.round(x * 10) / 10,
    zc = `var(--z${q.r + 1})`,
    o = [];
  const quad = (a, b, fill, st) =>
    `<polygon points="${pt(a[0], a[1])} ${pt(b[0], b[1])} ${pt(b[0], b[1], 1)} ${pt(a[0], a[1], 1)}" fill="${fill}"${st || ''}/>`;
  const gq = (v0, v1, fill) =>
    iso
      ? quad([v0, 0], [v1, 0], fill)
      : `<rect x="${X(v0)}" y="${Y(0)}" width="${(v1 - v0) * k}" height="4" fill="${fill}"/>`;
  o.push(gq(-q.W, 0, 'var(--street)'), gq(0, q.Ld, 'var(--block)'));
  const ev = [[0, 0], ...q.env(q.swMax)],
    lst = ev[ev.length - 1];
  if (lst[0] < q.vr) ev.push([q.vr, lst[1]]);
  ev.push([q.vr, q.fullH], [q.Ld, q.fullH], [q.Ld, 0]);
  const vc = q.vAt(q.cap, q.swMax),
    ptsOn = app.S.pts > 0 && vc < q.vr && lst[1] >= q.cap - 0.01,
    pp = ptsOn
      ? [
          [vc, q.cap],
          [vc, q.lim],
          [q.vr, q.lim],
          [q.vr, q.cap],
        ]
      : null;
  if (iso) {
    o.push(`<polygon points="${pl(ev, 1)}" fill="none" stroke="#ef4444" stroke-opacity=".45" stroke-width="1"/>`);
    ev.forEach(([v, h]) =>
      o.push(
        `<line x1="${X(v)}" y1="${Y(h)}" x2="${X(v) + ox}" y2="${Y(h) - oy}" stroke="#ef4444" stroke-opacity=".45" stroke-width="1"/>`,
      ),
    );
    if (pp)
      o.push(
        `<polygon points="${pl(pp, 1)}" fill="none" stroke="#fb7185" stroke-opacity=".5" stroke-dasharray="4 3"/>`,
      );
  }
  if (pp)
    o.push(
      `<polygon points="${pl(pp)}" fill="rgba(251,113,133,.12)" stroke="#fb7185" stroke-width="1.5" stroke-dasharray="4 3"/>`,
    );
  const segs = (b) => {
    const out = [];
    let y = 0;
    b.fl.forEach((f, j) => {
      const v0 = j < b.np ? 0 : b.d,
        v1 = j < q.full ? q.Ld : q.vr,
        t = y + f[0],
        l = out[out.length - 1];
      if (l && l.v0 === v0 && l.v1 === v1) {
        l.lines.push(y);
        l.y1 = t;
      } else
        out.push({
          v0,
          v1,
          y0: y,
          y1: t,
          lines: [],
        });
      y = t;
    });
    return out;
  };
  const outline = (sg) => [
    ...sg.flatMap((s) => [
      [s.v0, s.y0],
      [s.v0, s.y1],
    ]),
    ...sg
      .slice()
      .reverse()
      .flatMap((s) => [
        [s.v1, s.y1],
        [s.v1, s.y0],
      ]),
  ];
  const sA = segs(q.A);
  sA.forEach((s) => {
    if (iso)
      o.push(
        quad([s.v1, s.y0], [s.v1, s.y1], 'var(--bs)', ' stroke="var(--mute)" stroke-width=".6"'),
        quad([s.v0, s.y1], [s.v1, s.y1], 'var(--bt)', ' stroke="var(--mute)" stroke-width=".6"'),
      );
    o.push(
      `<rect x="${X(s.v0)}" y="${Y(s.y1)}" width="${(s.v1 - s.v0) * k}" height="${(s.y1 - s.y0) * k}" fill="var(--bf)"/>`,
    );
  });
  {
    let y = 0;
    q.A.fl.forEach((f, j) => {
      if (f[1] !== 'res') {
        const v0 = j < q.A.np ? 0 : q.A.d,
          v1 = j < q.full ? q.Ld : q.vr;
        o.push(
          `<rect x="${X(v0)}" y="${Y(y + f[0])}" width="${(v1 - v0) * k}" height="${f[0] * k}" fill="${zc}" fill-opacity=".28"/>`,
        );
      }
      y += f[0];
    });
  }
  sA.forEach((s) =>
    s.lines.forEach((y) =>
      o.push(
        `<line x1="${X(s.v0)}" x2="${X(s.v1)}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--mute)" stroke-opacity=".45" stroke-width=".6"/>`,
      ),
    ),
  );
  if (sA.length) o.push(`<polygon points="${pl(outline(sA))}" fill="none" stroke="var(--mute)" stroke-width="1"/>`);
  o.push(`<polygon points="${pl(ev)}" fill="none" stroke="#ef4444" stroke-width="2" stroke-linejoin="round"/>`);
  if (pp)
    for (let h = q.cap + app.S.resH; h < q.lim - 0.01; h += app.S.resH)
      o.push(
        `<line x1="${X(vc)}" x2="${X(q.vr)}" y1="${Y(h)}" y2="${Y(h)}" stroke="#fb7185" stroke-width=".8" stroke-dasharray="3 3"/>`,
      );
  const dl = (x1, y1, x2, y2, c, w) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c || 'var(--mute)'}" stroke-width="${w || 1}" stroke-dasharray="3 3"/>`;
  // carve-out: where the wall would rise without the setback
  if (q.cap > q.swMax + 0.5)
    o.push(dl(X(0), Y(q.swMax), X(0), Y(q.cap), '#ef4444', 0.9), dl(X(0), Y(q.cap), X(vc), Y(q.cap), '#ef4444', 0.9));
  // walls on the street side
  const xs = X(-q.W * 0.92);
  o.push(
    dl(xs, Y(q.swMax), X(0), Y(q.swMax)),
    `<text x="${xs}" y="${Y(q.swMax) - 3}">max wall <tspan class="v">${f1(q.swMax)}</tspan></text>`,
  );
  if (q.mw < q.swMax - 0.5) {
    const lo = (q.swMax - q.mw) * k < 13;
    o.push(
      dl(xs, Y(q.mw), X(0), Y(q.mw)),
      `<text x="${xs}" y="${Y(q.mw) + (lo ? 11 : -3)}">min wall <tspan class="v">${f1(q.mw)}</tspan></text>`,
    );
  }
  // slope
  if (q.cap > q.swMax + 0.5) {
    const h = (q.swMax + q.cap) / 2,
      v = Math.min(q.vr, (h - q.swMax) / q.sl);
    o.push(`<text x="${X(v) - 5}" y="${Y(h)}" text-anchor="end" class="e">slope ${f1(q.sl)}:1</text>`);
  }
  // setbacks
  const dim = (b, lab, below) => {
    if (!(b.d > 0)) return;
    const y = Y(b.wb) + (below ? 6 : -5);
    o.push(
      `<line x1="${X(0)}" x2="${X(b.d)}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1"${below ? ' stroke-dasharray="3 2"' : ''}/><line x1="${X(b.d)}" x2="${X(b.d)}" y1="${y - 3}" y2="${y + 3}" stroke="var(--ink)"/>`,
      `<text x="${X(b.d) + 3}" y="${y + (below ? 9 : -1)}" class="v">${f1(b.d)} ft${lab}</text>`,
    );
  };
  dim(q.A, '', 0);
  // rear yard
  if (q.rear > 0) {
    const y = Y(0) + 9;
    o.push(
      dl(X(q.vr), Y(q.fullH), X(q.vr), Y(0) + 12),
      `<line x1="${X(q.vr)}" x2="${X(q.Ld)}" y1="${y}" y2="${y}" stroke="var(--mute)"/>`,
      `<text x="${(X(q.vr) + X(q.Ld)) / 2}" y="${y + 11}" text-anchor="middle">rear <tspan class="v">${f1(q.rear)}</tspan></text>`,
    );
  }
  o.push(`<text x="${X(-q.W / 2)}" y="${Y(0) + 20}" text-anchor="middle">${q.W} ft street</text>`);
  // right labels
  const rl = [[q.cap, `cap <tspan class="v">${f1(q.cap)}</tspan>`, '']];
  if (ptsOn) rl.push([q.lim, `<tspan class="v">${f1(q.lim)}</tspan> with points`, 'p']);
  if (q.nc) {
    rl.push([q.comTop, `${q.nc} commercial`, '']);
    o.push(dl(X(0), Y(q.comTop), R0 - 4, Y(q.comTop)));
  }
  const lab = rl
    .map(([h, t, c]) => ({
      y: Y(h) + 3,
      t,
      c,
    }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < 12) lab[i].y = lab[i - 1].y + 12;
  lab.forEach((l) => o.push(`<text x="${R0}" y="${l.y}"${l.c ? ` class="${l.c}"` : ''}>${l.t}</text>`));
  return `<svg class="rs" viewBox="0 0 ${VW.toFixed(0)} ${HH.toFixed(0)}" role="img" aria-label="Ring ${q.r + 1}, ${q.wide ? 'wide' : 'narrow'} street section">${o.join('')}</svg>`;
}

export function isoSvg(q, k, top, F, Wmax, Fm) {
  const c = 0.866,
    s = 0.5,
    x0 = 8 + Math.max(Wmax * c * k, 82),
    y0 = 14 + q.Ld * s * k + top * k,
    HH = y0 + (Wmax + Fm) * s * k + 24,
    VW = x0 + (Fm + q.Ld) * c * k + 112,
    R0 = x0 + (Fm + q.Ld) * c * k + 8;
  const P = (u, v, h) => [x0 + (u + v) * c * k, y0 - (v - u) * s * k - h * k],
    pt = (u, v, h) =>
      P(u, v, h)
        .map((n) => n.toFixed(1))
        .join(','),
    pg = (a, fill, ex) => `<polygon points="${a.map((p) => pt(...p)).join(' ')}" fill="${fill}"${ex || ''}/>`;
  const onF = (a) => a.map(([v, h]) => [F, v, h]),
    on0 = (a) => a.map(([v, h]) => [0, v, h]),
    f1 = (x) => Math.round(x * 10) / 10,
    zc = `var(--z${q.r + 1})`,
    o = [];
  const ln = (a, b, st) => {
    const A = P(...a),
      B = P(...b);
    return `<line x1="${A[0].toFixed(1)}" y1="${A[1].toFixed(1)}" x2="${B[0].toFixed(1)}" y2="${B[1].toFixed(1)}" ${st}/>`;
  };
  o.push(
    pg(
      [
        [0, -q.W, 0],
        [F, -q.W, 0],
        [F, 0, 0],
        [0, 0, 0],
      ],
      'var(--street)',
    ),
    pg(
      [
        [0, 0, 0],
        [F, 0, 0],
        [F, q.Ld, 0],
        [0, q.Ld, 0],
      ],
      'var(--block)',
    ),
  );
  const ev = [[0, 0], ...q.env(q.swMax)],
    lst = ev[ev.length - 1];
  if (lst[0] < q.vr) ev.push([q.vr, lst[1]]);
  ev.push([q.vr, q.fullH], [q.Ld, q.fullH], [q.Ld, 0]);
  const vc = q.vAt(q.cap, q.swMax),
    ptsOn = app.S.pts > 0 && vc < q.vr && lst[1] >= q.cap - 0.01,
    pp = ptsOn
      ? [
          [vc, q.cap],
          [vc, q.lim],
          [q.vr, q.lim],
          [q.vr, q.cap],
        ]
      : null;
  const faint = 'stroke="#ef4444" stroke-opacity=".4" stroke-width="1"';
  o.push(pg(on0(ev), 'none', ' ' + faint));
  ev.forEach(([v, h]) => o.push(ln([0, v, h], [F, v, h], faint)));
  if (pp) {
    o.push(pg(on0(pp), 'none', ' stroke="#fb7185" stroke-opacity=".5" stroke-dasharray="4 3"'));
    pp.forEach(([v, h]) =>
      o.push(ln([0, v, h], [F, v, h], 'stroke="#fb7185" stroke-opacity=".45" stroke-dasharray="4 3"')),
    );
  }
  const sA = [];
  {
    let y = 0;
    q.A.fl.forEach((f, j) => {
      const v0 = j < q.A.np ? 0 : q.A.d,
        v1 = j < q.full ? q.Ld : q.vr,
        t = y + f[0],
        l = sA[sA.length - 1];
      if (l && l.v0 === v0 && l.v1 === v1) {
        l.fl.push([y, t, f[1]]);
        l.y1 = t;
      } else
        sA.push({
          v0,
          v1,
          y0: y,
          y1: t,
          fl: [[y, t, f[1]]],
        });
      y = t;
    });
  }
  const ed = ' stroke="var(--mute)" stroke-width=".6"';
  sA.forEach((g) => {
    const { v0, v1, y0, y1 } = g;
    o.push(
      pg(
        [
          [0, v0, y0],
          [F, v0, y0],
          [F, v0, y1],
          [0, v0, y1],
        ],
        'var(--bf)',
        ed,
      ),
      pg(
        [
          [F, v0, y0],
          [F, v1, y0],
          [F, v1, y1],
          [F, v0, y1],
        ],
        'var(--bs)',
        ed,
      ),
      pg(
        [
          [0, v0, y1],
          [F, v0, y1],
          [F, v1, y1],
          [0, v1, y1],
        ],
        'var(--bt)',
        ed,
      ),
    );
    g.fl.forEach(([a, b, kd], i) => {
      if (kd !== 'res')
        o.push(
          pg(
            [
              [0, v0, a],
              [F, v0, a],
              [F, v0, b],
              [0, v0, b],
            ],
            zc,
            ' fill-opacity=".28"',
          ),
          pg(
            [
              [F, v0, a],
              [F, v1, a],
              [F, v1, b],
              [F, v0, b],
            ],
            zc,
            ' fill-opacity=".22"',
          ),
        );
      if (i)
        o.push(
          ln([0, v0, a], [F, v0, a], 'stroke="var(--mute)" stroke-opacity=".45" stroke-width=".6"'),
          ln([F, v0, a], [F, v1, a], 'stroke="var(--mute)" stroke-opacity=".35" stroke-width=".6"'),
        );
    });
  });
  o.push(pg(onF(ev), 'none', ' stroke="#ef4444" stroke-width="2" stroke-linejoin="round"'));
  if (pp)
    for (let h = q.cap + app.S.resH; h < q.lim - 0.01; h += app.S.resH) {
      const st = 'stroke="#fb7185" stroke-width=".8" stroke-dasharray="3 3"';
      o.push(ln([0, vc, h], [F, vc, h], st), ln([F, vc, h], [F, q.vr, h], st));
    }
  if (pp) o.push(pg(onF(pp), 'rgba(251,113,133,.12)', ' stroke="#fb7185" stroke-width="1.5" stroke-dasharray="4 3"'));
  const dash = 'stroke="var(--mute)" stroke-dasharray="3 3"';
  if (q.cap > q.swMax + 0.5)
    o.push(
      ln([F, 0, q.swMax], [F, 0, q.cap], 'stroke="#ef4444" stroke-width=".9" stroke-dasharray="3 3"'),
      ln([F, 0, q.cap], [F, vc, q.cap], 'stroke="#ef4444" stroke-width=".9" stroke-dasharray="3 3"'),
    );
  const wl = (h, t, dy) => {
    const A = P(0, 0, h);
    o.push(
      `<line x1="${A[0] - 14}" x2="${A[0]}" y1="${A[1]}" y2="${A[1]}" ${dash}/>`,
      `<text x="${A[0] - 16}" y="${A[1] + dy}" text-anchor="end">${t}</text>`,
    );
  };
  wl(q.swMax, `max wall <tspan class="v">${f1(q.swMax)}</tspan>`, 3);
  if (q.mw < q.swMax - 0.5)
    wl(q.mw, `min wall <tspan class="v">${f1(q.mw)}</tspan>`, (q.swMax - q.mw) * k < 13 ? 12 : 3);
  if (q.cap > q.swMax + 0.5) {
    const h = (q.swMax + q.cap) / 2,
      A = P(F, Math.min(q.vr, (h - q.swMax) / q.sl), h);
    o.push(`<text x="${A[0] - 5}" y="${A[1]}" text-anchor="end" class="e">slope ${f1(q.sl)}:1</text>`);
  }
  const dim = (b, lab, below) => {
    if (!(b.d > 0)) return;
    const A = P(F, 0, b.wb),
      B = P(F, b.d, b.wb),
      dy = below ? 6 : -5;
    o.push(
      `<line x1="${A[0]}" y1="${A[1] + dy}" x2="${B[0]}" y2="${B[1] + dy}" stroke="var(--ink)"${below ? ' stroke-dasharray="3 2"' : ''}/>`,
      `<text x="${B[0] + 3}" y="${B[1] + dy + (below ? 9 : -1)}" class="v">${f1(b.d)}${lab}</text>`,
    );
  };
  dim(q.A, ' ft', 0);
  if (q.rear > 0) {
    const A = P(F, q.vr, 0),
      B = P(F, q.Ld, 0);
    o.push(
      `<line x1="${A[0]}" y1="${A[1] + 8}" x2="${B[0]}" y2="${B[1] + 8}" stroke="var(--mute)"/>`,
      `<text x="${(A[0] + B[0]) / 2 + 6}" y="${(A[1] + B[1]) / 2 + 22}">rear <tspan class="v">${f1(q.rear)}</tspan></text>`,
    );
  }
  {
    const A = P(F / 2, -q.W / 2, 0);
    o.push(`<text x="${A[0]}" y="${A[1] + 4}" text-anchor="middle">${q.W} ft street</text>`);
  }
  const rl = [[q.cap, `cap <tspan class="v">${f1(q.cap)}</tspan>`, '']];
  if (ptsOn) rl.push([q.lim, `<tspan class="v">${f1(q.lim)}</tspan> with points`, 'p']);
  if (q.nc) rl.push([q.comTop, `${q.nc} commercial`, '']);
  const lab = rl
    .map(([h, t, cl]) => ({
      y: P(F, q.vr, h)[1] + 3,
      t,
      cl,
    }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < 12) lab[i].y = lab[i - 1].y + 12;
  lab.forEach((l) => o.push(`<text x="${R0}" y="${l.y}"${l.cl ? ` class="${l.cl}"` : ''}>${l.t}</text>`));
  return `<svg class="rs" viewBox="0 0 ${VW.toFixed(0)} ${HH.toFixed(0)}" role="img" aria-label="Ring ${q.r + 1}, ${q.wide ? 'wide' : 'narrow'} street, seen from the street">${o.join('')}</svg>`;
}

export function ringDraw() {
  if (!app.D) return;
  const iso = app.S.ringView === 'iso';
  document
    .querySelectorAll('#rview button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.rv === app.S.ringView));
  const P = withD(() =>
    [0, 1, 2].map((r) => ({
      n: prof(r, false),
      w: prof(r, true),
    })),
  );
  const Wmax = Math.max(...P.map((q) => q.w.W), app.S.street),
    Ld = app.S.lotD,
    tp = (q) => Math.max(q.cap, app.S.pts > 0 ? q.cap + app.D.pts * 10 : 0),
    topN = Math.max(...P.map((q) => tp(q.n))),
    topW = Math.max(...P.map((q) => tp(q.w)));
  const F = (r) => Math.min(80, Math.max(20, lotsFor(r, app.D.minLotSF[r]) * app.S.lotW)),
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
        `<tr><td><span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1}</td><td>${fmt(app.D.minLotSF[r])}</td><td>${lotsFor(r, app.D.minLotSF[r])}</td><td>${n0(q.n.swMax)} / ${n0(q.w.swMax)}</td><td>${n0(app.D.minWallR[r])}</td><td>${n0(q.n.cap)} / ${n0(q.w.cap)}</td><td>${q.n.sl}:1 / ${q.w.sl}:1</td><td>${n0(app.D.stepMinR[r])}</td><td>${n0(q.n.rear)}</td><td>${app.D.rearFromR[r] === 'c' ? 'Commercial' : 'Ground floor'}</td><td>${pc ? app.D.comPct[r] + '%' : app.D.comFl[r]}</td><td>+${n0(app.D.pts * 10)}</td></tr>`,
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

export function legend() {
  const ring = app.S.colorBy === 'ring',
    sw = (c, l, b) =>
      `<span><i style="background:var(--${c})${b ? ';border-color:var(--' + c + ')' : ''}"></i>${l}</span>`;
  let h = (
    ring
      ? [
          ['g0', 'Ring 1'],
          ['g1', 'Ring 2'],
          ['g2', 'Ring 3'],
        ]
      : [
          ['com', 'Commercial base'],
          ['resMix', 'Mixed use, homes above'],
          ['res', 'Residential'],
          ['off', 'Office'],
          ['mfg', 'Manufacturing'],
        ]
  )
    .concat([
      ['pts', 'Points height'],
      ['row', 'Existing and holdouts'],
    ])
    .map(([c, l]) => sw(c, l))
    .join('');
  if (app.S.zv)
    h += [
      ['z1', 'Ring 1 zone'],
      ['z2', 'Ring 2 zone'],
      ['z3', 'Ring 3 zone'],
      ['zi', 'Industrial'],
    ]
      .map(([c, l]) => sw(c, l, 1))
      .join('');
  if (app.S.sfo)
    h +=
      SF.map((t) => `<span><i style="background:${t[2]}"></i>${t[1]}</span>`).join('') +
      sw('f3', 'Upper commercial and office');
  $('legend').innerHTML = h;
}

/* ---------- camera ---------- */

export function init1() {
  app.down = null;
  app.painting = false;
}

export function init2() {
  pinsEl = $('pins');
  app.pinDrag = null;
  pinsEl.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.pin');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    app.pinDrag = {
      kind: b.dataset.kind,
      idx: +b.dataset.idx || 0,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      el: b,
    };
    try {
      b.setPointerCapture(e.pointerId);
    } catch (x) {}
    app.ctl.enabled = false;
    b.classList.add('drag');
  });
  pinsEl.addEventListener('pointermove', (e) => {
    const d = app.pinDrag;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    const rc = cast(e);
    if (!rc.g) return;
    if (d.kind === 'station') {
      let bi = 0,
        bj = 0,
        bd = 1e9,
        be = 1e9;
      app.G.ax.forEach((v, i) => {
        const q = Math.abs(v + app.G.aw[i] / 2 - rc.g.x);
        if (q < bd) {
          bd = q;
          bi = i;
        }
      });
      app.G.az.forEach((v, k) => {
        const q = Math.abs(v + app.G.sw[k] / 2 - rc.g.z);
        if (q < be) {
          be = q;
          bj = k;
        }
      });
      const cur = app.S.stations[d.idx];
      if (cur && (cur[0] !== bi || cur[1] !== bj)) {
        app.S.stations[d.idx] = [bi, bj];
        if (app.S.ringFollow && app.S.centerAuto) autoZones('follow');
        rebuild();
      }
    } else {
      const nx = Math.round(rc.g.x / 10) * 10,
        nz = Math.round(rc.g.z / 10) * 10,
        c = centerXY();
      if (nx !== c[0] || nz !== c[1]) {
        app.S.center = [nx, nz];
        app.S.centerAuto = false;
        if (app.S.ringFollow) autoZones('follow');
        rebuild();
      }
    }
  });
  pinsEl.addEventListener('pointerup', endPin);
  pinsEl.addEventListener('pointercancel', endPin);
  paintSeen = new Set();
  app.dragB = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    app.down = [e.clientX, e.clientY, performance.now()];
    if (
      (app.S.tool === 'custom' || app.S.tool === 'inspect') &&
      e.button === 0 &&
      e.isPrimary &&
      app.sel &&
      app.sel.kind === 'b'
    ) {
      const { bld, hit } = cast(e);
      if (bld && bld.fk && bld.fk === app.sel.fk && bld.start === app.sel.start) {
        const lt0 = hit && lotAt(hit.x, hit.z),
          off = lt0 && lt0.fk === bld.fk ? clamp(lt0.lot - bld.start, 0, bld.n - 1) : Math.floor(bld.n / 2);
        app.dragB = {
          fk: bld.fk,
          gi: bld.gi,
          n: bld.n,
          i: bld.i,
          k: bld.k,
          start: bld.start,
          moved: false,
          y: hit ? hit.y : 0,
          hx: hit ? hit.x : 0,
          hz: hit ? hit.z : 0,
          off,
        };
        app.ctl.enabled = false;
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch (_) {}
        renderer.domElement.style.cursor = 'grabbing';
        $('hchip').hidden = true;
      }
    }
  });
  app.foldT = 0;
  app.overPop = false;
  renderer.domElement.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(app.foldT);
    app.foldT = setTimeout(foldNow, 450);
  });
  $('addPop').addEventListener('pointerenter', () => {
    app.overPop = true;
    clearTimeout(app.foldT);
  });
  $('addPop').addEventListener('pointerleave', () => {
    app.overPop = false;
  });
  document.querySelector('.rail').addEventListener('pointerenter', () => clearTimeout(app.foldT));
  $('popX').onclick = (e) => {
    e.stopPropagation();
    app.popFold = true;
    app.overPop = false;
    $('addPop').hidden = true;
  };
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (app.painting && e.isPrimary) (app.S.tool === 'station' ? stationAt : paintAt)(e);
    if (app.dragB) {
      const q = castAt(e, app.dragB.y),
        lt = q && lotAt(q.x, q.z);
      if (!lt || lt.fk !== app.dragB.fk) return;
      const want = clamp(lt.lot - app.dragB.off, 0, 1e9);
      let guard = 0;
      while (guard++ < 40 && want !== app.dragB.start) {
        const dir = want > app.dragB.start ? 1 : -1,
          ng = moveBy(app.dragB, dir);
        if (ng == null) break;
        app.dragB.gi = ng;
        app.dragB.start += dir;
        app.dragB.moved = true;
      }
    }
  });
  renderer.domElement.addEventListener('dblclick', (e) => {
    if (app.S.tool === 'eye') return;
    const rc = cast(e),
      p = rc.hit || (rc.g && new THREE.Vector3(rc.g.x, 0, rc.g.z));
    if (!p) return;
    const d = new THREE.Vector3(p.x, 0, p.z).sub(app.ctl.target);
    d.y = 0;
    app.ctl.target.add(d);
    app.cam.position.add(d);
    if (app.cam === ocam) {
      app.cam.zoom = clamp(app.cam.zoom * 1.8, 1, 40);
      app.cam.updateProjectionMatrix();
    } else {
      const v = app.cam.position.clone().sub(app.ctl.target).multiplyScalar(0.55);
      app.cam.position.copy(app.ctl.target).add(v);
    }
    app.ctl.update();
  });
  addEventListener('pointerup', (e) => {
    app.painting = false;
    if (app.dragB) {
      const m = app.dragB.moved;
      app.dragB = null;
      app.ctl.enabled = true;
      renderer.domElement.style.cursor = '';
      if (m) {
        app.down = null;
        save();
        return;
      }
    }
    if (!app.down) return;
    const dx = e.clientX - app.down[0],
      dy = e.clientY - app.down[1],
      t = performance.now() - app.down[2];
    app.down = null;
    if (dx * dx + dy * dy < 49 && t < 700 && e.target === renderer.domElement) {
      if (app.S.tool === 'zone') {
        paintSeen.clear();
        paintAt(e);
        return;
      }
      if (app.S.tool === 'station') {
        stationAt(e);
        return;
      }
      pick(e);
    }
  });
  app.featMode = false;
  app.popFold = false;
  app.streetMode = null;
  app.parkMode = false;
  app.ringWarn = null;
  app.pendVar = null;
  app.bypassWarn = false;
  app.blockMode = false;
  app.oneMode = false;
  app.pendPlace = null;
  renderCtrls();
  {
    const d = $('ctrls').querySelector('details[data-sec="Display"]');
    if (d) $('dispMod').appendChild(d);
  }
  $('rnd').onclick = () => {
    app.S.seed = (app.S.seed % 9973) + 1;
    app.S.groups = {};
    app.sel = null;
    rebuild();
  };
  $('statsAcc').open = !!app.S.open.Stats;
  $('statsAcc').addEventListener('toggle', () => {
    app.S.open.Stats = $('statsAcc').open;
    save();
  });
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
      app.S[s.k] = clamp(v, s.min, s.max * 4);
      if (['lotW', 'street', 'avenue'].includes(s.k)) app.S.site = 'custom';
      if (['lotW', 'blockLen', 'lotD', 'secX', 'secZ'].includes(s.k)) app.S.groups = {};
      if (s.k === 'secX' || s.k === 'secZ') {
        app.S.zones = null;
        app.S.areas = [];
        app.S.station = null;
        app.S.stations = null;
        app.S.center = null;
        app.S.centerAuto = true;
        app.S.bo = {};
        app.sel = null;
      }
    }
    syncUI(t.type === 'number' ? t : null);
    rebuild();
  });
  ctr.addEventListener('change', (e) => {
    if (e.target.type === 'number' && !e.target.dataset.a) syncUI();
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
  $('iso').onchange = (e) => {
    app.S.isolate = e.target.checked;
    if (app.S.isolate && app.sel) app.focusNext = true;
    rebuild();
  };
  $('meas').onchange = (e) => {
    app.S.measure = e.target.checked;
    save();
    highlight();
  };
  $('pal').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    app.S.paint = b.dataset.p;
    syncUI();
  };
  $('reset').onclick = () => {
    app.S = copy(DEF);
    app.sel = null;
    syncUI();
    build();
    renderTags();
    renderDims();
    fitView();
  };
  $('shuffle').onclick = () => {
    app.S.seed = (app.S.seed % 9973) + 1;
    app.S.groups = {};
    rebuild();
  };
  $('view').onclick = () => {
    useCam(ocam);
    fitView();
  };
  $('dragTog').onclick = () => {
    app.S.drag = app.S.drag === 'pan' ? 'orbit' : 'pan';
    cfgCtl();
    save();
  };
  $('camTog').onclick = () => {
    (app.cam === ocam ? $('persp') : $('view')).click();
  };
  $('clear').onclick = () => {
    $('clearRow').hidden = !$('clearRow').hidden;
  };
  $('clear2').onclick = () => setClear($('clearPop').hidden);
  $('clearScrim').onclick = () => setClear(false);
  $('add').onclick = () => {
    $('addPop').hidden = !$('addPop').hidden;
    $('clearPop').hidden = true;
  };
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
  $('addPop').addEventListener('click', (e) => {
    const q = e.target.closest('[data-rp]');
    if (q) {
      app.S.addRing = q.dataset.rp;
      app.hovKey = '';
      syncUI();
      save();
    }
    const t = e.target.closest('[data-at]');
    if (t) {
      app.S.addType = t.dataset.at;
      app.hovKey = '';
      syncUI();
      save();
    }
    const sh = e.target.closest('[data-sh]');
    if (sh) {
      app.S.areaShare = +sh.dataset.sh;
      app.hovKey = '';
      syncUI();
      save();
    }
    const so = e.target.closest('[data-so]');
    if (so) {
      const v = so.dataset.so;
      if (v === 'park' || v === 'vac') {
        app.featMode = true;
        app.oneMode = true;
        app.blockMode = false;
        app.streetMode = null;
        app.S.tool = 'custom';
        app.S.addType = v;
        app.sel = null;
        app.hovKey = '';
        syncUI();
        rebuild();
        return;
      }
      app.featMode = false;
      if (v === 'under' || v === 'elev') {
        addStation(v === 'elev' ? 'e' : null);
        syncUI();
        return;
      }
      app.streetMode = v;
      app.S.tool = 'street';
      app.sel = null;
      syncUI();
      rebuild();
      return;
    }
    const w = e.target.closest('[data-w]');
    if (w && app.ringWarn) {
      const r = app.ringWarn;
      app.ringWarn = null;
      if (w.dataset.w === 'cancel') {
        syncUI();
        return;
      }
      if (w.dataset.w === 'convert') {
        for (let f = 0; f < 4; f++) {
          const fk = `${r.bk.i},${r.bk.k},${f}`;
          for (const key in app.S.bo) if (key.startsWith(fk + ':') && app.S.bo[key].ring) delete app.S.bo[key].ring;
        }
        app.bypassWarn = true;
      } else {
        app.pendVar = r.target;
        app.bypassWarn = true;
      }
      syncUI();
      customTap(r.bld, r.g);
    }
  });
  $('addPop').onclick = (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    let a = b.dataset.add;
    if (a === 'station') a = 'stn';
    app.streetMode = null;
    app.parkMode = false;
    app.ringWarn = null;
    if (app.S.tool === 'eye') {
      useCam(ocam);
      fitView();
    }
    app.featMode = false;
    app.oneMode = a === 'one';
    app.blockMode = a === 'block';
    if (app.oneMode && (app.S.addType === 'park' || app.S.addType === 'vac')) app.S.addType = 'mixed';
    app.S.tool = app.oneMode || app.blockMode ? 'custom' : a;
    app.sel = null;
    syncUI();
    rebuild();
  };
  $('addDone').onclick = () => {
    app.featMode = false;
    app.S.tool = 'inspect';
    app.streetMode = null;
    app.parkMode = false;
    app.ringWarn = null;
    app.pendVar = null;
    $('addPop').hidden = true;
    syncUI();
    rebuild();
  };
  $('eyeBtn').onclick = () => {
    if (app.S.tool === 'eye') {
      app.S.tool = 'inspect';
      useCam(ocam);
      fitView();
    } else {
      app.S.tool = 'eye';
      app.eye = null;
      app.sel = null;
      $('addPop').hidden = true;
    }
    syncUI();
    rebuild();
  };
  new MutationObserver(() => {
    const h = $('mbody').querySelector(':scope>h3');
    if (h) {
      $('mtitle').textContent = h.textContent;
      h.remove();
    }
  }).observe($('mbody'), {
    childList: true,
  });
  $('mclose').onclick = () => {
    app.sel = null;
    rebuild();
  };
  $('measBtn').onclick = () => {
    app.S.measure = !app.S.measure;
    save();
    syncUI();
    highlight();
  };
  $('mzoom').onclick = () => focusSel();
}

export function init3() {
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.isContentEditable || (/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(t.tagName) && t.tagName !== 'BUTTON')))
      return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && !$('clearPop').hidden) {
      setClear(false);
      return;
    }
    if (
      (e.key === 'Escape' && !$('addPop').hidden) ||
      (e.key === 'Escape' && ['custom', 'street', 'stn', 'zone'].includes(app.S.tool))
    ) {
      $('addDone').click();
      return;
    }
    const k = e.key.toLowerCase(),
      dir = {
        arrowup: [0, 1],
        w: [0, 1],
        arrowdown: [0, -1],
        s: [0, -1],
        arrowleft: [1, 0],
        a: [1, 0],
        arrowright: [-1, 0],
        d: [-1, 0],
      }[k];
    if (k === '+' || k === '=') {
      zoomBy(1.2);
      e.preventDefault();
      return;
    }
    if (k === '-' || k === '_') {
      zoomBy(1 / 1.2);
      e.preventDefault();
      return;
    }
    if (k === 'f') {
      if ($('fit')) $('fit').click();
      return;
    }
    if (!dir) return;
    e.preventDefault();
    const fwd = new THREE.Vector3();
    app.cam.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const span = app.cam === ocam ? (ocam.top - ocam.bottom) / ocam.zoom : app.cam.position.distanceTo(app.ctl.target),
      st = span * (e.shiftKey ? 0.16 : 0.06);
    const mv = right.multiplyScalar(dir[0] * st).add(fwd.multiplyScalar(dir[1] * st));
    app.cam.position.add(mv);
    app.ctl.target.add(mv);
    app.ctl.update();
  });
  document.querySelectorAll('[data-rt]').forEach((b) => {
    b.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && b.getAttribute('aria-pressed') === 'true' && app.popFold) {
        app.popFold = false;
        syncUI();
      }
    });
    b.onclick = () => {
      const v = b.dataset.rt,
        on = b.getAttribute('aria-pressed') === 'true';
      if (on) {
        if (app.popFold) {
          app.popFold = false;
          syncUI();
          return;
        }
        const d = $('addDone');
        if (d) d.click();
        return;
      }
      app.popFold = false;
      const t = $('addPop').querySelector(`[data-add="${v}"]`);
      if (t) t.click();
    };
  });
  $('zin').onclick = () => zoomBy(1.25);
  $('zout').onclick = () => zoomBy(1 / 1.25);
  $('hideBtn').onclick = () => {
    const h = document.body.classList.toggle('nomods');
    $('hideBtn').setAttribute('aria-pressed', h);
  };
  $('clearPop').onclick = (e) => {
    if (e.target.closest('[data-clear]')) {
      setClear(false);
      $('clearRow').onclick(e);
    }
  };
  $('clearRow').onclick = (e) => {
    const b = e.target.closest('[data-clear]');
    if (!b) return;
    $('clearRow').hidden = true;
    if (b.dataset.clear === 'cancel') return;
    if (b.dataset.clear === 'canvas') {
      app.S.secX = 1;
      app.S.secZ = 1;
      app.S.stations = null;
      app.S.station = null;
      app.S.center = null;
      app.S.centerAuto = true;
      app.S.av = null;
      app.S.st = null;
      app.S.zones = Array(9).fill('blank');
      app.S.areas = [];
      app.S.groups = {};
      app.S.bo = {};
      app.S.sf = {};
      app.sel = null;
      syncUI();
      rebuild();
      setTimeout(fitView, 60);
      return;
    }
    app.S.zones = app.S.zones.map(() => 'blank');
    app.S.areas = [];
    app.S.elev = {};
    app.S.groups = {};
    app.S.bo = {};
    app.S.sf = {};
    app.sel = null;
    syncUI();
    rebuild();
  };
  $('fit').onclick = () => {
    if (app.S.tool === 'eye') {
      app.S.tool = 'inspect';
      syncUI();
      rebuild();
    }
    useCam(ocam);
    fitView();
  };
  $('persp').onclick = () => {
    useCam(pcam);
    fitView();
  };
}

export function init4() {
  app.eye = null;
}

export function init5() {
  readColors();
  syncUI();
  build();
  renderTags();
  renderDims();
  fitView();
}

export function init6() {
  /* test hook: read-only views for automated tests. Changes nothing. */
  window.__hub = {
    get S() {
      return app.S;
    },
    get G() {
      return app.G;
    },
    get B() {
      return app.B;
    },
    get sel() {
      return app.sel;
    },
    get busy() {
      return app.pend || !!app.pendPlace || !!app.dragB;
    },
    cam() {
      return {
        pos: app.cam.position.toArray(),
        target: app.ctl.target.toArray(),
        zoom: app.cam.zoom,
        ortho: app.cam === ocam,
      };
    },
    screen(x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(app.cam),
        r = renderer.domElement.getBoundingClientRect();
      return {
        x: r.left + ((v.x + 1) / 2) * r.width,
        y: r.top + ((1 - v.y) / 2) * r.height,
      };
    },
    lotPoint(fk, lot, v) {
      const F = app.G.faces[fk],
        s = app.G.faceSizes[fk];
      if (!F || !s) return null;
      const n = s.reduce((a, c) => a + c, 0),
        uw = F.len / n,
        p = F.pt((lot + 0.5) * uw, v == null ? app.S.lotD / 2 : v);
      return {
        x: p[0],
        z: p[1],
      };
    },
    blockCenter(i, k) {
      return {
        x: app.G.bx[i] + app.G.L / 2,
        z: app.G.bz[k] + app.G.D / 2,
      };
    },
  };
}
