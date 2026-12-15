// Battle VFX built on three.quarks (https://github.com/Alchemist0823/three.quarks).
// One BatchedRenderer draws every effect; each effect is a short one-shot ParticleSystem that removes itself.
import * as THREE from 'three';
import { BatchedRenderer, ParticleSystem, RenderMode } from 'three.quarks';
import {
  ConstantValue, IntervalValue, RandomColor, ColorOverLife, SizeOverLife, ApplyForce, Gradient, PiecewiseBezier, Bezier,
  SphereEmitter, ConeEmitter, CircleEmitter, Vector3 as QV3, Vector4 as QV4, RotationOverLife, SpeedOverLife,
} from 'quarks.core';

function dotTexture(soft) { // round glow sprite (soft = smoke puff)
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (soft) { gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const v4 = (hex, a = 1) => { const c = new THREE.Color(hex); return new QV4(c.r, c.g, c.b, a); };
const v3 = (hex, k = 1) => { const c = new THREE.Color(hex); return new QV3(c.r * k, c.g * k, c.b * k); };

export function createVFX(scene) {
  const batch = new BatchedRenderer(); scene.add(batch);
  const glowTex = dotTexture(false), puffTex = dotTexture(true);
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const puffMat = new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, depthWrite: false, blending: THREE.NormalBlending });
  const fade = (from, to, hot = 1) => new ColorOverLife(new Gradient([[v3(from, hot), 0], [v3(to, hot), 1]], [[1, 0], [1, 0.6], [0, 1]]));
  const shrink = new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 0.85, 0.4, 0), 0]]));
  const grow = new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 0.8, 1, 1.15), 0]]));
  let speedK = 1;

  function emit(pos, o) {
    const sys = new ParticleSystem({
      duration: o.duration ?? 0.2, looping: false, autoDestroy: true, worldSpace: true,
      startLife: new IntervalValue(o.life[0], o.life[1]), startSpeed: new IntervalValue(o.speed[0], o.speed[1]),
      startSize: new IntervalValue(o.size[0], o.size[1]), startRotation: new IntervalValue(0, 6.28),
      startColor: new RandomColor(v4(o.c0), v4(o.c1 ?? o.c0)), startLength: o.len ? new ConstantValue(o.len) : undefined,
      emissionOverTime: new ConstantValue(o.rate ?? 0),
      emissionBursts: o.count ? [{ time: 0, count: new ConstantValue(o.count), cycle: 1, interval: 0.01, probability: 1 }] : [],
      shape: o.shape, material: o.soft ? puffMat : glowMat, renderMode: o.stretch ? RenderMode.StretchedBillBoard : RenderMode.BillBoard,
      rendererEmitterSettings: o.stretch ? { speedFactor: 0.08, lengthFactor: 0 } : undefined,
      speedFactor: speedK,
    });
    for (const b of o.behaviors || []) sys.addBehavior(b);
    sys.emitter.position.copy(pos); if (o.up) sys.emitter.rotation.x = -Math.PI / 2;
    scene.add(sys.emitter); batch.addSystem(sys);
    return sys;
  }

  const api = {
    update(dt) { batch.update(dt); },
    setSpeed(k) { speedK = k; },
    // hit: hot core flash + flying sparks + soft ring of embers
    impact(pos, col = 0xFFE7A0, power = 1) {
      emit(pos, { count: 2, life: [0.12, 0.18], speed: [0, 0], size: [1.6 * power, 2.1 * power], c0: 0xFFFFFF, shape: new SphereEmitter({ radius: 0.05 }), behaviors: [grow, fade(0xFFFFFF, col, 2)] });
      emit(pos, { count: Math.round(26 * power), life: [0.25, 0.5], speed: [6, 13], size: [0.12, 0.22], c0: col, c1: 0xFFFFFF, stretch: true, len: 1, shape: new SphereEmitter({ radius: 0.15 }), behaviors: [fade(0xFFFFFF, col, 2.5), new ApplyForce(new QV3(0, -1, 0), new ConstantValue(14)), shrink] });
    },
    fire(pos) {
      emit(pos, { up: true, count: 46, duration: 0.35, life: [0.4, 0.8], speed: [2, 5], size: [0.5, 1.1], c0: 0xFFD23F, c1: 0xFF7A1A, shape: new ConeEmitter({ radius: 0.5, angle: 0.5 }), behaviors: [fade(0xFFE38A, 0xFF3B1F, 2.2), shrink, new RotationOverLife(new IntervalValue(-2, 2))] });
      emit(pos, { up: true, count: 10, life: [0.8, 1.3], speed: [1, 2.2], size: [0.7, 1.3], c0: 0x4A3A30, soft: true, shape: new ConeEmitter({ radius: 0.6, angle: 0.4 }), behaviors: [fade(0x5A4A40, 0x2A2420), grow] });
    },
    electric(pos) {
      emit(pos, { count: 40, life: [0.15, 0.35], speed: [8, 18], size: [0.08, 0.16], c0: 0xBFE6FF, c1: 0xFFFFFF, stretch: true, len: 1, shape: new SphereEmitter({ radius: 0.3 }), behaviors: [fade(0xFFFFFF, 0x7FB8FF, 3), shrink] });
      emit(pos, { count: 3, life: [0.1, 0.15], speed: [0, 0], size: [2.5, 3.2], c0: 0xBFE6FF, shape: new SphereEmitter({ radius: 0.05 }), behaviors: [fade(0xFFFFFF, 0x7FB8FF, 2), grow] });
    },
    wind(pos) {
      emit(pos, { count: 36, life: [0.4, 0.7], speed: [4, 8], size: [0.25, 0.5], c0: 0xE8FFF4, c1: 0xB9F2D0, shape: new CircleEmitter({ radius: 1.2 }), up: true, behaviors: [fade(0xFFFFFF, 0xB9F2D0, 1.4), shrink, new SpeedOverLife(new PiecewiseBezier([[new Bezier(1, 0.6, 0.3, 0.1), 0]]))] });
    },
    water(pos) {
      emit(pos, { up: true, count: 44, life: [0.4, 0.8], speed: [4, 9], size: [0.2, 0.45], c0: 0x6FD3FF, c1: 0xE8F6FF, shape: new ConeEmitter({ radius: 0.4, angle: 0.6 }), behaviors: [fade(0xE8F6FF, 0x2F9BE0, 1.5), new ApplyForce(new QV3(0, -1, 0), new ConstantValue(16)), shrink] });
    },
    // dust kicked up from the ground (colour of the tile)
    dust(pos, col = 0xD9B36C, n = 14) {
      emit(pos, { up: true, count: n, life: [0.5, 0.9], speed: [1.2, 3], size: [0.5, 0.9], c0: col, soft: true, shape: new ConeEmitter({ radius: 0.5, angle: 1.2 }), behaviors: [fade(col, col), grow, new ApplyForce(new QV3(0, -1, 0), new ConstantValue(2))] });
    },
    smoke(pos) {
      emit(pos, { up: true, count: 18, duration: 0.4, life: [0.9, 1.6], speed: [0.8, 2], size: [0.8, 1.5], c0: 0x9A9A9A, c1: 0x6E6E6E, soft: true, shape: new ConeEmitter({ radius: 0.6, angle: 0.5 }), behaviors: [fade(0xB0B0B0, 0x5A5A5A), grow] });
    },
    // golden rise: level up, upgrade, item bought, village captured
    glory(pos, col = 0xFFD86B) {
      emit(pos, { up: true, count: 34, duration: 0.5, life: [0.7, 1.2], speed: [2, 5], size: [0.12, 0.26], c0: col, c1: 0xFFFFFF, shape: new CircleEmitter({ radius: 0.9 }), behaviors: [fade(0xFFFFFF, col, 2.2), shrink] });
    },
  };
  return api;
}
