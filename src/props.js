// Low-poly prop geometry (vertex-coloured, merged) for Tahta Nusa.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _c = new THREE.Color();
export function paint(geo, hex, jitter = 0) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    _c.setHex(hex);
    const j = 1 + (Math.random() - 0.5) * jitter;
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = _c.r * j; col[(i + k) * 3 + 1] = _c.g * j; col[(i + k) * 3 + 2] = _c.b * j; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}
export function merge(parts, keepNormals = false) {
  const g = mergeGeometries(parts.map((p) => { const q = p.index ? p.toNonIndexed() : p; if (q.attributes.uv) q.deleteAttribute('uv'); if (!keepNormals && q.attributes.normal) q.deleteAttribute('normal'); return q; }));
  if (!keepNormals) g.computeVertexNormals();
  return g;
}
// soft round blob (smooth radial normals) for canopies and bushes
function blob(r, x, y, z, hex, sy = 1) {
  const g = paint(new THREE.IcosahedronGeometry(r, 1), hex, 0.06);
  const pos = g.attributes.position, nrm = new Float32Array(pos.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).normalize(); nrm.set([v.x, v.y, v.z], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.scale(1, sy, 1); g.translate(x, y, z); return g;
}
const T = (g, x, y, z) => { g.translate(x, y, z); return g; };

export function palmGeo(variant = 0) {
  const parts = [];
  const H = 4.2 + variant * 0.6, bend = 0.9 + variant * 0.4;
  const trunk = new THREE.CylinderGeometry(0.13, 0.22, H, 6, 7);
  trunk.translate(0, H / 2, 0);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / H; p.setX(i, p.getX(i) + y * y * bend); }
  parts.push(paint(trunk, 0x8B6A45, 0.25));
  const top = new THREE.Vector3(bend, H, 0);
  const nLeaf = 8;
  for (let i = 0; i < nLeaf; i++) {
    const L = 2.2 + (i % 2) * 0.4, w = 0.42;
    const v = [0, 0, 0, L * 0.45, 0.32, -w, L * 0.45, 0.42, 0, L * 0.45, 0.32, w, L, -0.75, 0];
    const idx = [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4];
    const leaf = new THREE.BufferGeometry();
    const pos = []; for (const k of idx) pos.push(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]);
    leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    leaf.rotateZ(-0.12 - (i % 3) * 0.12);
    leaf.rotateY((i / nLeaf) * Math.PI * 2 + variant);
    leaf.translate(top.x, top.y, top.z);
    parts.push(paint(leaf, i % 2 ? 0x4E9F3D : 0x3F8A35, 0.2));
  }
  for (let i = 0; i < 3; i++) {
    const nut = new THREE.IcosahedronGeometry(0.16, 0);
    nut.translate(top.x + Math.cos(i * 2.1) * 0.22, top.y - 0.2, Math.sin(i * 2.1) * 0.22);
    parts.push(paint(nut, 0x6E4F23));
  }
  return merge(parts);
}

export function treeGeo(variant = 0) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.14, 0.24, 1.5, 5);
  parts.push(paint(T(trunk, 0, 0.75, 0), 0x6B4A2E));
  const greens = variant === 0 ? [0x3F8F3A, 0x4E9F3D, 0x37813A] : [0x2E7D4F, 0x3A8B4E, 0x266B43];
  const blobs = [[0, 2.1, 0, 1.25], [0.75, 1.7, 0.3, 0.85], [-0.65, 1.8, -0.25, 0.9], [0.1, 2.7, -0.2, 0.8]];
  blobs.forEach(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.rotateY(i); parts.push(paint(T(g, x, y, z), greens[i % 3], 0.18));
  });
  return merge(parts);
}
export function pineGeo(cols = [0x2B6B3E, 0x2F7543, 0x357D48]) {
  const parts = [];
  parts.push(paint(T(new THREE.CylinderGeometry(0.1, 0.16, 1.2, 5), 0, 0.6, 0), 0x5A3E28));
  [[1.1, 1.6, 1.3], [0.85, 1.4, 2.2], [0.55, 1.2, 3.0]].forEach(([r, h, y], i) => {
    parts.push(paint(T(new THREE.ConeGeometry(r, h, 6), 0, y, 0), cols[i], 0.15));
  });
  return merge(parts);
}

export function bushGeo() {
  const parts = [];
  [[0, 0.35, 0, 0.55], [0.45, 0.3, 0.1, 0.4], [-0.35, 0.28, 0.2, 0.38]].forEach(([x, y, z, r], i) =>
    parts.push(paint(T(new THREE.IcosahedronGeometry(r, 0), x, y, z), [0x4E9F3D, 0x5DB04B, 0x3E8E3F][i], 0.2)));
  return merge(parts);
}

export function rockGeo(seed = 0, hex = 0x77706A) {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const p = g.attributes.position;
  let s = seed * 9.13 + 1;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s % 1000) / 1000; };
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, 0.75 + rnd() * 0.5);
    const k = seen.get(key);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k);
  }
  return merge([paint(g, hex, 0.2)]);
}

function prism(w, h, d) { // gable roof, ridge along X
  const g = new THREE.CylinderGeometry(1, 1, d, 3, 1);
  g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2);
  g.rotateX(0); g.scale(w / 1.732 * 1.0, h / 1.5, 1);
  // ridge along z by default after rotations -> rotate so ridge along x
  g.rotateY(Math.PI / 2);
  return g;
}

