# Prompt Google Stitch — Duel Pejuang NIP

Salin arahan berikut ke Stitch. Desain 100 layar secara bertahap agar hasilnya konsisten.

---

Rancang aplikasi web responsif bernama **Duel Pejuang NIP**, platform persiapan CPNS Indonesia yang menggabungkan pembelajaran terstruktur, simulasi CAT, duel kompetitif, dan ruang belajar bersama.

Buat rancangan antarlayar yang konsisten dan purwarupa yang bisa diklik. Gunakan bahasa Indonesia untuk seluruh teks antarmuka. Siapkan tampilan desktop 1440 piksel, mobile 390 piksel, dan penyesuaian tablet. Pengguna utama adalah pejuang CPNS yang belajar setiap hari melalui ponsel dan laptop. Tampilannya harus fokus, modern, ramah, dan energik. Gaya visual utama adalah **Neo-brutalism**.

## Sistem visual Neo-brutalism

Gunakan garis tepi hitam atau biru tua yang tegas, bayangan keras bergeser tanpa efek kabur, blok warna rata, tipografi kuat, dan tata letak geometris. Tombol, kartu, kolom isian, dan tab aktif memiliki kesan seperti poster cetak. Gunakan garis tepi 2–3 piksel dan bayangan keras 4–6 piksel untuk kartu interaktif utama dan tombol aksi utama. Saat ditekan, tombol bergeser mendekati bayangannya. Gunakan sudut persegi atau sedikit membulat, sekitar 4–10 piksel. Hindari panel kaca, bayangan kabur, bentuk pil berlebihan, dan gradasi yang tidak diperlukan.

Gunakan latar putih hangat #FFF8E7, warna teks #172033, biru elektrik #2966FF, kuning cerah #FFD447, koral #FF765F, dan mint #75DDB0. Terapkan warna secara konsisten. Biru untuk aksi utama, kuning untuk informasi penting, mint untuk keberhasilan, dan koral untuk peringatan atau aksen permainan. Gunakan merah disertai teks dan ikon untuk kesalahan. Area membaca tetap putih atau putih hangat dengan kontras yang jelas. Setiap status harus memiliki label selain warna.

Pilih huruf tanpa kait geometris tebal untuk judul dan huruf yang mudah dibaca untuk isi. Beri jarak yang lapang, rata kiri untuk paragraf, ukuran teks isi minimal 16 piksel di ponsel, fokus papan ketik yang terlihat, dan area sentuh minimal 44 piksel. Gunakan blok warna paling kuat pada judul halaman, aksi utama, dan layar permainan. Untuk soal panjang serta pembahasan, gunakan kartu putih dengan garis tepi tipis dan jarak antarbaris nyaman. Pastikan rumus serta gambar terbaca.

Pada desktop, gunakan bilah samping kiri dengan nama produk dan kelompok navigasi. Tujuan utama meliputi Beranda, Belajar, Tryout CAT, dan Arena. Kelompokkan Game Center, Peringkat, Jadwal CPNS, Teman & Ruang, Photobooth, dan Panduan sebagai tujuan pendukung. Pada ponsel gunakan navigasi bawah untuk Beranda, Belajar, Tryout, Arena, dan Lainnya. Judul harus terbaca utuh. Tempatkan alat musik, mikrofon, dan kalkulator dalam menu alat yang ringkas agar tidak menutupi soal atau navigasi. Sisakan ruang aman di tepi layar. Saat ujian, utamakan tampilan yang tenang dan fokus.

Bangun ciri khas melalui motif geometris sederhana, angka besar, ikon bergaris tepi, dan ilustrasi pahlawan bergaya datar. Arena dan Boss Raid boleh memakai komposisi seperti komik dengan bilah HP yang jelas. Sediakan pilihan pengurangan animasi dan mode ringan.

## Kelompok A — Beranda dan akun

