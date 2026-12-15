# Model 3D unit (gaya chibi matte)

Semua model bergaya lowpoly lembut, matte, warna kalem, dan chibi. Satuannya meter, kaki berada di y=0, dan model menghadap +Z. Karakter setinggi 1,8 m, sedangkan rumah sekitar 2 kali tinggi karakter.

## Daftar model

| File | Unit | Sumber | Animasi |
|---|---|---|---|
| `gatotkaca.glb` | Hero Gatotkaca | Meshy (image-to-3D + rig) | Idle, Walk, Attack, Block, Hit, Death |
| `bima.glb` | Hero Bima, membawa gada | Meshy | Idle, Walk, Attack, Block, Hit, Death |
| `anoman.glb` | Hero Anoman (badan putih, ekor, mahkota) | Quaternius `Goblin_Male`, warna diganti, ekor dan mahkota ditambahkan | Idle, Walk, Run, Attack (pukul), Hit, Death, Victory |
| `arjuna.glb` | Hero Arjuna (hijau-emas, busur, tabung panah, mahkota) | Quaternius `Elf` | sama, Attack = memanah |
| `prajurit.glb` | Prajurit Bambu Runcing (mahkota kecil, tombak bambu, perisai anyam) | Meshy (meshy-t2.5 + rig) | Idle, Walk, Attack (tusuk), Block, Death |
| `pemanah.glb` | Pemanah (busur, tabung panah) | Meshy | Idle, Walk, Attack (memanah), Hit, Death |
| `dukun.glb` | Dukun, penyembuh (blangkon batik, tongkat daun berbunga, kantong jamu) | Meshy | Idle, Walk, Attack, Hit, Death |
| `resi.glb` | Resi, penyihir (jubah putih-kunyit, tasbih, tongkat emas) | Meshy | Idle, Walk, Attack, Hit, Death |
| `kebo.glb` | Penunggang Kebo (kerbau + penunggang bertombak) | Meshy, tanpa rig (animasi gerak seluruh badan) | Idle, Walk, Run, Attack (seruduk), Hit, Death |
| `elang.glb` | Pengintai Elang Jawa berjambul, melayang 1 m di atas tanah | Meshy, tanpa rig | Idle, Walk, Run, Attack (menukik), Hit, Death |
| `ketapel.glb` | Ketapel Watu | Meshy, tanpa rig | Idle, Walk, Run, Attack (hentak), Hit, Death |
| `prau.glb` | Prau Perang bercadik, layar perca | Meshy, tanpa rig | Idle/Walk/Run (terayun ombak), Attack, Hit, Death (tenggelam) |
| `rumah_panggung.glb`, `gapura_bentar.glb` | Bangunan | Meshy | - |

Nama klip sama di semua unit (`Idle`, `Walk`, `Attack`, `Hit`, `Death`, dan seterusnya), jadi kode game cukup memakai satu peta animasi.

**Warna tim:** model Meshy bertekstur, jadi warna tim sebaiknya ditandai di game (cincin/bendera kecil di bawah unit). Anoman dan Arjuna punya material `Tim`.

## Lisensi

Anoman dan Arjuna (sementara, sampai dibuat ulang lewat Meshy) memakai paket Quaternius berlisensi **CC0** (domain publik, boleh dipakai komersial tanpa atribusi): *Ultimate Animated Character Pack* dan *Ultimate Animated Animals*. Unit dasar dibuat lewat Meshy dengan akun pemilik (meshy-t2.5, ~4–6 ribu segitiga). Unit yang tidak bisa di-rig (kebo, elang, ketapel, prau) dianimasikan lewat node `Badan` (gerak seluruh badan) di `tools/model-builder/wrap.html`.

## Membuat ulang

Skrip ada di `tools/model-builder/`. `units.js` berisi aksesori, `build.js` berisi resep tiap unit (model dasar, palet warna, aksesori per tulang, peta klip), `extra.js` berisi elang, ketapel, dan prau. Sajikan folder berisi skrip itu bersama `three/` (dari `node_modules/three`), `q/` (folder glTF Quaternius Character), dan `a/` (folder glTF Quaternius Animals). Setelah itu jalankan `node bexp.js <folder-keluaran> prajurit pemanah ...`, yang membuka `bview.html?export=1&u=<unit>` lewat Playwright.
