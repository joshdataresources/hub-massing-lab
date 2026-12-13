import { app } from '../app.js';
import { rebuild } from '../scene/build.js';
import { fitView, useCam } from '../scene/cameras.js';
import { ocam } from '../scene/renderer.js';
import { syncUI } from '../ui/sync.js';
import { $ } from '../util.js';

export function init1() {
  $('eyeBtn').onclick = () => {
    if (app.S.tool === 'eye') {
      app.S.tool = 'inspect';
      useCam(ocam);
      fitView();
    } else {
      app.S.tool = 'eye';
      app.eye = null;
      app.sel = null;
      $('addPop').hidden = true;
    }
    syncUI();
    rebuild();
  };
}

export function init2() {
  app.eye = null;
}
