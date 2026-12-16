import { app } from '../app.js';
import { railAt } from '../layout/decks.js';
import { blockHasEmpty, emptyBlock, fillBlock, isE, moveBy, readGroups, setBo, setLots } from '../layout/groups.js';
import { autoZones } from '../layout/hub.js';
import { setEnd } from '../layout/lines.js';
import { shopTypes } from '../rules/storefronts.js';
import { rebuild } from '../scene/build.js';
import { highlight } from '../scene/highlight.js';
import { FN, SF, SFN, TYPES, ZCOL, ZN } from '../state/catalog.js';
import { save } from '../state/save.js';
import { selList } from '../state/selection.js';
import { buildOnLot } from '../tools/building.js';
import { LINE_NAME, lineOf, lineWhere, removeLine } from '../tools/lines.js';
import { $, clamp, fmt } from '../util.js';
import { dock } from './dock.js';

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
    small = nb.filter((b) => b.small).length;
  return `<dl><dt>Buildings</dt><dd>${nb.length} new, ${hold} holdouts${list.some((b) => b.type === 'exist') ? `, ${list.filter((b) => b.type === 'exist').length} existing` : ''}</dd>
 ${nb.length ? `<dt>Height</dt><dd>${fmt(Math.min(...hs))} to ${fmt(Math.max(...hs))} ft, median ${fmt(median(hs))} ft</dd><dt>Street wall</dt><dd>${fmt(Math.min(...sw))} to ${fmt(Math.max(...sw))} ft built</dd>` : ''}
 <dt>Storefronts</dt><dd>${sf} bays on the ground floor${up ? `, ${up} on the floors above` : ''}</dd>
 ${app.S.minAreaUp > 0 && nb.length ? `<dt>Small sites</dt><dd>${small} of ${nb.length} stop at the street wall</dd>` : ''}
 <dt>Floor area</dt><dd>${fmt(gfa)} sq ft${lotArea ? `, FAR ${(gfa / lotArea).toFixed(1)}` : ''}</dd></dl>${mixHTML(nb)}`;
}

