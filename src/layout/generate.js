import { app } from '../app.js';
import { centerXY } from './hub.js';
import { RI, defSizes, defType } from '../rules/lots.js';
import { alignRow, heightShare, massing, pointsOf } from '../rules/massing.js';
import { joinShops, pickSF } from '../rules/storefronts.js';
import { acc, colKey, gbox, obox, pushBox } from '../scene/accum.js';
import { rnd } from '../state/random.js';
import { ghosting, inSel } from '../state/selection.js';

export function emit(b, F) {
  const gh = ghosting() && !inSel(b);
  b.wb = [];
  for (const q of b.boxes) {
    const p1 = F.pt(q.a0, q.v0),
      p2 = F.pt(q.a1, q.v1),
      wb = [
        Math.min(p1[0], p2[0]),
        Math.max(p1[0], p2[0]),
        q.y0 + 0.8,
        q.y1 + 0.8,
        Math.min(p1[1], p2[1]),
        Math.max(p1[1], p2[1]),
      ];
    b.wb.push(wb);
    pushBox(
      acc(gh ? 'ghost' : colKey(q.kind, b.r, b.type)),
      wb[0],
      wb[1],
      wb[2],
      wb[3],
      wb[4],
      wb[5],
      q.fh,
      b.id,
      gh ? app.gedges : app.edges,
    );
  }
  const bi = b.k * app.G.nbx + b.i;
  if (b.Hall > app.blockH[bi]) app.blockH[bi] = b.Hall;
  if (!gh && app.S.sfo && b.fl) panels(b, F);
}

/**
 * The colored fronts on a building's commercial, office and manufacturing floors. Neighboring bays of one
 * color run together, along the street and up the building, so a bigger shop shows as one.
 */
export function panels(b, F) {
  const ys = [0];
  b.fl.forEach((f, j) => ys.push(ys[j] + f[0]));
  // the street wall floors, and commercial floors set back above it
  const floors = b.fl.map((f, j) => {
      if (f[1] === 'res' || (j >= b.np && f[1] !== 'com')) return null;
      const box = (b.boxes || []).find((q) => q.y0 <= ys[j] + 0.01 && q.y1 >= ys[j + 1] - 0.01),
        u0 = box ? box.a0 : b.u0;
      return {
        u0,
        bw: ((box ? box.a1 : b.u1) - u0) / b.bays,
        v: box && j >= b.np ? box.v0 : 0,
        keys:
          f[1] === 'com'
            ? (j ? b.sfUp[j] : b.sfTypes).map((t) => 'sf_' + t)
            : Array(b.bays).fill(f[1] === 'mfg' ? 'fm' : 'f3'),
      };
    }),
    flush = (j) => {
      const [p, q] = [floors[j], floors[j + 1]];
      return !!p && !!q && ['u0', 'bw', 'v'].every((k) => Math.abs(p[k] - q[k]) < 0.01);
    },
    { shops, links } = joinShops(
      floors.map((f) => f && f.keys),
      flush,
    ),
    // a little in from the sides of the bay, and in from the floor lines or over them
    draw = ({ t, q0, q1 }, f, y0, y1) =>
      obox(F, f.u0 + q0 * f.bw + 0.8, f.u0 + q1 * f.bw - 0.8, f.v - 0.8, f.v, y0, y1, t);
  for (const q of shops) draw(q, floors[q.j0], ys[q.j0] + 1.2, ys[q.j1 + 1] - 1.2);
  for (const q of links) draw(q, floors[q.j], ys[q.j + 1] - 1.6, ys[q.j + 1] + 1.6);
}

export function rowHouse(base, F, u0, u1, lot) {
  const fl = rnd(base.i, base.k, base.f, lot, 21) < 0.5 ? 2 : 3,
    h = fl * app.S.resH,
    dep = app.S.lotD - Math.min(app.S.rear, app.S.lotD - 15);
  const b = Object.assign({}, base, {
    id: app.B.length,
    lot,
    u0,
    u1,
    nGroup: base.n,
    nf: fl,
    Hall: h,
    H: h,
    gfa: (u1 - u0) * dep * fl,
    boxes: [
      {
        a0: u0,
        a1: u1,
        v0: 0,
        v1: dep,
        y0: 0,
        y1: h,
        kind: 'row',
        fh: app.S.resH,
      },
    ],
  });
  app.B.push(b);
  emit(b, F);
}

