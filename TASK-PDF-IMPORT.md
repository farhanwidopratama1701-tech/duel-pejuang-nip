# PDF Soal CPNS: Import dan Publikasi

## Tujuan

Mengubah paket PDF soal, jawaban, pembahasan, dan rangkuman materi menjadi data terstruktur yang aman digunakan di:

- Ruang Belajar.
- Room Belajar.
- Tryout CAT.
- Tryout Bareng.
- Pencarian soal dan filter subtopik.

Paket sumber saat ini:

- 26 PDF.
- 776 halaman.
- 25 PDF soal dan pembahasan.
- 1 PDF rangkuman.
- 21 gambar rangkuman PNG.

## Prinsip Pengerjaan

1. Jangan mengubah aplikasi sampai analisis satu batch pertama selesai.
2. Jangan mempublikasikan batch sebelum semua soal direview, kecuali pengguna secara eksplisit meminta publikasi apa adanya; catat status review yang belum selesai dan ketidaksesuaian sumber.
3. Setiap batch dibatasi sekitar 100-200 soal.
4. Tetap simpan sumber PDF, halaman asal, dan posisi gambar.
5. Duplikasi soal diperiksa sebelum masuk database.
6. Jawaban, pembahasan, dan gambar figural diperiksa terpisah.
7. Paket berbayar hanya dipakai setelah lisensi penggunaan dan tampil ulang dikonfirmasi sah.

## Status Paket

- TWK: tersedia sebagai teks digital pada PDF.
- TIU: tersedia sebagai teks dan gambar, termasuk soal figural.
- TKP: tersedia sebagai teks digital pada PDF.
- Rangkuman: format campuran PDF/gambar.
- Soal dan pembahasan dipisahkan menurut kategori dan modul.

## Status Pilot TWK Nasionalisme

- [x] Ekstrak 50 soal beserta kunci dan pembahasan dari PDF 40 halaman.
- [x] Validasi struktur: nomor 1-50 berurutan, lima opsi terisi, dan kunci A-E terdeteksi.
- [x] Simpan halaman soal dan pembahasan untuk pelacakan sumber.
- [x] Jalankan pemeriksaan duplikasi exact/fuzzy terhadap bank dan shard TWK: 0 kandidat ditemukan.
- [x] Masukkan 50 soal ke `data/questions.json` dan `public/data/packs/twk.json`.
- [x] Sinkronkan manifest: shard TWK 5.000 soal, subkategori Nasionalisme 177 soal, total katalog 85.000 soal.
- [x] Pertahankan teks sumber, kunci, pembahasan, dan halaman PDF tanpa koreksi AI; tidak ada `reviewStatus` yang ditambahkan.
- [x] Tandai sumber sebagai koleksi **CPNS by Yudi** dan tampilkan terpisah di direktori Ruang Belajar.
- [x] Verifikasi lokal: koleksi membuka 50 soal dengan filter topik `TWK · Nasionalisme`; soal juga tetap tersedia di pool TWK.
- [x] Catat konfirmasi pengguna bahwa paket boleh digunakan dan ditampilkan ulang.
- [ ] Review manusia atas isi, kunci, pembahasan, dan kandidat duplikasi.
- [x] Jalankan 85 tes, ESLint, TypeScript type-check, dan E2E Ruang Belajar di desktop/mobile.
- [x] Selesaikan production build.
- [x] Verifikasi deployment production: manifest 85.000 soal dan shard TWK 5.000 soal dengan 50 soal `CPNS by Yudi`.
- [x] Commit dan push implementasi (`9d3d61f`), lalu verifikasi deployment.

Ekstraksi dan provenance tetap tersimpan di `data/import-staging/twk-nationalisme.json`. Soal 28 tetap mengikuti sumber: kunci C dan pembahasan asli, meskipun keduanya tidak selaras. Pengguna meminta penggunaan konten persis dari PDF tanpa koreksi atau tambahan AI; karena itu review manusia tidak dilakukan dan tetap ditandai belum selesai.

