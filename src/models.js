// 3D unit models (assets/models/*.glb): loaded once per file, cloned per unit, with an animation mixer.
// Clip names are shared by every model: Idle, Walk, Run, Attack, Hit, Death (+ Block/Victory on some).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const FILE = { gatotkaca: 'gatotkaca', bima: 'bima', anoman: 'anoman', arjuna: 'arjuna', prajurit: 'prajurit', pemanah: 'pemanah', dukun: 'dukun', resi: 'resi',
  kebo: 'kebo', elang: 'elang', ketapel: 'ketapel', kapal: 'prau', preman: 'prajurit', jagabaya: 'prajurit' };
const STY = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('style') || 'rimba') : '';
const TONE_PADANG = STY === 'padang' || STY === 'rimba', TONE_K = STY === 'rimba' ? [0.15, 0.08, 0.93] : [0.3, 0.15, 0.84];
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
        const l = c.color.r * 0.3 + c.color.g * 0.59 + c.color.b * 0.11; c.color.lerp(new THREE.Color(l, l, l), m.name === 'Tim' ? TONE_K[1] : TONE_K[0]).multiplyScalar(TONE_K[2]);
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

// A squad: several small copies of one model on a tile (infantry shows 3-5 soldiers, like a troop).
// Returns the same shape as instance(): a composite mixer and action proxies, so game code is unchanged.
const FORM = {
  1: [[0, 0]],
  2: [[-0.42, 0.1], [0.42, -0.1]],
  3: [[0, 0.5], [-0.55, -0.35], [0.55, -0.35]],
  4: [[-0.48, 0.45], [0.48, 0.45], [-0.48, -0.45], [0.48, -0.45]],
  5: [[0, 0.62], [-0.62, 0.15], [0.62, 0.15], [-0.36, -0.55], [0.36, -0.55]],
};
class SquadAction {
  constructor(list) { this.list = list; }
  reset() { for (const a of this.list) a.reset(); return this; }
  setLoop(m, r) { for (const a of this.list) a.setLoop(m, r); return this; }
  play() { this.list.forEach((a, i) => { a.play(); if (i) a.time = Math.random() * 0.25; }); return this; }
  stop() { for (const a of this.list) a.stop(); return this; }
  crossFadeFrom(o, d, w) { this.list.forEach((a, i) => o.list[i] && a.crossFadeFrom(o.list[i], d, w)); return this; }
  getClip() { return this.list[0].getClip(); }
  set timeScale(v) { for (const a of this.list) a.timeScale = v * (0.94 + Math.random() * 0.12); }
  get timeScale() { return this.list[0].timeScale; }
  set clampWhenFinished(v) { for (const a of this.list) a.clampWhenFinished = v; }
  get clampWhenFinished() { return this.list[0].clampWhenFinished; }
}
export function squad(base, teamHex, height, n) {
  if (n <= 1) return instance(base, teamHex, height);
  const root = new THREE.Group(), members = [], mixers = [];
  for (const [x, z] of FORM[Math.min(5, n)]) {
    const m = instance(base, teamHex, height * (0.95 + Math.random() * 0.08));
    m.root.position.set(x, 0, z); m.root.rotation.y = (Math.random() - 0.5) * 0.25;
    root.add(m.root); members.push(m); mixers.push(m.mixer);
  }
  const acts = {}, back = new Map();
  for (const name of Object.keys(members[0].acts)) {
    const p = new SquadAction(members.map((m) => m.acts[name]).filter(Boolean));
    acts[name] = p; back.set(members[0].acts[name], p);
  }
  const mixer = {
    update(dt) { for (const m of mixers) m.update(dt); },
    addEventListener(type, fn) { mixers[0].addEventListener(type, (e) => fn({ ...e, action: back.get(e.action) || e.action })); },
  };
  return { root, mixer, acts, members: members.map((m) => m.root) };
}
