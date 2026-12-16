import THREE from '../three-global.js';
import { app } from '../app.js';
import { centerXY, interXY, stationY } from '../layout/hub.js';
import { tickBackground } from './background.js';
import { fitLabels } from './cameras.js';
import { computeAnchor, selRect } from './highlight.js';
import { ocam, renderer, scene } from './renderer.js';
import { renderHandles } from '../tools/lines.js';
import { pinsEl, renderPins } from '../tools/station.js';
import { $, clamp } from '../util.js';

export const pv = new THREE.Vector3();
const pc = new THREE.Vector3();

export function init() {
  (function loop() {
    requestAnimationFrame(loop);
    try {
      app.ctl.update();
      tickBackground();
      renderer.render(scene, app.cam);
      renderPins();
      pinsEl.hidden = app.S.tool === 'eye';
      if (!pinsEl.hidden)
        [...pinsEl.children].forEach((el) => {
          const st = el.dataset.kind === 'station' && app.S.stations && app.S.stations[+el.dataset.idx],
            q = el.dataset.kind === 'center' ? centerXY() : st ? interXY(st) : null;
          if (!q) return;
          pv.set(q[0], Math.max(1, st ? stationY(st) : 0), q[1]).project(app.cam);
          el.hidden = pv.z > 1 || pv.z < -1;
          el.style.left = ((pv.x + 1) / 2) * app.VW + 'px';
          el.style.top = ((1 - pv.y) / 2) * app.VH + 'px';
        });
      renderHandles();
      const mini = $('mini');
      if (!mini.hidden) {
        const an =
          app.sel && (app.sel.kind === 'station' || app.sel.kind === 'center') ? computeAnchor() : app.miniAnchor;
        if (false) {
          const mw = mini.offsetWidth,
            mh = mini.offsetHeight,
            R = selRect(an),
            maxL = app.VW - mw - 436,
            maxT = Math.max(64, app.VH - mh - 16);
          let l,
            t = clamp((R[1] + R[3]) / 2 - mh / 2, 64, maxT);
          if (R[2] + 20 <= maxL) l = R[2] + 20;
          else if (R[0] - mw - 20 >= 16) l = R[0] - mw - 20;
          else {
            l = clamp((R[0] + R[2]) / 2 - mw / 2, 16, Math.max(16, maxL));
            t = R[1] - mh - 20 >= 64 ? R[1] - mh - 20 : R[3] + 20 <= maxT ? R[3] + 20 : maxT;
          }
          mini.style.left = l + 'px';
          mini.style.top = t + 'px';
        }
      }
      $('dims').hidden = app.S.tool === 'eye';
      for (let j = 0; j < app.dimsL.length; j++) {
        const e = app.dimEls[j];
        if (!e) continue;
        pv.copy(app.dimsL[j].p).project(app.cam);
        if (pv.z > 1 || pv.z < -1) {
          e.hidden = true;
          continue;
        }
        e.hidden = false;
        e.style.left = ((pv.x + 1) / 2) * app.VW + 'px';
        e.style.top = ((1 - pv.y) / 2) * app.VH + 'px';
      }
      {
        const near =
          app.cam === ocam
            ? (ocam.top - ocam.bottom) / ocam.zoom < 1400
            : app.cam.position.distanceTo(app.ctl.target) < 1800;
        $('labels').hidden = !near || app.S.tool === 'eye';
        app.selG.children.forEach((o) => {
          if (o.userData.meas) o.visible = near;
        });
      }
      {
        // the selection panel takes the rules' place, unless it is docked on the left
        const hide = !$('mini').hidden && !app.docked;
        if ($('rulesMod').hidden !== hide) $('rulesMod').hidden = hide;
      }
      $('tags').hidden = app.S.tool === 'eye';
      for (let j = 0; j < app.tags.length; j++) {
        const e = app.tagEls[j];
        if (!e) continue;
        pv.copy(app.tags[j].p).project(app.cam);
        if (pv.z > 1 || pv.z < -1) {
          e.hidden = true;
          continue;
        }
        e.hidden = false;
        e.style.left = ((pv.x + 1) / 2) * app.VW + 'px';
        e.style.top = ((1 - pv.y) / 2) * app.VH + 'px';
      }
      for (let j = 0; j < app.labels.length; j++) {
        const e = app.labelEls[j],
          L = app.labels[j];
        if (!e) continue;
        pv.copy(L.p).project(app.cam);
        if (pv.z > 1 || pv.z < -1) {
          e.hidden = true;
          continue;
        }
        e.hidden = false;
        e.style.left = ((pv.x + 1) / 2) * app.VW + 'px';
        e.style.top = ((1 - pv.y) / 2) * app.VH + 'px';
        if (L.c) {
          // beside a dimension line, on the side away from the building
          const x = pv.x,
            left = x < pc.copy(L.c).project(app.cam).x;
          e.classList.toggle('al', left);
          e.classList.toggle('ar', !left);
        }
      }
      // two frames after a zoom to the selection its labels are drawn and measured
      if (app.fitNext && !--app.fitNext) fitLabels();
    } catch (e) {
      if (!window.__le) {
        window.__le = 1;
        console.error(e);
      }
    }
  })();
  /* test hook: read-only views for automated tests. Changes nothing. */
}