// rumah kayu panggung jaman kerajaan: teak walls, wooden shutters, hipped (limasan) roof of ijuk thatch or terracotta
export function houseGeo(roofHex = 0x5A4630, wallHex = 0x9A6238) {
  // rumah panggung: stone footings, tall timber stilts, woven bamboo walls, veranda, layered thatched gable roof
  const parts = [], B = (w, h, d, x, y, z, c, j = 0) => parts.push(paint(T(new THREE.BoxGeometry(w, h, d), x, y, z), c, j));
  const red = roofHex !== 0x5A4630;
  const wood = 0x5E3B22, woodL = 0x7A5130, stone = 0x8C877C;
  const bamboo = red ? 0xC9A46A : 0xB8955C, bambooD = red ? 0xA9844E : 0x987642;
  const thatch = red ? 0x8E4B2A : 0x6B5434, thatchL = red ? 0xA85E36 : 0x84694A, thatchD = red ? 0x6E3820 : 0x4E3C25;
  const straw = roofHex === 0x9C7E4E || roofHex === 0x7E6440; // rimba: dry straw (alang-alang) roofs
  const [th2, thL2, thD2] = roofHex === 0x9C7E4E ? [0xA8884F, 0xC2A263, 0x7E6438] : [0x8C7346, 0xA68A57, 0x65512F];
  const thatchF = straw ? th2 : thatch, thatchLF = straw ? thL2 : thatchL, thatchDF = straw ? thD2 : thatchD;
  const legH = 0.95, fy = legH + 0.06;
  for (const x of [-0.85, 0, 0.85]) for (const z of [-0.6, 0.6, 1.15]) { B(0.24, 0.14, 0.24, x, 0.07, z, stone, 0.1); B(0.11, legH - 0.1, 0.11, x, 0.1 + (legH - 0.1) / 2, z, wood, 0.05); }
  for (const z of [-0.6, 0.6]) B(1.9, 0.06, 0.06, 0, 0.45, z, wood);                       // cross braces
  B(2.0, 0.1, 2.0, 0, fy, 0.27, woodL, 0.05);                                              // floor incl. veranda
  for (let i = 0; i < 9; i++) B(0.03, 0.02, 2.0, -0.9 + i * 0.225, fy + 0.055, 0.27, 0x6A4428);   // floor planks
  const wy = fy + 0.05, wh = 1.0;
  // woven bamboo walls: alternating vertical slats give a gedek texture
  for (const [len, ax, off] of [[1.8, 'x', -0.62], [1.8, 'x', 0.62], [1.24, 'z', -0.9], [1.24, 'z', 0.9]]) {
    const n = Math.round(len / 0.1);
    for (let k = 0; k < n; k++) {
      const t = -len / 2 + (k + 0.5) * (len / n), c = k % 2 ? bamboo : bambooD;
      if (ax === 'x') { if (off > 0 && t > 0.15 && t < 0.6) continue; B(len / n, wh, 0.05, t, wy + wh / 2, off, c, 0.04); }
      else B(0.05, wh, len / n, off, wy + wh / 2, t, c, 0.04);
    }
    for (const yy of [0.04, 0.5, 0.96]) { if (ax === 'x') B(len + 0.04, 0.05, 0.07, 0, wy + yy, off, wood); else B(0.07, 0.05, len + 0.04, off, wy + yy, 0, wood); }
  }
  for (const x of [-0.92, 0.92]) for (const z of [-0.64, 0.64]) B(0.1, wh + 0.1, 0.1, x, wy + wh / 2, z, wood);
  B(0.45, 0.82, 0.04, 0.37, wy + 0.41, 0.6, 0x3A2414);                                     // dark doorway
  for (const [x, z, rot] of [[-0.45, 0.65, 0], [0.93, -0.05, 1], [-0.93, -0.05, 1]]) {     // window with lattice
    const w = new THREE.BoxGeometry(0.38, 0.3, 0.04); if (rot) w.rotateY(Math.PI / 2); w.translate(x, wy + 0.6, z); parts.push(paint(w, 0x2E1C10));
    for (const dx of [-0.1, 0, 0.1]) { const b = new THREE.BoxGeometry(0.025, 0.3, 0.05); if (rot) { b.translate(0, 0, dx); b.translate(x, wy + 0.6, z); } else b.translate(x + dx, wy + 0.6, z); parts.push(paint(b, woodL)); }
  }
  // veranda railing + posts
  for (const x of [-0.95, 0.95]) B(0.08, 1.15, 0.08, x, fy + 0.6, 1.22, wood);
  B(1.0, 0.05, 0.05, -0.45, fy + 0.42, 1.24, woodL); for (let k = 0; k < 6; k++) B(0.035, 0.38, 0.035, -0.9 + k * 0.17, fy + 0.22, 1.24, woodL);
  for (let i = 0; i < 4; i++) B(0.42, 0.05, 0.16, 0.37, fy - 0.15 - i * 0.24, 1.38 + i * 0.16, woodL);     // ladder
  for (const sx of [-1, 1]) { const r = new THREE.BoxGeometry(0.05, 1.15, 0.05); r.rotateX(0.55); r.translate(0.37 + sx * 0.23, fy - 0.45, 1.58); parts.push(paint(r, wood)); }
  // layered gable roof: steep thatchF slabs, overhanging eaves, gable ends, ridge with upturned horns
  const ry0 = wy + wh + 0.02, rise = 1.15, half = 1.15, slope = Math.atan2(rise, half), slab = Math.hypot(rise, half) + 0.25;
  for (const sz of [-1, 1]) for (let l = 0; l < 3; l++) {
    parts.push(paint(T(rotSlab(2.55 - l * 0.08, slab - l * 0.35, slope, sz), 0, ry0 + rise + 0.04 + l * 0.07, 0), [thatchF, thatchLF, thatchDF][l], 0.1));
  }
  const gab = new THREE.BufferGeometry();
  gab.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -half + 0.05, 0, 0, half - 0.05, 0, rise - 0.05, 0], 3));
  for (const sx of [-1, 1]) { const g = gab.clone(); g.translate(sx * 0.93, ry0, 0); if (sx < 0) { g.index = null; const a = g.attributes.position.array; [a[3], a[4], a[5], a[6], a[7], a[8]] = [a[6], a[7], a[8], a[3], a[4], a[5]]; } parts.push(paint(g, bambooD)); }
  B(2.75, 0.12, 0.14, 0, ry0 + rise + 0.12, 0, thatchDF);
  for (const sx of [-1, 1]) { const h = new THREE.ConeGeometry(0.06, 0.45, 4); h.rotateZ(-sx * 0.5); h.translate(sx * 1.42, ry0 + rise + 0.3, 0); parts.push(paint(h, thatchDF)); }
  return merge(parts);
}
// one thatchF slab of a gable roof: hinged at the ridge (y=0,z=0), sloping down toward side sz (+1 front / -1 back)
function rotSlab(w, len, slope, sz) {
  const g = new THREE.BoxGeometry(w, 0.09, len); g.translate(0, 0, len / 2); g.rotateX(slope); if (sz < 0) g.rotateY(Math.PI); return g;
}
// lumbung padi: small raised granary with a tall thatched roof
export function lumbungGeo() {
  const parts = [], B = (w, h, d, x, y, z, c) => parts.push(paint(T(new THREE.BoxGeometry(w, h, d), x, y, z), c));
  for (const x of [-0.4, 0.4]) for (const z of [-0.35, 0.35]) B(0.12, 0.7, 0.12, x, 0.35, z, 0x6E4325);
  for (const x of [-0.4, 0.4]) for (const z of [-0.35, 0.35]) parts.push(paint(T(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 8), x, 0.62, z), 0x4A2C17)); // rat guards
  B(1.0, 0.08, 0.9, 0, 0.74, 0, 0x8A5530);
  B(0.9, 0.55, 0.8, 0, 1.05, 0, 0xA0703F);
  const roof = new THREE.CylinderGeometry(0.08, 0.95, 1.1, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(1.1, 1, 1); roof.translate(0, 1.85, 0); parts.push(paint(roof, 0x7A5A2E, 0.08));
  return merge(parts);
}
// sumur: stone well with a little roof
export function sumurGeo() {
  const parts = [];
  const ring = new THREE.CylinderGeometry(0.42, 0.46, 0.5, 10, 1, true); ring.translate(0, 0.25, 0); parts.push(paint(ring, 0x8E9099, 0.08));
  parts.push(paint(T(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 10), 0, 0.42, 0), 0x2E5E7A));
  for (const x of [-0.42, 0.42]) parts.push(paint(T(new THREE.BoxGeometry(0.08, 1.0, 0.08), x, 0.75, 0), 0x6E4325));
  const bar = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6); bar.rotateZ(Math.PI / 2); bar.translate(0, 1.05, 0); parts.push(paint(bar, 0x4A2C17));
  const roof = new THREE.CylinderGeometry(0.02, 0.75, 0.4, 4, 1); roof.rotateY(Math.PI / 4); roof.translate(0, 1.42, 0); parts.push(paint(roof, 0x7A5A2E));
  parts.push(paint(T(new THREE.CylinderGeometry(0.1, 0.08, 0.16, 8), 0.12, 0.85, 0), 0x5A3A20)); // bucket
  return merge(parts);
}
// pagar bambu
export function fenceGeo(len = 2.4) {
  const parts = [], n = Math.round(len / 0.22);
  for (let i = 0; i <= n; i++) { const h = 0.5 + (i % 2) * 0.08; parts.push(paint(T(new THREE.CylinderGeometry(0.045, 0.05, h, 5), -len / 2 + i * (len / n), h / 2, 0), i % 3 ? 0xC9B26B : 0xB59B55)); }
  for (const y of [0.18, 0.36]) { const r = new THREE.CylinderGeometry(0.035, 0.035, len, 5); r.rotateZ(Math.PI / 2); r.translate(0, y, 0.05); parts.push(paint(r, 0xA88C48)); }
  return merge(parts);
}
// obor bambu (torch)
export function lampGeo() {
  const parts = [];
  parts.push(paint(T(new THREE.CylinderGeometry(0.05, 0.06, 1.6, 6), 0, 0.8, 0), 0xC9B26B));
  for (const y of [0.4, 0.9, 1.35]) parts.push(paint(T(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 6), 0, y, 0), 0x9C8443));
  parts.push(paint(T(new THREE.CylinderGeometry(0.11, 0.07, 0.2, 6), 0, 1.68, 0), 0x5A3A20));
  parts.push(paint(T(new THREE.ConeGeometry(0.11, 0.32, 6), 0, 1.93, 0), 0xFFB13B));
  parts.push(paint(T(new THREE.ConeGeometry(0.06, 0.2, 6), 0, 2.02, 0), 0xFFE08A));
  return merge(parts);
}
// gentong (clay water jar)
export function potGeo() {
  const parts = [];
  const g = new THREE.SphereGeometry(0.26, 8, 6); g.scale(1, 1.1, 1); g.translate(0, 0.28, 0); parts.push(paint(g, 0x9C4F2E, 0.06));
  parts.push(paint(T(new THREE.CylinderGeometry(0.15, 0.17, 0.1, 8), 0, 0.57, 0), 0x86412A));
  return merge(parts);
}
export function sailboatGeo() {
  const parts = [];
  const shape = new THREE.Shape(); shape.moveTo(-1.5, -0.55); shape.lineTo(1.2, -0.55); shape.lineTo(2.0, 0); shape.lineTo(1.2, 0.55); shape.lineTo(-1.5, 0.55); shape.lineTo(-1.6, 0); shape.closePath();
  const hull = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }); hull.rotateX(-Math.PI / 2); hull.translate(0, -0.25, 0);
  const p = hull.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * 0.86); p.setZ(i, p.getZ(i) * 0.7); }
  parts.push(paint(hull, 0xD9533B));
  const deck = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }); deck.rotateX(-Math.PI / 2); deck.scale(0.97, 1, 0.92); deck.translate(0, 0.25, 0);
  parts.push(paint(deck, 0xE2A867));
  parts.push(paint(T(new THREE.BoxGeometry(3.6, 0.07, 1.16), 0.05, 0.12, 0), 0xF3E6CF));
  parts.push(paint(T(new THREE.CylinderGeometry(0.05, 0.06, 3.4, 6), 0.1, 1.95, 0), 0x6B4026));
  const tri = (pts, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); parts.push(paint(g, c)); };
  tri([0.1, 0.55, 0, 0.1, 3.55, 0, -1.55, 0.55, 0], 0xF1E3D0);
  tri([0.16, 0.6, 0, 1.75, 0.45, 0, 0.16, 3.2, 0], 0xF2B84B);
  parts.push(paint(T(new THREE.BoxGeometry(0.45, 0.28, 0.02), 0.32, 3.55, 0), 0xD9533B));
  return merge(parts);
}

