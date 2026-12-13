import { app } from '../app.js';
import { rebuild } from '../scene/build.js';
import { fitView, useCam } from '../scene/cameras.js';
import { ocam, renderer } from '../scene/renderer.js';
import { save } from '../state/save.js';
import { clearRingOverrides, customTap } from '../tools/building.js';
import { addStation } from '../tools/station.js';
import { syncUI } from './sync.js';
import { $ } from '../util.js';

export const foldNow = () => {
  if (app.overPop || app.ringWarn || app.pendPlace || $('addPop').hidden) return;
  app.popFold = true;
  $('addPop').hidden = true;
};

export function init1() {
  app.foldT = 0;
  app.overPop = false;
  renderer.domElement.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(app.foldT);
    app.foldT = setTimeout(foldNow, 450);
  });
  $('addPop').addEventListener('pointerenter', () => {
    app.overPop = true;
    clearTimeout(app.foldT);
  });
  $('addPop').addEventListener('pointerleave', () => {
    app.overPop = false;
  });
  document.querySelector('.rail').addEventListener('pointerenter', () => clearTimeout(app.foldT));
  $('popX').onclick = (e) => {
    e.stopPropagation();
    app.popFold = true;
    app.overPop = false;
    $('addPop').hidden = true;
  };
}

export function init2() {
  $('add').onclick = () => {
    $('addPop').hidden = !$('addPop').hidden;
    $('clearPop').hidden = true;
  };
}

export function init3() {
  $('addPop').addEventListener('click', (e) => {
    const q = e.target.closest('[data-rp]');
    if (q) {
      app.S.addRing = q.dataset.rp;
      app.hovKey = '';
      syncUI();
      save();
    }
    const t = e.target.closest('[data-at]');
    if (t) {
      app.S.addType = t.dataset.at;
      app.hovKey = '';
      syncUI();
      save();
    }
    const sh = e.target.closest('[data-sh]');
    if (sh) {
      app.S.areaShare = +sh.dataset.sh;
      app.hovKey = '';
      syncUI();
      save();
    }
    const so = e.target.closest('[data-so]');
    if (so) {
      const v = so.dataset.so;
      if (v === 'park' || v === 'vac') {
        app.featMode = true;
        app.oneMode = true;
        app.blockMode = false;
        app.streetMode = null;
        app.S.tool = 'custom';
        app.S.addType = v;
        app.sel = null;
        app.hovKey = '';
        syncUI();
        rebuild();
        return;
      }
      app.featMode = false;
      if (v === 'under' || v === 'elev') {
        addStation(v === 'elev' ? 'e' : null);
        syncUI();
        return;
      }
      app.streetMode = v;
      app.S.tool = 'street';
      app.sel = null;
      syncUI();
      rebuild();
      return;
    }
    const w = e.target.closest('[data-w]');
    if (w && app.ringWarn) {
      const r = app.ringWarn;
      app.ringWarn = null;
      if (w.dataset.w === 'cancel') {
        syncUI();
        return;
      }
      if (w.dataset.w === 'convert') {
        clearRingOverrides(r.bk);
        app.bypassWarn = true;
      } else {
        app.pendVar = r.target;
        app.bypassWarn = true;
      }
      syncUI();
      customTap(r.bld, r.g);
    }
  });
  $('addPop').onclick = (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    let a = b.dataset.add;
    if (a === 'station') a = 'stn';
    app.streetMode = null;
    app.parkMode = false;
    app.ringWarn = null;
    if (app.S.tool === 'eye') {
      useCam(ocam);
      fitView();
    }
    app.featMode = false;
    app.oneMode = a === 'one';
    app.blockMode = a === 'block';
    if (app.oneMode && (app.S.addType === 'park' || app.S.addType === 'vac')) app.S.addType = 'mixed';
    // Existing is a whole block of row houses, so the Building tool only offers rings
    if (!app.blockMode && app.S.addRing === 'ex') app.S.addRing = 'auto';
    app.S.tool = app.oneMode || app.blockMode ? 'custom' : a;
    app.sel = null;
    syncUI();
    rebuild();
  };
  $('addDone').onclick = () => {
    toolTo('inspect');
  };
}

/**
 * Leave the current tool for Inspect, or with 'view' turn every tool off: taps select nothing,
 * the board shows everything and the view still moves.
 */
export function toolTo(tool) {
  app.popFold = true;
  app.featMode = false;
  app.S.tool = tool;
  if (tool === 'view') {
    app.sel = null;
    app.blockMode = false;
    app.oneMode = false;
  }
  app.streetMode = null;
  app.parkMode = false;
  app.ringWarn = null;
  app.pendVar = null;
  $('addPop').hidden = true;
  syncUI();
  rebuild();
}
