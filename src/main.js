import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as PP from 'postprocessing';
import { ic } from './icons.js';
import { rng } from './noise.js';
import * as W from './world.js';
import { getTheme } from './themes.js';
import * as P from './props.js';
import { ATLAS } from './atlas.js';
import { initGame } from './game.js';
import { N8AOPostPass } from 'n8ao'; // ambient occlusion: soft contact shading under houses, trees and in the grass

const PW = (window.PW = {});
const R = rng(20261215);
const params = new URLSearchParams(location.search);
// map art styles the player can pick: lowpoly (default), kartun, halus, miniatur
const STYLES = ['matte', 'lowpoly', 'kartun', 'halus', 'miniatur', 'blok', 'ceria', 'voxel', 'mungil', 'padang', 'rimba'];
let STYLE = params.get('style') || 'rimba'; // default Matte; ?style= previews other looks
if (!STYLES.includes(STYLE)) STYLE = 'rimba';
const MUNGIL = STYLE === 'mungil', RIMBA = STYLE === 'rimba', PADANG = STYLE === 'padang' || RIMBA; // rimba: lush tropical jungle (default)
 // padang: semi-realistic meadow diorama // tiny-planet preview: curved world, soft toon light, rounded props
const MATTE = STYLE === 'matte' || STYLE === 'kartun' || STYLE === 'miniatur' || MUNGIL || PADANG; // all previews share the matte ground and palette
const TOON_GLSL = (STYLE === 'kartun' || MUNGIL) ? `
  { float dl = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
    float al = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 1e-3);
    float sh = dl / al;
    if (sh > 0.04) { float q = sh < 0.7 ? 0.45 : sh < 2.0 ? 1.45 : 2.6; reflectedLight.directDiffuse *= q / sh; } }` : '';
const COZY = params.get('style') === 'cozy' || MUNGIL;
// curved world: everything drops away from the view centre so the island reads as a little planet
const BEND_GLSL = MUNGIL ? `\n{ float bz = -mvPosition.z - 40.0; mvPosition.y -= (bz * bz * 0.0011 + mvPosition.x * mvPosition.x * 0.0009); }\n` : '';
if (MUNGIL) THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;', '#ifndef DEPTH_PACKING' + BEND_GLSL + '#endif\ngl_Position = projectionMatrix * mvPosition;'); // trial: soft cozy look on top of the matte palette
const SMOOTH = STYLE === 'halus' || STYLE === 'ceria' || COZY, GLOSSY = STYLE === 'ceria', VOXEL = STYLE === 'voxel', BLOCKY = STYLE === 'blok' || VOXEL;
const PIX = (v) => VOXEL ? `\n{ vec3 pq = floor(${v} * 6.0 + 0.001); float pn = fract(sin(dot(pq, vec3(12.9898, 78.233, 37.719))) * 43758.5453); diffuseColor.rgb *= 0.84 + 0.3 * pn; }` : '';
const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
let quality = isMobile ? 1 : 2;

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 1, 3000);
const controls = new OrbitControls(camera, renderer.domElement);
const FREE_CAM = new URLSearchParams(location.search).has('freecam');
const CAM_ZOOM = { jauh: 30, dekat: 22 }; let camZoom = 'jauh';
window.PW_camDist = () => CAM_ZOOM[camZoom];
// strategy-game controls: one finger / left mouse drags the map, two fingers pinch-zoom + twist, right mouse rotates
controls.enableDamping = true; controls.dampingFactor = 0.14;
controls.rotateSpeed = 0.35; controls.zoomSpeed = 0.7; controls.panSpeed = 1.0;
controls.minDistance = 7; controls.maxDistance = 380;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.1;
controls.screenSpacePanning = false; controls.zoomToCursor = true;
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: null, RIGHT: null };
controls.enableRotate = false; // fixed angle: drag to pan, pinch / wheel to zoom, never rotate or tilt
const ZMIN = 22, ZMAX = 64;
if (!FREE_CAM) {
  controls.enableZoom = false; // own wheel + pinch zoom with player limits; scripted battle close-ups may still go nearer
  renderer.domElement.addEventListener('wheel', (e) => { e.preventDefault(); const off = new THREE.Vector3().subVectors(camera.position, controls.target); off.setLength(THREE.MathUtils.clamp(off.length() * (e.deltaY > 0 ? 1.1 : 0.91), ZMIN, ZMAX)); camera.position.copy(controls.target).add(off); }, { passive: false });
}
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: -1 }; // two fingers handled below
// two-finger gesture: twist = rotate map, pinch = zoom, both fingers up/down = tilt
{
  const pts = new Map(); let prev = null;
  const el = renderer.domElement;
  const read = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2 }; };
  el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); prev = pts.size === 2 ? read() : null; });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size !== 2 || !prev || !controls.enabled) return;
    const cur = read(); let da = cur.ang - prev.ang; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    const off = new THREE.Vector3().subVectors(camera.position, controls.target); const sp = new THREE.Spherical().setFromVector3(off);
    if (FREE_CAM) sp.theta += da;
    sp.radius = THREE.MathUtils.clamp(sp.radius * (prev.d / Math.max(cur.d, 1)), FREE_CAM ? controls.minDistance : ZMIN, FREE_CAM ? controls.maxDistance : ZMAX);
    if (FREE_CAM) sp.phi = THREE.MathUtils.clamp(sp.phi + (cur.my - prev.my) * 0.004, controls.minPolarAngle, controls.maxPolarAngle);
    camera.position.copy(controls.target).add(off.setFromSpherical(sp)); camera.lookAt(controls.target);
    prev = cur;
  });
  const up = (e) => { if (!pts.delete(e.pointerId)) return; prev = pts.size === 2 ? read() : null; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
// keep the view over the board
controls.addEventListener('change', () => {
  const t = controls.target, lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const nx = lim(t.x, W.X0, W.X0 + W.COLS * W.TILE), nz = lim(t.z, W.Z0, W.Z0 + W.ROWS * W.TILE);
  const ny = lim(t.y, 0, 9); // target may rise to unit height (close-up battles), never below the sea
  if (nx !== t.x || nz !== t.z || ny !== t.y) { const d = new THREE.Vector3(nx - t.x, ny - t.y, nz - t.z); t.add(d); camera.position.add(d); }
});
const HOME = (() => { const [c, r] = W.FORTS.blue; const [x, z] = W.tileCenter(c + 1, r - 1); return new THREE.Vector3(x, 0, z); })(); // start framed on the player's keraton
function homeView() {
  const portrait = innerHeight > innerWidth;
  const dist = (portrait ? 1.5 : 1) * CAM_ZOOM[camZoom], pol = THREE.MathUtils.degToRad(35), az = 0; // steep 3/4 top-down view, roads read straight up the screen
  const pos = new THREE.Vector3(Math.sin(az) * Math.sin(pol) * dist, Math.cos(pol) * dist, Math.cos(az) * Math.sin(pol) * dist).add(HOME);
  return { pos, target: HOME.clone() };
}
function frameDefault() { const v = homeView(); controls.target.copy(v.target); camera.position.copy(v.pos); controls.update(); }

// ---------------------------------------------------------------- sky + light
const sky = new Sky(); sky.scale.setScalar(2800);
const su = sky.material.uniforms;
su.rayleigh.value = 1.1; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.8;
scene.add(sky);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.5);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 80, bottom: -80, near: 10, far: 760 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x7a8f52, 0.55); scene.add(hemi);
scene.fog = new THREE.Fog(0xbfe3f2, 480, 1500);
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
const sunDir = new THREE.Vector3();
const TIMES = {
  siang: { elev: 50, az: -38, sunCol: 0xfff3dd, sunI: 2.5, hemiI: 0.55, fog: 0xbfe3f2, exp: 0.88, envI: 0.45, turb: 2.2 },
  sore: { elev: 14, az: -62, sunCol: 0xffb86b, sunI: 3.4, hemiI: 0.35, fog: 0xf0c49a, exp: 0.95, envI: 0.45, turb: 5.5 },
};
let timeKey = 'sore', water = null, torches = [];
function setTime(key) {
  timeKey = key; const t = TIMES[key];
  sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - t.elev), THREE.MathUtils.degToRad(t.az));
  su.sunPosition.value.copy(sunDir); su.turbidity.value = t.turb;
  sun.position.copy(sunDir).multiplyScalar(360).add(HOME); sun.target.position.copy(HOME);
  sun.color.setHex(t.sunCol); sun.intensity = t.sunI; hemi.intensity = t.hemiI;
  scene.fog.color.setHex(t.fog); renderer.toneMappingExposure = t.exp;
  const envScene = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(1000);
  s2.material.uniforms.sunPosition.value.copy(sunDir);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) s2.material.uniforms[k].value = su[k].value;
  envScene.add(s2); if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0, 1, 3000);
  scene.environment = envRT.texture; scene.environmentIntensity = t.envI;
  if (water) { const u = water.material.uniforms; u.uSunDir.value.copy(sunDir); u.uSunCol.value.setHex(t.sunCol); u.uSky.value.setHex(key === 'sore' ? 0xf3c9a0 : 0xbfe6f5); }
  torches.forEach((m) => (m.material.emissiveIntensity = key === 'sore' ? 12 : 6));
}

