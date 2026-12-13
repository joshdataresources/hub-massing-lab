import { app } from '../app.js';
import { rebuild } from '../scene/build.js';
import { fitView } from '../scene/cameras.js';
import { syncUI } from '../ui/sync.js';
import { $ } from '../util.js';

export function setClear(o) {
  $('clearPop').hidden = !o;
  $('clearScrim').hidden = !o;
  if (o) {
    $('addPop').hidden = true;
    setTimeout(() => $('clearPop').querySelector('[data-clear="cancel"]').focus(), 0);
  }
}

export function init1() {
  $('clear').onclick = () => {
    $('clearRow').hidden = !$('clearRow').hidden;
  };
  $('clear2').onclick = () => setClear($('clearPop').hidden);
  $('clearScrim').onclick = () => setClear(false);
}

export function init2() {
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
}
