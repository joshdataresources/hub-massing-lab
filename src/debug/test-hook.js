import THREE from '../three-global.js';
import { app } from '../app.js';
import { ocam, renderer } from '../scene/renderer.js';

export function init() {
  /* test hook: read-only views for automated tests. Changes nothing. */
  window.__hub = {
    get app() {
      return app;
    },
    get S() {
      return app.S;
    },
    get G() {
      return app.G;
    },
    get B() {
      return app.B;
    },
    get sel() {
      return app.sel;
    },
    get busy() {
      return app.pend || !!app.pendPlace || !!app.dragB || !!app.lineDrag;
    },
    cam() {
      return {
        pos: app.cam.position.toArray(),
        target: app.ctl.target.toArray(),
        zoom: app.cam.zoom,
        ortho: app.cam === ocam,
      };
    },
    screen(x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(app.cam),
        r = renderer.domElement.getBoundingClientRect();
      return {
        x: r.left + ((v.x + 1) / 2) * r.width,
        y: r.top + ((1 - v.y) / 2) * r.height,
      };
    },
    lotPoint(fk, lot, v) {
      const F = app.G.faces[fk],
        s = app.G.faceSizes[fk];
      if (!F || !s) return null;
      const n = s.reduce((a, c) => a + c, 0),
        uw = F.len / n,
        p = F.pt((lot + 0.5) * uw, v == null ? app.S.lotD / 2 : v);
      return {
        x: p[0],
        z: p[1],
      };
    },
    blockCenter(i, k) {
      return {
        x: app.G.bx[i] + app.G.L / 2,
        z: app.G.bz[k] + app.G.D / 2,
      };
    },
  };
}