// ---------------------------------------------------------------- terrain
W.setMatte(MATTE);
W.buildHeightGrid();
W.classify();
const HG = W.heightGrid();
const { x0: GX0, z0: GZ0, cell: GC, nx: GNX, nz: GNZ } = W.GRID;
// ---- block tiles: every land tile is its own matte block with a rounded top
const BLOCKS = false; // block tiles tried and rejected: back to the smooth matte ground
const TOPS = new Array(W.COLS * W.ROWS).fill(null), RAWH = new Float32Array(W.COLS * W.ROWS);
if (BLOCKS) {
  const raw = [];
  for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) {
    const t = W.tileAt(c, r); if (t === 'W' || t === 'B') continue;
    const [cx, cz] = W.tileCenter(c, r); let m = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) m += W.heightAt(cx + i * 0.9, cz + j * 0.9);
    m /= 9; raw.push([c, r, m]); RAWH[r * W.COLS + c] = m;
  }
  for (const [c, r, m] of raw) { const t = W.tileAt(c, r); const f = t === 'G' || t === 'H' ? 0.32 : 0.2; TOPS[r * W.COLS + c] = 0.7 + Math.round(Math.max(0, m - 0.4) * f / 0.45) * 0.45; }
  // flatten the smooth ground under the blocks (gaps read dark, shore stays)
  const w = GNX + 1;
  for (let j = 0; j <= GNZ; j++) for (let i = 0; i <= GNX; i++) {
    const t = W.worldToTile(GX0 + i * GC, GZ0 + j * GC); if (!t) continue;
    if (W.tileAt(t[0], t[1]) === 'W') { HG[j * w + i] = Math.min(HG[j * w + i], -0.9); continue; }
    if (TOPS[t[1] * W.COLS + t[0]] != null) HG[j * w + i] = Math.min(HG[j * w + i], 0.2) > 0 ? 0.2 : Math.max(HG[j * w + i], 0.2);
  }
  W.setTops(TOPS);
}
function buildTerrainBlocks() { // toy-brick look: terraced square columns with plastic sides
  const B = 2, Q = VOXEL ? 2 * GC : 0.5, w = GNX + 1, nbx = Math.floor(GNX / B), nbz = Math.floor(GNZ / B);
  const pos = [], col = [], glow = [], tmp = [0, 0, 0], cc = new THREE.Color();
  const hexToLin = (hex, out) => { cc.setHex(hex); out[0] = cc.r; out[1] = cc.g; out[2] = cc.b; };
  const H = new Float32Array(nbx * nbz), C = new Float32Array(nbx * nbz * 3), G = new Float32Array(nbx * nbz);
  const hAt = (i, j) => HG[Math.min(GNZ, j) * w + Math.min(GNX, i)];
  for (let bj = 0; bj < nbz; bj++) for (let bi = 0; bi < nbx; bi++) {
    const i = bi * B + 1, j = bj * B + 1, h = hAt(i, j);
    const sl = Math.hypot(hAt(i + 1, j) - hAt(i - 1, j), hAt(i, j + 1) - hAt(i, j - 1)) / (2 * GC);
    const k = bj * nbx + bi; H[k] = Math.round(h / Q) * Q;
    G[k] = W.terrainColor(GX0 + i * GC, GZ0 + j * GC, h, 1 / Math.sqrt(1 + sl * sl), tmp, hexToLin);
    C[k * 3] = tmp[0]; C[k * 3 + 1] = tmp[1]; C[k * 3 + 2] = tmp[2];
  }
  const quad = (a, b, c, d, r, g, bl, gl) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let n = 0; n < 6; n++) { col.push(r, g, bl); glow.push(gl); } };
  const S = B * GC;
  for (let bj = 0; bj < nbz; bj++) for (let bi = 0; bi < nbx; bi++) {
    const k = bj * nbx + bi, x = GX0 + bi * S, z = GZ0 + bj * S, h = H[k], r = C[k * 3], g = C[k * 3 + 1], b = C[k * 3 + 2];
    // top, with a light checker so the bricks read
    const ck = VOXEL ? 1.0 : (bi + bj) & 1 ? 1.0 : 0.94;
    quad([x, h, z], [x, h, z + S], [x + S, h, z + S], [x + S, h, z], r * ck, g * ck, b * ck, G[k]);
    // walls toward +x and +z neighbours (and their mirror when the neighbour is higher)
    for (const [di, dj] of [[1, 0], [0, 1]]) {
      const ni = bi + di, nj = bj + dj; if (ni >= nbx || nj >= nbz) continue;
      const nk = nj * nbx + ni, nh = H[nk]; if (nh === h) continue;
      const hi = Math.max(h, nh), lo = Math.min(h, nh), src = h > nh ? k : nk, f = 0.72;
      const sr = C[src * 3] * f, sg = C[src * 3 + 1] * f, sb = C[src * 3 + 2] * f;
      if (di) { const X = x + S; if (h > nh) quad([X, hi, z], [X, hi, z + S], [X, lo, z + S], [X, lo, z], sr, sg, sb, 0); else quad([X, hi, z + S], [X, hi, z], [X, lo, z], [X, lo, z + S], sr, sg, sb, 0); }
      else { const Z = z + S; if (h > nh) quad([x + S, hi, Z], [x, hi, Z], [x, lo, Z], [x + S, lo, Z], sr, sg, sb, 0); else quad([x, hi, Z], [x + S, hi, Z], [x + S, lo, Z], [x, lo, Z], sr, sg, sb, 0); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  geo.computeVertexNormals(); return geo;
}
function buildTerrain() {
  if (BLOCKY) return buildTerrainBlocks();
  const cells = GNX * GNZ;
  const pos = new Float32Array(cells * 18), col = new Float32Array(cells * 18), glow = new Float32Array(cells * 6);
  const w = GNX + 1, tmp = [0, 0, 0], cc = new THREE.Color();
  const hexToLin = (hex, out) => { cc.setHex(hex); out[0] = cc.r; out[1] = cc.g; out[2] = cc.b; };
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  let p = 0, g = 0;
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    va.set(ax, ay, az); vb.set(bx, by, bz); vc.set(cx, cy, cz);
    e1.subVectors(vb, va); e2.subVectors(vc, va); e1.cross(e2).normalize();
    const gl = W.terrainColor((ax + bx + cx) / 3, (az + bz + cz) / 3, (ay + by + cy) / 3, Math.abs(e1.y), tmp, hexToLin);
    for (let k = 0; k < 3; k++) { col[p + k * 3] = tmp[0]; col[p + k * 3 + 1] = tmp[1]; col[p + k * 3 + 2] = tmp[2]; glow[g + k] = gl; }
    pos.set([ax, ay, az, bx, by, bz, cx, cy, cz], p); p += 9; g += 3;
  };
  for (let j = 0; j < GNZ; j++) for (let i = 0; i < GNX; i++) {
    const x = GX0 + i * GC, z = GZ0 + j * GC;
    const a = HG[j * w + i], b = HG[j * w + i + 1], c = HG[(j + 1) * w + i], d = HG[(j + 1) * w + i + 1];
    tri(x, a, z, x, c, z + GC, x + GC, b, z);
    tri(x + GC, b, z, x, c, z + GC, x + GC, d, z + GC);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  geo.computeVertexNormals();
  if (MATTE) { // soften gentle ground only; cliffs keep their crisp facets
    const nrm = geo.attributes.normal.array, acc = new Map(), key = (i) => Math.round(pos[i] * 50) + ',' + Math.round(pos[i + 2] * 50);
    for (let i = 0; i < pos.length; i += 3) { if (nrm[i + 1] < 0.8) continue; const k = key(i); let v = acc.get(k); if (!v) acc.set(k, (v = [0, 0, 0])); v[0] += nrm[i]; v[1] += nrm[i + 1]; v[2] += nrm[i + 2]; }
    for (let i = 0; i < pos.length; i += 3) { if (nrm[i + 1] < 0.8) continue; const v = acc.get(key(i)); const l = Math.hypot(v[0], v[1], v[2]) || 1; nrm[i] = v[0] / l; nrm[i + 1] = v[1] / l; nrm[i + 2] = v[2] / l; }
  }
  if (SMOOTH) { // average face normals of shared corners -> soft rolling hills
    const nrm = geo.attributes.normal.array, acc = new Map(), key = (i) => Math.round(pos[i] * 50) + ',' + Math.round(pos[i + 2] * 50);
    for (let i = 0; i < pos.length; i += 3) { const k = key(i); let v = acc.get(k); if (!v) acc.set(k, (v = [0, 0, 0])); v[0] += nrm[i]; v[1] += nrm[i + 1]; v[2] += nrm[i + 2]; }
    for (let i = 0; i < pos.length; i += 3) { const v = acc.get(key(i)); const l = Math.hypot(v[0], v[1], v[2]) || 1; nrm[i] = v[0] / l; nrm[i + 1] = v[1] / l; nrm[i + 2] = v[2] / l; }
  }
  return geo;
}
// road / plaza map for the shader: r = road links (W1 E2 N4 S8)/15, g = 1 village, 0.5 fort
const roadTex = (() => {
  const d = new Uint8Array(W.COLS * W.ROWS * 4); const rd = (q) => q === 'R' || q === 'B' || q === 'F' || q === 'D';
  for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) {
    const t = W.tileAt(c, r), k = (r * W.COLS + c) * 4; if (!rd(t)) continue;
    const m = (rd(W.tileAt(c - 1, r)) ? 1 : 0) | (rd(W.tileAt(c + 1, r)) ? 2 : 0) | (rd(W.tileAt(c, r - 1)) ? 4 : 0) | (rd(W.tileAt(c, r + 1)) ? 8 : 0);
    d[k] = m * 17; d[k + 1] = t === 'D' ? 255 : t === 'F' ? 128 : 0; d[k + 3] = 255;
  }
  const tx = new THREE.DataTexture(d, W.COLS, W.ROWS, THREE.RGBAFormat); tx.needsUpdate = true; return tx;
})();
const yardTex = (() => { // padang: packed-earth yards between the houses of villages and keraton
  const d = new Uint8Array(W.COLS * W.ROWS * 4);
  const mark = (c, r, v) => { if (!W.inGrid(c, r) || !'SAKHRDF'.includes(W.tileAt(c, r))) return; const k = (r * W.COLS + c) * 4; d[k] = Math.max(d[k], v); };
  for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) { const t = W.tileAt(c, r);
    if (t === 'D') for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) mark(c + dc, r + dr, dc || dr ? 120 : 255);
    if (t === 'F') for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) mark(c + dc, r + dr, Math.max(Math.abs(dc), Math.abs(dr)) === 2 ? 0 : Math.abs(dc) + Math.abs(dr) === 2 ? 140 : 235); }
  const tx = new THREE.DataTexture(d, W.COLS, W.ROWS, THREE.RGBAFormat); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true; return tx;
})();
const tileTex = new THREE.DataTexture(new Uint8Array(W.COLS * W.ROWS * 4), W.COLS, W.ROWS, THREE.RGBAFormat);
tileTex.needsUpdate = true;
const teamTex = new THREE.DataTexture(new Uint8Array(W.COLS * W.ROWS * 4), W.COLS, W.ROWS, THREE.RGBAFormat);
teamTex.needsUpdate = true;
const fogTex = new THREE.DataTexture(new Uint8Array(W.COLS * W.ROWS * 4).fill(255), W.COLS, W.ROWS, THREE.RGBAFormat);
fogTex.magFilter = fogTex.minFilter = THREE.LinearFilter; fogTex.needsUpdate = true;
const gridU = {
  uFogTex: { value: fogTex },
  uTeamTex: { value: teamTex }, uRoadTex: { value: roadTex }, uRoadOn: { value: MATTE ? 1 : 0 },
  uGridOrigin: { value: new THREE.Vector2(W.X0, W.Z0) }, uTile: { value: W.TILE }, uYardTex: { value: yardTex }, uDims: { value: new THREE.Vector2(W.COLS, W.ROWS) },
  uGridOn: { value: 1 }, uHover: { value: new THREE.Vector2(-9, -9) }, uTileTex: { value: tileTex }, uTime: { value: 0 },
};
const GRID_GLSL = `
  uniform vec2 uGridOrigin; uniform float uTile; uniform vec2 uDims; uniform float uGridOn; uniform vec2 uHover; uniform sampler2D uTileTex; uniform sampler2D uTeamTex; uniform sampler2D uRoadTex; uniform float uRoadOn; uniform sampler2D uFogTex; uniform sampler2D uYardTex; uniform float uTime;
  float fhash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
  // kabut perang: unexplored = drifting dark cloud, explored = dimmed and desaturated
  vec3 fogShade(vec3 col, vec3 wp) {
    vec2 g = (wp.xz - uGridOrigin) / uTile;
    vec2 uv = clamp(g / uDims, vec2(0.5) / uDims, vec2(1.0) - vec2(0.5) / uDims);
    float v = texture2D(uFogTex, uv).r;
    // beyond the board the fog continues over the open sea (fades out what is explored at the edge)
    vec2 o = max(max(-g, g - uDims), vec2(0.0)); v *= 1.0 - smoothstep(0.0, 4.0, length(o));
    float n = fnoise(wp.xz * 0.06 + vec2(uTime * 0.03, uTime * 0.02)) * 0.65 + fnoise(wp.xz * 0.17 - uTime * 0.025) * 0.35;
    float unexp = 1.0 - smoothstep(0.18 + n * 0.12, 0.42 + n * 0.12, v);
    float dim = 1.0 - smoothstep(0.62, 0.92, v);
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(col, mix(col, vec3(lum), 0.45) * 0.72, dim);
    ${RIMBA ? `float n2 = fnoise(wp.xz * 0.11 + vec2(-uTime * 0.04, uTime * 0.015)); // rolling white cloud banks, shaded in their folds
    vec3 cloud = mix(vec3(0.74, 0.77, 0.78), vec3(0.93, 0.94, 0.94), smoothstep(0.2, 0.85, n * 0.6 + n2 * 0.5));
    float thick = smoothstep(0.0, 0.8, unexp) * (0.38 + 0.44 * n2);
    return mix(col, cloud, thick);` : `vec3 cloud = mix(vec3(0.50, 0.54, 0.60), vec3(0.68, 0.70, 0.75), n); // light morning mist, the land faintly shows through
    return mix(col, cloud * 0.8 + col * 0.22, unexp * 0.9);`}
  }
  vec3 gridShade(vec3 base, vec3 wp, float onWater) {
    vec2 g = (wp.xz - uGridOrigin) / uTile;
    if (g.x <= 0.0 || g.y <= 0.0 || g.x >= uDims.x || g.y >= uDims.y) return base;
    vec2 fw = max(fwidth(g), vec2(1e-4));
    vec2 f = abs(fract(g) - 0.5);
    vec2 e = (0.5 - f) / fw;
    float line = 1.0 - smoothstep(0.0, 1.0, min(e.x, e.y));
    line *= 1.0 - smoothstep(90.0, 320.0, length(wp - cameraPosition)) * 0.6;
    vec4 st = texture2D(uTileTex, (floor(g) + 0.5) / uDims);
    float m = max(f.x, f.y);
    float rim = smoothstep(0.30, 0.46, m);
    float pulse = 0.85 + 0.15 * sin(uTime * 3.0);
    // roads and plazas drawn per pixel: crisp and smooth at any zoom
    vec4 rt = texture2D(uRoadTex, (floor(g) + 0.5) / uDims);
    if (uRoadOn > 0.5 && rt.a > 0.5 && onWater < 0.5) {
      vec2 l = fract(g) - 0.5; float mk = floor(rt.r * 15.0 + 0.5);
      float wR = 0.23 + 0.035 * sin(g.x * 2.3 + g.y * 1.7) + 0.02 * sin(g.x * 5.9 - g.y * 4.3), aa = fw.x * 1.2 + 0.03;
      float dW = mod(mk, 2.0), dE = mod(floor(mk / 2.0), 2.0), dN = mod(floor(mk / 4.0), 2.0), dS = mod(floor(mk / 8.0), 2.0);
      float sdf = length(l) - wR;
      if (dW > 0.5) sdf = min(sdf, max(abs(l.y) - wR, l.x));
      if (dE > 0.5) sdf = min(sdf, max(abs(l.y) - wR, -l.x));
      if (dN > 0.5) sdf = min(sdf, max(abs(l.x) - wR, l.y));
      if (dS > 0.5) sdf = min(sdf, max(abs(l.x) - wR, -l.y));
      vec2 q = abs(l) - 0.3; float plaza = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
      if (rt.g > 0.1) sdf = min(sdf, plaza);
      vec3 roadC = ${RIMBA ? 'vec3(0.37, 0.255, 0.15) * (0.85 + 0.3 * fnoise(g * 6.0))' : PADANG ? 'vec3(0.46, 0.26, 0.1) * (0.85 + 0.3 * fnoise(g * 6.0))' : 'rt.g > 0.7 ? vec3(0.80, 0.68, 0.45) : rt.g > 0.3 ? vec3(0.62, 0.60, 0.56) : vec3(0.78, 0.60, 0.36)'};
      float edge = 1.0 - smoothstep(-aa, aa, sdf);${PADANG ? `\n      edge = 1.0 - smoothstep(-0.07, 0.05, sdf + (fnoise(g * 7.0) - 0.5) * 0.09);` : ''}
      float border = (1.0 - smoothstep(-aa, aa, sdf - 0.035)) - edge;
      base = mix(base, base * 0.82, border * ${PADANG ? '0.0' : '0.6'});
      base = mix(base, roadC * (0.97 + 0.03 * sin(g.x * 9.0) * sin(g.y * 7.0)), edge);
    }
    if (onWater < 0.5) {
      float fleck = fract(52.982 * fract(dot(floor(wp.xz * 23.0),vec2(0.06711,0.00584))));
      base *= 0.85 + 0.2 * fleck + 0.12 * fnoise(wp.xz * 5.3);
    }
    float chk = mod(floor(g.x) + floor(g.y), 2.0);
    base *= mix(1.0, 0.975, chk * (1.0 - onWater));
    vec4 tm = texture2D(uTeamTex, (floor(g) + 0.5) / uDims);
    float tid = floor(tm.r * 255.0 / 40.0 + 0.5); // 1 blue, 2 red, 3 green, 4 purple, 5 neutral
    vec3 tcol = tid < 1.5 ? vec3(0.18, 0.49, 0.94) : tid < 2.5 ? vec3(0.88, 0.29, 0.25) : tid < 3.5 ? vec3(0.20, 0.70, 0.32) : tid < 4.5 ? vec3(0.58, 0.33, 0.86) : vec3(0.96, 0.72, 0.24);
    float tA = tid > 0.5 ? tm.a : 0.0;
    base = mix(base, tcol, tA * (0.075 + rim * 0.24));
    base = mix(base, vec3(0.09, 0.8, 1.0), st.r * (0.08 + rim * 0.2 + 0.69 * smoothstep(0.447,0.49,m)) * pulse);
    base = mix(base, vec3(1.0, 0.36, 0.28), st.g * (0.34 + rim * 0.45) * pulse);
    base = mix(base, vec3(1.0, 0.82, 0.3), st.b * rim);
    base = mix(base, vec3(1.0, 0.9, 0.5), st.a * (0.18 + rim * 0.5));
    float hov = step(abs(floor(g.x) - uHover.x), 0.1) * step(abs(floor(g.y) - uHover.y), 0.1);
    base = mix(base, vec3(1.0, 0.95, 0.75), hov * (0.18 + rim * 0.6));
    base = mix(base, vec3(1.0, 0.97, 0.86), line * mix(0.062, 0.0, onWater) * uGridOn);
    return base;
  }`;
