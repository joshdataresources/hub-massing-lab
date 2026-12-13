import THREE from '../three-global.js';
import { app } from '../app.js';
import { tbtn } from '../ui/icons.js';

export function cfgCtl() {
  app.ctl.enableDamping = true;
  app.ctl.screenSpacePanning = true;
  app.ctl.maxPolarAngle = Math.PI * (app.S.tool === 'eye' ? 0.62 : 0.47);
  app.ctl.enableRotate = true;
  const own = app.S.tool === 'zone' || app.S.tool === 'station',
    pan = app.S.drag === 'pan';
  app.ctl.mouseButtons = {
    LEFT: own ? -1 : pan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: pan || own ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
  };
  app.ctl.touches = {
    ONE: own ? -1 : pan ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN,
  };
  {
    const b = document.getElementById('dragTog');
    if (b) {
      const o = app.S.drag === 'pan' ? 'orbit' : 'pan';
      b.innerHTML = tbtn(o, o === 'pan' ? 'Pan' : 'Orbit');
      b.title = app.S.drag === 'pan' ? 'Dragging pans. Switch to orbit' : 'Dragging orbits. Switch to pan';
    }
  }
}

export function init() {
  cfgCtl();
}
