# Model 3D contoh (Meshy)

Contoh untuk dinilai: 2 karakter dan 2 bangunan, dibuat lewat Meshy API lalu dirapikan. Versi 2 memakai gaya pilihan pemilik: lowpoly lembut, permukaan matte, warna kalem, karakter chibi (kepala besar, badan pendek) tapi tidak sekecil prajurit di gambar acuan.

| File | Isi | Tinggi | Animasi |
|---|---|---|---|
| `gatotkaca.glb` | Hero Gatotkaca chibi | 1,8 m | `Idle`, `Casual_Walk_inplace` (jalan), `Kung_Fu_Punch` (serang), `Block1` (bertahan), `Hit_Reaction` (kena), `Dead` (gugur) |
| `bima.glb` | Hero Bima chibi, gada Rujakpolo ikut di-rig ke tangan kanan | 1,8 m | `Idle`, `Slow_Orc_Walk_inplace` (jalan), `Attack` (ayun gada), `Block1`, `Hit_Reaction`, `Dead` |
| `rumah_panggung.glb` | Rumah kayu panggung beratap sirap | 3,6 m (2× karakter) | - |
| `gapura_bentar.glb` | Gapura bata merah ala Majapahit | 4,5 m | - |

Cara pembuatan:
- Gambar acuan (`assets/preview/acuan-*.png`): Meshy image-to-image dari lembar karakter (halaman 8 brief) dan gambar gaya pilihan pemilik, karakter dalam A-pose.
- Gambar acuan → Meshy image-to-3D `meshy-7.5`, remesh ~4.000 segitiga (karakter) / ~5.000 (bangunan).
- Karakter → rigging Meshy (rangka 24 tulang) → animasi dari pustaka Meshy.
- Tekstur diperkecil ke 1024 px. Satuan meter, kaki di y=0, menghadap +Z. Rumah = 2× tinggi karakter.

Belum dipasang ke game; peta masih memakai sprite billboard.
