import THREE from '../three-global.js';
import { renderer, scene } from './renderer.js';
import { SF } from '../state/catalog.js';

/** How solid the points floors look, in the model and the legend: 0 clear, 1 solid. A look, not a measurement. */
export const PTS_GLASS = 0.55;

export let probe;

export const C = {};

export function readColors() {
  for (const v of [
    '--scene',
    '--street',
    '--block',
    '--park',
    '--tree',
    '--water',
    '--base',
    '--dash',
    '--edge',
    '--g0',
    '--g1',
    '--g2',
    '--row',
    '--ind',
    '--pts',
    '--com',
    '--off',
    '--res',
    '--resMix',
    '--resMfg',
    '--mfg',
    '--z1',
    '--z2',
    '--z3',
    '--zx',
    '--zi',
    '--walk',
    '--elevS',
    '--lane',
    '--tie',
    '--ferry',
    '--ferryB',
    '--ferryG',
    '--f1',
    '--f2',
    '--f3',
    '--fm',
    '--rule',
    '--dim',
    '--meas',
    '--wave-a',
    '--wave-b',
  ]) {
    probe.hidden = false;
    probe.style.color = `var(${v})`;
    C[v.slice(2)] = new THREE.Color(getComputedStyle(probe).color);
    probe.hidden = true;
  }
  SF.forEach((t) => (C['sf_' + t[0]] = new THREE.Color(t[2])));
  scene.background = null;
}

export let fc;

export let floorTex;

export let sc;

export let stationTex;

export function init() {
  probe = document.createElement('span');
  probe.hidden = true;
  document.body.appendChild(probe);
  fc = document.createElement('canvas');
  fc.width = 8;
  fc.height = 64;
  {
    const g = fc.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 8, 64);
    g.fillStyle = '#a19a96';
    g.fillRect(0, 0, 8, 4);
  }
  floorTex = new THREE.CanvasTexture(fc);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  sc = document.createElement('canvas');
  sc.width = sc.height = 64;
  {
    const g = sc.getContext('2d');
    g.fillStyle = '#1b1d20';
    g.beginPath();
    g.arc(32, 32, 24, 0, 7);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(32, 32, 16, 0, 7);
    g.stroke();
  }
  stationTex = new THREE.CanvasTexture(sc);
}
