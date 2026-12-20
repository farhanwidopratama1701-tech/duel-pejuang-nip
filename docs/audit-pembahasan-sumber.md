# Audit sumber PDF dan pembahasan

Status audit konten: pemeriksaan sumber dan pencocokan visual seluruh gambar figural selesai.

## Cakupan yang terverifikasi

- Bank berisi 9.181 soal: 4.162 memiliki metadata sumber PDF dan 5.019 belum memiliki metadata sumber.
- Pemeriksaan metadata memetakan 4.162 soal ke 145 PDF soal berbeda. Tidak ada tautan PDF hilang atau nama PDF ambigu.
- Pemindaian folder paket sumber lokal menemukan 167 file PDF (soal dan materi).
- Modul pra-belajar hitungan TIU mencantumkan rujukan halaman soal/pembahasan dari 31 PDF untuk 1.113 butir numerik bersumber. Panduan penalaran non-hitungan TIU mencantumkan 34 PDF untuk 1.185 butir bersumber. Judul file, kategori, dan rentang halaman ditampilkan dalam modul agar ringkasan bisa dibandingkan dengan sumbernya.
- Modul sejarah TWK dan TKP menautkan PDF materi Sahatu yang menjadi bahan pembanding. Butir yang tidak memiliki metadata sumber tetap diberi penanda belum terverifikasi.
- Butir tanpa sumber sekarang diberi label **Sumber PDF belum diverifikasi** pada Belajar, review Tryout, dan pembahasan ruang.
- Redaksi aktif yang telah diedit tetap dipertahankan. Contoh `yudi-tiu-silogisme-024`: opsi B aktif memuat dua syarat dari premis; redaksi PDF asli dan pembahasan PDF disimpan sebagai catatan sumber yang bisa dibuka.

## Hasil pemeriksaan otomatis

Pencocokan token memeriksa teks soal/opsi terhadap halaman `questionPages`, dan pembahasan terhadap `explanationPages`. Ini hanya alat pencari kandidat perbedaan; hasil rendah tidak otomatis berarti konten hilang karena PDF dapat memakai tabel, rumus, font/glyph khusus, gambar, atau redaksi editorial yang sudah dikoreksi.

- 293 butir terdeteksi sebagai gambar/figural atau memiliki teks PDF yang tidak cukup untuk pemeriksaan teks. Seluruh 263 aset gambar memiliki sumber PDF dan halaman yang tersedia. Pencocokan fitur visual menemukan kecocokan pada halaman sumber untuk 247 aset. Enam belas kandidat dengan skor di bawah ambang dicocokkan manual satu per satu dan semuanya cocok dengan soal pada halaman sumber. Hasil per aset tercatat di [audit-gambar-figural.csv](audit-gambar-figural.csv). Tidak ada aset hilang atau salah halaman.
- 1 butir teks/opsi masih berada di bawah ambang pencocokan: `yudi-tiu-pola-bilangan-049`. Perbedaan ini sudah ditinjau secara visual: redaksi aktif tetap versi koreksi app, sedangkan tabel dan catatan pembahasan asli PDF tersimpan di `sourceNote`.
- 30 pembahasan berada di bawah ambang pencocokan teks. Seluruh kandidat sudah dicocokkan dengan halaman PDF yang tercatat; potongan soal dan pembahasan asli sekarang tersimpan sebagai catatan sumber. Empat belas butir numerik mendapat langkah hitung terpisah. Ambang token tetap bukan bukti konten salah.
- Pemeriksaan visual tabel menemukan ketidaksesuaian pada `yudi-tiu-pola-bilangan-091`: PDF meminta nilai X tetapi sel pertama berisi 0, sedangkan pembahasan PDF menghitung 1. Versi aktif menandai sel itu X; nilai/kunci A tetap 1 dan sel asli 0 disimpan di catatan sumber.

## Batas audit

Tautan sumber dan nomor halaman untuk semua butir yang memiliki metadata sudah terpetakan. Semua 263 aset gambar figural sudah dicocokkan dengan halaman sumber: 247 melalui kecocokan fitur visual dan 16 melalui pemeriksaan visual manual setelah skor otomatis rendah. Kandidat perbedaan teks pembahasan sudah memiliki catatan sumber dan langkah matematika terpilih. Batas yang masih berlaku adalah 5.019 soal tanpa metadata; soal tersebut belum dapat dipasangkan ke PDF dan tetap ditandai belum terverifikasi.

## Aturan perubahan konten

- Pertahankan stem aktif, semua opsi, kunci, dan hasil akhir.
- Jika redaksi aktif berbeda karena koreksi editorial, simpan redaksi/pembahasan PDF di `sourceNote`; jangan menimpa koreksi aktif.
- Untuk pembahasan hitungan yang masih sulit, pertahankan pembahasan sumber lengkap dan tambahkan langkah sederhana terpisah setelah verifikasi hitungannya.
- Rapikan pemenggalan paragraf/daftar tanpa menghilangkan teks sumber.

## Contoh pemeriksaan visual dan perapian hitung

- `yudi-tiu-pola-bilangan-049`: tabel PDF halaman 8 berisi `8 | 4 | 4`, `10 | 2 | 25`, `9 | 3 | X`. App mempertahankan revisi `6 | 2 | 9` pada baris kedua; tabel PDF asli tetap dapat dibuka sebagai catatan sumber. Langkah hitung aktif menjabarkan aturan kuadrat dari hasil pembagian dua angka pertama.
- `TGR-TIU-HITUNG-CEPAT-OPERASI-PECAHAN-2-50-SOAL-SAHATU-V1-0-048`: ekspresi dan opsi pecahan yang sebelumnya kehilangan tata letak pecahan sudah dirapikan ke bentuk `4 1/2`, `2/3`, dan seterusnya; kunci C dan nilai akhir 1 3/5 tetap. Pembahasan PDF dipertahankan di catatan sumber dan perhitungan dijabarkan pada bagian tersendiri.
- `yudi-tiu-pola-bilangan-091`: tabel sumber dan perbedaan sel X dicatat, lalu versi aktif dibuat konsisten dengan instruksi soal dan pembahasan sumber.