export function candiGeo(scale = 1) {
  const parts = [];
  const stone = [0x7D7366, 0x6A6157, 0x8C8274];
  let y = 0, s = 7;
  for (let i = 0; i < 4; i++) {
    const h = 0.9;
    parts.push(paint(T(new THREE.BoxGeometry(s, h, s), 0, y + h / 2, 0), stone[i % 3], 0.08));
    // corner stupas
    if (i < 3) for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const st = new THREE.ConeGeometry(0.32, 0.9, 6); st.translate(cx * (s / 2 - 0.35), y + h + 0.45, cz * (s / 2 - 0.35));
      parts.push(paint(st, 0x7C7265));
    }
    y += h; s -= 1.45;
  }
  // stairs front
  for (let i = 0; i < 6; i++) parts.push(paint(T(new THREE.BoxGeometry(1.3, 0.3, 0.5), 0, i * 0.55 + 0.15, 3.7 - i * 0.55), 0x8D8273));
  // tower
  let tw = 2.3;
  for (let i = 0; i < 5; i++) {
    const h = i === 0 ? 1.6 : 0.7;
    parts.push(paint(T(new THREE.BoxGeometry(tw, h, tw), 0, y + h / 2, 0), stone[(i + 1) % 3], 0.06));
    y += h; tw *= 0.78;
  }
  parts.push(paint(T(new THREE.BoxGeometry(0.6, 1.0, 0.08), 0, y - 3.9 + 0.5 + 1.6, 1.16), 0x3A332C));
  parts.push(paint(T(new THREE.ConeGeometry(0.42, 1.3, 6), 0, y + 0.65, 0), 0x8D8273));
  const g = merge(parts); g.scale(scale, scale, scale); return g;
}

