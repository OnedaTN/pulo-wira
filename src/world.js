// Tahta Nusa — Mode Standar island: whole island + sea is the 18x14 board.
import { makeSimplex } from './noise.js';

const N = makeSimplex(1945);
const N2 = makeSimplex(17081945);

export const TILE = 3;
export const SC = 1.3; // island scale vs v3
export const HS = 1.5; // highland scale (volcano, terraces, mesa)
export const K = 0.65; // v5: whole island scaled again; shape functions work in v4 space (/K)
export const COLS = 41, ROWS = 31;
export const FOLD_R = 15; // 4-player board: the southern half is mirrored north across this row (through the volcano)
export const MID = 20; // mirror column
export const X0 = 4 - 1.5 - MID * TILE, FZ = -28 * K, Z0 = FZ - 1.5 - FOLD_R * TILE;
const fz = (z) => FZ + Math.abs(z - FZ);
export const mirrorR = (r) => 2 * FOLD_R - r;
export const AXIS = 4; // world x of the mirror axis (centre of column MID)
export const FORTS = { blue: [10, 23], red: [30, 23], green: [10, 7], purple: [30, 7] };
export const TEAMS = ['blue', 'red', 'green', 'purple'];
// 5 symmetric Lord spots: Naga in the centre, two Banyu (north/south bays), two Darat (west/east plains)
export const LORDS = [['nagaGunung', 20, 15], ['monsterBanyu', 20, 3], ['monsterBanyu', 20, 27], ['lordDarat', 13, 15], ['lordDarat', 27, 15]];
const ox = (x) => AXIS + (x - AXIS) / K, oz = (z) => z / K; // world -> v4 shape space
const wx = (x) => AXIS + (x - AXIS) * K, wz = (z) => z * K; // v4 shape space -> world
export const mirrorC = (c) => 2 * MID - c;

const V0 = [4, -28], T0 = [-41, -16], M0 = [49, -16], BAY = [4, 40];
export const VOLCANO = [wx(V0[0]), wz(V0[1])];
export const TERRACE = [wx(T0[0]), wz(T0[1])];
export const MESA = [wx(M0[0]), wz(M0[1])];
// one winding river per quadrant (tile coords, south-west quadrant; mirrored east here and north by isRiver):
// from the inland sea, curling past the north side of the keraton, out to the west coast
const RIVER_T = [[17, 19], [15.5, 19.6], [14, 20], [12, 20.2], [10.5, 20], [9, 20.6], [7, 21], [5, 21.4], [3.5, 22]];
const tc = (c, r) => [X0 + c * TILE + TILE / 2, Z0 + r * TILE + TILE / 2];
const RIVERS = [RIVER_T.map(([c, r]) => tc(c, r)), RIVER_T.map(([c, r]) => tc(2 * MID - c, r))];
// a rocky hill per quadrant, north-west of the keraton
const HILLS = [[7.6, 17.6]].flatMap(([c, r]) => [[c, r], [2 * MID - c, r], [c, 2 * FOLD_R - r], [2 * MID - c, 2 * FOLD_R - r]]).map(([c, r]) => tc(c, r));
const lv = (pts) => pts.map(([x, z]) => [V0[0] + x * HS, V0[1] + z * HS]);
const LAVA = [lv([[2.5, 3.5], [5, 8.5], [7, 12.5]]), lv([[-2.5, 3.5], [-5, 8.5], [-7, 12.5]])];

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az; const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
function polyDist(px, pz, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(px, pz, ...pts[i], ...pts[i + 1])); return d; }

export const inGrid = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
export function tileCenter(c, r) { return [X0 + c * TILE + TILE / 2, Z0 + r * TILE + TILE / 2]; }
export function worldToTile(x, z) {
  const c = Math.floor((x - X0) / TILE), r = Math.floor((z - Z0) / TILE);
  return inGrid(c, r) ? [c, r] : null;
}

