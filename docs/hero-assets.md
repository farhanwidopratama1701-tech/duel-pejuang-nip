# Hero 3D dan animasi duel

Aset ini menambahkan tiga hero GLB original ke arena Duel Pejuang NIP:

- `public/models/heroes/assassin-animated.glb` — Assassin, dipakai formasi Cumlaude.
- `public/models/heroes/healer-animated.glb` — Healer, dipakai formasi Daerah.
- `public/models/heroes/tank-animated.glb` — Tank, dipakai formasi Umum.

Setiap GLB final memuat mesh, material, skeleton biped 41 joint, dan klip animasi: `idle` (15.33 dtk), `slash` (6.57 dtk), `hurt` (13.83 dtk), serta `defeat_02` (8.43 dtk). Healer juga memiliki `cast_a_spell` (5.37 dtk). Pemeriksaan GLB memastikan track translasi root konstan, sehingga animasi tidak menggeser fighter keluar dari slot arena. Runtime memakai satu renderer Three.js untuk seluruh fighter, supaya mode 1v1/2v2/3v3 tidak membuat satu WebGL context per karakter.

Efek pertarungan dibuat real-time di arena: jejak tebasan untuk serangan, partikel hijau untuk heal, dan gelembung perisai biru saat Tank menerima serangan. Efek perisai bersifat visual saja; tidak mengubah damage atau aturan permainan. Saat model GLB belum siap atau WebGL gagal, komponen fighter SVG lama tetap menjadi fallback.

Catatan cakupan: GLB saat ini belum memiliki klip walk/run maupun guard khusus. Arena duel yang ada menempatkan karakter pada slot tetap; pertahanan ditunjukkan lewat VFX perisai Tank, sedangkan hit memakai klip `hurt`.

## Sumber preset

Preset humanoid `idle`, `slash`, `hurt`, `defeat_02`, dan `cast_a_spell` dipilih dari daftar rig biped Tripo v1.0. Klip dimainkan pada rig biped dengan posisi gameplay tetap dimiliki oleh arena.

- [Tripo Animation Retarget documentation](https://developers.tripo3d.ai/en/docs/animations-retarget)
- [Tripo Rig v1.0 documentation](https://docs.tripo3d.ai/animation/rig-v1-0-20240301.html)
