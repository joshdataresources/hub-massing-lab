import THREE from '../three-global.js';
import { app } from '../app.js';
import { centerXY, interXY } from '../layout/hub.js';
import { sumH } from '../rules/floors.js';
import { boxEdges, clearGroup, fat, lineSeg } from './geometry.js';
import { pv } from './loop.js';
import { C } from './materials.js';
import { setLabels } from './overlays.js';
import { selList } from '../state/selection.js';
import { fmt } from '../util.js';

export function selRect(an) {
  const pts = [];
  if (app.sel && app.sel.i != null && app.sel.k != null && app.G.bx[app.sel.i] != null) {
    const x0 = app.G.bx[app.sel.i],
      z0 = app.G.bz[app.sel.k],
      h = Math.max(app.blockH[app.sel.k * app.G.nbx + app.sel.i] || 0, 10);
    for (const x of [x0, x0 + app.G.L]) for (const z of [z0, z0 + app.G.D]) for (const y of [0, h]) pts.push([x, y, z]);
  } else pts.push([an.x, an.y, an.z]);
  let r = [1e9, 1e9, -1e9, -1e9];
  for (const q of pts) {
    pv.set(q[0], q[1], q[2]).project(app.cam);
    const x = ((pv.x + 1) / 2) * app.VW,
      y = ((1 - pv.y) / 2) * app.VH;
    r = [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)];
  }
  if (pts.length === 1) {
    r[0] -= 8;
    r[2] += 8;
    r[1] -= 8;
    r[3] += 8;
  }
  return r;
}

export function computeAnchor() {
  if (!app.sel) return null;
  if (app.sel.kind === 'station') {
    const q = app.S.stations[app.sel.idx];
    if (!q) return null;
    const p = interXY(q);
    return new THREE.Vector3(p[0], 0, p[1]);
  }
  if (app.sel.kind === 'center') {
    const p = centerXY();
    return new THREE.Vector3(p[0], 0, p[1]);
  }
  if (app.sel.kind === 'lot') {
    const F = app.G.faces[app.sel.fk];
    if (!F) return null;
    const p = F.pt((app.sel.lot + 0.5) * app.sel.uw, app.S.lotD / 2);
    return new THREE.Vector3(p[0], 2, p[1]);
  }
  const L = selList();
  if (!L.length)
    return app.sel.kind === 'blk'
      ? new THREE.Vector3(app.G.bx[app.sel.i] + app.G.L / 2, 20, app.G.bz[app.sel.k] + app.G.D / 2)
      : null;
  const a = [1e9, -1e9, 0, 1e9, -1e9];
  for (const b of L)
    for (const w of b.wb || []) {
      a[0] = Math.min(a[0], w[0]);
      a[1] = Math.max(a[1], w[1]);
      a[2] = Math.max(a[2], w[3]);
      a[3] = Math.min(a[3], w[4]);
      a[4] = Math.max(a[4], w[5]);
    }
  return new THREE.Vector3((a[0] + a[1]) / 2, a[2], (a[3] + a[4]) / 2);
}