// ---- river tiles (fixed before heights) ---------------------------------------
const riverSet = new Set();
for (const pl of RIVERS) for (let i = 0; i < pl.length - 1; i++) {
  const [ax, az] = pl[i], [bx, bz] = pl[i + 1]; const L = Math.hypot(bx - ax, bz - az);
  let prev = null;
  for (let s = 0; s <= L; s += 0.5) {
    const t = worldToTile(ax + (bx - ax) * s / L, az + (bz - az) * s / L); if (!t) continue;
    if (prev && prev[0] !== t[0] && prev[1] !== t[1]) riverSet.add(prev[0] + ',' + t[1]);
    riverSet.add(t[0] + ',' + t[1]); prev = t;
  }
}
export const isRiver = (c, r) => riverSet.has(c + ',' + (r < FOLD_R ? mirrorR(r) : r));
function tileField(x, z, pred) {
  const u = (x - X0) / TILE - 0.5, v = (z - Z0) / TILE - 0.5;
  const i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0;
  const g = (i, j) => (pred(clamp(i, 0, COLS - 1), clamp(j, 0, ROWS - 1)) ? 1 : 0);
  return mix(mix(g(i0, j0), g(i0 + 1, j0), fu), mix(g(i0, j0 + 1), g(i0 + 1, j0 + 1), fu), fv);
}

// ---- height field ---------------------------------------------------------------
const SEA_ARMS = [
  [62, -2, 260, 12, 0.75],  // long strait cutting in from each side
  [44, -4, 60, 9, 0.35],
  [26, -48, 70, 90, 0.5],   // north coves between volcano and highlands
  [58, -36, 50, 60, 0.3],
  [38, 42, 60, 50, 0.45],   // south coves -> capes beside the central bay
  [66, 30, 40, 40, 0.3],
];
const SANDBARS = [ // [ax, az, bx, bz] in mirrored x (mx), shallow walkable sand
  [62, 24, 80, 34], [30, 50, 34, 60],
];
export const FLAT = true; // lowland island like the classic tile maps: no volcano, mesa or terraces
export function rawHeight(xw, zw) {
  const xw0 = xw, zw0 = zw;
  zw = fz(zw);
  const x = ox(xw), z = oz(zw);
  const mx = Math.abs(x - AXIS); // mirrored noise -> fair, symmetric coastline
  let d = Math.hypot((x - AXIS) / 68, (z - 1.3) / 52);
  d += 0.16 * N.fbm(mx * 0.023 + 3.1, z * 0.023 - 1.7, 4) + 0.08 * N.fbm(mx * 0.08, z * 0.08, 3);
  d += 0.95 * Math.exp(-((x - BAY[0]) ** 2) / 330 - ((z - BAY[1]) ** 2) / 220);
  // maritime coast: side straits (selat), north coves, south capes (tanjung)
  for (const [cx, cz, sx, sz, a] of SEA_ARMS) d += a * Math.exp(-((mx - cx) ** 2) / sx - ((z - cz) ** 2) / sz);
  const land = sstep(1.03, 0.85, d);
  let h = -5.5 + land * 7.2 - sstep(0.98, 1.3, d) * 3.5 - sstep(1.2, 1.8, d) * 6;
  if (h < 0.3) h = 0.3 - (0.3 - h) * 1.5;
  h += (N.fbm(mx * 0.031, z * 0.031, 4) * 0.5 + 0.5) * (FLAT ? 0.7 : 1.6) * land * land;
  if (!FLAT) {

  const dv0 = Math.hypot(x - V0[0], z - V0[1]);
  const dv = dv0 * (1 + 0.07 * N.n2(Math.atan2(z - V0[1], Math.abs(x - V0[0])) * 2, 0.5));
  if (dv < 22 * HS) {
    const VR = 19 * HS, VH = 25;
    const t = Math.max(0, 1 - dv / VR);
    let cone = VH * Math.pow(t, 1.45) + (N.ridge(mx * 0.08, z * 0.08, 3) - 0.6) * 4 * t;
    const rim = 4.6;
    if (dv < rim) cone = VH * Math.pow(1 - rim / VR, 1.45) - (rim - dv) * 1.35;
    h += cone;
  }
  const dm = Math.hypot(x - M0[0], (z - M0[1]) * 1.1) * (1 + 0.1 * N.fbm(x * 0.06, z * 0.06, 2));
  h += sstep(10.5 * HS, 8.8 * HS, dm) * (7.5 + N.fbm(x * 0.12, z * 0.12, 2) * 0.7);
  h += sstep(4.5 * HS, 3.2 * HS, Math.hypot(x - M0[0] - 3, z - M0[1] + 3)) * 3;
  const dt = Math.hypot(x - T0[0], (z - T0[1]) * 1.1) + N.fbm(x * 0.045, z * 0.045, 2) * 3.5;
  const hill = 8.1 * sstep(12.5 * HS, 2.5, dt);
  if (hill > 0.01) { const q = hill / 0.9, fl = Math.floor(q), fr = q - fl; h += (fl + sstep(0.62, 1, fr)) * 0.9; }
  }
  for (const [ax, az, bx, bz] of SANDBARS) {
    const sd = segDist(mx, z, ax, az, bx, bz) + N.n2(mx * 0.3, z * 0.3) * 0.6;
    if (sd < 4.5) h = Math.max(h, mix(-4, 0.42, sstep(4.5, 1.6, sd)));
  }
  for (const [ix, iz, r] of [[AXIS - 84, 36, 7], [AXIS - 34, 64, 6], [-59, 31, 4], [-53, -42, 3.5], [-12, 54, 3], [-82, -8, 5], [-73, -60, 4], [-37, 62, 4.5], [-84, 52, 3.5], [-96, 22, 3], [-28, -70, 3.5]]) for (const sx of [ix, 2 * AXIS - ix]) {
    const di = Math.hypot(x - sx, z - iz) + N.fbm(mx * 0.2, z * 0.2, 2) * 1.4;
    if (di < r + 6) h = Math.max(h, mix(-9, FLAT ? 1.1 : 3, sstep(r + 6, r * 0.3, di)) + N.ridge(mx * 0.3, z * 0.3, 2) * (FLAT ? 0.4 : 1.6) * sstep(r, 0, di));
  }
  if (FLAT) { // central inland sea, open to the ocean through the north and south straits, so boats can sail
    const [scx, scz] = tileCenter(MID, FOLD_R);
    const ds = Math.hypot((xw0 - scx) / (4.4 * TILE), (zw0 - scz) / (3.6 * TILE)) + 0.06 * N.fbm(Math.abs(xw0 - scx) * 0.12, Math.abs(zw0 - scz) * 0.12, 2);
    if (ds < 1.15) h = mix(h, -3.2, sstep(1.15, 0.85, ds));
    const dx = Math.abs(xw0 - scx) / TILE, dz = Math.abs(zw0 - scz) / TILE; // straits to the open sea
    if (dz > 2 && dz < 12 && dx < 2) h = mix(h, -3, sstep(2, 1.3, dx + 0.25 * N.fbm(dz * 0.4, dx * 0.4, 2)));
    for (const [hx, hz] of HILLS) { // rocky hill: steep sides, lumpy top
      const dh = Math.hypot(xw0 - hx, zw0 - hz) / TILE + 0.25 * N.fbm(Math.abs(xw0 - AXIS) * 0.2, Math.abs(zw0 - scz) * 0.2, 2);
      if (dh < 2.4 && h > 0.2) h += sstep(2.4, 0.9, dh) * (4.6 + N.ridge(Math.abs(xw0 - AXIS) * 0.35, Math.abs(zw0 - scz) * 0.35, 2) * 1.4);
    }
  }
  const wi = tileField(xw, zw, isRiver);
  if (wi > 0) h = mix(h, Math.min(h, -1.5), sstep(0.42, 0.72, wi));
  return h;
}

