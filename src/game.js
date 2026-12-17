// Tahta Nusa — units, rules preview, battle animation, simple AI.
import SPR from './sprites.js';
import { addUnitArt } from './unitart.js';
addUnitArt(SPR);
import { TYPES, PICKABLE as HEROES, TERRAIN } from './data.js';
import * as P from './props.js';
import * as M from './models.js';
import { createVFX } from './vfx.js';
import { ic } from './icons.js';

export function initGame(ctx) {
  const { THREE, scene, camera, controls, terrain, tileTex, gridU, W, params } = ctx;
  const $ = (id) => document.getElementById(id);
  const loader = new THREE.TextureLoader();
  const tex = {};
  for (const [k, v] of Object.entries(SPR)) { const t = loader.load(v.src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex[k] = t; }

  // ------------------------------------------------------------ tweens / timing
  const tweens = [];
  let skipping = false;
  let speed = 1; // seconds multiplier during a battle
  const tween = (dur, fn) => new Promise((res) => { if (skipping || dur <= 0) { fn(1); res(); return; } tweens.push({ t: 0, dur, fn, res }); });
  const wait = (s) => tween(s * speed, () => {});
  const ease = (k) => k * k * (3 - 2 * k);

  // ------------------------------------------------------------ unit visuals
  const units = [];
  const HEIGHT = { hero: 2.2, unit: 2.0, kebo: 2.15, ketapel: 1.9, kapal: 2.5 }; // ~half a tree, a third of a house
  const blobTex = ctx.smokeTex;
  const ringGeo = {
    blue: new THREE.TorusGeometry(0.95, 0.07, 4, 32).rotateX(Math.PI / 2),
    red: new THREE.TorusGeometry(1.1, 0.07, 4, 3).rotateX(Math.PI / 2).rotateY(Math.PI / 2),
    neutral: new THREE.TorusGeometry(1.15, 0.07, 4, 4).rotateX(Math.PI / 2),
  };
  const ringMat = { blue: new THREE.MeshBasicMaterial({ color: 0x5aa2ff }), red: new THREE.MeshBasicMaterial({ color: 0xff7a6e }), neutral: new THREE.MeshBasicMaterial({ color: 0xF5B83D }) };
  const lordGeo = { naga: P.nagaGeo(), golem: P.golemGeo(), serpent: P.serpentGeo() };
  const lordMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 });

  const MANA_MAX = 10, MANA_COST = [3, 6];
  const hasMana = (u) => !!(u.T.hero || u.type === 'dukun' || u.type === 'resi');
  function gainMana(u, n) { if (!hasMana(u) || u.dead) return; u.mana = Math.min(MANA_MAX, (u.mana || 0) + n); hpCanvas(u); }
  const skillReady = (u, i) => hasMana(u) ? (u.mana || 0) >= MANA_COST[i] : !u.cd[i];
  const TEAM_CSS = { blue: '#2F7DF0', red: '#E04B3F', green: '#2FA84F', purple: '#8E4FD0', neutral: '#9A9A9A' };
  function hpCanvas(u) {
    if (u.mana == null) u.mana = hasMana(u) ? 4 : 0; showMembers(u);
    const cv = u.hpCv, g = cv.getContext('2d'); const f = Math.max(0, u.hpShown / u.maxHp), mm = hasMana(u);
    g.clearRect(0, 0, 128, 32);
    g.fillStyle = 'rgba(12,16,24,.88)'; g.beginPath(); g.roundRect(0, 0, 128, mm ? 30 : 20, 5); g.fill();
    g.fillStyle = TEAM_CSS[u.team] || '#999'; g.beginPath(); g.roundRect(2, 2, 14, 16, 3); g.fill();                 // team strip
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(19, 3, 106, 14);
    g.fillStyle = u.team === 'blue' ? '#45D35C' : u.team === 'neutral' ? '#E0B341' : '#E5432F'; g.fillRect(19, 3, 106 * f, 14); // own green, foe red
    g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 1; i < Math.ceil(u.maxHp / 10); i++) g.fillRect(19 + (106 * i * 10) / u.maxHp, 3, 1, 14); // 10-HP ticks
    if (mm) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(19, 21, 106, 6); g.fillStyle = '#3AA0FF'; g.fillRect(19, 21, (106 * u.mana) / MANA_MAX, 6); }
    u.hpTex.needsUpdate = true;
  }
  function makeUnit(type, team, c, r) {
    const T = TYPES[type]; const g = new THREE.Group(); scene.add(g);
    const u = { id: units.length, type, T: T.hero ? { ...T } : T, team, items: [], c, r, hp: T.hp, maxHp: T.hp, hpShown: T.hp, cd: [0, 0], acted: false, moved: false, g, dead: false, bob: Math.random() * 6 };
    if (T.fort) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 2.6).translate(0, 1.7, 0), new THREE.MeshBasicMaterial({ visible: false }));
      u.vis = m; u.h = 4.2; u.baseScale = 1; g.add(m);
    } else if (T.model) {
      const m = new THREE.Mesh(lordGeo[T.model], lordMat.clone()); m.castShadow = true; m.scale.setScalar(T.mscale || { golem: 0.62, naga: 0.7, serpent: 0.78 }[T.model]);
      u.vis = m; u.h = T.mh || { golem: 2.8, naga: 2.5, serpent: 2.8 }[T.model]; u.baseScale = m.scale.x; g.add(m);
    } else {
      const s = SPR[T.sprite]; const h = T.hero ? HEIGHT.hero : (HEIGHT[type] || HEIGHT.unit); const w = h * s.w / s.h;
      const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
      const mat = new THREE.MeshBasicMaterial({ map: tex[T.sprite], alphaTest: 0.45, side: THREE.DoubleSide, color: new THREE.Color(1.12, 1.12, 1.12), transparent: false });
      const m = new THREE.Mesh(geo, mat); u.vis = m; u.h = h; u.baseScale = 1; u.flip = W.FORTS[team] && W.FORTS[team][0] > W.MID ? -1 : 1; m.scale.x = u.flip; g.add(m);
    }
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
    blob.position.y = 0.08; g.add(blob); u.blob = blob; if (T.fort) blob.visible = false;
    u.ring = null;
    u.hpCv = document.createElement('canvas'); u.hpCv.width = 128; u.hpCv.height = 32;
    u.hpTex = new THREE.CanvasTexture(u.hpCv); u.hpTex.colorSpace = THREE.SRGBColorSpace;
    u.hpBar = new THREE.Sprite(new THREE.SpriteMaterial({ map: u.hpTex, depthTest: false, transparent: true }));
    u.hpBar.scale.set(T.fort ? 2.6 : 1.25, T.fort ? 0.5 : 0.31, 1); u.hpBar.renderOrder = 10; u.hpBar.position.y = u.h + 0.4; g.add(u.hpBar); hpCanvas(u);
    if (type === 'prajurit') { u.xp = 0; u.level = 1; }
    placeAt(u, c, r); units.push(u);
    if (!T.model && M.hasModel(type)) M.loadModel(type).then((base) => {
      if (u.dead) return;
      const hex = team === 'neutral' ? 0x4A4A4A : { blue: 0x2F7DF0, red: 0xE04B3F, green: 0x2FA84F, purple: 0x8E4FD0 }[team];
      const n = T.hero ? 1 : SQUAD[type] || 1;
      const m = M.squad(base, hex, (T.hero ? M.MODEL_H.hero : M.MODEL_H[type] || M.MODEL_H.unit) * (n > 1 ? 0.84 : 1), n);
      if (T.hero) u.h = M.MODEL_H.hero; u.mdl = m.root; u.mixer = m.mixer; u.acts = m.acts; u.members = m.members || null; u.squadN = n; applyRank(u); showMembers(u); g.add(u.mdl); u.vis.material.visible = false;
      u.mixer.addEventListener('finished', (e) => { if (e.action === u.cur && e.action !== u.acts.Death && !u.dead) play(u, 'Idle'); });
      const [fc, fr] = W.FORTS[team] || [W.MID, W.FOLD_R]; const [cx, cz] = W.tileCenter(W.MID, W.FOLD_R), [px, pz] = W.tileCenter(c, r);
      u.mdl.rotation.y = Math.atan2(cx - px, cz - pz); play(u, 'Idle'); if (u.items && u.items.length) dress(u, u.items);
      u.mixer.update(Math.random() * 2);
    }).catch((e) => console.warn('model', type, e));
    return u;
  }
  // troops show as a squad; fallen soldiers leave the formation as HP drops
  const SQUAD = { prajurit: 4, pemanah: 3, preman: 3, jagabaya: 3, elang: 2 };
  function showMembers(u) { if (!u.members) return; const k = Math.max(1, Math.ceil(u.squadN * Math.max(0, u.hp) / u.maxHp)); u.members.forEach((m, i) => { m.visible = i < k; }); }
  // animation clips on the 3D models (no-ops for sprite units)
  function play(u, name, once = false) {
    if (!u.acts) return 0; const a = u.acts[name] || (name === 'Run' ? u.acts.Walk : name === 'Hit' ? u.acts.Block : null); if (!a) return 0;
    if (u.cur === a && !once) return a.getClip().duration;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once; a.timeScale = once && animMode === 'fast' ? 1.6 : name === 'Walk' && a.getClip().duration > 2 ? 2.0 : name === 'Walk' ? 1.3 : 1;
    if (u.cur && u.cur !== a) a.crossFadeFrom(u.cur, once ? 0.07 : 0.13, false); a.play(); u.cur = a; return a.getClip().duration;
  }
  function face(u, x, z) { if (u.mdl) u.heading = Math.atan2(x - u.g.position.x, z - u.g.position.z); }
  function groundY(c, r) { const [x, z] = W.tileCenter(c, r); const t = W.tileAt(c, r); const h = W.heightAt(x, z); return t === 'W' ? 0.05 : t === 'B' ? Math.max(h, 1.0) + 0.3 : h; }
  function tilePos(c, r) { const [x, z] = W.tileCenter(c, r); return new THREE.Vector3(x, groundY(c, r), z); }
  function placeAt(u, c, r) { u.c = c; u.r = r; u.g.position.copy(tilePos(c, r)); }
  const unitAt = (c, r) => units.find((u) => !u.dead && u.c === c && u.r === r);
  // ------------------------------------------------------------ fog of war (kabut perang)
  // 0 = never seen, 1 = explored (dim, enemies hidden), 2 = in sight of a blue unit
  const fogOn = ctx.params.get('fog') !== '0';
  const explored = new Uint8Array(W.COLS * W.ROWS), sight = new Uint8Array(W.COLS * W.ROWS), birdSeen = new Map();
  const visionOf = (u) => (u.T.sight || (u.T.hero ? 5 : u.type === 'pemanah' ? 5 : 4)) + (isFly(u) ? 1 : 0) + ('HG'.includes(W.tileAt(u.c, u.r)) ? 1 : 0);
  let fogKey = '';
  function refreshFog(force) {
    const blues = units.filter((u) => !u.dead && u.team === 'blue');
    const key = blues.map((u) => u.id + ':' + u.c + ',' + u.r).join('|');
    if (key === fogKey && !force) return; fogKey = key;
    sight.fill(0);
    // ground units remember what they saw; a bird's memory dies with the bird
    for (const u of blues) {
      let mem = explored; if (u.T.scout) { if (!birdSeen.has(u.id)) birdSeen.set(u.id, new Uint8Array(W.COLS * W.ROWS)); mem = birdSeen.get(u.id); }
      const R0 = visionOf(u); for (let dr = -R0; dr <= R0; dr++) for (let dc = -R0; dc <= R0; dc++) if (dc * dc + dr * dr <= R0 * R0 + 1) { const c = u.c + dc, r = u.r + dr; if (W.inGrid(c, r)) { sight[r * W.COLS + c] = 1; mem[r * W.COLS + c] = 1; } }
    }
    { const [fc, fr] = W.FORTS.blue; for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) if (W.inGrid(fc + dc, fr + dr)) { sight[(fr + dr) * W.COLS + fc + dc] = 1; explored[(fr + dr) * W.COLS + fc + dc] = 1; } }
    for (const [id] of birdSeen) if (!blues.some((u) => u.id === id)) birdSeen.delete(id);
    const d = ctx.fogTex.image.data;
    for (let i = 0; i < sight.length; i++) { let ex = explored[i]; if (!ex) for (const m of birdSeen.values()) if (m[i]) { ex = 1; break; } d[i * 4] = !fogOn ? 255 : sight[i] ? 255 : ex ? 120 : 0; }
    ctx.fogTex.needsUpdate = true;
  }
  const seen = (c, r) => !fogOn || sight[r * W.COLS + c] === 1;
  const radarSeen = (u) => (u.revealed || 0) >= turn;
  function applyFogToUnits() { for (const u of units) if (!u.dead && u.team !== 'blue') u.g.visible = seen(u.c, u.r) && (!u.T.scout || radarSeen(u)); }
  window.PW_fog = { explored, sight };
  const isFly = (u) => !!u.T.fly;
  const canStand = (u, t) => {
    if (!t) return false;
    if (u.T.boat || u.T.water) return t === 'W';
    if (isFly(u)) return true;
    return t !== 'W' && t !== 'G';
  };
  const cost = (u, t) => (isFly(u) ? 1 : (u.T.boat || u.T.water) ? (t === 'W' ? 1 : 99) : (TERRAIN[t]?.cost ?? 99));

  // ------------------------------------------------------------ rules helpers
  const dist = (a, b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
  const classOf = (u) => ({ arjuna: 'pemanah' }[u.type] || u.type);
  function rangeOf(u, c = u.c, r = u.r) {
    let [mn, mxr] = u.T.range;
    if ((u.type === 'pemanah' || u.type === 'ketapel' || u.type === 'arjuna') && W.tileAt(c, r) === 'H') mxr += 1;
    return [mn, mxr];
  }
  const antiSky = (a) => a.T.antiAir || a.type === 'pemanah' || a.type === 'ketapel' || a.T.sky;
  function canHit(a, b, c = a.c, r = a.r) { if (!!a.T.scout !== !!b.T.scout) return false; if (b.T.sky && !antiSky(a)) return false; const d = Math.abs(c - b.c) + Math.abs(r - b.r); const [mn, mxr] = rangeOf(a, c, r); return d >= mn && d <= mxr; }
  function terrainDef(u) {
    const t = W.tileAt(u.c, u.r); let d = TERRAIN[t]?.def ?? 0;
    if (u.type === 'anoman' && t === 'A') d = 0.3;
    if (t === 'P') d = isFly(u) || u.T.boat ? 0 : -0.1;
    if (u.shield) d += 0.2;
    return d;
  }
  // keraton has no weapon of its own: guards standing on or next to it answer with their own attacks
  const guardUnits = (f) => units.filter((u) => !u.dead && u.team === f.team && !u.T.fort && !u.T.lord && Math.abs(u.c - f.c) + Math.abs(u.r - f.r) <= 1);
  const guardsOf = (f) => guardUnits(f).length;
  function calc(att, def, skill) {
    let atk = att.T.atk + (skill ? skill.bonus : 0) + 0;
    if (att.type === 'anoman' && W.tileAt(att.c, att.r) === 'A') atk += 3;
    const adv = att.T.adv.includes(classOf(def)) ? 1.25 : 1;
    const crit = Math.random() < 0.1;
    const raw = atk * adv * (crit ? 1.5 : 1) * (0.9 + Math.random() * 0.2) - def.T.def * (1 - (att.T.pierce || 0));
    const skyK = def.T.sky ? (att.T.antiAir ? 2 : att.T.sky ? 1 : 0.3) : att.T.antiAir ? 0.7 : 1;
    const dmg = Math.max(1, Math.round(raw * skyK * (1 - terrainDef(def))));
    return { dmg, crit, adv: adv > 1, bad: def.T.adv.includes(classOf(att)) };
  }

  // ------------------------------------------------------------ highlight + selection
  function paint(moves = [], targets = [], sel = null, info = []) {
    const d = tileTex.image.data; d.fill(0);
    for (const [c, r] of moves) d[(r * W.COLS + c) * 4] = 255;
    for (const u of targets) d[(u.r * W.COLS + u.c) * 4 + 1] = 255;
    if (sel) d[(sel.r * W.COLS + sel.c) * 4 + 2] = 255;
    for (const [c, r] of info) d[(r * W.COLS + c) * 4 + 3] = 255;
    tileTex.needsUpdate = true;
  }
  function reach(u) {
    const key = (c, r) => c + ',' + r; const best = new Map([[key(u.c, u.r), u.T.move]]); const prev = new Map(); const q = [[u.c, u.r, u.T.move]];
    while (q.length) {
      const [c, r, m] = q.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, t = W.tileAt(nc, nr); if (!t) continue;
        const o = unitAt(nc, nr); if (o && o.team !== u.team && !isFly(u)) continue;
        if (!isFly(u) && !canStand(u, t) && !(u.T.boat && t === 'W')) continue;
        const left = m - cost(u, t); if (left < 0) continue;
        if ((best.get(key(nc, nr)) ?? -1) >= left) continue;
        best.set(key(nc, nr), left); prev.set(key(nc, nr), [c, r]);
        const zoc = !isFly(u) && units.some((e) => !e.dead && e.team !== u.team && Math.abs(e.c - nc) + Math.abs(e.r - nr) === 1);
        if (!zoc) q.push([nc, nr, left]);
      }
    }
    best.delete(key(u.c, u.r));
    const tiles = [...best.keys()].map((k) => k.split(',').map(Number)).filter(([c, r]) => !unitAt(c, r) && canStand(u, W.tileAt(c, r)));
    return { tiles, prev };
  }
  const enemiesOf = (u) => units.filter((e) => !e.dead && e.team !== u.team);
  const targetsFrom = (u) => enemiesOf(u).filter((e) => canHit(u, e));

  // ------------------------------------------------------------ UI
  let gameStart = 0, finalOn = false, lastClock = '';
  let state = 'pick', sel = null, moveSet = [], action = 'atk', turn = 1, animMode = 'full', skipStreak = 0, seenTypes = new Set();
  const TEAM_NAME = { blue: 'Pasukan biru (kamu)', red: 'Pasukan merah (AI)', green: 'Pasukan hijau (AI)', purple: 'Pasukan ungu (AI)', neutral: 'Lord netral' };
  const TEAM_SHORT = { blue: 'Biru', red: 'Merah (AI)', green: 'Hijau (AI)', purple: 'Ungu (AI)' };
  let aiTeam = 'red';
  const alive = (team) => !(kingdom[team] && kingdom[team].out) && units.some((u) => !u.dead && u.team === team && (u.T.fort || (!u.T.guard && !u.T.lord)));
  const CP_MAX = 6, FINAL_AT = (+params.get('final') || 900) * 1000, LORD_TURN = 6, BIRD_MAX = 3, TAX = 15, FORT_TAX = 25;
  const kingdom = Object.fromEntries(W.TEAMS.map((t) => [t, { gold: 100, cp: CP_MAX, lv: 1 }]));
  const FORT_LV = [null, { n: 'Dasar' }, { n: 'Menengah', cost: 150, hp: 60 }, { n: 'Tinggi', cost: 250, hp: 70 }];
  const villages = []; // { c, r, owner, pending: {team, id} | null, guardDue: team | null, flag }
  for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) if (W.tileAt(c, r) === 'D') villages.push({ c, r, owner: null, pending: null, guardDue: null, flag: null });
  const villageAt = (c, r) => villages.find((v) => v.c === c && v.r === r);
  const ownedBy = (team) => villages.filter((v) => v.owner === team).length;
  const freeUnit = (u) => u.T.guard || u.T.lord || !kingdom[u.team];
  const canAct = (u) => u.spent || freeUnit(u) || kingdom[u.team].cp > 0;
  function spend(u) { if (!u.spent && !freeUnit(u)) { u.spent = true; kingdom[u.team].cp--; setTop(); } }
  const TEAM_HEX = { blue: 0x2F7DF0, red: 0xE04B3F, green: 0x2FA84F, purple: 0x8E4FD0 };
  const flagGeo = new THREE.PlaneGeometry(0.9, 0.55).translate(0.45, 0, 0), poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5).translate(0, 1.1, 0);
  function raiseFlag(v, team) { // old banner slides down, the new one rises and waves (none on neutral villages)
    const [x, z] = W.tileCenter(v.c, v.r), y0 = groundY(v.c, v.r);
    if (!v.flag) { const g = ctx.makeBanner(team || 'blue', 2.6, 1.0); g.position.set(x - 0.55, y0, z - 0.2); g.userData.cloth.position.y = 0.3; g.userData.cloth.visible = false; scene.add(g); v.flag = g; }
    const cl = v.flag.userData.cloth, top = 2.6 - 0.36;
    const down = cl.visible ? tween(0.45, (k) => { cl.position.y = top - (top - 0.3) * k; }) : Promise.resolve();
    down.then(() => { if (!team) { cl.visible = false; return; } cl.material = ctx.flagMats[team]; cl.visible = true; vfx.glory(new THREE.Vector3(x, y0 + 0.4, z), ctx.TEAM_HEX[team]); ringFX(new THREE.Vector3(x, y0 + 0.3, z), new THREE.Color(ctx.TEAM_HEX[team]).multiplyScalar(2), 2.2, 0.6); sparks(new THREE.Vector3(x, y0 + 0.6, z), [ctx.TEAM_HEX[team], 0xFFE7A0], 18, 1.2, 2.5, 0.7); return tween(0.8, (k) => { cl.position.y = 0.3 + (top - 0.3) * (1 - (1 - k) ** 3); }); });
  }
  function setOwner(v, team) {
    v.owner = team; v.pending = null; v.guardDue = team;
    raiseFlag(v, team);
    if (team === 'blue' || seen(v.c, v.r)) floatText(new THREE.Vector3(...W.tileCenter(v.c, v.r)).setY(groundY(v.c, v.r) + 2.5), 'Desa direbut', 'heal');
  }
  function captureHere(u) { // 1 action: neutral village is taken now, an enemy village after holding it one full turn
    const v = villageAt(u.c, u.r); if (!v || v.owner === u.team || u.T.scout || u.T.sky) return false;
    spend(u);
    if (!v.owner) setOwner(v, u.team); else { v.pending = { team: u.team, id: u.id }; if (u.team === 'blue') floatText(unitTop(u, 1.2), 'Tahan 1 giliran', 'def'); }
    return true;
  }
  function freeNear(c0, r0, probeType) {
    const probe = { T: TYPES[probeType], team: '' };
    for (let d = 1; d < 4; d++) for (let dc = -d; dc <= d; dc++) for (const dr of [d - Math.abs(dc), -(d - Math.abs(dc))]) { const c = c0 + dc, r = r0 + dr; if (canStand(probe, W.tileAt(c, r)) && !unitAt(c, r)) return [c, r]; }
    return null;
  }
  const RECRUITS = ['prajurit', 'pemanah', 'dukun', 'kebo', 'resi', 'ketapel', 'elang', 'arca', 'basuki'];
  const countOf = (team, type) => units.filter((u) => !u.dead && u.team === team && u.type === type).length;
  const UNIT_CAP = 12; // per kingdom, hero and allied Lords not counted
  const armyOf = (team) => units.filter((u) => !u.dead && u.team === team && !u.T.fort && !u.T.hero && !u.T.lord).length;
  const locked = (team, type) => { const T = TYPES[type]; return armyOf(team) >= UNIT_CAP || (T.unlock && turn < T.unlock) || (T.max && countOf(team, type) >= T.max); };
  const birdsOf = (team) => units.filter((u) => !u.dead && u.team === team && u.T.scout).length;
  // ---- item shop (gold earned in the match only; 3 slots per hero)
  const ITEMS = {
    keris: { ic: '🗡️', n: 'Keris Pusaka', cost: 120, d: '+3 serangan', fx: (T) => { T.atk += 3; } },
    tameng: { ic: '🛡️', n: 'Tameng Anyam', cost: 110, d: '+2 pertahanan', fx: (T) => { T.def += 2; } },
    terompah: { ic: '👡', n: 'Terompah Bayu', cost: 100, d: '+1 jangkauan gerak', fx: (T) => { T.move += 1; } },
    mustika: { ic: '💍', n: 'Cincin Mustika', cost: 90, d: '+1 mana tiap giliran dan +4 mana sekarang', fx: (T, u) => { T.manaRegen = (T.manaRegen || 0) + 1; gainMana(u, 4); } },
    jamu: { ic: '🍵', n: 'Jamu Kuat', cost: 45, d: 'Sekali pakai: pulihkan 15 HP hero sekarang. Tidak memakai slot.', once: true, fx: (T, u) => { const h = Math.min(15, u.maxHp - u.hp); u.hp += h; u.hpShown = u.hp; hpCanvas(u); if (h) floatText(unitTop(u, 0.9), '+' + h, 'heal'); } },
  };
  // looks: each entry attaches small meshes to rig bones and/or adds an aura; items and (later) skins share this
  const LOOKS = {
    keris: { aura: 0xFFC94A, attach: [{ bone: 'Hips', make: () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.42, 4), new THREE.MeshStandardMaterial({ color: 0xD8D2C0, metalness: 0.8, roughness: 0.25, emissive: 0x553300 })); b.rotation.z = Math.PI; b.position.y = -0.2; const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: 0xC9A227, metalness: 0.6, roughness: 0.3 })); g.add(b, h); g.rotation.z = 0.5; return g; }, pos: [0.2, 0, 0.12], size: 1 }] },
    tameng: { aura: 0x7FC8FF, attach: [{ bone: 'LeftForeArm', make: () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0xC9A15B, roughness: 0.8 })); const r = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 18), new THREE.MeshStandardMaterial({ color: 0x8A5A2B })); r.rotation.x = Math.PI / 2; m.add(r); m.rotation.z = Math.PI / 2; return m; }, pos: [0, 0.12, 0.08], size: 1 }] },
    terompah: { aura: 0x7CFFB0, attach: [] },
    mustika: { aura: 0x6FA8FF, attach: [{ bone: 'RightHand', make: () => new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshStandardMaterial({ color: 0x9FD0FF, emissive: 0x3A7BFF, emissiveIntensity: 2.5 })), pos: [0, 0.05, 0], size: 1 }] },
  };
  const auraTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,.55)'); gr.addColorStop(0.75, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); return t; })();
  function dress(u, looks) {
    if (u.dressing) for (const o of u.dressing) o.parent && o.parent.remove(o); u.dressing = [];
    const col = new THREE.Color(0, 0, 0); let n = 0;
    for (const id of looks) { const L = LOOKS[id]; if (!L) continue; if (L.aura != null) { col.add(new THREE.Color(L.aura)); n++; }
      if (u.mdl) for (const a of L.attach) { const bone = u.mdl.getObjectByName(a.bone); if (!bone) continue; const m = a.make(); bone.updateWorldMatrix(true, false); const ws = new THREE.Vector3().setFromMatrixScale(bone.matrixWorld).x || 1; m.scale.multiplyScalar(a.size / ws * u.g.scale.x); m.position.set(...a.pos).multiplyScalar(1 / ws); bone.add(m); u.dressing.push(m); } }
    if (n) { const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: auraTex, color: col.multiplyScalar(1.6 / n), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.y = 0.12; ring.userData.aura = true; u.g.add(ring); u.dressing.push(ring); u.aura = ring; } else u.aura = null;
  }
  const heroOf = (team) => units.find((u) => !u.dead && u.team === team && u.T.hero);
  const fortOf = (team) => units.find((u) => !u.dead && u.team === team && u.T.fort);
  const stars = (n) => '⭐'.repeat(n);
  function canUpgrade(team) { const k = kingdom[team], nx = FORT_LV[k.lv + 1]; return !!nx && !finalOn && !k.out && k.gold >= nx.cost && k.cp > 0 && fortOf(team); }
  function fortLook(team, lv) { // each level adds brick meru towers and a taller gate: grander, no new powers
    const grp = ctx.forts[team]; if (!grp) return; const fm = grp.children[0]; fm.scale.setScalar(0.86 + (lv - 1) * 0.1);
    const [c, r] = W.FORTS[team]; const [x, z] = W.tileCenter(c, r); const y0 = W.heightAt(x, z);
    const brick = new THREE.MeshStandardMaterial({ color: 0xB4553A, roughness: 0.9, flatShading: true }), roof = new THREE.MeshStandardMaterial({ color: lv >= 3 ? 0xE9B949 : 0x5A4630, roughness: lv >= 3 ? 0.4 : 0.9, metalness: lv >= 3 ? 0.4 : 0, flatShading: true });
    const meru = (px, pz, tiers, s) => { const g = new THREE.Group(); let y = 0; { const b = new THREE.Mesh(new THREE.BoxGeometry(0.7 * s, 0.9 * s, 0.7 * s), brick); b.position.y = 0.45 * s; g.add(b); } y = 0.9 * s; for (let i = 0; i < tiers; i++) { const w = (0.95 - i * 0.18) * s; const m = new THREE.Mesh(new THREE.ConeGeometry(w * 0.75, 0.38 * s, 4), roof); m.rotation.y = Math.PI / 4; m.position.y = y + 0.19 * s; g.add(m); y += 0.3 * s; } g.position.set(px, W.heightAt(px, pz) , pz); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); grp.add(g); return g; };
    if (lv === 2) { meru(x - 1.15, z - 1.15, 3, 1.0); meru(x + 1.15, z + 1.15, 3, 1.0); }
    if (lv === 3) { meru(x + 1.15, z - 1.15, 5, 1.15); meru(x - 1.15, z + 1.15, 5, 1.15); for (const o of grp.children) if (o.isGroup && !o.userData.cloth) o.scale.multiplyScalar(1.12); }
    void y0;
  }
  async function upgradeFort(team) {
    const k = kingdom[team], nx = FORT_LV[k.lv + 1], f = fortOf(team); if (!canUpgrade(team)) return false;
    k.gold -= nx.cost; k.cp--; k.lv++; f.maxHp += nx.hp; f.hp = Math.min(f.maxHp, f.hp + nx.hp); f.hpShown = f.hp; hpCanvas(f);
    fortLook(team, k.lv);
    const p = f.g.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    if (team === 'blue' || seen(f.c, f.r)) { vfx.glory(f.g.position.clone().add(new THREE.Vector3(0, 0.4, 0))); vfx.dust(f.g.position.clone(), 0xBDB3A2, 20); sparks(p, [0xFFE7A0, 0xE9B949, 0xffffff], 40, 0.6, 3.5, 1.4); sparks(f.g.position.clone(), [0xB9A58A, 0x8a7a66], 24, 0.4, 2, 1.2); floatText(unitTop(f, 1.2), stars(k.lv) + ' +' + nx.hp, 'adv'); shakeAmt = 0.25; }
    setTop(); return true;
  }

  function buyItem(team, id) {
    const k = kingdom[team], it = ITEMS[id], h = heroOf(team); if (!k || !h || k.gold < it.cost) return false;
    if (!it.once && (h.items.length >= 3 || h.items.includes(id))) return false;
    if (it.once && h.hp >= h.maxHp) return false;
    k.gold -= it.cost; it.fx(h.T, h); if (!it.once) { h.items.push(id); dress(h, h.items); auraFX(h, 'none'); } setTop(); return true;
  }
  function openShop() {
    const k = kingdom.blue, h = heroOf('blue'), el = $('recruit'); el.querySelector('h2').textContent = '🏪';
    $('rc-info').innerHTML = `🪙 ${k.gold} · ${h ? [0, 1, 2].map((i) => `<span style="display:inline-grid;place-items:center;width:30px;height:30px;border-radius:8px;border:1.5px solid #E9C46A;margin-left:4px">${h.items[i] ? ITEMS[h.items[i]].ic : ''}</span>`).join('') : '—'}`;
    el.querySelector('.rc-list').innerHTML = Object.entries(ITEMS).map(([id, it]) => { const dis = !h || k.gold < it.cost || (!it.once && (h.items.length >= 3 || h.items.includes(id))) || (it.once && h.hp >= h.maxHp);
      return `<button data-i="${id}" ${dis ? 'disabled' : ''} data-tip="<b>${it.n}</b>${it.d}"><span style="font-size:30px">${it.ic}</span><span><b>🪙 ${it.cost}</b></span></button>`; }).join('');
    el.querySelectorAll('button[data-i]').forEach((b) => (b.onclick = () => { if (buyItem('blue', b.dataset.i)) { if (sel) unitCard(sel); } openShop(); }));
    el.classList.add('on');
  }
  function recruit(team, type) {
    const k = kingdom[team], T = TYPES[type]; if (finalOn || !k || k.gold < T.cost || k.cp <= 0) return null;
    if (T.scout && birdsOf(team) >= BIRD_MAX) return null;
    if (locked(team, type)) return null;
    const spot = freeNear(...W.FORTS[team], type); if (!spot) return null;
    k.gold -= T.cost; k.cp--;
    const u = makeUnit(type, team, ...spot); u.acted = true; u.moved = true; u.spent = true; u.vis.material.color?.setScalar(0.62);
    if (team !== 'blue') u.g.visible = seen(u.c, u.r) && !T.scout; setTop(); return u;
  }
  function clockText() { if (finalOn) return '⚔️'; const left = Math.max(0, FINAL_AT - (gameStart ? performance.now() - gameStart : 0)) / 1000; return Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'); }
  function setTop() {
    const k = kingdom.blue, who = state === 'ai' ? aiTeam : 'blue', st = (ic, v, tip) => `<span class="st" data-tip="${tip}">${ic} ${v}</span>`;
    const tm = (t) => `<span class="tm ${t === who ? 'now' : ''} ${kingdom[t].out ? 'out' : ''}" style="color:${TEAM_CSS[t]}" data-tip="${TEAM_SHORT[t]}: ${ownedBy(t)} desa dikuasai">${ctx.flagURL ? `<img src="${ctx.flagURL[t]}" alt="">` : ''}${ownedBy(t)}</span>`;
    $('scores').innerHTML = tm('blue') + tm('green') + `<span class="clk ${finalOn ? 'final' : ''}" data-tip="${finalOn ? 'Babak final: keraton runtuh, hero terakhir yang hidup menang' : 'Sisa waktu sampai babak final. Saat habis, semua keraton runtuh dan hero terakhir yang hidup menang.'}">${finalOn ? '🌅' : ''}${clockText()}</span>` + tm('red') + tm('purple');
    const tr = $('turnrow'), end = $('btn-end');
    if (!tr.querySelector('.who')) { tr.innerHTML = '<span class="who"></span>'; $('hud').appendChild(end); }
    const w = tr.querySelector('.who'); w.style.setProperty('--tc', TEAM_CSS[who]); w.innerHTML = `${ic('hourglass')} ${turn}`; w.dataset.tip = `Giliran ke-${turn}: ${TEAM_SHORT[who] || 'Biru'}`;
    end.style.display = state === 'player' ? '' : 'none';
    end.dataset.cp = k.cp + '/' + CP_MAX;
    end.classList.toggle('pulse', state === 'player' && k.cp <= 0);
    drawRoster(); unitCard(typeof sel === 'undefined' ? null : sel || null);
    $('mystats').innerHTML = st(ic('castle'), stars(k.lv), 'Keraton ' + FORT_LV[k.lv].n + '. Naikkan level lewat keraton: HP bertambah, bangunan makin megah.') + st(ic('lightning-helix', 'y'), `${k.cp}/${CP_MAX}`, 'Aksi tersisa giliran ini. Tiap unit yang bergerak, menyerang, atau merebut memakai 1.') + st(ic('two-coins', 'g'), k.gold, `Emas. Pemasukan tiap giliran: ${FORT_TAX} dari keraton + ${TAX} per desa.`) + st(ic('village'), ownedBy('blue'), 'Desa yang kamu kuasai');
  }
  // ------------------------------------------------------------ roster (bottom-centre)
  const rosterIdx = {};
  function drawRoster() {
    const el = $('roster'); const mine = units.filter((u) => !u.dead && u.team === 'blue' && !u.T.fort);
    const groups = new Map(); for (const u of mine) { const k = u.type; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(u); }
    const n = armyOf('blue');
    el.innerHTML = `<span class="cap ${n >= UNIT_CAP ? 'full' : ''}" data-tip="Jumlah pasukan (hero dan Lord tidak dihitung). Batas ${UNIT_CAP}.">${n}/${UNIT_CAP}</span>` + [...groups].map(([k, arr]) => { const T = arr[0].T, im = T.sprite && SPR[T.sprite] ? `<img src="${SPR[T.sprite].src}" alt="">` : (T.icon || '•'); const done = arr.every((u) => u.acted); return `<button data-k="${k}" class="${done ? 'done' : ''}" data-tip="<b>${T.name}</b>${arr.length} unit, ${arr.filter((u) => !u.acted).length} siap">${im}<b>${arr.length}</b></button>`; }).join('');
    el.querySelectorAll('button').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const arr = (groups.get(b.dataset.k) || []).slice().sort((a, b2) => (a.acted - b2.acted)); if (!arr.length) return; const i = (rosterIdx[b.dataset.k] = ((rosterIdx[b.dataset.k] ?? -1) + 1) % arr.length); const u = arr[i]; const to = tilePos(u.c, u.r); const off = camera.position.clone().sub(controls.target); flyTo({ pos: to.clone().add(off), target: to }, 0.45); if (state === 'player' && !u.acted) select(u); else unitCard(u); }));
  }
  // ------------------------------------------------------------ minimap (top-left)
  const MM_COL = { W: '#2f7f9c', P: '#e6d29a', S: '#7fae5a', K: '#b9a56d', A: '#4f8442', H: '#8d9a6a', G: '#7c6e64', T: '#9cc26a', R: '#c9a979', B: '#a07a52', D: '#d8a25c', F: '#d8a25c' };
  const mm = $('minimap'), mmx = mm.getContext('2d');
  function drawMinimap() {
    const Wd = mm.width, Hd = mm.height, sx = Wd / W.COLS, sy = Hd / W.ROWS;
    mmx.fillStyle = '#1d4a5e'; mmx.fillRect(0, 0, Wd, Hd);
    const fog = window.PW_fog;
    for (let r = 0; r < W.ROWS; r++) for (let c = 0; c < W.COLS; c++) {
      const i = r * W.COLS + c, ex = !fogOn || !fog || fog.explored[i] || fog.sight[i];
      mmx.fillStyle = MM_COL[W.tileAt(c, r)] || '#7fae5a'; mmx.globalAlpha = 1; mmx.fillRect(c * sx, r * sy, sx + 0.5, sy + 0.5);
      if (!ex) {
        mmx.fillStyle = '#dae5eb';
        mmx.globalAlpha = 0.41 + 0.12 * Math.sin(c * .76 + Math.sin(r)) + 0.09 * Math.cos(r * .87 - c * .45);
        mmx.fillRect(c*sx, r*sy, sx, sy);
      } else if (fogOn && fog && !fog.sight[i]) { mmx.fillStyle = '#0c1220'; mmx.globalAlpha = 0.35; mmx.fillRect(c * sx, r * sy, sx + 0.5, sy + 0.5); }
    }
    mmx.globalAlpha = 1;
    for (const v of villages) { mmx.fillStyle = v.owner ? TEAM_CSS[v.owner] : '#f3e3c0'; mmx.strokeStyle = '#2a1a08'; mmx.lineWidth = 1; mmx.fillRect(v.c * sx - 2.5, v.r * sy - 2.5, 5, 5); mmx.strokeRect(v.c * sx - 2.5, v.r * sy - 2.5, 5, 5); }
    for (const t of W.TEAMS) { if (kingdom[t].out) continue; const [c, r] = W.FORTS[t]; mmx.fillStyle = TEAM_CSS[t]; mmx.strokeStyle = '#FFE7A0'; mmx.lineWidth = 1.5; mmx.fillRect(c * sx - 4.5, r * sy - 4.5, 9, 9); mmx.strokeRect(c * sx - 4.5, r * sy - 4.5, 9, 9); }
    for (const u of units) {
      if (u.dead || u.T.fort) continue;
      if (u.team !== 'blue' && (!seen(u.c,u.r) || (u.T.scout && !radarSeen(u)))) continue;
      const x = (u.c + 0.5) * sx, y = (u.r + 0.5) * sy;
      mmx.beginPath(); mmx.arc(x, y, u.T.lord ? 4 : u.T.hero ? 3.4 : 2.4, 0, 7);
      mmx.fillStyle = u.team === 'neutral' ? (u.T.lord ? '#ffd34d' : '#ddd') : TEAM_CSS[u.team] || '#ddd'; mmx.fill();
      mmx.lineWidth = u.T.hero || u.T.lord ? 1.5 : 1; mmx.strokeStyle = u.T.hero ? '#fff' : '#111'; mmx.stroke();
    }
    // camera view: project the 4 screen corners onto the ground plane
    const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pts = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ray.setFromCamera({ x, y }, camera); const p = new THREE.Vector3(); if (ray.ray.intersectPlane(plane, p)) { const [x0, z0] = W.tileCenter(0, 0); pts.push([((p.x - x0) / W.TILE + 0.5) * sx, ((p.z - z0) / W.TILE + 0.5) * sy]); } }
    if (pts.length === 4) { mmx.beginPath(); pts.forEach(([x, y], i) => (i ? mmx.lineTo(x, y) : mmx.moveTo(x, y))); mmx.closePath(); mmx.strokeStyle = 'rgba(255,255,255,.9)'; mmx.lineWidth = 1.5; mmx.stroke(); }
  }
  mm.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); const b = mm.getBoundingClientRect();
    const c = ((e.clientX - b.left) / b.width) * W.COLS - 0.5, r = ((e.clientY - b.top) / b.height) * W.ROWS - 0.5;
    const [x0, z0] = W.tileCenter(0, 0), to = new THREE.Vector3(x0 + c * W.TILE, 0, z0 + r * W.TILE);
    const off = camera.position.clone().sub(controls.target); flyTo({ pos: to.clone().add(off), target: to }, 0.45);
  });
  let mmT = 0;
  window.PW_minimap = drawMinimap;
  // bottom-left: hero item slots + shop + recruit; selected unit's stats live in the ℹ️ long-press tip
  function unitCard(u) {
    document.body.classList.toggle('hassel', !!u);
    const el = $('unitcard'), h = heroOf('blue');
    const slots = [0, 1, 2].map((i) => { const id = h && h.items[i]; return id ? `<span class="slot" data-tip="<b>${ITEMS[id].n}</b>${ITEMS[id].d}">${ITEMS[id].ic}</span>` : `<span class="slot empty" data-tip="Slot item kosong. Beli di toko.">＋</span>`; }).join('');
    let info = '';
    if (u) {
      const t = W.tileAt(u.c, u.r), [mn, mx] = rangeOf(u), td = terrainDef(u);
      const tip = `<b>${u.T.name}</b>❤️ ${u.hp}/${u.maxHp}${hasMana(u) ? ` · 💧 ${u.mana || 0}/${MANA_MAX}` : ''}<br>⚔️ ${u.T.atk} · 🛡️ ${u.T.def} · 👣 ${u.T.move} · 🎯 ${mn === mx ? mn : mn + '–' + mx}${td ? `<br>⛰️ ${TERRAIN[t].name} ${td > 0 ? '+' : ''}${Math.round(td * 100)}%` : ''}`;
      info = `<button class="ib" id="uc-info" data-tip="${tip}" style="border-color:${TEAM_CSS[u.team] || '#E9C46A'}">${ic('info')}</button>`;
    }
    el.innerHTML = `${slots}<button class="ib" id="uc-shop" data-tip="Toko item (beli di mana saja, emas dari permainan)">${ic('shop')}</button><button class="ib" id="uc-rec" data-tip="Rekrut pasukan di keraton" ${finalOn ? 'disabled' : ''}>${ic('checked-shield')}</button>${info}`;
    el.querySelector('#uc-shop').onclick = (e) => { e.stopPropagation(); if (state === 'player') openShop(); };
    if (armyOf('blue') >= UNIT_CAP) el.querySelector('#uc-rec').classList.add('full');
    el.querySelector('#uc-rec').onclick = (e) => { e.stopPropagation(); if (state === 'player') openRecruit(); };
    el.classList.add('on');
    const su = u || h, si = $('selinfo');
    if (!su) { si.innerHTML = ''; } else {
      const T = su.T, im = T.sprite && SPR[T.sprite] ? `<img src="${SPR[T.sprite].src}" alt="">` : '';
      const mn = hasMana(su), [r0, r1] = rangeOf(su);
      si.innerHTML = `<div class="pt" style="--tc:${TEAM_CSS[su.team] || '#E9C46A'}">${im}</div><div class="nf"><b>${su.level ? `Prajurit · Lv.${su.level}` : T.name}</b><div class="hb"><i style="width:${Math.max(0, su.hp / su.maxHp * 100).toFixed(0)}%"></i><span>${su.hp}/${su.maxHp}</span></div>${mn ? `<div class="mb"><i style="width:${Math.min(100, (su.mana || 0) / MANA_MAX * 100).toFixed(0)}%"></i><span>${su.mana || 0}/${MANA_MAX}</span></div>` : ''}${su.level ? '<div class="xp">' + (su.level === 4 ? 'EXP MAKS' : 'EXP ' + su.xp % 100 + '/100') + '</div>' : ''}<div class="st">⚔️${T.atk} 🛡️${T.def} 👣${T.move} 🎯${r0 === r1 ? r0 : r0 + '–' + r1}</div></div>`;
    }
  }
  const SK_ICON = { fire: '🔥', bolt: '⚡', wind: '🌀', water: '💧', none: '✴️' };
  function actionBar(u) {
    const el = $('actions');
    if (!u || u.team !== 'blue' || u.acted || state !== 'player') { el.innerHTML = ''; el.classList.remove('on'); return; }
    const b = (id, label, sub, dis) => `<button data-a="${id}" class="${action === id ? 'sel' : ''}" ${dis ? 'disabled' : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
    if (u.T.fort) { const k = kingdom.blue, nx = FORT_LV[k.lv + 1]; el.innerHTML = finalOn ? '' : `<button class="ab" data-tip="Rekrut di keraton" id="fort-rec">${ic('checked-shield')}</button>` + (nx ? `<span class="sk-row"><button class="skb ult" id="fort-up" ${canUpgrade('blue') ? '' : 'disabled'} data-tip="<b>Naikkan keraton ke ${nx.n}</b>${stars(k.lv)} → ${stars(k.lv + 1)}<br>HP keraton +${nx.hp}, bangunan makin megah. 🪙 ${nx.cost}, 1 aksi."><i>${ic('upgrade')}</i><span class="mp">${nx.cost}</span></button></span>` : ''); const bu = el.querySelector('#fort-up'); if (bu) bu.onclick = async (e) => { e.stopPropagation(); if (await upgradeFort('blue')) { actionBar(u); unitCard(u); } }; el.classList.add('on'); const b0 = el.querySelector('#fort-rec'); if (b0) b0.onclick = (e) => { e.stopPropagation(); openRecruit(); }; return; }
    if (u.T.lord) { el.innerHTML = `<button data-a="ltarget" class="ab" data-tip="Sasaran Lord: ${u.lordTarget ? TEAM_SHORT[u.lordTarget].replace(' (AI)', '') : 'belum dipilih'}. Ketuk untuk ganti (1 aksi)." style="border-color:${TEAM_CSS[u.lordTarget] || '#fff'}!important" ${kingdom.blue.cp > 0 ? '' : 'disabled'}>🎯</button>`; el.classList.add('on'); el.querySelector('button').onclick = () => pickLordTarget(u, true); return; }
    if (!canAct(u)) { el.innerHTML = '<button class="ab" disabled data-tip="Aksi habis. Akhiri giliran.">⚡</button>'; el.classList.add('on'); return; }
    const v = villageAt(u.c, u.r); const capt = v && v.owner !== 'blue' && !u.T.scout && !u.T.sky && !(v.pending && v.pending.team === 'blue');
    const ib = (id, ic, tip, dis) => `<button data-a="${id}" class="ab" data-tip="${tip}" ${dis ? 'disabled' : ''}>${ic}${dis && id === 'radar' ? `<em style="position:absolute;font:900 14px system-ui;font-style:normal;right:4px;bottom:2px">${u.radarCd}</em>` : ''}</button>`;
    el.innerHTML = (capt ? ib('cap', ic('flying-flag'), v.owner ? '<b>Rebut desa</b>Tahan desa ini sampai giliranmu berikutnya, lalu desa jadi milikmu. 1 aksi.' : '<b>Rebut desa</b>Desa langsung jadi milikmu. Pajak masuk mulai giliran berikutnya. 1 aksi.') : '') + (u.T.radar ? ib('radar', ic('radar-sweep'), `<b>Scan Radar</b>Ungkap burung lawan dalam radius ${u.T.radar} petak sampai giliran berikutnya. Jeda ${u.T.radarCd} giliran. 1 aksi.`, u.radarCd > 0) : '') + ib('wait', ic('hand'), '<b>Tunggu</b>Selesaikan unit ini tanpa menyerang') + '<span class="sk-row">' + `<button data-a="atk" class="skb atk ${action === 'atk' ? 'sel' : ''}" data-tip="<b>Serang biasa</b>ATK ${u.T.atk}, jarak ${rangeOf(u).join('–')}"><i>${ic('crossed-swords')}</i></button>` + u.T.skills.map((s, i) => {
      const ok = skillReady(u, i); const mm = hasMana(u); const cost = mm ? MANA_COST[i] : 0; const left = mm ? Math.max(0, cost - (u.mana || 0)) : u.cd[i];
      const frac = mm ? Math.min(1, (u.mana || 0) / cost) : u.cd[i] ? 1 - u.cd[i] / s.cd : 1;
      const tip = `<b>${s.n}${i ? ' (ultimate)' : ''}</b>+${s.bonus} serangan${s.area ? ', kena area' : ''}${s.heal ? `, pulihkan ${s.heal} HP` : ''}${s.auraHeal ? `, pulihkan ${s.auraHeal} HP teman di sekitar` : ''}${s.push ? ', mendorong lawan' : ''}${s.noCounter ? ', lawan tidak membalas' : ''}${s.recoil ? `, memantul ${s.recoil} HP ke diri sendiri` : ''}. ${mm ? `Biaya ${cost} mana.` : `Jeda ${s.cd} giliran.`} Jarak ${rangeOf(u).join('–')}.`;
      return `<button data-a="s${i}" class="skb ${i ? 'ult' : ''} ${action === 's' + i ? 'sel' : ''}" ${ok ? '' : 'disabled'} data-tip="${tip}" style="--p:${(frac * 360).toFixed(0)}deg"><i>${SK_ICON[elemOf(s)]}</i>${ok ? '' : `<em>${mm ? '' : left}</em>`}${mm ? `<b class="mp">${cost}</b>` : ''}</button>`; }).join('') + '</span>';
    el.classList.add('on');
    el.querySelectorAll('button').forEach((btn) => (btn.onclick = (e) => {
      e.stopPropagation(); const a = btn.dataset.a;
      if (a === 'wait') { finish(u); return; }
      if (a === 'cap') { captureHere(u); finish(u); return; }
      if (a === 'radar') { radar(u); actionBar(u); return; }
      action = a; actionBar(u); refreshSel();
    }));
  }
  function refreshSel() {
    if (ctx.outlineFx) { const objs = []; if (sel && sel.g) sel.g.traverse((o) => { if (o.isMesh && !o.userData.hud) objs.push(o); }); ctx.outlineFx.selection.set(objs); }
    if (!sel) { paint(); unitCard(null); actionBar(null); return; }
    const tg = sel.team === 'blue' && !sel.T.lord && !sel.acted && canAct(sel) ? targetsFrom(sel) : [];
    paint(sel.team === 'blue' && !sel.moved && !sel.acted ? moveSet : [], tg, sel);
    unitCard(sel); actionBar(sel);
  }
  function radar(u) { // reveal enemy birds in range until the end of the next round
    spend(u); u.radarCd = u.T.radarCd; let n = 0;
    for (const e of units) if (!e.dead && e.team !== u.team && e.T.scout && Math.abs(e.c - u.c) + Math.abs(e.r - u.r) <= u.T.radar) { e.revealed = turn + 1; n++; }
    ring(u, u.T.radar); applyFogToUnits(); if (u.team === 'blue') floatText(unitTop(u, 1.2), n ? n + ' burung lawan terdeteksi' : 'Tidak ada burung lawan', 'def');
  }
  function ring(u, rad) {
    const [x, z] = W.tileCenter(u.c, u.r); const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7FD3FF, transparent: true, depthTest: false }));
    m.position.set(x, groundY(u.c, u.r) + 0.4, z); m.renderOrder = 12; scene.add(m);
    tween(1.2, (k) => { m.scale.setScalar(0.5 + k * rad * W.TILE); m.material.opacity = 1 - k; if (k >= 1) { scene.remove(m); m.geometry.dispose(); } });
  }
  function finish(u) { u.acted = true; u.vis.material.color?.setScalar(u.T.model ? 1 : 0.62); sel = null; refreshSel(); checkEnd(); }
  function centerOn(u) {
    // glide the camera so the selected unit sits in the open middle of the screen, above the bottom menus
    const [x, z] = W.tileCenter(u.c, u.r); const to = new THREE.Vector3(x, groundY(u.c, u.r), z);
    const dir = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
    const dist = Math.min(camera.position.distanceTo(controls.target), 60);
    const fwd = dir.clone().setY(0).normalize().negate();
    to.addScaledVector(fwd, -dist * 0.026);
    const pos = to.clone().addScaledVector(dir, dist);
    if (to.distanceTo(controls.target) < 0.5 && pos.distanceTo(camera.position) < 0.5) return;
    flyTo({ pos, target: to }, 0.5);
  }
  function select(u) {
    sel = u; action = 'atk';
    if (u.team === 'blue' && state === 'player') centerOn(u);
    moveSet = u.team === 'blue' && !u.T.lord && !u.moved && !u.acted && state === 'player' && canAct(u) ? reach(u).tiles : [];
    if (u.team !== 'blue') { const r = reach(u).tiles; paint(r, [], u); unitCard(u); actionBar(null); return; }
    refreshSel();
  }

  // ------------------------------------------------------------ path preview (alur jalan)
  const pathMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthTest: false });
  const pathGroup = new THREE.Group(); pathGroup.renderOrder = 10; scene.add(pathGroup);
  let pathKey = '';
  function pathTo(u, c, r) {
    const pr = reach(u).prev; const path = [[c, r]]; let cur = [c, r], guard = 0;
    while (cur && !(cur[0] === u.c && cur[1] === u.r) && guard++ < 60) { cur = pr.get(cur[0] + ',' + cur[1]); if (cur) path.unshift(cur); }
    return cur ? path : [[u.c, u.r], [c, r]];
  }
  function clearPath() { pathKey = ''; for (const m of [...pathGroup.children]) { pathGroup.remove(m); m.geometry.dispose(); } }
  function showPath(u, c, r) {
    const k = u.id + ':' + c + ',' + r; if (k === pathKey) return; clearPath(); pathKey = k;
    const pts = (isFly(u) ? [[u.c, u.r], [c, r]] : pathTo(u, c, r)).map(([pc, pr]) => { const [x, z] = W.tileCenter(pc, pr); return new THREE.Vector3(x, groundY(pc, pr) + 0.25, z); });
    const w = 0.32;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]; const L = a.distanceTo(b);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, L + w), pathMat);
      seg.position.copy(a).add(b).multiplyScalar(0.5); seg.lookAt(b.x, seg.position.y + (b.y - a.y) * 0, b.z); seg.renderOrder = 10; pathGroup.add(seg);
    }
    for (let i = 0; i < pts.length - 1; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.5, 0.08, 10), pathMat); d.position.copy(pts[i]); d.renderOrder = 10; pathGroup.add(d); }
    const end = pts[pts.length - 1];
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.13, 6, 24).rotateX(Math.PI / 2), pathMat); ring.position.copy(end); ring.renderOrder = 10; pathGroup.add(ring);
    if (pts.length > 1) {
      const prev = pts[pts.length - 2]; const head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 4).rotateX(Math.PI / 2), pathMat);
      head.position.copy(end).lerp(prev, 0.45); head.lookAt(end.x, head.position.y, end.z); head.renderOrder = 10; pathGroup.add(head);
    }
  }

  // ------------------------------------------------------------ input
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  function pickTile(e) {
    mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera);
    { let best = null, bd = 28 * 28; const v = new THREE.Vector3();
      for (const q of units) { if (q.dead || !q.g.visible || q.T.fort) continue; if (q.team !== 'blue' && !seen(q.c, q.r)) continue;
        for (const hk of [0.25, 0.6, 0.95]) { v.copy(unitTop(q, 0)).lerp(q.g.position, 1 - hk).project(camera);
          const sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight, d = (sx - e.clientX) ** 2 + (sy - e.clientY) ** 2; if (d < bd) { bd = d; best = q; } } }
      if (best) return [best.c, best.r]; }
    const objs = [terrain, ctx.water, ...units.filter((u) => !u.dead && u.g.visible).map((u) => u.vis)];
    const hit = ray.intersectObjects(objs, false)[0]; if (!hit) return null;
    const u = units.find((q) => q.vis === hit.object); if (u) return [u.c, u.r];
    return W.worldToTile(hit.point.x, hit.point.z);
  }
  async function onTap(e) {
    if (state !== 'player') return;
    const t = pickTile(e); if (!t) return;
    const [c, r] = t; let u = unitAt(c, r); if (u && u.team !== 'blue' && !seen(c, r)) u = null;
    if (sel && sel.team === 'blue' && !sel.T.lord && !sel.acted && canAct(sel) && u && u.team !== 'blue' && canHit(sel, u)) {
      const skill = action[0] === 's' ? sel.T.skills[+action[1]] : null;
      const a = sel; sel = null; paint(); actionBar(null);
      spend(a); await attack(a, u, skill, false); a.acted = true; a.vis.material.color?.setScalar(0.62); refreshSel(); checkEnd(); return;
    }
    if (u) { clearPath(); select(u); return; }
    if (sel && sel.team === 'blue' && !sel.moved && moveSet.some(([mc, mr]) => mc === c && mr === r)) {
      if (e.pointerType !== 'mouse' && pathKey !== sel.id + ':' + c + ',' + r) { showPath(sel, c, r); gridU.uHover.value.set(c, r); return; }
      const a = sel; spend(a); paint(); clearPath(); await walk(a, c, r); a.moved = true; moveSet = []; select(a);
      if (!targetsFrom(a).length) { /* keep selected so the player can press Tunggu */ }
      return;
    }
    clearPath(); sel = null; refreshSel();
  }
  let downAt = null;
  ctx.renderer.domElement.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY, performance.now()]));
  ctx.renderer.domElement.addEventListener('pointerup', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8 && performance.now() - downAt[2] < 450) onTap(e); downAt = null; });
  ctx.renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const t = pickTile(e);
    if (t && sel && state === 'player' && !sel.moved && moveSet.some(([mc, mr]) => mc === t[0] && mr === t[1])) showPath(sel, t[0], t[1]); else clearPath();
    if (t) { gridU.uHover.value.set(t[0], t[1]); const ty = W.tileAt(...t); const u = unitAt(...t); $('tileinfo').textContent = `${TERRAIN[ty].name}${u ? ' · ' + u.T.name : ''}`; $('tileinfo').style.opacity = 1; }
    else { gridU.uHover.value.set(-9, -9); $('tileinfo').style.opacity = 0; }
  });
  $('battle').addEventListener('pointerdown', () => { if (state === 'battle' || battleOn) { skipping = true; skipStreak++; } });
  $('btn-end').onclick = async () => { if (state !== 'player') return; state = 'ai'; if (units.some((u) => !u.dead && u.team === 'blue' && u.T.lord)) await aiTurn('blue', true); aiRound(); };
  function openRecruit() {
    const k = kingdom.blue; $('recruit').querySelector('h2').textContent = '🛡️'; $('rc-info').innerHTML = `🪙 ${k.gold} · ⚡ ${k.cp}/${CP_MAX} · 🦅 ${birdsOf('blue')}/${BIRD_MAX}`;
    $('recruit').querySelector('.rc-list').innerHTML = RECRUITS.map((t) => { const T = TYPES[t]; const dis = T.cost > k.gold || k.cp <= 0 || (T.scout && birdsOf('blue') >= BIRD_MAX) || locked('blue', t);
      return `<button data-t="${t}" ${dis ? 'disabled' : ''} data-tip="<b>${T.name}</b>❤️ ${T.hp} · ⚔️ ${T.atk} · 🛡️ ${T.def} · 👣 ${T.move}${T.note ? '<br>' + T.note : ''}${T.unlock ? `<br>Tersedia mulai giliran ${T.unlock}, maks ${T.max}.` : ''}<br>Muncul di dekat keraton, bergerak mulai giliran berikutnya. 1 aksi.">${T.sprite ? `<img src="${SPR[T.sprite].src}" alt="">` : `<span style="font-size:32px">${T.icon}</span>`}<span><b>🪙 ${T.cost}</b>${T.unlock && turn < T.unlock ? `<small>🔒 ${T.unlock}</small>` : ''}</span></button>`; }).join('');
    $('recruit').querySelectorAll('button[data-t]').forEach((b) => (b.onclick = () => { const u = recruit('blue', b.dataset.t); if (u) { refreshFog(true); applyFogToUnits(); } openRecruit(); }));
    $('recruit').classList.add('on');
  }
  // tooltips: hover on desktop, long press on touch; a long press does not trigger the button
  { const tip = $('tip'); let timer = 0, shown = false;
    const show = (el) => { const t = el.closest('[data-tip]'); if (!t) return; tip.innerHTML = t.dataset.tip; tip.classList.add('on'); const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; tip.style.top = (r.top - h - 10 < 8 ? r.bottom + 10 : r.top - h - 10) + 'px'; shown = true; };
    const hide = () => { clearTimeout(timer); tip.classList.remove('on'); };
    document.addEventListener('pointerdown', (e) => { shown = false; if (e.target.closest('[data-tip]') && e.pointerType !== 'mouse') timer = setTimeout(() => show(e.target), 420); });
    document.addEventListener('pointerup', hide); document.addEventListener('pointercancel', hide);
    document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && e.target.closest('[data-tip]')) { show(e.target); shown = false; } });
    document.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse') hide(); });
    document.addEventListener('click', (e) => { if (shown && e.target.closest('[data-tip]')) { e.stopPropagation(); e.preventDefault(); shown = false; } }, true);
    document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-tip]')) e.preventDefault(); }); }
  $('btn-shop').onclick = () => { if (state === 'player') openShop(); };
  $('btn-recruit').onclick = () => { if (state === 'player') { openRecruit(); } };
  $('rc-close').onclick = () => { $('recruit').classList.remove('on');  };
  $('btn-anim').onclick = (e) => { animMode = { full: 'fast', fast: 'off', off: 'full' }[animMode]; e.currentTarget.textContent = { full: '🎬', fast: '⏩', off: '⏹' }[animMode]; e.currentTarget.dataset.tip = 'Animasi tarung: ' + { full: 'lengkap', fast: 'cepat', off: 'mati' }[animMode]; };

  // ------------------------------------------------------------ movement
  async function walk(u, c, r) {
    const pace = state === 'ai' ? 0.45 : 1;
    const from = u.g.position.clone(), to = tilePos(c, r); const oc = u.c, or = u.r; u.c = c; u.r = r;
    const d = from.distanceTo(to);
    const stride = play(u, isFly(u) ? 'Run' : 'Walk');
    if (stride && !isFly(u)) u.cur.timeScale = Math.min(2.8, stride / (Math.max(1, Math.round(stride / 0.9)) * 0.55 * pace));
    try {
    if (isFly(u)) {
      face(u, to.x, to.z);
      await tween(pace * Math.min(1.8, 0.6 + d * 0.06), (k) => { const e = ease(k); u.g.position.lerpVectors(from, to, e); u.g.position.y += Math.sin(e * Math.PI) * 1.4; });
    } else {
      // step tile by tile along the BFS path, with a small hop per step
      const path = pathTo({ ...u, c: oc, r: or }, c, r);
      for (let i = 1; i < path.length; i++) {
        const [ax, az] = W.tileCenter(...path[i - 1]), [bx, bz] = W.tileCenter(...path[i]);
        const p0 = new THREE.Vector3(ax, groundY(...path[i - 1]), az), p1 = new THREE.Vector3(bx, groundY(...path[i]), bz);
        if (u.vis && Math.abs(bx - ax) > 0.1) { u.flip = bx > ax ? 1 : -1; } face(u, bx, bz);
        await tween(pace * (u.acts ? 0.55 : 0.34), (k) => { u.g.position.lerpVectors(p0, p1, k); u.g.position.y += u.acts ? 0 : Math.sin(k * Math.PI) * 0.22; });
      }
    }
    } finally { play(u, 'Idle'); }
  }

  // ------------------------------------------------------------ camera
  let camTween = null;
  function flyTo(v, dur = 0.9) {
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    return tween(dur, (k) => { const e = ease(k); camera.position.lerpVectors(p0, v.pos, e); controls.target.lerpVectors(t0, v.target, e); });
  }
  let shakeAmt = 0;

  // ------------------------------------------------------------ battle FX
  const fxGroup = new THREE.Group(); scene.add(fxGroup);
  const vfx = createVFX(scene); window.PW_vfx = vfx;
  const DUST = { A: 0x6E9E4A, S: 0x9CC46A, R: 0xD9B36C, K: 0xC79A5B, P: 0xF2D49B, W: 0xE8F6F3, B: 0xB08A60, D: 0xD8C48E, F: 0xBDB3A2 };
  const partGeo = new THREE.IcosahedronGeometry(0.12, 0);
  const parts = [];
  for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); m.visible = false; fxGroup.add(m); parts.push({ m, v: new THREE.Vector3(), life: 0 }); }
  function burst(pos, terrainType, n = 16) {
    const col = { A: [0x4E9F3D, 0x7DBA38], S: [0x8FD14F, 0x5DB04B], R: [0xD9B36C, 0xB98F52], K: [0xC79A5B, 0x9C7240], H: [0x8F8475, 0x6F665B], P: [0xF2D49B, 0xE8F6F3], W: [0xE8F6F3, 0x7FD0E8], B: [0x8B6A45, 0xE8F6F3], D: [0xD8C48E, 0x8FD14F], F: [0xBDB3A2, 0x8F8676], T: [0x8CC63F, 0x5E9E8A], G: [0x5E514A, 0xFF7A1A] }[terrainType] || [0xffffff, 0xdddddd];
    let k = 0;
    for (const p of parts) { if (p.life > 0) continue; p.life = 0.8 + Math.random() * 0.4; p.m.visible = true; p.m.position.copy(pos); p.m.material.color.setHex(col[k % 2]); p.m.material.opacity = 1; p.v.set((Math.random() - 0.5) * 5, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 5); p.m.scale.setScalar(0.6 + Math.random() * 0.9); if (++k >= n) break; }
  }
  // generic particle spray from the pooled parts (colours as hex list)
  function sparks(pos, cols, n = 16, up = 1, spread = 5, size = 1) {
    let k = 0;
    for (const p of parts) { if (p.life > 0) continue; p.life = 0.6 + Math.random() * 0.5; p.m.visible = true; p.m.position.copy(pos); p.m.material.color.setHex(cols[k % cols.length]); p.m.material.opacity = 1;
      p.v.set((Math.random() - 0.5) * spread, (1.5 + Math.random() * 3) * up, (Math.random() - 0.5) * spread); p.m.scale.setScalar((0.4 + Math.random() * 0.7) * size); if (++k >= n) break; }
  }
  let slowmo = 1, slowT = 0;
  function slowMo(dur = 0.5, f = 0.3) { slowmo = f; slowT = dur; }
  const ELEM = [[/Geni|Api|Pasopati|Sembur|Bara/i, 'fire'], [/Petir|Kilat|Gelap|Sabda/i, 'bolt'], [/Angin|Bayu|Badai|Terbang|Amukan|Ngamuk/i, 'wind'], [/Banyu|Tsunami|Ombak|Monster|Jamu|Waras/i, 'water']];
  const ELEM_COL = { fire: [0xFF7A1A, 0xFFD23F, 0xFF3B1F], bolt: [0xBFE6FF, 0xFFFFFF, 0x7FB8FF], wind: [0xE8FFF4, 0xB9F2D0, 0xFFFFFF], water: [0x6FD3FF, 0xE8F6FF, 0x2F9BE0], none: [0xFFE7A0, 0xFFFFFF, 0xFFC94A] };
  const elemOf = (skill) => (skill && (ELEM.find(([re]) => re.test(skill.n)) || [0, 'none'])[1]) || 'none';
  function slash(u, other, col = 0xFFF2C0) { // bright arc swept across the target
    const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24, 1, -0.9, 1.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.copy(unitTop(u, 0.5)); m.lookAt(camera.position); m.rotateZ(Math.random() * 3); fxGroup.add(m);
    return tween(0.28 * speed, (k) => { m.rotateZ(0.25); m.scale.setScalar(0.8 + k * 0.9); m.material.opacity = 1 - k; if (k >= 1) { fxGroup.remove(m); m.geometry.dispose(); } });
  }
  function bolt(to) { // jagged lightning from the sky
    const pts = []; const top = to.clone().add(new THREE.Vector3(0, 9, 0));
    for (let i = 0; i <= 8; i++) { const p = top.clone().lerp(to, i / 8); if (i && i < 8) p.add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 0, (Math.random() - 0.5) * 1.1)); pts.push(p); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: new THREE.Color(3, 3.4, 4), transparent: true })); fxGroup.add(l);
    return tween(0.35 * speed, (k) => { l.material.opacity = k < 0.5 ? (Math.random() > 0.3 ? 1 : 0.2) : 2 - 2 * k; if (k >= 1) { fxGroup.remove(l); l.geometry.dispose(); } });
  }
  function elemFX(el, pos) {
    if (el === 'fire') vfx.fire(pos.clone().setY(pos.y - 0.6)); else if (el === 'bolt') vfx.electric(pos); else if (el === 'wind') vfx.wind(pos.clone().setY(pos.y - 0.6)); else if (el === 'water') vfx.water(pos.clone().setY(pos.y - 0.6));
    const c = ELEM_COL[el]; sparks(pos, c, el === 'none' ? 14 : 30, 1.1, el === 'wind' ? 8 : 5);
    if (el === 'bolt') { bolt(pos); bolt(pos.clone().add(new THREE.Vector3(0.4, 0, -0.3))); }
    if (el === 'wind') for (let i = 0; i < 3; i++) setTimeout(() => ringFX(pos.clone().add(new THREE.Vector3(0, i * 0.5 - 0.5, 0)), new THREE.Color(c[0]).multiplyScalar(1.6), 1.8, 0.4), i * 90);
    if (el === 'fire' || el === 'water') ringFX(pos.clone().setY(pos.y - 0.6), new THREE.Color(c[0]).multiplyScalar(2), 2.4, 0.45);
  }
  function auraFX(u, el) { const c = ELEM_COL[el]; vfx.glory(u.g.position.clone().add(new THREE.Vector3(0, 0.2, 0)), c[0]); ringFX(u.g.position.clone().add(new THREE.Vector3(0, 0.15, 0)), new THREE.Color(c[0]).multiplyScalar(2.2), 1.6, 0.5); sparks(u.g.position.clone().add(new THREE.Vector3(0, 0.3, 0)), c, 18, 1.4, 1.6, 0.7); }
  function ringFX(pos, color, maxR = 5, dur = 0.5) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(pos); fxGroup.add(m);
    return tween(dur * speed, (k) => { m.scale.setScalar(0.3 + k * maxR); m.material.opacity = 1 - k; if (k >= 1) { fxGroup.remove(m); m.geometry.dispose(); } });
  }
  function projectile(from, to, kind, dur) {
    let m;
    if (kind === 'stone') m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), new THREE.MeshStandardMaterial({ color: 0x8a8278, emissive: 0xff6a20, emissiveIntensity: 2.5, flatShading: true }));
    else if (kind === 'fire') m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.4, 0.3) }));
    else { m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 4).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: kind === 'gold' ? new THREE.Color(3.5, 2.6, 0.8) : 0x6b4a2e })); }
    fxGroup.add(m); const arc = Math.max(1.5, from.distanceTo(to) * 0.25); const prev = from.clone();
    return tween(dur, (k) => {
      const p = new THREE.Vector3().lerpVectors(from, to, k); p.y += Math.sin(k * Math.PI) * arc; m.position.copy(p);
      const dir = p.clone().sub(prev); if (dir.lengthSq() > 1e-6) { m.rotation.y = Math.atan2(-dir.z, dir.x); m.rotation.z = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)); }
      prev.copy(p); if (k >= 1) { fxGroup.remove(m); }
    });
  }
  function waveFX(from, to, color, dur) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 24, 1, true, -0.7, 1.4), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }));
    fxGroup.add(m); const dir = to.clone().sub(from); const ang = Math.atan2(dir.x, dir.z);
    return tween(dur, (k) => { m.position.lerpVectors(from, to, k); m.position.y += 0.5; m.rotation.y = ang + Math.PI / 2; m.scale.set(0.6 + k * 2.4, 1 + k * 0.6, 0.6 + k * 2.4); m.material.opacity = 0.85 * (1 - k * 0.6); if (k >= 1) fxGroup.remove(m); });
  }
  function shieldFX(u, dur) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(u.h * 0.62, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.6), transparent: true, opacity: 0.0, wireframe: true }));
    m.position.copy(u.g.position).add(new THREE.Vector3(0, u.h * 0.5, 0)); fxGroup.add(m);
    return tween(dur, (k) => { m.material.opacity = Math.sin(k * Math.PI) * 0.8; m.rotation.y = k * 2; m.scale.setScalar(0.8 + k * 0.3); if (k >= 1) fxGroup.remove(m); });
  }
  // floating text (DOM)
  const floaters = [];
  function floatText(pos, text, cls, life = 1.1) {
    const el = document.createElement('div'); el.className = 'fl ' + cls; el.textContent = text; $('floaters').appendChild(el);
    floaters.push({ el, pos: pos.clone(), t: 0, life });
  }
  function banner(text, cls = '') { const el = $('b-banner'); el.textContent = text; el.className = 'show ' + cls; clearTimeout(el._t); el._t = setTimeout(() => (el.className = ''), Math.max(600, 1300 * speed)); }

  // ------------------------------------------------------------ battle sequence (Bab 5)
  let battleOn = false;
  function hudSide(id, u) {
    const el = $(id); const spr = u.T.sprite ? `<img src="${SPR[u.T.sprite].src}" alt="">` : '';
    el.innerHTML = `${spr}<div><b>${u.T.name}</b>${u.T.hero ? '<em>Hero</em>' : u.T.lord ? '<em>Lord</em>' : ''}<div class="bar"><i></i></div><span></span></div>`;
    el.className = 'side ' + u.team; setHud(id, u, u.hp);
  }
  function setHud(id, u, hp) { const el = $(id); const f = Math.max(0, hp / u.maxHp); const i = el.querySelector('i'); i.style.width = 100 * f + '%'; i.style.background = f > 0.5 ? '#4CD964' : f > 0.25 ? '#F5C542' : '#E5432F'; el.querySelector('span').textContent = `${Math.max(0, Math.round(hp))} / ${u.maxHp}`; }
  function animHp(u, id, from, to) { return tween(0.5 * speed, (k) => { const v = from + (to - from) * ease(k); setHud(id, u, v); u.hpShown = v; hpCanvas(u); }); }
  const unitTop = (u, f = 0.55) => u.g.position.clone().add(new THREE.Vector3(0, u.h * f + (isFly(u) ? 0.6 : 0), 0));

  async function strike(att, def, skill, res, ids) {
    const a0 = att.g.position.clone(), d0 = def.g.position.clone();
    const anim = skill ? skill.anim : (att.T.range[0] > 1 || att.T.range[1] > 1) && dist(att, def) > 1 ? 'proj' : 'lunge';
    if (skill) { banner(skill.n + '!', 'skill'); auraFX(att, elemOf(skill)); }
    const toward = d0.clone().sub(a0); toward.y = 0;
    const lungeTo = a0.clone().add(toward.clone().multiplyScalar(0.62));
    const impact = async () => {
      const td = W.tileAt(def.c, def.r);
      burst(def.g.position.clone().add(new THREE.Vector3(0, 0.2, 0)), td, res.crit ? 20 : 12); // dust / leaves / splash of the tile
      if (anim === 'lunge' || anim === 'spin' || anim === 'shield') slash(def, att, ELEM_COL[elemOf(skill)][1]);
      elemFX(elemOf(skill), unitTop(def, 0.5));
      vfx.impact(unitTop(def, 0.55), ELEM_COL[elemOf(skill)][0], res.crit || def.hp - res.dmg <= 0 ? 1.5 : 1); vfx.dust(def.g.position.clone().add(new THREE.Vector3(0, 0.1, 0)), td === 'W' ? 0xE8F6F3 : DUST[td] || 0xD9B36C, res.crit ? 18 : 10);
      if (res.crit || def.hp - res.dmg <= 0) { slowMo(0.55, 0.3); shakeAmt = Math.max(shakeAmt, 0.7); }
      // defend: recoil + flash (+ shield glint when terrain helps)
      const back = d0.clone().add(toward.clone().setLength(0.45));
      const tdv = terrainDef(def);
      if (tdv > 0) { shieldFX(def, 0.5 * speed); floatText(unitTop(def, 1.05), `+${Math.round(tdv * 100)}% ${TERRAIN[td].name}`, 'def', 1.0); }
      floatText(unitTop(def, 0.8), (res.crit ? 'KRITIS ' : '') + '-' + res.dmg, res.crit ? 'dmg crit' : 'dmg');
      if (res.crit) shakeAmt = 0.9;
      def.vis.material.color.setScalar(def.T.model ? 2.2 : 3.2); if (def.hp - res.dmg > 0) { const duration = play(def, 'Hit', true); if (duration) def.cur.timeScale = duration / (0.52 * speed); }
      const p = tween(0.32 * speed, (k) => { const e = Math.sin(k * Math.PI); def.g.position.lerpVectors(d0, back, e); def.vis.rotation.z = -e * 0.12 * (def.flip || 1); if (k >= 1) def.vis.material.color.setScalar(def.T.model ? 1 : 1.12); });
      const hpFrom = def.hp; def.hp = Math.max(0, def.hp - res.dmg);
      await Promise.all([p, animHp(def, ids[1], hpFrom, def.hp)]);
      def.g.position.copy(d0); def.vis.rotation.z = 0; def.vis.material.color.setScalar(def.T.model ? 1 : 1.12);
    };
    face(att, d0.x, d0.z); face(def, a0.x, a0.z);
    if (att.acts) { const duration = play(att, 'Attack', true);
      if (duration) att.cur.timeScale = duration / ((anim === 'proj' ? 0.68 : 1.14) * speed);
      await wait(0.25); }
    if (anim === 'shield') {
      await shieldFX(att, 0.6 * speed);
      const heal = Math.min(skill.heal || 0, att.maxHp - att.hp); if (heal) { floatText(unitTop(att, 0.9), '+' + heal, 'heal'); const f = att.hp; att.hp += heal; await animHp(att, ids[0], f, att.hp); }
      att.shield = true;
    }
    if (anim === 'lunge' || anim === 'shield') {
      await tween(0.32 * speed, (k) => { att.g.position.lerpVectors(a0, lungeTo, k * k); att.g.position.y += Math.sin(k * Math.PI) * 0.3; });
      await impact();
      await tween(0.3 * speed, (k) => att.g.position.lerpVectors(lungeTo, a0, ease(k)));
    } else if (anim === 'proj') {
      await tween(0.18 * speed, (k) => { att.vis.rotation.z = Math.sin(k * Math.PI) * 0.08 * (att.flip || 1); });
      const kind = att.type === 'ketapel' || att.type === 'arca' ? 'stone' : skill && /Api|Geni|Pasopati/.test(skill.n) ? 'fire' : att.T.hero ? 'gold' : 'arrow';
      await projectile(unitTop(att, 0.6), unitTop(def, 0.5), kind, 0.45 * speed);
      await impact();
    } else if (anim === 'rain') {
      const drops = [];
      for (let i = 0; i < 12; i++) {
        const tgt = unitTop(def, 0.1).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2));
        drops.push(wait(i * 0.03).then(() => projectile(tgt.clone().add(new THREE.Vector3(-1, 8, 0)), tgt, att.type === 'ketapel' ? 'stone' : 'arrow', 0.4 * speed)));
      }
      await wait(0.25); await impact(); await Promise.all(drops);
    } else if (anim === 'spin') {
      ringFX(a0.clone().add(new THREE.Vector3(0, 0.2, 0)), new THREE.Color(2.5, 2.0, 0.6), 1.8, 0.5);
      await tween(0.45 * speed, (k) => { att.vis.scale.x = Math.cos(k * Math.PI * 6) * att.baseScale * (att.flip || 1); att.g.position.lerpVectors(a0, lungeTo, ease(k)); att.g.position.y += Math.sin(k * Math.PI) * 0.7; });
      att.vis.scale.x = att.baseScale * (att.flip || 1);
      ringFX(d0.clone().add(new THREE.Vector3(0, 0.25, 0)), new THREE.Color(3, 2.2, 0.7), 2.5, 0.5);
      await impact();
      await tween(0.3 * speed, (k) => att.g.position.lerpVectors(lungeTo, a0, ease(k)));
    } else if (anim === 'wave') {
      const col = att.type === 'nagaGunung' ? new THREE.Color(4, 1.2, 0.2) : new THREE.Color(0.6, 1.6, 2.2);
      await tween(0.2 * speed, (k) => att.g.position.lerpVectors(a0, a0.clone().sub(toward.clone().setLength(0.6)), Math.sin(k * Math.PI)));
      await waveFX(a0, d0, col, 0.5 * speed);
      await impact();
    }
    // recoil (Bima)
    if (skill?.recoil && att.hp > 0) { const f = att.hp; att.hp = Math.max(1, att.hp - skill.recoil); floatText(unitTop(att, 0.8), '-' + skill.recoil + ' recoil', 'dmg small'); await animHp(att, ids[0], f, att.hp); }
  }

  function counterReason(def, att, skill) {
    if (def.hp <= 0) return null;
    if (skill?.noCounter) return 'Target tidak membalas: ' + skill.n;
    if (def.T.fort) return guardUnits(def).some((g) => canHit(g, att)) ? 'fort' : 'Keraton tanpa penjaga tidak membalas';
    if (canHit(def, att)) return '';
    if (def.type === 'ketapel' && dist(def, att) === 1) return 'Ketapel tidak bisa membalas dari jarak 1';
    if (def.T.range[0] > 1 && dist(def, att) === 1) return `${def.T.name} tidak bisa membalas dari dekat`;
    return 'Penyerang di luar jangkauan balasan';
  }

  async function attack(att, def, skill, isAI) {
    const res = calc(att, def, skill);
    const kills = def.hp - res.dmg <= 0;
    // tiered duration (Bab 5)
    let tier = 2.2;
    if (isAI) tier = 1.5;
    else if (!seenTypes.has(att.type)) tier = 4.6;
    else if (skill || kills || res.adv) tier = 3.6;
    if (!isAI) seenTypes.add(att.type);
    if (skill) { const i = att.T.skills.indexOf(skill); if (hasMana(att)) { att.mana -= MANA_COST[i]; hpCanvas(att); } else att.cd[i] = skill.cd; }
    gainMana(att, 1); gainMana(def, 1);
    if (animMode === 'off') {
      def.hp = Math.max(0, def.hp - res.dmg); def.hpShown = def.hp; hpCanvas(def); floatText(unitTop(def, 0.9), '-' + res.dmg, 'dmg');
      let cRes = null; const reason = counterReason(def, att, skill);
      if (reason === 'fort') for (const g of guardUnits(def).filter((g) => canHit(g, att))) { if (att.hp <= 0) break; att.lastGuard = g; const r2 = calc(g, att, null); att.hp = Math.max(0, att.hp - r2.dmg); att.hpShown = att.hp; hpCanvas(att); floatText(unitTop(att, 0.9), '-' + r2.dmg, 'dmg'); }
      if (reason === '') { cRes = calc(def, att, null); att.hp = Math.max(0, att.hp - cRes.dmg); att.hpShown = att.hp; hpCanvas(att); floatText(unitTop(att, 0.9), '-' + cRes.dmg, 'dmg'); }
      if (skill?.recoil) att.hp = Math.max(1, att.hp - skill.recoil);
      await postBattle(att, def, skill); return;
    }
    speed = (tier / 4.6) * (animMode === 'fast' ? 0.5 : 1);
    battleOn = true; skipping = false; state = state === 'ai' ? 'ai' : 'battle';
    const saved = { pos: camera.position.clone(), target: controls.target.clone() };
    // 0.0–0.6 zoom + wipe
    const a0 = att.g.position, d0 = def.g.position; const mid = a0.clone().add(d0).multiplyScalar(0.5);
    const dir = d0.clone().sub(a0); dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0); dir.normalize();
    let side = new THREE.Vector3(-dir.z, 0, dir.x); if (side.dot(camera.position.clone().sub(mid)) < 0) side.negate();
    const span = Math.max(7, a0.distanceTo(d0) * 1.2 + 5) + (att.T.model || def.T.model ? 3 : 0);
    att.g.visible = true; def.g.visible = true;
    const hidden = []; // battle happens in place: the rest of the map stays visible
    await flyTo({ pos: mid.clone().add(new THREE.Vector3(0, 1.7 + span * 1.22, span * 0.855)), target: mid.clone().add(new THREE.Vector3(0, 1.7, 0)) }, 0.6 * speed);
    // face each other on screen
    const sx = (u, other) => { const v = other.g.position.clone().project(camera).x - u.g.position.clone().project(camera).x; return v >= 0 ? 1 : -1; };
    for (const [u, o] of [[att, def], [def, att]]) if (!u.T.model) { u.flip = sx(u, o); u.vis.scale.set(u.flip * u.baseScale, u.baseScale, 1); applyRank(u); }
    const grow = (u, f) => tween(0.3 * speed, (k) => u.g.scale.setScalar(1 + (f - 1) * ease(k)));
    // 0.6–1.2 names, HP, advantage
    hudSide('b-left', sx(att, def) > 0 ? att : def); hudSide('b-right', sx(att, def) > 0 ? def : att);
    const ids = sx(att, def) > 0 ? ['b-left', 'b-right'] : ['b-right', 'b-left'];
    if (res.adv) floatText(unitTop(att, 1.15), 'Unggul!', 'adv'); else if (res.bad) floatText(unitTop(att, 1.15), 'Ati-ati!', 'bad');
    if (att.T.hero) banner(att.T.name, 'hero');
    await Promise.all([grow(att, att.T.model ? 1 : 1.06), grow(def, def.T.model ? 1 : 1.06)]);
    await wait(0.35);
    // 1.2–2.4 attack
    await strike(att, def, skill, res, ids);
    await wait(0.25);
    // 2.4–3.6 counter
    const reason = counterReason(def, att, skill);
    if (reason === '') { const cRes = calc(def, att, null); await strike(def, att, null, cRes, [ids[1], ids[0]]); }
    else if (reason === 'fort') { for (const g of guardUnits(def).filter((g) => canHit(g, att))) { if (att.hp <= 0) break; att.lastGuard = g; await strike(g, att, null, calc(g, att, null), [ids[1], ids[0]]); } }
    else if (reason) { $('b-reason').textContent = reason; $('b-reason').className = 'show'; await wait(0.7); $('b-reason').className = ''; }
    // 3.6–5.2 fall / pose
    const falls = [att, def].filter((u) => u.hp <= 0);
    const winners = [att, def].filter((u) => u.hp > 0);
    await Promise.all([
      ...falls.map((u) => { burst(unitTop(u, 0.3), 'H', 18); vfx.smoke(u.g.position.clone().add(new THREE.Vector3(0, 0.3, 0))); sparks(u.g.position.clone().add(new THREE.Vector3(0, 0.4, 0)), [0x9A9A9A, 0xC8C8C8, 0x6E6E6E], 26, 0.5, 2.5, 1.6); floatText(unitTop(u, 1.0), 'Gugur', 'ko'); if (u.acts) { const duration = play(u, 'Death', true); if (duration) u.cur.timeScale = duration / (1.1 * speed); return wait(1.1); } return tween(0.6 * speed, (k) => { u.vis.rotation.z = (u.flip || 1) * k * 1.45; u.g.position.y = groundY(u.c, u.r) - k * 0.15; }); }),
      ...winners.map((u) => { if (u.acts) { if (u.acts.Victory && u === att) play(u, 'Victory', true); return wait(0.4 * speed); } const y0 = u.g.position.y; return tween(0.4 * speed, (k) => (u.g.position.y = y0 + Math.sin(k * Math.PI) * 0.4)); }),
    ]);
    await wait(0.3);
    $('battle').className = ''; $('b-reason').className = '';
    await Promise.all([att, def].map((u) => tween(0.3 * speed, (k) => u.g.scale.setScalar(u.g.scale.x + (1 - u.g.scale.x) * k))));
    if (skipStreak >= 2 && animMode === 'full' && !isAI) { $('toast').classList.add('on'); }
    if (!skipping) skipStreak = 0;
    hidden.forEach((u) => { if (!u.dead) u.g.visible = true; });
    await flyTo(saved, 0.6 * speed);
    skipping = false; battleOn = false; speed = 1; if (state === 'battle') state = 'player';
    await postBattle(att, def, skill);
  }

  function applyRank(u) {
    if (!u.level) return;
    const factor = 1 + (u.level - 1) * 0.05;
    if (u.members) for (const member of u.members) member.scale.setScalar(factor);
    else if (u.vis) u.vis.scale.y = factor;
    u.h = HEIGHT.unit * factor;
  }
  function awardVictory(winner, loser) {
    if (!winner?.level || winner.dead || winner.hp <= 0 || loser.hp > 0 || loser.dead ||
        winner.team === loser.team || loser.T.fort || winner.level >= 4) return;
    const prior = winner.level;
    winner.xp = Math.min(300, winner.xp + 50);
    winner.level = 1 + Math.floor(winner.xp / 100);
    applyRank(winner);
    if (winner.team === 'blue' || seen(winner.c, winner.r)) {
      floatText(unitTop(winner, 1.65), prior === winner.level ? '+50 EXP' : '+50 EXP · Lv.' + winner.level, 'heal', 1.5);
    }
  }
  async function postBattle(att, def, skill) {
    awardVictory(att, def);
    awardVictory(att.lastGuard || def, att);
    delete att.lastGuard;
    for (const u of [att, def]) { u.hpShown = u.hp; hpCanvas(u); u.shield = u.shield && u === att; if (u.hp <= 0 && !u.dead) { const o = u === att ? def : att; if (u.T.lord && u.team === 'neutral' && !o.dead && !o.T.guard) tameLord(u, o.team); else kill(u); } }
    if (skill?.auraHeal && !att.dead) healAround(att, skill.auraHeal, 2);
    // push (dorong): move the defender one tile further if free
    if (skill?.push && !def.dead) {
      const dc = Math.sign(def.c - att.c), dr = Math.sign(def.r - att.r);
      const nc = def.c + (Math.abs(def.c - att.c) >= Math.abs(def.r - att.r) ? dc : 0), nr = def.r + (Math.abs(def.c - att.c) >= Math.abs(def.r - att.r) ? 0 : dr);
      if (W.tileAt(nc, nr) && !unitAt(nc, nr) && canStand(def, W.tileAt(nc, nr))) { await walk(def, nc, nr); floatText(unitTop(def, 1), 'Terdorong', 'def'); }
    }
  }
  function tameLord(u, team) { // last hit wins the Lord: it joins with 40% HP and fights on its own
    u.team = team; u.hp = u.hpShown = Math.round(u.maxHp * 0.4); hpCanvas(u); u.acted = true; u.lordTarget = null;
    if (team === 'blue') setTimeout(() => pickLordTarget(u, false), 900); else autoLordTarget(u);
    if (team === 'blue' || seen(u.c, u.r)) floatText(unitTop(u, 1.3), `${u.T.name} bergabung dengan ${TEAM_SHORT[team]}`, 'heal', 2.2);
  }
  const LORD_SIGHT = 5;
  function autoLordTarget(u) { // AI: the nearest living rival keraton
    const opts = W.TEAMS.filter((t) => t !== u.team && alive(t)); if (!opts.length) return;
    u.lordTarget = opts.sort((a, b) => dist(u, { c: W.FORTS[a][0], r: W.FORTS[a][1] }) - dist(u, { c: W.FORTS[b][0], r: W.FORTS[b][1] }))[0];
  }
  function pickLordTarget(u, paid) {
    const opts = W.TEAMS.filter((t) => t !== 'blue' && alive(t));
    if (!opts.length || u.dead) return;
    if (paid && !canAct({ ...u, T: { }, spent: false })) return;
    const el = $('recruit'); el.querySelector('h2').textContent = '🎯 ' + u.T.name;
    $('rc-info').textContent = paid ? '⚡ 1' : '';
    const HEX = { red: '#E04B3F', green: '#2FA84F', purple: '#8E4FD0' };
    el.querySelector('.rc-list').innerHTML = opts.map((t) => `<button data-t="${t}" data-tip="<b>Sasaran: ${TEAM_SHORT[t].replace(' (AI)', '')}</b>Lord berjalan sendiri ke keraton ini tiap giliran tanpa memakai aksi, dan hanya menyerang musuh yang dilihatnya."><span style="width:34px;height:40px;border-radius:6px;background:${HEX[t]};display:inline-block;clip-path:polygon(0 0,100% 15%,100% 70%,0 55%)"></span>${u.lordTarget === t ? '<span>✔</span>' : ''}</button>`).join('');
    el.querySelectorAll('button[data-t]').forEach((b) => (b.onclick = () => { if (paid && u.lordTarget !== b.dataset.t) { kingdom.blue.cp--; setTop(); } u.lordTarget = b.dataset.t; el.classList.remove('on');  if (sel === u) actionBar(u); }));
    el.classList.add('on');
  }
  function spawnLords() {
    for (const [k, c, r] of W.LORDS) { let [cc, rr] = [c, r]; if (unitAt(c, r)) { const f = freeNear(c, r, k); if (!f) continue; [cc, rr] = f; } makeUnit(k, 'neutral', cc, rr); }
    applyFogToUnits(); $('banner').textContent = 'Para Lord bangkit! Pukulan terakhir merebut Lord.'; $('banner').classList.add('on'); setTimeout(() => $('banner').classList.remove('on'), 3200);
  }
  function eliminate(team, why) {
    if (!kingdom[team] || kingdom[team].out) return; kingdom[team].out = true;
    for (const u of units) if (!u.dead && u.team === team) { u.hp = 0; u.hpShown = 0; kill(u); }
    for (const v of villages) if (v.owner === team) { v.owner = null; v.pending = null; v.guardDue = null; raiseFlag(v, null); }
    if (!finalOn) collapseFort(team);
    if (team === 'blue' || why) { $('banner').innerHTML = `<img src="${ctx.flagURL[team]}" style="height:28px;vertical-align:middle;border-radius:4px"> ✖`; $('banner').classList.add('on'); setTimeout(() => $('banner').classList.remove('on'), 2200); }
  }
  function collapseFort(team) {
    const g = ctx.forts[team]; if (!g || g.userData.down) return; g.userData.down = true;
    const [x, z] = W.tileCenter(...W.FORTS[team]); const p = new THREE.Vector3(x, groundY(...W.FORTS[team]) + 1, z);
    shakeAmt = Math.max(shakeAmt, 1.2); for (let i = 0; i < 4; i++) setTimeout(() => { sparks(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, i * 0.5, (Math.random() - 0.5) * 2)), [0x8E8378, 0xB8ADA0, 0xD9533B, 0x6E6359], 30, 0.9, 5, 1.6); burst(p, 'H', 20); }, i * 180);
    ringFX(p.clone().setY(p.y - 0.8), new THREE.Color(2.4, 1.6, 1.0), 5, 0.9);
    const y0 = g.position.y; tween(1.6, (k) => { g.position.y = y0 - k * k * 4.2; g.rotation.z = Math.sin(k * 20) * 0.03 * (1 - k); if (k >= 1) g.visible = false; });
  }
  async function startFinal() {
    finalOn = true; setTop();
    $('banner').innerHTML = '🌅 ⚔️ 👑'; $('banner').classList.add('on'); setTimeout(() => $('banner').classList.remove('on'), 3000);
    tween(4, (k) => ctx.setDusk(k * k * (3 - 2 * k)));
    for (const t of W.TEAMS) { collapseFort(t); const f = units.find((u) => !u.dead && u.team === t && u.T.fort); if (f) { f.hp = 0; kill(f); } }
    for (const t of W.TEAMS) if (!kingdom[t].out && !units.some((u) => !u.dead && u.team === t && u.T.hero)) eliminate(t, true);
    $('btn-recruit').disabled = true; checkEnd();
  }
  function kill(u) {
    u.dead = true;
    if (u.T.fort && !finalOn) { setTimeout(() => eliminate(u.team, true), 300); }
    if (finalOn && u.T.hero) setTimeout(() => eliminate(u.team, true), 900);
    const g = u.g; if (u.acts && u.cur !== u.acts.Death) play(u, 'Death', true);
    tween(u.acts ? 1.8 : 0.8, (k) => { if (u.acts) k = Math.max(0, k * 1.8 - 0.8); g.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = 1 - k; } }); if (k >= 1) scene.remove(g); });
  }

  const score = (t) => 10 * ownedBy(t) + 3 * units.filter((u) => !u.dead && u.team === t && !u.T.guard).length + (units.some((u) => !u.dead && u.team === t && u.T.hero) ? 10 : 0);
  function finalScore() {
    state = 'over'; const rank = W.TEAMS.filter(alive).map((t) => [t, score(t)]).sort((a, b) => b[1] - a[1]);
    $('result').innerHTML = (rank[0][0] === 'blue' ? 'Menang! Skor tertinggi.' : 'Waktu habis. ' + TEAM_SHORT[rank[0][0]] + ' menang.') + '<small>' + rank.map(([t, v], i) => `${i + 1}. ${TEAM_SHORT[t]}: ${v} (desa ${ownedBy(t)})`).join('<br>') + '</small>';
    $('result').classList.add('on');
  }
  function checkEnd() {
    const left = W.TEAMS.filter(alive);
    if (!alive('blue') || left.length === 1) { state = 'over'; $('result').textContent = alive('blue') ? 'Menang! Semua pasukan lawan tumbang.' : 'Kalah. Pasukan biru tumbang.'; $('result').classList.add('on'); return true; }
    if (state === 'player' && units.filter((u) => u.team === 'blue' && !u.dead).every((u) => u.acted)) { $('btn-end').classList.add('pulse'); }
    return false;
  }

  // ------------------------------------------------------------ turns + AI
  function healAround(src, amt, rad) {
    for (const u of units) if (!u.dead && u.team === src.team && Math.abs(u.c - src.c) + Math.abs(u.r - src.r) <= rad && u.hp < u.maxHp) {
      const h = Math.min(amt, u.maxHp - u.hp); u.hp += h; u.hpShown = u.hp; hpCanvas(u); if (u.g.visible !== false) floatText(unitTop(u, 0.9), '+' + h, 'heal');
    }
  }
  function startSide(team) {
    const k = kingdom[team];
    for (const v of villages) {
      if (v.pending && v.pending.team === team) { const h = units.find((q) => q.id === v.pending.id); if (h && !h.dead && h.c === v.c && h.r === v.r) setOwner(v, team); else v.pending = null; }
      if (v.guardDue === team) { v.guardDue = null; if (!unitAt(v.c, v.r)) { const g = makeUnit('jagabaya', team, v.c, v.r); if (team !== 'blue') g.g.visible = seen(v.c, v.r); } }
    }
    if (k) { k.cp = CP_MAX; if (!finalOn) k.gold += FORT_TAX + TAX * ownedBy(team); }
    for (const u of units) if (u.team === team && !u.dead) { u.spent = false; if (u.radarCd) u.radarCd--; const v = villageAt(u.c, u.r); const home = (v && v.owner === team) || (W.FORTS[team] && W.FORTS[team][0] === u.c && W.FORTS[team][1] === u.r); gainMana(u, 2 + (home ? 1 : 0) + (u.T.manaRegen || 0)); }
    for (const u of units) if (u.team === team && !u.dead && u.T.aura) healAround(u, u.T.aura, 2);
    for (const u of units) if (u.team === team && !u.dead) {
      u.acted = false; u.moved = false; u.shield = false; u.cd = u.cd.map((v) => Math.max(0, v - 1)); if (u.vis.material.color && !u.T.model) u.vis.material.color.setScalar(1.12);
      const t = W.tileAt(u.c, u.r); const heal = t === 'D' ? 3 : t === 'F' ? 5 : 0;
      if (heal && u.hp < u.maxHp) { const h = Math.min(heal, u.maxHp - u.hp); u.hp += h; u.hpShown = u.hp; hpCanvas(u); floatText(unitTop(u, 0.9), '+' + h, 'heal'); }
    }
  }
  // frame a set of tiles, keeping the player's current viewing angle
  function viewOn(tiles, dur = 0.8) {
    if (!tiles.length) return Promise.resolve();
    const pts = tiles.map(([c, r]) => { const [x, z] = W.tileCenter(c, r); return new THREE.Vector3(x, groundY(c, r), z); });
    const box = new THREE.Box3().setFromPoints(pts); const ctr = box.getCenter(new THREE.Vector3()); ctr.y = 0;
    const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    const dist = window.PW_camDist ? Math.max(window.PW_camDist(), Math.min(90, span * 1.2 + 20)) : Math.min(200, Math.max(55, span * 1.5 + 40));
    const dir = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
    return flyTo({ pos: ctr.clone().addScaledVector(dir, dist), target: ctr }, dur);
  }
  async function aiRound() {
    const playerView = { pos: camera.position.clone(), target: controls.target.clone() };
    for (const t of ['red', 'green', 'purple']) { if (state === 'over') return; if (alive(t) && !kingdom[t].out) await aiTurn(t); }
    if (state === 'over') return;
    if (camera.position.distanceTo(playerView.pos) > 0.001 || controls.target.distanceTo(playerView.target) > 0.001) await flyTo(playerView, 0.32);
    turn++;
    if (turn === LORD_TURN) spawnLords();
    if (!finalOn && gameStart && performance.now() - gameStart >= FINAL_AT) await startFinal();
    state = 'player'; startSide('blue'); setTop(); checkEnd();
  }
  async function aiTurn(team, lordsOnly = false) {
    aiTeam = team; state = 'ai'; sel = null; refreshSel(); $('btn-end').classList.remove('pulse'); setTop(); if (!lordsOnly) startSide(team);
    const k = kingdom[team];
    const isFoe = (x) => !x.dead && x.team !== team && (x.team !== 'neutral' || x.T.guard || x.T.lord) && (!x.T.scout || (x.revealed || 0) >= turn);
    const mine = units.filter((u) => u.team === team && !u.dead && !u.T.fort && (!lordsOnly || u.T.lord));
    if (!lordsOnly) for (const u of mine) if (u.T.radar && !u.radarCd && k.cp > 2) radar(u);
    if (!lordsOnly && turn >= 4 && FORT_LV[k.lv + 1] && k.gold >= FORT_LV[k.lv + 1].cost + 120 && k.cp > 3) await upgradeFort(team);
    const plans = [];
    for (const u of mine) {
      if (u.acted) continue;
      const { tiles } = u.T.move ? reach(u) : { tiles: [] }; const spots = [[u.c, u.r], ...tiles];
      let best = null;
      if (u.T.lord && (!u.lordTarget || !alive(u.lordTarget))) { if (team === 'blue') { if (!u.asked) { u.asked = true; pickLordTarget(u, false); } } else autoLordTarget(u); }
      if (u.T.lord && u.lordTarget && alive(u.lordTarget)) u.asked = false;
      if (!u.T.lord && !u.T.scout && !u.T.sky) { const v = tiles.concat([[u.c, u.r]]).map(([c, r]) => villageAt(c, r)).find((v) => v && v.owner !== team && !(v.pending && v.pending.team === team) && (!unitAt(v.c, v.r) || unitAt(v.c, v.r) === u));
        if (v) { plans.push({ u, c: v.c, r: v.r, est: 30 }); continue; } }
      const foes = units.filter(isFoe);
      for (const [c, r] of spots) for (const e of foes) {
        if (!canHit(u, e, c, r)) continue;
        if (u.T.lord && (dist(u, e) > LORD_SIGHT || e.team === 'neutral')) continue;
        const sk = [1, 0].map((i) => skillReady(u, i) ? u.T.skills[i] : null).find(Boolean) || null;
        const est = u.T.atk + (sk ? sk.bonus : 0) - e.T.def + (e.hp <= u.T.atk ? 20 : 0) - (canHitFrom(e, c, r) ? 3 : 0) + (e.T.lord && e.team === 'neutral' && e.hp <= u.T.atk + 6 ? 25 : 0);
        if (!best || est > best.est) best = { c, r, e, sk, est };
      }
      if (best) { plans.push({ u, ...best }); continue; }
      if (!tiles.length) continue;
      // no target: early on head for villages, later for the nearest foe (Lords march on enemy keraton)
      let goals = [];
      if (!u.T.lord && !u.T.scout) goals = villages.filter((v) => v.owner !== team && !(v.pending && v.pending.team === team)).map((v) => [v.c, v.r, 0]);
      if (!u.T.lord && (!goals.length || turn >= LORD_TURN + 1)) goals = goals.concat(units.filter((e) => isFoe(e) && (u.T.lord ? e.team !== 'neutral' : true)).map((e) => [e.c, e.r, 3]));
      if (u.T.lord) goals = u.lordTarget && alive(u.lordTarget) ? [[...W.FORTS[u.lordTarget], 0]] : [];
      if (!goals.length) continue;
      let tgt = null, bd = 1e9;
      for (const [c, r] of tiles) { if (unitAt(c, r)) continue; const d = Math.min(...goals.map(([gc, gr, w]) => Math.abs(gc - c) + Math.abs(gr - r) + w)); if (d < bd) { bd = d; tgt = [c, r]; } }
      if (tgt) plans.push({ u, c: tgt[0], r: tgt[1], est: -bd });
    }
    // only CP_MAX units act (Lords and guards are free): best attacks first, then the moves that get closest to a goal
    plans.sort((a, b) => b.est - a.est);
    let budget = k && !lordsOnly ? k.cp : 0; const chosen = [];
    for (const p of plans) { if (freeUnit(p.u)) chosen.push(p); else if (budget > 0) { budget--; chosen.push(p); } }
    plans.length = 0; plans.push(...chosen); for (const p of plans) spend(p.u);
    // camera follows the enemy: first the group that moves, then each attacker, then back to the player's view
    // only what the player can see is animated; everything hidden in the fog resolves instantly
    const vis = (...cr) => { for (let i = 0; i < cr.length; i += 2) if (seen(cr[i], cr[i + 1])) return true; return false; };
    const movers = plans.filter((p) => !p.e && (p.c !== p.u.c || p.r !== p.u.r));
    const seenMovers = movers.filter((p) => vis(p.u.c, p.u.r, p.c, p.r));
    if (seenMovers.length) await viewOn(seenMovers.flatMap((p) => [[p.u.c, p.u.r], [p.c, p.r]]), 0.3);
    const claimed = new Set();
    await Promise.all(plans.filter((p) => !p.e).map((p) => {
      const k = p.c + ',' + p.r; if (claimed.has(k) || unitAt(p.c, p.r) && unitAt(p.c, p.r) !== p.u) return null; claimed.add(k);
      if (!vis(p.u.c, p.u.r, p.c, p.r)) { placeAt(p.u, p.c, p.r); return null; } return walk(p.u, p.c, p.r);
    }));
    for (const p of plans.filter((q) => q.e)) {
      if (state === 'over' || p.u.dead || p.e.dead) continue;
      const shown = vis(p.u.c, p.u.r, p.c, p.r, p.e.c, p.e.r) || p.e.team === 'blue';
      if (shown) await viewOn([[p.u.c, p.u.r], [p.c, p.r], [p.e.c, p.e.r]], 0.22);
      if ((p.c !== p.u.c || p.r !== p.u.r) && !unitAt(p.c, p.r)) { if (shown) await walk(p.u, p.c, p.r); else placeAt(p.u, p.c, p.r); }
      if (!canHit(p.u, p.e)) continue;
      const keep = animMode; if (!shown) animMode = 'off';
      try { await attack(p.u, p.e, p.sk, true); } finally { animMode = keep; }
      if (checkEnd()) return;
    }
    if (lordsOnly || !k) return;
    for (const u of units) if (!u.dead && u.team === team && !u.T.guard && !u.T.lord && villageAt(u.c, u.r) && canAct(u)) captureHere(u);
    if (k.gold >= 160) { const h = heroOf(team); if (h) { const opt = (h.hp < h.maxHp * 0.5 ? ['jamu'] : []).concat(['keris', 'tameng', 'terompah', 'mustika'].filter((i) => !h.items.includes(i))); for (const i of opt) if (buyItem(team, i)) break; } }
    if (turn >= 8) for (const t of ['arca', 'basuki']) if (k.cp > 0 && k.gold >= TYPES[t].cost && !locked(team, t) && Math.random() < 0.6) recruit(team, t);
    const want = ['prajurit', 'pemanah', 'kebo', 'dukun', 'resi', 'ketapel', 'prajurit', 'elang'];
    for (let n = 0; n < 2 && k.cp > 0; n++) { const opts = want.filter((t) => TYPES[t].cost <= k.gold - (n ? 40 : 0)); if (!opts.length) break; if (!recruit(team, opts[Math.floor(Math.random() * opts.length)])) break; }
    applyFogToUnits(); setTop();
  }
  function canHitFrom(e, c, r) { const d = Math.abs(e.c - c) + Math.abs(e.r - r); const [mn, mx] = rangeOf(e); return d >= mn && d <= mx; }

  // ------------------------------------------------------------ setup + hero pick
  function spawn(blueHero) {
    const pool = HEROES.filter((h) => h !== blueHero).sort(() => Math.random() - 0.5);
    const other = pool[0] || blueHero; const heroOf = { blue: blueHero, red: params.get('red') || other, green: blueHero, purple: other };
    const [fc, fr] = W.FORTS.blue;
    const lineup = [[blueHero, 2, 0], ['prajurit', 1, -1], ['prajurit', 1, 1], ['pemanah', 0, -2], ['elang', 3, -1]].map(([t, dc, dr]) => [t, fc + dc, fr + dr]);
    for (const [t, c, r] of lineup) {
      const fix = (u0, c0, r0) => { const T = TYPES[u0]; const probe = { T, team: '' }; if (canStand(probe, W.tileAt(c0, r0)) && !unitAt(c0, r0)) return [c0, r0];
        for (let d = 1; d < 7; d++) for (let dc = -d; dc <= d; dc++) for (const dr of [d - Math.abs(dc), -(d - Math.abs(dc))]) { const cc = c0 + dc, rr = r0 + dr; if (canStand(probe, W.tileAt(cc, rr)) && !unitAt(cc, rr)) return [cc, rr]; } return [c0, r0]; };
      for (const team of W.TEAMS) {
        const [tc, tr] = W.FORTS[team], dc = c - fc, dr = r - fr;
        const ut = t === blueHero ? heroOf[team] : t;
        makeUnit(ut, team, ...fix(ut, tc + (tc > W.MID ? -dc : dc), tr + (tr < W.FOLD_R ? -dr : dr)));
      }
    }
    for (const t of W.TEAMS) makeUnit('keraton', t, ...W.FORTS[t]);
    for (const v of villages) if (!unitAt(v.c, v.r)) makeUnit('preman', 'neutral', v.c, v.r);
    gameStart = performance.now();
    applyFogToUnits();
    state = 'player'; setTop(); $('hud').classList.add('on');
  }
  function pickScreen() {
    const el = $('pick');
    el.querySelector('.cards').innerHTML = HEROES.map((h) => { const T = TYPES[h]; const [mn, mx] = T.range;
      return `<button data-h="${h}"><img src="${SPR[T.sprite].src}" alt=""><b>${T.name}</b><small>HP ${T.hp} · ATK ${T.atk} · DEF ${T.def} · Gerak ${T.move} · Jarak ${mn === mx ? mn : mn + '–' + mx}${T.fly ? ' · Terbang' : ''}</small><small class="sk">${T.skills.map((s) => s.n).join(' · ')}</small></button>`; }).join('');
    el.classList.add('on');
    el.querySelectorAll('button[data-h]').forEach((b) => (b.onclick = () => { el.classList.remove('on'); spawn(b.dataset.h); }));
  }
  if (params.get('hero')) spawn(params.get('hero')); else pickScreen();

  // demo hooks for screenshots
  window.PW_demo = async (attType, defType, skillIdx) => {
    const a = units.find((u) => u.type === attType && u.team === 'blue'), d = units.find((u) => u.type === defType && u.team !== 'blue');
    const free = []; for (const [dc, dr] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [0, 2], [2, 0], [0, -2], [-3, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) { const c = d.c + dc, r = d.r + dr; if (!unitAt(c, r) && canStand(a, W.tileAt(c, r)) && canHit(a, d, c, r)) free.push([c, r]); }
    if (free[0]) placeAt(a, ...free[0]);
    await attack(a, d, skillIdx == null ? null : a.T.skills[skillIdx], false);
  };
  window.PW_freeze = () => { window.PW_frozen = true; };
  window.PW_units = units; window.PW_villages = villages; window.PW_kingdom = kingdom; window.PW_buy = buyItem;
  window.PW_path = (type) => { const u = units.find((q) => q.type === type && q.team === 'blue'); select(u); const t = moveSet.reduce((b, q) => (Math.abs(q[0] - u.c) + Math.abs(q[1] - u.r) > Math.abs(b[0] - u.c) + Math.abs(b[1] - u.r) ? q : b), moveSet[0]); showPath(u, ...t); const [x, z] = W.tileCenter(u.c, u.r); controls.target.set(x, 0, z); camera.position.set(x + 4, 34, z + 30); controls.update(); return t; };
  window.PW_walk = async (type) => { const u = units.find((q) => q.type === type && q.team === 'blue'); const t = window.PW_path(type); clearPath(); await walk(u, ...t); };
  window.PW_select = (type) => { const u = units.find((q) => q.type === type && q.team === 'blue'); select(u); };

  // ------------------------------------------------------------ per frame
  const camDir = new THREE.Vector3();
  function update(dt, t) {
    if (window.PW_frozen) dt = 0;
    if (!battleOn) { refreshFog(false); applyFogToUnits(); }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i]; tw.t += skipping ? 1e9 : dt * slowmo; const k = Math.min(1, tw.t / tw.dur); tw.fn(k);
      if (k >= 1) { tweens.splice(i, 1); tw.res(); }
    }
    if (slowT > 0) { slowT -= dt; if (slowT <= 0) slowmo = 1; }
    mmT += 1; if (mmT % 8 === 0) drawMinimap();
    if (gameStart && state !== 'over') { const ct = clockText(); if (ct !== lastClock) { lastClock = ct; setTop(); } }
    vfx.setSpeed(slowmo); vfx.update(dt * slowmo);
    for (const p of parts) if (p.life > 0) { p.life -= dt * slowmo; p.v.y -= 18 * dt; p.m.position.addScaledVector(p.v, dt); p.m.material.opacity = Math.min(1, p.life * 2); if (p.life <= 0) p.m.visible = false; }
    for (const u of units) {
      if (u.dead) continue;
      const fly = isFly(u) && !u.T.hero ? 0.6 + Math.sin(t * 2 + u.bob) * 0.12 : u.T.water || u.T.boat ? Math.sin(t * 1.6 + u.bob) * 0.06 : 0;
      if (!u.T.model) { u.vis.position.y = fly + (battleOn ? u.vis.position.y * 0 : 0); camDir.subVectors(camera.position, u.g.position); u.vis.rotation.y = Math.atan2(camDir.x, camDir.z); }
      else { u.vis.position.y = fly + (u.type === 'monsterBanyu' ? -0.5 : 0); camDir.subVectors(camera.position, u.g.position); if (!battleOn) u.vis.rotation.y = Math.atan2(camDir.x, camDir.z) + Math.sin(t * 0.5 + u.bob) * 0.3; }
      if (u.mixer && u.g.visible) {
        if (u.heading != null) {
          const delta = u.heading - u.mdl.rotation.y;
          u.mdl.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-23 * dt));
        }
        u.mixer.update(dt * slowmo); u.mdl.position.y = u.vis.position.y; }
      if (u.aura) { u.aura.rotation.y += dt * 0.8; u.aura.material.opacity = 0.55 + Math.sin(t * 3 + u.bob) * 0.25; if (Math.random() < dt * 2.5 && u.g.visible) sparks(u.g.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.3, (Math.random() - 0.5) * 1.2)), [u.aura.material.color.getHex()], 1, 0.35, 0.3, 0.45); }
      u.hpBar.visible = true; u.hpBar.position.y = u.h + 0.4 + fly;
    }
    { const d = ctx.teamTex.image.data; d.fill(0); for (const u of units) if (!u.dead && u.g.visible !== false) { const i = (u.r * W.COLS + u.c) * 4; d[i] = 40 * { blue: 1, red: 2, green: 3, purple: 4, neutral: 5 }[u.team]; d[i + 3] = u.acted ? 150 : 255; } ctx.teamTex.needsUpdate = true; }
    if (shakeAmt > 0) { camera.position.x += (Math.random() - 0.5) * shakeAmt; camera.position.y += (Math.random() - 0.5) * shakeAmt; shakeAmt = Math.max(0, shakeAmt - dt * 2.5); }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]; f.t += dt; const k = f.t / f.life;
      const p = f.pos.clone().add(new THREE.Vector3(0, k * 2.2, 0)).project(camera);
      f.el.style.transform = `translate(${(p.x * 0.5 + 0.5) * innerWidth}px, ${(-p.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%) scale(${k < 0.15 ? 0.6 + k * 4 : 1})`;
      f.el.style.opacity = k > 0.75 ? (1 - k) * 4 : 1;
      if (k >= 1) { f.el.remove(); floaters.splice(i, 1); }
    }
  }
  $('toast-yes').onclick = () => { animMode = 'fast'; $('btn-anim').textContent = '⏩'; $('toast').classList.remove('on'); skipStreak = 0; };
  $('toast-no').onclick = () => { $('toast').classList.remove('on'); skipStreak = 0; };
  return { update, flyTo, units };
}
