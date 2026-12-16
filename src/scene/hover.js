import THREE from '../three-global.js';
import { app } from '../app.js';
import { blockHasEmpty } from '../layout/groups.js';
import { ringOf } from '../layout/hub.js';
import { areaAt, blockAt, nearStreet, vLot } from '../layout/lookup.js';
import { deckBox } from '../layout/lines.js';
import { areaSnap } from '../rules/areas.js';
import { RLOTS } from '../state/derived.js';
import { clearGroup, lineSeg } from './geometry.js';
import { C } from './materials.js';
import { renderer, scene } from './renderer.js';
import { AREA, SHN } from '../state/catalog.js';
import { lineAt, lineTool, slack } from '../tools/lines.js';
import { cast } from '../tools/pointer.js';
import { $ } from '../util.js';

/* ---------- hover ---------- */
export const hovG = new THREE.Group();

export const HC = {
  fill: new THREE.Color('#94a3b8'),
  hi: new THREE.Color('#2563eb'),
};

export function rectPts(pt, u0, u1, v0, v1, y) {
  const a = pt(u0, v0),
    b = pt(u1, v0),
    c = pt(u1, v1),
    d = pt(u0, v1);
  return [a, b, c, d].map((q) => [q[0], y, q[1]]);
}

export function addFill(quads, color, op) {
  const T = [];
  for (const [a, b, c, d] of quads) T.push(...a, ...b, ...c, ...a, ...c, ...d);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3));
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: op,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  m.renderOrder = 5;
  hovG.add(m);
}

export function addLoop(quads, color, op, top) {
  const E = [];
  for (const q of quads) for (let j = 0; j < 4; j++) E.push(...q[j], ...q[(j + 1) % 4]);
  hovG.add(lineSeg(E, color, op, top));
}

