import THREE from '../three-global.js';
import { app } from '../app.js';
import { genBlock } from '../layout/generate.js';
import { layout, waterSides, WATER_REACH } from '../layout/grid.js';
import { blockHasEmpty, emptyBlock } from '../layout/groups.js';
import { hwyDeck, railAt, railDeck, runs } from '../layout/decks.js';
import { PLATFORM, interXY } from '../layout/hub.js';
import { gbox } from './accum.js';
import { roomFactor, size } from './cameras.js';
import { clearGroup, geom, lineSeg } from './geometry.js';
import { highlight } from './highlight.js';
import { C, PTS_GLASS, floorTex } from './materials.js';
import { renderDims, renderTags } from './overlays.js';
import { ocam, renderer, scene, sun } from './renderer.js';
import { shopTypes } from '../rules/storefronts.js';
import { ZVOL } from '../state/catalog.js';
import { save } from '../state/save.js';
import { ghosting, selList } from '../state/selection.js';
import { placeAt } from '../tools/building.js';
import { card } from '../ui/building-card.js';
import { legend } from '../ui/legend.js';
import { refreshAttr } from '../ui/attr-dock.js';
import { mixRows } from '../ui/rules-module.js';
import { $, clamp } from '../util.js';

export function build() {
  app.lastGh = ghosting();
  app.S.colorBy = app.S.zv ? 'use' : 'ring';
  app.S.overlay = 'none';
  app.hovKey = '';
  layout();
  // water widens what Fit frames
  const wkey = JSON.stringify(waterSides(app.S));
  if (app.lastWater !== undefined && app.lastWater !== wkey) size();
  app.lastWater = wkey;
  clearGroup(app.world);
  scene.remove(app.world);
  app.world = new THREE.Group();
  scene.add(app.world);
  app.lotLines = [];
  app.lotFill = [];
  app.G.faces = {};
  app.accs = new Map();
  app.gaccs = new Map();
  app.oaccs = new Map();
  app.edges = [];
  app.gedges = [];
  app.trees = [];
  app.dashes = [];
  app.B = [];
  app.pickables = [];
  app.blockH = Array(app.G.nbx * app.G.nbz).fill(0);
  const W = app.G.W,
    Z = app.G.Z;
  // The board sits on a base like a physical model, under the land and the water. Its depth, 1.5% of
  // the board's longer side, is a look, not a measurement. Water reaches WATER_REACH out from each
  // side that has it. A side's strip runs the full length of the base, so corners between two sides fill.
  const ws = waterSides(app.S),
    r = WATER_REACH,
    BASE = Math.max(20, Math.round(0.015 * Math.max(W, Z))),
    wx0 = -W / 2 - (ws.w ? r : 0),
    wx1 = W / 2 + (ws.e ? r : 0),
    wz0 = -Z / 2 - (ws.n ? r : 0),
    wz1 = Z / 2 + (ws.s ? r : 0);
  gbox(-W / 2, W / 2, -Z / 2, Z / 2, -14, 0, 'street');
  gbox(wx0, wx1, wz0, wz1, -BASE, -14, 'base');
  if (ws.w) gbox(wx0, -W / 2, wz0, wz1, -14, -2, 'water');
  if (ws.e) gbox(W / 2, wx1, wz0, wz1, -14, -2, 'water');
  if (ws.n) gbox(-W / 2, W / 2, wz0, -Z / 2, -14, -2, 'water');
  if (ws.s) gbox(-W / 2, W / 2, Z / 2, wz1, -14, -2, 'water');
  // piers on the west waterfront
  if (ws.w) {
    for (let q = 1; q < 6; q++) {
      const zc = -Z / 2 + (q * Z) / 6;
      gbox(-W / 2 - 300, -W / 2, zc - 22, zc + 22, -14, -0.5, 'street');
    }
  }
  for (let k = 0; k < app.G.nbz; k++) for (let i = 0; i < app.G.nbx; i++) genBlock(i, k);
  // elevated lines on the board: the deck's middle c and width w, across the street it runs along
  const lines = Object.keys(app.S.elev || {}).flatMap((key) => {
    const kind = app.S.elev[key],
      isA = key[0] === 'a',
      idx = +key.slice(1);
    if (isA ? idx > app.G.nbx : idx > app.G.nbz) return [];
    const sw0 = isA ? app.G.aw[idx] : app.G.sw[idx];
    return [
      {
        kind,
        isA,
        c: (isA ? app.G.ax[idx] : app.G.az[idx]) + sw0 / 2,
        w: sw0 * (kind === 'hwy' ? 0.7 : 0.45),
      },
    ];
  });
  /** Boxes on an elevated line: a runs along it, c across it. */
  const along =
    (isA) =>
    (a0, a1, c0, c1, y0, y1, col = 'elevS') =>
      isA ? gbox(c0, c1, a0, a1, y0, y1, col) : gbox(a0, a1, c0, c1, y0, y1, col);
  /** Two tracks on a rail deck. The rails run through a crossing with another line, and the ties stop for it. */
  const tracks = (bx, a0, a1, c, w, top, gaps) => {
    const { tracks: mid, gauge, tie } = railDeck(w);
    for (const m of mid) {
      for (const [a, b] of runs(a0, a1, gaps))
        for (let x = a + 4; x + 3 <= b; x += 12) bx(x, x + 3, c + m - tie / 2, c + m + tie / 2, top, top + 0.6, 'tie');
      for (const s of [-1, 1]) {
        const r = c + m + (s * gauge) / 2;
        bx(a0, a1, r - 0.5, r + 0.5, top, top + 1.3, 'lane');
      }
    }
  };
  for (const { kind, isA, c, w } of lines) {
    const h = kind === 'hwy' ? app.S.elevHwyH : app.S.elevRailH,
      len = isA ? Z : W,
      bx = along(isA),
      // where another line of the same kind crosses
      gaps = lines.filter((q) => q.kind === kind && q.isA !== isA).map((q) => [q.c - q.w / 2, q.c + q.w / 2]);
    bx(-len / 2, len / 2, c - w / 2, c + w / 2, h, h + (kind === 'hwy' ? 7 : 5));
    for (let a = -len / 2 + 30; a < len / 2 - 10; a += 90) {
      bx(a - 3, a + 3, c - w / 2 + 3, c - w / 2 + 9, 0, h);
      bx(a - 3, a + 3, c + w / 2 - 9, c + w / 2 - 3, 0, h);
    }
    if (kind !== 'hwy') {
      tracks(bx, -len / 2, len / 2, c, w, h + 5, gaps);
      continue;
    }
    // A raised median and a dashed line between each direction's two lanes, open where highways cross.
    const { median, lines: lanes } = hwyDeck(w),
      top = h + 7,
      lw = Math.max(1, w * 0.012);
    for (const [a, b] of runs(-len / 2, len / 2, gaps)) {
      bx(a, b, c - median / 2, c + median / 2, top, top + 3, 'lane');
      for (const q of lanes)
        for (let x = a + 15; x + 30 <= b; x += 70) bx(x, x + 30, c + q - lw, c + q + lw, top, top + 0.5, 'lane');
    }
  }
  for (const q of app.S.stations || [])
    if (q[2] === 'e' && q[0] <= app.G.nbx && q[1] <= app.G.nbz) {
      // A platform on each side of the rail line at its corner, under a roof. With no line there yet, it
      // brings its own piece of deck and track, along the avenue.
      const on = railAt(app.S.elev, q),
        isA = !on || on[0] === 'a',
        bx = along(isA),
        [x, z] = interXY(q),
        [m, c] = isA ? [z, x] : [x, z],
        street = isA ? app.G.aw[q[0]] : app.G.sw[q[1]],
        w = (on ? street : Math.min(street, app.S.avenue)) * 0.45,
        h = app.S.elevRailH,
        p = 0.3 * w,
        { len, up, roof } = PLATFORM;
      if (!on) {
        bx(m - len / 2, m + len / 2, c - w / 2, c + w / 2, h, h + 5);
        tracks(bx, m - len / 2, m + len / 2, c, w, h + 5, []);
      }
      for (const s of [-1, 1]) {
        // the platform, from the deck's edge out
        const side = (a0, a1, d0, d1, y0, y1, col) =>
          bx(a0, a1, c + Math.min(s * d0, s * d1), c + Math.max(s * d0, s * d1), y0, y1, col);
        side(m - len / 2, m + len / 2, w / 2, w / 2 + p, h, h + up);
        for (let a = -len / 2 + 15; a < len / 2; a += 70) {
          side(m + a - 2, m + a + 2, w / 2 + p - 5, w / 2 + p - 1, 0, h);
          side(m + a - 0.75, m + a + 0.75, w / 2 + p - 4, w / 2 + p - 2.5, h + up, h + roof);
        }
        side(m - len / 2, m + len / 2, w / 2 - 2, w / 2 + p + 1, h + roof, h + roof + 2, 'lane');
      }
    }
  for (let i = 0; i <= app.G.nbx; i++)
    if (app.G.aw[i] >= 75) {
      const x = app.G.ax[i] + app.G.aw[i] / 2;
      for (let z = -Z / 2 + 10; z < Z / 2 - 20; z += 45) app.dashes.push([x, z + 10, 2, 20]);
    }
  for (let k = 0; k <= app.G.nbz; k++)
    if (app.G.sw[k] >= 75) {
      const z = app.G.az[k] + app.G.sw[k] / 2;
      for (let x = -W / 2 + 10; x < W / 2 - 20; x += 45) app.dashes.push([x + 10, z, 20, 2]);
    }
  for (const [k, A] of app.gaccs) {
    const m = new THREE.Mesh(
      geom(A, false),
      new THREE.MeshLambertMaterial({
        color: C[k],
      }),
    );
    m.receiveShadow = true;
    app.world.add(m);
  }
  for (const [k, A] of app.accs) {
    const gh = k === 'ghost',
      m = new THREE.Mesh(
        geom(A, !gh),
        gh
          ? new THREE.MeshLambertMaterial({
              color: 0xffffff,
              transparent: true,
              opacity: 0.07,
              depthWrite: false,
            })
          : new THREE.MeshLambertMaterial({
              color: C[k],
              map: floorTex,
              // floors won with points are glass, so the bonus reads apart from the building under it
              ...(k === 'pts' && { transparent: true, opacity: PTS_GLASS }),
            }),
      );
    m.castShadow = !gh;
    m.receiveShadow = !gh;
    m.userData.bids = A.bids;
    app.world.add(m);
    app.pickables.push(m);
  }
  for (const [k, A] of app.oaccs) {
    const m = new THREE.Mesh(
      geom(A, false),
      new THREE.MeshLambertMaterial({
        color: C[k],
      }),
    );
    app.world.add(m);
  }
  app.world.add(lineSeg(app.edges, C.edge, 0.55));
  if (app.lotLines.length) app.world.add(lineSeg(app.lotLines, '#60a5fa', 0.95));
  if (app.lotFill.length) {
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(app.lotFill, 3));
    app.world.add(
      new THREE.Mesh(
        fg,
        new THREE.MeshBasicMaterial({
          color: '#437efc',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }
  if (app.gedges.length) app.world.add(lineSeg(app.gedges, C.dash, 0.1));
  if (app.trees.length) {
    const tm = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(1, 0),
        new THREE.MeshLambertMaterial({
          color: C.tree,
        }),
        app.trees.length,
      ),
      o = new THREE.Object3D();
    app.trees.forEach((t, j) => {
      o.position.set(t[0], t[2] + 1, t[1]);
      o.scale.set(t[2], t[2] * 0.9, t[2]);
      o.updateMatrix();
      tm.setMatrixAt(j, o.matrix);
    });
    tm.castShadow = true;
    app.world.add(tm);
  }
  if (app.dashes.length) {
    const dm = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({
          color: C.dash,
        }),
        app.dashes.length,
      ),
      o = new THREE.Object3D();
    app.dashes.forEach((d, j) => {
      o.position.set(d[0], 0.3, d[1]);
      o.scale.set(d[2], 0.4, d[3]);
      o.updateMatrix();
      dm.setMatrixAt(j, o.matrix);
    });
    app.world.add(dm);
  }
  if (app.S.zv) {
    const zop = 0.8,
      ZK = (j) => ZVOL[app.S.zones[j]],
      HK = {},
      tri = {},
      ln = {};
    for (let j = 0; j < app.G.nbx * app.G.nbz; j++) {
      const key = ZK(j);
      if (key) HK[key] = Math.max(HK[key] || 0, app.blockH[j] || 0);
    }
    for (const key in HK) HK[key] = Math.max(HK[key], 20) + 10;
    for (let k = 0; k < app.G.nbz; k++)
      for (let i = 0; i < app.G.nbx; i++) {
        const j = k * app.G.nbx + i,
          key = ZK(j);
        if (!key) continue;
        tri[key] = tri[key] || [];
        ln[key] = ln[key] || [];
        const T = tri[key],
          E = ln[key],
          h = HK[key],
          y0 = 0.9;
        const x0 = app.G.bx[i] - (i ? app.G.aw[i] / 2 : 6),
          x1 = app.G.bx[i] + app.G.L + (i < app.G.nbx - 1 ? app.G.aw[i + 1] / 2 : 6),
          z0 = app.G.bz[k] - (k ? app.G.sw[k] / 2 : 6),
          z1 = app.G.bz[k] + app.G.D + (k < app.G.nbz - 1 ? app.G.sw[k + 1] / 2 : 6);
        const q = (a, b, c, d) => T.push(...a, ...b, ...c, ...a, ...c, ...d);
        q([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]);
        const nb = (ii, kk) =>
          ii >= 0 && kk >= 0 && ii < app.G.nbx && kk < app.G.nbz && ZK(kk * app.G.nbx + ii) === key;
        const sides = [
          [!nb(i, k - 1), [x0, z0], [x1, z0]],
          [!nb(i, k + 1), [x0, z1], [x1, z1]],
          [!nb(i - 1, k), [x0, z0], [x0, z1]],
          [!nb(i + 1, k), [x1, z0], [x1, z1]],
        ];
        for (const [on, a, b] of sides)
          if (on) {
            q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]);
            E.push(a[0], h, a[1], b[0], h, b[1], a[0], y0, a[1], b[0], y0, b[1]);
          }
        const cs = [
          [x0, z0, 0, 2],
          [x1, z0, 0, 3],
          [x0, z1, 1, 2],
          [x1, z1, 1, 3],
        ];
        for (const [cx, cz, s1, s2] of cs) if (sides[s1][0] && sides[s2][0]) E.push(cx, y0, cz, cx, h, cz);
      }
    for (const key in tri) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(tri[key], 3));
      const m = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({
          color: C[key],
          transparent: true,
          opacity: (key === 'zx' ? 0.12 : 0.2) * zop,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      m.renderOrder = 3;
      app.world.add(m);
      if (ln[key].length) app.world.add(lineSeg(ln[key], C[key], 0.9));
    }
  } else if (app.S.outlines || app.S.tool === 'zone') {
    const by = {
      r1: [],
      r2: [],
      r3: [],
    };
    for (let k = 0; k < app.G.nbz; k++)
      for (let i = 0; i < app.G.nbx; i++) {
        const z = app.S.zones[k * app.G.nbx + i];
        if (!by[z]) continue;
        const a = app.G.bx[i] + 5,
          b = app.G.bx[i] + app.G.L - 5,
          c = app.G.bz[k] + 5,
          d = app.G.bz[k] + app.G.D - 5,
          y = 1.6;
        by[z].push(a, y, c, b, y, c, b, y, c, b, y, d, b, y, d, a, y, d, a, y, d, a, y, c);
      }
    for (const z in by) if (by[z].length) app.world.add(lineSeg(by[z], C[z.replace('r', 'z')], 1));
  }
  app.dimsL = [];
  if (app.S.edgeDims) {
    const DL = [],
      y = 1.2,
      zE = Z / 2 + 30,
      xE = -W / 2 - 30,
      lab = (x, z, t) =>
        app.dimsL.push({
          t,
          p: new THREE.Vector3(x, y, z),
        });
    const segX = (a, b, t, z) => {
        DL.push(a, y, z, b, y, z, a, y, z - 8, a, y, z + 8, b, y, z - 8, b, y, z + 8);
        lab((a + b) / 2, z, t);
      },
      segZ = (a, b, t, x) => {
        DL.push(x, y, a, x, y, b, x - 8, y, a, x + 8, y, a, x - 8, y, b, x + 8, y, b);
        lab(x, (a + b) / 2, t);
      };
    for (let i = 0; i <= app.G.nbx; i++) {
      segX(app.G.ax[i], app.G.ax[i] + app.G.aw[i], app.G.aw[i] + ' ft', zE + 28);
      if (i < app.G.nbx) segX(app.G.bx[i], app.G.bx[i] + app.G.L, app.G.L + ' ft block', zE);
    }
    for (let k = 0; k <= app.G.nbz; k++) {
      segZ(app.G.az[k], app.G.az[k] + app.G.sw[k], app.G.sw[k] + ' ft', xE - 28);
      if (k < app.G.nbz) segZ(app.G.bz[k], app.G.bz[k] + app.G.D, app.G.D + ' ft block', xE);
    }
    app.world.add(lineSeg(DL, C.rule, 0.9));
  }
  app.boardSF = {};
  let gfa = 0,
    lot = 0,
    nb = 0,
    ht = 0,
    sf = 0;
  for (const b of app.B) {
    shopTypes(b).forEach((t) => (app.boardSF[t] = (app.boardSF[t] || 0) + 1));
    if (b.Hall > ht) ht = b.Hall;
    if (b.r >= 0 && b.type !== 'exist' && b.type !== 'ind') {
      gfa += b.gfa;
      if (b.type !== 'hold') {
        nb++;
        sf += b.storefronts || 0;
      }
    }
  }
  app.S.zones.forEach((z) => {
    if (z[0] === 'r') lot += app.G.L * app.G.D;
  });
  // Board stats are no longer shown. Kept here for tests and later use.
  app.stats = { tallest: ht, far: lot ? gfa / lot : 0, storefronts: sf, newBuildings: nb };
  const R = Math.hypot(W, Z) * 0.58;
  sun.position.set(-R * 0.62, R * 1.15, R * 0.42);
  sun.target.position.set(0, 0, 0);
  Object.assign(sun.shadow.camera, {
    left: -R,
    right: R,
    top: R,
    bottom: -R,
    near: 10,
    far: R * 4,
  });
  sun.shadow.camera.updateProjectionMatrix();
  legend();
  highlight();
  card();
  mixRows();
  refreshAttr();
  save();
  if (app.focusNext) {
    app.focusNext = false;
    focusSel();
  }
}