// keraton bata merah ala Majapahit: brick walls with capstones, split gate (candi bentar), corner meru shrines, tiered meru tower, team banners
export function fortGeo(teamHex) {
  // keraton: tall red-brick enclosure, split gate (candi bentar), corner meru shrines, pendopo and a tiered meru inside
  const parts = [], B = (w, h, d, x, y, z, c, j = 0) => parts.push(paint(T(new THREE.BoxGeometry(w, h, d), x, y, z), c, j));
  const brick = 0xA94E35, brickD = 0x8A3D28, brickL = 0xBE6346, cap = 0xD2BFA2, ijuk = 0x3E3122, ijukL = 0x55432E, wood = 0x5E3B22;
  const L = 3.4, H = 1.55, t = 0.3;
  const wall = (w, d, x, z) => { B(w, H, d, x, H / 2, z, brick, 0.08); B(w + 0.06, 0.12, d + 0.06, x, 0.06, z, brickD); B(w + 0.1, 0.1, d + 0.1, x, H + 0.05, z, cap);
    const n = Math.max(1, Math.round(Math.max(w, d) / 0.42)); for (let k = 0; k < n; k++) { const f = -0.5 + (k + 0.5) / n; B(0.16, 0.2, 0.16, x + (w > d ? f * w : 0), H + 0.2, z + (w > d ? 0 : f * d), brickL); }
    for (let k = 1; k < 5; k++) B(w + 0.02, 0.025, d + 0.02, x, k * H / 5, z, brickD); };
  wall(L, t, 0, -L / 2); wall(t, L, -L / 2, 0); wall(t, L, L / 2, 0);
  for (const sx of [-1, 1]) wall(L / 2 - 0.5, t, sx * (L / 4 + 0.25), L / 2);
  // candi bentar: split stepped gate towers
  for (const sx of [-1, 1]) { const x = sx * 0.45; let y = 0;
    for (const [w, h, c] of [[0.6, 1.3, brick], [0.52, 0.5, brickD], [0.44, 0.45, brickL], [0.34, 0.4, brick], [0.24, 0.35, brickD]]) { B(w, h, 0.62 - (0.6 - w) * 0.5, x - sx * (0.6 - w) * 0.3, y + h / 2, L / 2, c, 0.05); B(w + 0.06, 0.06, 0.68 - (0.6 - w) * 0.5, x - sx * (0.6 - w) * 0.3, y + h, L / 2, cap); y += h; }
    parts.push(paint(T(new THREE.ConeGeometry(0.09, 0.3, 4), x - sx * 0.2, y + 0.15, L / 2), cap)); }
  // corner shrines with tiered ijuk roofs
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = x * L / 2, pz = z * L / 2;
    B(0.62, 2.0, 0.62, px, 1.0, pz, brick, 0.05); B(0.72, 0.1, 0.72, px, 2.03, pz, cap);
    for (let k = 0; k < 2; k++) { const r = new THREE.CylinderGeometry(0.12 + (1 - k) * 0.1, 0.55 - k * 0.15, 0.4, 4); r.rotateY(Math.PI / 4); r.translate(px, 2.3 + k * 0.38, pz); parts.push(paint(r, k ? ijukL : ijuk, 0.05)); } }
  // pendopo: open pavilion on posts with a joglo roof
  { const px = 0.75, pz = 0.25; B(1.3, 0.16, 1.1, px, 0.08, pz, cap); for (const ox of [-0.5, 0.5]) for (const oz of [-0.4, 0.4]) B(0.08, 0.95, 0.08, px + ox, 0.55, pz + oz, wood);
    const r1 = new THREE.CylinderGeometry(0.55, 1.0, 0.35, 4); r1.rotateY(Math.PI / 4); r1.scale(1.05, 1, 0.9); r1.translate(px, 1.2, pz); parts.push(paint(r1, ijuk, 0.06));
    const r2 = new THREE.CylinderGeometry(0.12, 0.42, 0.45, 4); r2.rotateY(Math.PI / 4); r2.translate(px, 1.58, pz); parts.push(paint(r2, ijukL, 0.06)); }
  // main meru: brick base + 5 tiered ijuk roofs
  { const px = -0.55, pz = -0.5; B(1.15, 0.9, 1.15, px, 0.45, pz, brick, 0.05); B(1.25, 0.1, 1.25, px, 0.95, pz, cap); B(0.75, 0.9, 0.75, px, 1.45, pz, 0x7A4A2A);
    for (let i = 0; i < 5; i++) { const w = 1.3 - i * 0.2; const r = new THREE.CylinderGeometry(w * 0.55, w, 0.3, 4); r.rotateY(Math.PI / 4); r.translate(px, 2.0 + i * 0.42, pz); parts.push(paint(r, i % 2 ? ijukL : ijuk, 0.05)); if (i < 4) B(0.26, 0.14, 0.26, px, 2.22 + i * 0.42, pz, wood); }
    parts.push(paint(T(new THREE.ConeGeometry(0.07, 0.4, 4), px, 4.2, pz), 0xD4A63A)); }
  // umbul-umbul banners at the gate
  for (const sx of [-1, 1]) {
    parts.push(paint(T(new THREE.CylinderGeometry(0.035, 0.04, 3.6, 5), sx * 1.05, 1.8, L / 2 + 0.3), 0xC9B26B));
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([0, 3.55, 0, 0, 2.45, 0, 0.38, 3.25, 0, 0, 2.45, 0, 0.38, 2.4, 0, 0.38, 3.25, 0], 3));
    f.translate(sx * 1.05 + 0.04, 0, L / 2 + 0.3); parts.push(paint(f, teamHex));
  }
  return merge(parts);
}
export function boatGeo() {
  const parts = [];
  const hull = new THREE.CylinderGeometry(0.5, 0.5, 4.2, 6, 1);
  hull.rotateZ(Math.PI / 2); hull.scale(1, 0.55, 0.8);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); const k = 1 - Math.pow(Math.abs(x) / 2.1, 2) * 0.85; p.setZ(i, p.getZ(i) * k); if (p.getY(i) > 0) p.setY(i, 0.05 + Math.abs(x) * 0.12); }
  parts.push(paint(hull, 0x7A4B2A, 0.1));
  parts.push(paint(T(new THREE.BoxGeometry(3.2, 0.06, 0.5), 0, 0.12, 0), 0xC8B27A));
  for (const s of [-1, 1]) {
    const o = new THREE.CylinderGeometry(0.07, 0.07, 3.4, 5); o.rotateZ(Math.PI / 2); o.translate(0, -0.1, s * 1.5);
    parts.push(paint(o, 0x5B3B22));
    for (const x of [-0.9, 0.9]) {
      const b = new THREE.CylinderGeometry(0.04, 0.04, 1.5, 4); b.rotateX(Math.PI / 2); b.translate(x, 0.1, s * 0.75); parts.push(paint(b, 0x5B3B22));
    }
  }
  parts.push(paint(T(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 5), 0.2, 1.7, 0), 0x5B3B22));
  const sail = new THREE.BufferGeometry();
  sail.setAttribute('position', new THREE.Float32BufferAttribute([0.2, 0.4, 0, 0.2, 3.3, 0, -1.6, 1.0, 0.05, 0.2, 0.4, 0, -1.6, 1.0, 0.05, 0.2, 3.3, 0], 3));
  parts.push(paint(sail, 0xF1E3C2));
  const stripe = new THREE.BufferGeometry();
  stripe.setAttribute('position', new THREE.Float32BufferAttribute([0.2, 2.6, 0.02, 0.2, 3.3, 0.02, -0.9, 2.1, 0.06, 0.2, 2.6, -0.02, -0.9, 2.1, 0.02, 0.2, 3.3, -0.02], 3));
  parts.push(paint(stripe, 0xC0392B));
  return merge(parts);
}

export function cloudGeo(seed) {
  const parts = [];
  let s = seed * 7919 + 13;
  const r = () => { s = (s * 48271) % 2147483647; return (s % 10000) / 10000; };
  const n = 5 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const rad = 2 + r() * 2.8;
    const g = new THREE.IcosahedronGeometry(rad, 1);
    g.scale(1, 0.62, 1);
    g.translate((i - n / 2) * 2.6 + r() * 1.5, r() * 1.2, (r() - 0.5) * 3.5);
    parts.push(paint(g, 0xFFFFFF, 0.04));
  }
  return merge(parts);
}

