# Model 3D contoh (Meshy)

Contoh pertama untuk dinilai: 2 karakter dan 2 bangunan, dibuat lewat Meshy API lalu dirapikan.

| File | Isi | Tinggi | Animasi |
|---|---|---|---|
| `gatotkaca.glb` | Hero Gatotkaca, dari lembar karakter (image-to-3D, A-pose) | 1,8 m | `Idle`, `Casual_Walk_inplace` (jalan), `Kung_Fu_Punch` (serang), `Block1` (bertahan), `Hit_Reaction` (kena), `Dead` (gugur) |
| `bima.glb` | Hero Bima + gada Rujakpolo lowpoly menempel di tulang `RightHand` | 1,9 m | `Idle`, `Slow_Orc_Walk_inplace` (jalan), `Attack` (ayun gada), `Block1`, `Hit_Reaction`, `Dead` |
| `rumah_panggung.glb` | Rumah kayu panggung beratap ijuk | 3,6 m (2× karakter) | - |
| `gapura_bentar.glb` | Gapura bata merah ala Majapahit | 4,5 m | - |

Cara pembuatan:
- Karakter: potongan lembar karakter (halaman 8 brief) → Meshy image-to-3D `meshy-7.5` → remesh ~3.000 segitiga → rigging Meshy (rangka 24 tulang) → animasi dari pustaka Meshy.
- Bangunan: gambar konsep lowpoly dari Meshy text-to-image → image-to-3D → remesh ~8.000 segitiga.
- Semua mesh dibuat berfaset (normal per segitiga) agar cocok dengan pulau lowpoly, tekstur diperkecil ke 1024 px. Satuan meter, kaki di y=0, menghadap +Z.

Belum dipasang ke game; peta masih memakai sprite billboard.