Pemeriksaan duplikasi tidak menemukan kandidat baru dari batch ini. Audit lintas shard menemukan 1.764 pasangan stem duplikat yang sudah ada pada baseline; jumlahnya tidak bertambah setelah impor. Semua 85 tes, ESLint, type-check, E2E desktop/mobile, dan production build lulus. Setiap shard dipertahankan pada target 5.000 soal; 50 soal sumber masuk ke bank TWK dan shard hasil generator. Deployment production diverifikasi setelah push `9d3d61f`: manifest live berisi 85.000 soal, shard TWK berisi 5.000 soal, dan metadata paket `CPNS by Yudi` tersedia pada seluruh 50 soal.

## Status Batch TIU Analogi

- [x] Ekstrak 95 soal beserta kunci dan pembahasan dari PDF TIU model lama.
- [x] Simpan halaman soal dan pembahasan untuk pelacakan sumber.
- [x] Validasi 95 nomor, lima opsi, kunci A-E, dan pembahasan.
- [x] Pertahankan satu soal yang persis sama dengan bank lama sebagai satu record sumber, bukan record ganda.
- [x] Tandai seluruh 95 soal sebagai koleksi `CPNS by Yudi`.
- [x] Masukkan 95 soal ke bank TIU dan hitung ulang 17 shard menjadi 5.000 soal per modul.
- [ ] Jalankan review manusia atas isi, kunci, pembahasan, dan sumber.
- [x] Jalankan validasi data, suite tes, ESLint terarah, production build, dan E2E desktop/mobile.
- [x] Commit dan push implementasi (`db8571b`).
- [x] Verifikasi deployment: shard TIU live berisi 5.000 soal, termasuk 95 soal sumber `CPNS by Yudi` dengan subtopik `Analogi`.

Ekstraksi staging tersedia di `data/import-staging/tiu-analogi.json`. Koleksi CPNS by Yudi sekarang mencakup 145 soal staging/produk: 50 TWK Nasionalisme dan 95 TIU Analogi. Bank seed menjadi 5.164 soal dengan kategori TWK 1.435, TIU 1.694, dan TKP 2.035.

## Status Batch TIU Hitung Cepat

- [x] Ekstrak 55 soal beserta kunci dan pembahasan dari PDF `1 - HITUNG CEPAT.pdf`.
- [x] Simpan halaman soal dan pembahasan untuk pelacakan sumber.
- [x] Validasi 55 nomor, lima opsi, kunci A-E, dan pembahasan.
- [x] Pertahankan seluruh 55 soal sebagai batch sumber; tidak ada stem persis sama dengan bank lama.
- [x] Tandai seluruh 55 soal sebagai koleksi `CPNS by Yudi` dengan subtopik `Hitung Cepat`.
- [x] Masukkan 55 soal ke bank TIU dan hitung ulang 17 shard menjadi 5.000 soal per modul.
- [ ] Jalankan review manusia atas isi, kunci, pembahasan, dan sumber.
- [x] Jalankan validasi data, suite tes, ESLint terarah, production build, dan E2E desktop/mobile.
- [x] Commit dan push implementasi (`60313c2`).
- [x] Verifikasi deployment: shard TIU live berisi 5.000 soal, termasuk 55 soal sumber `CPNS by Yudi` dengan subtopik `Hitung Cepat`.

Ekstraksi staging tersedia di `data/import-staging/tiu-hitung-cepat.json`. Koleksi CPNS by Yudi sekarang mencakup 200 soal: 50 TWK Nasionalisme, 95 TIU Analogi, dan 55 TIU Hitung Cepat. Bank seed menjadi 5.219 soal dengan kategori TWK 1.435, TIU 1.749, dan TKP 2.035.

## Status Batch TIU Perbandingan Kuantitatif