export function unitGeo(kind, teamHex) {
  const parts = [];
  const skin = 0xC98D5A, cloth = teamHex, dark = 0x3A2A1C, gold = 0xF5B83D;
  const hero = kind === 'hero';
  const s = hero ? 1.25 : 1;
  // base marker
  parts.push(paint(T(new THREE.CylinderGeometry(0.85, 0.95, 0.16, 20), 0, 0.08, 0), 0xFFF8E7));
  parts.push(paint(T(new THREE.CylinderGeometry(0.72, 0.72, 0.18, 20), 0, 0.1, 0), cloth));
  if (kind === 'kebo') {
    const body = new THREE.BoxGeometry(1.5, 0.7, 0.75); body.translate(0, 0.85, 0); parts.push(paint(body, 0x4B4541, 0.1));
    for (const [x, z] of [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]]) parts.push(paint(T(new THREE.BoxGeometry(0.2, 0.55, 0.2), x, 0.38, z), 0x3B3532));
    parts.push(paint(T(new THREE.BoxGeometry(0.5, 0.45, 0.5), 0.9, 1.0, 0), 0x4B4541));
    for (const z of [-1, 1]) { const h = new THREE.ConeGeometry(0.08, 0.6, 4); h.rotateX(z * 1.4); h.translate(0.95, 1.3, z * 0.38); parts.push(paint(h, 0xEDE3CC)); }
    parts.push(paint(T(new THREE.CylinderGeometry(0.2, 0.26, 0.75, 6), -0.1, 1.55, 0), cloth));
    parts.push(paint(T(new THREE.IcosahedronGeometry(0.22, 1), -0.1, 2.1, 0), skin));
    const sp = new THREE.CylinderGeometry(0.03, 0.03, 2.4, 4); sp.rotateZ(1.2); sp.translate(0.4, 1.9, 0.3); parts.push(paint(sp, 0x8B6A45));
    return merge(parts);
  }
  const legs = new THREE.CylinderGeometry(0.2 * s, 0.24 * s, 0.6 * s, 6); legs.translate(0, 0.45 * s, 0); parts.push(paint(legs, dark));
  const torso = new THREE.CylinderGeometry(0.26 * s, 0.22 * s, 0.75 * s, 6); torso.translate(0, 1.1 * s, 0); parts.push(paint(torso, hero ? skin : cloth));
  parts.push(paint(T(new THREE.CylinderGeometry(0.3 * s, 0.28 * s, 0.25 * s, 6), 0, 0.82 * s, 0), cloth));
  parts.push(paint(T(new THREE.IcosahedronGeometry(0.25 * s, 1), 0, 1.72 * s, 0), skin));
  if (hero) {
    parts.push(paint(T(new THREE.CylinderGeometry(0.2 * s, 0.27 * s, 0.24 * s, 8), 0, 2.0 * s, 0), gold));
    parts.push(paint(T(new THREE.ConeGeometry(0.1 * s, 0.3 * s, 5), 0, 2.25 * s, 0), gold));
    for (const z of [-1, 1]) {
      const w = new THREE.BufferGeometry();
      w.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.3 * s, z * 0.2, -0.2, 2.2 * s, z * 1.3, -0.25, 1.0 * s, z * 1.1, 0, 1.3 * s, z * 0.2, -0.25, 1.0 * s, z * 1.1, -0.2, 2.2 * s, z * 1.3], 3));
      parts.push(paint(w, gold));
    }
    parts.push(paint(T(new THREE.BoxGeometry(0.1, 0.2, 0.5 * s), 0, 1.35 * s, 0), gold));
  } else {
    parts.push(paint(T(new THREE.ConeGeometry(0.32, 0.2, 8), 0, 1.98, 0), 0xC9A46A));
  }
  if (kind === 'pemanah') {
    const bow = new THREE.TorusGeometry(0.55, 0.035, 4, 10, Math.PI); bow.rotateZ(Math.PI / 2); bow.translate(0.32, 1.2, 0); parts.push(paint(bow, 0x8B6A45));
  } else {
    const sp = new THREE.CylinderGeometry(0.035, 0.035, 2.3 * s, 4); sp.translate(0.38 * s, 1.25 * s, 0.1); parts.push(paint(sp, 0xB8955E));
    parts.push(paint(T(new THREE.ConeGeometry(0.07, 0.3, 4), 0.38 * s, 2.5 * s, 0.1), 0xD9D2C2));
  }
  return merge(parts);
}

// team markers (for colour-blind readability): circle for blue, triangle for red
export function markerGeo(team) {
  const g = team === 'blue' ? new THREE.TorusGeometry(1.15, 0.09, 4, 28) : new THREE.TorusGeometry(1.3, 0.09, 4, 3);
  g.rotateX(Math.PI / 2);
  if (team !== 'blue') g.rotateY(Math.PI / 2);
  return g;
}

// ---- neutral Lords (low-poly, original) ----------------------------------------
export function nagaGeo() {
  const parts = [];
  const body = 0x8A3B24, belly = 0xE0A040, wing = 0xB5532E;
  for (let i = 0; i < 7; i++) {
    const r = 0.75 - i * 0.08; const g = new THREE.IcosahedronGeometry(r, 0);
    g.translate(-i * 0.85, Math.sin(i * 0.9) * 0.45, Math.cos(i * 0.7) * 0.3); parts.push(paint(g, i % 2 ? body : 0x9C4429, 0.1));
  }
  const head = new THREE.BoxGeometry(1.3, 0.75, 0.8); head.translate(1.0, 0.45, 0); parts.push(paint(head, body, 0.1));
  const jaw = new THREE.BoxGeometry(0.9, 0.25, 0.6); jaw.translate(1.35, 0.05, 0); parts.push(paint(jaw, belly));
  for (const z of [-0.3, 0.3]) { const h = new THREE.ConeGeometry(0.12, 0.8, 4); h.rotateZ(0.9); h.translate(0.5, 1.05, z); parts.push(paint(h, 0xF2E6C8)); }
  for (const z of [-0.33, 0.33]) parts.push(paint(T(new THREE.BoxGeometry(0.16, 0.12, 0.1), 1.35, 0.62, z * 1.25), 0xFFE04A));
  for (const s of [-1, 1]) {
    const w = new THREE.BufferGeometry();
    w.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, s * 0.5, -1.6, 2.6, s * 3.4, -2.4, 0.4, s * 2.6, 0, 0.5, s * 0.5, -2.4, 0.4, s * 2.6, -1.6, 2.6, s * 3.4,
      -0.4, 0.5, s * 0.5, -2.4, 0.4, s * 2.6, -1.4, 0.4, s * 0.5, -0.4, 0.5, s * 0.5, -1.4, 0.4, s * 0.5, -2.4, 0.4, s * 2.6], 3));
    parts.push(paint(w, wing, 0.15));
  }
  const tail = new THREE.ConeGeometry(0.3, 1.6, 4); tail.rotateZ(Math.PI / 2); tail.translate(-6.4, 0.4, 0); parts.push(paint(tail, body));
  for (let i = 0; i < 6; i++) { const sp = new THREE.ConeGeometry(0.14, 0.45, 4); sp.translate(-i * 0.85 + 0.2, 0.75 + Math.sin(i * 0.9) * 0.45 - i * 0.05, 0); parts.push(paint(sp, belly)); }
  const g = merge(parts); g.rotateY(-Math.PI / 2); return g;
}
export function golemGeo() {
  const parts = [];
  const st = [0x6E6656, 0x5A5347, 0x7A7261], moss = 0x4F7F33;
  const box = (w, h, d, x, y, z, c, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); parts.push(paint(g, c, 0.12)); };
  box(0.9, 1.6, 0.9, -0.6, 0.8, 0, st[1]); box(0.9, 1.6, 0.9, 0.6, 0.8, 0, st[1]);
  box(2.6, 2.2, 1.6, 0, 2.7, 0, st[0]); box(2.0, 0.5, 1.7, 0, 3.6, 0.05, moss);
  box(1.0, 0.9, 1.0, 0, 4.25, 0.25, st[2]);
  for (const z of [-0.2, 0.2]) box(0.15, 0.12, 0.05, z, 4.35, 0.77, 0xFFD34A);
  box(0.8, 2.2, 0.8, -1.75, 2.4, 0.1, st[2], 0, 0.2); box(0.8, 2.2, 0.8, 1.75, 2.4, 0.1, st[2], 0, -0.2);
  box(1.0, 1.0, 1.0, -2.0, 1.1, 0.15, st[0]); box(1.0, 1.0, 1.0, 2.0, 1.1, 0.15, st[0]);
  for (const x of [-1, 1]) { const h = new THREE.ConeGeometry(0.25, 0.7, 4); h.translate(x * 1.1, 4.0, -0.4); parts.push(paint(h, 0xC9BFA8)); }
  return merge(parts);
}
export function serpentGeo() {
  const parts = [];
  const sk = [0x2F8C8A, 0x267572];
  for (let i = 0; i < 3; i++) {
    const t = new THREE.TorusGeometry(1.25 - i * 0.12, 0.42 - i * 0.05, 5, 10, Math.PI); t.translate(-i * 2.5, 0, 0); parts.push(paint(t, sk[i % 2], 0.1));
    const fin = new THREE.ConeGeometry(0.18, 0.7, 4); fin.translate(-i * 2.5, 1.6 - i * 0.1, 0); parts.push(paint(fin, 0x9FE0C8));
  }
  const neck = new THREE.CylinderGeometry(0.45, 0.55, 3.2, 6); neck.rotateZ(-0.35); neck.translate(1.9, 1.4, 0); parts.push(paint(neck, sk[0], 0.1));
  const head = new THREE.BoxGeometry(1.6, 0.8, 0.95); head.rotateZ(-0.15); head.translate(2.9, 3.0, 0); parts.push(paint(head, sk[1], 0.1));
  const jaw = new THREE.BoxGeometry(1.1, 0.25, 0.7); jaw.translate(3.25, 2.55, 0); parts.push(paint(jaw, 0xE6D7A8));
  for (const z of [-0.4, 0.4]) parts.push(paint(T(new THREE.BoxGeometry(0.18, 0.14, 0.06), 3.25, 3.22, z * 1.2), 0xFFE04A));
  for (let i = 0; i < 4; i++) { const f = new THREE.ConeGeometry(0.16, 0.6, 4); f.rotateZ(0.6); f.translate(2.5 - i * 0.35, 3.45 - i * 0.45, 0); parts.push(paint(f, 0x9FE0C8)); }
  const g = merge(parts); g.rotateY(-Math.PI / 2); return g;
}

