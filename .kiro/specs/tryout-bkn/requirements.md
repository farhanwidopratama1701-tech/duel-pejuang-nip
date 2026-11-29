# Requirements: Fitur Tryout BKN — Duel Pejuang NIP

## Overview
Tambahan fitur simulasi ujian CAT SKD BKN di dalam aplikasi Duel Pejuang NIP.
Fitur ini berdiri sendiri dari mode Duel, memiliki sistem poin terpisah, dan
mendukung mode solo maupun room bareng (multiplayer sinkron).

---

## 1. Simulasi Ujian (Sesuai Standar BKN)

### 1.1 Komposisi Soal
- [ ] Setiap sesi terdiri dari **110 soal**: 35 TWK + 35 TIU + 40 TKP
- [ ] Soal diambil **acak** dari pool database Supabase
- [ ] Setiap user memiliki **histori soal yang sudah pernah keluar** — soal tidak boleh terulang pada sesi berikutnya selama masih ada soal yang belum pernah dikerjakan
- [ ] Jika pool soal habis (semua sudah pernah keluar), histori direset otomatis dan dimulai dari awal

### 1.2 Timer
- [ ] **100 menit** (6.000 detik) untuk 110 soal dalam satu sesi
- [ ] Timer berjalan mundur **satu untuk seluruh sesi** (bukan per soal)
- [ ] Ketika waktu habis, ujian otomatis disubmit dengan jawaban yang sudah diisi
- [ ] Timer ditampilkan sebagai countdown digital + progress bar visual

### 1.3 Navigasi Soal
- [ ] Pemain bisa **loncat bebas** ke nomor soal mana pun kapan saja
- [ ] Panel nomor soal (grid 1–110) selalu terlihat atau bisa dibuka via tombol
- [ ] Warna indikator nomor soal:
  - **Abu-abu** = belum dijawab
  - **Hijau** = sudah dijawab
  - **Kuning/Oranye** = ditandai ragu-ragu
- [ ] Tombol **Sebelumnya** dan **Selanjutnya** untuk navigasi urut

### 1.4 Fitur Tandai Soal
- [ ] Tombol **"Ragu-ragu"** di tiap soal untuk menandai soal yang ingin ditinjau ulang
- [ ] Soal yang ditandai tampil dengan warna kuning di panel nomor
- [ ] Pemain bisa membatalkan tanda ragu-ragu
- [ ] Di akhir sebelum submit, tampil **ringkasan**: berapa soal dijawab, belum dijawab, dan ragu-ragu

### 1.5 Submit & Konfirmasi
- [ ] Tombol **"Selesai & Kirim"** tersedia kapan saja
- [ ] Sebelum submit tampil **modal konfirmasi** dengan ringkasan:
  - Jumlah soal dijawab
  - Jumlah soal belum dijawab
  - Jumlah soal ragu-ragu
- [ ] Setelah konfirmasi, jawaban dikunci dan hasil dihitung

---

## 2. Penilaian & Hasil

### 2.1 Sistem Skor BKN
- [ ] **TWK & TIU**: Benar = +5 poin, Salah/kosong = 0 poin
- [ ] **TKP**: Setiap pilihan memiliki bobot skor 1–5 (tidak ada jawaban salah, selalu dapat poin)
- [ ] Skor maksimal: TWK 175 + TIU 175 + TKP 200 = **total 550**
- [ ] Passing Grade SKD 2024/2025:
  - TWK ≥ 65
  - TIU ≥ 80
  - TKP ≥ 166

### 2.2 Halaman Hasil
- [ ] Tampilkan skor per pilar (TWK, TIU, TKP) + total
- [ ] Indikator **LULUS / TIDAK LULUS** per pilar dibanding passing grade
- [ ] Persentase jawaban benar per pilar
- [ ] Grafik/chart sederhana skor vs passing grade
- [ ] Simpan riwayat sesi ke Supabase (nickname, tanggal, skor per pilar, total)

### 2.3 Pembahasan
- [ ] Setelah hasil keluar, pemain bisa buka **pembahasan tiap soal**
- [ ] Tampilkan: nomor soal, pertanyaan, pilihan, jawaban benar (atau skor TKP), penjelasan
- [ ] Filter pembahasan: semua / hanya yang salah / hanya yang ragu-ragu

---

## 3. Poin Tryout (Terpisah dari Poin Duel)

### 3.1 Sistem Poin Tryout
- [ ] **Poin Tryout** tersimpan di Supabase, terpisah dari `rankPoints` mode Duel
- [ ] Poin dihitung dari: `total_skor / 550 × 100` (skala 0–100)
- [ ] Riwayat sesi (maks. 10 sesi terakhir) tersimpan per user
- [ ] Grafik progres skor dari sesi ke sesi tersedia di profil