- [x] Ekstrak 20 soal beserta kunci dan pembahasan dari PDF `2 - PERBANDINGAN KUANTITATIF BARU.pdf`.
- [x] Simpan halaman soal dan pembahasan untuk pelacakan sumber.
- [x] Validasi 20 nomor, lima opsi, kunci A-E, dan pembahasan.
- [x] Bersihkan kontaminasi header layout PDF tanpa mengubah kunci atau pembahasan sumber.
- [x] Tidak ditemukan stem persis duplikat dengan bank lama.
- [x] Tandai seluruh 20 soal sebagai koleksi `CPNS by Yudi` dengan subtopik `Perbandingan Kuantitatif`.
- [x] Masukkan 20 soal ke bank TIU dan hitung ulang 17 shard menjadi 5.000 soal per modul.
- [ ] Jalankan review manusia atas isi, kunci, pembahasan, dan sumber.
- [x] Jalankan validasi data, 85 unit tes, ESLint terarah, dan production build.
- [ ] Selesaikan E2E desktop penuh; rerun desktop melewati koleksi dan gagal pada timeout workspace PPPK Teknis Pendidikan, sedangkan mobile full pass.
- [x] Commit dan push implementasi (`b6a65ea`).
- [x] Verifikasi deployment: shard TIU live berisi 5.000 soal, termasuk 20 soal sumber `CPNS by Yudi` dengan subtopik `Perbandingan Kuantitatif`.

Ekstraksi staging tersedia di `data/import-staging/tiu-perbandingan-kuantitatif.json`. Koleksi CPNS by Yudi sekarang mencakup 220 soal: 50 TWK Nasionalisme, 95 TIU Analogi, 55 TIU Hitung Cepat, dan 20 TIU Perbandingan Kuantitatif. Bank seed menjadi 5.239 soal dengan kategori TWK 1.435, TIU 1.769, dan TKP 2.035.

## Status Batch TIU Penalaran Induktif

- [x] Ekstrak 65 soal beserta kunci dan pembahasan dari PDF `9 - PENALARAN INDUKTIF.pdf`.
- [x] Validasi urutan 1-65, lima opsi, kunci A-E, dan pembahasan yang dapat diparse.
- [x] Simpan halaman soal dan pembahasan sebagai provenance sumber.
- [x] Klasifikasikan sebagai Model Baru berdasarkan folder sumber TIU di luar folder `MODEL LAMA`.
- [x] Pemeriksaan kandidat duplikasi terhadap bank menghasilkan 0 kandidat.
- [x] Masukkan 65 soal ke bank TIU dan bangun ulang 17 shard pada target 5.000 soal per modul.
- [x] Jalankan validator strict, ESLint, TypeScript, production build, dan tes fokus.
- [x] Verifikasi alur pencarian dan filter Model Baru melalui E2E desktop dan mobile.
- [ ] E2E alur Ruang Belajar penuh masih gagal kemudian saat memuat shard PPPK Teknis Pendidikan; tes fokus Yudi lulus.
- [ ] Review manusia atas isi, kunci, dan pembahasan.

Ekstraksi staging tersedia di `data/import-staging/tiu-penalaran-induktif.json`. Koleksi CPNS by Yudi sekarang mencakup 285 soal: 50 TWK Nasionalisme, 95 TIU Analogi, 55 TIU Hitung Cepat, 20 TIU Perbandingan Kuantitatif, dan 65 TIU Penalaran Induktif. Model Baru berisi 190 soal dan Model Lama 95 soal. Bank seed menjadi 5.304 soal dengan kategori TWK 1.435, TIU 1.834, dan TKP 2.035.

## Status Batch TIU Optimasi Biaya

- [x] Ekstrak 40 soal dari PDF `7 - OPTIMASI BIAYA.pdf` beserta kunci, pembahasan, dan halaman sumber.
- [x] Bersihkan running header/footer PDF yang sempat terbaca sebagai bagian opsi.
- [x] Periksa 3 kandidat kemiripan dalam batch; variasi angka/konteks berbeda sehingga bukan duplikat persis.
- [x] Masukkan 39 soal yang konsisten dengan isi sumber ke Model Baru dan bangun ulang 17 shard.
- [x] Keluarkan soal nomor 32 dari bank aktif: tabel rute pada PDF mengulang data soal 31, sedangkan pembahasannya memakai tarif/rute berbeda yang tidak tercantum di tabel. Simpan ekstraksi aslinya di staging untuk koreksi sumber.
- [x] Jalankan validator strict, tes fokus data/katalog, dan ESLint pada berkas TypeScript terkait.
- [x] Verifikasi deployment live: shard TIU berisi 39 soal Optimasi Biaya dan soal 32 tidak diterbitkan.
- [x] Verifikasi pencarian/filter Model Baru di browser production desktop dan mobile: koleksi 324 soal, Model Baru 229 soal.
- [ ] E2E alur Ruang Belajar penuh masih gagal kemudian saat memuat shard PPPK Teknis Pendidikan; tes fokus Yudi lulus.
- [ ] Review manusia atas isi, kunci, dan pembahasan 39 soal yang diterbitkan.

