# Audit bank SKD

Bank aktif dipilih dari data soal yang sudah ada dan dicocokkan dengan PDF pada empat koleksi soal yang diberikan. Folder materi TWK diperiksa sebagai referensi materi dan tidak digunakan untuk membuat soal baru.

## Hasil

| Koleksi | Soal aktif |
| --- | ---: |
| CPNS by Yudi | 763 |
| Sahatu TIU | 1.408 |
| Sahatu TWK | 986 |
| Sahatu TKP | 380 |
| Total | 3.537 |

Rincian per ID tersedia di `data/skd-source-audit.json`. Daftar ID aktif berada di `data/skd-curated-ids.json`. Berkas sumber PDF dan data soal asal tidak diubah.

Pencocokan memperhitungkan teks pendek, kunci lintas baris, dan identitas gambar soal figural. Pemeriksaan meliputi kategori, kelengkapan pertanyaan dan opsi, kunci atau skor TKP tercetak, kecocokan teks dan pembahasan, keberadaan gambar, serta duplikasi teks persis setelah normalisasi. Sebanyak 782 dari 4.319 kandidat masih di luar pemakaian aktif. Sebagian memiliki format PDF yang sulit dicocokkan, sehingga pengecualian tidak selalu berarti soalnya salah. Periksa alasan per ID sebelum mengaktifkannya. Pemeriksaan otomatis ini belum membuktikan kebenaran semantik setiap pembahasan atau mendeteksi seluruh duplikat yang ditulis ulang. Status peninjauan lama dicatat per item.

## Menjalankan ulang

Dari direktori aplikasi, jalankan `python scripts/audit-skd-sources.py` untuk melihat ringkasan. Dengan PyMuPDF terpasang, tambahkan `--write` untuk memperbarui daftar kurasi dan laporan turunan. Jalankan `node scripts/packs/curated-skd.mjs` untuk memperbarui tiga paket SKD turunan dan manifest.

Tryout memilih soal di server sesuai kuota paket yang sudah ada. Jika sumber atau fokus pilihan tidak mencukupi, sisa kuota diambil dari kategori yang sama. Bank soal dimuat per 15 item, pembahasan tersimpan per 20 item, dan latihan cepat maksimal 25 item. Penyimpanan offline dilakukan atas permintaan dan ditulis per halaman.
