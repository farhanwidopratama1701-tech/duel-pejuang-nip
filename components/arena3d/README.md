# Arena 3D (fondasi)

`BattleStage` saat ini menggambar hero SVG melalui `RiggedFighter`; folder ini menyiapkan tempat untuk renderer GLB tanpa mengubah fallback visual yang sudah berjalan.

Kontrak awal:

- `lib/combat/heroAssets.ts` menyediakan URL model, senjata, dan nama clip per formasi.
- `lib/combat/resolveQuizTurn.ts` mengembalikan state animasi serta `visualCues` dari satu jawaban.
- Komponen renderer berikutnya dapat memuat GLB dan memainkan clip melalui Three.js/React Three Fiber, tetapi dependency itu belum ditambahkan.
- Posisi/collision tetap dimiliki root arena; animasi hero in-place. Jika model belum ada atau gagal dimuat, tetap tampilkan `RiggedFighter`.

Lihat [`docs/game-design/hero-3d-combat.md`](../../docs/game-design/hero-3d-combat.md) untuk proses modeling, rig, nama clip, dan aturan combat.
