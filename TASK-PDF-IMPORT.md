# PDF Soal CPNS: Import dan Publikasi

## Audit Akhir Model Baru Yudi

- [x] Koreksi soal Perbandingan Kuantitatif nomor 1 dan 2 (pangkat/superskrip, kunci nomor 2).
- [x] Hilangkan ambiguitas nomor 14 dengan mengganti opsi tambahan yang membuat jawaban ganda.
- [x] Koreksi pembahasan Optimasi Biaya nomor 3, 10, 18, 25, 26, dan 32.
- [x] Memulihkan soal Optimasi Biaya nomor 32 dari bank aktif dengan rute yang konsisten dengan pembahasan sumber.
- [x] Koreksi Nasionalisme nomor 28, serta memperbaiki dua opsi/pembahasan yang menyimpang secara editorial.
- [x] Koreksi kunci Figural nomor 16 dari C menjadi D berdasarkan pembahasan dan gambar.
- [x] Karantina Figural nomor 38 karena pola angka memiliki alternatif yang tidak ditetapkan secara unik oleh sumber.
- [x] Bersihkan 48 artefak footer dari Penalaran Induktif dan koreksi soal nomor 7 agar kondisinya tidak ambigu.
- [x] Selesaikan review manusia atas 230 soal Model Baru Yudi: 221 soal tetap aktif dan 9 soal Nasionalisme dikarantina karena opsi/kesimpulannya ambigu.
- [x] Selesaikan review visual 72 soal Figural: 71 aktif dan nomor 38 dikarantina karena pola tidak menghasilkan jawaban unik.
- [x] Selesaikan review 95 soal Analogi Model Lama: 89 aktif, 6 dikarantina karena opsi ganda, dan koreksi kunci nomor 37 dari D menjadi E.
- [x] Bangun ulang seluruh 17 shard setelah audit akhir; validasi strict lulus untuk 85.000 soal.
- [x] Jalankan tes fokus bank soal (4/4 lulus) dan production build (lulus).

Status lokal setelah import: bank berisi 6.156 soal, termasuk 1.137 soal CPNS by Yudi (973 Model Baru dan 164 Model Lama). Dari 530 soal staging baru, 529 sudah masuk bank lokal; 1 soal Bahasa Indonesia nomor 27 ditahan karena stem identik dengan nomor 12 dan bank mensyaratkan teks pertanyaan unik. PDF sumber tidak diubah. Shard sudah dibangun ulang; perubahan ini belum dideploy.

## Rekonsiliasi Angka dan Status Terkini