1. **Beranda**. Tampilkan sapaan ringkas, aksi utama “Lanjut Belajar”, serta “Mulai Tryout” dan “Duel Arena”. Sertakan target belajar hari ini, rentetan hari belajar, akurasi terbaru, peringkat, misi harian, dan ilustrasi pahlawan. Gunakan jumlah aktual dari data. Bedakan soal SKD aktif dan katalog CASN yang lebih luas. Siapkan keadaan pengguna baru dan pengguna yang kembali.
2. **Profil & Akun**. Tampilkan nama panggilan, formasi Umum/Cumlaude/Daerah, peran, peringkat, dan progres. Sertakan keadaan tamu dan akun tertaut, masuk dan daftar dengan ID serta PIN, validasi isian, status sinkronisasi, dan konfirmasi tindakan penting. Sediakan pengaturan suara, tampilan, pengurangan animasi, dan mode 3D ringan.

## Kelompok B — Belajar dan bank soal

3. **Direktori Belajar**. Tampilkan kartu sumber yang bisa dicari untuk CPNS by Yudi dan Sahatu TIU, TWK, TKP. Jalur CASN lain ditampilkan terpisah bila tersedia. Tampilkan kategori, sumber, jumlah aktual, soal tersimpan, dan antrean pengulangan. Kelompokkan navigasi sumber dan modul. Jelaskan status aktif dan perlu verifikasi.
4. **Bank Soal**. Sediakan filter sumber, kategori TWK/TIU/TKP, subtopik, model, dan kata kunci. Tampilkan 15 kartu per halaman dengan jumlah hasil serta tombol sebelumnya dan berikutnya. Setiap kartu memuat ID, kategori, sumber, dan soal yang dapat dibuka. Tampilkan opsi A–E, rumus, dan gambar figural dengan jelas. Untuk soal aktif, tampilkan kunci dan pembahasan setelah pengguna menjawab. Sertakan penanda dan aksi “Latih dari filter”. Tab “Perlu verifikasi” menampilkan alasan, halaman sumber, dan pratinjau baca saja. Soal tertahan tidak masuk latihan atau penilaian. Rancang keadaan memuat, kosong, gagal, dan luring.
5. **Detail Materi**. Tampilkan ringkasan topik, tujuan belajar, bagian bacaan, rujukan sumber, modul terkait, dan “Latihan 10 Soal”. Rumus panjang dan gambar harus terbaca. Sertakan aksi melanjutkan bacaan dan keadaan kosong.
6. **Latihan & Pembahasan**. Tampilkan satu soal aktif, progres, pilihan jawaban, pembahasan, penanda, serta navigasi sebelumnya dan berikutnya. Ringkasan hasil mengarah ke pembahasan berhalaman. Sertakan antrean soal salah dan laporan penguasaan topik dengan saran latihan.

## Kelompok C — Ujian CAT

7. **Pilih Paket Tryout**. Buat tab SKD CPNS, PPPK, Kedinasan, serta SKB & Psikotes. Paket SKD meliputi Full 110 soal dalam 100 menit, Mini 37 soal dalam 35 menit, TWK 30, TIU 35, dan TKP 45. Sumber dapat dipilih per kategori. Tampilkan ketersediaan dan jelaskan pengisian sisa kuota dari kategori yang sama. Tampilkan komposisi serta durasi sebelum mulai. Sertakan ujian mandiri, ujian bersama, dan keadaan Tryout Akbar terjadwal.
8. **Konfirmasi Mulai**. Ringkas paket, pilihan sumber, durasi, aturan, dan koneksi. Beri label jelas pada tombol mulai dan sediakan pembatalan.
9. **Ujian CAT**. Tampilkan satu soal per layar, area baca lebar, opsi, sisa waktu, nomor soal, dan kisi nomor yang dapat dilipat. Bedakan soal terjawab, belum dijawab, dan ditandai. Pada ponsel, tombol sebelumnya dan berikutnya tetap mudah dijangkau. Sertakan penandaan, konfirmasi pengumpulan, dan keadaan waktu habis. Kunci serta pembahasan tidak muncul selama ujian.
10. **Hasil Tryout**. Tampilkan skor total dan rincian TWK/TIU/TKP, perbandingan ambang batas bila berlaku, jumlah benar/salah/kosong, serta waktu. Sertakan wawasan per topik, pembahasan per soal, dan aksi mengulang. Pembahasan memakai halaman bertahap. Tampilkan peringkat peserta untuk ujian bersama.