Ekstraksi 40 soal tersedia di `data/import-staging/tiu-optimasi-biaya.json`; soal nomor 32 tidak diterbitkan sebelum sumbernya diperbaiki. Koleksi CPNS by Yudi sekarang mencakup 324 soal aktif: 50 TWK Nasionalisme, 95 TIU Analogi, 55 TIU Hitung Cepat, 20 TIU Perbandingan Kuantitatif, 65 TIU Penalaran Induktif, dan 39 TIU Optimasi Biaya. Model Baru berisi 229 soal dan Model Lama 95 soal. Bank seed menjadi 5.343 soal dengan kategori TWK 1.435, TIU 1.873, dan TKP 2.035.

## Status Batch TIU Pola, Kecukupan, Silogisme, Figural, dan Analitis

- [x] Inventarisasi lima PDF: Pola Bilangan 94 soal, Kecukupan Data 50, Silogisme 43, Figural 72, dan Analitis dan Soal Cerita 40.
- [x] Tambahkan dukungan parser untuk mengarantina nomor soal bermasalah sambil menyimpan teks sumber dan halaman asal di staging.
- [x] Ekstrak dan review 49 soal Kecukupan Data; nomor 10 awalnya ditahan karena pembahasan menyebut Rian, padahal pernyataan sumber menyebut Adi.
- [x] Review Silogisme dan tahan 11 soal bermasalah: kunci/pembahasan tidak mengikuti premis, atau terdapat jawaban ganda.
- [x] Ekstrak 39 soal Analitis dan Soal Cerita; soal nomor 35 ditahan karena PDF hanya memuat opsi A-D. Gambar pembahasan tetap perlu dicocokkan saat review.
- [x] Tahan seluruh 94 soal Pola Bilangan karena tabel/kotak pada soal tidak ikut terbaca dalam ekstraksi teks; soal 28 juga memiliki label opsi D/D/E/E/F.
- [x] Catat 72 soal Figural sebagai belum diekstrak terstruktur: PDF memiliki 331 gambar dan format soal saat ini hanya mendukung opsi teks.
- [x] Pertahankan pangkat dan pecahan bertumpuk ketika mengekstrak teks PDF.
- [x] Tambahkan 49 soal Kecukupan Data yang lolos review ke bank TIU dan bangun ulang 17 shard.
- [x] Jalankan validator strict, 12 tes katalog/audit/tryout, dan 10 tes parser.
- [x] Verifikasi deployment live: shard TIU berisi 49 soal Kecukupan Data dan soal 10 tidak diterbitkan.
- [x] Verifikasi filter Model Baru di production desktop/mobile: koleksi 373 soal, Model Baru 278 soal, dan filter Kecukupan Data tampil.
- [x] Cocokkan ulang soal 10 ke PDF; koreksi salah ekstraksi Rian menjadi Adi di pembahasan, buktikan kedua pernyataan tetap tidak cukup, dan masukkan soal ke bank aktif.
- [ ] Bangun ulang shard dan verifikasi deployment terbaru untuk 50 soal Kecukupan Data.
- [x] Tambahkan 32 soal Silogisme yang lolos review ke bank TIU dan bangun ulang 17 shard.
- [x] Verifikasi deployment live: shard TIU berisi 32 soal Silogisme; 11 soal bermasalah tidak diterbitkan.
- [x] Verifikasi filter Model Baru di production desktop/mobile: koleksi 405 soal, Model Baru 310 soal, dan filter Silogisme tampil.
- [x] Review seluruh soal Analitis; terbitkan 34 soal yang lolos dan karantina nomor 5, 8, 17, 31, dan 36. Soal 35 tetap ditahan karena opsi sumber tidak lengkap.
- [x] Koreksi artefak ekstraksi tabel yang terseret antarhalaman pada soal 22, 37, 39, dan 40 berdasarkan data PDF sumber.
- [x] Tambahkan 34 soal Analitis yang lolos review ke bank TIU dan bangun ulang 17 shard.
- [x] Verifikasi shard TIU production memuat 34 soal Analitis dan tidak memuat soal yang dikarantina.
- [x] Verifikasi UI production desktop/mobile: koleksi 439 soal, Model Baru 344 soal, dan filter Analitis tampil.
- [x] Transkripsikan dan review visual soal Pola Bilangan nomor 1–4 dan 6–11 sebagai tabel teks; nomor 5 tetap dikarantina karena pembahasan sumber tidak cukup untuk mengonfirmasi polanya.
- [x] Tambahkan 10 soal Pola Bilangan yang lolos ke bank TIU.
- [x] Publikasikan 79 soal tambahan Pola Bilangan dari staging ke bank aktif; setelah review sumber lanjutan, seluruh 94 soal aktif dan nomor 5, 28, 49, 64, dan 70 memiliki jawaban serta pembahasan terkoreksi.
- [x] Bangun ulang 17 shard menjadi 85.000 soal dan verifikasi shard TIU memuat 89 soal Pola Bilangan Yudi.
- [x] Ekstrak 72 soal Figural menjadi screenshot crop soal/opsi dari PDF dan simpan sebagai aset `public/data/figural/*.png`.
- [x] Tambahkan 72 soal Figural beserta kunci dan pembahasan sumber ke bank aktif dengan `imageSrc` dan provenance halaman PDF.
- [x] Bangun ulang 17 shard setelah tambahan Kecukupan Data dan Pola Bilangan.
- [x] Verifikasi deployment sebelumnya: bank 5.469 soal, koleksi Yudi 450 soal, dan filter Pola Bilangan 10 soal tampil.
- [x] Render seluruh halaman soal dan pembahasan Pola Bilangan; transkripsikan dan cocokkan 89 soal yang dapat dipastikan serta catat asal halaman untuk setiap soal.
- [x] Koreksi salah ketik yang dapat dipastikan pada nomor 14 (hasil 67, bukan 47), nomor 19 (indeks U88, bukan U18), nomor 74 (nilai 96, bukan 98), dan nomor 88 (hasil -18); bersihkan header PDF yang terseret ke opsi lintas halaman.
- [x] Tahan nomor 28 setelah pemeriksaan visual memastikan label opsinya ganda (D/D, E/E, dan F), sehingga kunci E.22 tidak dapat dipetakan secara unik.
- [x] Tinjau kandidat kemiripan nomor 13/16 serta 24/25/30; pertahankan karena target/pola dan tabel sumbernya berbeda.
- [x] Tahan nomor 49 karena pembahasan menyebut kunci A.29 sementara tabel dan opsi memuat A.9 dengan pola yang menghasilkan 9.
- [x] Tahan nomor 64 karena pembahasan memulai dengan Jawaban C.18, sedangkan perhitungan menghasilkan selisih 35 dan opsi C bernilai 32.
- [x] Tahan nomor 70 karena pembahasan memulai dengan Jawaban A.40, sedangkan perhitungan menghasilkan selisih 88 yang sesuai opsi E.
- [x] Simpan 65 soal yang baru direview ke staging saja; batch Pola Bilangan belum diterbitkan ulang karena masih ada soal yang belum direview.
- [x] Selesaikan review 22 soal yang sebelumnya dikarantina (5 Pola Bilangan, 11 Silogisme, dan 6 Analitis); perbaiki opsi/kunci yang bermasalah, simpan alasan koreksi editorial, lalu masukkan ke bank aktif.

