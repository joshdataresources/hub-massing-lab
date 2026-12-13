import { app } from '../app.js';
import { rebuild } from '../scene/build.js';
import { fitView, useCam, zoomBy } from '../scene/cameras.js';
import { cfgCtl } from '../scene/controls.js';
import { ocam, pcam } from '../scene/renderer.js';
import { save } from '../state/save.js';
import { toolTo } from './flyout.js';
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

export function init2() {}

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
      if (v === 'inspect') {
        // Inspect is the default tool. Its button turns it on and opens its menu, which folds
        // like the other menus when the pointer moves to the board. Pressed again, or Escape,
        // turns it off so taps select nothing.
        if (on) {
          toolTo('view');
          return;
        }
        toolTo('inspect');
        app.popFold = false;
        syncUI();
        return;
      }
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