## Kelompok D — Arena dan permainan

11. **Lobi Arena**. Atur 1v1, 2v2, 3v3, fokus materi, waktu per soal, serta pilihan bot atau ruang daring. Tampilkan peran dan HP terpilih, nama panggilan, pembuatan dan penggabungan ruang dengan kode, daftar ruang tersedia, dan pencocokan cepat. Bedakan tingkat kepentingan setiap aksi.
12. **Ruang Tunggu**. Tampilkan kode ruang dengan tombol salin, slot tim, kesiapan, undangan, kendali pembawa acara, dan status koneksi.
13. **Duel Berlangsung**. Buat panggung dramatis dengan HP, timer, soal, jawaban, status tim, dan kendali kemampuan. Tampilkan umpan balik benar/salah dan alternatif dengan animasi minimal. Sertakan keadaan menyambung ulang, lawan keluar, babak penentuan, dan hasil.
14. **Game Center**. Buat kartu Sprint, Survival, Boss Raid 3D, tantangan harian, Memory Match, Logic Puzzle, dan Rapid Fire. Tampilkan tujuan, durasi, dan tombol mulai. Boss Raid mencakup status pahlawan dan bos, lobi solo/bersama, serta hasil.

## Kelompok E — Komunitas dan layar pendukung

15. **Teman & Ruang**. Buat atau gabung ruang belajar dan tryout, daftar ruang publik, filter sumber dan kategori, batas peserta, undangan, serta daftar teman. Siapkan keadaan tanpa ruang. Ruang belajar menampilkan soal aktif, kehadiran, mikrofon, pendengaran, dan kendali berbagi layar. Percakapan dan alat kolaborasi tetap mendukung kegiatan membaca soal.
16. **Peringkat**. Buat tab Peringkat Arena dan Skor Tryout. Tampilkan posisi pengguna, daftar peringkat yang terbaca, serta label jelas untuk bot simulasi. Sertakan keadaan memuat dan kosong.
17. **Jadwal CPNS**. Tampilkan linimasa tahapan mendatang, berlangsung, dan selesai. Sediakan filter SKD/SKB, sumber, dan waktu pembaruan. Hindari klaim resmi yang belum terverifikasi. Tampilkan keadaan saat data belum tersedia.
18. **Photobooth**. Rancang izin kamera, pengambilan foto, pratinjau, foto ulang, konfirmasi unggah, dan galeri. Sertakan keadaan izin ditolak dan galeri kosong.
19. **Panduan**. Buat panduan yang bisa dicari untuk peran, mekanisme duel, belajar, dan CAT. Tempatkan pengaturan kalkulator dan musik dalam panel alat ringkas.

## Kelompok F — Konsol pengelolaan soal yang diusulkan

Rancang ruang kerja editor berwenang bernama **Kelola Bank Soal** sebagai fitur usulan. Jangan tampilkan dalam navigasi biasa untuk peserta belajar. Siapkan ruang kerja utama desktop dan mode pemeriksaan yang nyaman di ponsel.