const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !SMOOTH && !MATTE, roughness: 0.92, metalness: 0 });
terrainMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, gridU);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying vec3 vWP;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz; vGlow = glow;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vWP;\n' + GRID_GLSL)
    .replace('#include <color_fragment>', '#include <color_fragment>' + PIX('vWP') + (PADANG ? '\nif (diffuseColor.g > diffuseColor.r * 1.05 && diffuseColor.g > diffuseColor.b) diffuseColor.rgb = ' + (RIMBA ? 'mix(vec3(0.073,0.114,0.035),vec3(0.235,0.255,0.082),fnoise(vWP.xz*0.38))' : 'vec3(0.13, 0.15, 0.06)') + ' * (0.8 + 0.4 * fnoise(vWP.xz * 1.7));\nelse if (vWP.y > 0.35 && diffuseColor.r > diffuseColor.g && diffuseColor.g > diffuseColor.b * 1.1) diffuseColor.rgb *= vec3(0.6, 0.47, 0.38);\n{ vec2 yg = (vWP.xz - uGridOrigin) / uTile; float yv = texture2D(uYardTex, yg / uDims).r + (fnoise(yg * 3.0) - 0.5) * 0.35; if (vWP.y > 0.2) diffuseColor.rgb = mix(diffuseColor.rgb, ' + (RIMBA ? 'mix(vec3(0.145,0.159,0.057),vec3(0.32,0.215,0.12),smoothstep(0.38,0.8,fnoise(vWP.xz*0.6)))' : 'vec3(0.15, 0.1, 0.06)') + ' * (0.8 + 0.35 * fnoise(yg * 11.0)), smoothstep(0.45, 0.62, yv)); }' : '') + '\nif (vWP.y > -0.4) diffuseColor.rgb = gridShade(diffuseColor.rgb, vWP, 0.0);' + (PADANG ? '\n{ vec3 sn = normalize(cross(dFdx(vWP), dFdy(vWP))); float st = 1.0 - smoothstep(0.45, 0.75, abs(sn.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.19, 0.1) * (0.75 + 0.45 * fnoise(vWP.xz * 2.3 + vWP.y * 1.7)), st); }' : ''))
    .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = fogShade(gl_FragColor.rgb, vWP);\n#include <dithering_fragment>')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + TOON_GLSL)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.32, 0.06) * vGlow * (7.0 + 2.5 * sin(uTime * 1.7 + vWP.x * 0.8 + vWP.z * 0.5));');
};
const terrain = new THREE.Mesh(buildTerrain(), terrainMat);
terrain.receiveShadow = true; terrain.castShadow = true;
scene.add(terrain);
if (BLOCKS) {
  const capGeo = new RoundedBoxGeometry(W.TILE - 0.14, 0.9, W.TILE - 0.14, 3, 0.26).translate(0, -0.45, 0);
  const colGeo = new THREE.BoxGeometry(W.TILE - 0.3, 1, W.TILE - 0.3).translate(0, -0.5, 0);
  const blockMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  blockMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, gridU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW; varying float vUp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 fw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nfw = instanceMatrix * fw;\n#endif\nvFW = (modelMatrix * fw).xyz; vUp = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW; varying float vUp;\n' + GRID_GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vUp > 0.9) diffuseColor.rgb = gridShade(diffuseColor.rgb, vFW, 0.0);')
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = fogShade(gl_FragColor.rgb, vFW);\n#include <dithering_fragment>');
  };
  const list = [];
  for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) { const top = TOPS[r * W.COLS + c]; if (top != null) list.push([c, r, top]); }
  const caps = new THREE.InstancedMesh(capGeo, blockMat, list.length), cols = new THREE.InstancedMesh(colGeo, blockMat, list.length);
  const o = new THREE.Object3D(), col = new THREE.Color(), tmp = [0, 0, 0], cc = new THREE.Color();
  const hexToLin = (hex, out) => { cc.setHex(hex); out[0] = cc.r; out[1] = cc.g; out[2] = cc.b; };
  list.forEach(([c, r, top], i) => {
    const [x, z] = W.tileCenter(c, r); const t = W.tileAt(c, r);
    o.position.set(x, top, z); o.scale.set(1, 1, 1); o.updateMatrix(); caps.setMatrixAt(i, o.matrix);
    W.terrainColor(x + 0.4, z + 0.3, RAWH[r * W.COLS + c], 1, tmp, hexToLin);
    const j = 0.96 + ((c * 7 + r * 13) % 5) * 0.02; caps.setColorAt(i, col.setRGB(tmp[0] * j, tmp[1] * j, tmp[2] * j));
    const depth = top + 3; o.position.set(x, top - 0.6, z); o.scale.set(1, depth, 1); o.updateMatrix(); cols.setMatrixAt(i, o.matrix);
    cols.setColorAt(i, col.setHex('HGT'.includes(t) ? 0x8E9099 : 0x9A7A58));
  });
  for (const m of [caps, cols]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
}