// rounded variants for the "halus" style
export function treeGeoSmooth(variant = 0) {
  const parts = [];
  parts.push(paint(T(new THREE.CylinderGeometry(0.13, 0.2, 1.5, 7), 0, 0.75, 0), 0x8A5A36));
  const greens = variant === 0 ? [0x6CBF4A, 0x7ACB52, 0x5FB043] : [0x4FA54A, 0x5DB352, 0x46984A];
  const blobs = variant === 0 ? [[0, 2.15, 0, 1.2], [0.7, 1.8, 0.35, 0.8], [-0.6, 1.85, -0.25, 0.85]] : [[0, 2.3, 0, 1.15], [0.1, 3.0, 0.05, 0.75]];
  blobs.forEach(([x, y, z, r], i) => parts.push(blob(r, x, y, z, greens[i % 3], 0.92)));
  if (variant === 0) for (const [x, y, z] of [[0.75, 2.3, 0.85], [-0.9, 2.0, 0.6], [0.35, 1.6, 1.05], [-0.4, 2.9, 0.5], [1.05, 1.75, -0.3]]) parts.push(blob(0.13, x, y, z, 0xF08A3A));
  return merge(parts, true);
}
export function bushGeoSmooth() {
  const parts = [];
  [[0, 0.35, 0, 0.55], [0.45, 0.3, 0.1, 0.4], [-0.35, 0.28, 0.2, 0.38]].forEach(([x, y, z, r], i) => parts.push(blob(r, x, y, z, [0x6CBF4A, 0x7ACB52, 0x5DB04B][i], 0.85)));
  return merge(parts, true);
}

// toy-brick variants for the "blok" style
export function treeGeoBlock(variant = 0) {
  const parts = [];
  parts.push(paint(T(new THREE.BoxGeometry(0.34, 1.5, 0.34), 0, 0.75, 0), 0x8A5A36));
  const greens = variant === 0 ? [0x4CC94A, 0x3DB83F] : [0x2FA650, 0x3CBF5E];
  if (variant === 0) { parts.push(paint(T(new THREE.BoxGeometry(1.9, 1.3, 1.9), 0, 2.1, 0), greens[0])); parts.push(paint(T(new THREE.BoxGeometry(1.1, 0.8, 1.1), 0.1, 3.0, 0.05), greens[1])); }
  else { parts.push(paint(T(new THREE.BoxGeometry(1.6, 0.9, 1.6), 0, 1.9, 0), greens[0])); parts.push(paint(T(new THREE.BoxGeometry(1.1, 0.8, 1.1), 0, 2.7, 0), greens[1])); parts.push(paint(T(new THREE.BoxGeometry(0.6, 0.6, 0.6), 0, 3.4, 0), greens[0])); }
  return merge(parts);
}
export function bushGeoBlock() {
  return merge([paint(T(new THREE.BoxGeometry(0.9, 0.6, 0.9), 0, 0.3, 0), 0x4CC94A), paint(T(new THREE.BoxGeometry(0.5, 0.45, 0.5), 0.45, 0.25, 0.2), 0x3DB83F)]);
}

// light decoration for the matte style
export function tuftGeo() {
  const parts = [];
  for (let i = 0; i < 5; i++) { const a = i * 1.3, r = 0.08 + (i % 2) * 0.07; const g = new THREE.ConeGeometry(0.035, 0.32 + (i % 3) * 0.08, 3); g.rotateZ((i - 2) * 0.18); parts.push(paint(T(g, Math.cos(a) * r, 0.16, Math.sin(a) * r), i % 2 ? 0x6E9A4B : 0x7FAA58)); }
  return merge(parts);
}
export function stumpGeo() {
  return merge([paint(T(new THREE.CylinderGeometry(0.17, 0.21, 0.22, 7), 0, 0.11, 0), 0x8A6240), paint(T(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 7), 0, 0.225, 0), 0xD8B98A)]);
}
export function cartGeo() {
  const parts = [];
  parts.push(paint(T(new THREE.BoxGeometry(0.9, 0.08, 0.55), 0, 0.38, 0), 0x9A6A40));
  for (const z of [-0.27, 0.27]) parts.push(paint(T(new THREE.BoxGeometry(0.9, 0.2, 0.04), 0, 0.5, z), 0x8A5A36));
  for (const x of [-0.45, 0.45]) parts.push(paint(T(new THREE.BoxGeometry(0.04, 0.2, 0.55), x, 0.5, 0), 0x8A5A36));
  for (const z of [-0.33, 0.33]) parts.push(paint(T(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 10).rotateX(Math.PI / 2), 0, 0.27, z), 0x5A3E28));
  parts.push(paint(T(new THREE.BoxGeometry(0.9, 0.04, 0.04), 0.85, 0.36, -0.12), 0x8A5A36), paint(T(new THREE.BoxGeometry(0.9, 0.04, 0.04), 0.85, 0.36, 0.12), 0x8A5A36));
  parts.push(paint(T(new THREE.BoxGeometry(0.5, 0.18, 0.4), -0.1, 0.52, 0), 0xC9A15A));
  return merge(parts);
}

// jagged layered pine for the "padang" look: many thin tiers with saw-tooth rims
export function pineGeoJag(cols = [0x24401F, 0x2F5228, 0x3D6531, 0x4E7A3A]) {
  const parts = [];
  parts.push(paint(T(new THREE.CylinderGeometry(0.07, 0.13, 1.4, 6), 0, 0.7, 0), 0x6B4A33));
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1), r = 1.15 * (1 - k * 0.82), h = 0.95 - k * 0.3, y = 1.0 + k * 2.6;
    const g = new THREE.ConeGeometry(r, h, 14, 1, true);
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v++) { if (p.getY(v) < 0) { const a = Math.atan2(p.getZ(v), p.getX(v)); const s = (Math.round(a / (Math.PI / 7)) % 2 === 0) ? 1.0 : 0.72; p.setX(v, p.getX(v) * s); p.setZ(v, p.getZ(v) * s); p.setY(v, p.getY(v) - (s > 0.9 ? 0.12 : 0)); } }
    g.computeVertexNormals();
    parts.push(paint(T(g, 0, y, 0), cols[Math.min(cols.length - 1, Math.floor(k * cols.length))], 0.12));
  }
  return merge(parts);
}