20. **Ringkasan Pemasukan Soal**. Tampilkan koleksi sumber, impor terakhir, jumlah kandidat, aktif, tertahan, duplikat, dan gagal. Pisahkan status “Aktif”, “Perlu verifikasi”, “Duplikat”, “Gagal ekstraksi”, dan “Draf”. Gunakan data nyata dan waktu yang jelas. Sertakan aksi “Impor sumber” dan daftar impor terbaru.
21. **Impor Sumber**. Pilih koleksi, kategori, PDF sumber, dan model. Tampilkan nama berkas, ukuran, jumlah halaman, serta konfirmasi hak penggunaan sumber bila diperlukan. Sediakan pratinjau sebelum ekstraksi. Pertahankan berkas asli. Tampilkan progres per berkas dan halaman, pembatalan, percobaan ulang, dan kegagalan sebagian. Jangan mengarang soal atau kunci.
22. **Detail Proses Impor**. Tampilkan tahapan diterima, diekstraksi, divalidasi, diperiksa, dan diterbitkan. Sertakan jumlah tiap tahap serta tabel berhalaman berisi ID, kategori, halaman PDF, status, dan alasan. Tampilkan item yang dilewati beserta alasan spesifik. Bedakan bukti sumber dan tingkat keyakinan otomatis.
23. **Pemeriksaan Soal**. Gunakan tampilan berdampingan dengan halaman PDF di kiri dan soal turunan yang dapat diedit di kanan. Tampilkan pertanyaan, opsi A–E, potongan gambar, kunci asli atau skor TKP, pembahasan, dan rujukan halaman. Sediakan sebelumnya/berikutnya, setujui, tahan, tolak, dan simpan draf. Tandai kunci hilang, pembahasan tidak cocok, kandidat duplikat, dan gambar rusak. Bandingkan duplikat berdampingan. Simpan teks sumber dan catat perubahan editor secara terpisah. Persetujuan memerlukan bukti. Jangan menebak kunci yang hilang.
24. **Publikasi**. Pratinjau soal yang telah disetujui, jumlah menurut kategori dan sumber, pengecualian, serta versi. Minta konfirmasi dengan ringkasan yang jelas. Sertakan keadaan berhasil, gagal, dan riwayat. Tunjukkan pembaruan bank aktif dan versi cache. Usulkan alur pemulihan versi untuk editor berwenang dengan konfirmasi dan jejak audit.
25. **Riwayat & Audit**. Tampilkan riwayat impor yang bisa difilter, nama sumber, waktu, editor, status, jumlah, dan detail. Sediakan ekspor metadata audit. Bedakan draf, terverifikasi, dan terbit.

## Kelompok G — Layar dan keadaan tambahan

26. **Pengenalan Awal**. Buat alur singkat untuk pengguna baru. Pilih target seleksi, formasi, target belajar harian, dan pengingat opsional. Tampilkan progres, lewati, dan ubah nanti.
27. **Dasbor Progres**. Tampilkan akurasi dan aktivitas TWK/TIU/TKP dari waktu ke waktu, rentetan belajar, sesi terbaru, dan aksi berikutnya. Sertakan filter tanggal serta keadaan tanpa data.
28. **Riwayat Tryout**. Tampilkan daftar sesi berhalaman dengan tanggal, paket, skor, status selesai, dan tautan ke hasil serta pembahasan. Sertakan tren skor dengan filter.
29. **Laporan Soal Bermasalah**. Peserta dapat melaporkan kunci salah, gambar hilang, kalimat tidak jelas, atau pembahasan tidak cocok. Tampilkan ID soal, catatan opsional, konfirmasi kirim, dan status pemeriksaan editor.
30. **Detail Impor PDF**. Perluas detail pekerjaan impor menjadi progres per berkas dan halaman, peringatan ekstraksi, item tertahan, duplikat, serta kendali percobaan ulang. Tampilkan keberhasilan sebagian dan pertahankan pekerjaan yang selesai.
31. **Pusat Notifikasi**. Kelompokkan undangan ruang, pengingat belajar, dan status impor berdasarkan waktu. Tandai notifikasi belum dibaca, sediakan aksi tandai sudah dibaca, dan tautan ke layar terkait. Notifikasi editorial hanya untuk editor.
32. **Pengaturan & Aksesibilitas**. Sediakan ukuran teks, pengurangan animasi, suara, mode ringan, dan panduan navigasi papan ketik. Tampilkan pratinjau serta aksi kembali ke pengaturan awal.
33. **Pusat Luring**. Tampilkan paket tersimpan, penggunaan penyimpanan, versi, dan sinkronisasi terakhir. Sediakan unduh, perbarui, serta hapus dengan konfirmasi. Jelaskan fitur yang memerlukan koneksi.
34. **Koleksi Pribadi**. Tampilkan soal tersimpan dan sering salah, filter, pembahasan berhalaman, serta latihan terarah. Siapkan keadaan kosong yang membantu.
35. **Analisis Kelemahan**. Urutkan topik menurut akurasi dan jumlah sampel, jelaskan rekomendasi, serta tautkan ke latihan terarah. Hindari kesimpulan berlebihan jika data sedikit.
36. **Pemulihan Koneksi Ruang**. Tampilkan keadaan menyambung ulang, pulih, dan gagal, identitas ruang/sesi, progres pemulihan, serta aksi kembali yang aman. Pertahankan konteks soal dan timer.
37. **Sistem Desain**. Buat papan referensi warna, tipografi, jarak, garis tepi, bayangan, ikon, tombol, formulir, tabel, navigasi, dialog, status, dan variasi aksesibilitas Neo-brutalism. Sertakan contoh desktop dan ponsel.

