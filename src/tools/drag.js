import { app } from '../app.js';
import { moveBy } from '../layout/groups.js';
import { lotAt } from '../layout/lookup.js';
import { renderer } from '../scene/renderer.js';
import { cast, castAt } from './pointer.js';
import { stationAt } from './station.js';
import { paintAt } from './zones.js';
import { $, clamp } from '../util.js';

export function init1() {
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
}

export function init2() {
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
}