export function focusSel() {
  const L = selList();
  if (!L.length) return;
  let a = [1e9, -1e9, 0, 0, 1e9, -1e9];
  for (const b of L)
    for (const w of b.wb || []) {
      a[0] = Math.min(a[0], w[0]);
      a[1] = Math.max(a[1], w[1]);
      a[3] = Math.max(a[3], w[3]);
      a[4] = Math.min(a[4], w[4]);
      a[5] = Math.max(a[5], w[5]);
    }
  // Inspect on one new building: a three-quarter view from its street, with room for the dimensions
  const one = app.S.tool === 'inspect' && app.sel.kind === 'b' && L[0].face && L[0].swA != null,
    // room for the envelope
    top = one ? Math.max(a[3], L[0].lim + 40) : a[3];
  const c = new THREE.Vector3((a[0] + a[1]) / 2, one ? top / 2.4 : a[3] / 3, (a[4] + a[5]) / 2),
    d = c.clone().sub(app.ctl.target);
  app.ctl.target.add(d);
  app.cam.position.add(d);
  if (one) faceView(L[0].face);
  // the selection fills the same share of the view in both cameras: about ext × 1.6 ft of height
  // and a little more when the docked panel narrows the view
  const ext = (one ? top * 0.82 : Math.max(a[1] - a[0], a[5] - a[4], a[3]) * 1.4) * roomFactor();
  if (app.cam === ocam) {
    app.cam.zoom = clamp((ocam.top - ocam.bottom) / ext / 1.6, 1, 40);
    app.cam.updateProjectionMatrix();
  } else {
    // perspective: move along the line of sight to the distance where that height fits the view
    const off = app.cam.position.clone().sub(app.ctl.target),
      dist = (ext * 0.8) / Math.tan(THREE.MathUtils.degToRad(app.cam.fov / 2));
    if (off.lengthSq() > 1) {
      off.setLength(clamp(dist, 80, off.length()));
      app.cam.position.copy(app.ctl.target).add(off);
    }
  }
  app.ctl.update();
  // the dimensions pick their sides from the new view, and the view makes room for them once they are drawn
  if (one) highlight();
  app.fitNext = 2;
}