// ---------------------------------------------------------------- water
{
  const hdata = new Uint16Array((GNX + 1) * (GNZ + 1));
  for (let i = 0; i < HG.length; i++) hdata[i] = THREE.DataUtils.toHalfFloat(HG[i]);
  const htex = new THREE.DataTexture(hdata, GNX + 1, GNZ + 1, THREE.RedFormat, THREE.HalfFloatType);
  htex.magFilter = htex.minFilter = THREE.LinearFilter; htex.needsUpdate = true;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uH: { value: null }, uB: { value: new THREE.Vector4(GX0, GZ0, GNX * GC, GNZ * GC) },
    uDeep: { value: new THREE.Color(W.PAL.deep) }, uShallow: { value: new THREE.Color(W.PAL.shallow) }, uFoam: { value: new THREE.Color(W.PAL.foam) },
    uSky: { value: new THREE.Color(0xbfe6f5) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0xffffff) },
  }]);
  uniforms.uH.value = htex;
  Object.assign(uniforms, gridU);
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: true,
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp;${BEND_GLSL} gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uH; uniform vec4 uB; uniform vec3 uDeep, uShallow, uFoam, uSky, uSunDir, uSunCol; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      ${GRID_GLSL}
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hsh(i), hsh(i+vec2(1,0)), f.x), mix(hsh(i+vec2(0,1)), hsh(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 uv = (vW.xz - uB.xy) / uB.zw;
        float h = -16.0;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) h = texture2D(uH, uv).r;
        float edge = min(min(uv.x, 1.0-uv.x), min(uv.y, 1.0-uv.y));
        h = mix(-16.0, h, smoothstep(0.0, 0.03, edge));
        float depth = max(-h, 0.0);
        float n1 = vn(vW.xz * 0.32 + vec2(uTime * 0.12, uTime * 0.07));
        float n2 = vn(vW.xz * 1.05 - vec2(uTime * 0.21, -uTime * 0.1));
        float n = n1 * 0.6 + n2 * 0.4;
        vec3 col = mix(uShallow * 1.35 + vec3(0.02, 0.08, 0.06), uShallow, smoothstep(0.05, 1.3, depth));
        col = mix(col, uDeep, smoothstep(1.2, 6.0, depth));
        col = mix(col, uDeep * 0.62, smoothstep(6.0, 10.0, depth));
        col += smoothstep(0.55, 0.9, vn(vW.xz * 0.6 + n * 2.0 + uTime * 0.05)) * 0.025 * (1.0 - smoothstep(80.0, 200.0, length(vW - cameraPosition)));
        float shore = 1.0 - smoothstep(0.0, 0.25 + n * 0.18, depth);
        float ring = sin(depth * 4.2 - uTime * 1.4 + n * 3.5);
        float band = smoothstep(0.9, 0.985, ring) * (1.0 - smoothstep(0.3, 1.6, depth)) * smoothstep(0.05, 0.3, depth) * smoothstep(0.3, 0.55, n);
        float foam = clamp(shore + band * 0.7, 0.0, 1.0);
        vec3 V = normalize(cameraPosition - vW);
        vec3 Nn = normalize(vec3((n1 - 0.5) * 0.35, 1.0, (n2 - 0.5) * 0.35));
        col = mix(col, uSky, clamp(pow(1.0 - max(dot(V, Nn), 0.0), 5.0) * 0.9, 0.0, 0.6));
        col += uSunCol * pow(max(dot(reflect(-uSunDir, Nn), V), 0.0), 380.0) * 0.9 * smoothstep(0.5, 3.0, depth);
        col = mix(col, uFoam, foam);
        col = gridShade(col, vW, 1.0);
        float a = max(mix(0.42, 1.0, smoothstep(0.0, 2.6, depth)), foam * 0.95);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        gl_FragColor.rgb = fogShade(gl_FragColor.rgb, vW);
      }`,
  });
  water = new THREE.Mesh(new THREE.PlaneGeometry(MUNGIL ? 900 : 3000, MUNGIL ? 900 : 3000, MUNGIL ? 180 : 1, MUNGIL ? 180 : 1).rotateX(-Math.PI / 2), mat);
  water.renderOrder = 2; scene.add(water);
}

// ---------------------------------------------------------------- props per tile
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !SMOOTH, roughness: 0.85 });
const propMatDS = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: THREE.DoubleSide });
function fogPatch(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, gridU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 fw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nfw = instanceMatrix * fw;\n#endif\nvFW = (modelMatrix * fw).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;\n' + GRID_GLSL)
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = fogShade(gl_FragColor.rgb, vFW);\n#include <dithering_fragment>')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + TOON_GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>' + PIX('vFW') + (PADANG ? '\nif (diffuseColor.g > diffuseColor.r * 1.12 && diffuseColor.g > diffuseColor.b * 1.05) { float fl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = ' + (RIMBA ? 'mix(vec3(0.05, 0.13, 0.04), vec3(0.3, 0.46, 0.13), clamp((fl - 0.12) * 2.2, 0.0, 1.0))' : 'mix(vec3(0.07, 0.12, 0.05), vec3(0.22, 0.29, 0.12), clamp((fl - 0.15) * 2.4, 0.0, 1.0))') + '; }' : ''));
  };
  return mat;
}
[propMat, propMatDS].forEach(fogPatch);
// ink outline for the "kartun" style: inverted hull pushed along the normal
const outlineMat = fogPatch(new THREE.MeshBasicMaterial({ color: 0x1d1712, side: THREE.BackSide }));
{ const base = outlineMat.onBeforeCompile; outlineMat.onBeforeCompile = (sh) => { base(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.075;'); }; }
const tallByTile = new Map(); // "c,r" -> [{ m, i, mat }]
// ---- painted sprites (rimba): hand-painted trees and buildings drawn as camera-facing cards. The camera never turns,
// so each card leans back toward it; per-instance UVs pick the picture from one atlas; a soft contact shadow sits under each.
const SPR_TILT = 0.42;
let sprTex = null, sprMat = null, sprShadowMat = null;
function spriteMats() {
  if (sprMat) return;
  sprTex = new THREE.TextureLoader().load('assets/sprites/atlas.webp'); sprTex.colorSpace = THREE.SRGBColorSpace; sprTex.anisotropy = 4;
  sprMat = new THREE.MeshBasicMaterial({ map: sprTex, alphaTest: 0.5, side: THREE.DoubleSide });
  sprMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, gridU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 uvr; attribute float shade; varying float vShade; varying vec3 vFW;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uvr.xy + uv * uvr.zw; vShade = shade;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade; varying vec3 vFW;\n' + GRID_GLSL)
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float mg = min(diffuseColor.r, diffuseColor.b) - diffuseColor.g; if (mg > 0.0) diffuseColor.rb -= mg * 0.9; }\ndiffuseColor.rgb *= vShade; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb,vec3(0.28,0.62,0.10))),0.27)*vec3(0.91,0.89,0.94);\n' +
        // see-through: if the ground behind this pixel (along the view ray, at body heights) holds a unit, thin the card to a 25% screen-door
        '{ vec3 dv = normalize(vFW - cameraPosition); float hit = 0.0; for (int k = 0; k < 3; k++) { float hy = 0.25 + float(k) * 0.85; if (vFW.y > hy + 0.15) { vec3 hp = vFW + dv * ((vFW.y - hy) / -dv.y); vec2 gq = (hp.xz - uGridOrigin) / uTile; vec2 gg = floor(gq) + 0.5; if (length(gq - gg) < 0.54 && gg.x > 0.0 && gg.y > 0.0 && gg.x < uDims.x && gg.y < uDims.y && texture2D(uTeamTex, gg / uDims).r > 0.0) hit = 1.0; } } if (hit > 0.5) discard; }')
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = fogShade(gl_FragColor.rgb, vFW);\n#include <dithering_fragment>');
  };
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  sprShadowMat = fogPatch(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, color: 0x1a2a10 }));
}
// list items: { x, y, z, s }; names: atlas pictures to pick from; H: card height (world units) at the list's mean scale; shadow: footprint width factor
function sprites(list, names, H, shadow = 0.5) {
  // Keep each starting plaza and the approach toward mid-map readable.
  if (RIMBA && /^(01|02|03|04|05)-/.test(names[0])) {
    // Keep clearings open and vary tree density without advancing the map RNG.
    list = list.filter(it => {
      const [c,r] = W.worldToTile(it.x,it.z) || [-1,-1];
      const woodland = c >= 0 && W.tileAt(c,r) === 'A';
      const n = Math.sin(it.x*31.2+it.z*13.9)*43758.5453;
      return n-Math.floor(n) < (woodland ? .68 : .32);
    });
  }
  if (RIMBA && H >= 2) list = list.filter(it => !Object.values(W.FORTS).some(([c,r]) => {
    const [x,z] = W.tileCenter(c,r);
    const forward = (it.x-x) * Math.sign(W.MID-c) / W.TILE;
    return forward > -0.85 && forward < 3.6 && Math.abs(it.z-z) < W.TILE * 2.05;
  }));
  if (!list.length) return;
  spriteMats();
  const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const m = new THREE.InstancedMesh(geo, sprMat, list.length), uvr = new Float32Array(list.length * 4), shade = new Float32Array(list.length);
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sprShadowMat, list.length);
  const o = new THREE.Object3D(), ms = list.reduce((a, it) => a + (it.s || 1), 0) / list.length;
  list.forEach((it, i) => {
    const n = names[(Math.abs(Math.round(it.x * 7.3 + it.z * 3.1)) + i) % names.length], a = ATLAS[n];
    const h = H * (it.s || 1) / ms * (it.sv ? it.sv[1] / it.s : 1), w = h * a[4] / Math.cos(SPR_TILT) * Math.cos(SPR_TILT);
    const flip = !it.noflip && ((i * 7 + Math.round(it.x)) & 1) ? -1 : 1;
    o.position.set(it.x - (a[5] - 0.5) * w * flip, it.y, it.z); o.rotation.set(-SPR_TILT, 0, 0); o.scale.set(w * flip, h / Math.cos(SPR_TILT) * 0.92, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    uvr.set([a[0], a[1], a[2], a[3]], i * 4); shade[i] = 0.92 + (it.tint ? (it.tint - 1) * 0.6 : 0) + ((i * 37) % 10) * 0.012;
    o.position.set(it.x, it.y + 0.04, it.z); o.rotation.set(0, 0, 0); o.scale.set(w * shadow, 1, w * shadow * 0.7); o.updateMatrix(); sh.setMatrixAt(i, o.matrix);
  });
  geo.setAttribute('uvr', new THREE.InstancedBufferAttribute(uvr, 4)); geo.setAttribute('shade', new THREE.InstancedBufferAttribute(shade, 1));
  m.frustumCulled = sh.frustumCulled = false; m.renderOrder = 1; scene.add(sh); scene.add(m);
}
function instanced(geo, list, mat = propMat, tall = false) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((it, i) => {
    o.position.set(it.x, it.y, it.z); o.rotation.set(0, it.ry || 0, 0);
    if (it.sv) o.scale.set(...it.sv); else o.scale.setScalar(it.s || 1);
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (tall) { const tt = W.worldToTile(it.x, it.z); if (tt) { const k = tt[0] + ',' + tt[1]; if (!tallByTile.has(k)) tallByTile.set(k, []); tallByTile.get(k).push({ m, i, mat: o.matrix.clone() }); } } const v = it.tint ?? 1; m.setColorAt(i, c.setRGB(v, v, v));
  });
  m.castShadow = true; m.receiveShadow = true; scene.add(m);
  if (STYLE === 'kartun') { const om = new THREE.InstancedMesh(geo, outlineMat, list.length); om.instanceMatrix = m.instanceMatrix; om.frustumCulled = false; scene.add(om); }
  return m;
}
const palms = [[], []], trees = [[], []], pines = [], bushes = [], ferns = [], banyans = [], bananas = [], rocks = [[], [], []], houses = [[], []];
const BIGTREE = (l) => RIMBA ? (palms.includes(l) ? 0.66 : trees.includes(l) ? 1.15 : l === banyans ? 0.95 : l === bananas ? 0.9 : l === pines ? 0.8 : 1) : palms.includes(l) || trees.includes(l) || l === pines ? 1.45 : 1;
const put = (list, x, z, s, extra = {}) => list.push({ x, y: W.heightAt(x, z) - 0.08, z, ry: R() * 6.28, s: s * 0.62 * BIGTREE(list), tint: 0.88 + R() * 0.24, ...extra });
const TS = W.TILE / 6;
const EDGE = [[-1.95, -1.95], [0, -2.1], [1.95, -1.95], [2.1, 0], [1.95, 1.95], [0, 2.1], [-1.95, 1.95], [-2.1, 0]].map(([a, b]) => [a * TS, b * TS]);
const CORNER = [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]].map(([a, b]) => [a * TS * 2.3, b * TS * 2.3]);
const TREE_S = 1.3; // trees stand taller than a soldier (~2.3)
const jitter = () => (R() - 0.5) * 0.6 * TS;
const nearVillage = new Set();
for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) if (W.tileAt(c, r) === 'D') for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) nearVillage.add((c + dc) + ',' + (r + dr));
for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) {
  const t = W.tileAt(c, r); const [cx, cz] = W.tileCenter(c, r);
  const dv = Math.hypot(cx - W.VOLCANO[0], cz - W.VOLCANO[1]);
  const dm = Math.hypot(cx - W.MESA[0], cz - W.MESA[1]);
  if (t === 'A') {
    // forest: a tidy clump on 2-3 corners, centre always clear for the unit
    if (RIMBA) { // dense jungle: a crown on every corner, palms and ferns along the edges, centre still clear
      CORNER.forEach(([ox, oz], i) => { const q = R(), x = cx + ox + jitter() * 0.5, z = cz + oz + jitter() * 0.5; if (i === 0 && q < 0.22) put(banyans, x, z, (0.62 + R() * 0.15) * TREE_S); else if (q < 0.3) put(palms[R() < 0.5 ? 0 : 1], x, z, (0.62 + R() * 0.2) * TREE_S); else if (q < 0.42) put(bananas, x, z, (0.7 + R() * 0.2) * TREE_S); else put(trees[R() < 0.5 ? 0 : 1], x, z, (0.62 + R() * 0.2) * TREE_S); });
      for (const [ox, oz] of EDGE) if (R() < 0.35) put(R() < 0.5 ? ferns : bushes, cx + ox * 1.05, cz + oz * 1.05, 0.7 + R() * 0.5);
    } else { const skip = Math.floor(R() * 4), two = R() < 0.5; CORNER.forEach(([ox, oz], i) => { if (i === skip || (two && i === (skip + 2) % 4)) return; put(trees[R() < 0.5 ? 0 : 1], cx + ox, cz + oz, (0.62 + R() * 0.16) * TREE_S); }); }
  } else if (t === 'P') {
    for (const [ox, oz] of CORNER) if (R() < 0.14) put(palms[R() < 0.5 ? 0 : 1], cx + ox, cz + oz, (0.8 + R() * 0.3) * 1.35);
  } else if (RIMBA && (t === 'S' || t === 'R')) { // open land still carries scattered palms, shrubs and ferns
    for (const [ox, oz] of CORNER) { const q = R(); if (q < 0.1) put(palms[R() < 0.5 ? 0 : 1], cx + ox * 1.05, cz + oz * 1.05, (0.75 + R() * 0.3) * 1.2); else if (q < 0.14) put(bananas, cx + ox * 1.05, cz + oz * 1.05, 0.8 + R() * 0.3); else if (q < 0.2) put(trees[R() < 0.5 ? 0 : 1], cx + ox * 1.05, cz + oz * 1.05, (0.5 + R() * 0.15) * TREE_S); else if (q < 0.4) put(ferns, cx + ox, cz + oz, 0.7 + R() * 0.4); }
  } else if (t === 'S' || t === 'R') {
    for (const [ox, oz] of EDGE) { const q = R(); if (q < 0) {} else if (q < 0.03) put(bushes, cx + ox + jitter(), cz + oz + jitter(), 0.6 + R() * 0.4); else if (q < 0.07 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => W.tileAt(c + a, r + b) === 'W' || W.tileAt(c + a, r + b) === 'P')) put(palms[0], cx + ox * 1.1, cz + oz * 1.1, 0.8 * 1.35); }
  } else if (t === 'K') {
    for (const [ox, oz] of EDGE) { const q = R(); if (q < 0.08) put(rocks[1], cx + ox + jitter(), cz + oz + jitter(), 0.4 + R() * 0.4); else if (q < 0.12) put(bushes, cx + ox, cz + oz, 0.5, { tint: 0.75 }); }
  } else if (t === 'H') {
    for (const [ox, oz] of EDGE) {
      const q = R(); const x = cx + ox + jitter(), z = cz + oz + jitter();
      if (dv < 18 * W.HS * W.K) { if (q < 0.14 && W.heightAt(x, z) < 12) put(pines, x, z, (0.6 + R() * 0.3) * 1.7); else if (q < 0.45) put(rocks[q < 0.38 ? 0 : 2], x, z, 0.5 + R() * 0.6); }
      else if (dm < 13 * W.HS * W.K) { if (q < 0.18) put(R() < 0.5 ? pines : trees[1], x, z, (0.6 + R() * 0.2) * 1.7); }
      else if (q < 0.25) put(rocks[2], x, z, 0.5 + R() * 0.5); else if (q < 0.3) put(trees[1], x, z, 0.6 * TREE_S);
    }
  } else if (t === 'D') {
    // decorated below (village block)
  }
}
// sea stacks around the board edge (outside play tiles' centres)
for (let k = 0; k < 6000; k++) {
  const x = GX0 + R() * GNX * GC, z = GZ0 + R() * GNZ * GC; const h = W.heightAt(x, z);
  const tt = W.worldToTile(x, z); if (tt) { const [c, r] = tt; const [cx, cz] = W.tileCenter(c, r); if (Math.hypot(x - cx, z - cz) < 1.1) continue; }
  if (h < -0.3 && h > -2.5 && R() < 0.03) rocks[k % 3].push({ x, y: h + 0.15, z, ry: R() * 6, s: 0.5 + R() * 0.8, tint: 0.8 + R() * 0.2 });
}
const softMat = SMOOTH ? fogPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: GLOSSY ? 0.28 : 0.9 })) : propMat;
const MPINE = [0x4F8A4A, 0x58944F, 0x62A057];
const TG = RIMBA ? P.jungleTreeGeo : PADANG ? ((v) => P.pineGeoJag(v ? [0x1F381C, 0x2A4A24, 0x37592D, 0x456B37] : undefined)) : COZY ? P.treeGeoSmooth : MATTE ? ((v) => P.pineGeo(v ? [0x467F45, 0x4F8A4A, 0x58944F] : MPINE)) : BLOCKY ? P.treeGeoBlock : SMOOTH ? P.treeGeoSmooth : P.treeGeo;
if (RIMBA) sprites([...trees[0], ...trees[1]], ['03-pohon-rimba-v1', '03-pohon-rimba-v2', '03-pohon-rimba-v3'], 3.6, 0.55); else { instanced(TG(0), trees[0], softMat, true); instanced(TG(1), trees[1], softMat, true); }
if (RIMBA) sprites(pines, ['01-kelapa-v3'], 4.0, 0.35); else instanced(PADANG ? P.pineGeoJag() : COZY ? P.treeGeoSmooth(1) : P.pineGeo(MATTE ? MPINE : undefined), pines, COZY ? softMat : propMat, true); if (RIMBA) sprites(bushes, ['05-semak-pakis-v1', '05-semak-pakis-v2', '05-semak-pakis-v3'], 1.1, 0.7); else instanced(BLOCKY ? P.bushGeoBlock() : SMOOTH ? P.bushGeoSmooth() : P.bushGeo(), bushes, softMat);
rocks.forEach((l, i) => instanced(P.rockGeo(i + 1), l)); if (RIMBA) { sprites(ferns, ['05-semak-pakis-v1', '05-semak-pakis-v2', '05-semak-pakis-v3'], 0.9, 0.7); sprites(banyans, ['02-beringin-v1', '02-beringin-v2'], 4.2, 0.55); sprites(bananas, ['04-pisang-v1', '04-pisang-v2'], 2.4, 0.4); }
if (MATTE) { // light decoration: grass tufts, stumps, carts by the villages
  const tufts = [], stumps = [], carts = [];
  for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) {
    const t = W.tileAt(c, r); const [cx, cz] = W.tileCenter(c, r);
    if (t === 'S' || t === 'A' || t === 'R' || t === 'K') for (let k = 0; k < 2; k++) if (R() < 0.4) { const x = cx + (R() - 0.5) * W.TILE * 0.9, z = cz + (R() - 0.5) * W.TILE * 0.9; tufts.push({ x, y: W.heightAt(x, z) - 0.02, z, ry: R() * 6.28, s: 0.8 + R() * 0.7, tint: 0.9 + R() * 0.2 }); }
    if (t === 'A' && R() < 0.3) for (const [ox, oz] of EDGE) if (R() < 0.15) { const x = cx + ox, z = cz + oz; stumps.push({ x, y: W.heightAt(x, z) - 0.03, z, ry: R() * 6, s: 0.8 + R() * 0.5 }); }
    if (false && t === 'D') { const a = R() * 6.28, x = cx + Math.cos(a) * W.TILE * 0.38, z = cz + Math.sin(a) * W.TILE * 0.38; carts.push({ x, y: W.heightAt(x, z) - 0.02, z, ry: R() * 6.28, s: 0.9 }); }
  }
  instanced(P.tuftGeo(), tufts, propMatDS); instanced(P.stumpGeo(), stumps); instanced(P.cartGeo(), carts);
}
if (PADANG) { // dense swaying meadow + wild flowers
  const dense = isMobile ? 80 : 150, clumps = [], flowers = [[], []];
  const rdat = roadTex.image.data;
  // same road shape as the ground shader (without its wobble): grass grows up to and slightly over the edge so the path sits in the meadow
  const roadSdf = (c, r, lx, ly) => { const k = (r * W.COLS + c) * 4; if (rdat[k + 3] < 128) return 9; const mk = Math.round(rdat[k] / 17), wR = 0.23;
    let d = Math.hypot(lx, ly) - wR;
    if (mk & 1) d = Math.min(d, Math.max(Math.abs(ly) - wR, lx)); if (mk & 2) d = Math.min(d, Math.max(Math.abs(ly) - wR, -lx));
    if (mk & 4) d = Math.min(d, Math.max(Math.abs(lx) - wR, ly)); if (mk & 8) d = Math.min(d, Math.max(Math.abs(lx) - wR, -ly));
    if (rdat[k + 1] > 25) { const qx = Math.abs(lx) - 0.3, qy = Math.abs(ly) - 0.3; d = Math.min(d, Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.06); }
    return d; };
  const yd = yardTex.image.data, yAtT = (gx, gz) => { const fx = gx - 0.5, fz = gz - 0.5, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
    const v = (c, r) => (c < 0 || r < 0 || c >= W.COLS || r >= W.ROWS) ? 0 : yd[(r * W.COLS + c) * 4] / 255;
    return (v(x0, z0) * (1 - tx) + v(x0 + 1, z0) * tx) * (1 - tz) + (v(x0, z0 + 1) * (1 - tx) + v(x0 + 1, z0 + 1) * tx) * tz; };
  for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) {
    const t = W.tileAt(c, r); if (!t || !'SAKHRD'.includes(t)) continue;
    const [cx, cz] = W.tileCenter(c, r);
    for (let k = 0; k < dense; k++) { const lx = R() - 0.5, ly = R() - 0.5, x = cx + lx * W.TILE, z = cz + ly * W.TILE; const y = W.heightAt(x, z); if (y < 0.15) continue; const sd = roadSdf(c, r, lx, ly); if (sd < -0.015) continue; const yv = yAtT(c + 0.5 + lx, r + 0.5 + ly); if (yv > 0.6 || (yv > 0.48 && R() < 0.7)) continue; if (sd < 0.04 && R() < 0.3) continue; clumps.push({ x, y: y - 0.03, z, ry: R() * 6.28, s: 0.42 + R() * 0.41 }); }
    if (R() < 0.45) for (let k = 0; k < 3; k++) { const x = cx + (R() - 0.5) * W.TILE, z = cz + (R() - 0.5) * W.TILE; flowers[R() < 0.7 ? 0 : 1].push({ x, y: W.heightAt(x, z) - 0.02, z, ry: R() * 6, s: 0.8 + R() * 0.5 }); }
  }
  const gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  gm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, gridU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vFW; varying float vPatch;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        float sway = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.22) * 0.5 + sin(uTime * 2.7 + ip.x * 0.9) * 0.2;
        transformed.x += sway * 0.13 * position.y * position.y * 6.0; transformed.z += sway * 0.06 * position.y * position.y * 6.0;
        vPatch = sin(ip.x * 0.21 + sin(ip.z * 0.17) * 2.0) * cos(ip.z * 0.19 - ip.x * 0.05);`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 fw = instanceMatrix * vec4(transformed, 1.0); vFW = (modelMatrix * fw).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW; varying float vPatch;\n' + GRID_GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(0.86, 0.94, 0.84), vec3(1.12, 1.08, 0.8), smoothstep(-0.3, 0.7, vPatch))' + (RIMBA ? ' * vec3(0.94, 0.86, 1.06)' : '') + ';')
      .replace('#include <dithering_fragment>', 'gl_FragColor.rgb = fogShade(gl_FragColor.rgb, vFW);\n#include <dithering_fragment>');
  };
  // split the meadow into 6x6-tile chunks so the camera only draws the grass it can see
  const geoG = P.grassClumpGeo(), chunks = new Map(), CH = 6 * W.TILE;
  for (const cl of clumps) { const k = Math.floor(cl.x / CH) + ',' + Math.floor(cl.z / CH); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(cl); }
  for (const list of chunks.values()) { const gmesh = instanced(geoG, list, gm); if (gmesh) { gmesh.castShadow = false; gmesh.computeBoundingSphere(); gmesh.boundingSphere.radius += 1; } }
  instanced(P.flowerGeo(0xF4F1E8), flowers[0], propMat); instanced(P.flowerGeo(0xE58FA8), flowers[1], propMat);
}
// village blocks: one rumah panggung on the village tile, more houses, fences, lamps and pots on its free neighbours
const fences = [], lamps = [], pots = [];
const yAt = (x, z) => W.heightAt(x, z) - 0.04;
// footprint of houseGeo at scale 1: x -1.28..1.28, z -1.28 (back eave)..1.42 (steps) -> shift so it sits centred in its tile
const addHouse = (x, z, ry, k, s = 0.92) => { const sh = 0.07 * s; x -= Math.sin(ry) * sh; z -= Math.cos(ry) * sh; houses[k].push({ x, y: Math.min(yAt(x - 1, z), yAt(x + 1, z), yAt(x, z - 1), yAt(x, z + 1)), z, ry, s, sv: [s, s * 1.22, s] }); };
const faceTo = (dx, dz) => Math.atan2(dx, dz);
// a village is a small cluster: the tile centre stays a clear plaza for the unit, buildings sit on the corners,
// and the free land around it gets a few extra houses and coconut palms at the tile corners (centres stay clear)
const lumbungs = [], sumurs = [];
const LAND = 'SAKTHG';
for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) if (W.tileAt(c, r) === 'D') {
  const [cx, cz] = W.tileCenter(c, r);
  const road = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dc, dr]) => 'RBFD'.includes(W.tileAt(c + dc, r + dr) || '-'));
  const [fx, fz] = road[0] || [0, 1];
  const px = -fz, pz = fx; // perpendicular to the road direction
  const C = 1.15;
  // two small houses at the back corners, facing the plaza
  if (!PADANG) for (const sgn of [-1, 1]) { const x = cx + (-fx + sgn * px) * C, z = cz + (-fz + sgn * pz) * C; addHouse(x, z, faceTo(cx - x, cz - z), (c + r + (sgn > 0 ? 1 : 0)) % 2, 0.8); }
  // lumbung and sumur at the front corners, by the road
  { const x = cx + (fx + px) * C, z = cz + (fz + pz) * C; lumbungs.push({ x, y: yAt(x, z), z, ry: faceTo(cx - x, cz - z), s: 1.3 }); }
  { const x = cx + (fx - px) * C, z = cz + (fz - pz) * C; sumurs.push({ x, y: yAt(x, z), z, ry: R() * 6, s: 0.95 }); }
  pots.push({ x: cx - fx * 0.15 + px * 1.25, y: yAt(cx, cz), z: cz - fz * 0.15 + pz * 1.25, ry: R() * 6, s: 0.7 });
  lamps.push({ x: cx + fx * 1.25 + px * 0.1, y: yAt(cx, cz), z: cz + fz * 1.25 + pz * 0.1, ry: 0, s: 0.8 });
  // bamboo fence along the edges that do not lead to a road
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!road.some(([a, b]) => a === dc && b === dr))
    fences.push({ x: cx + dc * 1.42, y: yAt(cx + dc * 1.42, cz + dr * 1.42), z: cz + dr * 1.42, ry: dc ? Math.PI / 2 : 0, s: 1.15 });
  // neighbouring land: a house on the far corner and a coconut palm on another corner
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const t = W.tileAt(c + dc, r + dr); if (!t || !LAND.includes(t)) continue;
    const [nx, nz] = W.tileCenter(c + dc, r + dr); const ux = Math.sign(dc) || (R() < 0.5 ? -1 : 1), uz = Math.sign(dr) || (R() < 0.5 ? -1 : 1);
    if (R() < (PADANG ? (dc && dr ? 0.3 : 0.55) : dc && dr ? 0.45 : 0.75)) { const x = nx + ux * 1.2, z = nz + uz * 1.2; addHouse(x, z, faceTo(cx - x, cz - z), (c + dc * 3 + r) & 1, 0.78); }
    if (R() < 0.3) { const x = nx - ux * 0.95, z = nz + uz * 0.95; palms[(c + r) & 1].push({ x, y: W.heightAt(x, z) - 0.08, z, ry: R() * 6.28, s: (0.75 + R() * 0.25) * 0.9, tint: 0.9 + R() * 0.2 }); }
  }
  if (PADANG) for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { // wider village: an outer ring of houses
    if (Math.max(Math.abs(dc), Math.abs(dr)) !== 2) continue; const t = W.tileAt(c + dc, r + dr); if (!t || !'SAK'.includes(t) || R() > 0.18) continue;
    const [nx, nz] = W.tileCenter(c + dc, r + dr); const x = nx + Math.sign(dc) * 1.2, z = nz + Math.sign(dr) * 1.2; addHouse(x, z, faceTo(cx - x, cz - z), (c + dc + r) & 1, 0.72);
  }
}
for (const it of [...houses[0], ...houses[1]]) { it.s *= 1.2; if (it.sv) it.sv = it.sv.map((v) => v * 1.2); }
if (RIMBA) sprites([...houses[0], ...houses[1]], ['06-rumah-panggung-v1', '06-rumah-panggung-v2'], 3.9, 0.75); else { instanced(P.houseGeo(0x5A4630, 0x9A6238), houses[0]); instanced(P.houseGeo(0xB5502F, 0xA86A3E), houses[1]); }
instanced(P.fenceGeo(2.4), fences); instanced(P.lampGeo(), lamps); instanced(P.potGeo(), pots);
if (RIMBA) sprites(lumbungs, ['12-lumbung'], 3.0, 0.6); else instanced(P.lumbungGeo(), lumbungs); instanced(P.sumurGeo(), sumurs);
if (RIMBA) sprites([...palms[0], ...palms[1]], ['01-kelapa-v1', '01-kelapa-v2', '01-kelapa-v3'], 4.4, 0.35); else { instanced(P.palmGeo(0), palms[0], propMatDS, true); instanced(P.palmGeo(1), palms[1], propMatDS, true); }