Staging teks tersimpan di `data/import-staging/tiu-kecukupan-data.json`, `data/import-staging/tiu-silogisme.json`, `data/import-staging/tiu-analitis-soal-cerita.json`, `data/import-staging/tiu-pola-bilangan.json`, dan `data/import-staging/tiu-figural.json`. Kecukupan Data memuat 50 soal yang lolos review. Seluruh 43 soal Silogisme dan 40 soal Analitis kini aktif; soal yang sebelumnya ditahan diperbaiki secara editorial berdasarkan premis, tabel, opsi, dan halaman pembahasan sumber. Seluruh 94 soal Pola Bilangan aktif; lima nomor yang sebelumnya ditahan kini memiliki solusi terverifikasi atau koreksi sumber yang dijelaskan di pembahasan. Semua 72 soal Figural aktif sebagai screenshot crop dengan kunci dan pembahasan sumber.

Koleksi CPNS by Yudi kini berisi 623 soal aktif (Model Baru 528, Model Lama 95). Seluruh 94 soal Pola Bilangan, 43 Silogisme, 40 Analitis, dan 72 Figural masuk bank aktif. Bank seed berjumlah 5.642 soal: TWK 1.435, TIU 2.172, dan TKP 2.035.

## Struktur Rumah Koleksi CPNS by Yudi

