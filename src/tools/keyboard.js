import THREE from '../three-global.js';
import { app } from '../app.js';
import { zoomBy } from '../scene/cameras.js';
import { ocam } from '../scene/renderer.js';
import { setClear, setReset } from './clear.js';
import { removeLine } from './lines.js';
import { exportOpen, setExport } from '../ui/export-menu.js';
import { toolTo } from '../ui/flyout.js';
import { closeRD } from '../ui/ring-dialog.js';
import { $ } from '../util.js';

export function init() {
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.isContentEditable || (/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(t.tagName) && t.tagName !== 'BUTTON')))
      return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && !$('clearPop').hidden) {
      setClear(false);
      return;
    }
    if (e.key === 'Escape' && !$('resetPop').hidden) {
      setReset(false);
      return;
    }
    if (e.key === 'Escape' && exportOpen()) {
      setExport(false);
      $('expBtn').focus();
      return;
    }
    if (e.key === 'Escape' && !$('ringDlg').hidden) {
      closeRD();
      return;
    }
    if (e.key === 'Escape' && app.S.tool === 'inspect') {
      toolTo('view');
      return;
    }
    if (
      (e.key === 'Escape' && !$('addPop').hidden) ||
      (e.key === 'Escape' && ['custom', 'street', 'stn', 'zone'].includes(app.S.tool))
    ) {
      $('addDone').click();
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && app.sel && app.sel.kind === 'line') {
      e.preventDefault();
      removeLine(app.sel.key);
      return;
    }
    const k = e.key.toLowerCase(),
      // The board moves the way the key points, like left and right: up moves it up the screen.
      dir = {
        arrowup: [0, -1],
        w: [0, -1],
        arrowdown: [0, 1],
        s: [0, 1],
        arrowleft: [1, 0],
        a: [1, 0],
        arrowright: [-1, 0],
        d: [-1, 0],
      }[k];
    if (k === '+' || k === '=') {
      zoomBy(1.2);
      e.preventDefault();
      return;
    }
    if (k === '-' || k === '_') {
      zoomBy(1 / 1.2);
      e.preventDefault();
      return;
    }
    if (k === 'f') {
      if ($('fit')) $('fit').click();
      return;
    }
    if (!dir) return;
    e.preventDefault();
    const fwd = new THREE.Vector3();
    app.cam.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const span = app.cam === ocam ? (ocam.top - ocam.bottom) / ocam.zoom : app.cam.position.distanceTo(app.ctl.target),
      st = span * (e.shiftKey ? 0.16 : 0.06);
    const mv = right.multiplyScalar(dir[0] * st).add(fwd.multiplyScalar(dir[1] * st));
    app.cam.position.add(mv);
    app.ctl.target.add(mv);
    app.ctl.update();
  });
}
