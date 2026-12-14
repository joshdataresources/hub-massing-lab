import THREE from '../three-global.js';
import { app } from '../app.js';
import { centerXY, interXY } from '../layout/hub.js';
import { sumH } from '../rules/floors.js';
import { boxEdges, clearGroup, dashSeg, fat, lineSeg } from './geometry.js';
import { pv } from './loop.js';
import { C } from './materials.js';
import { setLabels } from './overlays.js';
import { selList } from '../state/selection.js';
import { clamp, fmt } from '../util.js';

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

const num = (x) => String(+(+x).toFixed(2));

/** The top of the tower's box: the tower's floors on the tallest building the rules allow on this lot. */
export const towerTop = (b) => Math.max(b.lim, b.H) + b.tH;

/** The 12 edges of a box on a frontage, as line segments. P(u, v, y) is a point on the frontage. */
function boxLines(P, a0, a1, v0, v1, y0, y1) {
  const L = [],
    at = (u, v, y) => {
      const p = P(u, v, y);
      L.push(p.x, p.y, p.z);
    },
    ring = [
      [a0, v0],
      [a1, v0],
      [a1, v1],
      [a0, v1],
    ];
  ring.forEach(([u, v], j) => {
    const [u2, v2] = ring[(j + 1) % 4];
    for (const y of [y0, y1]) {
      at(u, v, y);
      at(u2, v2, y);
    }
    at(u, v, y0);
    at(u, v, y1);
  });
  return L;
}

/**
 * Dimension lines for a new building, like a zoning diagram: the street wall against its limit,
 * the height against the cap, what points add, the setback slope, the rear yard and the street.
 * Every number comes from the building's rules. P(u, v, y) is a point on its frontage: u along
 * the street, v back from the street line, y up.
 */