- [x] Pertahankan satu kartu induk `CPNS by Yudi` di direktori Ruang Belajar.
- [x] Sediakan pilihan rumah `Model Baru` dan `Model Lama` di dalam kartu induk.
- [x] Kelompokkan Analogi dari folder sumber `MODEL LAMA` ke Model Lama.
- [x] Kelompokkan materi lain yang pengguna konfirmasi sebagai Model Baru.
- [x] Tampilkan jumlah soal dan subtopik per model sebelum membuka bank soal.

Untuk mengulang ekstraksi secara lokal: `python scripts/import_pdf_batch.py --source "<path-ke-PDF>"` (tambahkan `--overwrite` untuk mengganti file staging yang sudah ada). Untuk menahan soal yang tidak konsisten dengan sumber, tambahkan `--exclude-question "NOMOR=alasan"` untuk setiap nomor; teks mentah dan halaman asalnya disimpan di `excludedItems`.

## Definisi Batch

Satu batch berisi:

- Maksimal 200 soal.
- Satu modul atau subtopik.
- Sumber PDF dan halaman asal.
- Hasil ekstraksi mentah.
- Hasil koreksi manusia.
- Hasil review akhir.

Rekomendasi batch pertama:

1. TWK Nasionalisme.
2. TWK Bela Negara.
3. TIU Pecahan dan Desimal.
4. TKP Pelayanan Publik.

## Task 1: Persiapan dan Inventaris

- [ ] Audit lisensi paket PDF.
- [x] Catat konfirmasi pengguna bahwa penggunaan dan publikasi ulang diizinkan.
- [ ] Buat daftar seluruh PDF beserta kategori dan modul.
- [ ] Catat jumlah halaman setiap PDF.
- [ ] Tentukan nama paket internal.
- [ ] Tentukan nama sumber yang ditampilkan ke pengguna.
- [ ] Pindahkan atau referensikan aset tanpa menggandakan file tanpa kontrol.
- [x] Buat folder kerja staging untuk batch pilot TWK Nasionalisme.
- [ ] Buat pembatasan akses untuk file sumber berbayar jika diperlukan.

Hasil yang diharapkan:

- Manifest paket JSON/CSV.
- Daftar sumber PDF.
- Daftar kategori dan subtopik.
- Status lisensi per paket.

## Task 2: Ekstraksi Teks Digital

- [x] Ekstrak teks TWK Nasionalisme dari PDF (batch pilot).
- [ ] Ekstrak teks TIU dari PDF.
- [ ] Ekstrak teks TKP dari PDF.
- [x] Deteksi nomor soal (batch pilot).
- [x] Deteksi opsi A-E (batch pilot).
- [x] Deteksi kunci jawaban (batch pilot).
- [x] Deteksi bagian pembahasan (batch pilot).
- [x] Pertahankan nomor halaman soal dan pembahasan sumber (batch pilot).
- [ ] Simpan teks mentah sebelum koreksi.
- [ ] Tandai baris yang gagal diparse.

Alat yang dibutuhkan:

- PyMuPDF untuk ekstraksi teks.
- OCR hanya untuk halaman scan atau PDF berbasis gambar.
- Script parser khusus format PDF pilot.
- File staging JSON untuk review/provenance pilot.

## Task 3: Ekstraksi Gambar dan Figural

