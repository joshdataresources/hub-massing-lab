import { app } from '../app.js';
import { emptyBlock, fillBlock } from '../layout/groups.js';
import { ringOf } from '../layout/hub.js';
import { blockAt } from '../layout/lookup.js';
import { rebuild } from '../scene/build.js';
import { cast } from './pointer.js';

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

export function init() {
  paintSeen = new Set();
}
