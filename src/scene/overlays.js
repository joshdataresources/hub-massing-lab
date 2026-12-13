import THREE from '../three-global.js';
import { app } from '../app.js';
import { $ } from '../util.js';

export function renderDims() {
  $('dims').innerHTML = app.dimsL.map(() => '<span class="dlbl"></span>').join('');
  app.dimEls = [...$('dims').children];
  app.dimEls.forEach((e, j) => (e.textContent = app.dimsL[j].t));
}

export function renderTags() {
  app.tags = app.B.filter((b) => b.tag && b.wb && b.wb.length).map((b) => {
    let h = 0,
      x = 0,
      z = 0;
    for (const w of b.wb) {
      h = Math.max(h, w[3]);
    }
    const w = b.wb[0];
    x = (w[0] + w[1]) / 2;
    z = (w[4] + w[5]) / 2;
    return {
      t: b.tag,
      p: new THREE.Vector3(x, h + 4, z),
    };
  });
  $('tags').innerHTML = app.tags.map((t) => '<span class="btag"></span>').join('');
  app.tagEls = [...$('tags').children];
  app.tagEls.forEach((e, j) => (e.textContent = app.tags[j].t));
}

export function setLabels(list) {
  app.labels = list;
  // cls adds classes. c, a point in the world, puts the label on the far side of its anchor from c.
  $('labels').innerHTML = list.map((l) => `<span class="lbl${l.cls ? ' ' + l.cls : ''}">${l.t}</span>`).join('');
  app.labelEls = [...$('labels').children];
}

export function init1() {
  app.tags = [];
  app.tagEls = [];
  app.dimsL = [];
  app.dimEls = [];
}

export function init2() {
  /* ---------- highlight, measurements, labels ---------- */
  app.labels = [];
  app.labelEls = [];
}