export function highlight() {
  clearGroup(app.selG);
  app.miniAnchor = computeAnchor();
  if (app.sel && app.sel.kind === 'lot') {
    const F = app.G.faces[app.sel.fk];
    if (F) {
      const a = F.pt(app.sel.lot * app.sel.uw, 0),
        q = F.pt((app.sel.lot + app.sel.ntake) * app.sel.uw, app.S.lotD),
        x0 = Math.min(a[0], q[0]),
        x1 = Math.max(a[0], q[0]),
        z0 = Math.min(a[1], q[1]),
        z1 = Math.max(a[1], q[1]),
        y = 1.6;
      app.selG.add(
        lineSeg(
          [x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0],
          C.rule,
          1,
          true,
        ),
      );
    }
    setLabels([]);
    return;
  }
  const list = selList(),
    lab = [];
  if (!list.length || (app.S.tool !== 'inspect' && app.S.tool !== 'custom')) {
    setLabels([]);
    return;
  }
  const E = [];
  for (const b of list) for (const w of b.wb || []) boxEdges(E, w);
  app.selG.add(lineSeg(E, C.rule, 1, true));
  const M = [],
    V = (p, y) => new THREE.Vector3(p[0], y + 0.8, p[1]),
    push = (...vs) => vs.forEach((v) => M.push(v.x, v.y, v.z));
  if (app.sel.kind === 'b' && list[0].face) {
    const b = list[0],
      F = b.face,
      P = (u, v, y) => V(F.pt(u, v), y),
      off = -16,
      w = b.u1 - b.u0;
    if (b.swA) {
      const Ld = app.S.lotD,
        vr = Ld - b.rear,
        nf = Math.min(b.full || 1, b.fl.length),
        gH = sumH(b.fl.slice(0, nf)) || app.S.comH,
        stp = Math.min(app.S.stepMinR[b.r] || 0, vr - 1),
        hs = Math.min(b.cap, b.swA + b.slope * stp),
        dc = Math.min(Math.max(stp, (b.cap - b.swA) / b.slope), vr - 1);
      const prof = (pts) => {
        const L = [];
        for (const u of [b.u0, b.u1])
          for (let q = 0; q < pts.length - 1; q++) {
            const a = P(u, pts[q][0], pts[q][1]),
              c = P(u, pts[q + 1][0], pts[q + 1][1]);
            L.push(a.x, a.y, a.z, c.x, c.y, c.z);
          }
        for (const q of pts) {
          const a = P(b.u0, q[0], q[1]),
            c = P(b.u1, q[0], q[1]);
          L.push(a.x, a.y, a.z, c.x, c.y, c.z);
        }
        return L;
      };
      app.selG.add(
        fat(
          prof([
            [0, 0],
            [0, b.swA],
            [Math.min((b.cap - b.swA) / b.slope, vr - 1), b.cap],
            [vr, b.cap],
            [vr, gH],
            [Ld, gH],
            [Ld, 0],
            [0, 0],
          ]),
          '#ef4444',
          2.5,
        ),
      );
      if (b.lim > b.cap + 0.01)
        app.selG.add(
          fat(
            prof([
              [dc, b.cap],
              [dc, b.lim],
              [vr, b.lim],
              [vr, b.cap],
            ]),
            '#fb7185',
            2.5,
          ),
        );
    }
    if (app.S.measure) {
      push(
        P(b.u0, off, 0),
        P(b.u1, off, 0),
        P(b.u0, off - 6, 0),
        P(b.u0, off + 6, 0),
        P(b.u1, off - 6, 0),
        P(b.u1, off + 6, 0),
        P(b.u0, off, 0),
        P(b.u0, off, b.Hall),
      );
      lab.push(
        {
          p: P((b.u0 + b.u1) / 2, off - 30, 0),
          t: `${fmt(w)} ft, ${b.n} lot${b.n > 1 ? 's' : ''}`,
        },
        {
          p: P(b.u0, off, b.Hall + 14),
          t: `${fmt(b.Hall)} ft`,
        },
      );
      if (b.swBuilt && b.nf > b.np) {
        push(P(b.u0, off - 6, b.swBuilt), P(b.u0, off + 6, b.swBuilt));
        lab.push(
          {
            p: P(b.u0, off - 70, b.swBuilt),
            t: `street wall ${fmt(b.swBuilt)} ft`,
          },
          {
            p: P((b.u0 + b.u1) / 2, b.d / 2, b.swBuilt + 10),
            t: `setback ${fmt(b.d)} ft`,
          },
        );
      }
    }
  } else if (app.S.measure && app.sel.kind === 'row') {
    const F = list[0].face;
    if (F) {
      const P = (u, v, y) => V(F.pt(u, v), y),
        off = -16,
        nb = list.filter((b) => b.swA);
      push(
        P(0, off, 0),
        P(F.len, off, 0),
        P(0, off - 6, 0),
        P(0, off + 6, 0),
        P(F.len, off - 6, 0),
        P(F.len, off + 6, 0),
      );
      lab.push({
        p: P(F.len / 2, off - 16, 0),
        t: `${fmt(F.len)} ft row, ${nb.length} new buildings`,
      });
      if (nb.length <= 24)
        for (const b of nb)
          lab.push({
            p: P((b.u0 + b.u1) / 2, (b.d || 0) + 20, b.Hall + 12),
            t: `${fmt(b.Hall)}`,
          });
    }
  } else if (app.S.measure && app.sel.kind === 'blk') {
    const x0 = app.G.bx[app.sel.i],
      z0 = app.G.bz[app.sel.k],
      x1 = x0 + app.G.L,
      z1 = z0 + app.G.D,
      y = 1;
    M.push(x0, y, z1 + 16, x1, y, z1 + 16, x0 - 16, y, z0, x0 - 16, y, z1);
    lab.push(
      {
        p: new THREE.Vector3((x0 + x1) / 2, y, z1 + 34),
        t: `${fmt(app.G.L)} ft`,
      },
      {
        p: new THREE.Vector3(x0 - 36, y, (z0 + z1) / 2),
        t: `${fmt(app.G.D)} ft`,
      },
    );
    const tb = list.reduce((a, b) => (b.Hall > (a ? a.Hall : -1) ? b : a), null);
    if (tb && tb.wb) {
      const w = tb.wb[tb.wb.length - 1];
      lab.push({
        p: new THREE.Vector3((w[0] + w[1]) / 2, w[3] + 14, (w[4] + w[5]) / 2),
        t: `tallest ${fmt(tb.Hall)} ft`,
      });
    }
  }
  if (M.length) {
    const ml = lineSeg(M, C.dim, 1, true);
    ml.userData.meas = true;
    app.selG.add(ml);
  }
  setLabels(lab);
}

export function init() {
  app.miniAnchor = null;
}
