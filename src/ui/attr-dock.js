// The ring-zone attribute table docked on the map, like a layer table in ArcGIS.
// It shows the board's rules, not the Ring rules draft. Tapping a row highlights that zone's blocks.
import THREE from '../three-global.js';
import { app } from '../app.js';
import { clearGroup } from '../scene/geometry.js';
import { C } from '../scene/materials.js';
import { scene } from '../scene/renderer.js';
import { attrHead, attrNote, profiles, wholeBoard, zoneCounts, zoneRows } from './attribute-table.js';
import { $ } from '../util.js';

let zoneG;

export const attrOpen = () => !$('attrDock').hidden;

/** Fills the blocks of the highlighted zone on the board. */
function drawZone() {
  clearGroup(zoneG);
  const z = attrOpen() && app.attrZone;
  if (!z || !app.G || !app.S.zones) return;
  const T = [],
    E = [],
    y = 1.7;
  for (let k = 0; k < app.G.nbz; k++)
    for (let i = 0; i < app.G.nbx; i++) {
      if (app.S.zones[k * app.G.nbx + i] !== z) continue;
      const x0 = app.G.bx[i],
        x1 = x0 + app.G.L,
        z0 = app.G.bz[k],
        z1 = z0 + app.G.D;
      T.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1);
      E.push(x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0);
    }
  if (!T.length) return;
  const col = C['z' + z[1]],
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3));
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  m.renderOrder = 4;
  zoneG.add(m);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(E, 3));
  const l = new THREE.LineSegments(
    lg,
    new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 1, depthTest: false }),
  );
  l.renderOrder = 6;
  zoneG.add(l);
}

/** Redraws the table and highlight when the dock is open. The board calls this after every build. */
export function refreshAttr() {
  if (!zoneG) return;
  if (attrOpen()) {
    $('attrHead').innerHTML = attrHead(app.S);
    $('attrBody').innerHTML = zoneRows(app.S, profiles(app.S), zoneCounts(), app.attrZone);
    $('attrGlob').innerHTML = wholeBoard(app.S);
    $('attrN').textContent = attrNote(app.S, false);
  }
  drawZone();
}

export function setAttr(open) {
  $('attrDock').hidden = !open;
  $('tableBtn').setAttribute('aria-pressed', open);
  document.body.classList.toggle('attron', open);
  if (!open) app.attrZone = null;
  refreshAttr();
}

export function init() {
  app.attrZone = null;
  zoneG = new THREE.Group();
  scene.add(zoneG);
  $('tableBtn').onclick = () => setAttr(!attrOpen());
  // the ring names stay put while the rules slide under them
  const side = $('attrDock').querySelector('.scroll');
  side.onscroll = () => side.classList.toggle('slid', side.scrollLeft > 0);
  // the legend takes a second line when it has more colors, and the table stands clear of it
  new ResizeObserver(() =>
    $('attrDock').style.setProperty('--legend', `${Math.round($('legend').offsetHeight)}px`),
  ).observe($('legend'));
  $('attrX').onclick = () => setAttr(false);
  $('attrBody').onclick = (e) => {
    const tr = e.target.closest('tr[data-zone]');
    if (!tr) return;
    app.attrZone = app.attrZone === tr.dataset.zone ? null : tr.dataset.zone;
    refreshAttr();
  };
}