- Bank aktif `data/questions.json`: 6.156 soal — TWK 1.623, TIU 2.241, TKP 2.292. Validator strict lulus dan 17 shard tetap 85.000 soal (5.000 per modul).
- Koleksi CPNS by Yudi aktif: 1.137 soal — Model Baru 973, Model Lama 164.
- Angka lama `614` soal koleksi, `5.633` bank, dan TIU `2.172` pada bagian riwayat di bawah adalah snapshot sebelum audit akhir dan sudah tidak berlaku. Angka `5.239` pada bagian TIU Perbandingan Kuantitatif juga snapshot historis.
- Enam belas soal tetap dikarantina dan tidak masuk bank aktif: 9 TWK Nasionalisme (41–48, 50) karena kunci tidak unik, 6 TIU Analogi Model Lama (38, 40, 75, 82, 87, 94) karena relasi/opsi alternatif valid, dan 1 TIU Figural (38) karena pola cocok dengan dua opsi. Tidak ada perubahan karantina pada audit ini.
- Empat belas PDF tersisa sudah diekstrak ke staging lokal: 530 soal lolos ke staging, 529 dipromosikan ke bank lokal, 1 ditahan karena stem duplikat, dan 157 dikecualikan dengan alasan dan provenance. Shard lokal sudah dibangun ulang, tetapi belum ada deployment produksi. Status lisensi sumber tetap `user-asserted-not-independently-verified`.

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
- [x] Masukkan 41 soal yang lolos ke bank aktif; karantina 9 soal yang memiliki lebih dari satu jawaban yang dapat dibenarkan.
- [x] Sinkronkan manifest: shard TWK 5.000 soal, subkategori Nasionalisme 177 soal, total katalog 85.000 soal.
- [x] Review seluruh 50 soal; koreksi kunci nomor 28 dari C menjadi E karena isi soal dan pembahasannya mendukung E, serta simpan alasan karantina dan provenance untuk 9 soal.
- [x] Tandai sumber sebagai koleksi **CPNS by Yudi** dan tampilkan terpisah di direktori Ruang Belajar.
- [x] Verifikasi lokal sebelum audit akhir: koleksi membuka 50 soal dengan filter topik `TWK · Nasionalisme`; setelah audit, 41 soal tetap aktif.
- [x] Catat konfirmasi pengguna bahwa paket boleh digunakan dan ditampilkan ulang.
- [x] Review manusia atas isi, kunci, pembahasan, dan kandidat duplikasi.
- [x] Jalankan 85 tes, ESLint, TypeScript type-check, dan E2E Ruang Belajar di desktop/mobile.
- [x] Selesaikan production build.
- [x] Verifikasi deployment awal sebelum audit akhir: manifest 85.000 soal dan shard TWK 5.000 soal dengan 50 soal `CPNS by Yudi`.
- [x] Commit dan push implementasi (`9d3d61f`), lalu verifikasi deployment.

Ekstraksi dan provenance tetap tersimpan di `data/import-staging/twk-nationalisme.json`. Dalam audit akhir, 9 soal dengan opsi/kesimpulan ambigu dikeluarkan dari bank aktif. Nomor 28 memakai kunci E karena itulah jawaban yang didukung isi soal dan pembahasannya; PDF sumber tetap tidak diubah.

Pemeriksaan duplikasi pada audit akhir tidak menemukan soal-pilihan yang duplikat persis. Data produksi yang tercatat pada bagian ini adalah kondisi sebelum audit akhir; perubahan terbaru masih lokal dan belum dibangun ulang atau dideploy.

## Status Batch TIU Analogi

- [x] Ekstrak 95 soal beserta kunci dan pembahasan dari PDF TIU model lama.
- [x] Simpan halaman soal dan pembahasan untuk pelacakan sumber.
- [x] Validasi 95 nomor, lima opsi, kunci A-E, dan pembahasan.
- [x] Pertahankan satu soal yang persis sama dengan bank lama sebagai satu record sumber, bukan record ganda.
- [x] Tandai seluruh 95 soal sebagai koleksi `CPNS by Yudi`.
- [x] Masukkan 95 soal ke bank TIU dan hitung ulang 17 shard menjadi 5.000 soal per modul.
- [x] Review seluruh 95 soal terhadap PDF: nomor, opsi, kunci, dan pembahasan; 94 kunci cocok dengan sumber, sedangkan nomor 37 dikoreksi dari D menjadi E setelah evaluasi analoginya.
- [x] Koreksi kunci nomor 37 dari D menjadi E berdasarkan hubungan analogi; bersihkan artefak header/footer hasil ekstraksi.
- [x] Karantina nomor 38, 40, 75, 82, 87, dan 94 karena lebih dari satu opsi dapat memenuhi relasi soal.
- [x] Jalankan validasi data, suite tes, ESLint terarah, production build, dan E2E desktop/mobile.
- [x] Commit dan push implementasi (`db8571b`).
- [x] Verifikasi deployment: shard TIU live berisi 5.000 soal, termasuk 95 soal sumber `CPNS by Yudi` dengan subtopik `Analogi`.

