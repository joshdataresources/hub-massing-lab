import { app } from '../app.js';
import { rebuild } from '../scene/build.js';
import { build } from '../scene/build.js';
import { fitView } from '../scene/cameras.js';
import { renderDims, renderTags } from '../scene/overlays.js';
import { startBoard } from '../state/start-board.js';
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

/** Reset asks first, like Clear, because it puts every setting and the board back to the start. */
export function setReset(o) {
  $('resetPop').hidden = !o;
  $('clearScrim').hidden = !o;
  if (o) {
    $('addPop').hidden = true;
    $('clearPop').hidden = true;
    setTimeout(() => $('resetPop').querySelector('[data-reset="cancel"]').focus(), 0);
  }
}

export function resetAll() {
  app.S = startBoard();
  app.sel = null;
  syncUI();
  build();
  renderTags();
  renderDims();
  fitView();
}

export function shuffle() {
  app.S.seed = (app.S.seed % 9973) + 1;
  app.S.groups = {};
  rebuild();
}

export function init1() {
  $('clear2').onclick = () => {
    $('resetPop').hidden = true;
    setClear($('clearPop').hidden);
  };
  $('clearScrim').onclick = () => {
    setClear(false);
    setReset(false);
  };
  $('resetBtn').onclick = () => setReset($('resetPop').hidden);
  $('resetPop').onclick = (e) => {
    const b = e.target.closest('[data-reset]');
    if (!b) return;
    setReset(false);
    if (b.dataset.reset === 'all') resetAll();
  };
  $('shuffleBtn').onclick = shuffle;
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
      app.S.grow = { n: 0, s: 0, w: 0, e: 0 };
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
    app.S.elevEnds = {};
    app.S.groups = {};
    app.S.bo = {};
    app.S.sf = {};
    app.sel = null;
    syncUI();
    rebuild();
  };
}
