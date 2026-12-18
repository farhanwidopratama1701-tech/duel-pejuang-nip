# Audit Live UI/UX — Duel Pejuang NIP

**Tanggal:** 18 Desember 2026 (WIB)<br>
**Production:** https://duel-pejuang-nip.vercel.app/<br>
**Preview lokal yang dibagikan:** http://localhost:3001/<br>
**Cakupan:** Tampilan desktop dan mobile, aplikasi interaktif, halaman publik, responsivitas dasar, dan error browser yang dapat diamati.

## Ringkasan Eksekutif

Tidak ditemukan bug P0/P1 atau kegagalan runtime yang terkonfirmasi pada alur production yang diperiksa. Alur baca dan navigasi utama bekerja, halaman publik yang diuji merespons HTTP 200, dan halaman beranda tidak menunjukkan overflow horizontal pada viewport 320, 390, maupun 1280 piksel.

Temuan konten P2 sudah diklarifikasi melalui verifikasi bank dan pembaruan copy, sedangkan isolasi server E2E sudah diperbaiki. Peringatan preload font yang pernah terlihat tidak muncul pada pemeriksaan production ulang; belum ada dasar untuk mengubah konfigurasi font atau melakukan redesign besar.

| ID | Prioritas | Temuan |
|---|---|---|
| LIVE-01 | P2 (diklarifikasi) | Copy belum membedakan bank sumber TKP dan paket aktif |
| LIVE-02 | P3 (tidak terulang) | Peringatan preload font lama tidak muncul pada pemeriksaan ulang |
| ENV-01 | Lingkungan lokal | Prefetch beberapa route pada `localhost:3001` gagal dengan `ERR_CONNECTION_REFUSED`; bukan error production |
| MAINT-01 | Ditangani | Playwright kini memulai server production baru dan menghindari reuse server lama |

## Hasil Audit Langsung

### Cakupan yang diuji

- Beranda dan intro aplikasi.
- Ruang Belajar, koleksi CPNS by Yudi, Model Baru, serta membuka preview soal dan pembahasannya.
- Game Center (daftar mode saja; tidak memulai permainan).
- Arena Mabar, pergantian mode 1v1 ke 3v3, dan keadaan room kosong.
- Menu Tryout, paket Full/Mini/per-pilar, serta halaman Tryout Bareng tanpa membuat room.
- Leaderboard dan identitas profil secara baca-saja.
- Wall Pejuang dan keadaan kosong tanpa memulai upload.
- Halaman publik `/latihan-soal`, `/latihan-soal/twk`, `/latihan-soal/tiu`, `/latihan-soal/tkp`, `/materi`, `/panduan`, dan `/tryout-cat-cpns`.

Pergantian mode Mabar 3v3 memperbarui tombol menjadi `MAIN CEPAT (3v3)` dan `BUAT ROOM TRIO 3V3`. Menu Tryout menampilkan Mini 37 soal/35 menit, konsisten dengan FAQ publik yang diperiksa. Halaman room dan Wall menampilkan keadaan kosong yang informatif. Tidak ada room dibuat, tryout/duel dimulai, foto diunggah, profil disimpan, atau skor dikirim.

Pada pemeriksaan awal dan navigasi yang dicoba di production, tidak ada error console/request yang terkonfirmasi. Halaman publik yang diuji merespons HTTP 200. Ini bukan uji menyeluruh atas autentikasi, penyimpanan progres, transaksi room, mic/audio, atau pengiriman hasil.

### LIVE-01 — Label bank sumber dan paket aktif TKP belum jelas

**Prioritas:** P2 — kepercayaan pengguna dan akurasi informasi. **Status:** diklarifikasi di copy publik.

**Verifikasi lanjutan:**

- Strict validator menghitung 2.035 soal TKP pada bank sumber `data/questions.json`.
- `scripts/packs/build-all-packs.mjs` membangun paket aktif hingga 5.000 soal per modul; manifest mencatat 85.000 soal pada 17 modul.
- `npm run validate:questions` lulus dalam strict mode, termasuk pemeriksaan ID dan stem duplikat lintas shard.
- Sebelumnya `/panduan` menyebut angka sumber tanpa label, sedangkan direktori menampilkan jumlah paket aktif. Deskripsi Schema.org global di `app/layout.tsx` juga menyebut 5.000 tanpa konteks modul.

Angka 2.035 adalah jumlah soal sumber TKP; angka 5.000 adalah jumlah soal dalam paket TKP aktif setelah generator melengkapinya. Keduanya mengukur lapisan data yang berbeda, bukan jumlah yang saling bertentangan. Copy panduan kini menjelaskan perbedaan tersebut, dan metadata global menyebut total 85.000 soal dalam 17 modul.