Ekstraksi staging tersedia di `data/import-staging/tiu-analogi.json`. Angka koleksi dan bank pada catatan impor awal di atas adalah snapshot sebelum audit akhir. Setelah review, 89 soal Analogi aktif dan enam nomor yang ambigu hanya disimpan sebagai entri karantina beserta alasan dan provenance sumber.

## Status Batch TIU Hitung Cepat

- [x] Ekstrak 55 soal beserta kunci dan pembahasan dari PDF `1 - HITUNG CEPAT.pdf`.
- [x] Simpan halaman soal dan pembahasan untuk pelacakan sumber.
- [x] Validasi 55 nomor, lima opsi, kunci A-E, dan pembahasan.
- [x] Pertahankan seluruh 55 soal sebagai batch sumber; tidak ada stem persis sama dengan bank lama.
- [x] Tandai seluruh 55 soal sebagai koleksi `CPNS by Yudi` dengan subtopik `Hitung Cepat`.
- [x] Masukkan 55 soal ke bank TIU dan hitung ulang 17 shard menjadi 5.000 soal per modul.
- [x] Review manusia atas seluruh 55 soal, termasuk perhitungan dan kecocokan kunci dengan PDF.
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
- [x] Review manusia atas seluruh 20 soal, termasuk kunci dan pembahasan.
- [x] Jalankan validasi data, 85 unit tes, ESLint terarah, dan production build.
- [ ] Selesaikan E2E desktop penuh; rerun desktop melewati koleksi dan gagal pada timeout workspace PPPK Teknis Pendidikan, sedangkan mobile full pass.
- [x] Commit dan push implementasi (`b6a65ea`).
- [x] Verifikasi deployment: shard TIU live berisi 5.000 soal, termasuk 20 soal sumber `CPNS by Yudi` dengan subtopik `Perbandingan Kuantitatif`.

Ekstraksi staging tersedia di `data/import-staging/tiu-perbandingan-kuantitatif.json`. Koleksi CPNS by Yudi sekarang mencakup 220 soal: 50 TWK Nasionalisme, 95 TIU Analogi, 55 TIU Hitung Cepat, dan 20 TIU Perbandingan Kuantitatif. Bank seed menjadi 5.239 soal dengan kategori TWK 1.435, TIU 1.769, dan TKP 2.035. (Snapshot historis sebelum audit akhir; angka terkini lihat Rekonsiliasi Angka dan Status Terkini.)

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
- [x] Review manusia atas seluruh 65 soal; cocokkan kunci dengan PDF dan koreksi redaksi/pembahasan pada nomor 10, 12, 14, 44, 45, dan 60.

Ekstraksi staging tersedia di `data/import-staging/tiu-penalaran-induktif.json`. Angka 285 soal pada ringkasan impor awal adalah snapshot sebelum audit akhir Nasionalisme; jumlah final ada pada ringkasan audit di bagian atas dokumen.

## Status Batch TIU Optimasi Biaya

- [x] Ekstrak 40 soal dari PDF `7 - OPTIMASI BIAYA.pdf` beserta kunci, pembahasan, dan halaman sumber.
- [x] Bersihkan running header/footer PDF yang sempat terbaca sebagai bagian opsi.
- [x] Periksa 3 kandidat kemiripan dalam batch; variasi angka/konteks berbeda sehingga bukan duplikat persis.
- [x] Pada tahap awal, tahan nomor 32 karena tabel rute dan pembahasannya tidak konsisten; setelah koreksi editorial berdasarkan tabel sumber, masukkan kembali sehingga 40 soal aktif.
- [x] Jalankan validator strict, tes fokus data/katalog, dan ESLint pada berkas TypeScript terkait.
- [x] Verifikasi deployment awal: shard TIU pernah berisi 39 soal Optimasi Biaya sebelum nomor 32 dikoreksi dan dimasukkan kembali; rebuild final masih tercatat pada ringkasan audit.
- [x] Verifikasi pencarian/filter Model Baru di browser production desktop dan mobile: koleksi 324 soal, Model Baru 229 soal.
- [ ] E2E alur Ruang Belajar penuh masih gagal kemudian saat memuat shard PPPK Teknis Pendidikan; tes fokus Yudi lulus.
- [x] Review manusia atas seluruh 40 soal, termasuk nomor 32 setelah koreksi editorial.

