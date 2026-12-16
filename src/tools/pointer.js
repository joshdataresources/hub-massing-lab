import THREE from '../three-global.js';
import { app } from '../app.js';
import { blockAt, isEmptyLot, lotAt, nearStreet } from '../layout/lookup.js';
import { rebuild } from '../scene/build.js';
import { streetView } from '../scene/cameras.js';
import { highlight } from '../scene/highlight.js';
import { ocam, renderer } from '../scene/renderer.js';
import { save } from '../state/save.js';
import { ghosting } from '../state/selection.js';
import { customTap, lotSel } from './building.js';
import { dropDrag, lineAt, lineTool, selectLine, slack, tapLine } from './lines.js';
import { stationAt } from './station.js';
import { paintAt, paintSeen } from './zones.js';
import { card } from '../ui/building-card.js';
import { clamp } from '../util.js';

/* ---------- picking and painting ---------- */
export const ray = new THREE.Raycaster();

export const mv = new THREE.Vector2();

export const gp = new THREE.Vector3();

export const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export function cast(e) {
  const rc = renderer.domElement.getBoundingClientRect();
  mv.set(((e.clientX - rc.left) / rc.width) * 2 - 1, (-(e.clientY - rc.top) / rc.height) * 2 + 1);
  ray.setFromCamera(mv, app.cam);
  const hits = ray.intersectObjects(app.pickables, false),
    bld = hits.length ? app.B[hits[0].object.userData.bids[Math.floor(hits[0].faceIndex / 10)]] : null;
  return {
    bld,
    hit: hits.length ? hits[0].point : null,
    g: ray.ray.intersectPlane(plane, gp)
      ? {
          x: gp.x,
          z: gp.z,
        }
      : null,
  };
}

export const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export const dragPt = new THREE.Vector3();

export function castAt(e, y) {
  cast(e);
  dragPlane.constant = -y;
  return ray.ray.intersectPlane(dragPlane, dragPt)
    ? {
        x: dragPt.x,
        z: dragPt.z,
      }
    : null;
}

