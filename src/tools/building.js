import { app } from '../app.js';
import { blockHasEmpty, emptyBlock, fillBlock } from '../layout/groups.js';
import { ringOf } from '../layout/hub.js';
import { areaAt, blockAt, isEmptyLot, lotAt } from '../layout/lookup.js';
import { RLOTS } from '../state/derived.js';
import { rebuild } from '../scene/build.js';
import { highlight } from '../scene/highlight.js';
import { AREA, ZN } from '../state/catalog.js';
import { addArea } from './features.js';
import { card } from '../ui/building-card.js';
import { syncUI } from '../ui/sync.js';
import { $, clamp } from '../util.js';

/** Buildings on block bk that were set to their own ring go back to following the block. */
export function clearRingOverrides(bk) {
  for (let f = 0; f < 4; f++) {
    const fk = `${bk.i},${bk.k},${f}`;
    for (const key in app.S.bo) if (key.startsWith(fk + ':') && app.S.bo[key].ring) delete app.S.bo[key].ring;
  }
}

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
    // The Block tool rebuilds the whole block anyway, so it switches rings without asking.
    // Buildings set to their own ring on this block follow the new one.
    if (app.blockMode && !app.bypassWarn && app.S.addRing !== 'auto' && old !== app.S.addRing) clearRingOverrides(bk);
    if (
      !app.blockMode &&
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