Layar 26–37 merupakan usulan tambahan atau keadaan rinci untuk fitur yang sudah ada. Gunakan ulang komponen dan hubungkan dengan alur utama. Pisahkan layar editor dari navigasi peserta.

## Kelompok H — Alur lanjutan

38. **Peta Belajar**. Petakan topik TWK, TIU, TKP yang selesai, sedang dipelajari, dan direkomendasikan. Hubungkan setiap topik ke materi dan latihan.
39. **Rencana Belajar Mingguan**. Tampilkan kalender sesi, target harian, dan pengingat yang bisa diubah. Susun rencana yang realistis berdasarkan aktivitas terakhir.
40. **Pembahasan Per Topik**. Bandingkan pilihan peserta, jawaban benar atau skor TKP, pembahasan, dan sumber. Sediakan navigasi serta penanda.
41. **Perbandingan Paket Tryout**. Bandingkan durasi, jumlah soal, dan komposisi sumber setiap paket. Beri aksi pemilihan yang jelas.
42. **Lobi Tryout Bersama**. Tampilkan kode ruang, peserta, kesiapan, kendali pembawa acara, waktu mulai, dan status koneksi. Sertakan keadaan bergabung dan menunggu.
43. **Hasil Tryout Bersama**. Tampilkan peringkat peserta, rincian skor pribadi, serta tautan pembahasan. Tandai pengumpulan yang belum lengkap.
44. **Pemilihan Peran Arena**. Bandingkan peran, HP, dan kemampuan yang tersedia. Sertakan pratinjau serta konfirmasi.
45. **Undangan Teman**. Cari teman, kirim undangan ruang, dan tampilkan status menunggu, diterima, ditolak, atau kedaluwarsa.
46. **Laporan Duplikasi Soal**. Untuk editor, bandingkan kandidat duplikat, rujukan sumber, dan opsi secara berdampingan. Editor dapat mempertahankan, menahan, atau menolak dengan alasan.
47. **Validasi Kunci & Gambar**. Untuk editor, periksa kunci sumber, pembahasan, dan potongan gambar. Tampilkan bukti yang hilang dan tautkan ke pemeriksaan soal.
48. **Pusat Versi Bank Soal**. Untuk editor, tampilkan riwayat versi, perbedaan publikasi, jumlah terdampak, serta alur pemulihan versi dengan konfirmasi.
49. **Pratinjau Sebelum Publikasi**. Untuk editor, tampilkan soal yang disetujui seperti yang akan dilihat peserta pada desktop dan ponsel. Tampilkan item yang dikecualikan dan aksi kembali ke pemeriksaan.
50. **Status Layanan & Pemulihan**. Rancang keadaan luring, permintaan gagal, dan sesi terputus. Sediakan percobaan ulang, navigasi aman, dan informasi progres tersimpan bila tersedia.

