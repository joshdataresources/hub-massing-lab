import THREE from '../three-global.js';
import { app } from '../app.js';
import { $ } from '../util.js';

export let stage;

export const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
});

export const scene = new THREE.Scene();

export const pcam = new THREE.PerspectiveCamera(32, 1, 20, 60000);

export const ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, -60000, 60000);

export const sun = new THREE.DirectionalLight(0xffffff, 0.78);

export function init1() {
  /* ---------- three.js scene ---------- */
  if (!window.THREE || !THREE.OrbitControls) {
    $('load').textContent = 'The 3D library did not load. Check your connection and reload.';
  }
  stage = $('stage');
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);
  $('load').hidden = true;
  app.cam = ocam;
  app.ctl = new THREE.OrbitControls(app.cam, renderer.domElement);
}

export function init2() {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 0.62));
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 1.2;
  scene.add(sun);
  scene.add(sun.target);
  app.world = new THREE.Group();
  app.selG = new THREE.Group();
  scene.add(app.world);
  scene.add(app.selG);
}