Ekstraksi 40 soal tersedia di `data/import-staging/tiu-optimasi-biaya.json`; semua 40 soal, termasuk nomor 32 setelah koreksi, sudah direview.

## Status Batch TIU Pola, Kecukupan, Silogisme, Figural, dan Analitis

- [x] Inventarisasi lima PDF: Pola Bilangan 94 soal, Kecukupan Data 50, Silogisme 43, Figural 72, dan Analitis dan Soal Cerita 40.
- [x] Tambahkan dukungan parser untuk mengarantina nomor soal bermasalah sambil menyimpan teks sumber dan halaman asal di staging.
- [x] Ekstrak dan review 49 soal Kecukupan Data; nomor 10 awalnya ditahan karena pembahasan menyebut Rian, padahal pernyataan sumber menyebut Adi.
- [x] Pada review awal, tahan 11 soal Silogisme karena kunci/pembahasan tidak mengikuti premis atau terdapat jawaban ganda; seluruhnya kemudian diperbaiki secara editorial dan diterbitkan.
- [x] Ekstrak 39 soal Analitis dan Soal Cerita; nomor 35 awalnya ditahan karena PDF hanya memuat opsi A-D. Opsi E kini dilengkapi dari tabel sumber.
- [x] Pada ekstraksi teks awal, tahan soal Pola Bilangan karena tabel/kotak tidak terbaca; setelah render visual, seluruh 94 soal ditranskripsikan dan diterbitkan.
- [x] Ekstrak 72 soal Figural sebagai screenshot crop; setelah review, 71 soal aktif dan nomor 38 dikarantina karena pola tidak menghasilkan jawaban unik.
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
- [x] Review seluruh soal Analitis; 34 soal diterbitkan lebih dulu. Enam soal yang ditahan, termasuk nomor 35, kemudian dikoreksi berdasarkan sumber dan diterbitkan.
- [x] Koreksi artefak ekstraksi tabel yang terseret antarhalaman pada soal 22, 37, 39, dan 40 berdasarkan data PDF sumber.
- [x] Tambahkan 34 soal Analitis yang lolos review ke bank TIU dan bangun ulang 17 shard.
- [x] Verifikasi shard TIU production memuat 34 soal Analitis dan tidak memuat soal yang dikarantina.
- [x] Verifikasi UI production desktop/mobile: koleksi 439 soal, Model Baru 344 soal, dan filter Analitis tampil.
- [x] Transkripsikan dan review visual soal Pola Bilangan nomor 1–4 dan 6–11 sebagai tabel teks; nomor 5 kemudian dikonfirmasi secara visual dengan pola per baris.
- [x] Tambahkan 10 soal Pola Bilangan yang lolos ke bank TIU.
- [x] Publikasikan 79 soal tambahan Pola Bilangan dari staging ke bank aktif; setelah review sumber lanjutan, seluruh 94 soal aktif dan nomor 5, 28, 49, 64, dan 70 memiliki jawaban serta pembahasan terkoreksi.
- [x] Bangun ulang 17 shard menjadi 85.000 soal dan verifikasi shard TIU memuat batch Pola Bilangan Yudi; jumlah final setelah koreksi adalah 94.
- [x] Ekstrak 72 soal Figural menjadi screenshot crop soal/opsi dari PDF dan simpan sebagai aset `public/data/figural/*.png`.
- [x] Tambahkan 71 soal Figural yang lolos review beserta kunci dan pembahasan sumber ke bank aktif dengan `imageSrc` dan provenance halaman PDF.
- [x] Bangun ulang 17 shard setelah tambahan Kecukupan Data dan Pola Bilangan.
- [x] Verifikasi deployment sebelumnya: bank 5.469 soal, koleksi Yudi 450 soal, dan filter Pola Bilangan 10 soal tampil.
- [x] Render seluruh halaman soal dan pembahasan Pola Bilangan; transkripsikan dan cocokkan seluruh 94 nomor serta catat asal halaman.
- [x] Koreksi salah ketik yang dapat dipastikan pada nomor 14 (hasil 67, bukan 47), nomor 19 (indeks U88, bukan U18), nomor 74 (nilai 96, bukan 98), dan nomor 88 (hasil -18); bersihkan header PDF yang terseret ke opsi lintas halaman.
- [x] Pada pemeriksaan awal, tahan nomor 28 karena label opsi ganda (D/D, E/E, F); label kemudian dinormalisasi A–E dan nilai 22 diverifikasi dengan rumus baris.
- [x] Tinjau kandidat kemiripan nomor 13/16 serta 24/25/30; pertahankan karena target/pola dan tabel sumbernya berbeda.
- [x] Pada pemeriksaan awal, tahan nomor 49, 64, dan 70 karena kunci sumber bertentangan dengan pola/hitungan; angka tabel nomor 49 dan kunci ketiganya dikoreksi dengan catatan editorial.
- [x] Simpan 65 soal yang baru direview di staging pada tahap antara; setelah review final, seluruh batch Pola Bilangan diterbitkan.
- [x] Selesaikan review 22 soal yang sebelumnya dikarantina (5 Pola Bilangan, 11 Silogisme, dan 6 Analitis); perbaiki opsi/kunci yang bermasalah, simpan alasan koreksi editorial, lalu masukkan ke bank aktif.