if (RIMBA) { // ---- rimba extras: Bali shrines by the villages, stone candi in the jungle, mountains on the horizon, chimney smoke
  const bales = [], merus = [], gates = [], candis = [], smokes = [];
  const free = (c, r) => 'SA'.includes(W.tileAt(c, r) || '-');
  for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) {
    const t = W.tileAt(c, r); const [cx, cz] = W.tileCenter(c, r);
    if (t === 'D') {
      smokes.push([cx + 0.6, W.heightAt(cx, cz) + 3.1, cz - 0.3]);
      const spots = [[1, 1], [-1, 1], [1, -1], [-1, -1]].filter(([a, b]) => free(c + a, r + b));
      if (spots.length) { const [a, b] = spots[(c * 7 + r) % spots.length]; const [tx, tz] = W.tileCenter(c + a, r + b); const x = tx - a * W.TILE * 0.5, z = tz - b * W.TILE * 0.5; // on the shared tile corner, never over a unit
        (((c + r) & 1) ? bales : merus).push({ x, y: W.heightAt(x, z) - 0.05, z, ry: Math.atan2(cx - x, cz - z), s: ((c + r) & 1) ? 0.42 : 0.32 }); }
    } else if (t === 'A' && ((c * 31 + r * 17) % 23) === 0) {
      const x = cx + W.TILE * 0.5, z = cz - W.TILE * 0.5; candis.push({ x, y: W.heightAt(x, z) - 0.1, z, ry: R() * 0.3, s: 1 });
    }
  }
  for (const t of W.TEAMS) { const [fc, fr] = W.FORTS[t]; for (const [a, b] of [[0, 3], [0, -3], [3, 0], [-3, 0]]) if (free(fc + a, fr + b)) { const [x, z] = W.tileCenter(fc + a, fr + b); gates.push({ x: x - a * W.TILE * 0.5, y: W.heightAt(x, z) - 0.05, z: z - b * W.TILE * 0.5, ry: a ? Math.PI / 2 : 0, s: 0.42 }); break; } }
  const towers = [];
  for (const t of W.TEAMS) { const [fc, fr] = W.FORTS[t]; const sx = fc < W.MID ? 1 : -1, sz = fr > W.FOLD_R ? -1 : 1;
    for (const [a, b] of [[2, 1], [1, 2], [-2, 1]]) { const c = fc + a * sx, r = fr + b * sz; if (free(c, r)) { const [x, z] = W.tileCenter(c, r); const px = x + sx * W.TILE * 0.5, pz = z - sz * W.TILE * 0.5; towers.push({ x: px, y: W.heightAt(px, pz) - 0.05, z: pz, ry: 0, s: 0.5 }); break; } } }
  sprites(towers, ['11-menara-jaga-kayu'], 3.6, 0.45);
  sprites(bales, ['10-bale-bali'], 2.4, 0.7); sprites(merus, ['09-meru-bali'], 3.2, 0.6); instanced(P.gateGeo(), gates);
  sprites(candis.map((it) => ({ ...it, noflip: true })), ['08-candi-batu'], 2.6, 0.8);
  // horizon: a ring of green volcanic peaks beyond the sea
  const mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false });
  const [mx, mz] = W.tileCenter(W.MID, W.FOLD_R);
  // mountains only behind the map (north): the camera always faces north
  for (let i = 0; i < 12; i++) { const a = Math.PI + 0.15 + i / 11 * (Math.PI - 0.3), d = 175 + (i % 3) * 25; const m = new THREE.Mesh(P.mountainGeo(i + 1), mm);
    const w = 38 + (i * 13 % 5) * 8, h = 22 + (i * 7 % 4) * 9; m.scale.set(w, h, w * 0.9); m.position.set(mx + Math.cos(a) * d, -3, mz + Math.sin(a) * d); scene.add(m); }
  // thin chimney smoke: soft sprites rising and fading
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'); const gr = g2.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(235,235,232,0.55)'); gr.addColorStop(1, 'rgba(235,235,232,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
  const stex = new THREE.CanvasTexture(cv); const puffs = [];
  for (const [x, y, z] of smokes) for (let k = 0; k < 6; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: stex, transparent: true, depthWrite: false, opacity: 0 })); sp.position.set(x, y, z); scene.add(sp); puffs.push({ sp, x, y, z, ph: k / 6 }); }
  window.PW_smoke = (t) => { for (const p of puffs) { const k = (t * 0.12 + p.ph) % 1; p.sp.position.set(p.x + k * 0.9 + Math.sin(t + p.ph * 9) * 0.15, p.y + k * 3.2, p.z - k * 0.4); p.sp.scale.setScalar(0.5 + k * 1.6); p.sp.material.opacity = Math.sin(k * Math.PI) * 0.6; } };
}
if (RIMBA) { // kabut perang as real cloud banks: two soft layers floating over unexplored land (covers trees and houses too)
  const [bx, bz] = W.tileCenter(W.MID, W.FOLD_R);
  for (const [y, k, a0] of [[1.6, 0, 0.5], [3.4, 1, 0.45], [5.4, 2, 0.4], [7.4, 3, 0.32]]) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...gridU, uK: { value: k }, uA: { value: a0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D uFogTex; uniform vec2 uGridOrigin; uniform float uTile; uniform vec2 uDims; uniform float uTime; uniform float uK; uniform float uA; varying vec3 vW;
        float fhash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ return fnoise(p) * 0.5 + fnoise(p * 2.03 + 7.1) * 0.3 + fnoise(p * 4.1 - 3.3) * 0.2; }
        void main(){
          vec2 g = (vW.xz - uGridOrigin) / uTile;
          vec2 uv = clamp(g / uDims, vec2(0.5) / uDims, vec2(1.0) - vec2(0.5) / uDims);
          float v = texture2D(uFogTex, uv).r;
          vec2 o = max(max(-g, g - uDims), vec2(0.0)); v *= 1.0 - smoothstep(0.0, 4.0, length(o));
          vec2 q = vec2(vW.x * 0.045, vW.z * 0.11) * (1.0 + uK * 0.25) + vec2(uTime * 0.03, uTime * 0.008) * (1.0 + uK * 0.5) + uK * 13.0; // stretched: long low wisps
          float n = fbm(q);
          float unexp = 1.0 - smoothstep(0.12 + n * 0.25, 0.42 + n * 0.25, v);
          float a = unexp * smoothstep(0.22, 0.72, n) * uA;
          float lit = clamp(0.55 + (fbm(q + vec2(0.06, 0.04)) - n) * -6.0 + n * 0.45, 0.0, 1.0); // fake sun on the puffs
          vec3 col = mix(vec3(0.74, 0.77, 0.78), vec3(0.97, 0.97, 0.96), lit);
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }` });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W.COLS * W.TILE + 120, W.ROWS * W.TILE + 120).rotateX(-Math.PI / 2), mat);
    m.position.set(bx, y, bz); m.renderOrder = 5; m.frustumCulled = false; scene.add(m);
  }
}
// candi: terrace summit (west) and mesa top (east) — landmarks at tile corners
const candiList = [];
function addCandi(x, z, s, ry) {
  let h = Infinity; for (const [ox, oz] of [[0, 0], [2, 2], [-2, 2], [2, -2], [-2, -2]]) h = Math.min(h, W.heightAt(x + ox * s, z + oz * s));
  const m = new THREE.Mesh(P.candiGeo(s), propMat); m.position.set(x, h - 0.3, z); m.rotation.y = ry;
  m.castShadow = m.receiveShadow = true; scene.add(m); candiList.push(m);
}
{
  let best = W.TERRACE, bh = -1;
  for (let k = 0; k < 500; k++) { const x = W.TERRACE[0] + (R() - 0.5) * 16, z = W.TERRACE[1] + (R() - 0.5) * 16; const h = W.heightAt(x, z); if (h > bh) { bh = h; best = [x, z]; } }
  const t = W.worldToTile(...best); const [cx, cz] = W.tileCenter(...t);
  addCandi(cx - 1.6, cz - 1.6, 0.42, 0.3);
  if (!W.FLAT) addCandi(W.MESA[0] + 4, W.MESA[1] - 4, 0.5, -0.3);
}
for (const m of candiList) for (const s of [-1, 1]) {
  const off = new THREE.Vector3(s * 1.1, 0, 4.2 * m.scale.x + 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), m.rotation.y);
  const x = m.position.x + off.x * 0.5, z = m.position.z + off.z * 0.5, y = W.heightAt(x, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 5), new THREE.MeshStandardMaterial({ color: 0x4a3020, flatShading: true }));
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 5), new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7a1a, emissiveIntensity: 6 }));
  pole.position.set(x, y + 0.7, z); fl.position.set(x, y + 1.6, z); scene.add(pole, fl); torches.push(fl);
}
// ---- team banners: original emblems (ombak, surya, padi, naga) on the team colour
const TEAM_HEX = { blue: 0x2F7DF0, red: 0xE04B3F, green: 0x2FA84F, purple: 0x8E4FD0 };
const EMBLEM = { blue: 'ombak', red: 'surya', green: 'padi', purple: 'naga' };
function drawEmblem(g, kind, w, h) {
  g.strokeStyle = g.fillStyle = '#FFF4D6'; g.lineWidth = h * 0.07; g.lineCap = g.lineJoin = 'round';
  const cx = w * 0.45, cy = h * 0.5, R0 = h * 0.26;
  if (kind === 'surya') { g.beginPath(); g.arc(cx, cy, R0 * 0.55, 0, 7); g.fill(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * R0 * 0.75, cy + Math.sin(a) * R0 * 0.75); g.lineTo(cx + Math.cos(a) * R0 * 1.25, cy + Math.sin(a) * R0 * 1.25); g.stroke(); } }
  if (kind === 'ombak') for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 24; i++) { const x = w * 0.14 + (i / 24) * w * 0.62, y = cy - R0 * 0.8 + k * R0 * 0.8 + Math.sin(i / 24 * Math.PI * 3) * R0 * 0.25; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  if (kind === 'padi') { g.beginPath(); g.moveTo(cx, cy + R0 * 1.3); g.quadraticCurveTo(cx + R0 * 0.2, cy, cx + R0 * 0.7, cy - R0 * 1.1); g.stroke(); for (let i = 0; i < 5; i++) { const t = i / 5; const x = cx + R0 * 0.1 + t * R0 * 0.6, y = cy + R0 * 0.3 - t * R0 * 1.3; g.beginPath(); g.ellipse(x - R0 * 0.28, y, R0 * 0.2, R0 * 0.11, -0.6, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + R0 * 0.2, y + R0 * 0.1, R0 * 0.2, R0 * 0.11, 0.6, 0, 7); g.fill(); } }
  if (kind === 'naga') { g.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30, x = w * 0.16 + t * w * 0.56, y = cy + Math.sin(t * Math.PI * 2) * R0 * 0.7; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.beginPath(); g.arc(w * 0.74, cy, R0 * 0.28, 0, 7); g.fill(); g.beginPath(); g.moveTo(w * 0.78, cy - R0 * 0.2); g.lineTo(w * 0.86, cy - R0 * 0.6); g.lineTo(w * 0.8, cy - R0 * 0.05); g.fill(); }
}
const flagTex = {}, flagURL = {};
for (const team of W.TEAMS) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 84; const g = cv.getContext('2d');
  g.fillStyle = '#' + TEAM_HEX[team].toString(16).padStart(6, '0'); g.fillRect(0, 0, 128, 84);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 72, 128, 12); g.fillStyle = 'rgba(255,230,160,.9)'; for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 4, 76, 8, 6); // tumpal border
  drawEmblem(g, EMBLEM[team], 128, 72);
  flagTex[team] = new THREE.CanvasTexture(cv); flagTex[team].colorSpace = THREE.SRGBColorSpace; flagURL[team] = cv.toDataURL();
}
// waving banner: a plane whose vertices ripple in the vertex shader (one material per team, cheap)
const flagMats = {};
for (const team of W.TEAMS) {
  const m = new THREE.MeshStandardMaterial({ map: flagTex[team], side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = (sh) => { sh.uniforms.uT = flagT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fw = uv.x; transformed.z += sin(uv.x * 6.0 - uT * 4.0 + position.y) * 0.12 * fw; transformed.y -= fw * fw * 0.08;'); };
  flagMats[team] = m;
}
const flagT = { value: 0 };
function makeBanner(team, h = 2.4, w = 1.1) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 6), new THREE.MeshStandardMaterial({ color: 0x5a3e28 })); pole.position.y = h / 2; g.add(pole);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), new THREE.MeshStandardMaterial({ color: 0xE9C46A, metalness: 0.4, roughness: 0.4 })); tip.position.y = h + 0.1; g.add(tip);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.66, 10, 3).translate(w / 2, 0, 0), flagMats[team]); cloth.position.y = h - w * 0.36; cloth.castShadow = true; g.add(cloth); g.userData.cloth = cloth;
  return g;
}
// ---- keraton compounds: the fort plus a ring of houses, lumbung, banners and trees on the tile corners around it
const forts = {};
const fortHouses = [[], []], fortLumbung = [], fortTrees = [];
for (const team of W.TEAMS) {
  const [c, r] = W.FORTS[team]; const [x, z] = W.tileCenter(c, r);
  const grp = new THREE.Group(); scene.add(grp);
  const m = new THREE.Mesh(P.fortGeo(TEAM_HEX[team]), propMat);
  m.scale.setScalar(0.86); m.position.set(x, W.heightAt(x, z) - 0.05, z); m.rotation.y = c < W.MID ? Math.PI / 2 : -Math.PI / 2;
  m.castShadow = m.receiveShadow = true; grp.add(m);
  for (const [ox, oz] of [[-1.25, -1.25], [1.25, -1.25], [1.25, 1.25], [-1.25, 1.25]]) { const b = makeBanner(team, 3.2, 1.0); b.position.set(x + ox, W.heightAt(x + ox, z + oz), z + oz); b.rotation.y = Math.atan2(ox, oz) + Math.PI / 2; grp.add(b); }
  forts[team] = grp;
  const FR = PADANG ? 3 : 2;
  for (let dr = -FR; dr <= FR; dr++) for (let dc = -FR; dc <= FR; dc++) {
    if (!dc && !dr) continue; const t = W.tileAt(c + dc, r + dr); if (!t || !'SAKTHRD'.includes(t)) continue;
    const [nx, nz] = W.tileCenter(c + dc, r + dr); const ring = Math.max(Math.abs(dc), Math.abs(dr));
    const ux = Math.sign(dc) || 1, uz = Math.sign(dr) || 1; const cx = nx + ux * 1.2, cz = nz + uz * 1.2; // outer corner keeps the centre free
    if (t === 'R' || t === 'D') continue;
    const k = (c + dc + r + dr) & 1;
    if (RIMBA && ring === 1) { if (R() < 0.5) fortTrees.push({ x: nx + ux * 1.35, y: W.heightAt(nx + ux * 1.35, nz + uz * 1.35) - 0.08, z: nz + uz * 1.35, ry: R() * 6, s: 0.55 }); } // army muster ring: kept open so units are never hidden
    else if (ring === 1) { if ((dc + dr) & 1) fortHouses[k].push({ x: cx, y: W.heightAt(cx, cz) - 0.04, z: cz, ry: Math.atan2(x - cx, z - cz), s: 0.8, sv: [0.8, 0.98, 0.8] }); else fortLumbung.push({ x: cx, y: W.heightAt(cx, cz) - 0.04, z: cz, ry: Math.atan2(x - cx, z - cz), s: 1.25 }); }
    else if (ring === 3) { if (R() < 0.2) fortHouses[k].push({ x: cx, y: W.heightAt(cx, cz) - 0.04, z: cz, ry: Math.atan2(x - cx, z - cz), s: 0.72, sv: [0.72, 0.88, 0.72] }); }
    else if (R() < (PADANG ? 0.45 : 0.55)) fortHouses[k ^ 1].push({ x: cx, y: W.heightAt(cx, cz) - 0.04, z: cz, ry: Math.atan2(x - cx, z - cz), s: 0.78, sv: [0.78, 0.95, 0.78] });
    else fortTrees.push({ x: cx, y: W.heightAt(cx, cz) - 0.08, z: cz, ry: R() * 6, s: 0.75 + R() * 0.3 });
  }
}
for (const it of [...fortHouses[0], ...fortHouses[1]]) { it.s *= 1.2; if (it.sv) it.sv = it.sv.map((v) => v * 1.2); }
if (RIMBA) { sprites([...fortHouses[0], ...fortHouses[1]], ['06-rumah-panggung-v1', '06-rumah-panggung-v2'], 3.45, 0.75); sprites(fortLumbung, ['12-lumbung'], 2.4, 0.6); } else { instanced(P.houseGeo(0x5A4630, 0x9A6238), fortHouses[0]); instanced(P.houseGeo(0xB5502F, 0xA86A3E), fortHouses[1]); instanced(P.lumbungGeo(), fortLumbung); }
if (RIMBA) sprites(fortTrees, ['04-pisang-v1', '04-pisang-v2', '05-semak-pakis-v2'], 1.9, 0.45); else instanced(P.pineGeo([0x467F45, 0x4F8A4A, 0x58944F]), fortTrees, propMat, true);
// dusk for the final round: lower, redder sun and a violet sky, blended from the current light
const duskFrom = {}, DUSK = { elev: 8, sun: new THREE.Color(0xff7a3c), sunI: 3.1, hemi: new THREE.Color(0xc7a6d8), hemiI: 0.5, fog: new THREE.Color(0xd98a78), sky: new THREE.Color(0xe39a86), exp: 0.9, turb: 9, ray: 3.2 };
function setDusk(k) {
  if (!duskFrom.sun) Object.assign(duskFrom, { elev: 90 - THREE.MathUtils.radToDeg(new THREE.Spherical().setFromVector3(sunDir).phi), az: new THREE.Spherical().setFromVector3(sunDir).theta, sun: sun.color.clone(), sunI: sun.intensity, hemi: hemi.color.clone(), hemiI: hemi.intensity, fog: scene.fog.color.clone(), exp: renderer.toneMappingExposure, turb: su.turbidity.value, ray: su.rayleigh.value, sky: water ? water.material.uniforms.uSky.value.clone() : new THREE.Color() });
  const f = duskFrom, L = THREE.MathUtils.lerp;
  sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - L(f.elev, DUSK.elev, k)), f.az); su.sunPosition.value.copy(sunDir);
  sun.position.copy(sunDir).multiplyScalar(360).add(HOME); sun.color.copy(f.sun).lerp(DUSK.sun, k); sun.intensity = L(f.sunI, DUSK.sunI, k);
  hemi.color.copy(f.hemi).lerp(DUSK.hemi, k); hemi.intensity = L(f.hemiI, DUSK.hemiI, k); scene.fog.color.copy(f.fog).lerp(DUSK.fog, k);
  renderer.toneMappingExposure = L(f.exp, DUSK.exp, k); su.turbidity.value = L(f.turb, DUSK.turb, k); su.rayleigh.value = L(f.ray, DUSK.ray, k);
  if (water) { const u = water.material.uniforms; u.uSunDir.value.copy(sunDir); u.uSunCol.value.copy(sun.color); u.uSky.value.copy(f.sky).lerp(DUSK.sky, k); }
}
// bridges
for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) if (W.tileAt(c, r) === 'B') {
  const [cx, cz] = W.tileCenter(c, r);
  const horiz = 'RDFB'.includes(W.tileAt(c - 1, r) || '') || 'RDFB'.includes(W.tileAt(c + 1, r) || '');
  const parts = [];
  for (let i = 0; i < 14; i++) parts.push(P.paint(new THREE.BoxGeometry(0.44, 0.16, 2.2).translate(-3.1 + i * 0.48, 0, 0), i % 2 ? 0x8B6A45 : 0x7A5A3A));
  for (const s of [-1, 1]) { parts.push(P.paint(new THREE.BoxGeometry(6.8, 0.1, 0.1).translate(0, 0.6, s * 1.05), 0x5B3B22)); for (let i = 0; i < 7; i++) parts.push(P.paint(new THREE.BoxGeometry(0.1, 0.65, 0.1).translate(-3.2 + i * 1.07, 0.3, s * 1.05), 0x5B3B22)); }
  const m = new THREE.Mesh(P.merge(parts), propMat); m.scale.setScalar(0.5);
  const hb = Math.max(W.heightAt(cx - 1.7, cz), W.heightAt(cx + 1.7, cz), W.heightAt(cx, cz - 1.7), W.heightAt(cx, cz + 1.7), 0.6);
  m.position.set(cx, Math.min(hb, 2.2) + 0.05, cz); if (!horiz) m.rotation.y = Math.PI / 2;
  m.castShadow = m.receiveShadow = true; scene.add(m);
}

// ---------------------------------------------------------------- volcano smoke, clouds, ambient boats
const smokeTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
PW.smokeTex = smokeTex;
const crater = new THREE.Vector3(W.VOLCANO[0], W.heightAt(W.VOLCANO[0] + 4.6 * W.K, W.VOLCANO[1]), W.VOLCANO[1]);
const smoke = [];
for (let i = 0; i < 30; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0x8a8580, transparent: true, depthWrite: false, opacity: 0 }));
  s.userData.t = i / 30; if (!W.FLAT) { scene.add(s); smoke.push(s); }
}
const lavaLight = new THREE.PointLight(0xff6a20, 60, 30, 1.6); lavaLight.position.copy(crater).add(new THREE.Vector3(0, 2, 0)); if (!W.FLAT) scene.add(lavaLight);
const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, transparent: true, opacity: 0.8, emissive: 0xffc9a0, emissiveIntensity: 0.05, color: 0xf3e6dc, depthWrite: false });
for (let i = 0; i < 11; i++) {
  const m = new THREE.Mesh(P.cloudGeo(i + 3), cloudMat);
  m.position.set(-180 + R() * 360, 48 + R() * 18, W.FZ - 80 + R() * 160); m.scale.setScalar(0.6 + R() * 0.6);
  m.userData.sp = 2.2 + R() * 1.6; scene.add(m); clouds.push(m);
}
// birds: small V-formation flocks circling the island
const birdMat = new THREE.MeshStandardMaterial({ color: 0x2d2a2a, flatShading: true, side: THREE.DoubleSide, roughness: 1 });
const wingGeo = (s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.35, s * 1.5, 0.1, -0.05], 3)); g.computeVertexNormals(); return g; };
const bodyGeo = new THREE.ConeGeometry(0.16, 1.0, 4).rotateZ(-Math.PI / 2);
const flocks = [];
for (const [cx, cz, rx, rz, y, sp, n] of [[4, W.FZ, 48, 36, 22, 0.07, 6], [-20, W.FZ + 18, 30, 22, 18, -0.09, 4], [26, W.FZ - 18, 34, 26, 26, 0.07, 5]]) {
  const birds = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); const body = new THREE.Mesh(bodyGeo, birdMat);
    const l = new THREE.Mesh(wingGeo(1), birdMat), r = new THREE.Mesh(wingGeo(-1), birdMat);
    l.rotation.order = r.rotation.order = 'YXZ'; l.rotation.y = -Math.PI / 2; r.rotation.y = -Math.PI / 2;
    g.add(body, l, r); g.scale.setScalar(1.1); scene.add(g);
    const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
    birds.push({ g, l, r, off: new THREE.Vector3(-row * 1.8, (R() - 0.5) * 0.6, i ? side * row * 1.6 : 0), ph: R() * 6 });
  }
  flocks.push({ cx, cz, rx, rz, y, sp, a: R() * 6.28, birds });
}
// ships: prau sailing on wide loops around the island
const boatGeo = P.sailboatGeo(); const boats = [];
for (const [rx, rz, sp, a0] of [[80, 64, 0.02, 0], [80, 64, 0.02, 3.2], [92, 72, -0.016, 1.4], [92, 72, -0.016, 4.6]]) {
  const m = new THREE.Mesh(boatGeo, propMatDS); m.castShadow = true; m.scale.setScalar(1.2); scene.add(m);
  boats.push({ m, cx: W.AXIS, cz: W.FZ, rx, rz, sp, a: a0 });
}

// ---------------------------------------------------------------- post
// pmndrs/postprocessing: one merged effect pass (bloom for skills/auras/fire, outline on the selected unit, soft vignette, tone mapping)
const composer = new PP.EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: isMobile ? 0 : 4 });
composer.addPass(new PP.RenderPass(scene, camera));
if (PADANG) { const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight); Object.assign(ao.configuration, { aoRadius: 2.2, distanceFalloff: 1.0, intensity: 2.4, color: new THREE.Color(0x1a2410), halfRes: isMobile, gammaCorrection: false }); ao.setQualityMode(isMobile ? 'Performance' : 'Medium'); composer.addPass(ao); }
const bloomFx = new PP.BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.05, luminanceSmoothing: 0.2, intensity: 0.7, radius: 0.6 });
const outlineFx = new PP.OutlineEffect(scene, camera, { edgeStrength: 4, pulseSpeed: 0.35, visibleEdgeColor: 0xFFE7A0, hiddenEdgeColor: 0x9a7a2a, blur: true, xRay: true, multisampling: 0 });
const vignetteFx = new PP.VignetteEffect({ darkness: 0.38, offset: 0.32 });
const toneFx = new PP.ToneMappingEffect({ mode: PP.ToneMappingMode.NEUTRAL });
const extraFx = STYLE === 'miniatur' ? [new PP.TiltShiftEffect({ focusArea: 0.55, feather: 0.25, kernelSize: PP.KernelSize.MEDIUM })] : [];
composer.addPass(new PP.EffectPass(camera, bloomFx, outlineFx, ...extraFx, vignetteFx, toneFx));
function applyQuality() {
  const dpr = quality === 2 ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight);
  const ms = quality === 2 ? 4096 : 2048; sun.shadow.mapSize.set(ms, ms);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
}
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- UI basics
const $ = (id) => document.getElementById(id);
$('btn-menu').innerHTML = ic('hamburger-menu'); $('btn-zoom').innerHTML = ic('magnifying-glass'); $('btn-end').innerHTML = ic('hourglass') + '<span style="font:900 13px system-ui;margin-left:4px">Akhiri Giliran</span>';
$('btn-menu').onclick = (e) => { e.stopPropagation(); $('menu').classList.toggle('on'); };
$('menu').appendChild($('btn-anim'));
$('btn-grid').onclick = (e) => { gridU.uGridOn.value = gridU.uGridOn.value ? 0 : 1; e.currentTarget.classList.toggle('off', !gridU.uGridOn.value); };
$('btn-home').onclick = () => game.flyTo(homeView());
$('btn-zoom').onclick = (e) => { e.stopPropagation(); camZoom = camZoom === 'jauh' ? 'dekat' : 'jauh'; e.currentTarget.innerHTML = ic(camZoom === 'jauh' ? 'magnifying-glass' : 'magnifying-glass', camZoom === 'jauh' ? '' : 'y'); e.currentTarget.dataset.tip = camZoom === 'jauh' ? 'Kamera agak dekat. Ketuk untuk lebih dekat.' : 'Kamera dekat. Ketuk untuk agak menjauh.';
  const off = new THREE.Vector3().subVectors(camera.position, controls.target).setLength((innerHeight > innerWidth ? 1.5 : 1) * CAM_ZOOM[camZoom]); game.flyTo({ pos: controls.target.clone().add(off), target: controls.target.clone() }, 0.4); };
$('btn-q').onclick = (e) => { quality = quality === 2 ? 1 : 2; applyQuality(); e.currentTarget.textContent = quality === 2 ? 'HD' : 'SD'; };

setTime('sore');
// per-style grading on the canvas + tilt-shift for the miniature look
{
  const cv = renderer.domElement;
  const grade = { rimba: 'saturate(1.08) contrast(1.08) brightness(1.0)', padang: 'saturate(0.8) contrast(1.06) brightness(0.95) sepia(0.1)', mungil: 'saturate(1.3) brightness(1.06) contrast(1.02)', matte: COZY ? 'saturate(1.12) brightness(1.04) contrast(0.97)' : 'saturate(0.92)', lowpoly: '', kartun: 'saturate(1.18) contrast(1.08)', halus: 'saturate(0.7) brightness(1.12) contrast(0.88) sepia(0.08)', blok: 'saturate(1.25) contrast(1.05) brightness(1.06)', ceria: 'saturate(1.45) contrast(1.06) brightness(1.08)', voxel: 'saturate(1.1) contrast(1.08)', miniatur: 'saturate(1.22) contrast(1.12) brightness(1.03)' }[STYLE];
  cv.style.filter = grade;
  if (STYLE === 'halus') { renderer.toneMappingExposure *= 1.06; hemi.intensity *= 1.5; }
  if (MATTE) { // softer late-afternoon light, gentle shadows
    sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 34), THREE.MathUtils.degToRad(-58));
    sun.position.copy(sunDir).multiplyScalar(360).add(HOME); sun.color.setHex(0xffdcb4); sun.intensity = 2.6; hemi.intensity = 0.75;
    hemi.color.setHex(0xe8f0ff); hemi.groundColor.setHex(0x8a9a6a); renderer.toneMappingExposure = 0.92;
    if (water) water.material.uniforms.uSunDir.value.copy(sunDir);
  }
  if (STYLE === 'kartun') { hemi.intensity *= 1.3; }
  if (PADANG) { sun.intensity = 2.9; sun.color.setHex(0xfff0d6); hemi.intensity = 0.62; hemi.groundColor.setHex(0x4a5a32); if (water) { water.material.uniforms.uShallow.value.setHex(0x3FB9B0); water.material.uniforms.uDeep.value.setHex(0x1B6E78); } }
  if (RIMBA) { scene.environmentIntensity = 0.32; sun.intensity = 2.28; sun.color.setHex(0xfff1d2); hemi.intensity = 0.75; hemi.groundColor.setHex(0x3d5a26); if (water) { water.material.uniforms.uShallow.value.setHex(0x548985); water.material.uniforms.uDeep.value.setHex(0x244950); } }
  if (MUNGIL) { hemi.intensity *= 1.55; sun.intensity = 2.3; hemi.groundColor.setHex(0xb0c890); renderer.toneMappingExposure = 1.0; }
  if (GLOSSY) { hemi.intensity *= 1.8; scene.environmentIntensity = 0.9; [terrainMat, propMat, propMatDS].forEach((m) => { m.roughness = 0.32; }); }
  if (VOXEL) { hemi.intensity *= 1.5; [terrainMat, propMat, propMatDS].forEach((m) => { m.roughness = 0.95; }); }
  else if (BLOCKY) { hemi.intensity *= 1.6; [terrainMat, propMat, propMatDS].forEach((m) => { m.roughness = 0.38; m.metalness = 0; }); }
  if (STYLE === 'miniatur' && false) {
    for (const side of ['top', 'bottom']) {
      const d = document.createElement('div');
      d.style.cssText = `position:fixed;left:0;right:0;${side}:0;height:40%;pointer-events:none;z-index:1;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);` +
        `mask-image:linear-gradient(to ${side === 'top' ? 'bottom' : 'top'},#000,transparent);-webkit-mask-image:linear-gradient(to ${side === 'top' ? 'bottom' : 'top'},#000,transparent);`;
      document.getElementById('app').appendChild(d);
    }
    const v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse at center,transparent 55%,rgba(30,15,5,.45))'; document.getElementById('app').appendChild(v);
  }
  const NAMES = { matte: 'Matte', lowpoly: 'Lowpoly', kartun: 'Kartun', halus: 'Halus', miniatur: 'Miniatur', blok: 'Blok', ceria: 'Ceria', voxel: 'Voxel' };
  const b = document.getElementById('btn-style');
  if (b) { const LOOKS = ['rimba', 'matte', 'cozy', 'kartun', 'miniatur', 'mungil', 'padang'], LN = { rimba: 'Rimba tropis', padang: 'Padang semi-realistis', matte: 'Lowpoly', cozy: 'Cozy halus', kartun: 'Kartun cel-shading', miniatur: 'Miniatur diorama', mungil: 'Pulau Mungil' }; const cur = params.get('style') && LOOKS.includes(params.get('style')) ? params.get('style') : 'matte';
    b.textContent = '🎨'; b.dataset.tip = '<b>Gaya visual: ' + LN[cur] + '</b>Ketuk untuk mencoba gaya berikutnya (halaman dimuat ulang).';
    b.onclick = () => { const n = LOOKS[(LOOKS.indexOf(cur) + 1) % LOOKS.length]; const u = new URL(location.href); u.searchParams.set('style', n); location.href = u.toString(); }; }
}
applyQuality(); frameDefault();
if (params.get('cam')) { const [x, y, z, tx, ty, tz] = params.get('cam').split(',').map(Number); controls.target.set(tx, ty, tz); camera.position.set(x, y, z); controls.update(); }