export function pick(e) {
  if (app.S.tool === 'zone' || app.S.tool === 'view') return;
  const rc = cast(e),
    { bld, g } = rc;
  if (app.S.tool === 'custom') {
    customTap(bld, g);
    return;
  }
  if (app.S.tool === 'inspect') {
    const ln = lineAt(e, slack(e), rc);
    if (ln) {
      selectLine(ln);
      if (app.lastGh) rebuild();
      else {
        highlight();
        card();
      }
      return;
    }
    if (bld) {
      if (bld.type === 'ind')
        app.sel =
          app.S.scope === 'building'
            ? {
                kind: 'ind',
                i: bld.i,
                k: bld.k,
                q: bld.q,
              }
            : {
                kind: 'blk',
                i: bld.i,
                k: bld.k,
              };
      else if (app.S.scope === 'block')
        app.sel = {
          kind: 'blk',
          i: bld.i,
          k: bld.k,
        };
      else if (app.S.scope === 'row')
        app.sel = {
          kind: 'row',
          fk: bld.fk,
          i: bld.i,
          k: bld.k,
        };
      else
        app.sel = {
          kind: 'b',
          fk: bld.fk,
          start: bld.start,
          lot: bld.type === 'hold' || bld.type === 'exist' ? bld.lot : null,
          i: bld.i,
          k: bld.k,
        };
    } else {
      const lt = g && lotAt(g.x, g.z);
      if (isEmptyLot(lt)) app.sel = lotSel(lt);
      else {
        const bk = g && blockAt(g.x, g.z);
        app.sel = bk
          ? {
              kind: 'blk',
              ...bk,
            }
          : null;
      }
    }
    if (app.S.isolate) {
      app.focusNext = true;
      rebuild();
    } else if (ghosting() || app.lastGh) {
      rebuild();
    } else {
      highlight();
      card();
    }
    return;
  }
  if (!g) return;
  if (app.S.tool === 'eye') {
    const ai = app.G.ax.findIndex((v, i) => g.x >= v - 8 && g.x <= v + app.G.aw[i] + 8),
      sj = app.G.az.findIndex((v, k) => g.z >= v - 8 && g.z <= v + app.G.sw[k] + 8),
      near = (arr, len, v) => {
        let bi = 0,
          bd = 1e9;
        arr.forEach((a, j) => {
          const d = Math.abs(a + len / 2 - v);
          if (d < bd) {
            bd = d;
            bi = j;
          }
        });
        return bi;
      };
    if (ai >= 0) {
      const x = app.G.ax[ai] + app.G.aw[ai] / 2,
        k = near(app.G.bz, app.G.D, g.z);
      app.eye = {
        W: app.G.aw[ai],
        L: ai > 0 ? `${ai - 1},${k},1` : null,
        R: ai < app.G.nbx ? `${ai},${k},0` : null,
        name: 'avenue',
      };
      streetView([x, g.z], [0, g.z > 0 ? -1 : 1]);
    } else if (sj >= 0) {
      const z = app.G.az[sj] + app.G.sw[sj] / 2,
        i = near(app.G.bx, app.G.L, g.x);
      app.eye = {
        W: app.G.sw[sj],
        L: sj > 0 ? `${i},${sj - 1},3` : null,
        R: sj < app.G.nbz ? `${i},${sj},2` : null,
        name: 'street',
      };
      streetView([g.x, z], [g.x > 0 ? -1 : 1, 0]);
    }
    card();
    return;
  }
  if (app.S.tool === 'street') {
    const ln = lineTool() && lineAt(e, slack(e), rc);
    if (ln) {
      tapLine(ln);
      return;
    }
    const { ai, sj } = nearStreet(g.x, g.z);
    if (app.streetMode) {
      const key = ai >= 0 ? 'a' + ai : sj >= 0 ? 's' + sj : null;
      if (key) {
        // a tap on the street under a line counts as a tap on the line
        if ((app.S.elev = app.S.elev || {})[key]) tapLine({ key, kind: app.S.elev[key] });
        else {
          app.S.elev[key] = app.streetMode;
          selectLine({ key });
          rebuild();
        }
      }
      return;
    }
    if (ai >= 0) {
      app.S.av[ai] = app.S.av[ai] === 'w' ? 'n' : 'w';
      rebuild();
    } else if (sj >= 0) {
      app.S.st[sj] = app.S.st[sj] === 'w' ? 'n' : 'w';
      rebuild();
    }
    return;
  }
  if (app.S.tool === 'station') {
    let bi = 0,
      bj = 0,
      bd = 1e9,
      be = 1e9;
    app.G.ax.forEach((v, i) => {
      const d = Math.abs(v + app.G.aw[i] / 2 - g.x);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    app.G.az.forEach((v, k) => {
      const d = Math.abs(v + app.G.sw[k] / 2 - g.z);
      if (d < be) {
        be = d;
        bj = k;
      }
    });
    app.S.station = [bi, bj];
    rebuild();
  }
}

/* ---------- panel ---------- */

export function init1() {
  app.down = null;
  app.painting = false;
}

export function init2() {
  renderer.domElement.addEventListener('dblclick', (e) => {
    if (app.S.tool === 'eye') return;
    const rc = cast(e),
      p = rc.hit || (rc.g && new THREE.Vector3(rc.g.x, 0, rc.g.z));
    if (!p) return;
    const d = new THREE.Vector3(p.x, 0, p.z).sub(app.ctl.target);
    d.y = 0;
    app.ctl.target.add(d);
    app.cam.position.add(d);
    if (app.cam === ocam) {
      app.cam.zoom = clamp(app.cam.zoom * 1.8, 1, 40);
      app.cam.updateProjectionMatrix();
    } else {
      const v = app.cam.position.clone().sub(app.ctl.target).multiplyScalar(0.55);
      app.cam.position.copy(app.ctl.target).add(v);
    }
    app.ctl.update();
  });
  addEventListener('pointerup', (e) => {
    app.painting = false;
    if (app.dragB) {
      const m = app.dragB.moved;
      app.dragB = null;
      app.ctl.enabled = true;
      renderer.domElement.style.cursor = '';
      if (m) {
        app.down = null;
        save();
        return;
      }
    }
    if (dropDrag()) {
      app.down = null;
      return;
    }
    if (!app.down) return;
    const dx = e.clientX - app.down[0],
      dy = e.clientY - app.down[1],
      t = performance.now() - app.down[2];
    app.down = null;
    if (dx * dx + dy * dy < 49 && t < 700 && e.target === renderer.domElement) {
      if (app.S.tool === 'zone') {
        paintSeen.clear();
        paintAt(e);
        return;
      }
      if (app.S.tool === 'station') {
        stationAt(e);
        return;
      }
      pick(e);
    }
  });
}