Staging teks tersimpan di `data/import-staging/tiu-kecukupan-data.json`, `data/import-staging/tiu-silogisme.json`, `data/import-staging/tiu-analitis-soal-cerita.json`, `data/import-staging/tiu-pola-bilangan.json`, dan `data/import-staging/tiu-figural.json`. Kecukupan Data memuat 50 soal yang lolos review. Seluruh 43 soal Silogisme dan 40 soal Analitis kini aktif; soal yang sebelumnya ditahan diperbaiki secara editorial berdasarkan premis, tabel, opsi, dan halaman pembahasan sumber. Seluruh 94 soal Pola Bilangan aktif; lima nomor yang sebelumnya ditahan kini memiliki solusi terverifikasi atau koreksi sumber yang dijelaskan di pembahasan. Staging Figural memuat 71 soal aktif dan satu soal karantina (nomor 38); semua soal aktif menggunakan screenshot crop beserta kunci dan pembahasan sumber.

Setelah audit 230 soal Model Baru, review Figural, dan import 14 PDF tersisa, koleksi CPNS by Yudi berisi 1.137 soal aktif (Model Baru 973, Model Lama 164). Bank seed berjumlah 6.156 soal: TWK 1.623, TIU 2.241, dan TKP 2.292. Enam belas soal tetap dikarantina di staging dan tidak masuk bank aktif: 9 soal Nasionalisme (nomor 41–48, 50), 6 soal Analogi (nomor 38, 40, 75, 82, 87, 94), dan 1 soal Figural (nomor 38). Satu soal Bahasa Indonesia nomor 27 ditahan karena stem identik dengan nomor 12.

## Status Import Empat Belas PDF Tersisa (Bank Lokal)

Seluruh PDF tersisa telah diekstrak ke batch staging baru tanpa menimpa file staging lama. Dua belas batch dengan item sudah dipromosikan ke bank lokal; dua batch yang pembahasannya hanya gambar tetap `staging-only`. Tidak ada deployment produksi. Status lisensi tetap `user-asserted-not-independently-verified`, dan review manusia tetap `pending-human-review`.

