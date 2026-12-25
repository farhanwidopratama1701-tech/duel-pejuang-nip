# Audit UI Duel Pejuang NIP

## Cakupan

Pemeriksaan kode navigasi dan aplikasi lokal pada viewport desktop 1440 × 900 dan mobile 390 × 844. Alur yang dibuka meliputi Beranda, Belajar, Tryout CAT, Arena, Teman & Ruang, Peringkat, Jadwal, Photobooth, Panduan, dan Game Center. Pemeriksaan ini belum mencakup permainan multipemain nyata, autentikasi lengkap, seluruh hasil ujian, atau pengujian aksesibilitas formal.

## Temuan dan usulan

| Prioritas | Temuan | Pengembangan |
| --- | --- | --- |
| P0 | Beranda menyebut 85.000 soal SKD, sementara direktori menampilkan total lintas jalur dan jumlah SKD aktif berbeda. | Gunakan angka dari manifest yang sesuai cakupan. Bedakan soal aktif, perlu verifikasi, dan total lintas modul. |
| P0 | Proses impor menggunakan skrip dan staging. Pengguna UI belum memiliki layar khusus untuk melihat perjalanan setiap PDF sampai penerbitan. | Rancang konsol pengelolaan soal dengan riwayat impor, pratinjau, alasan penahanan, pemeriksaan, dan penerbitan terpilih. Ini fitur baru yang diusulkan. |
| P0 | Status soal aktif dan perlu verifikasi tersebar di bank soal. | Tampilkan ringkasan status per sumber, jejak halaman PDF, dan tautan ke antrean pemeriksaan. Pertahankan pemisahan soal yang belum terverifikasi dari tryout. |
| P1 | Pada mobile judul Beranda terpotong dan tombol musik/kalkulator mengambang di atas konten. | Sediakan header adaptif, ruang aman untuk navigasi bawah, serta menu alat yang dapat dibuka. |
| P1 | Navigasi desktop menampilkan banyak fitur dengan bobot visual serupa. | Kelompokkan Belajar, Tryout, dan Arena sebagai tujuan utama. Tempatkan komunitas dan alat pendukung dalam kelompok yang jelas. |
| P1 | Banyak ukuran teks kecil dan chip berdesakan pada halaman belajar/tryout. | Perbesar teks utama, rapikan hierarki, sediakan filter yang dapat dilipat dan target sentuh yang nyaman. |
| P1 | Pemilihan sumber dan paket tryout perlu menunjukkan ketersediaan serta aturan pengisian kuota. | Tampilkan jumlah aktual per kategori, batas sumber, dan ringkasan komposisi sebelum mulai. |
| P2 | Tampilan Arena, Belajar, dan Ruang memakai pola kartu dan aksen yang bervariasi. | Satukan token warna, tombol, status, form, dan pola navigasi. Pertahankan karakter game melalui ilustrasi dan aksen khusus Arena. |
| P2 | Pengaturan musik, mikrofon, kalkulator, dan fitur sosial bersaing dengan kegiatan utama. | Letakkan alat dalam panel yang dapat dibuka, dengan status aktif yang jelas. Saat ujian prioritaskan soal dan timer. |

## Urutan pengerjaan

1. Definisikan sistem desain dan navigasi responsif.
2. Rancang konsol pemasukan soal dan alur pemeriksaan sebagai prototipe.
3. Rancang layar inti Belajar, bank soal, Tryout, dan hasil/pembahasan.
4. Lengkapi Arena, ruang kolaborasi, serta fitur pendukung.
5. Uji prototipe pada mobile dan desktop, termasuk kondisi kosong, gagal, offline, dan teks soal panjang.

## Batasan

Audit ini berupa rekomendasi desain. Tidak ada perubahan UI aplikasi atau penerapan fitur admin dalam audit ini. Angka bank dapat berubah dan harus diambil dari data aktual. Jadwal seleksi dan klaim resmi memerlukan verifikasi sumber sebelum ditampilkan sebagai fakta.
