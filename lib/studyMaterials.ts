import { formatSubkategori } from './gameLogic';
import type { Kategori, Question } from './types';

export interface StudyMaterialSection {
  heading: string;
  points: string[];
}

export interface StudyMaterialModule {
  id: string;
  kategori: Kategori;
  title: string;
  tagline: string;
  readMinutes: number;
  subcategories: string[];
  sections: StudyMaterialSection[];
  trapWarning: string;
}

export const STUDY_MATERIALS: StudyMaterialModule[] = [
  // ── TWK ────────────────────────────────────────────────────────────────
  {
    id: 'twk-pancasila',
    kategori: 'TWK',
    title: 'Pancasila & Sejarah Perumusan',
    tagline: 'BPUPKI, Piagam Jakarta, pengesahan PPKI, kedudukan & butir sila 1–5',
    readMinutes: 4,
    subcategories: ['pancasila', 'Pilar Negara'],
    sections: [
      {
        heading: 'Linimasa Perumusan Pancasila (Wajib Hafal)',
        points: [
          '1 Juni 1945: Pidato Ir. Soekarno di sidang BPUPKI I memperkenalkan istilah "Pancasila" (Hari Lahir Pancasila).',
          '22 Juni 1945: Panitia Sembilan merumuskan Piagam Jakarta (Jakarta Charter) dengan sila ke-1 "...dengan kewajiban menjalankan syariat Islam bagi pemeluk-pemeluknya".',
          '18 Agustus 1945: PPKI mengesahkan UUD 1945 & rumusan resmi Pancasila di Alinea IV Pembukaan (sila ke-1 diubah menjadi "Ketuhanan Yang Maha Esa" demi persatuan).',
        ],
      },
      {
        heading: 'Kedudukan & Sifat Pancasila',
        points: [
          'Dasar Negara (Philosophische Grondslag): sumber dari segala sumber hukum dan dasar penyelenggaraan negara.',
          'Pandangan Hidup Bangsa (Way of Life): pedoman sikap & perilaku sehari-hari warga Indonesia.',
          'Ideologi Terbuka: nilai dasarnya tetap, tetapi nilai instrumental & praksisnya fleksibel mengikuti perkembangan zaman (bukan nilai dasar yang diubah).',
        ],
      },
      {
        heading: 'Lambang & Inti Pengamalan Sila 1–5',
        points: [
          'Sila 1 (Bintang): Ketuhanan, toleransi antarumat beragama, tidak memaksakan agama.',
          'Sila 2 (Rantai): Kemanusiaan, kesetaraan derajat, anti-perundungan, menjunjung HAM.',
          'Sila 3 (Pohon Beringin): Persatuan Indonesia, cinta tanah air, mengutamakan kepentingan bangsa di atas pribadi/golongan.',
          'Sila 4 (Kepala Banteng): Musyawarah mufakat, menghargai pendapat, tidak memaksakan kehendak.',
          'Sila 5 (Padi & Kapas): Keadilan sosial, gotong royong, tidak bergaya hidup mewah/boros, menghormati hak orang lain.',
        ],
      },
    ],
    trapWarning:
      'Jangan tertukar 1 Juni (Hari Lahir Pancasila), 22 Juni (Piagam Jakarta), 18 Agustus (Pengesahan resmi di Pembukaan UUD 1945), dan 1 Oktober (Hari Kesaktian Pancasila).',
  },
  {
    id: 'twk-uud-tatanegara',
    kategori: 'TWK',
    title: 'UUD 1945 & Tata Negara',
    tagline: '4× Amandemen, pasal langganan SKD, serta tugas lembaga tinggi negara',
    readMinutes: 5,
    subcategories: ['uud1945', 'tata_negara', 'Pilar Negara'],
    sections: [
      {
        heading: 'Pasal-Pasal Paling Sering Keluar di SKD',
        points: [
          'Pasal 1 ayat (1): Negara Indonesia ialah Negara Kesatuan yang berbentuk Republik (tidak dapat diubah menurut Pasal 37 ayat 5).',
          'Pasal 27 ayat (3): Hak & kewajiban warga negara dalam upaya pembelaan negara.',
          'Pasal 28A–28J (Bab XA): Jaminan Hak Asasi Manusia (ditambahkan saat Amandemen II tahun 2000).',
          'Pasal 29 ayat (1) & (2): Negara berdasar Ketuhanan YME dan jaminan kemerdekaan beragama/beribadat.',
          'Pasal 30 ayat (1) & (2): Pertahanan dan keamanan melalui Sishankamrata (TNI/Polri kekuatan utama, rakyat kekuatan pendukung).',
          'Pasal 31–34: Pendidikan (anggaran min. 20% APBN/APBD), Kebudayaan, Perekonomian (kekeluargaan), dan Kesejahteraan Sosial (fakir miskin dipelihara negara).',
          'Pasal 35, 36, 36A, 36B: Bendera Merah Putih (35), Bahasa Indonesia (36), Lambang Garuda Pancasila & Bhinneka Tunggal Ika (36A), Lagu Indonesia Raya (36B).',
        ],
      },
      {
        heading: 'Lembaga Negara & Wewenangnya',
        points: [
          'MPR: mengubah & menetapkan UUD, melantik Presiden/Wapres. Amandemen UUD terjadi 4 kali (1999, 2000, 2001, 2002).',
          'DPR vs DPD: DPR memegang kekuasaan legislasi, anggaran, & pengawasan; DPD mengajukan/membahas RUU terkait otonomi daerah.',
          'Kekuasaan Kehakiman (Pasal 24): dilakukan oleh Mahkamah Agung (MA) & Mahkamah Konstitusi (MK). MK menguji UU terhadap UUD & memutus sengketa hasil pemilu. Komisi Yudisial (KY) bukan pelaku peradilan, melainkan pengusul hakim agung & penjaga kehormatan hakim.',
        ],
      },
    ],
    trapWarning:
      'Hati-hati membedakan Pasal 27 ayat (3) (Bela Negara) dengan Pasal 30 ayat (1) (Pertahanan & Keamanan), serta ingat KY tidak memutus perkara pengadilan.',
  },
  {
    id: 'twk-nasionalisme-bela-nkri',
    kategori: 'TWK',
    title: 'Nasionalisme, Bela Negara, NKRI & Bhinneka',
    tagline: 'Sishankamrata, wawasan nusantara, otonomi daerah, dan moderasi keberagaman',
    readMinutes: 4,
    subcategories: ['Nasionalisme', 'nasionalisme', 'Bela Negara', 'belanegara', 'nkri', 'bhinneka', 'bhineka'],
    sections: [
      {
        heading: 'Nasionalisme vs Patriotisme vs Chauvinisme',
        points: [
          'Nasionalisme: kesadaran berbangsa & cinta tanah air yang mengutamakan persatuan nasional.',
          'Patriotisme: sikap rela berkorban membela bangsa dan negara.',
          'Chauvinisme: cinta tanah air secara berlebihan hingga merendahkan bangsa lain (harus dihindari).',
        ],
      },
      {
        heading: '5 Nilai Dasar Bela Negara (Nonfisik bagi ASN)',
        points: [
          '1) Cinta tanah air, 2) Sadar berbangsa dan bernegara, 3) Setia pada Pancasila sebagai ideologi negara, 4) Rela berkorban untuk bangsa dan negara, 5) Kemampuan awal bela negara (termasuk bekerja profesional, bayar pajak, dan melawan hoaks).',
        ],
      },
      {
        heading: 'NKRI & Bhinneka Tunggal Ika',
        points: [
          'Bhinneka Tunggal Ika diambil dari Kitab Sutasoma karya Mpu Tantular (masa Majapahit): berbeda-beda tetapi tetap satu jua.',
          'Otonomi daerah menganut asas desentralisasi (penyerahan wewenang ke daerah), kecuali 6 urusan absolut pusat: politik luar negeri, pertahanan, keamanan, yustisi, moneter/fiskal nasional, dan agama.',
        ],
      },
    ],
    trapWarning:
      'Di soal TWK penalaran, jawaban bela negara bagi warga sipil/ASN hampir selalu berupa aksi profesional dan kepatuhan hukum, bukan angkat senjata.',
  },
  {
    id: 'twk-sejarah',
    kategori: 'TWK',
    title: 'Sejarah Kebangsaan & Pergerakan',
    tagline: 'Budi Utomo 1908, Sumpah Pemuda 1928, Rengasdengklok, hingga Proklamasi',
    readMinutes: 3,
    subcategories: ['Sejarah Kebangsaan', 'sejarah'],
    sections: [
      {
        heading: 'Tonggak Utama Pergerakan Nasional',
        points: [
          '20 Mei 1908 (Budi Utomo): digagas dr. Wahidin Sudirohusodo & dr. Soetomo — organisasi modern pertama (Hari Kebangkitan Nasional).',
          '28 Oktober 1928 (Kongres Pemuda II): diketuai Soegondo Djojopoespito, sekretaris Moh. Yamin — lahir Sumpah Pemuda (satu nusa, satu bangsa, satu bahasa) & lagu Indonesia Raya ciptaan W.R. Supratman.',
          '16 Agustus 1945 (Peristiwa Rengasdengklok): golongan muda mengamankan Soekarno–Hatta agar proklamasi segera dilakukan tanpa campur tangan Jepang.',
          '17 Agustus 1945: Proklamasi dibacakan di Jl. Pegangsaan Timur No. 56 Jakarta; naskah diketik Sayuti Melik.',
        ],
      },
    ],
    trapWarning:
      'Jangan tertukar pencipta lagu: Indonesia Raya (W.R. Supratman) vs Halo-Halo Bandung/Rayuan Pulau Kelapa (Ismail Marzuki) vs Syukur (H. Mutahar).',
  },
  {
    id: 'twk-integritas-bahasa',
    kategori: 'TWK',
    title: 'Integritas ASN & Bahasa Indonesia Baku',
    tagline: 'Gratifikasi, 9 nilai antikorupsi, kata baku KBBI, dan trik ide pokok',
    readMinutes: 4,
    subcategories: ['Integritas', 'integritas', 'Bahasa Indonesia', 'bahasa'],
    sections: [
      {
        heading: 'Integritas & Antikorupsi ASN',
        points: [
          'Integritas = keselarasan antara pikiran, ucapan, dan perbuatan meski tidak ada pengawas.',
          '9 Nilai Integritas KPK: Jujur, Peduli, Mandiri, Disiplin, Tanggung Jawab, Kerja Keras, Sederhana, Berani, dan Adil (ingat akronim: JuPeManDiTaKeSeBeA).',
          'Gratifikasi terkait jabatan wajib ditolak; jika terpaksa diterima (mis. dikirim diam-diam), wajib dilaporkan ke UPG instansi / KPK paling lambat 30 hari kerja.',
        ],
      },
      {
        heading: 'Kaidah Bahasa Indonesia & Kata Baku Langganan SKD',
        points: [
          'Kata Baku: sistem (bukan sistim), nasihat (bukan nasehat), risiko (bukan resiko), objek (bukan obyek), kualitas (bukan kwalitas), jadwal (bukan jadual), apotek (bukan apotik), analisis (bukan analisa).',
          'Hukum Peluluhan K-T-S-P: awalan me- meluluhkan huruf pertama K, T, S, P bila diikuti vokal (me- + pengaruh → memengaruhi, bukan mempengaruhi; me- + ubah → mengubah, bukan merubah).',
          'Ide Pokok Paragraf: cari kalimat utama (awal/akhir/campuran) lalu rangkum inti umum yang menaungi seluruh kalimat penjelas.',
        ],
      },
    ],
    trapWarning:
      'Bila atasan memerintahkan pelanggaran hukum/manipulasi data, jawaban berintegritas selalu menolak dengan santun disertai data faktual — bukan patuh buta dan bukan langsung membocorkan ke media sosial.',
  },

  // ── TIU ────────────────────────────────────────────────────────────────
  {
    id: 'tiu-verbal',
    kategori: 'TIU',
    title: 'TIU Verbal: Sinonim, Antonim & Analogi',
    tagline: 'Akar kata serapan, jebakan antonim di soal sinonim, & kalimat jembatan analogi',
    readMinutes: 4,
    subcategories: ['sinonim', 'antonim', 'Analogi', 'analogi', 'verbal_sinonim', 'verbal_analogi', 'Analogi Berbentuk Kalimat'],
    sections: [
      {
        heading: 'Trik Cepat Sinonim (=) & Antonim (><)',
        points: [
          'Waspadai Jebakan Antonim: di soal Sinonim, pembuat soal hampir selalu menaruh lawan katanya di Opsi A (misal KOMPREHENSIF = ... → opsi A "Parsial" itu antonimnya, jawabannya "Menyeluruh").',
          'Kenali Awalan Serapan: pro- (maju) >< re- (mundur); homo- (sama) >< hetero- (beragam); eu- (halus) >< dis- (kasar); eks-/ex- (keluar) >< im-/in- (masuk); kon- (menuju satu) >< di- (menyebar).',
          'Pasangan Wajib Hafal: Eksplisit (tersurat) >< Implisit (tersirat); Rigid (kaku) >< Fleksibel; Sporadis (jarang) >< Kontinu; Surplus >< Defisit; Konkret >< Abstrak.',
        ],
      },
      {
        heading: 'Trik "Kalimat Jembatan" untuk Analogi',
        points: [
          'Buat 1 kalimat penghubung spesifik dari kata kiri ke kanan. Contoh: "STETOSKOP digunakan oleh DOKTER" → uji ke opsi: "CANGKUL digunakan oleh PETANI".',
          'Arah hubungan harus IDENTIK (jangan terbalik!). Tepung → Roti (bahan → hasil) TIDAK sama dengan Benang ← Kapas (hasil ← bahan).',
        ],
      },
    ],
    trapWarning:
      'Selalu cek tanda soal (= untuk sinonim vs >< untuk antonim) sebelum memilih, karena di bawah tekanan waktu mata sering terkecoh!',
  },
  {
    id: 'tiu-silogisme',
    kategori: 'TIU',
    title: 'TIU Silogisme & Logika Penarikan Kesimpulan',
    tagline: 'Modus Ponens, Modus Tollens, aturan Semua+Sebagian, & fallacy implikasi',
    readMinutes: 4,
    subcategories: ['Silogisme', 'silogisme', 'logika_silogisme'],
    sections: [
      {
        heading: '4 Aturan Emas Penarikan Kesimpulan Sah',
        points: [
          'Modus Ponens: Jika P maka Q. P terjadi → pasti Q terjadi.',
          'Modus Tollens: Jika P maka Q. Tidak Q → pasti Tidak P. (Contoh: Jika hujan → jalan basah; jalan tidak basah → tidak hujan).',
          'Silogisme Rantai: Jika P→Q dan Q→R, maka sah disimpulkan P→R.',
          'Aturan Kuantor: Jika ada 1 premis "Semua" dan 1 premis "Sebagian/Beberapa", kesimpulan sahnya WAJIB "Sebagian/Beberapa" (tidak boleh "Semua").',
        ],
      },
      {
        heading: 'Jebakan Logika yang Sering Menipu',
        points: [
          'Jebakan Membalik Implikasi (Affirming the Consequent): "Jika lulus CPNS → kerja di pemerintah. Dina kerja di pemerintah." TIDAK bisa disimpulkan Dina lulus CPNS (bisa lewat jalur lain/PPPK!).',
          'Mengingkari Anteseden: "Jika rajin → lulus. Budi tidak rajin." TIDAK otomatis tidak lulus (tidak ada info di premis tentang akibat jika tidak rajin).',
        ],
      },
    ],
    trapWarning:
      'Jangan pernah menggunakan asumsi pengetahuan luar premis! Bila premis menyebut "Semua burung bisa berkicau", ikuti saja premisnya.',
  },
  {
    id: 'tiu-analitis',
    kategori: 'TIU',
    title: 'TIU Analitis (Urutan, Jadwal, Posisi & Silsilah)',
    tagline: 'Cara cepat menggambar garis posisi, simbol >, <, dan eliminasi syarat',
    readMinutes: 3,
    subcategories: ['Analitis', 'logika'],
    sections: [
      {
        heading: 'Notasi Coretan Cepat 5 Detik',
        points: [
          'Soal Tinggi/Nilai/Umur: langsung tulis simbol > atau <. Contoh: "D di atas A, C di bawah B, A di atas B" → D > A > B > C.',
          'Soal Kursi/Antrean: gambar slot bernomor [1][2][3][4][5] lalu isi dulu posisi yang PASTI (mis. "D di ujung kiri").',
          'Soal Hari/Modulo 7: setiap 7 hari kembali ke hari yang sama. Untuk N hari lagi, cukup hitung sisa bagi (N mod 7)! Contoh: 100 hari lagi → 100 = 7×14 + 2 → maju 2 hari saja.',
          'Perhatikan kata kunci waktu: "besok" = +1 hari, "lusa" = +2 hari.',
        ],
      },
    ],
    trapWarning:
      'Baca ulang kalimat syarat "tepat di sebelah" (harus bersebelahan langsung) vs "di sebelah kanan/di depan" (boleh ada jeda orang lain di antaranya).',
  },
  {
    id: 'tiu-deret',
    kategori: 'TIU',
    title: 'TIU Deret Angka & Deret Huruf',
    tagline: '6 pola wajib cek berurutan dan trik huruf E-J-O-T-Y',
    readMinutes: 4,
    subcategories: ['Deret Angka', 'deret', 'numerik_deret'],
    sections: [
      {
        heading: 'Urutan Cek Pola Deret Angka (10–15 Detik)',
        points: [
          '1) Cek Selisih (+ / -) tingkat 1 dan tingkat 2 (mis. beda +2, +4, +6, +8 atau +1, +2, +3).',
          '2) Cek Rasio (× / :) bila angka melonjak sangat cepat atau mengecil drastis.',
          '3) Cek Kombinasi ×2±k (mis. ×2+1, ×2-1, ×2+2).',
          '4) Cek Fibonacci / Tribonacci: suku = jumlah 2 (atau 3) suku sebelumnya.',
          '5) Cek Bilangan Spesial: Kuadrat (1,4,9,16,25,36,49,64...), Kubik (1,8,27,64,125...), Prima (2,3,5,7,11,13,17...).',
          '6) Cek Deret Larik Ganda (lompat 1 atau 2 suku) bila angka naik-turun tidak beraturan.',
        ],
      },
      {
        heading: 'Trik Cepat Deret Huruf: Patokan E-J-O-T-Y',
        points: [
          'Hafal 5 jangkar alfabet: E=5, J=10, O=15, T=20, Y=25 (Z=26). Ubah huruf ke angka agar pola (+3, kuadrat 1-4-9-16-25, dsb.) langsung terlihat.',
        ],
      },
    ],
    trapWarning:
      'Angka 15 sering menjebak di deret bilangan prima setelah 13 (15 bukan prima karena 3×5; prima berikutnya 17).',
  },
  {
    id: 'tiu-berhitung-kuantitatif',
    kategori: 'TIU',
    title: 'TIU Berhitung Cepat & Perbandingan P vs Q',
    tagline: 'Pecahan istimewa, identitas aljabar, trik ×25, dan simetri persentase',
    readMinutes: 4,
    subcategories: ['Berhitung', 'aritmatika', 'numerik_aritmatika', 'Perbandingan Kuantitatif', 'numerik_perbandingan'],
    sections: [
      {
        heading: 'Hafalan Pecahan & Pangkat Istimewa',
        points: [
          '12,5% = 1/8 | 25% = 1/4 | 37,5% = 3/8 | 50% = 1/2 | 62,5% = 5/8 | 75% = 3/4 | 87,5% = 7/8.',
          '1/3 ≈ 33,33% | 2/3 ≈ 66,67% | 1/5 = 20% | 1/6 ≈ 16,67%.',
          'Pangkat sering keluar: 2¹⁰ = 1.024 (lebih besar dari 10³ = 1.000!), 3⁴ = 81 > 4³ = 64, 3⁵ = 243 > 5³ = 125.',
        ],
      },
      {
        heading: 'Trik Hitung Tanpa Coretan Panjang',
        points: [
          'Selisih Kuadrat: a² − b² = (a + b)(a − b). Contoh: 99 × 101 = (100−1)(100+1) = 10.000 − 1 = 9.999.',
          'Perkalian 25: ganti × 25 menjadi (: 4) × 100. Contoh: 24 × 25 = 6 × 100 = 600.',
          'Hukum Simetri Persentase: a% × b = b% × a. Jadi 20% dari 150 PASTI sama dengan 15% dari 200 (keduanya 30)!',
          'Faktorisasi Distributif: 45×12 − 45×8 = 45 × (12 − 8) = 180.',
        ],
      },
    ],
    trapWarning:
      'Di soal aljabar seperti "Jika 4x + 9 = 2x + 27, nilai 3x = ...", baca baik-baik apakah yang ditanya x atau 3x / 5x − 4!',
  },
  {
    id: 'tiu-soal-cerita-figural',
    kategori: 'TIU',
    title: 'TIU Soal Cerita & Penalaran Figural',
    tagline: 'Kecepatan berpapasan/menyusul, kerja bareng, diskon bertingkat, & pola gambar',
    readMinutes: 4,
    subcategories: ['Soal Cerita', 'soalcerita', 'Figural Serial', 'Figural Ketidaksamaan', 'Figural Analogi', 'figural'],
    sections: [
      {
        heading: 'Rumus Wajib Soal Cerita SKD',
        points: [
          'Jarak & Kecepatan (s = v × t): berlawanan arah (menjauh/berpapasan) → kecepatan DIJUMLAH; searah (menyusul) → kecepatan DIKURANG. Ingat 30 menit = 0,5 jam (bukan 0,3 jam!).',
          'Perbandingan Berbalik Nilai (Pekerja vs Hari): Pekerja 1 × Hari 1 = Pekerja 2 × Hari 2.',
          'Kerja Bareng 2 Keran/Orang: waktu gabungan = (t₁ × t₂) / (t₁ + t₂).',
          'Diskon Bertingkat (20% lalu 10%): kalikan berurutan × 0,8 × 0,9 = × 0,72 (diskon efektif 28%, BUKAN 30%!).',
          'Harga Awal Sebelum Diskon: Harga Awal = Harga Bayar / (100% − %Diskon).',
          'Skala Peta: 1 km = 100.000 cm → cukup coret 5 nol di penyebut skala untuk langsung jadi km!',
        ],
      },
      {
        heading: 'Trik Soal Figural (Gambar)',
        points: [
          'Cek berurutan: 1) Jumlah sisi/elemen bertambah atau berlipat, 2) Arah rotasi (45°/90°/180° searah atau berlawanan jarum jam), 3) Warna/arsiran bergantian.',
        ],
      },
    ],
    trapWarning:
      'Pada soal cerita proyek dengan "tambahan 4 pekerja", jumlah pekerja baru = pekerja awal + 4 (bukan cuma 4!).',
  },

  // ── TKP ────────────────────────────────────────────────────────────────
  {
    id: 'tkp-pelayanan',
    kategori: 'TKP',
    title: 'TKP Pelayanan Publik & Sosial Budaya',
    tagline: 'Kunci skor 5: solutif langsung, inklusif, empatik, dan tetap patuh SOP',
    readMinutes: 3,
    subcategories: ['pelayanan_publik', 'sosial_budaya'],
    sections: [
      {
        heading: 'Pola Jawaban Skor 5 (Pelayanan Publik)',
        points: [
          'Utamakan pelayanan prima yang cepat, ramah, dan tuntas — tanpa melanggar aturan/SOP (misal tidak meloloskan berkas tak lengkap, tapi memberi daftar syarat tertulis yang jelas).',
          'Bila mendesak dipanggil rapat/atasan: cari solusi menjaga kelangsungan layanan (minta rekan menggantikan sambil memberi penjelasan sopan ke warga), bukan langsung menutup loket atau membangkang atasan.',
          'Beri perhatian khusus & pendampingan pada kelompok rentan (lansia, penyandang disabilitas).',
        ],
      },
      {
        heading: 'Pola Jawaban Skor 5 (Sosial Budaya)',
        points: [
          'Bersikap inklusif, menghormati adat/bahasa/keyakinan yang berbeda, dan proaktif membantu rekan/warga beradaptasi (mis. mencarikan rekan yang paham bahasa daerah).',
        ],
      },
    ],
    trapWarning:
      'Opsi "melempar ke bagian informasi / menyuruh datang lagi besok / menutup loket tepat waktu saat antrean panjang" biasanya hanya bernilai 1–2 poin.',
  },
  {
    id: 'tkp-jejaring-pro-tik',
    kategori: 'TKP',
    title: 'TKP Jejaring Kerja, Profesionalisme & TIK',
    tagline: 'Kolaborasi lintas unit, orientasi mutu, adaptasi digital, & etika data',
    readMinutes: 3,
    subcategories: ['jejaring_kerja', 'profesionalisme', 'teknologi_informasi'],
    sections: [
      {
        heading: 'Ciri Pilihan Skor Tertinggi',
        points: [
          'Jejaring Kerja: terbuka pada kritik/koreksi, mengapresiasi masukan tim, dan aktif berkoordinasi lintas unit melalui jalur resmi (bukan bertindak sepihak tanpa izin atasan).',
          'Profesionalisme: tuntas sesuai tenggat waktu meski ada kendala, tidak mencampuradukkan urusan pribadi dengan jam kerja, serta terus meningkatkan kompetensi.',
          'Teknologi Informasi: cepat beradaptasi memakai aplikasi/sistem digital baru untuk efisiensi, tetap menyiapkan alternatif manual saat sistem error, serta menjaga kerahasiaan data & akun.',
        ],
      },
    ],
    trapWarning:
      'Opsi yang terlihat baik tapi "jalan sendiri tanpa koordinasi atasan/tim" umumnya turun ke skor 3–4 dibanding opsi yang berkoordinasi.',
  },
  {
    id: 'tkp-integritas-lead-antirad',
    kategori: 'TKP',
    title: 'TKP Integritas, Kepemimpinan & Anti-Radikalisme',
    tagline: 'Berani menolak kecurangan, kepemimpinan solutif, & cek fakta lawan intoleransi',
    readMinutes: 3,
    subcategories: ['integritas', 'kepemimpinan', 'anti_radikalisme'],
    sections: [
      {
        heading: 'Ciri Pilihan Skor Tertinggi',
        points: [
          'Integritas: tidak menutupi kesalahan teman, menolak gratifikasi/keuntungan pribadi dari kesalahan hitung, dan melaporkan sesuai mekanisme resmi.',
          'Kepemimpinan: hadir menjadi teladan, memetakan masalah bersama tim, mengambil keputusan adil & berani menanggung risiko kebijakan.',
          'Anti-Radikalisme: verifikasi informasi/isu sebelum bereaksi, menolak ajakan intoleransi/ujaran kebencian secara tegas namun bijak, serta menjaga persatuan NKRI.',
        ],
      },
    ],
    trapWarning:
      'Diam/pasif melihat kecurangan atau menyalahkan pihak lain di TKP hampir selalu mendapat skor 1–2.',
  },
];

export function matchModuleQuestions(mod: StudyMaterialModule, allQuestions: Question[]): Question[] {
  const subSet = new Set(mod.subcategories.map((s) => s.toLowerCase()));
  const normSet = new Set(mod.subcategories.map((s) => formatSubkategori(s).toLowerCase()));
  return allQuestions.filter((q) => {
    if (q.kategori !== mod.kategori) return false;
    const raw = (q.subkategori || '').toLowerCase();
    const norm = formatSubkategori(q.subkategori || '').toLowerCase();
    return subSet.has(raw) || normSet.has(norm);
  });
}