// grass clump: 5 tapered, slightly curved blades; tip colour lighter via vertex colour, normals face up for soft lighting
export function grassClumpGeo() {
  const pos = [], col = [], nor = [];
  const base = new THREE.Color(0x22341A), tip = new THREE.Color(0x98A458);
  for (let b = 0; b < 10; b++) {
    const a = b * 2.4 + 0.3, ox = Math.cos(a * 1.7) * 0.42, oz = Math.sin(a * 1.3) * 0.42;
    const h = 0.26 + (b % 3) * 0.07, w = 0.055, lean = 0.1 + (b % 2) * 0.07;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    const P = (t, side) => [ox + px * w * side * (1 - t) + dx * lean * t * t, h * t, oz + pz * w * side * (1 - t) + dz * lean * t * t];
    const q = [P(0, -1), P(0, 1), P(0.55, -1), P(0.55, 1), P(1, 0)];
    const tris = [[0, 1, 2], [1, 3, 2], [2, 3, 4]];
    for (const tr of tris) for (const i of tr) { pos.push(...q[i]); const t = q[i][1] / h; const c = base.clone().lerp(tip, Math.pow(t, 0.8)); col.push(c.r, c.g, c.b); nor.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export function flowerGeo(c = 0xF4F1E8) {
  const parts = [];
  parts.push(paint(T(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 3), 0, 0.16, 0), 0x4C6B2E));
  parts.push(paint(T(new THREE.IcosahedronGeometry(0.06, 0), 0, 0.34, 0), c));
  return merge(parts);
}

// lush tropical broadleaf tree (rimba): a short trunk under a dense, lumpy crown of many leaf clusters
export function jungleTreeGeo(variant = 0) {
  const parts = [];
  const H = 1.9 + variant * 0.5;
  const trunk = new THREE.CylinderGeometry(0.13, 0.26, H, 6); parts.push(paint(T(trunk, 0, H / 2, 0), 0x5A4128, 0.2));
  const br = new THREE.CylinderGeometry(0.05, 0.09, 1.0, 4); br.rotateZ(0.8); parts.push(paint(T(br, 0.35, H * 0.75, 0), 0x5A4128));
  const greens = [0x1E4A1A, 0x2A5E22, 0x386F29, 0x4A8432, 0x5E9A3A];
  let s = 11 + variant * 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const n = 16 + variant * 4;
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (1.15 + variant * 0.25), up = rnd();
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = H + 0.35 + up * 1.3 - rr * 0.35;
    const r = 0.42 + rnd() * 0.36;
    const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, 0.78, 1);
    const shade = Math.min(4, Math.floor((y - H) / 0.45 + rnd() * 1.6)); // lighter on top
    parts.push(paint(T(g, x, y, z), greens[Math.max(0, shade)], 0.12));
  }
  return merge(parts);
}
// coconut palm with a fuller, drooping crown (rimba)
export function palmGeoLush(variant = 0) {
  const parts = [];
  const H = 4.4 + variant * 0.8, bend = 0.7 + variant * 0.5;
  const trunk = new THREE.CylinderGeometry(0.12, 0.21, H, 6, 9); trunk.translate(0, H / 2, 0);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / H; p.setX(i, p.getX(i) + y * y * bend); const ring = (Math.round(p.getY(i) / H * 9) % 2) ? 1.06 : 1; p.setZ(i, p.getZ(i) * ring); }
  parts.push(paint(trunk, 0x7C6146, 0.2));
  const top = new THREE.Vector3(bend, H, 0);
  const nLeaf = 13;
  for (let i = 0; i < nLeaf; i++) {
    const L = 2.3 + (i % 3) * 0.35, w = 0.36, seg = 6, pos = [];
    const pt = (t, side) => { const x = t * L, y = 0.5 * Math.sin(t * 1.9) - t * t * 1.5; return [x, y, side * w * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.35)]; };
    for (let k = 0; k < seg; k++) {
      const t0 = k / seg, t1 = (k + 1) / seg; const a = pt(t0, 0), b = pt(t1, 0), c0 = pt(t0, 1), c1 = pt(t1, 1), d0 = pt(t0, -1), d1 = pt(t1, -1);
      const drop = (q) => [q[0], q[1] - Math.abs(q[2]) * 0.5, q[2]];
      pos.push(...a, ...drop(c0), ...b, ...b, ...drop(c0), ...drop(c1), ...a, ...b, ...drop(d0), ...b, ...drop(d1), ...drop(d0));
    }
    const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.computeVertexNormals();
    leaf.rotateZ(0.15 - (i % 3) * 0.12); leaf.rotateY((i / nLeaf) * Math.PI * 2 + variant * 0.7); leaf.translate(top.x, top.y, top.z);
    parts.push(paint(leaf, [0x3E7B2C, 0x4C8C32, 0x5A9A38][i % 3], 0.15));
  }
  for (let i = 0; i < 4; i++) { const nut = new THREE.IcosahedronGeometry(0.15, 0); nut.translate(top.x + Math.cos(i * 1.6) * 0.2, top.y - 0.22, Math.sin(i * 1.6) * 0.2); parts.push(paint(nut, 0x5E4520)); }
  return merge(parts);
}
// fern / jungle shrub (rimba undergrowth)
export function fernGeo() {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const L = 0.75 + (i % 3) * 0.15, w = 0.16;
    const v = [0, 0, 0, L * 0.5, 0.42, -w, L * 0.5, 0.48, w, L, 0.18, 0];
    const idx = [0, 1, 2, 1, 3, 2];
    const pos = []; for (const k of idx) pos.push(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    g.rotateY(i / 9 * Math.PI * 2 + (i % 2) * 0.3); parts.push(paint(g, [0x2C5A22, 0x3B7029, 0x4A8030][i % 3], 0.15));
  }
  return merge(parts);
}