export const GRID = { x0: -75, z0: -88, cell: 0.5, nx: 316, nz: 252 };
let HG = null;
export function buildHeightGrid() {
  const { x0, z0, cell, nx, nz } = GRID;
  HG = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) HG[j * (nx + 1) + i] = rawHeight(x0 + i * cell, z0 + j * cell);
  return HG;
}
export function heightGrid() { return HG; }
let TOPS = null; // per-tile block tops (block terrain): land tiles stand flat on their block
export function setTops(t) { TOPS = t; }
export const topAt = (c, r) => (TOPS && inGrid(c, r) ? TOPS[r * COLS + c] : null);
export function heightAt(x, z) {
  if (TOPS) { const t = worldToTile(x, z); if (t) { const v = TOPS[t[1] * COLS + t[0]]; if (v != null) return v; } }
  const { x0, z0, cell, nx, nz } = GRID;
  const u = clamp((x - x0) / cell, 0, nx - 1e-4), v = clamp((z - z0) / cell, 0, nz - 1e-4);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, w = nx + 1;
  const a = HG[j * w + i], b = HG[j * w + i + 1], c = HG[(j + 1) * w + i], d = HG[(j + 1) * w + i + 1];
  if (fu + fv <= 1) return a + (b - a) * fu + (c - a) * fv;
  return d + (c - d) * (1 - fu) + (b - d) * (1 - fv);
}

