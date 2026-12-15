// Statistics and skills copied from the Tahta Nusa brief (Bab 6–7, kode v4). Do not edit numbers.
// range: [min,max]. adv: type this unit is "Unggul atas".
export const TYPES = {
  prajurit: { name: 'Prajurit Bambu Runcing', hp: 26, atk: 9, def: 3, move: 2, range: [1, 1], cost: 60, adv: ['kebo'], sprite: 'prajurit',
    skills: [{ n: 'Tusuk Bambu', cd: 2, bonus: 4, anim: 'lunge' }, { n: 'Dinding Bambu', cd: 3, bonus: 1, anim: 'shield', heal: 6 }] },
  pemanah: { name: 'Pemanah Busur Bambu', hp: 18, atk: 8, def: 1, move: 2, range: [2, 3], cost: 70, adv: ['prajurit'], sprite: 'pemanah',
    skills: [{ n: 'Panah Api', cd: 2, bonus: 4, anim: 'proj' }, { n: 'Hujan Panah', cd: 3, bonus: 2, anim: 'rain', area: 3 }] },
  kebo: { name: 'Penunggang Kebo', hp: 30, atk: 10, def: 2, move: 4, range: [1, 1], cost: 110, adv: ['pemanah'], sprite: 'kebo',
    skills: [{ n: 'Serbu Tanduk', cd: 2, bonus: 5, anim: 'lunge', push: true }, { n: 'Terjang', cd: 3, bonus: 3, anim: 'spin', push: true }] },
  ketapel: { name: 'Ketapel Kayu', hp: 20, atk: 12, def: 1, move: 1, range: [2, 3], cost: 120, adv: ['ketapel'], sprite: 'ketapel',
    skills: [{ n: 'Watu Geni', cd: 2, bonus: 5, anim: 'proj' }, { n: 'Watu Pecah', cd: 3, bonus: 2, anim: 'rain', area: 5 }] },
  kapal: { name: 'Kapal Angkut Prau Kayu', hp: 34, atk: 6, def: 2, move: 3, range: [1, 1], cost: 130, adv: ['prajurit'], sprite: 'prau', boat: true,
    skills: [{ n: 'Panah Kapal', cd: 2, bonus: 4, anim: 'proj' }, { n: 'Ombak Dorong', cd: 3, bonus: 2, anim: 'wave', push: true, noCounter: true }] },
  // support units added after the brief: healer, mage, scout
  dukun: { name: 'Dukun Jamu', hp: 22, atk: 5, def: 2, move: 2, range: [1, 2], cost: 90, adv: ['ketapel'], sprite: 'dukun', aura: 4,
    note: 'Pasif: awal giliran, teman dalam 2 petak pulih 4 HP',
    skills: [{ n: 'Sembur Jamu', cd: 2, bonus: 2, anim: 'proj', heal: 5 }, { n: 'Doa Waras', cd: 3, bonus: 0, anim: 'shield', auraHeal: 8, noCounter: true }] },
  resi: { name: 'Resi Pertapa', hp: 20, atk: 10, def: 1, move: 2, range: [1, 2], cost: 120, adv: ['prajurit'], sprite: 'resi', pierce: 0.6,
    note: 'Sihir: mengabaikan 60% DEF lawan',
    skills: [{ n: 'Ajian Geni', cd: 2, bonus: 4, anim: 'proj' }, { n: 'Sabda Petir', cd: 3, bonus: 3, anim: 'rain', area: 3, noCounter: true }] },
  // late-game pair (from turn 8, max 1 each): the sky dragon and its counter
  basuki: { name: 'Naga Basuki', hp: 60, atk: 14, def: 4, move: 4, range: [1, 1], cost: 230, adv: [], icon: '🐉', model: 'naga', mscale: 0.42, mh: 1.6, fly: true, sky: true, unlock: 8, max: 1,
    note: 'Terbang tinggi: tidak bisa diserang dari darat kecuali oleh Arca Watu. Pemanah dan Ketapel hanya memberi 30% damage. Tidak bisa merebut desa.',
    skills: [{ n: 'Sembur Api Basuki', cd: 2, bonus: 5, anim: 'wave' }, { n: 'Amukan Langit', cd: 4, bonus: 8, anim: 'spin', noCounter: true }] },
  arca: { name: 'Arca Watu', hp: 72, atk: 12, def: 8, move: 2, range: [1, 3], cost: 250, adv: [], icon: '🗿', model: 'golem', mscale: 0.4, mh: 1.9, antiAir: true, unlock: 8, max: 1,
    note: 'Penangkal Naga Basuki: lemparan batunya memberi damage 2× ke unit terbang tinggi, tapi hanya 70% ke unit darat.',
    skills: [{ n: 'Lempar Watu', cd: 2, bonus: 4, anim: 'proj' }, { n: 'Watu Gunung', cd: 3, bonus: 6, anim: 'rain', area: 4 }] },
  keraton: { name: 'Keraton', hp: 140, atk: 6, def: 6, move: 0, range: [1, 2], adv: [], icon: '🏯', fort: true, guard: true,
    note: 'Membalas serangan hanya kalau ada unitmu berjaga di sebelahnya (+4 serangan per penjaga, maks 3). Kalau runtuh, pemiliknya tersingkir.', skills: [] },
  elang: { name: 'Elang Jawa', hp: 16, atk: 7, def: 1, move: 5, range: [1, 1], cost: 100, adv: [], sprite: 'elang', fly: true, scout: true, sight: 8, radar: 8, radarCd: 3,
    note: 'Pengintai udara: hanya bisa melawan sesama burung. Burung lawan baru terlihat lewat Scan Radar. Maks 3.',
    skills: [{ n: 'Cakar Elang', cd: 2, bonus: 4, anim: 'lunge' }, { n: 'Patuk Kilat', cd: 3, bonus: 6, anim: 'lunge', noCounter: true }] },
  preman: { name: 'Preman Desa', hp: 14, atk: 6, def: 1, move: 0, range: [1, 1], adv: [], sprite: 'preman', guard: true,
    note: 'Penjaga desa netral. Kalahkan lalu Rebut desanya.', skills: [{ n: 'Pentung Kayu', cd: 2, bonus: 2, anim: 'lunge' }] },
  jagabaya: { name: 'Jagabaya', hp: 24, atk: 8, def: 3, move: 0, range: [1, 1], adv: [], sprite: 'jagabaya', guard: true,
    note: 'Penjaga desa milik kerajaan. Lebih kuat dari preman.', skills: [{ n: 'Tombak Jaga', cd: 2, bonus: 3, anim: 'lunge' }] },
  // heroes
  gatotkaca: { name: 'Gatotkaca', hero: true, hp: 42, atk: 12, def: 5, move: 3, range: [1, 1], adv: ['kebo'], fly: true, sprite: 'gatotkaca',
    skills: [{ n: 'Tinju Brajamusti', cd: 3, bonus: 4, anim: 'lunge', push: true, noCounter: true }, { n: 'Terbang Brajamusti', cd: 4, bonus: 7, anim: 'spin' }] },
  anoman: { name: 'Anoman', hero: true, hp: 34, atk: 10, def: 3, move: 2, range: [1, 1], adv: ['pemanah'], sprite: 'anoman', forest: true,
    skills: [{ n: 'Kobaran Ekor', cd: 3, bonus: 4, anim: 'spin' }, { n: 'Lompat Api', cd: 3, bonus: 4, anim: 'lunge', push: true }] },
  arjuna: { name: 'Arjuna', hero: true, hp: 32, atk: 12, def: 2, move: 2, range: [2, 3], adv: ['prajurit'], sprite: 'arjuna', hillRange: true,
    skills: [{ n: 'Panah Pasopati', cd: 3, bonus: 4, anim: 'proj', area: 5 }, { n: 'Panah Seribu', cd: 4, bonus: 3, anim: 'rain', area: 4 }] },
  bima: { name: 'Bima', hero: true, hp: 46, atk: 13, def: 3, move: 1, range: [1, 1], adv: ['prajurit'], sprite: 'bima',
    skills: [{ n: 'Gada Rujakpolo', cd: 3, bonus: 5, anim: 'lunge', recoil: 3 }, { n: 'Amukan Bima', cd: 4, bonus: 8, anim: 'spin', recoil: 4 }] },
  nagaGunung: { name: 'Lord Naga Gunung', lord: true, hp: 90, atk: 15, def: 6, move: 3, range: [1, 1], adv: ['prajurit'], fly: true, model: 'naga',
    skills: [{ n: 'Sembur Geni Gunung', cd: 3, bonus: 6, anim: 'wave', area: 4 }, { n: 'Terbang Amukan', cd: 4, bonus: 7, anim: 'spin' }] },
  lordDarat: { name: 'Lord Darat', lord: true, hp: 60, atk: 12, def: 5, move: 2, range: [1, 1], adv: ['prajurit'], model: 'golem',
    skills: [{ n: 'Pukulan Darat', cd: 3, bonus: 6, anim: 'lunge' }, { n: 'Badai Alas Gersang', cd: 4, bonus: 4, anim: 'spin', area: 6 }] },
  monsterBanyu: { name: 'Lord Monster Banyu', lord: true, hp: 55, atk: 12, def: 4, move: 3, range: [1, 2], adv: ['kapal'], water: true, model: 'serpent',
    skills: [{ n: 'Sembur Monster', cd: 3, bonus: 6, anim: 'wave', area: 4 }, { n: 'Tsunami Monster', cd: 4, bonus: 4, anim: 'wave', push: true, noCounter: true }] },
};
export const HEROES = ['gatotkaca', 'anoman', 'arjuna', 'bima'];
// heroes that can be picked right now (Anoman and Arjuna come back once their 3D models are redone)
export const PICKABLE = ['gatotkaca', 'bima'];

// Terrain (Bab 4). def = pertahanan bonus, cost = biaya gerak.
// 'G' (kawah gunung) is a preview proposal: only flyers may enter.
export const TERRAIN = {
  S: { name: 'Suket', cost: 1, def: 0 },
  K: { name: 'Gersang', cost: 1, def: 0 },
  A: { name: 'Alas', cost: 2, def: 0.2 },
  H: { name: 'Bukit', cost: 2, def: 0.15 },
  G: { name: 'Kawah gunung', cost: 99, def: 0.15 },
  P: { name: 'Pasir pantai', cost: 1, def: -0.1 },
  W: { name: 'Banyu', cost: 99, def: 0 },
  B: { name: 'Jembatan', cost: 1, def: 0 },
  D: { name: 'Desa', cost: 1, def: 0.15 },
  F: { name: 'Benteng', cost: 1, def: 0.3 },
  R: { name: 'Dalan', cost: 1, def: 0 },
  T: { name: 'Sawah', cost: 2, def: 0 },
};
