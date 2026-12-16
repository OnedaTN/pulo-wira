// 3D unit models (assets/models/*.glb): loaded once per file, cloned per unit, with an animation mixer.
// Clip names are shared by every model: Idle, Walk, Run, Attack, Hit, Death (+ Block/Victory on some).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const FILE = { gatotkaca: 'gatotkaca', bima: 'bima', anoman: 'anoman', arjuna: 'arjuna', prajurit: 'prajurit', pemanah: 'pemanah', dukun: 'dukun', resi: 'resi',
  kebo: 'kebo', elang: 'elang', ketapel: 'ketapel', kapal: 'prau', preman: 'prajurit', jagabaya: 'prajurit' };
const TONE_PADANG = typeof location !== 'undefined' && new URLSearchParams(location.search).get('style') === 'padang';
export const MODEL_H = { hero: 2.4, unit: 1.85, kebo: 2.2, elang: 1.2, ketapel: 1.7, kapal: 2.2, preman: 1.75, jagabaya: 1.9 };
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
    const one = (m) => { const c = m.clone(); if (m.name === 'Tim' && teamHex != null) c.color.setHex(teamHex);
      if (TONE_PADANG && c.color) { // same muted, natural tone as the meadow: less saturation, a touch darker, matte
        const l = c.color.r * 0.3 + c.color.g * 0.59 + c.color.b * 0.11; c.color.lerp(new THREE.Color(l, l, l), m.name === 'Tim' ? 0.15 : 0.3).multiplyScalar(0.84);
        if ('roughness' in c) { c.roughness = Math.max(c.roughness, 0.85); c.metalness = Math.min(c.metalness || 0, 0.1); } }
      return c; };
    o.receiveShadow = TONE_PADANG; // own materials: death fade must not touch other units
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
  const k = height / base.h; obj.scale.setScalar(k);
  const root = new THREE.Group(); obj.position.y = -base.y0 * k; root.add(obj);
  const mixer = new THREE.AnimationMixer(obj), acts = {};
  for (const c of base.clips) acts[c.name] = mixer.clipAction(c);
  return { root, mixer, acts };
}