// ---- tile classification ----------------------------------------------------------
export const MAP = [];
export function tileAt(c, r) { return inGrid(c, r) ? MAP[r][c] : null; }
export function classify() {
  MAP.length = 0;
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const [cx, cz] = tileCenter(c, r);
      let sum = 0, wet = 0, mn = 1e9, mxh = -1e9;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const h = heightAt(cx + i * TILE * 0.2, cz + j * TILE * 0.2); sum += h; if (h < -0.15) wet++; else { mn = Math.min(mn, h); mxh = Math.max(mxh, h); }
      }
      const m = sum / 25;
      let t = 'S';
      const qx = ox(cx), qz = oz(cz);
      const dv = Math.hypot(qx - V0[0], qz - V0[1]);
      const dt = Math.hypot(qx - T0[0], (qz - T0[1]) * 1.1);
      if (isRiver(c, r) || wet > 12) t = 'W';
      else if (!FLAT && dv < 9) t = 'G';
      else if (!FLAT && dt < 11 * HS && m > 0.9) t = 'T';
      else if (m > 4.2 || mxh - mn > 4.5) t = 'H';
      else if (m < 1.1 && wet > 0) t = 'P';
      else if (Math.hypot(qx - AXIS, qz - 4) < 14) t = 'K';
      else if (N2.fbm(Math.abs(c - MID) * 0.25 + 0.3, r * 0.25, 2) > 0.2) t = 'A';
      row.push(t);
    }
    MAP.push(row);
  }
  const set = (c, r, t) => { MAP[r][c] = t; };
  for (const [c, r] of [FORTS.blue, FORTS.red]) set(c, r, 'F');
  const vill = [[11, 13], [16, 26], [18, 15], [10, 26], [15, 19], [20, 22], [6, 20], [21, 8]].map(([c, r]) => [MID - Math.round((24 - c) * SC * K), Math.floor(((-52.5 + 3 * r) * SC * K - Z0) / TILE)]).map(([c, r]) => [c, FOLD_R + 1 + Math.abs(r - FOLD_R)]);
  const villages = [];
  for (const [vc, vr] of vill.slice(0, 5)) {
    let best = null, bd = 1e9;
    for (let r = FOLD_R + 1; r < ROWS; r++) for (let c = 0; c < MID; c++) {
      const t = MAP[r][c], tm = MAP[r][mirrorC(c)];
      if (!'SAKP'.includes(t) || !'SAKP'.includes(tm)) continue;
      if (villages.some(([a, b]) => Math.abs(a - c) + Math.abs(b - r) < 2)) continue;
      const d = Math.abs(c - vc) + Math.abs(r - vr); if (d < bd) { bd = d; best = [c, r]; }
    }
    if (best) { set(best[0], best[1], 'D'); set(mirrorC(best[0]), best[1], 'D'); villages.push(best); }
  }
  const road = (from, to) => {
    const key = (c, r) => c + ',' + r; const dist = new Map([[key(...from), 0]]); const prev = new Map(); const open = [[0, ...from]];
    const cost = (t) => ({ S: 1, K: 1, P: 1.2, A: 2.5, D: 0.8, F: 0.8, R: 0.4, B: 0.4, T: 4, H: 4, W: 6, G: 99 }[t]);
    while (open.length) {
      open.sort((a, b) => a[0] - b[0]); const [d, c, r] = open.shift();
      if (c === to[0] && r === to[1]) break;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr; if (!inGrid(nc, nr) || nc > MID || nr < FOLD_R) continue;
        const t = MAP[nr][nc]; if (t === 'W' && !isRiver(nc, nr)) continue;
        const nd = d + cost(t); if (nd < (dist.get(key(nc, nr)) ?? 1e9)) { dist.set(key(nc, nr), nd); prev.set(key(nc, nr), [c, r]); open.push([nd, nc, nr]); }
      }
    }
    let cur = to; const path = [];
    while (cur && !(cur[0] === from[0] && cur[1] === from[1])) { path.push(cur); cur = prev.get(key(...cur)); }
    for (const [c, r] of path) for (const [mc, mr] of [[c, r], [mirrorC(c), r]]) {
      const t = MAP[mr][mc];
      if (t === 'W') MAP[mr][mc] = 'B'; else if (!'DFBG'.includes(t)) MAP[mr][mc] = 'R';
    }
  };
  road(FORTS.blue, [13, 15]);
  for (const v of villages.slice(0, 6)) road(FORTS.blue, v);
  MAP[15][13] = 'K';
  for (let r = FOLD_R; r < ROWS; r++) for (let c = MID + 1; c < COLS; c++) MAP[r][c] = MAP[r][mirrorC(c)]; // exact east-west mirror
  for (let r = 0; r < FOLD_R; r++) MAP[r] = MAP[mirrorR(r)].slice(); // exact 4-way symmetry
  if (FLAT) for (let c = 0; c < COLS; c++) if (MAP[FOLD_R][c] === 'W' && c > 10 && c < COLS - 11) MAP[FOLD_R][c] = 'B'; // one long bridge across the inland sea
  return MAP;
}

