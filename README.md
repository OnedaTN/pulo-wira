# Tahta Nusa: Island Kingdoms

_(sebelumnya bernama Pulo Wira)_

Game strategi giliran di pulau tropis lowpoly, dibuat dengan Three.js. Ini masih pratinjau: peta 63×46, enam hero, tiga Lord netral, battle beranimasi, dan lawan AI.

## Menjalankan

```sh
npm install
npm run build      # hasil: dist/index.html (satu file mandiri)
```

Buka `dist/index.html` di browser. `docs/index.html` adalah build terakhir yang sudah jadi.

## Struktur

| File | Isi |
|---|---|
| `src/world.js` | Bentuk pulau (heightfield), grid, klasifikasi medan, desa, jalan, warna medan |
| `src/data.js` | Stat unit, hero, Lord, skill, biaya dan bonus medan |
| `src/game.js` | Aturan giliran, gerak, jalur, battle dan animasinya, AI |
| `src/main.js` | Renderer, langit sore, air, properti, awan, burung, kapal |
| `src/props.js` | Model lowpoly prosedural (pohon, rumah, candi, benteng, Lord) |
| `src/sprites.js` | Sprite karakter (dipotong dari lembar karakter oleh `tools/cut.py`) |
| `template.html` | UI dan gaya; bundel disisipkan di `/*__BUNDLE__*/` |

Parameter URL untuk uji: `?hero=arjuna` melewati layar pilih hero, `?q=hd` memaksa kualitas tinggi.