/**
 * Turns the view to look at a frontage from its street, 40 degrees round to one end, like a zoning
 * diagram: the front on the left, the side it turns toward on the right. Keeps the height and the
 * distance of the view. A view from straight above stays as it is.
 */
function faceView(F) {
  const o = F.pt(0, 0),
    e = F.pt(1, 0),
    q = F.pt(0, 1),
    t = new THREE.Vector3(e[0] - o[0], 0, e[1] - o[1]).normalize(),
    n = new THREE.Vector3(q[0] - o[0], 0, q[1] - o[1]).normalize(),
    off = app.cam.position.clone().sub(app.ctl.target),
    hor = Math.hypot(off.x, off.z);
  if (hor < 1) return;
  // turn toward the end of the frontage that sits on the right of a view from the street
  const s = -n.z * t.x + n.x * t.z >= 0 ? 1 : -1,
    ang = (40 * Math.PI) / 180,
    dir = n
      .clone()
      .multiplyScalar(-Math.cos(ang))
      .addScaledVector(t, s * Math.sin(ang));
  app.cam.position.set(app.ctl.target.x + dir.x * hor, app.ctl.target.y + off.y, app.ctl.target.z + dir.z * hor);
}

export const rebuild = () => {
  if (app.pend) return;
  app.pend = true;
  requestAnimationFrame(() => {
    app.pend = false;
    try {
      build();
      renderTags();
      renderDims();
      if (app.pendPlace) {
        const q = app.pendPlace;
        if (!blockHasEmpty(q.i, q.k) && !q.tried) {
          q.tried = 1;
          emptyBlock(q.i, q.k);
          rebuild();
        } else {
          app.pendPlace = null;
          placeAt(q.x, q.z, q);
        }
      }
    } catch (e) {
      console.error(e);
    }
  });
};

export function init1() {
  app.pickables = [];
  app.lastGh = false;
  app.focusNext = false;
  app.pend = false;
}

export function init2() {
  renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    window.__le = 0;
    rebuild();
  });

  /* ---------- highlight, measurements, labels ---------- */
}