Gunakan ulang layar serta komponen untuk keadaan alternatif dalam alur yang sama. Fitur editor merupakan usulan dengan akses terbatas.

## Kelompok I — Rincian belajar, ujian, Arena, kolaborasi, dan editorial

Layar berikut memperluas alur yang sudah ada. Gunakan komponen Neo-brutalism yang sama. Tandai kemampuan baru sebagai usulan.

### Rincian belajar

51. **Target Formasi**. Pilih target belajar dan tampilkan pengaruhnya terhadap rujukan ambang batas yang relevan.
52. **Catatan Materi**. Simpan dan ubah catatan pribadi di samping bagian bacaan. Sertakan keadaan kosong.
53. **Penanda Bacaan**. Lanjutkan bacaan dari bagian tersimpan dan kelola penanda.
54. **Bandingkan Sumber**. Bandingkan jumlah soal dan cakupan topik menurut sumber.
55. **Filter Koleksi**. Filter soal tersimpan menurut kategori, sumber, tanggal, dan status pembahasan.
56. **Atur Latihan**. Pilih topik, sumber, dan jumlah soal sesuai ketersediaan.
57. **Ringkasan Latihan**. Tampilkan akurasi, soal kosong, dan tautan ke pembahasan berikutnya.
58. **Jadwal Ulang Soal**. Tampilkan soal yang perlu diulang sekarang dan mendatang, disertai aksi latihan.
59. **Kalender Aktivitas**. Tampilkan sesi dan rentetan belajar menurut hari.
60. **Referensi Materi**. Buka rujukan sumber dengan judul dan lokasi halaman.

### Rincian ujian

61. **Aturan Tryout**. Jelaskan waktu, navigasi, penilaian, dan pengumpulan sebelum mulai.
62. **Komposisi Sumber**. Pratinjau alokasi sumber dan pengisian kuota kategori pada paket terpilih.
63. **Navigasi Nomor Ujian**. Tampilkan nomor terjawab, kosong, dan ditandai dalam panel yang dapat dilipat.
64. **Peringatan Waktu**. Tampilkan sisa waktu singkat tanpa menutupi soal.
65. **Ringkasan Sebelum Mengumpulkan**. Tampilkan jumlah soal kosong dan ditandai, serta aksi kembali dan kumpulkan.
66. **Pemulihan Ujian**. Tampilkan status sesi tersimpan, sisa waktu, dan pilihan pemulihan setelah gangguan.
67. **Bandingkan Hasil**. Bandingkan dua sesi selesai menurut skor kategori dan tanggal.
68. **Rincian Skor**. Jelaskan penilaian kategori serta bobot jawaban TKP sesuai aturan yang berlaku.
69. **Filter Pembahasan**. Filter menurut kategori, salah, kosong, dan ditandai.
70. **Ekspor Ringkasan Hasil**. Pratinjau ringkasan pribadi untuk diunduh atau dicetak.

### Rincian Arena

71. **Detail Peran**. Tampilkan HP, kemampuan, dan gaya bermain tiap peran.
72. **Perbandingan Mode Duel**. Bandingkan 1v1, 2v2, dan 3v3 sebelum memilih.
73. **Daftar Ruang Arena**. Tampilkan ruang terbuka, mode, kapasitas, dan status koneksi.
74. **Konfigurasi Ruang Arena**. Atur fokus, waktu per soal, mode tim, dan visibilitas ruang.
75. **Gabung dengan Kode**. Validasi kode dan tampilkan keadaan ruang tidak tersedia atau kedaluwarsa.
76. **Susunan Tim**. Tampilkan slot tim, kesiapan, dan kendali pembawa acara.
77. **Detail Kemampuan Duel**. Jelaskan kemampuan dan waktu tunggu sambil mempertahankan soal terlihat.
78. **Babak Penentuan**. Tandai keadaan seri dan jumlah soal penentu yang tersisa.
79. **Ringkasan Duel**. Tampilkan hasil, performa, perubahan RP, dan aksi duel ulang bila tersedia.
80. **Pertarungan Boss Raid**. Tampilkan status pahlawan dan bos, soal aktif, aksi tim, serta hasil pertarungan.