export function genFace(i, k, r, zone, F) {
  const n = Math.max(1, Math.floor(F.len / app.S.lotW)),
    uw = F.len / n,
    fk = `${i},${k},${F.f}`;
  let sizes = r < 0 ? Array(n).fill(1) : app.S.groups[fk];
  if (r >= 0 && (!Array.isArray(sizes) || sizes.reduce((a, c) => a + c, 0) !== n || sizes.some((c) => !(c >= 1))))
    sizes = defSizes(app.S, n, r, i, k, F.f);
  const AR = (app.S.areas || []).filter((a) => a.i === i && a.k === k),
    BLK = new Set(),
    EMP = new Set();
  if (AR.length) {
    const Lb = app.G.L,
      Ld = app.S.lotD,
      cx = (j) => (F.f === 0 ? Ld / 2 : F.f === 1 ? Lb - Ld / 2 : Ld + (j + 0.5) * uw),
      bl = (j) => AR.some((a) => cx(j) > a.a0 && cx(j) < a.a1);
    if (
      Array.from(
        {
          length: n,
        },
        (_, j) => bl(j),
      ).some(Boolean)
    ) {
      const ns = [];
      let q = 0;
      for (const c of sizes) {
        const oe = (app.S.bo[fk + ':' + q] || {}).type === 'empty';
        let st = q,
          rb = bl(q);
        for (let j = q + 1; j <= q + c; j++) {
          if (j === q + c || bl(j) !== rb) {
            const st0 = ns.reduce((a, b) => a + b, 0);
            ns.push(j - st);
            if (rb) BLK.add(st0);
            else if (oe && st0 !== q) EMP.add(st0);
            st = j;
            rb = j < q + c ? bl(j) : rb;
          }
        }
        q += c;
      }
      sizes = ns;
    }
  }
  app.G.faceSizes[fk] = sizes;
  app.G.faces[fk] = F;
  // new buildings on this frontage, finished after the loop so they can share one street wall
  const row = [];
  let p = 0;
  sizes.forEach((c, gi) => {
    if (BLK.has(p)) {
      p += c;
      return;
    }
    const u0 = p * uw,
      u1 = (p + c) * uw,
      key = fk + ':' + p,
      o =
        app.S.bo[key] ||
        (EMP.has(p)
          ? {
              type: 'empty',
            }
          : {}),
      base = {
        fk,
        gi,
        start: p,
        n: c,
        i,
        k,
        f: F.f,
        r,
        zone,
        face: F,
        lotW: uw,
      };
    if (r < 0)
      rowHouse(
        Object.assign(base, {
          type: 'exist',
        }),
        F,
        u0,
        u1,
        p,
      );
    else {
      const ro = o.ring && RI[o.ring] != null ? RI[o.ring] : r;
      base.r = ro;
      let type = o.type || defType(app.S, ro, i, k, F.f, p);
      if (type === 'mfg' && ro !== 2 && !o.var) type = 'mixed';
      base.variance =
        ro !== r
          ? `Ring ${ro + 1} rules on a Ring ${r + 1} block`
          : type === 'mfg' && ro !== 2
            ? 'manufacturing outside Ring 3'
            : '';
      if (!o.type && type !== 'hold') {
        let sc = rnd(i, k, F.f, p, 61);
        if (app.S.infillNear) {
          const c = centerXY(),
            bxc = app.G.bx[i] + app.G.L / 2,
            bzc = app.G.bz[k] + app.G.D / 2;
          sc = 0.5 * sc + 0.5 * Math.min(1, (Math.abs(bxc - c[0]) + Math.abs(bzc - c[1])) / ((app.G.W + app.G.Z) / 2));
        }
        if (!app.S.infill || sc >= app.S.infillPct / 100) type = 'today';
      }
      if (type === 'empty') {
        for (let j = 0; j < c; j++) {
          const a = F.pt(u0 + j * uw + 1.5, 1.5),
            q = F.pt(u0 + (j + 1) * uw - 1.5, app.S.lotD - 1.5),
            x0 = Math.min(a[0], q[0]),
            x1 = Math.max(a[0], q[0]),
            z0 = Math.min(a[1], q[1]),
            z1 = Math.max(a[1], q[1]),
            y = 1.3;
          app.lotFill.push(x0, y, z0, x1, y, z1, x1, y, z0, x0, y, z0, x0, y, z1, x1, y, z1);
          app.lotLines.push(x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0);
        }
      } else if (type === 'hold' || type === 'today') {
        for (let j = 0; j < c; j++)
          rowHouse(
            Object.assign({}, base, {
              type,
            }),
            F,
            u0 + j * uw,
            u0 + (j + 1) * uw,
            p + j,
          );
      } else {
        let W = F.W,
          src = 0;
        const dA = (F.off || 0) + u0,
          dB = (F.off || 0) + (F.len - u1),
          cA = F.corner && p === 0,
          cB = F.corner && p + c === n;
        if (o.side && (cA || cB)) {
          W = cA ? F.sides[0] : F.sides[1];
          src = 3;
        } else {
          if (W < 75 && F.sides[0] >= 75 && dA < app.S.reach) {
            W = F.sides[0];
            src = 1;
          }
          if (W < 75 && F.sides[1] >= 75 && dB < app.S.reach) {
            W = F.sides[1];
            src = 2;
          }
        }
        const rp = o.rp != null ? o.rp : p,
          area = (u1 - u0) * app.S.lotD,
          pts = pointsOf(app.S, o.pts != null ? o.pts : rnd(i, k, F.f, rp, 13) < app.S.ptsShare / 100),
          // Points start at the cap, so a building with a number picked for it fills up to the cap, even at 0
          // points. Each point is then one floor more or less. Older saves have true or false here.
          picked = app.S.pts > 0 && typeof o.pts === 'number',
          b = Object.assign(base, {
            id: app.B.length,
            type,
            W,
            src,
            wide: W >= 75,
            u0,
            u1,
            endA: F.corner && p === 0,
            endB: F.corner && p + c === n,
            pts,
            frac: o.frac != null ? o.frac : heightShare(app.S, picked || pts > 0, rnd(i, k, F.f, rp, 15)),
            swFrac:
              o.swFrac != null ? o.swFrac : (app.S.swVarMin + rnd(i, k, F.f, rp, 16) * (100 - app.S.swVarMin)) / 100,
            tag: o.label || '',
            own: o.frac != null || o.swFrac != null || o.pts != null,
          });
        // its place in app.B now, so the id stays its index. The massing waits for the rest of the row.
        app.B.push(b);
        row.push({ b, p, set: o.swFrac != null });
      }
    }
    p += c;
  });
  // One street wall per row: the row's share is the lowest one set on a building in it, else the
  // row's own draw, the same draw its first building would make.
  if (app.S.swAlign === 'row' && row.length) {
    const set = row.filter((q) => q.set).map((q) => q.b.swFrac),
      fr = set.length ? Math.min(...set) : (app.S.swVarMin + rnd(i, k, F.f, 0, 16) * (100 - app.S.swVarMin)) / 100;
    for (const { b } of row) b.swFrac = fr;
    alignRow(
      app.S,
      row.map((q) => q.b),
      fr,
    );
  } else for (const { b } of row) massing(app.S, b);
  for (const { b, p } of row) {
    b.sfTypes = Array.from(
      {
        length: b.storefronts,
      },
      (_, q) => app.S.sf[fk + ':' + p + ':' + q] || pickSF(app.S, i, k, F.f, p * 64 + q),
    );
    // Commercial floors above the ground get a type per bay the same way. Each floor makes its own draws.
    b.sfUp = {};
    b.fl.forEach((f, j) => {
      if (j > 0 && f[1] === 'com')
        b.sfUp[j] = Array.from(
          { length: b.bays },
          (_, q) => app.S.sf[`${fk}:${p}:${j}:${q}`] || pickSF(app.S, i, k, F.f + 4 * j, p * 64 + q),
        );
    });
    emit(b, F);
  }
}