**Tindak lanjut:** pertahankan label berbeda untuk jumlah bank sumber dan paket aktif. Saat angka katalog berubah, perbarui copy dari manifest/validator agar metadata, panduan, dan direktori tetap sejalan.

### LIVE-02 — Peringatan preload font tidak terulang pada pemeriksaan ulang

**Prioritas:** P3 — catatan performa, bukan kegagalan tampilan.

Audit awal mencatat peringatan preload untuk dua resource `.woff2`. Pada kunjungan production ulang, peringatan tersebut tidak muncul; kedua font dipreload dan resource berhasil dimuat. Keduanya memang dipakai oleh tampilan global (Nunito untuk teks, Outfit untuk judul), jadi konfigurasi font tidak diubah tanpa reproduksi.

### ENV-01 — Preview localhost menolak prefetch

Saat menggunakan halaman yang dibagikan di `http://localhost:3001/`, browser melaporkan `ERR_CONNECTION_REFUSED` untuk prefetch route `/latihan-soal`, `/materi`, `/panduan`, dan `/tryout-cat-cpns`. Production Vercel tidak menunjukkan kegagalan serupa pada route yang diuji. Ini tampak sebagai masalah server/preview lokal yang tidak menerima koneksi, bukan bukti bahwa route production rusak. Preview lokal perlu dijalankan ulang sebelum dipakai untuk validasi.

## Pemeliharaan Besar yang Disarankan

1. **Satu sumber kebenaran untuk angka dan klaim produk.** Sentralisasikan jumlah soal, modul, durasi, passing grade, dan label “unik” agar aplikasi, direktori, artikel, metadata SEO, dan FAQ tidak menyimpang.
2. **Pemuatan berbasis route untuk aset berat.** Satu kunjungan dengan browser Chromium baru (cache browser kosong) mencatat DCL sekitar 341 ms, load event 890 ms, transfer JavaScript sekitar 469 KB, font sekitar 72 KB, dan tidak ada request gagal. Chunk JavaScript terbesar yang terukur sekitar 188 KB. Ini hanya satu sampel, bukan Core Web Vitals atau ukuran cold-cache CDN; belum ada bukti yang cukup untuk memecah bundle atau menunda aset. Jadikan angka ini baseline dan ukur beberapa kali/perangkat sebelum optimasi.
3. **Server E2E yang deterministik.** `playwright.config.ts` kini memakai `reuseExistingServer: false`, sehingga tes selalu memulai proses `next start` sendiri dan tidak tersambung diam-diam ke server lama. Tes memakai hasil build lokal; CI membangun aplikasi sebelum menjalankan E2E. Port 3100 yang sedang terpakai akan menghasilkan kegagalan startup yang jelas.

## Hal yang Berjalan Baik

- Aksi utama Belajar dan Tryout mudah ditemukan dari beranda.
- Model Baru/Lama CPNS by Yudi dibedakan dan menunjukkan total 519/89 soal pada production yang dilihat.
- Kartu soal menyediakan filter topik, pencarian, bookmark, pagination, dan pembahasan saat kartu dibuka.
- Mode 3v3 mengubah CTA Mabar sesuai pilihan.
- Menu Tryout menjelaskan paket, jumlah soal, durasi, ambang batas, dan room terpisah.
- Empty state Wall dan room menjelaskan apa yang belum tersedia dan tindakan berikutnya.
- Pemeriksaan dasar DOM beranda: satu H1 terlihat, tombol punya nama aksesibel, gambar memiliki atribut alt, dan tidak ada input tanpa label.
- Tidak ada overflow horizontal terukur pada halaman yang diuji di viewport 320/390 piksel; halaman utama desktop juga tidak overflow pada 1280 piksel.

## Prioritas Tindak Lanjut

- **P2 — diklarifikasi:** bank sumber TKP 2.035 soal dibedakan dari paket TKP aktif 5.000 soal; verifikasi strict lulus.
- **P2 teknis — ditangani:** Playwright selalu memulai server production baru; jika port sedang dipakai, tes gagal dengan jelas alih-alih memakai server stale.
- **P3 — tidak terulang pada pemeriksaan ulang:** browser memuat kedua font preload tanpa peringatan. Jangan ubah preload tanpa reproduksi.
- **Eksplorasi performa:** ukur cold load dan pecah pemuatan 3D/shard jika metrik mengonfirmasi manfaat.

Tindak lanjut audit memperjelas jumlah bank sumber dan paket aktif TKP pada panduan serta metadata global. Perubahan kerja yang sudah ada pada file lain tidak disentuh.

## Batasan Audit