function measureNew(b, P, push, lab) {
  // The street wall goes at the end of the frontage on the left of the view, the height at the right end.
  app.cam.updateMatrixWorld();
  const sx = (u) => P(u, 0, 0).project(app.cam).x,
    [eL, eR] = sx(b.u0) <= sx(b.u1) ? [b.u0, b.u1] : [b.u1, b.u0],
    out = (u) => (u === b.u0 ? -16 : 16);
  const S = app.S,
    Ld = S.lotD,
    vr = Ld - b.rear,
    uL = eL + out(eL),
    uR = eR + out(eR),
    c = P((b.u0 + b.u1) / 2, vr / 2, b.H / 2),
    vdim = (u, v, y0, y1) =>
      push(P(u, v, y0), P(u, v, y1), P(u - 5, v, y0), P(u + 5, v, y0), P(u - 5, v, y1), P(u + 5, v, y1)),
    ddim = (u, v0, v1, y) =>
      push(P(u, v0, y), P(u, v1, y), P(u - 5, v0, y), P(u + 5, v0, y), P(u - 5, v1, y), P(u + 5, v1, y));
  // street wall: allowed against built
  vdim(uL, 0, 0, b.swBuilt);
  lab.push({
    p: P(uL, 0, b.swBuilt / 2),
    c,
    t: `<b>Street wall</b><br>${S.swMode === 'fixed' ? `${fmt(b.swA)} ft max, fixed` : `${fmt(clamp(b.W, 60, 100))} ft × ${num(b.m)} = ${fmt(b.swA)} ft max`}<br>${fmt(b.swBuilt)} ft built`,
  });
  // street width, out from the street line
  ddim(uL, 0, -b.W, 0);
  lab.push({ p: P(uL, -b.W / 2, 0), c, t: `Street width ${fmt(b.W)} ft` });
  // height: built against the cap, then what points and corners add, dashed
  vdim(uR, vr, 0, b.H);
  lab.push({
    p: P(uR, vr, b.H / 2),
    c,
    t: `<b>Max height</b><br>${b.small ? `${fmt(b.lim)} ft, small lot` : `${fmt(b.cap)} ft cap`}<br>${fmt(b.H)} ft built`,
  });
  if (b.lim > b.H + 0.5) {
    const D = [];
    for (const q of [P(uR, vr, b.H), P(uR, vr, b.lim), P(uR - 5, vr, b.lim), P(uR + 5, vr, b.lim)])
      D.push(q.x, q.y, q.z);
    const dl = dashSeg(D, C.meas, [4, 3]);
    dl.userData.meas = true;
    app.selG.add(dl);
    const pts = b.ptsUsed ? S.pts * 10 : 0,
      corner = b.lim - b.cap - pts,
      add = [
        ...(pts ? [`+${fmt(pts)} ft with ${S.pts} points`] : []),
        ...(corner > 0.5 ? [`+${fmt(corner)} ft corner`] : []),
      ];
    if (add.length)
      lab.push({ p: P(uR, vr, (b.H + b.lim) / 2), c, cls: 'pts', t: `${add.join('<br>')}<br>= ${fmt(b.lim)} ft` });
  }
  if (b.tH > 0) {
    lab.push({ p: P((b.u0 + b.u1) / 2, vr / 2, b.Hall + 14), t: `tower +${fmt(b.tH)} ft, ${fmt(b.Hall)} ft in all` });
    // the tower's box: its floors on the tallest building allowed here
    const tw = b.boxes.find((q) => q.kind === 'tower'),
      top = towerTop(b);
    if (tw)
      lab.push({
        p: P((tw.a0 + tw.a1) / 2, (tw.v0 + tw.v1) / 2, Math.max(top, b.Hall + 30) + 14),
        c,
        cls: 'pts',
        t: `Tower: ${S.towerFl} floors over the building<br>= ${fmt(top)} ft at most`,
      });
  }
  // Setback slope. The envelope draws it solid from the allowed street wall to the cap. Dashed red
  // carries the same line on above the cap, past the top, so floors above the cap show against it.
  if (b.nf > b.np) {
    const y0 = b.swA,
      v0 = Math.min(Math.max(0, (b.cap - y0) / b.slope), vr),
      h0 = y0 + b.slope * v0;
    let yT = Math.max(b.lim, b.H) + 20,
      vT = (yT - y0) / b.slope;
    if (vT > vr) {
      vT = vr;
      yT = y0 + b.slope * vr;
    }
    if (vT > v0 + 0.5) {
      const D = [];
      for (const u of [b.u0, b.u1]) for (const q of [P(u, v0, h0), P(u, vT, yT)]) D.push(q.x, q.y, q.z);
      const sl = fat(D, '#ef4444', 2, [5, 4]);
      sl.userData.meas = true;
      app.selG.add(sl);
    }
    lab.push({ p: P(eL, vT, yT + 12), c, cls: 'env', t: `Setback slope ${num(b.slope)}:1` });
    // This building's own slope, when the rule starts it at a built wall lower than the max:
    // a blue measurement, inside the envelope.
    if (S.slopeFrom === 'built' && b.swBuilt < b.swA - 0.5) {
      let yB = b.H + 10,
        vB = (yB - b.swBuilt) / b.slope;
      if (vB > vr) {
        vB = vr;
        yB = b.swBuilt + b.slope * vr;
      }
      const D = [];
      for (const u of [b.u0, b.u1]) for (const q of [P(u, 0, b.swBuilt), P(u, vB, yB)]) D.push(q.x, q.y, q.z);
      const bl = fat(D, C.meas, 1.5, [4, 3]);
      bl.userData.meas = true;
      app.selG.add(bl);
      lab.push({
        p: P(eL, vB, yB),
        c,
        t: `${num(b.slope)}:1 from the ${fmt(b.swBuilt)} ft built wall`,
      });
    }
    lab.push({ p: P((b.u0 + b.u1) / 2, b.d / 2, b.swBuilt + 10), t: `setback ${fmt(b.d)} ft` });
    // Layered: the floors above the cap step back again
    const up = b.boxes.find((q) => q.kind === 'pts' && q.v0 > b.d + 0.5);
    if (up)
      lab.push({
        p: P((b.u0 + b.u1) / 2, (b.d + b.d2) / 2, up.y0 + 10),
        t: `points setback ${fmt(b.d2)} ft`,
      });
  }
  // rear yard, and the floors that fill it
  if (b.rear > 0.5) {
    ddim(uR, vr, Ld, 0);
    lab.push({
      p: P(uR, (vr + Ld) / 2, 0),
      c,
      t: `${fmt(b.rear)} ft rear yard:<br>${b.full <= 1 ? 'ground floor only' : `floors 1 to ${b.full} only`}`,
    });
  }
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
        // The red envelope is what the rules allow on this lot: the street wall at its max, the slope
        // from there to the cap, then where points floors may go. The blue measurements show the building.
        base = b.swA,
        vCap = Math.min(Math.max(0, (b.cap - base) / b.slope), vr - 1),
        dc = Math.min(Math.max(stp, vCap), vr - 1),
        // where floors above the cap may go, by the points setback (see rules/massing.js)
        vTop = Math.min(Math.max(stp, (b.lim - base) / b.slope), vr - 1),
        pl0 =
          app.S.ptsSetback === 'single'
            ? vTop
            : app.S.ptsSetback === 'layered'
              ? Math.min(Math.max(vTop, dc + stp), vr - 1)
              : dc;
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
            [0, base],
            [vCap, Math.min(b.cap, base + b.slope * vCap)],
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
              [pl0, b.cap],
              [pl0, b.lim],
              [vr, b.lim],
              [vr, b.cap],
            ]),
            '#fb7185',
            2.5,
          ),
        );
      // A tower adds its floors on top of the building, whatever the cap, points or slope. Its box is
      // the tower's footprint, from the top of the building up to the tower on the tallest building the
      // rules allow here.
      const tw = b.tH > 0 && b.boxes.find((q) => q.kind === 'tower');
      if (tw) app.selG.add(fat(boxLines(P, tw.a0, tw.a1, tw.v0, tw.v1, tw.y0, towerTop(b)), '#fb7185', 2.5));
    }
    if (app.S.measure) {
      // frontage along the street
      push(
        P(b.u0, off, 0),
        P(b.u1, off, 0),
        P(b.u0, off - 6, 0),
        P(b.u0, off + 6, 0),
        P(b.u1, off - 6, 0),
        P(b.u1, off + 6, 0),
      );
      lab.push({
        p: P((b.u0 + b.u1) / 2, off - 30, 0),
        t: `${fmt(w)} ft, ${b.n} lot${b.n > 1 ? 's' : ''}`,
      });
      if (b.swA) measureNew(b, P, push, lab);
      else {
        push(P(b.u0, off, 0), P(b.u0, off, b.Hall), P(b.u0, off - 6, b.Hall), P(b.u0, off + 6, b.Hall));
        lab.push({
          p: P(b.u0, off, b.Hall + 14),
          t: `${fmt(b.Hall)} ft`,
        });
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
    const ml = lineSeg(M, C.meas, 1, true);
    ml.userData.meas = true;
    app.selG.add(ml);
  }
  setLabels(lab);
}

export function init() {
  app.miniAnchor = null;
}