export function genBlock(i, k) {
  const zone = app.S.zones[k * app.G.nbx + i],
    x0 = app.G.bx[i],
    z0 = app.G.bz[k],
    L = app.G.L,
    D = app.G.D,
    Ld = app.S.lotD;
  if (app.S.sidewalk > 0) {
    const aw = app.G.aw,
      sw = app.G.sw,
      w = (v) => Math.max(0, Math.min(app.S.sidewalk, v / 2 - 8)),
      a = w(aw[i]),
      b = w(aw[i + 1]),
      c = w(sw[k]),
      d = w(sw[k + 1]);
    gbox(x0 - a, x0 + L + b, z0 - c, z0 + D + d, 0, 0.45, 'walk');
  }
  gbox(x0, x0 + L, z0, z0 + D, 0, 0.8, zone === 'park' ? 'park' : 'block');
  (app.S.areas || [])
    .filter((a) => a.i === i && a.k === k)
    .forEach((a, ai) => {
      const xa = x0 + a.a0,
        xb = x0 + a.a1;
      if (a.t === 'park') {
        gbox(xa, xb, z0, z0 + D, 0.8, 1.1, 'park');
        const n = Math.round(((xb - xa) * D) / 3500);
        for (let t = 0; t < n; t++)
          app.trees.push([
            xa + 14 + rnd(i, k, t, ai, 41) * Math.max(1, xb - xa - 28),
            z0 + 14 + rnd(i, k, t, ai, 42) * (D - 28),
            7 + rnd(i, k, t, ai, 43) * 5,
          ]);
      } else {
        const parts = Math.max(1, Math.round((xb - xa) / 220)),
          w = (xb - xa - 20) / parts;
        for (let q = 0; q < parts; q++) {
          const h = 25 + Math.round(rnd(i, k, q, ai, 32) * 3) * 5,
            xq = xa + 10 + q * w,
            b = {
              id: app.B.length,
              type: 'ind',
              i,
              k,
              q: 100 + ai * 10 + q,
              zone,
              r: -1,
              Hall: h,
              H: h,
              gfa: 0,
            };
          app.B.push(b);
          const gh = ghosting() && !inSel(b),
            wb = [xq + 4, xq + w - 4, 0.8, h + 0.8, z0 + 10, z0 + D - 10];
          b.wb = [wb];
          pushBox(
            acc(gh ? 'ghost' : 'ind'),
            wb[0],
            wb[1],
            wb[2],
            wb[3],
            wb[4],
            wb[5],
            h,
            b.id,
            gh ? app.gedges : app.edges,
          );
          const bi = k * app.G.nbx + i;
          if (h > app.blockH[bi]) app.blockH[bi] = h;
        }
      }
    });
  if (zone === 'blank') return;
  if (zone === 'park') {
    const n = Math.round((L * D) / 3500);
    for (let t = 0; t < n; t++)
      app.trees.push([
        x0 + 18 + rnd(i, k, t, 1) * (L - 36),
        z0 + 18 + rnd(i, k, t, 2) * (D - 36),
        7 + rnd(i, k, t, 3) * 5,
      ]);
    return;
  }
  if (zone === 'ind') {
    const parts = 2 + Math.floor(rnd(i, k, 0, 0, 31) * 2),
      w = (L - 20) / parts;
    for (let q = 0; q < parts; q++) {
      const h = 25 + Math.round(rnd(i, k, q, 0, 32) * 3) * 5,
        xa = x0 + 10 + q * w,
        b = {
          id: app.B.length,
          type: 'ind',
          i,
          k,
          q,
          zone,
          r: -1,
          Hall: h,
          H: h,
          gfa: 0,
        };
      app.B.push(b);
      const gh = ghosting() && !inSel(b),
        wb = [xa + 4, xa + w - 4, 0.8, h + 0.8, z0 + 10, z0 + D - 10];
      b.wb = [wb];
      pushBox(
        acc(gh ? 'ghost' : 'ind'),
        wb[0],
        wb[1],
        wb[2],
        wb[3],
        wb[4],
        wb[5],
        h,
        b.id,
        gh ? app.gedges : app.edges,
      );
      const bi = k * app.G.nbx + i;
      if (h > app.blockH[bi]) app.blockH[bi] = h;
    }
    return;
  }
  const r = zone === 'r1' ? 0 : zone === 'r2' ? 1 : zone === 'r3' ? 2 : -1,
    inner = L - 2 * Ld,
    aw = app.G.aw,
    sw = app.G.sw;
  const faces = [
    {
      f: 0,
      W: aw[i],
      len: D,
      pt: (u, v) => [x0 + v, z0 + u],
      sides: [sw[k], sw[k + 1]],
      corner: true,
      front: 'avenue',
    },
    {
      f: 1,
      W: aw[i + 1],
      len: D,
      pt: (u, v) => [x0 + L - v, z0 + u],
      sides: [sw[k], sw[k + 1]],
      corner: true,
      front: 'avenue',
    },
  ];
  if (inner >= app.S.lotW)
    faces.push(
      {
        f: 2,
        W: sw[k],
        len: inner,
        off: Ld,
        pt: (u, v) => [x0 + Ld + u, z0 + v],
        sides: [aw[i], aw[i + 1]],
        front: 'street',
      },
      {
        f: 3,
        W: sw[k + 1],
        len: inner,
        off: Ld,
        pt: (u, v) => [x0 + Ld + u, z0 + D - v],
        sides: [aw[i], aw[i + 1]],
        front: 'street',
      },
    );
  for (const F of faces) genFace(i, k, r, zone, F);
  if (r < 0)
    for (let t = 0; t < L / 70; t++)
      app.trees.push([
        x0 + Ld + rnd(i, k, t, 4) * Math.max(inner, 1),
        z0 + D / 2 + (rnd(i, k, t, 5) - 0.5) * Math.min(app.S.rear, 40),
        6 + rnd(i, k, t, 6) * 4,
      ]);
}

/* ---------- three.js scene ---------- */
