// 3D unit models (assets/models/*.glb): loaded once per file, cloned per unit, with an animation mixer.
// Clip names are shared by every model: Idle, Walk, Run, Attack, Hit, Death (+ Block/Victory on some).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const FILE = { gatotkaca: 'gatotkaca', bima: 'bima', anoman: 'anoman', arjuna: 'arjuna', prajurit: 'prajurit', pemanah: 'pemanah', dukun: 'dukun', resi: 'resi',
  kebo: 'kebo', elang: 'elang', ketapel: 'ketapel', kapal: 'prau', preman: 'prajurit', jagabaya: 'prajurit' };
export const MODEL_H = { hero: 1.8, unit: 1.36, kebo: 1.65, elang: 0.9, ketapel: 1.25, kapal: 1.7, preman: 1.28, jagabaya: 1.4 };
const off = new URLSearchParams(location.search).get('models') === '0';
const loader = new GLTFLoader(), cache = {};
export const hasModel = (type) => !off && !!FILE[type];
export function loadModel(type) {
  const f = FILE[type];
  if (!cache[f]) cache[f] = loader.loadAsync(`assets/models/${f}.json`).then((g) => {
    g.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g.scene, true);
    return { scene: g.scene, clips: g.animations, h: Math.max(0.1, box.max.y - box.min.y), y0: box.min.y };
  });
  return cache[f];
}
export function instance(base, teamHex, height) {
  const obj = skClone(base.scene);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
    const one = (m) => { const c = m.clone(); if (m.name === 'Tim' && teamHex != null) c.color.setHex(teamHex); return c; }; // own materials: death fade must not touch other units
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
  const k = height / base.h; obj.scale.setScalar(k);
  const root = new THREE.Group(); obj.position.y = -base.y0 * k; root.add(obj);
  const mixer = new THREE.AnimationMixer(obj), acts = {};
  for (const c of base.clips) acts[c.name] = mixer.clipAction(c);
  return { root, mixer, acts };
}
