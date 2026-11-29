# Fondasi Hero 3D dan Combat — Duel Pejuang NIP

Dokumen ini menghubungkan loop kuis yang sudah ada dengan rencana hero 3D. Source arena masih memakai `RiggedFighter` berbasis SVG. Hero Umum/Tank sudah memiliki model dasar dan GLB hasil rig biped dengan 41 joint; file rigged belum memiliki clip animasi, dan renderer 3D belum ditambahkan.

## Struktur folder

```text
components/
  arena3d/
    README.md                 # batas dan kontrak renderer 3D berikutnya
lib/
  combat/
    resolveQuizTurn.ts        # adapter jawaban → hasil duel, animasi, VFX cue
    heroAssets.ts             # URL GLB + nama clip tiap role
public/
  models/
    heroes/<role>/            # satu hero GLB ber-rig per role
    weapons/                  # senjata/tameng sebagai mesh rigid terpisah
  fx/                         # sprite/tekstur ringan untuk VFX bila diperlukan
docs/
  game-design/
    hero-3d-combat.md         # spesifikasi desain dan alur integrasi
```

## Cara mendesain hero 3D agar mudah di-rig

1. **Kunci bentuk dan siluet per role.** Buat satu karakter chibi ASN yang konsisten proporsinya. Cumlaude punya siluet ramping dan aksen kilat; Umum lebih lebar dengan tameng; Daerah lebih ringan dengan ornamen suportif. Hindari detail kecil yang tidak terbaca pada ukuran hero di layar ponsel.
2. **Modelkan badan dalam T-pose netral.** Pisahkan geometri yang perlu bergerak atau diganti: badan, kepala/wajah, lengan, kaki, rambut/topi, dan aksesori. Senjata dan tameng dibuat sebagai mesh rigid terpisah supaya tidak melar saat tangan berputar.
3. **Pasang skeleton humanoid sederhana.** Minimal: `root → pelvis → spine → chest → neck → head`; cabang lengan (`upper_arm`, `forearm`, `hand`) dan kaki (`thigh`, `shin`, `foot`) kiri/kanan. Letakkan pivot bahu, siku, pinggul, lutut, dan pergelangan di sendi anatomi.
4. **Weight-paint seperlunya.** Bagian badan utama boleh deform mengikuti tulang. Helm, pena-pedang, tameng, dan ornamen kaku sebaiknya rigid atau terpisah; attach senjata ke tulang tangan di runtime, bukan ikut skin deformation.
5. **Buat clip animasi yang mudah dipicu.** Nama clip pada manifest: `Idle`, `Attack`, `Crit`, `Hit`, `Stun`, `Heal`, `Ultimate`. `Idle` dan `Stun` loop; yang lain one-shot lalu crossfade kembali ke `Idle`. Simpan `Attack`, `Hit`, dan `Ultimate` in-place agar root arena tetap mengendalikan posisi dan collision.
6. **Ekspor dan optimalkan.** Simpan satu `.glb` per hero di `public/models/heroes/<role>/`. Gunakan material dan tekstur sederhana; mulai dari tekstur 512–1024 px dan kurangi mesh/tekstur yang tidak terlihat dari kamera arena. Senjata disimpan terpisah di `public/models/weapons/`.
7. **Periksa pose dan transisi.** Uji idle berulang tanpa drift, serangan dari dua arah, kontak kaki dengan lantai, posisi genggaman senjata, serta transisi hit/stun/heal ke idle. Pakai origin/root yang sama untuk semua clip.

`public/models/heroes/umum/umum.glb` adalah model sumber; `public/models/heroes/umum/umum-rigged.glb` adalah hasil rig biped dengan 41 joint. `lib/combat/heroAssets.ts` menunjuk ke model rigged dan menetapkan nama clip target, tetapi file rigged belum memiliki animasi. Integrasi rendering berikutnya dapat memakai Three.js/React Three Fiber dengan `GLTFLoader` dan `AnimationMixer`; dependency dan komponen Canvas 3D belum ditambahkan pada tahap ini.

## Loop pertarungan: soal → aksi → feedback

1. Tiap ronde menampilkan satu soal dengan timer yang sudah dipakai arena.
2. Jawaban TWK/TIU yang benar menghasilkan damage; jawaban yang salah tidak menyerang dan memberi stun ke hero penjawab. Durasi mengikuti `getStunDuration`: Umum 1,5 detik, role lain 3 detik.
3. TKP memakai skor berbobot 1–5. Skor tetap memberi damage bertingkat; skor tinggi dapat mengisi energi. Jika role Daerah mendapat skor 5, ia memulihkan 8 HP.
4. Jawaban cepat, combo, dan Final Clash memperbesar damage melalui `calculateDamage` yang sudah ada. Sistem poin dan rumus damage utama tidak diduplikasi di resolver baru.
5. Energi tersimpan untuk skill/ultimate; arena saat ini memakai ultimate 4 energi, memberi 40 damage (55 saat Final Clash) dan memulihkan 15 HP.
6. Ronde berjalan sampai HP salah satu tim habis atau aturan sudden-death yang sudah ada menentukan pemenang. Mode 1v1, 2v2, dan 3v3 tetap menggunakan alur arena yang sama.

## Animasi dan efek yang dipetakan

| Pemicu | Hero penyerang | Hero sasaran / efek |
|---|---|---|
| Benar biasa | `attack` + jejak senjata | `hit` + percikan benturan |
| Cepat, combo, TKP skor 5 | `crit` + kilat/flash | `hit` + impact; screen shake singkat |
| Salah TWK/TIU | `stun` + bintang berputar | Tidak ada damage serangan |
| Daerah, TKP skor 5 | `heal` + aura hijau | +8 HP sesuai aturan sekarang |
| Ultimate | `ultimate` + charge dan hantaman emas | Damage/penyembuhan mengikuti arena sekarang |
| Umum menerima hit | clip `Hit` | Tambahkan `shield-impact` sebagai efek visual; belum mengubah hitungan damage |

`resolveQuizTurn()` mengembalikan `visualCues` untuk animator/VFX 3D, sementara `ArenaView` tetap memakai formula dan hasil gameplay yang sama. Cue tersebut adalah kontrak presentasi; renderer GLB belum dihubungkan, jadi jangan menganggap file animasi sudah tersedia.

## Prinsip implementasi berikutnya

- Gameplay tetap menjadi sumber kebenaran; renderer hanya membaca event seperti `attack`, `hit`, `stun`, `heal`, dan `ultimate`.
- Kirim event kecil (jenis event, pemain, damage, role), bukan file model atau data mesh melalui Supabase Realtime.
- Pasang senjata/tameng ke tulang tangan dengan offset yang diukur untuk model tersebut.
- Saat beralih ke 3D, pertahankan SVG sebagai fallback sampai semua role punya model dan clip yang tervalidasi.