Pemeriksaan ini adalah audit UI/UX langsung dan non-destruktif, bukan sertifikasi bebas bug. Alur yang dapat mengubah data sengaja tidak dijalankan: tryout sampai submit, duel sampai menyimpan skor, membuat/bergabung room, upload foto, menyimpan profil, serta menguji mic/audio pada perangkat fisik. Keyboard-only, screen reader, seluruh browser/perangkat, dan performa cold-cache juga belum diuji. Jumlah bank sumber dan paket aktif TKP sudah diverifikasi terpisah melalui validator dan manifest.

---

## Riwayat Audit: 12 Desember 2026

**Tanggal:** 12 Desember 2026 (WIB)
**Aplikasi:** https://duel-pejuang-nip.vercel.app/
**Jenis audit:** Pemeriksaan UI/UX langsung pada aplikasi publik

## Ringkasan

Audit mencakup beranda, pengaturan profil, Mabar, direktori belajar, Tryout, leaderboard, Wall Foto, Rapor Topik, serta halaman publik materi dan panduan. Ditemukan **2 inkonsistensi fungsional/konten berprioritas P2**, **1 rekomendasi UX P3**, dan **1 catatan teknis P3**. Tidak ada bug P0/P1 yang terkonfirmasi pada alur yang diperiksa.

| ID | Prioritas | Temuan |
|---|---|---|
| BUG-01 | P2 | Pencarian modul tidak menemukan singkatan TIU yang dicantumkan sebagai kata kunci |
| CONTENT-01 | P2 | Jumlah soal paket Mini berbeda antara halaman Tryout dan halaman publik |
| UX-01 | P3 | Konten utama direktori belajar berada cukup jauh di bawah panel-panel awal |
| TECH-01 | P3 | Browser melaporkan font yang dipreload tetapi tidak digunakan segera |

## Status perbaikan

- **BUG-01 — diperbaiki di kode:** pencarian direktori kini mencocokkan judul, deskripsi, slug, kategori, dan nama grup; `TIU`, `TWK`, dan `TKP` mendapat tes regresi.
- **CONTENT-01 — diperbaiki di kode:** FAQ publik mengambil jumlah soal Mini langsung dari konfigurasi `TRYOUT_MODE_INFO`, bukan angka yang ditulis terpisah. Tes juga memastikan konfigurasi Mini sejalan dengan jumlah soal yang dipilih.
- **UX-01 — diperbaiki di kode:** panel paket offline kini bisa dibuka saat diperlukan, Smart Drill dibuat lebih ringkas, dan tes E2E memeriksa judul modul pertama terlihat di atas navigasi bawah serta keadaan panel tutup/buka.
- **TECH-01 — belum diubah:** peringatan preload font masih berupa catatan performa, bukan bug UI yang terkonfirmasi.

## Temuan

### BUG-01 — Pencarian modul gagal menemukan singkatan TIU

**Prioritas:** P2 — memperbaiki fungsi pencarian
**Dampak:** Pengguna yang mencari menggunakan singkatan resmi dapat mengira modul tidak tersedia.

**Langkah reproduksi**
1. Buka **Belajar** dari navigasi utama.
2. Ketik `TIU` pada kolom pencarian modul.
3. Hasil menampilkan **“Tidak ada modul yang cocok dengan pencarian ‘TIU’”**, meskipun modul **Tes Intelegensi Umum** tersedia di direktori.
4. Ganti pencarian menjadi `Tes Intelegensi Umum`; modul tampil.

Placeholder kolom pencarian secara eksplisit mencantumkan `TIU`, `TWK`, dan `TKP`, sehingga pencarian berdasarkan singkatan seharusnya didukung. Dalam audit ini, `TIU` diuji langsung; perilaku singkatan lain belum diuji satu per satu.

**Saran perbaikan**
- Tambahkan kata kunci/sinonim pada indeks pencarian modul, setidaknya `TIU`, `TWK`, dan `TKP`.
- Pertahankan dukungan pencarian nama lengkap dan kata kunci lain seperti `PPPK`, `Kedinasan`, dan `Psikotes`.
- Jika tidak ada hasil, sediakan cara cepat menghapus pencarian atau kembali ke semua modul.

**Kriteria selesai**
- `TIU` menemukan Tes Intelegensi Umum; `TWK` dan `TKP` menemukan modul masing-masing.
- Pencarian nama lengkap tetap berfungsi dan keadaan kosong tetap informatif.

### CONTENT-01 — Jumlah soal paket Mini tidak konsisten

**Prioritas:** P2 — selaraskan informasi sebelum pengguna memulai ujian
**Dampak:** Pengguna bisa salah memperkirakan durasi dan beban latihan.

