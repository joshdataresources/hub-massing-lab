import { app } from '../app.js';
import { areaAt } from '../layout/lookup.js';
import { areaSnap } from '../rules/areas.js';
import { rebuild } from '../scene/build.js';

export function addArea(bk, x) {
  app.S.areas = app.S.areas || [];
  const ex = areaAt(bk.i, bk.k, x);
  if (ex && ex.t === app.S.addType) app.S.areas = app.S.areas.filter((a) => a !== ex);
  else {
    const [a0, a1] = areaSnap(app.S, app.G, bk.i, bk.k, x);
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
