# Duel Pejuang NIP

Game belajar CAT SKD BKN dengan rasa arena MOBA: jawaban kuis menjadi serangan, combo, heal, dan ultimate. Dibangun dengan Next.js App Router, React, TypeScript, Framer Motion, serta Supabase untuk fitur online opsional.

## Fitur yang ada

- Arena 1v1, Duo 2v2, Trio 3v3, dan lawan bot.
- Role Cumlaude, Umum, dan Daerah dengan bonus gameplay yang berbeda.
- Combo, rank, skill, ultimate, hasil duel, dan leaderboard.
- Tryout CAT BKN solo/room, pembahasan, serta skor TWK/TIU/TKP.
- UI mobile-friendly dan PWA.

## Menjalankan secara lokal

```bash
npm ci
npm run dev
```

Buka <http://localhost:3000>. Untuk pemeriksaan proyek:

```bash
npm run lint
npm run build
```

Fitur yang memakai Supabase memerlukan environment variables Supabase yang sesuai. Tanpa konfigurasi backend, sebagian fitur memakai fallback lokal atau tidak menampilkan data online.

## Struktur penting

```text
app/                         # entry point dan konfigurasi Next.js
components/                  # UI arena, tryout, menu, dan karakter saat ini
components/arena3d/          # kontrak renderer hero 3D berikutnya
lib/gameLogic.ts              # aturan duel dan damage yang sudah dipakai arena
lib/combat/                   # resolver jawaban → combat/VFX dan manifest hero
public/models/heroes/         # lokasi model GLB hero per role/bot
public/models/weapons/         # lokasi GLB senjata/tameng terpisah
public/fx/                    # lokasi aset efek visual jika dibutuhkan
docs/game-design/             # rancangan rig, animasi, dan mekanisme combat
```

## Status hero 3D

Arena saat ini masih memakai `components/RiggedFighter.tsx` berbasis SVG. Satu model GLB dasar Umum/Tank sudah ditambahkan di `public/models/heroes/umum/umum.glb` dan lolos penilaian riggability sebagai biped, tetapi belum di-rig atau diberi clip animasi. Renderer Three.js juga belum ditambahkan. Lihat [`docs/game-design/hero-3d-combat.md`](docs/game-design/hero-3d-combat.md) untuk spesifikasi desain hero, rig sederhana, mapping efek serang/kena serang/stun/heal, dan alur combat.