### Rincian kolaborasi

81. **Cari Teman**. Cari berdasarkan ID akun, dengan hasil dan keadaan kosong yang jelas.
82. **Permintaan Pertemanan**. Tampilkan permintaan masuk dan keluar serta aksi terima atau tolak.
83. **Susun Campuran Soal Ruang**. Pilih sumber, kategori, topik, dan jumlah dengan informasi ketersediaan.
84. **Navigasi Soal Bersama**. Tampilkan soal bersama yang sedang aktif dan status navigasi pembawa acara.
85. **Kendali Berbagi Layar**. Tampilkan status berbagi, permintaan izin, dan tombol berhenti.
86. **Kendali Audio Ruang**. Tampilkan status mikrofon dan pendengaran, izin, serta kondisi perangkat.
87. **Kendali Pembawa Acara**. Kelola peserta dan pengaturan ruang dengan konfirmasi untuk tindakan penting.
88. **Ringkasan Peserta**. Tampilkan profil publik peserta dan statusnya dalam ruang.

### Rincian editorial yang diusulkan

89. **Perpustakaan Sumber PDF**. Daftarkan berkas sumber, kategori, jumlah halaman, dan status impor.
90. **Pemetaan Halaman PDF**. Hubungkan halaman soal dengan halaman pembahasan melalui pratinjau berdampingan.
91. **Log Ekstraksi**. Tampilkan peristiwa per halaman, peringatan, dan status percobaan ulang.
92. **Pemeriksaan Opsi**. Bandingkan opsi hasil ekstraksi dengan halaman sumber dan tandai opsi hilang.
93. **Pemeriksaan Skor TKP**. Bandingkan skor tersimpan dengan sumber tercetak dan tahan item ambigu.
94. **Pemeriksaan Pembahasan**. Bandingkan pembahasan sumber dengan soal turunan dan catat keputusan editor.
95. **Penyelesaian Duplikat**. Bandingkan kandidat, pilih catatan yang dipertahankan, dan dokumentasikan keputusan.
96. **Persetujuan Kelompok Soal**. Tinjau jumlah disetujui dan tertahan sebelum konfirmasi keputusan kelompok.
97. **Perbedaan Publikasi**. Tampilkan ID ditambahkan dan dihapus serta jumlah per kategori antarversi usulan.
98. **Akses Editor**. Tampilkan peran dan izin editor berwenang serta keadaan akses ditolak.

### Operasional bersama

99. **Diagnostik Layanan**. Tampilkan status layanan yang relevan bagi pengguna, sinkronisasi terakhir, dan petunjuk percobaan ulang.
100. **Catatan Pembaruan**. Tampilkan catatan rilis, perubahan fitur, dan tautan kembali ke layar terkait.

Rancang secara bertahap. Seratus entri ini mencakup layar produk dan keadaan interaksi yang bermakna. Jaga navigasi utama tetap ringkas dan hubungkan layar detail ke alur induknya.

## Persyaratan interaksi dan hasil

Buat komponen yang dapat digunakan ulang dengan keadaan kosong, memuat, mencoba ulang, luring, izin, dan berhasil yang konsisten. Gunakan contoh isi bahasa Indonesia yang realistis serta tandai angka ilustratif. Sertakan contoh soal panjang, rumus, gambar, dan nama berkas sumber. Gunakan pagination atau pemuatan bertahap untuk koleksi besar. Jangan tampilkan ribuan kartu sekaligus. Jumlah soal ujian harus tetap sesuai paket terpilih.

Hasilkan ringkasan sistem desain yang konsisten dan seluruh 100 layar beserta keadaan pentingnya. Hubungkan alur Beranda ke Belajar ke Latihan, Beranda ke Ujian ke Hasil, Lobi Arena ke Duel ke Hasil, serta Impor ke Pemeriksaan ke Publikasi. Jika satu generasi terlalu besar, mulai dengan sistem desain dan layar 1, 3, 4, 7, 9, 20, 21, 23, 24. Pertahankan konsistensi visual pada layar berikutnya.