if (params.get('noterrain')) terrain.visible = false;
const ctx = { outlineFx, forts, flagTex, flagURL, flagMats, makeBanner, setDusk, TEAM_HEX, THREE, scene, camera, controls, renderer, terrain, water, tileTex, teamTex, fogTex, gridU, W, R, params, homeView, smokeTex, isMobile };
// map theme hook (layout and rules stay fixed)
const theme = getTheme(params);
if (theme.grade) renderer.domElement.style.filter = theme.grade;
if (theme.light) theme.light({ sun, hemi, scene, renderer });
if (theme.decorate) theme.decorate(ctx);
ctx.theme = theme;
const game = initGame(ctx);
PW.game = game; PW.camera = camera; PW.controls = controls; PW.THREE = THREE; PW.scene = scene;

let occT = 0, occKey = ''; const shrunk = new Set(); const _m4 = new THREE.Matrix4(), _sc = new THREE.Matrix4().makeScale(0.3, 0.3, 0.3);
function updateOcclusion() {
  const want = new Set();
  const cam = camera.position, fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
  const sx = Math.round(-Math.sign(fwd.x) * (Math.abs(fwd.x) > 0.38 ? 1 : 0)), sz = Math.round(-Math.sign(fwd.z) * (Math.abs(fwd.z) > 0.38 ? 1 : 0));
  for (const u of PW_units) if (!u.dead) { want.add(u.c + ',' + u.r); want.add((u.c + sx) + ',' + (u.r + sz)); if (sx) want.add((u.c + sx) + ',' + u.r); if (sz) want.add(u.c + ',' + (u.r + sz)); }
  const key = [...want].sort().join('|'); if (key === occKey) return; occKey = key;
  const dirty = new Set();
  const apply = (k, small) => { for (const e of tallByTile.get(k) || []) { if (small) { const p = new THREE.Vector3().setFromMatrixPosition(e.mat); _m4.copy(e.mat).premultiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)).premultiply(_sc).premultiply(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)); e.m.setMatrixAt(e.i, _m4); } else e.m.setMatrixAt(e.i, e.mat); dirty.add(e.m); } };
  for (const k of shrunk) if (!want.has(k)) { apply(k, false); shrunk.delete(k); }
  for (const k of want) if (!shrunk.has(k) && tallByTile.has(k)) { apply(k, true); shrunk.add(k); }
  for (const m of dirty) m.instanceMatrix.needsUpdate = true;
}
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0, fpsChecked = false;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime; flagT.value = t;
  gridU.uTime.value = t; if (window.PW_smoke) window.PW_smoke(t);
  for (const s of smoke) {
    s.userData.t = (s.userData.t + dt * 0.045) % 1; const k = s.userData.t;
    s.position.set(crater.x + k * 12 + Math.sin(k * 9 + s.id) * 1.2, crater.y + 1 + k * 24, crater.z - k * 6 + Math.cos(k * 7 + s.id));
    const sz = 3 + k * 12; s.scale.set(sz, sz, 1); s.material.opacity = Math.min(1, k * 6) * (1 - k) * 0.7;
    const cc = 0.35 + k * 0.45; s.material.color.setRGB(cc, cc * 0.97, cc * 0.95);
  }
  lavaLight.intensity = 55 + Math.sin(t * 3.1) * 12;
  const camD = camera.position.distanceTo(controls.target);
  cloudMat.opacity = THREE.MathUtils.clamp((camD - 80) / 200, 0.1, 0.75);
  for (const c of clouds) { c.position.x += dt * c.userData.sp; c.position.z += dt * 0.6; if (c.position.x > 190) { c.position.x = -190; c.position.z = W.FZ - 80 + R() * 160; } if (c.position.z > W.FZ + 90) c.position.z = W.FZ - 90; }
  for (const f of flocks) {
    f.a += dt * f.sp; const dir = Math.sign(f.sp);
    const x = f.cx + Math.cos(f.a) * f.rx, z = f.cz + Math.sin(f.a) * f.rz;
    const vx = -Math.sin(f.a) * f.rx * dir, vz = Math.cos(f.a) * f.rz * dir; const yaw = Math.atan2(-vz, vx);
    for (const b of f.birds) {
      const o = b.off.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      b.g.position.set(x + o.x, f.y + o.y + Math.sin(t * 1.3 + b.ph) * 0.4, z + o.z); b.g.rotation.y = yaw;
      const fl = Math.sin(t * 9 + b.ph) * 0.6; b.l.rotation.x = fl; b.r.rotation.x = -fl;
    }
  }
  for (const b of boats) {
    b.a += dt * b.sp; const x = b.cx + Math.cos(b.a) * b.rx, z = b.cz + Math.sin(b.a) * b.rz;
    const dir = Math.sign(b.sp), vx = -Math.sin(b.a) * b.rx * dir, vz = Math.cos(b.a) * b.rz * dir;
    b.m.position.set(x, 0.12 + Math.sin(t * 1.6 + b.a * 10) * 0.1, z);
    b.m.rotation.set(Math.sin(t * 1.3 + b.a) * 0.05, Math.atan2(-vz, vx), Math.sin(t * 1.1 + b.a) * 0.06);
  }
  game.update(dt, t);
  // trees on a tile with a unit (or right in front of it) shrink to bushes so units stay visible
  occT += dt; if (occT > 0.25) { occT = 0; updateOcclusion(); }
  controls.update();
  composer.render();
  if (!fpsChecked && !params.get('q') && t > 1) { fpsAcc += dt; fpsN++; if (t > 3) { fpsChecked = true; PW.fps = fpsN / fpsAcc; if (PW.fps < 40 && quality === 2) { quality = 1; applyQuality(); $('btn-q').textContent = 'Hemat'; } } }
  requestAnimationFrame(loop);
}
$('btn-q').textContent = quality === 2 ? 'HD' : 'SD';
$('loading').remove();
PW.ready = true;
loop();

// Fit a complete command row between the roster and the end-turn control.
function fitCommandRow() {
  const bar = $('cbar'), end = $('btn-end');
  if (!bar.offsetWidth) return;
  const edge = end.offsetWidth ? end.getBoundingClientRect().left - 16 : innerWidth - 14;
  const left = Math.max(68, $('roster').getBoundingClientRect().right + 10);
  const scale = Math.min(1, (edge - left) / bar.offsetWidth);
  bar.style.left = (left + edge) / 2 + 'px';
  bar.style.transform = 'translateX(-50%) scale(' + Math.max(.36,scale) + ')';
}
const hudObserver = new ResizeObserver(fitCommandRow);
for (const id of ['cbar','btn-end','roster']) hudObserver.observe($(id));
addEventListener('resize',fitCommandRow);