### 3.2 Leaderboard Tryout
- [ ] Leaderboard khusus Tryout berdasarkan skor tertinggi dari seluruh sesi
- [ ] Tampil di halaman Leaderboard (tab terpisah dari Leaderboard Duel)

---

## 4. Pool Soal & Manajemen Database

### 4.1 Sumber Soal
- [ ] Soal disimpan di **tabel Supabase `questions`** (bukan file lokal)
- [ ] Format soal universal: `{ id, kategori, subkategori, pertanyaan, pilihan_a..e, jawaban, pembahasan, tkp_scores }`
- [ ] Soal yang sudah ada di `data/questions.json` dan `soal-gabungan.json` di-migrate ke Supabase
- [ ] Target awal: **1.145 soal** dari soal-gabungan.json yang sudah dibuat
- [ ] Sistem bisa menampung **puluhan ribu soal** (tidak ada batas hard)

### 4.2 Histori Soal Per User
- [ ] Tabel `user_question_history`: simpan `(user_id, question_id, appeared_at)`
- [ ] Setiap sesi, sistem query soal yang **belum pernah muncul** untuk user tersebut
- [ ] `user_id` = kombinasi `nickname + device_fingerprint` (tanpa login resmi)

---

## 5. Mode Room Tryout Bareng (Multiplayer Sinkron)

### 5.1 Alur Room
- [ ] Di menu Tryout, ada tombol **"Tryout Sendiri"** dan **"Tryout Bareng"**
- [ ] **Buat Room**: host mendapat kode 6 karakter (mis: `TRY-X7K`), bisa set maks peserta (2–50)
- [ ] **Gabung Room**: masukkan kode → masuk ruang tunggu
- [ ] Ruang tunggu menampilkan: daftar peserta yang sudah ready, status masing-masing
- [ ] Host bisa **kick** peserta jika perlu
- [ ] Tombol **"Siap"** per peserta — ujian mulai **ketika semua peserta klik Siap**
- [ ] Host bisa mulai paksa setelah semua ready

### 5.2 Selama Ujian Bareng
- [ ] Semua peserta mendapat **set soal yang sama** (soal dipilih oleh host, dikirim via Supabase Broadcast)
- [ ] Timer berjalan **sinkron** — dimulai bersamaan saat host mulai
- [ ] Pemain bisa lihat **progress peserta lain** secara real-time (berapa soal sudah dijawab, bukan jawaban)
- [ ] Tidak bisa melihat jawaban peserta lain selama ujian berlangsung

### 5.3 Hasil Bareng
- [ ] Ujian selesai ketika: **semua peserta submit** ATAU **waktu habis**
- [ ] Setelah semua selesai, tampil **leaderboard sesi** dengan ranking peserta berdasarkan skor
- [ ] Setiap peserta tetap bisa buka pembahasan soal masing-masing
- [ ] Hasil sesi disimpan ke Supabase

### 5.4 Supabase Realtime untuk Room Tryout
- [ ] Channel: `tryout-room-[KODE]`
- [ ] Events:
  - `participant_joined` — peserta baru masuk
  - `participant_ready` — peserta klik siap
  - `exam_start` — host mulai ujian (dengan payload soal + timestamp mulai)
  - `participant_progress` — update jumlah soal dijawab (bukan isi jawaban)
  - `participant_submitted` — peserta submit
  - `all_submitted` — semua selesai, trigger tampil hasil
  - `result_reveal` — host broadcast hasil semua peserta

---

## 6. UI & Animasi

### 6.1 Halaman Menu Tryout
- [ ] Tombol "Tryout BKN" di Main Menu (tambahan di samping tombol Mulai Bertanding)
- [ ] Halaman Tryout menampilkan: statistik sesi terakhir, riwayat 5 sesi, tombol mulai

### 6.2 Halaman Ujian
- [ ] Layout: Header (timer + progress) | Konten soal + pilihan | Footer (navigasi + panel nomor)
- [ ] Animasi transisi soal: slide horizontal
- [ ] Timer berubah warna merah + animasi pulse ketika < 10 menit tersisa
- [ ] Neo-brutalism konsisten dengan gaya aplikasi existing

### 6.3 Halaman Hasil & Pembahasan
- [ ] Animasi count-up pada angka skor
- [ ] Konfeti jika semua pilar lulus passing grade
- [ ] Grafik skor vs passing grade (bar chart CSS murni atau minimal library)

---

## 7. Non-Functional

- [ ] Performa: loading soal pertama < 2 detik
- [ ] Offline fallback: jika Supabase tidak tersedia, gunakan soal dari `data/questions.json` lokal
- [ ] Supabase belum dikonfigurasi → banner warning, mode solo tetap bisa jalan dengan soal lokal
- [ ] Mobile-first, responsif hingga layar 320px