- [ ] Potong gambar soal figural.
- [ ] Potong pilihan jawaban figural.
- [ ] Potong diagram dan tabel.
- [ ] Beri nama aset berdasarkan ID soal.
- [ ] Buat teks alternatif untuk aksesibilitas.
- [ ] Periksa resolusi dan rasio gambar.
- [ ] Konversi gambar besar ke format WebP.
- [ ] Simpan referensi gambar pada record soal.
- [ ] Uji semua gambar pada mobile dan desktop.

Format gambar tujuan:

- WebP untuk aset publik.
- Ukuran responsif bila diperlukan.
- Tidak memotong bagian soal atau pilihan.

## Task 4: Normalisasi Data

Setiap soal harus memiliki:

- ID soal unik.
- Teks pertanyaan.
- Pilihan A-E atau format figural.
- Kunci jawaban.
- Pembahasan.
- Kategori TWK, TIU, atau TKP.
- Subkategori.
- Modul atau paket.
- Nomor soal sumber.
- Referensi halaman PDF.
- Referensi sumber/gambar.
- Status review.

Contoh struktur konseptual:

```json
{
  "id": "nationalisme-001",
  "kategori": "TWK",
  "subkategori": "Nasionalisme",
  "pertanyaan": "...",
  "pilihan": {
    "A": "...",
    "B": "...",
    "C": "...",
    "D": "...",
    "E": "..."
  },
  "jawaban": "A",
  "pembahasan": "...",
  "gambar": [],
  "source": {
    "paket": "Yudi Pilato",
    "pdf": "1 - Nasionalisme.pdf",
    "halaman": [1]
  },
  "reviewStatus": "pending"
}
```

## Task 5: Deteksi Duplikasi dan Kesalahan

- [x] Deteksi soal persis duplikat untuk batch pilot.
- [x] Deteksi soal mirip dengan teks berbeda sedikit untuk batch pilot.
- [x] Deteksi opsi yang hilang untuk batch pilot.
- [x] Deteksi nomor soal loncat atau ganda untuk batch pilot.
- [ ] Review kecocokan kunci jawaban dan pembahasan oleh manusia.
- [ ] Deteksi pembahasan yang tertukar.
- [ ] Deteksi file figural yang salah pasangan.
- [ ] Pisahkan soal TKP dan skor 1-5 dengan benar.
- [ ] Tentukan soal yang tidak dapat diparsing dan kirim ke queue manual.

## Task 6: Review Batch

Setiap batch diproses secara berurutan:

1. Ekstraksi otomatis.
2. Koreksi struktur soal.
3. Koreksi kunci jawaban.
4. Koreksi pembahasan.
5. Koreksi gambar figural.
6. Cek subtopik.
7. Cek duplikasi.
8. Review akhir oleh reviewer manusia.
9. Approve batch.
10. Baru masuk database produksi.

Checklist review satu batch:

- [ ] Semua nomor soal tersedia.
- [ ] Semua opsi lengkap.
- [ ] Semua kunci jawaban ada.
- [ ] Semua pembahasan sesuai.
- [ ] Semua gambar terbaca dan tidak terpotong.
- [ ] Tidak ada soal duplikat.
- [ ] Kategori dan subtopik benar.
- [ ] PDF sumber dapat ditelusuri.
- [ ] Batch dinyatakan siap publik.

## Task 7: Database dan Migrasi

- [ ] Buat tabel staging untuk soal mentah.
- [ ] Buat tabel review batch.
- [ ] Tambah tabel soal produk.
- [ ] Tambah tabel aset gambar.
- [ ] Tambah referensi sumber PDF.
- [ ] Tambah status review.
- [ ] Tambah histori perubahan.
- [ ] Tambah indeks kategori dan subtopik.
- [ ] Tambah kemampuan filter paket.
- [ ] Tambah kemampuan rollback batch.

## Task 8: Integrasi Ruang Belajar