// ---- colours ----------------------------------------------------------------------
export const PAL = {
  deep: 0x1E6F9F, shallow: 0x3FA7C9, foam: 0xE8F6F3,
  sand: 0xF2D49B, sandShade: 0xD9B36C, wetSand: 0xD8BC84,
  grassL: 0x8FD14F, grassM: 0x5DB04B, grassD: 0x3E8E3F, forest: 0x2E7D4F,
  dry: 0xC79A5B, dryD: 0x9C7240, cliff: 0x8A6240, rockWarm: 0xA08B72,
  ash: 0x5E514A, ashD: 0x3F3633,
  road: 0xD9B36C, paddy: 0x8CC63F, paddyWater: 0x5E9E8A, riser: 0x4F7F33,
  fort: 0xBDB3A2, village: 0xD8C48E, seabed: 0xC9AE78,
};

export let MATTE = false;
export function setMatte(v) { MATTE = !!v; }
// calm matte palette: one even grass tone, grey stone cliffs, softer earth
const MATTE_MAP = new Map([
  [0x8FD14F, 0x86AE5A], [0x5DB04B, 0x7DA754], [0x3E8E3F, 0x729F4E], [0x47943C, 0x729F4E], [0x7DBA38, 0x8AB35C],
  [0x4E9C3E, 0x6E9A4B], [0x469237, 0x6A9649], [0x7E9A45, 0x7E9A55], [0x6F8F3E, 0x76985A],
  [0x8F8475, 0x9EA2AC], [0x6F665B, 0x8A8E99], [0x9E927F, 0xACB0B8], [0xC79A5B, 0xC2A274], [0x9C7240, 0xA88A62], [0xB88C52, 0xB59670],
  [0x8CC63F, 0x93BC5E], [0x4F7F33, 0x6B8F4C],
]);
export function terrainColor(x, z, h, ny, out, hexToLin) {
  z = fz(z);
  const slope = 1 - ny;
  const mx = Math.abs(x - AXIS);
  const nv = N2.fbm(mx * 0.09, z * 0.09, 3);
  const nf = N2.n2(x * 0.6, z * 0.6);
  let col = natural(ox(x), oz(z), h, slope, nv), jitter = 0.05;
  const tt = worldToTile(x, z);
  if (tt && h > -0.3) {
    const [c, r] = tt; const t = MAP[r][c];
    const lx = (x - (X0 + c * TILE + TILE / 2)) / TILE, lz = (z - (Z0 + r * TILE + TILE / 2)) / TILE;
    if (!MATTE && t === 'D' && Math.abs(lx) < 0.36 && Math.abs(lz) < 0.36) col = PAL.village;
    if (!MATTE && t === 'F' && Math.abs(lx) < 0.4 && Math.abs(lz) < 0.4) { col = PAL.fort; jitter = 0.03; }
    if (t === 'K' && slope < 0.4 && h > 0.6) col = nv > 0.1 ? PAL.dryD : (nv > -0.2 ? PAL.dry : 0xB88C52);
    if (t === 'A' && slope < 0.45 && h > 0.6) col = nv > 0 ? 0x4E9C3E : 0x469237;
    if (!MATTE && (t === 'R' || t === 'B' || t === 'F' || t === 'D')) {
      const rd = (q) => q === 'R' || q === 'B' || q === 'F' || q === 'D';
      const W = rd(tileAt(c - 1, r)), E = rd(tileAt(c + 1, r)), Nn = rd(tileAt(c, r - 1)), Ss = rd(tileAt(c, r + 1));
      const w = 0.2;
      const onH = Math.abs(lz) < w && ((lx <= 0 && W) || (lx >= 0 && E) || Math.abs(lx) < w);
      const onV = Math.abs(lx) < w && ((lz <= 0 && Nn) || (lz >= 0 && Ss) || Math.abs(lz) < w);
      if ((onH || onV) && slope < 0.5 && t !== 'F') { col = PAL.road; jitter = 0.03; }
    }
  }
  const glow = lavaGlow(ox(x), oz(z), h);
  if (MATTE) { col = MATTE_MAP.get(col) ?? col; jitter = 0.02; }
  hexToLin(col, out);
  const j = 1 + nf * jitter; out[0] *= j; out[1] *= j; out[2] *= j;
  if (glow > 0) { out[0] = mix(out[0], 1.0, glow); out[1] = mix(out[1], 0.18, glow); out[2] = mix(out[2], 0.02, glow); }
  return glow;
}