export function boxQuads(w) {
  const [x0, x1, y0, y1, z0, z1] = w;
  return [
    [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ],
    [
      [x0, y1, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    [
      [x0, y0, z0],
      [x0, y1, z0],
      [x0, y1, z1],
      [x0, y0, z1],
    ],
    [
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x1, y0, z1],
    ],
  ];
}

export function hoverNow(e) {
  const cv = renderer.domElement;
  if (!e || app.painting || app.pinDrag || app.lineDrag || (e.buttons && e.pointerType !== 'touch')) {
    return;
  }
  const rc = cast(e),
    { bld, g } = rc,
    ln = (app.S.tool === 'inspect' || lineTool()) && lineAt(e, slack(e), rc);
  let key = '',
    draw = null,
    cur = '',
    chip = '';
  if (ln) {
    const mine = !!ln.key && !!app.sel && app.sel.key === ln.key;
    key = 'L' + (ln.key || ln.idx) + mine;
    cur = mine || (ln.key && ln.kind === app.streetMode) ? 'grab' : 'pointer';
    chip = !ln.key
      ? 'Elevated station. Tap to open it'
      : app.S.tool === 'street' && ln.kind === app.streetMode
        ? 'Tap to remove. Drag to move it'
        : mine
          ? 'Drag to move it to another street'
          : `${ln.kind === 'hwy' ? 'Elevated highway' : 'Elevated rail'}. Tap to select`;
    draw = () => addLoop(boxQuads(deckBox(ln)), HC.hi, 1, true);
  } else if (app.S.tool === 'custom' && app.oneMode && app.S.addType === 'vac') {
    if (bld && bld.fk && bld.wb) {
      key = 'v' + bld.id;
      cur = 'pointer';
      chip = 'Tap to make these lots vacant';
      draw = () => {
        for (const w of bld.wb) addLoop(boxQuads(w), HC.hi, 1, true);
      };
    }
  } else if (app.S.tool === 'custom' && app.oneMode && AREA[app.S.addType] && g) {
    const ab = blockAt(g.x, g.z);
    if (ab) {
      const ex = areaAt(ab.i, ab.k, g.x),
        rm = ex && ex.t === app.S.addType,
        [a0, a1] = rm ? [ex.a0, ex.a1] : areaSnap(app.S, app.G, ab.i, ab.k, g.x),
        x0 = app.G.bx[ab.i],
        z0 = app.G.bz[ab.k],
        y = 1.8,
        Q = [
          [
            [x0 + a0, y, z0],
            [x0 + a1, y, z0],
            [x0 + a1, y, z0 + app.G.D],
            [x0 + a0, y, z0 + app.G.D],
          ],
        ];
      key = `A${ab.i},${ab.k},${a0},${a1},${app.S.addType},${rm}`;
      cur = 'pointer';
      const zz = app.S.zones[ab.k * app.G.nbx + ab.i];
      chip = rm
        ? `Tap to remove this ${AREA[ex.t].toLowerCase()}`
        : `${AREA[app.S.addType]}, ${SHN[app.S.areaShare]} of the block, ${Math.round(a1 - a0)} by ${Math.round(app.G.D)} ft${app.S.addType === 'ind' && zz && zz[0] === 'r' && zz !== 'r3' ? '. Variance: outside Ring 3' : ''}`;
      draw = () => {
        addFill(Q, app.S.addType === 'park' ? C.park : C.ind, rm ? 0.15 : 0.45);
        addLoop(Q, HC.hi, 1, true);
      };
    }
  } else if (app.S.tool === 'custom' && g) {
    const v = vLot(g.x, g.z);
    if (v) {
      const { i, k } = v.bk,
        x0 = app.G.bx[i],
        z0 = app.G.bz[k],
        zone = app.S.zones[k * app.G.nbx + i],
        rz0 = app.S.addRing !== 'auto' ? app.S.addRing : zone && zone[0] === 'r' ? zone : ringOf(i, k),
        rz = rz0[0] === 'r' ? rz0 : 'r3',
        take = RLOTS[rz] || 1;
      chip = `Ring ${rz[1]}, ${take} lot${take > 1 ? 's' : ''}${app.S.addRing === 'auto' ? ' by walk time' : ''}`;
      const onB = !app.blockMode && bld && bld.fk && bld.i === i && bld.k === k && blockHasEmpty(i, k) ? bld : null;
      const ex = app.blockMode && app.S.addRing === 'ex';
      if (app.blockMode) {
        chip = ex ? 'Existing block, row houses outside the rings' : `Ring ${rz[1]} block, built by ring rules`;
        key = 'B' + i + ',' + k;
        cur = 'pointer';
        const y = 1.6,
          Q = [
            [
              [x0, y, z0],
              [x0 + app.G.L, y, z0],
              [x0 + app.G.L, y, z0 + app.G.D],
              [x0, y, z0 + app.G.D],
            ],
          ];
        draw = () => {
          addFill(Q, ex ? C.row : C['z' + rz[1]], 0.3);
          addLoop(Q, HC.hi, 1, true);
        };
      } else {
        if (onB && app.sel && app.sel.kind === 'b' && onB.fk === app.sel.fk && onB.start === app.sel.start)
          cur = 'grab';
        if (!cur) cur = 'pointer';
        if (onB) {
          key = 'b' + onB.id;
          draw = () => {
            for (const w of onB.wb) addLoop(boxQuads(w), HC.hi, 1, true);
          };
        } else {
          key = `c${i},${k},${v.f},${v.lot}`;
          draw = () => {
            const y = 1.6;
            addFill(
              [
                [
                  [x0, y, z0],
                  [x0 + app.G.L, y, z0],
                  [x0 + app.G.L, y, z0 + app.G.D],
                  [x0, y, z0 + app.G.D],
                ],
              ],
              C['z' + rz[1]],
              0.22,
            );
            const Q = [];
            for (let f = 0; f < 4; f++) {
              const w = vLot(
                f === 0 ? x0 + 1 : f === 1 ? x0 + app.G.L - 1 : x0 + app.G.L / 2,
                f === 2 ? z0 + 1 : f === 3 ? z0 + app.G.D - 1 : z0 + app.G.D / 2,
              );
              if (!w || w.f !== f) continue;
              for (let q = 0; q < w.n; q++)
                Q.push(rectPts(w.pt, q * w.uw + 1, (q + 1) * w.uw - 1, 1, app.S.lotD - 1, y + 0.1));
            }
            addLoop(Q, HC.fill, 0.9);
            if (v.f != null) {
              const a = Math.min(v.lot, Math.max(0, v.n - take)),
                T = [
                  rectPts(v.pt, a * v.uw + 0.5, Math.min(v.n, a + take) * v.uw - 0.5, 0.5, app.S.lotD - 0.5, y + 0.3),
                ];
              addFill(T, HC.hi, 0.3);
              addLoop(T, HC.hi, 1, true);
            }
          };
        }
      }
    }
  } else if (app.S.tool === 'inspect' && bld && bld.wb) {
    key = 'b' + bld.id;
    cur = 'pointer';
    draw = () => {
      for (const w of bld.wb) addLoop(boxQuads(w), HC.hi, 1, true);
    };
  } else if (app.S.tool === 'street' && g) {
    const { ai, sj } = nearStreet(g.x, g.z),
      y = 0.7,
      W2 = app.G.W / 2,
      Z2 = app.G.Z / 2;
    if (ai >= 0) {
      key = 'a' + ai;
      cur = 'pointer';
      const x0 = app.G.ax[ai],
        x1 = x0 + app.G.aw[ai];
      draw = () => {
        const Q = [
          [
            [x0, y, -Z2],
            [x1, y, -Z2],
            [x1, y, Z2],
            [x0, y, Z2],
          ],
        ];
        addFill(Q, HC.fill, 0.4);
        addLoop(Q, HC.hi, 1, true);
      };
    } else if (sj >= 0) {
      key = 's' + sj;
      cur = 'pointer';
      const z0 = app.G.az[sj],
        z1 = z0 + app.G.sw[sj];
      draw = () => {
        const Q = [
          [
            [-W2, y, z0],
            [W2, y, z0],
            [W2, y, z1],
            [-W2, y, z1],
          ],
        ];
        addFill(Q, HC.fill, 0.4);
        addLoop(Q, HC.hi, 1, true);
      };
    }
  } else if (app.S.tool === 'zone' && g) {
    const bk = blockAt(g.x, g.z);
    if (bk) {
      key = 'z' + bk.i + ',' + bk.k;
      cur = 'crosshair';
      const x0 = app.G.bx[bk.i],
        z0 = app.G.bz[bk.k],
        y = 1.6;
      draw = () => {
        const Q = [
          [
            [x0, y, z0],
            [x0 + app.G.L, y, z0],
            [x0 + app.G.L, y, z0 + app.G.D],
            [x0, y, z0 + app.G.D],
          ],
        ];
        addFill(Q, HC.fill, 0.3);
        addLoop(Q, HC.hi, 1, true);
      };
    }
  }
  if (
    (app.S.tool === 'custom' || app.S.tool === 'inspect') &&
    bld &&
    bld.fk &&
    app.sel &&
    app.sel.kind === 'b' &&
    bld.fk === app.sel.fk &&
    bld.start === app.sel.start
  ) {
    cur = 'grab';
    chip = 'Drag to move along the block';
    key = 'g' + bld.id;
    draw = () => {
      for (const w of bld.wb) addLoop(boxQuads(w), HC.hi, 1, true);
    };
  }
  cv.style.cursor = cur;
  {
    const hc = $('hchip');
    if (chip) {
      const r = cv.getBoundingClientRect();
      hc.textContent = chip;
      hc.style.left = e.clientX - r.left + 14 + 'px';
      hc.style.top = e.clientY - r.top - 18 + 'px';
      hc.hidden = false;
    } else hc.hidden = true;
  }
  if (key === app.hovKey) return;
  app.hovKey = key;
  clearGroup(hovG);
  if (draw) draw();
}

export function init() {
  scene.add(hovG);
  app.hovKey = '';
  app.hovRaf = 0;
  app.hovEv = null;
  renderer.domElement.addEventListener('pointermove', (e) => {
    app.hovEv = e;
    if (!app.hovRaf)
      app.hovRaf = requestAnimationFrame(() => {
        app.hovRaf = 0;
        hoverNow(app.hovEv);
      });
  });
  renderer.domElement.addEventListener('pointerleave', () => {
    app.hovKey = '';
    $('hchip').hidden = true;
    clearGroup(hovG);
    renderer.domElement.style.cursor = '';
  });
}