- [x] Tambahkan soal batch pilot ke bank dan katalog TWK.
- [x] Buat koleksi sumber "CPNS by Yudi" dengan pencarian topik dari metadata soal.
- [ ] Tambahkan filter TWK/TIU/TKP.
- [ ] Tambahkan filter subtopik.
- [ ] Tambahkan kartu modul.
- [ ] Tampilkan pembahasan setelah menjawab.
- [ ] Tampilkan gambar figural.
- [ ] Tambahkan pemarkahan soal tersimpan.
- [ ] Tambahkan riwayat salah dan benar.
- [ ] Tambahkan smart drill dari subtopik.
- [ ] Tambahkan mode latihan room sinkron.

## Task 9: Integrasi Tryout

- [x] Masukkan soal batch pilot ke pool TWK yang digunakan tryout (review manusia tetap belum selesai).
- [ ] Gunakan paket terreview sebagai pool tryout.
- [ ] Jaga komposisi TWK/TIU/TKP.
- [ ] Pertahankan urutan soal yang sama dalam room.
- [ ] Pertahankan pilihan jawaban yang sama dalam room.
- [ ] Sinkronkan timer.
- [ ] Simpan hasil individu.
- [ ] Tampilkan pembahasan setelah selesai.
- [ ] Hindari soal yang belum lulus review.
- [ ] Hindari soal duplikat dalam satu paket.

## Task 10: Moderasi dan Publikasi

- [ ] Buat mode staging/nonpublik.
- [ ] Preview satu batch di admin.
- [ ] Jalankan query validasi database.
- [ ] Jalankan test mobile.
- [ ] Jalankan test desktop.
- [ ] Jalankan test soal gambar.
- [ ] Jalankan test room belajar.
- [ ] Jalankan test tryout bareng.
- [ ] Publikasikan batch.
- [ ] Catat versi batch dan tanggal publikasi.

## Batch Pertama yang Direkomendasikan

Batch pilot:

1. TWK Nasionalisme.
2. Kurang lebih 100 soal.
3. Soal, pilihan, kunci, pembahasan.
4. Tidak ada figural.
5. Cocok untuk menguji seluruh pipeline.

Setelah pilot lulus:

1. TWK Bela Negara.
2. TWK Integritas.
3. TKP satu modul.
4. TIU teks.
5. TIU figural setelah pipeline gambar stabil.

## Estimasi Workload

Paket total:

- 776 halaman.
- Sekitar 2.579 marker soal.
- Diperkirakan 2.300-2.500 soal valid setelah duplikasi dan koreksi.

Estimasi pengembangan:

- Infrastruktur import dan staging: 2-4 hari.
- Parser PDF teks dan review UI: 3-5 hari.
- Pipeline gambar dan figural: 2-4 hari.
- Integrasi database/Ruang Belajar/Tryout: 2-5 hari.
- Testing end-to-end: 2-3 hari.

Estimasi review:

- PDF teks berkualitas tinggi: sekitar 1-2 menit per soal.
- PDF campuran teks/gambar: sekitar 2-4 menit per soal.
- Soal figural: sekitar 3-6 menit per soal.
- Dengan target 100 soal per batch, review diperkirakan 2-10 jam per batch.
- Untuk seluruh paket, estimasi 40-125 jam review manusia.

## Risiko

- PDF berbayar bisa memiliki format layout berbeda.
- Figural memerlukan pemotongan manual atau koreksi gambar.
- Pembahasan bisa berada di halaman/kolom yang berbeda.
- Opsi TKP bisa menggunakan skor 1-5, bukan kunci tunggal.
- Kunci atau pembahasan dapat salah transkripsi.
- Soal duplikat dari model lama dan paket baru.
- Lisensi atau kredit sumber perlu dicatat.

## Kriteria Selesai

Fitur dianggap selesai bila:

- [ ] Minimal satu batch TWK berhasil dari PDF sampai deployment publik.
- [x] Semua record batch pilot lolos validasi struktur dan provenance.
- [ ] Semua soal memiliki kunci atau skor TKP.
- [ ] Semua pembahasan tampil.
- [ ] Gambar figural tampil tanpa potong.
- [ ] Duplikasi terdeteksi.
- [ ] Ruang Belajar menampilkan soal batch.
- [ ] Tryout CAT menggunakan soal terreview.
- [ ] Tryout Bareng memakai urutan soal identik.
- [ ] Semua perubahan dapat di-rollback.