export function mixHTML(nb) {
  const c = {};
  nb.forEach((b) => shopTypes(b).forEach((t) => (c[t] = (c[t] || 0) + 1)));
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
  dock();
  $('card').hidden = toMini || ['inspect', 'custom', 'view'].includes(app.S.tool);
  const el = toMini ? $('mbody') : $('card');
  if (app.sel && app.sel.kind === 'station') {
    const q = app.S.stations[app.sel.idx];
    if (!q) {
      app.sel = null;
      return card();
    }
    const up = q[2] === 'e',
      on = railAt(app.S.elev, q, app.S.elevEnds);
    el.innerHTML = `<h3>Station ${app.sel.idx + 1}</h3><p class="where">Drag the pin to move it. It snaps to the nearest intersection. ${app.S.stations.length > 1 ? `There are ${app.S.stations.length} stations. The hub center sits between them unless you moved it.` : ''}</p><label class="chk"><input type="checkbox" id="stEl" ${up ? 'checked' : ''}>Elevated</label>${up ? `<p class="note chkn" id="stElN">${on ? `It sits on the elevated rail line along this ${on[0] === 'a' ? 'avenue' : 'street'}.` : 'No elevated rail line runs through this corner yet. Add one with Features.'}</p>` : ''}<label class="chk"><input type="checkbox" id="rf" ${app.S.ringFollow ? 'checked' : ''}>Rings follow the pins</label>${app.S.stations.length > 1 ? '<div class="btns"><button class="btn" id="rmst">Remove this station</button></div>' : ''}`;
    $('rf').onchange = (e) => {
      app.S.ringFollow = e.target.checked;
      save();
    };
    $('stEl').onchange = (e) => {
      app.S.stations[app.sel.idx] = e.target.checked ? [q[0], q[1], 'e'] : [q[0], q[1]];
      rebuild();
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
  if (app.sel && app.sel.kind === 'line') {
    const q = lineOf(app.sel.key);
    if (!q) {
      app.sel = null;
      return card();
    }
    const half = (q.isA ? app.G.Z : app.G.W) / 2,
      edges = q.a0 === -half && q.a1 === half,
      own = app.S.stations.filter((o) => railAt({ [q.key]: q.kind }, o, app.S.elevEnds)),
      up = own.filter((o) => o[2] === 'e').length;
    el.innerHTML = `<h3>${LINE_NAME[q.kind]}</h3><p class="where">${lineWhere(q)}. ${fmt(q.a1 - q.a0)} ft long${edges ? ', edge to edge' : ''}.</p><p class="note" style="margin:0 0 6px">Drag the line to move it to another ${q.isA ? 'avenue' : 'street'}.${own.length ? ` Its ${own.length > 1 ? 'stations move' : 'station moves'} with it.` : ''} Drag the white dot at either end to change its length.</p><div class="btns">${edges ? '' : '<button class="btn" id="lnFull">Run edge to edge</button>'}<button class="btn" id="lnDel">Remove this line</button></div>${up ? `<p class="note">Removing it brings its elevated ${up > 1 ? 'stations' : 'station'} down to the ground.</p>` : ''}`;
    if ($('lnFull'))
      $('lnFull').onclick = () => {
        setEnd(app.S, q.key, 0, null);
        setEnd(app.S, q.key, 1, null);
        rebuild();
      };
    $('lnDel').onclick = () => removeLine(q.key);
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
    el.innerHTML = `<h3>${app.streetMode === 'rail' ? 'Elevated rail' : 'Elevated highway'}</h3><p class="where">Tap an avenue or street to add a line. Drag a line to move it, or drag the dots at its ends to change its length. Tap a line again to remove it. The structure is schematic. Its heights are under Lots and streets. Zoning next to it does not change yet.</p>`;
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
    el.innerHTML = `<h3>Industrial building</h3><p class="where">${blockName(b.i, b.k)}. Context massing only, ${b.H} ft.</p>`;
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
    // the row shares one street wall (see alignRow)
    rowWall = b.swRow != null,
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
 ${app.S.pts > 0 ? `<div class="crow frow"><span>Points</span><span class="step"><button id="ptm" aria-label="One point fewer" ${b.pts > 0 ? '' : 'disabled'}>−</button><span id="ptn" aria-live="polite">${b.pts} of ${app.S.pts}, +${b.pts * 10} ft</span><button id="ptp" aria-label="One point more" ${b.pts < app.S.pts ? '' : 'disabled'}>+</button></span></div>${ptsNote(b)}` : ''}
 <div class="crow frow"><label for="bvar">Variance</label><select id="bvar"><option value="">None, block rules</option>${['r1', 'r2', 'r3'].map((v) => `<option value="${v}" ${(app.S.bo[b.fk + ':' + b.start] || {}).ring === v ? 'selected' : ''}>${ZN[v][0]} rules</option>`).join('')}</select></div>${b.variance ? `<p class="note warn" style="margin:0 0 8px">Variance: ${b.variance}.</p>` : ''}
 ${b.endA || b.endB ? `<div class="row"><span>Corner faces</span><div class="seg" role="group" aria-label="Corner faces"><button id="fav" aria-pressed="${b.src !== 3}">Avenue</button><button id="fst" aria-pressed="${b.src === 3}">Side street</button></div></div>` : ''}
 <div class="own"><p class="eyebrow">This building only</p>
 <div class="row"><label for="oh">Height</label><span class="num"><input type="number" id="ohn" min="0" max="100" step="5" value="${Math.round(b.frac * 100)}">% of allowed</span><input type="range" id="oh" min="0" max="100" step="5" value="${Math.round(b.frac * 100)}" style="--p:${Math.round(b.frac * 100)}%" aria-label="Height, percent of allowed"></div>
 <div class="row"><label for="ow">${rowWall ? 'Row street wall' : 'Street wall'}</label><span class="num"><input type="number" id="own" min="30" max="100" step="5" value="${Math.round((b.swFrac || 1) * 100)}">% of allowed</span><input type="range" id="ow" min="30" max="100" step="5" value="${Math.round((b.swFrac || 1) * 100)}" style="--p:${Math.round((((b.swFrac || 1) * 100 - 30) / 70) * 100)}%" aria-label="Street wall, percent of allowed"></div>
 <div class="crow frow"><label for="otag">Label</label><input type="text" id="otag" maxlength="24" placeholder="Iteration A" value=""></div>
 ${b.own || b.tag ? '<button class="btn" id="oreset">Back to the ring rules</button>' : ''}
 <p class="note">Changes here move only this building${rowWall ? ', except the street wall, which every building in the row shares' : ''}. Rules still cap it: height stops at the allowed height, and the setback follows the slope.</p></div>
 <dl><dt>Fronts</dt><dd>${b.face.front === 'avenue' ? 'Avenue' : 'Street'}, ${b.face.W} ft, ${b.face.W >= 75 ? 'wide' : 'narrow'}.${via}</dd>
 <dt>Lot area</dt><dd>${fmt(b.area)} sq ft, ${app.S.lotD} ft deep${b.small ? `. <span class="warn">Under the ${fmt(app.S.minAreaUp)} sq ft minimum, so it stops at the street wall</span>` : ''}</dd>
 <dt>Multiple</dt><dd>${b.m} (${b.wide ? 'wide' : 'narrow'} street, ${z[0]})</dd>
 <dt>Street wall</dt><dd>${fmt(b.swA)} ft allowed (${swHow}), ${fmt(b.swBuilt)} ft built${rowWall ? ', shared with its row' : ''}</dd>
 <dt>Setback</dt><dd>${b.nf > b.np ? (b.d2 > b.d + 0.05 ? `${b.d.toFixed(1)} ft above the street wall, ${b.d2.toFixed(1)} ft above the cap, slope ${b.slope}:1` : `${b.d.toFixed(1)} ft, one step above the street wall, slope ${b.slope}:1`) : 'None, the building stays under the street wall'}</dd>
 <dt>Height</dt><dd>${fmt(b.H)} ft of ${fmt(b.cap)} ft cap${b.ptsN ? `, ${fmt(b.lim)} ft with ${b.ptsN} ${b.ptsN > 1 ? 'points' : 'point'}` : ''}${b.cut ? '. Trimmed so the upper floors fit behind the slope and rear yard' : ''}</dd>
 <dt>Floors</dt><dd>${[b.nCom && `${b.nCom} commercial at ${app.S.comH} ft`, b.nOff && `${b.nOff} office at ${app.S.comH} ft`, b.nMfg && `${b.nMfg} manufacturing at ${app.S.mfgH} ft`, b.nRes && `${b.nRes} residential at ${app.S.resH} ft`].filter(Boolean).join(', ')}${b.nPts ? `. Top ${b.nPts} in points height` : ''}</dd>
 <dt>Storefronts</dt><dd>${b.storefronts ? `${b.storefronts} ${b.storefronts > 1 ? 'bays' : 'bay'} on the ground floor, ${fmt(fr / b.bays)} ft each` : 'None on the ground floor'}${b.upperCom ? `, ${b.upperCom} on the floors above` : ''}</dd>
 <dt>Rear yard</dt><dd>${b.rear} ft, above floor ${Math.min(b.full, b.np)}</dd>
 <dt>Floor area</dt><dd>${fmt(b.gfa)} sq ft, FAR ${(b.gfa / b.area).toFixed(1)} on its lot</dd></dl>${comPickers(b)}`;
  el.querySelectorAll('.sfgrid select').forEach(
    (x) =>
      (x.onchange = () => {
        const j = +(x.dataset.j || 0),
          key = j ? `${b.fk}:${b.start}:${j}:${x.dataset.q}` : `${b.fk}:${b.start}:${x.dataset.q}`;
        app.S.sf[key] = x.value;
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
  if ($('ptn')) {
    // Points sit on top of the cap, so a height set by hand gives way to the number picked here
    const pick = (n) => {
      setBo(b, { pts: clamp(n, 0, app.S.pts), frac: null });
      rebuild();
    };
    $('ptm').onclick = () => pick(b.pts - 1);
    $('ptp').onclick = () => pick(b.pts + 1);
  }
  // buildings that share this one's street wall: the new buildings on its frontage, or itself
  const rowMates = () => (b.swRow != null ? app.B.filter((x) => x.fk === b.fk && x.swRow != null) : [b]);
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
    $('ow').onchange = $('own').onchange = (e) => {
      const v = clamp(+e.target.value, 30, 100) / 100;
      rowMates().forEach((x) => setBo(x, { swFrac: v }));
      rebuild();
    };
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
        delete o.pts;
        delete o.swFrac;
        delete o.label;
        // the street wall belongs to the whole row when the row shares one
        rowMates().forEach((x) => delete (app.S.bo[x.fk + ':' + x.start] || {}).swFrac);
        rebuild();
      };
  }
}

/** Why a building shows fewer floors than its points allow, when it does. */
function ptsNote(b) {
  if (!b.ptsN && b.pts)
    return '<p class="note">This site is too small to build above its street wall, so points add nothing.</p>';
  // a whole floor still fits under the height its points allow
  if (!b.ptsN || b.H + app.S.resH > b.lim + 0.01) return '';
  return `<p class="note">${b.cut ? `Not every floor fits here. The setback and rear yard stop it at ${fmt(b.H)} ft.` : `The height set below stops it at ${fmt(b.H)} ft.`}</p>`;
}

/**
 * A use for each bay of each commercial floor, top floor first, bays in order along the street.
 * Each starts with a type from the mix. A type picked here stays.
 */
function comPickers(b) {
  const rows = [];
  b.fl.forEach((f, j) => {
    if (f[1] !== 'com') return;
    if (j === 0 && b.storefronts) rows.push({ j, types: b.sfTypes });
    else if (j > 0 && b.sfUp && b.sfUp[j]) rows.push({ j, types: b.sfUp[j] });
  });
  if (!rows.length) return '';
  const opts = (t) =>
    SF.map((o) => `<option value="${o[0]}" ${o[0] === t ? 'selected' : ''}>${o[1]}</option>`).join('');
  return `<p class="note" style="margin:12px 0 6px">Commercial floors, bay by bay along the street. Neighbors of the same type join into one shop. Turn on Storefront colors to see them on the board.</p>${rows
    .reverse()
    .map(
      ({ j, types }) =>
        `<div class="sffloor"><span class="sfl">${j ? `Floor ${j + 1}` : 'Ground floor'}</span><div class="sfgrid">${types
          .map(
            (t, q) =>
              `<label><span class="sw" style="background:${SFN[t][2]}"></span><select data-j="${j}" data-q="${q}" aria-label="${j ? `Floor ${j + 1}` : 'Ground floor'}, bay ${q + 1}">${opts(t)}</select></label>`,
          )
          .join('')}</div></div>`,
    )
    .join('')}`;
}

export function typeOpts(r, cur) {
  return ['empty', 'mixed', 'res', 'office', ...(r === 2 ? ['mfg'] : []), 'hold']
    .map((t) => `<option value="${t}" ${t === cur ? 'selected' : ''}>${TYPES[t]}</option>`)
    .join('');
}

export function init1() {
  // The panel's title names what is selected: Building, Row or Block. The card's own heading
  // moves into its first line, unless the card already shows it (a building's Type picker).
  const KIND = { b: 'Building', row: 'Row', blk: 'Block' };
  new MutationObserver(() => {
    const h = $('mbody').querySelector(':scope>h3');
    if (h) {
      const t = app.sel && KIND[app.sel.kind],
        w = $('mbody').querySelector(':scope>.where');
      if (t && w && !$('mbody').querySelector('#ty')) w.prepend(`${h.textContent}. `);
      $('mtitle').textContent = t || h.textContent;
      h.remove();
    }
  }).observe($('mbody'), {
    childList: true,
  });
  $('mclose').onclick = () => {
    app.sel = null;
    rebuild();
  };
}

export function init2() {}