| PDF sumber | Model | Total blok | Staging | Diimpor | Dikecualikan | Catatan |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| TWK/2 - Integritas.pdf | Model Baru | 50 | 49 | 49 | 1 | Nomor 30 hanya punya opsi A–D. |
| TWK/3 - Bela Negara.pdf | Model Baru | 50 | 50 | 50 | 0 | — |
| TWK/4 - Pilar Negara.pdf | Model Baru | 50 | 49 | 49 | 1 | Nomor 17 hanya punya opsi A–D. |
| TWK/5 - Bahasa Indonesia.pdf | Model Baru | 50 | 50 | 49 | 0 | Nomor 27 ditahan: stem identik dengan nomor 12; bank mensyaratkan stem unik. |
| TIU/MODEL LAMA - TIU ( Buat Belajar )/1 - Pecahan dan Desimal.pdf | Model Lama | 56 | 0 | 0 | 56 | Pembahasan hanya gambar tulisan tangan halaman 5–8; tetap staging untuk transkripsi manual. |
| TIU/MODEL LAMA - TIU ( Buat Belajar )/2 - Deret Angka.pdf | Model Lama | 56 | 0 | 0 | 56 | Pembahasan hanya gambar tulisan tangan halaman 6–9; tetap staging untuk transkripsi manual. |
| TIU/MODEL LAMA - TIU ( Buat Belajar )/3 - Perbandingan Kuantitatif Cerita.pdf | Model Lama | 45 | 45 | 45 | 0 | — |
| TIU/MODEL LAMA - TIU ( Buat Belajar )/4 - Hubungan Kuantitas  X dan Y.pdf | Model Lama | 30 | 30 | 30 | 0 | — |
| TKP/1 - Pelayanan Publik.pdf | Model Baru | 50 | 46 | 46 | 4 | Skor tidak unik: 14, 20, 21, 23. |
| TKP/2 - Profesionalisme.pdf | Model Baru | 50 | 39 | 39 | 11 | Skor tidak unik: 11, 13, 14, 15, 16, 19, 20, 21, 47; sumber rusak: 40, 41. |
| TKP/3 - Jejaring Kerja.pdf | Model Baru | 50 | 35 | 35 | 15 | Skor tidak unik: 12, 13, 16, 17, 18, 19, 20, 24, 25, 26, 28, 29, 30; sumber rusak: 10, 11. Nomor 38 punya ketidaksesuaian huruf jawaban vs rubrik sumber; tetap pending review. |
| TKP/4 - Sosial Budaya.pdf | Model Baru | 50 | 45 | 45 | 5 | Skor tidak unik: 15, 17, 26, 30, 37. Nomor 25, 34, 39, 40 punya ketidaksesuaian huruf jawaban vs rubrik; tetap pending review. |
| TKP/5 - TIK.pdf | Model Baru | 50 | 49 | 49 | 1 | Nomor 32 label opsi C hilang/teks B–C menyatu; nomor 29 dipetakan ulang lewat teks opsi menjadi A=1, B=2, C=3, D=5, E=4. |
| TKP/6- Anti Radikalisme.pdf | Model Baru | 50 | 43 | 43 | 7 | Skor tidak unik: 13, 15, 16, 19, 25, 26, 37. |

Total: 530 soal staging, 529 diimpor ke bank lokal, 1 ditahan karena stem duplikat, 157 dikecualikan, dan 1 kandidat duplikat same-batch. Setiap soal TKP menyimpan `tkpScores` A–E bernilai 1–5 unik dengan `jawaban: null`; teks pembahasan sumber dipertahankan lengkap (hanya spasi/baris dinormalisasi). Setiap entri `excludedItems` menyimpan `reason` serta sumber lengkap (`pdf`, halaman, baris, koleksi, model).