// Bali-style bale: raised stone plinth, carved red posts, two-tier dark ijuk roof
export function baleGeo() {
  const parts = [];
  parts.push(paint(T(new THREE.BoxGeometry(2.0, 0.45, 2.0), 0, 0.22, 0), 0x8A7E6E, 0.08));
  parts.push(paint(T(new THREE.BoxGeometry(2.2, 0.08, 2.2), 0, 0.47, 0), 0x6E6458));
  for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) parts.push(paint(T(new THREE.BoxGeometry(0.14, 1.3, 0.14), x, 1.15, z), 0x7A3A22));
  parts.push(paint(T(new THREE.BoxGeometry(1.7, 0.1, 1.7), 0, 1.8, 0), 0x5A3A22));
  const r1 = new THREE.ConeGeometry(1.75, 0.8, 4, 1, true); r1.rotateY(Math.PI / 4); parts.push(paint(T(r1, 0, 2.2, 0), 0x2E2620, 0.1));
  const r2 = new THREE.ConeGeometry(0.95, 0.8, 4); r2.rotateY(Math.PI / 4); parts.push(paint(T(r2, 0, 2.75, 0), 0x3A3028, 0.1));
  parts.push(paint(T(new THREE.ConeGeometry(0.12, 0.4, 6), 0, 3.25, 0), 0xB89A55));
  return merge(parts);
}
// Bali meru: stone base and a stack of shrinking black ijuk roofs (odd count)
export function meruGeo(tiers = 7) {
  const parts = [];
  parts.push(paint(T(new THREE.BoxGeometry(1.5, 0.6, 1.5), 0, 0.3, 0), 0x8A7E6E, 0.08));
  parts.push(paint(T(new THREE.BoxGeometry(1.0, 0.9, 1.0), 0, 1.05, 0), 0xA0563A, 0.08));
  let y = 1.5, w = 1.55;
  for (let i = 0; i < tiers; i++) {
    const r = new THREE.ConeGeometry(w, 0.42, 4, 1, true); r.rotateY(Math.PI / 4); parts.push(paint(T(r, 0, y + 0.21, 0), i % 2 ? 0x4A3E32 : 0x564836, 0.1));
    parts.push(paint(T(new THREE.BoxGeometry(w * 0.45, 0.22, w * 0.45), 0, y + 0.5, 0), 0x2A2018));
    y += 0.5; w *= 0.84;
  }
  parts.push(paint(T(new THREE.ConeGeometry(0.1, 0.5, 6), 0, y + 0.25, 0), 0xB89A55));
  return merge(parts);
}
// candi bentar: split gate of two mirrored stepped brick towers
export function gateGeo() {
  const parts = [];
  for (const sx of [-1, 1]) {
    let y = 0, w = 1.1;
    for (let i = 0; i < 6; i++) { const h = i === 0 ? 1.1 : 0.42; parts.push(paint(T(new THREE.BoxGeometry(w, h, w * 0.9), sx * (0.55 + w / 2 - (1.1 - w) / 2), y + h / 2, 0), i % 2 ? 0xA65436 : 0xB4603E, 0.08)); y += h; w *= 0.82; }
    parts.push(paint(T(new THREE.ConeGeometry(0.16, 0.5, 6), sx * 0.95, y + 0.25, 0), 0x8A7E6E));
  }
  parts.push(paint(T(new THREE.BoxGeometry(3.6, 0.2, 1.4), 0, 0.1, 0), 0x8A7E6E));
  return merge(parts);
}
// distant volcanic mountain for the horizon
export function mountainGeo(seed = 1) {
  let s = seed * 9301 + 49297; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const g = new THREE.ConeGeometry(1, 1, 28, 6); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5; const k = 1 + (rnd() - 0.5) * 0.18 * (1 - y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, Math.pow(y, 1.25) - 0.5 + (rnd() - 0.5) * 0.03); }
  g.computeVertexNormals(); g.translate(0, 0.5, 0);
  const col = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const c = new THREE.Color().lerpColors(new THREE.Color(0x3F5A3A), new THREE.Color(0x6E7A6A), Math.min(1, y * 1.3)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// beringin: thick buttressed trunk, hanging aerial roots, a wide flat crown
export function banyanGeo() {
  const parts = [];
  parts.push(paint(T(new THREE.CylinderGeometry(0.32, 0.55, 2.4, 7), 0, 1.2, 0), 0x5A4630, 0.15));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const b = new THREE.BoxGeometry(0.16, 0.7, 0.6); b.rotateY(a); parts.push(paint(T(b, Math.cos(a) * 0.45, 0.3, Math.sin(a) * 0.45), 0x5A4630)); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const br = new THREE.CylinderGeometry(0.08, 0.16, 1.8, 5); br.rotateZ(1.0); br.rotateY(a); parts.push(paint(T(br, Math.cos(a) * 0.7, 2.6, -Math.sin(a) * 0.7), 0x5A4630)); }
  let s = 77; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, rr = 0.4 + rnd() * 1.4; const root = new THREE.CylinderGeometry(0.025, 0.04, 2.2, 3); parts.push(paint(T(root, Math.cos(a) * rr, 1.6, Math.sin(a) * rr), 0x6B5A44)); }
  const greens = [0x1E4A1A, 0x2A5E22, 0x386F29, 0x4A8432];
  for (let i = 0; i < 22; i++) { const a = rnd() * 6.28, rr = Math.sqrt(rnd()) * 2.1; const r = 0.55 + rnd() * 0.4; const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, 0.6, 1); const y = 3.0 + rnd() * 0.9 - rr * 0.2; parts.push(paint(T(g, Math.cos(a) * rr, y, Math.sin(a) * rr), greens[Math.min(3, Math.floor((y - 2.8) / 0.35))], 0.12)); }
  return merge(parts);
}
// pisang: soft trunk and a few big paddle leaves
export function bananaGeo() {
  const parts = [];
  parts.push(paint(T(new THREE.CylinderGeometry(0.1, 0.16, 1.5, 6), 0, 0.75, 0), 0x6E7A3E, 0.15));
  for (let i = 0; i < 7; i++) {
    const L = 1.3 + (i % 2) * 0.3, w = 0.34, pos = [], seg = 5;
    const pt = (t, sd) => [t * L, 0.35 * Math.sin(t * 2.2) - t * t * 0.7, sd * w * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.05))];
    for (let k = 0; k < seg; k++) { const t0 = k / seg, t1 = (k + 1) / seg; const a = pt(t0, 0), b = pt(t1, 0), c0 = pt(t0, 1), c1 = pt(t1, 1), d0 = pt(t0, -1), d1 = pt(t1, -1); pos.push(...a, ...c0, ...b, ...b, ...c0, ...c1, ...a, ...b, ...d0, ...b, ...d1, ...d0); }
    const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.computeVertexNormals();
    leaf.rotateZ(0.45 - (i % 3) * 0.15); leaf.rotateY(i / 7 * Math.PI * 2); leaf.translate(0, 1.45, 0);
    parts.push(paint(leaf, [0x4A8432, 0x5A9A38, 0x3E7B2C][i % 3], 0.12));
  }
  return merge(parts);
}

// wooden lookout tower (menara jaga) on four legs with a thatched roof
export function towerGeo() {
  const parts = [];
  for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) { const l = new THREE.CylinderGeometry(0.06, 0.08, 3.0, 5); l.rotateZ(x * -0.08); l.rotateX(z * 0.08); parts.push(paint(T(l, x * 0.92, 1.5, z * 0.92), 0x6B4E30)); }
  for (const y of [0.9, 1.8]) { parts.push(paint(T(new THREE.BoxGeometry(0.9, 0.05, 0.05), 0, y, 0.43), 0x5A3F26)); parts.push(paint(T(new THREE.BoxGeometry(0.05, 0.05, 0.9), 0.43, y, 0), 0x5A3F26)); }
  parts.push(paint(T(new THREE.BoxGeometry(1.25, 0.12, 1.25), 0, 3.0, 0), 0x7A5A38));
  for (const [x, z, w, d] of [[0, 0.6, 1.25, 0.05], [0, -0.6, 1.25, 0.05], [0.6, 0, 0.05, 1.25], [-0.6, 0, 0.05, 1.25]]) parts.push(paint(T(new THREE.BoxGeometry(w, 0.4, d), x, 3.25, z), 0x8C6A44));
  for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) parts.push(paint(T(new THREE.BoxGeometry(0.06, 0.8, 0.06), x, 3.45, z), 0x5A3F26));
  const roof = new THREE.ConeGeometry(1.05, 0.9, 4); roof.rotateY(Math.PI / 4); parts.push(paint(T(roof, 0, 4.25, 0), 0xA8884F, 0.12));
  for (let i = 0; i < 7; i++) parts.push(paint(T(new THREE.BoxGeometry(0.5, 0.05, 0.12), 0.25, 0.3 + i * 0.4, 0.62), 0x6B4E30));
  return merge(parts);
}