---

## Prompt lanjutan

**Untuk layar peserta**

Lanjutkan desain Duel Pejuang NIP dengan warna, tipografi, bayangan keras, garis tepi, jarak, dan komponen Neo-brutalism yang sama. Lengkapi layar peserta dan versi ponselnya. Hubungkan interaksi utama serta sertakan keadaan kosong, memuat, dan gagal. Gunakan label bahasa Indonesia.

**Untuk konsol impor**

Perinci Kelola Bank Soal menjadi purwarupa yang bisa diklik. Peragakan impor PDF, ekstraksi yang berhasil sebagian, pemeriksaan kunci yang tidak cocok dengan halaman sumber, perbandingan duplikat, penahanan item, persetujuan soal terverifikasi, dan publikasi khusus item yang disetujui. Sertakan progres, alasan, riwayat versi, dan tata letak pemeriksaan responsif.

**Untuk pemeriksaan akhir**

Periksa konsistensi visual seluruh layar, keterbacaan bahasa Indonesia, kontras WCAG AA, fokus papan ketik, area sentuh, ruang aman ponsel, teks panjang, dan keadaan timer yang aksesibel. Perbaiki navigasi buntu dan pastikan layar ujian tidak pernah menampilkan kunci jawaban.

## Tambahan Photobooth — 10 templat bingkai CPNS

Tambahkan ke proyek Stitch yang sama pemilih bingkai Photobooth. Gunakan gaya Neo-brutalism editorial yang konsisten. Buat sepuluh pilihan berikut dengan identitas visual berbeda.

1. **Pejuang ASN** — Biru elektrik dan putih hangat, garis tepi tegas, judul kecil di bawah foto, serta motif bintang geometris.
2. **Merah Putih** — Bingkai merah dan putih dengan pita diagonal di sudut, area wajah tetap bersih.
3. **Lulus Simulasi** — Aksen mint dan kuning, garis seperti stempel editorial bertuliskan “Selesai Tryout”. Hindari klaim kelulusan resmi.
4. **Arena CPNS** — Bingkai biru tua dan koral seperti panel komik, bilah HP dekoratif di tepi atas.
5. **Kartu Pejuang** — Tampilan kartu koleksi dengan nama panggilan, peran, dan peringkat opsional di bagian bawah.
6. **Fokus SKD** — Tiga aksen warna berlabel TWK, TIU, TKP di tepi bawah, dengan pola garis geometris tipis.
7. **Ruang Belajar** — Motif buku dan pensil sederhana, warna krem dan biru, ruang foto potret yang lapang.
8. **Semangat Nusantara** — Motif geometris terinspirasi tenun dengan warna koral, kuning, dan biru. Gunakan motif hanya di tepi.
9. **Misi Harian** — Aksen kuning dan mint dengan penanda misi serta tanggal opsional, gaya poster cetak.
10. **Duel Tim** — Bingkai dua warna dengan aksen susunan tim, cocok untuk foto bersama, dengan nama tim opsional.

### Alur pemilihan bingkai

Tampilkan galeri dengan pratinjau dan nama setiap templat. Sediakan pilihan potret 3:4 dan persegi 1:1. Tampilkan bingkai terpilih di atas pratinjau kamera, dengan area tengah transparan dan ruang aman untuk wajah. Sediakan kendali ganti bingkai, ambil ulang, simpan, serta konfirmasi sebelum unggah. Tampilkan keadaan izin kamera ditolak dan galeri kosong.

Rancang bingkai sebagai lapisan transparan yang dapat diekspor dalam format PNG. Pisahkan foto dari dekorasi agar templat dapat digunakan ulang. Hindari lambang instansi resmi, nomor identitas pribadi, atau klaim pengangkatan ASN.