**Bukti**
- Menu **Tryout** pada aplikasi menampilkan paket **Mini (37), 35 menit**.
- FAQ pada halaman publik [`/tryout-cat-cpns`](https://duel-pejuang-nip.vercel.app/tryout-cat-cpns) menyebut **Mini Tryout 30 soal**.

Audit ini mengonfirmasi perbedaan salinan UI; jumlah soal yang benar-benar dimulai belum diuji karena memulai ujian akan membuat sesi.

**Saran perbaikan**
- Tentukan jumlah paket Mini yang benar pada konfigurasi produk.
- Gunakan nilai yang sama di menu interaktif, halaman publik, metadata/FAQ, dan durasi yang ditampilkan.

**Kriteria selesai**
- Jumlah soal dan durasi paket Mini sama di seluruh permukaan UI dan sesuai dengan sesi yang benar-benar dijalankan.

### UX-01 — Pilihan modul pertama terdorong ke bawah di direktori belajar

**Prioritas:** P3 — penyempurnaan pemindaian konten mobile
**Dampak:** Pengguna perlu melewati beberapa panel sebelum melihat daftar modul.

Pada tangkapan layar tampilan mobile, bagian awal direktori menampilkan judul dan status, pencarian, beberapa filter, panel cache offline, serta Smart Drill sebelum kartu modul pertama terlihat. Panel-panel itu berguna, tetapi membuat tugas utama—memilih materi—kurang menonjol di layar awal.

**Saran perbaikan**
- Padatkan header/status dan pertimbangkan menjadikan panel offline sebagai informasi ringkas yang bisa diperluas.
- Pertahankan kolom pencarian mudah ditemukan, tetapi tampilkan awal daftar modul lebih cepat.
- Uji ulang pada beberapa lebar dan tinggi layar ponsel.

### TECH-01 — Peringatan preload font berulang di console

**Prioritas:** P3 — verifikasi optimasi pemuatan
**Bukti:** Saat beberapa halaman dibuka, console browser berulang kali memberi peringatan bahwa dua resource font `.woff2` dipreload tetapi tidak digunakan dalam beberapa detik setelah halaman dimuat.

Tidak terlihat kegagalan font pada tampilan yang diperiksa. Tinjau deklarasi preload dan pastikan hanya font yang diperlukan untuk tampilan awal yang dipreload. Ini merupakan catatan performa, bukan bug UI yang terkonfirmasi.

## Hal yang berjalan baik

- **Atur Nickname dan Role** membuka dialog profil khusus, bukan mengarahkan pengguna ke Arena Mabar. Dialog menjelaskan aturan nickname, role, dan status sesi tamu.
- Perubahan mode Mabar ke **3v3** memperbarui label CTA menjadi **MAIN CEPAT (3v3)** dan **BUAT ROOM TRIO 3V3**.
- Leaderboard memisahkan tab **Arena Rank** dan **Skor Tryout**, menyediakan filter **Pemain/Bot/Contoh**, serta menjelaskan bahwa profil tamu terikat ke perangkat.
- Wall Foto memiliki keadaan kosong dan CTA yang jelas.
- Halaman publik menyediakan navigasi utama dan tautan lanjut ke latihan, materi, tryout, dan aplikasi.

## Pembaruan terhadap laporan audit sebelumnya

Temuan berikut dari laporan terdahulu **tidak terulang pada pemeriksaan kali ini**:

- Tombol **Atur Nickname** sekarang membuka dialog pengaturan profil.
- Avatar profil menampilkan ikon pengguna, bukan placeholder `??`.
- Profil **Pejuang Tamu** menjelaskan bahwa RP terikat ke sesi/perangkat; leaderboard juga menjelaskan syarat nickname untuk masuk peringkat global. Perbedaan dengan entri pemain lain tidak cukup untuk menyimpulkan adanya bug data.

## Cakupan dan batas pemeriksaan

Pemeriksaan dilakukan langsung pada situs publik, termasuk tampilan mobile yang diamati melalui screenshot browser. Alur baca/navigasi dan pencarian diuji; saya tidak memulai tryout/duel, membuat atau bergabung room, mengirim jawaban, mengunggah foto, atau mengubah profil karena tindakan itu dapat mengubah sesi atau data.

Audit ini belum memverifikasi:

- alur ujian/duel sampai hasil akhir dan penyimpanan skor;
- perilaku realtime room, upload foto, serta pemutaran audio pada perangkat fisik;
- seluruh ukuran layar, orientasi landscape, keyboard-only, dan pembaca layar.

Karena itu, hasil ini adalah audit UI/UX berbasis alur aman yang teramati, bukan jaminan bahwa seluruh fitur dan perangkat bebas bug.