function natural(x, z, h, slope, nv) {
  const dv = Math.hypot(x - V0[0], z - V0[1]);
  const dm = Math.hypot(x - M0[0], (z - M0[1]) * 1.1);
  const dt = Math.hypot(x - T0[0], (z - T0[1]) * 1.1);
  if (h < -0.35) return h < -3 ? 0xB79A63 : PAL.seabed;
  if (h < 0.55 && slope < 0.45) return h < 0.12 ? PAL.wetSand : (slope > 0.2 ? PAL.sandShade : PAL.sand);
  if (dv < 17 * HS && h > 3) {
    if (dv < 5) return slope > 0.35 ? PAL.ashD : 0x4A3D38;
    const veg = sstep(12, 6, h) * sstep(0.45, 0.2, slope) * (nv > -0.15 ? 1 : 0.3);
    if (veg > 0.6) return h > 7 ? PAL.grassD : 0x47943C;
    if (slope > 0.5) return nv > 0 ? PAL.ash : PAL.ashD;
    return h > 12 ? 0x6E5D53 : (nv > 0.1 ? 0x7A6558 : PAL.ash);
  }
  if (dt < 12 * HS && h > 0.9) {
    if (slope > 0.3) return PAL.riser;
    const tier = Math.floor(h / 0.9);
    return (tier + (nv > 0.25 ? 1 : 0)) % 3 === 0 ? PAL.paddyWater : (tier % 2 ? PAL.paddy : 0x7DBA38);
  }
  if (slope > 0.62) {
    const band = ((Math.floor(h / 0.8 + nv * 0.6) % 3) + 3) % 3;
    if (dm < 13 * HS) return [PAL.rockWarm, PAL.cliff, 0xB59A78][band];
    return [0x8F8475, 0x6F665B, 0x9E927F][band];
  }
  if (slope > 0.42) return dm < 13 * HS ? 0x7E9A45 : (nv > 0 ? 0x6F8F3E : 0x6F665B);
  if (dm < 11 * HS && h > 5) return nv > 0.1 ? PAL.grassM : PAL.grassD;
  if (nv > 0.4 && !MATTE) return PAL.dry;
  if (h > 3.5) return nv > 0 ? PAL.grassD : 0x47943C;
  if (nv > 0.05) return PAL.grassM;
  if (nv < -0.3) return PAL.grassD;
  return PAL.grassL;
}

function lavaGlow(x, z, h) {
  const dv = Math.hypot(x - V0[0], z - V0[1]);
  let g = 0;
  if (dv < 4.4) g = sstep(18.5, 16.5, h) * 0.95;
  for (const p of LAVA) {
    const d = polyDist(x, z, p) + N.n2(x * 0.5, z * 0.5) * 0.3;
    if (h > 3.5) g = Math.max(g, sstep(0.65, 0.18, d) * 0.85 * sstep(3.5, 7, h));
  }
  return g;
}
