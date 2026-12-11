# Laporan Audit UI/UX — Duel Pejuang NIP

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
