import { app } from '../app.js';
import { layout } from '../layout/grid.js';
import { autoZones, centerXY } from '../layout/hub.js';
import { rebuild } from '../scene/build.js';
import { highlight } from '../scene/highlight.js';
import { save } from '../state/save.js';
import { cast } from './pointer.js';
import { card } from '../ui/building-card.js';
import { $ } from '../util.js';

export function stationAt(e, ground) {
  const rc = cast(e);
  let x, z;
  if (rc.hit && !ground) {
    x = rc.hit.x;
    z = rc.hit.z;
  } else if (rc.g) {
    x = rc.g.x;
    z = rc.g.z;
  } else return;
  let bi = 0,
    bj = 0,
    bd = 1e9,
    be = 1e9;
  app.G.ax.forEach((v, i) => {
    const d = Math.abs(v + app.G.aw[i] / 2 - x);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  });
  app.G.az.forEach((v, k) => {
    const d = Math.abs(v + app.G.sw[k] / 2 - z);
    if (d < be) {
      be = d;
      bj = k;
    }
  });
  if (app.S.station[0] !== bi || app.S.station[1] !== bj) {
    app.S.station = [bi, bj];
    if (app.S.ringFollow) {
      layout();
      autoZones('follow');
    }
    rebuild();
  }
}

export let pinsEl;

export function renderPins() {
  if (!Array.isArray(app.S.stations)) return;
  const want = app.S.stations.length + 1;
  if (pinsEl.children.length !== want) {
    pinsEl.innerHTML =
      app.S.stations
        .map(
          (q, ix) =>
            `<button class="pin" data-kind="station" data-idx="${ix}" aria-label="Station ${ix + 1}. Drag to move it">Station${app.S.stations.length > 1 ? ' ' + (ix + 1) : ''}</button>`,
        )
        .join('') +
      '<button class="pin center" data-kind="center" aria-label="Hub center. Drag to move it">Hub center</button>';
  }
}

export const endPin = () => {
  const d = app.pinDrag;
  if (!d) return;
  app.pinDrag = null;
  app.ctl.enabled = true;
  d.el.classList.remove('drag');
  if (!d.moved) {
    app.sel =
      d.kind === 'center'
        ? {
            kind: 'center',
          }
        : {
            kind: 'station',
            idx: d.idx,
          };
    highlight();
    card();
  } else save();
};

export function addStation(kind) {
  const tx = app.ctl.target.x,
    tz = app.ctl.target.z;
  let ai = 0,
    sj = 0,
    bd = 1e9,
    be = 1e9;
  app.G.ax.forEach((v, i) => {
    const d = Math.abs(v + app.G.aw[i] / 2 - tx);
    if (d < bd) {
      bd = d;
      ai = i;
    }
  });
  app.G.az.forEach((v, k) => {
    const d = Math.abs(v + app.G.sw[k] / 2 - tz);
    if (d < be) {
      be = d;
      sj = k;
    }
  });
  while (app.S.stations.some((q) => q[0] === ai && q[1] === sj) && ai < app.G.nbx) ai++;
  app.S.stations.push(kind ? [ai, sj, kind] : [ai, sj]);
  if (app.S.ringFollow && app.S.centerAuto) autoZones('follow');
  app.sel = {
    kind: 'station',
    idx: app.S.stations.length - 1,
  };
  rebuild();
}

export function init() {
  pinsEl = $('pins');
  app.pinDrag = null;
  pinsEl.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.pin');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    app.pinDrag = {
      kind: b.dataset.kind,
      idx: +b.dataset.idx || 0,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      el: b,
    };
    try {
      b.setPointerCapture(e.pointerId);
    } catch (x) {}
    app.ctl.enabled = false;
    b.classList.add('drag');
  });
  pinsEl.addEventListener('pointermove', (e) => {
    const d = app.pinDrag;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    const rc = cast(e);
    if (!rc.g) return;
    if (d.kind === 'station') {
      let bi = 0,
        bj = 0,
        bd = 1e9,
        be = 1e9;
      app.G.ax.forEach((v, i) => {
        const q = Math.abs(v + app.G.aw[i] / 2 - rc.g.x);
        if (q < bd) {
          bd = q;
          bi = i;
        }
      });
      app.G.az.forEach((v, k) => {
        const q = Math.abs(v + app.G.sw[k] / 2 - rc.g.z);
        if (q < be) {
          be = q;
          bj = k;
        }
      });
      const cur = app.S.stations[d.idx];
      if (cur && (cur[0] !== bi || cur[1] !== bj)) {
        // a move keeps an elevated station elevated
        app.S.stations[d.idx] = [bi, bj, ...cur.slice(2)];
        if (app.S.ringFollow && app.S.centerAuto) autoZones('follow');
        rebuild();
      }
    } else {
      const nx = Math.round(rc.g.x / 10) * 10,
        nz = Math.round(rc.g.z / 10) * 10,
        c = centerXY();
      if (nx !== c[0] || nz !== c[1]) {
        app.S.center = [nx, nz];
        app.S.centerAuto = false;
        if (app.S.ringFollow) autoZones('follow');
        rebuild();
      }
    }
  });
  pinsEl.addEventListener('pointerup', endPin);
  pinsEl.addEventListener('pointercancel', endPin);
}