Staging baru: `twk-integritas.json`, `twk-bela-negara.json`, `twk-pilar-negara.json`, `twk-bahasa-indonesia.json`, `tiu-pecahan-dan-desimal.json`, `tiu-deret-angka.json`, `tiu-perbandingan-kuantitatif-cerita.json`, `tiu-hubungan-kuantitas-x-y.json`, `tkp-pelayanan-publik.json`, `tkp-profesionalisme.json`, `tkp-jejaring-kerja.json`, `tkp-sosial-budaya.json`, `tkp-teknologi-informasi.json`, dan `tkp-anti-radikalisme.json`. Batch yang diimpor berstatus `imported-to-local-bank` dengan metadata `promotion`; batch Pecahan dan Deret tetap `staging-only`.

## Struktur Rumah Koleksi CPNS by Yudi

- [x] Pertahankan satu kartu induk `CPNS by Yudi` di direktori Ruang Belajar.
- [x] Sediakan pilihan rumah `Model Baru` dan `Model Lama` di dalam kartu induk.
- [x] Kelompokkan Analogi dari folder sumber `MODEL LAMA` ke Model Lama.
- [x] Kelompokkan materi lain yang pengguna konfirmasi sebagai Model Baru.
- [x] Tampilkan jumlah soal dan subtopik per model sebelum membuka bank soal.

Untuk mengulang ekstraksi secara lokal: `python scripts/import_pdf_batch.py --source "<path-ke-PDF>"` (tambahkan `--overwrite` untuk mengganti file staging yang sudah ada). Untuk menahan soal yang tidak konsisten dengan sumber, tambahkan `--exclude-question "NOMOR=alasan"` untuk setiap nomor; teks mentah dan halaman asalnya disimpan di `excludedItems`. Untuk batch yang pembahasannya hanya berupa gambar tanpa teks digital, gunakan `--hold-all "alasan"` agar seluruh soal masuk `excludedItems` tanpa memaksa pembuatan kunci. Untuk kategori TKP, parser mengekstrak rubrik skor A–E ke `tkpScores`, membiarkan `jawaban: null`, dan otomatis mengecualikan blok dengan skor tidak unik.

Setelah batch staging disetujui, promosikan ke bank lokal dengan `python scripts/promote_import_staging.py --include <file-staging.json> ...` (tambahkan `--dry-run` untuk simulasi). Script memvalidasi item, menolak tabrakan ID, dan menahan item dengan stem duplikat agar validator strict tetap lulus. Setelah promosi, jalankan `node scripts/packs/build-all-packs.mjs`, `npm run validate:questions`, tes, dan `npm run build`.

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

## Import TKP Sahatu / Tegar (20 Desember 2026)

- [x] Ekstrak 19 PDF latihan: 18 paket topik dan 1 paket campuran, masing-masing 20 soal.
- [x] Pertahankan lima pilihan, skor TKP 1–5, pembahasan lengkap, tabel alasan, dan provenance halaman sumber.
- [x] Tambahkan enam PDF modul TKP sebagai bahan unduhan di halaman materi terkait.
- [x] Deteksi 380/380 soal; tidak ada soal tertahan atau kandidat duplikasi pada batch ini.
- [x] Promosikan 380 soal ke bank lokal dan bangun ulang shard TKP.
- [x] Audit struktur: setiap soal punya lima opsi, rubrik skor unik 1–5, pembahasan dan halaman provenance; validator strict dan production build lulus.
- [ ] Review manusia seluruh kunci/rubrik dan pembahasan.
- [ ] Deploy produksi setelah review.

Koleksi `sahatu-tkp` berisi 380 soal: Adaptasi TIK 60, Anti Radikalisme 60, Jejaring Kerja 60, Pelayanan Publik 60, Profesionalisme 60, Sosial Budaya 60, dan Campuran 20. Batch staging disimpan pada `data/import-staging/tkp-sahatu-*.json`; perubahan masih lokal dan status item tetap `pending` sampai review manusia.
