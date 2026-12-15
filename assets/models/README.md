# Model 3D unit (gaya chibi matte)

Semua model bergaya lowpoly lembut, matte, warna kalem, dan chibi. Satuannya meter, kaki berada di y=0, dan model menghadap +Z. Karakter setinggi 1,8 m, sedangkan rumah sekitar 2 kali tinggi karakter.

## Daftar model

| File | Unit | Sumber | Animasi |
|---|---|---|---|
| `gatotkaca.glb` | Hero Gatotkaca | Meshy (image-to-3D + rig) | Idle, Walk, Attack, Block, Hit, Death |
| `bima.glb` | Hero Bima, membawa gada | Meshy | Idle, Walk, Attack, Block, Hit, Death |
| `anoman.glb` | Hero Anoman (badan putih, ekor, mahkota) | Quaternius `Goblin_Male`, warna diganti, ekor dan mahkota ditambahkan | Idle, Walk, Run, Attack (pukul), Hit, Death, Victory |
| `arjuna.glb` | Hero Arjuna (hijau-emas, busur, tabung panah, mahkota) | Quaternius `Elf` | sama, Attack = memanah |
| `prajurit.glb` | Prajurit Bambu Runcing (tombak bambu, perisai anyam) | Quaternius `Kimono_Male` | sama, Attack = tebas |
| `pemanah.glb` | Pemanah (busur, tabung panah, ikat kepala) | Quaternius `Casual_Male` | sama, Attack = memanah |
| `dukun.glb` | Dukun, penyembuh (blangkon, tongkat daun) | Quaternius `Doctor_Male_Old` | sama |
| `resi.glb` | Resi, penyihir (jubah putih, tongkat emas) | Quaternius `Wizard`, topinya dibuang | sama |
| `kebo.glb` | Penunggang Kebo (kerbau + penunggang bertombak) | Quaternius `Bull` + `Worker_Male` | Idle, Walk, Run, Attack (seruduk), Hit, Death; penunggang duduk di semua klip |
| `elang.glb` | Pengintai burung (elang berjambul) | dibuat sendiri (lowpoly prosedural) | Idle, Walk, Run (terbang), Attack (menukik), Hit, Death, Victory |
| `ketapel.glb` | Ketapel Watu | dibuat sendiri | Idle, Walk/Run (roda berputar), Attack (lempar), Hit, Death |
| `prau.glb` | Prau Perang bercadik, layar perca warna-warni | dibuat sendiri | Idle/Walk/Run (terayun ombak), Attack, Hit, Death (tenggelam) |
| `rumah_panggung.glb`, `gapura_bentar.glb` | Bangunan | Meshy | - |

Nama klip sama di semua unit (`Idle`, `Walk`, `Attack`, `Hit`, `Death`, dan seterusnya), jadi kode game cukup memakai satu peta animasi.

**Warna tim:** setiap unit punya satu material bernama `Tim` (ikat kepala, sabuk, rompi, kalung, atau bilah kayu). Ganti `material.color` pada material itu untuk membedakan pihak.

## Lisensi

Karakter dan hewan dasar diambil dari paket Quaternius berlisensi **CC0** (domain publik, boleh dipakai komersial tanpa atribusi): *Ultimate Animated Character Pack* dan *Ultimate Animated Animals*. Senjata, aksesori, elang, ketapel, dan prau dibuat sendiri. Model Meshy dibuat dengan akun pemilik.

## Membuat ulang

Skrip ada di `tools/model-builder/`. `units.js` berisi aksesori, `build.js` berisi resep tiap unit (model dasar, palet warna, aksesori per tulang, peta klip), `extra.js` berisi elang, ketapel, dan prau. Sajikan folder berisi skrip itu bersama `three/` (dari `node_modules/three`), `q/` (folder glTF Quaternius Character), dan `a/` (folder glTF Quaternius Animals). Setelah itu jalankan `node bexp.js <folder-keluaran> prajurit pemanah ...`, yang membuka `bview.html?export=1&u=<unit>` lewat Playwright.
