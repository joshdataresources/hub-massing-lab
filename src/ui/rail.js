import { app } from '../app.js';
import { rebuild } from '../scene/build.js';
import { fitView, useCam, zoomBy } from '../scene/cameras.js';
import { cfgCtl } from '../scene/controls.js';
import { highlight } from '../scene/highlight.js';
import { ocam, pcam } from '../scene/renderer.js';
import { save } from '../state/save.js';
import { syncUI } from './sync.js';
import { $ } from '../util.js';

export function init1() {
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
}

export function init2() {
  $('measBtn').onclick = () => {
    app.S.measure = !app.S.measure;
    save();
    syncUI();
    highlight();
  };
}

export function init3() {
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
}

export function init4() {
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
