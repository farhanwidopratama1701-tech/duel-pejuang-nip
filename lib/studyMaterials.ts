import { formatSubkategori } from './gameLogic';
import type { Kategori, Question } from './types';

export interface StudyMaterialSection {
  heading: string;
  points: string[];
}

export interface StudySourceMaterial {
  title: string;
  href: string;
}

export interface StudyMaterialModule {
  id: string;
  kategori: Kategori;
  moduleSlug?: string;
  trackLabel?: string;
  title: string;
  tagline: string;
  readMinutes: number;
  subcategories: string[];
  sections: StudyMaterialSection[];
  trapWarning: string;
  sourceMaterials?: StudySourceMaterial[];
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
    sourceMaterials: [
      { title: 'Materi Lengkap 4 Konsensus Kebangsaan', href: '/materials/sahatu-twk/4-konsensus-kebangsaan.pdf' },
    ],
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
    sourceMaterials: [
      { title: 'Materi Lengkap 4 Konsensus Kebangsaan', href: '/materials/sahatu-twk/4-konsensus-kebangsaan.pdf' },
      { title: 'Tata Negara & Hubungan Internasional', href: '/materials/sahatu-twk/tata-negara-hubungan-internasional.pdf' },
    ],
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
    sourceMaterials: [
      { title: 'Materi Lengkap 4 Konsensus Kebangsaan', href: '/materials/sahatu-twk/4-konsensus-kebangsaan.pdf' },
      { title: 'Materi Bela Negara', href: '/materials/sahatu-twk/bela-negara.pdf' },
      { title: 'Materi Nasionalisme', href: '/materials/sahatu-twk/nasionalisme.pdf' },
    ],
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
    sourceMaterials: [
      { title: 'Materi Integritas', href: '/materials/sahatu-twk/integritas.pdf' },
      { title: 'Materi Bahasa Indonesia', href: '/materials/sahatu-twk/bahasa-indonesia.pdf' },
    ],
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
    sourceMaterials: [
      { title: 'Modul TKP Pelayanan Publik', href: '/materials/sahatu-tkp/modul-pelayanan-publik.pdf' },
      { title: 'Modul TKP Sosial Budaya', href: '/materials/sahatu-tkp/modul-sosial-budaya.pdf' },
    ],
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
    sourceMaterials: [
      { title: 'Modul TKP Jejaring Kerja', href: '/materials/sahatu-tkp/modul-jejaring-kerja.pdf' },
      { title: 'Modul TKP Profesionalisme', href: '/materials/sahatu-tkp/modul-profesionalisme.pdf' },
      { title: 'Modul TKP Adaptasi TIK', href: '/materials/sahatu-tkp/modul-adaptasi-tik.pdf' },
    ],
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
    sourceMaterials: [
      { title: 'Modul TKP Anti Radikalisme', href: '/materials/sahatu-tkp/modul-anti-radikalisme.pdf' },
    ],
  },
  // ── JALUR LANJUTAN: PPPK (SKOR 1-4), PSIKOTES SKB & KEDINASAN ─────────────
  {
    id: 'pppk-manajerial-skoring',
    kategori: 'TKP',
    moduleSlug: 'pppk-manajerial',
    trackLabel: 'PPPK · Skor 1-4',
    title: '8 Kompetensi Manajerial PPPK (Skala 1-4)',
    tagline: 'Strategi raih skor 4 pada Integritas, Kerja Sama, Orientasi Hasil, & Keputusan',
    readMinutes: 4,
    subcategories: ['Integritas', 'Kerja Sama', 'Komunikasi', 'Orientasi pada Hasil', 'Pelayanan Publik', 'Pengembangan Diri', 'Mengelola Perubahan', 'Pengambilan Keputusan'],
    sections: [
      {
        heading: 'Struktur 8 Kompetensi Manajerial PermenPANRB 38/2017',
        points: [
          'Integritas & Mengelola Perubahan: skor 4 selalu mengambil tindakan korektif prosedural berbasis bukti dan aktif mengajak tim ikut beradaptasi.',
          'Kerja Sama, Komunikasi & Pengembangan Diri: jangan sekadar patuh sendiri — pilih tindakan yang menjembatani koordinasi tim atau berbagi ilmu ke rekan sejawat.',
          'Orientasi pada Hasil & Keputusan: analisis risiko layanan publik jangka panjang dan perbaiki alur sistem ketimbang sekadar lembur tanpa metode.',
        ],
      },
    ],
    trapWarning:
      'Di PPPK Manajerial hanya tersedia 4 opsi (A-D) bernilai 1 sampai 4; jangan memilih jawaban pasif "menunggu perintah atasan" saat Anda berada di posisi koordinator.',
  },
  {
    id: 'pppk-sosiokultural-perekat',
    kategori: 'TKP',
    moduleSlug: 'pppk-sosiokultural',
    trackLabel: 'PPPK · Skor 1-4',
    title: 'Kompetensi Sosiokultural PPPK (Perekat Bangsa)',
    tagline: 'Kepekaan keberagaman, empati layanan inklusif, & mediasi konflik sosial',
    readMinutes: 4,
    subcategories: ['Kepekaan Keberagaman', 'Empati Pelayanan Inklusif', 'Perekat Bangsa', 'Konflik Sosial', 'Hubungan Sosial', 'Empati'],
    sections: [
      {
        heading: 'Kunci Poin 4 Perekat Bangsa',
        points: [
          'Keberagaman Budaya & Ibadah: hormati perbedaan adat/bahasa/agama dan proaktif menyesuaikan jadwal maupun media komunikasi agar inklusif.',
          'Konflik Sosial: tenangkan pihak bertikai lewat dialog terbuka dan data resmi yang adil, serta libatkan tokoh lokal terpercaya.',
          'Layanan Kelompok Rentan: dampingi warga disabilitas, lansia, atau warga belum fasih berbahasa Indonesia sampai urusannya tuntas.',
        ],
      },
    ],
    trapWarning:
      'Menghapus seluruh ekspresi budaya atau menunda layanan warga karena kendala bahasa sering menjatuhkan nilai ke poin 1-2.',
  },
  {
    id: 'pppk-wawancara-integritas',
    kategori: 'TKP',
    moduleSlug: 'pppk-wawancara',
    trackLabel: 'PPPK · Skor 1-4',
    title: 'Wawancara Tertulis PPPK (Integritas & Moralitas)',
    tagline: 'Anti-gratifikasi, netralitas ASN 24 jam, rahasia negara, & motivasi BerAKHLAK',
    readMinutes: 3,
    subcategories: ['Integritas & Antikorupsi', 'Komitmen Tugas', 'Netralitas ASN', 'Kerahasiaan Negara', 'Moralitas Kerja', 'Anti Konflik Kepentingan'],
    sections: [
      {
        heading: 'Prinsip Mutlak Nilai 4 Wawancara PPPK',
        points: [
          'Zero Tolerance Gratifikasi & Suap: tolak halus sejak awal atau laporkan resmi ke UPG; hindari kalimat "menyesuaikan budaya kantor sementara".',
          'Netralitas & Rahasia Negara: jaga netralitas di media sosial luar jam kerja serta tolak bocoran data pribadi warga ke siapa pun.',
          'Konflik Kepentingan: deklarasikan terbuka kepada atasan dan mundur dari tim penilai (recusal) jika berkas milik keluarga.',
        ],
      },
    ],
    trapWarning:
      'Jawaban berkompromi sementara seperti "terima dulu demi sopan santun" atau "kasih bocoran umum tanpa NIK" langsung menurunkan skor integritas.',
  },
  {
    id: 'psikotes-kecermatan-trik',
    kategori: 'TIU',
    moduleSlug: 'skb-psikotes',
    trackLabel: 'Psikotes SKB',
    title: 'Trik Kecepatan Tes Kecermatan SKB (Hilang Kolom)',
    tagline: 'Teknik memindai Angka, Huruf Mirip, Simbol, & Ketelitian Data di bawah 5 detik',
    readMinutes: 4,
    subcategories: ['Kecermatan Angka Hilang', 'Kecermatan Huruf Hilang', 'Kecermatan Simbol Hilang', 'Ketelitian Data'],
    sections: [
      {
        heading: 'Metode Pindai Cepat Anti Salah Baca',
        points: [
          'Angka & Huruf Hilang: jangan baca acuan berkali-kali; pegang urutan acuan (kecil ke besar atau kiri ke kanan) lalu eliminasi 4 item yang tampak di soal.',
          'Huruf Kembar Visual (b/d/p/q, M/N/W/V): bedakan fokus pada arah tangkai/sudut tajam daripada membaca bunyinya.',
          'Ketelitian Kode Panjang: bagi string menjadi segmen 3-4 karakter dan cek khusus karakter rawan tertukar (I vs 1, O vs 0, m vs n).',
        ],
      },
    ],
    trapWarning:
      'Mengubah strategi di tengah sesi (misal mengecek acuan berulang ke depan-belakang) memperlambat ritme dan memicu kelelahan mata.',
  },
  {
    id: 'kedinasan-tpa-stan',
    kategori: 'TIU',
    moduleSlug: 'stan-tpa',
    trackLabel: 'Sekolah Kedinasan',
    title: 'Rumus Cepat TPA Kedinasan (SPMB PKN STAN)',
    tagline: 'Identitas selisih kuadrat, deret 2-larik, laju kerja paralel, & blok analitis',
    readMinutes: 5,
    subcategories: ['Analogi Verbal', 'Silogisme Lanjut', 'Deret Campuran', 'Numerik Aljabar STAN', 'Penalaran Analitis STAN'],
    sections: [
      {
        heading: 'Senjata Hemat Waktu TPA Numerik & Logika',
        points: [
          'Selisih Kuadrat: ubah a^2 - b^2 menjadi (a - b)(a + b) agar pecahan ratusan langsung habis dicoret.',
          'Diskon Beruntun & Gabungan Kerja: diskon berturut-turut dikalikan sisa persentasenya; dua kran bekerja bersama pakai 1/T = 1/t1 + 1/t2.',
          'Analitis Posisi & Jadwal: kunci simpul ujung paling pasti dahulu, lalu letakkan blok pasangan berdampingan.',
        ],
      },
    ],
    trapWarning:
      'Hati-hati mengonversi pecahan jam desimal (0,4 jam = 24 menit, bukan 40 menit) serta membaca kata "tambahan pekerja" vs "total pekerja".',
  },
  {
    id: 'kedinasan-tbi-grammar',
    kategori: 'TIU',
    moduleSlug: 'stan-tbi',
    trackLabel: 'Sekolah Kedinasan',
    title: 'Bedah Structure & Error Recognition TBI STAN',
    tagline: 'Inversion, Subjunctive, Conditional Type 3, Agreement, & Parallel Structure',
    readMinutes: 5,
    subcategories: ['Subject-Verb Agreement', 'Inversion & Negative Adverb', 'Conditional Sentence Type 3', 'Subjunctive Mood', 'Error Recognition', 'Parallel Structure'],
    sections: [
      {
        heading: 'Top 5 Pola Grammar Paling Sering Keluar di TBI',
        points: [
          'Negative Inversion: Not only / Never / Hardly di awal kalimat memaksa pola Auxiliary + Subject + V1.',
          'Mandative Subjunctive: suggest / recommend / insist + that + Subject + Verb 1 murni (tanpa -s, tanpa -ed).',
          'Agreement Jebakan: "The number of + plural" memakai verb TUNGGAL; "Neither A nor B" ikut subjek B; Every/Each memakai kata ganti tunggal.',
        ],
      },
    ],
    trapWarning:
      'Frasa dengan preposisi "to" seperti "committed to", "look forward to", dan "used to" selalu diikuti V-ing (gerund), bukan V1!',
  },
  {
    id: 'kedinasan-stis-math',
    kategori: 'TIU',
    moduleSlug: 'stis-math',
    trackLabel: 'Sekolah Kedinasan',
    title: 'Intisari Matematika Lanjut Polstat STIS',
    tagline: 'Logaritma basis pecah, Vieta kuadrat, Limit, Peluang, & Transformasi Statistika',
    readMinutes: 5,
    subcategories: ['Logaritma & Eksponen', 'Persamaan Kuadrat', 'Fungsi Komposisi & Invers', 'Trigonometri', 'Limit Aljabar', 'Turunan & Nilai Maksimum', 'Peluang Bersyarat & Kejadian', 'Statistika Simpangan Baku'],
    sections: [
      {
        heading: 'Rumus Inti Matematika STIS Tanpa Panjang Hitung',
        points: [
          'Transformasi Statistika Y = aX + b: Mean/Median menjadi aX + b; Jangkauan & Simpangan Baku hanya berubah sebesar |a| x S (penjumlahan konstanta +b tidak berpengaruh).',
          'Pantulan Bola Tak Hingga: rasio r = p/q -> Total Lintasan = h0 x (q + p) / (q - p).',
          'Invers Cepat & Ekstremum: f^-1(k) = a berarti f(a) = k; luas maksimum pada keliling tetap selalu berbentuk persegi.',
        ],
      },
    ],
    trapWarning:
      'Cek kuadran sudut trigonometri untuk tanda (+/-) sinus/kosinus dan ingat permutasi dipakai saat posisi jabatan berbeda sedangkan kombinasi untuk tim setara.',
  },
  {
    id: 'skb-matstat-ringkasan',
    kategori: 'TIU',
    moduleSlug: 'skb-matstat',
    trackLabel: 'SKB Rumpun · Matematika & Statistika',
    title: 'Intisari SKB Rumpun Matematika, Statistika & Aktuaria',
    tagline: 'Distribusi peluang, p-value, sampling probabilitas, matriks eigen, & aktuaria',
    readMinutes: 5,
    subcategories: [
      'Distribusi Peluang & Statistika',
      'Uji Hipotesis & Inferensia',
      'Regresi & Korelasi',
      'Teknik Sampling Statistik',
      'Matematika Aktuaria & Finansial',
      'Aljabar Linear & Matriks',
      'Kalkulus & Optimasi',
    ],
    sections: [
      {
        heading: 'Rumus & Patokan Cepat Statistika SKB',
        points: [
          'Keputusan Uji Hipotesis: tolak H0 apabila p-value <= alpha. Alpha membatasi peluang Galat Tipe I (salah menolak H0 yang benar).',
          'Matriks Eigen 2x2: jumlah nilai eigen = Trace(A) dan hasil kali nilai eigen = det(A) — cek kedua syarat ini tanpa menyusun polinomial panjang.',
          'Stratified vs Cluster: pakai Stratified bila populasi homogen di dalam kelompok namun heterogen antargrup; pakai Cluster saat antargrup mirip dan acak klaster wilayah.',
        ],
      },
    ],
    trapWarning:
      'Varians sampel selalu memakai pembagi (n - 1), sedangkan varians populasi membagi dengan n; dan Standard Error rata-rata selalu memakai akar n (sigma / sqrt(n)).',
  },
  {
    id: 'skb-komputer-ringkasan',
    kategori: 'TIU',
    moduleSlug: 'skb-komputer',
    trackLabel: 'SKB Rumpun · Kekomputeran & SPBE',
    title: 'Intisari SKB Rumpun Kekomputeran & Arsitektur SPBE',
    tagline: 'Normalisasi SQL 3NF, Subnetting CIDR, OWASP Security, Big-O, & SPBE SPLP',
    readMinutes: 5,
    subcategories: [
      'Basis Data & Normalisasi',
      'SQL Query & Agregasi',
      'Jaringan & Subnetting CIDR',
      'Keamanan Siber & Aplikasi Web',
      'Algoritma & Kompleksitas Waktu',
      'Tata Kelola SPBE & Arsitektur Nasional',
    ],
    sections: [
      {
        heading: 'Konsep Fundamental Pranata Komputer & Manggala',
        points: [
          'Database & SQL: WHERE menyaring baris mentah sebelum GROUP BY, sedangkan HAVING menyaring kelompok setelah fungsi agregat (COUNT/SUM). 3NF menghapus ketergantungan transitif antar-kolom non-kunci.',
          'Keamanan Aplikasi: tangkal SQL Injection lewat Prepared Statement / Parameterized Query; tangkal Stored XSS lewat output encoding, CSP, serta HttpOnly cookie.',
          'Subnetting & Jaringan: usable IPv4 = 2^(32 - prefix) - 2 (mis. /27 = 30 host); pilih TCP bila butuh urutan terjamin dan UDP untuk latensi kilat (DNS/streaming).',
        ],
      },
    ],
    trapWarning:
      'Jangan menyimpan kata sandi dengan Base64/MD5 polos maupun enkripsi simetris — gunakan adaptive salted hashing (Argon2id/bcrypt)!',
  },
  {
    id: 'skb-hayat-ringkasan',
    kategori: 'TWK',
    moduleSlug: 'skb-hayat',
    trackLabel: 'SKB Rumpun · Ilmu Hayat',
    title: 'Intisari SKB Rumpun Ilmu Hayat, Pangan, Ekologi & Biosekuriti',
    tagline: 'Sterilisasi autoklaf 121°C, Siklus N, HACCP, PCR, Cold Chain, & Konservasi In-situ',
    readMinutes: 5,
    subcategories: [
      'Mikrobiologi & Sterilisasi Laboratorium',
      'Ekologi & Siklus Biogeokimia',
      'Biologi Sel & Ekspresi Gen',
      'Agronomi & Pengendalian Hama Terpadu',
      'Keamanan Pangan & HACCP',
      'Konservasi Hayati & Kehutanan',
    ],
    sections: [
      {
        heading: 'Prinsip Terapan Biologi, Pangan & Konservasi',
        points: [
          'Mikrobiologi & Pangan: Autoklaf 121°C / 15 psi / 15–20 menit membunuh spora tahan panas; Pewarnaan Gram menghasilkan Ungu pada Gram positif & Merah Muda pada Gram negatif.',
          'Ekologi & Konservasi: Nitrosomonas (amonia -> nitrit) dilanjutkan Nitrobacter (nitrit -> nitrat) pada nitrifikasi aerob; In-situ melindungi di habitat asli (Taman Nasional) dan Ex-situ di luar habitat.',
          'Biosekuriti & PHT: pestisida kimia hanya dipakai selektif ketika hama melewati Ambang Ekonomi; rantai dingin 2–8°C wajib mencegah vaksin DPT/HepB bersentuhan es beku langsung.',
        ],
      },
    ],
    trapWarning:
      'Eutrofikasi akibat limpasan fosfat-nitrat memicu ledakan alga dan menurunkan oksigen terlarut air (DO), bukan meningkatkan kesuburan ikan jangka panjang!',
  },
  {
    id: 'skb-sosbud-ringkasan',
    kategori: 'TWK',
    moduleSlug: 'skb-sosbud',
    trackLabel: 'SKB Rumpun · Sosial, Budaya & Kearsipan',
    title: 'Intisari SKB Rumpun Sosial, Budaya, Kearsipan & Moderasi',
    tagline: 'Instrumen JRA UU 43/2009, Akulturasi vs Asimilasi, Modal Sosial, & Moderasi Beragama',
    readMinutes: 5,
    subcategories: [
      'Kearsipan Dinamis & UU 43/2009',
      'Klasifikasi & Siklus Hidup Arsip',
      'Sosiologi Perubahan & Interaksi Budaya',
      'Modal Sosial & Pembangunan Masyarakat',
      'Moderasi Beragama',
      'Pemajuan Kebudayaan Nasional',
    ],
    sections: [
      {
        heading: 'Pilar Kearsipan ANRI & Pembinaan Sosial Budaya',
        points: [
          'Kearsipan UU 43/2009: pemusnahan maupun serah arsip statis ke ANRI/LKD wajib berlandaskan Jadwal Retensi Arsip (JRA) dan panitia penilai.',
          'Sosial & Budaya: Akulturasi memadukan unsur budaya baru tanpa menghilangkan ciri asli; Moderasi Beragama bertumpu pada komitmen kebangsaan, toleransi, antikekerasan, dan penerimaan tradisi lokal.',
          'Modal Sosial: Bridging social capital menjembatani kerja sama lintas suku/profesi yang memperluas kohesi inklusif warga.',
        ],
      },
    ],
    trapWarning:
      'Bedakan Etnosentrisme (mengukur budaya lain rendah dengan standar kelompok sendiri) dari Relativisme Budaya; dan ingat pemusnahan arsip tanpa JRA bisa melanggar hukum.',
  },
  {
    id: 'pppk-teknis-pendidikan-ringkasan',
    kategori: 'TWK',
    moduleSlug: 'pppk-teknis-pendidikan',
    trackLabel: 'PPPK Teknis · Guru & Tendik',
    title: 'Intisari Kompetensi Teknis PPPK Pendidikan & Pedagogi',
    tagline: 'Kurikulum Merdeka CP-TP-ATP, Asesmen Formatif, ZPD Scaffolding, & Segitiga Restitusi',
    readMinutes: 5,
    subcategories: [
      'Kurikulum Merdeka & CP-ATP',
      'Asesmen Diagnostik & Formatif',
      'Pembelajaran Berdiferensiasi',
      'Teori Belajar Vygotsky & Scaffolding',
      'Taksonomi Bloom Revisi (HOTS)',
      'Budaya Positif & Segitiga Restitusi',
    ],
    sections: [
      {
        heading: 'Kerangka Pedagogi Adaptif & Asesmen Kurikulum Merdeka',
        points: [
          'Alur Perencanaan: CP (pemerintah per fase) -> TP (tujuan spesifik) -> ATP (urutan logis) -> Modul Ajar + Asesmen Awal untuk memetakan kesiapan belajar.',
          'Teori & Strategi: Vygotsky menekankan ZPD + Scaffolding bertahap; Piaget memetakan anak SD usia 7–11 tahun pada tahap Operasional Konkret (butuh alat peraga nyata).',
          'Budaya Positif & Inklusif: Segitiga Restitusi memulihkan kesalahan berbasis keyakinan kelas; UDL menyediakan akses setara bagi murid berkebutuhan khusus tanpa menurunkan makna belajar.',
        ],
      },
    ],
    trapWarning:
      'Jika >50% siswa belum tuntas saat sumatif, guru wajib pembelajaran ulang (reteaching) klasikal dengan metode berbeda, bukan sekadar memberi remedial soal sama!',
  },
  {
    id: 'pppk-teknis-kesehatan-ringkasan',
    kategori: 'TWK',
    moduleSlug: 'pppk-teknis-kesehatan',
    trackLabel: 'PPPK Teknis · Tenaga Kesehatan',
    title: 'Intisari Kompetensi Teknis PPPK Kesehatan & Keselamatan Pasien',
    tagline: '6 SKP, 5 Momen Cuci Tangan WHO, Triage START, BHD 30:2, & Limbah Medis',
    readMinutes: 5,
    subcategories: [
      'Keselamatan Pasien (6 SKP)',
      'Pencegahan & Pengendalian Infeksi (WHO 5 Moments)',
      'Manajemen Limbah Medis Fasyankes',
      'Kegawatdaruratan & Triage Bencana START',
      'Bantuan Hidup Dasar (BHD)',
      'Pelayanan Kesehatan Primer & Posyandu ILP',
    ],
    sections: [
      {
        heading: 'Standar Keselamatan Pasien & Layanan Primer Nakes',
        points: [
          '6 SKP Wajib: 1) Identifikasi min. 2 penanda (Nama + Tgl Lahir, dilarang nomor kamar), 2) Komunikasi SBAR + TBAK, 3) Obat High Alert & LASA (Tall Man Lettering), 4) Checklist OK (Sign In - Time Out - Sign Out), 5) Cuci tangan 5 momen WHO, 6) Cegah jatuh (gelang kuning).',
          'Kegawatdaruratan: RJP dewasa penolong terlatih 30:2 (100–120x/menit, 5–6 cm); Syok Anafilaksis ditangani SEGERA dengan Epinefrin IM paha anterolateral; Triage START Merah bila napas >30, CRT >2s, atau gagal ikut perintah.',
          'Limbah & Cold Chain: Infeksius kantong kuning, non-medis hitam, tajam di Safety Box antibocor; vaksin layak hanya jika kotak VVM A/B lebih terang dari cincin luar.',
        ],
      },
    ],
    trapWarning:
      'Pemakaian sarung tangan (handscoon) TIDAK pernah menggantikan cuci tangan WHO, dan isi rekam medis adalah rahasia pribadi pasien meski berkasnya milik fasyankes.',
  },
  {
    id: 'pppk-teknis-administrasi-ringkasan',
    kategori: 'TWK',
    moduleSlug: 'pppk-teknis-administrasi',
    trackLabel: 'PPPK Teknis · Administrasi Perkantoran',
    title: 'Intisari Kompetensi Teknis PPPK Administrasi & Layanan Publik',
    tagline: 'Tata Naskah Dinas, SRIKANDI/SKKAAD, Standar Pelayanan UU 25/2009, & PBJ/BMN',
    readMinutes: 5,
    subcategories: [
      'Tata Naskah Dinas & Jenis Surat',
      'Keamanan & Akses Naskah Dinas (SKKAAD)',
      'Standar Pelayanan Publik (UU 25/2009)',
      'Pengadaan Barang/Jasa Pemerintah (PBJ)',
      'Pengelolaan Barang Milik Negara/Daerah (BMN/BMD)',
      'Transparansi Informasi Publik (UU KIP 14/2008)',
    ],
    sections: [
      {
        heading: 'Tata Kelola Persuratan, Layanan & Akuntabilitas Birokrasi',
        points: [
          'Naskah Dinas & SRIKANDI: gunakan Nota Dinas untuk korespondensi internal se-instansi, Surat Tugas untuk dasar penugasan & SPPD, dan TTE tersertifikasi BSrE/QR (bukan gambar scan tanda tangan).',
          'Pelayanan Publik & Aduan: patuhi 6 komponen Service Delivery UU 25/2009, tindak lanjuti SP4N-LAPOR! secara objektif bebas retaliasi, dan susun RTL perbaikan dari hasil SKM.',
          'Pengadaan & SPJ: tetapkan HPS berdasar survei harga pasar wajar, utamakan e-Purchasing e-Katalog & PDN tanpa memecah paket, serta lampirkan SPJ at-cost bebas kuitansi fiktif.',
        ],
      },
    ],
    trapWarning:
      'Dalam penulisan surat dinas baku hindari bentuk "Kepada Yth." (cukup langsung "Yth. [Jabatan Tujuan]"); dan jangan pernah membuat SPJ fiktif demi menyerap pagu anggaran.',
  },
];

export function matchModuleQuestions(mod: StudyMaterialModule, allQuestions: Question[]): Question[] {
  if (mod.moduleSlug) {
    return allQuestions.filter((q) => q.moduleSlug === mod.moduleSlug);
  }
  const subSet = new Set(mod.subcategories.map((s) => s.toLowerCase()));
  const normSet = new Set(mod.subcategories.map((s) => formatSubkategori(s).toLowerCase()));
  return allQuestions.filter((q) => {
    if (q.moduleSlug || q.kategori !== mod.kategori) return false;
    const raw = (q.subkategori || '').toLowerCase();
    const norm = formatSubkategori(q.subkategori || '').toLowerCase();
    return subSet.has(raw) || normSet.has(norm);
  });
}

export function countModuleQuestionsFromManifest(
  mod: StudyMaterialModule,
  subStatsByModule: Record<string, Record<string, number>> | undefined,
  modulesCount?: Record<string, number>
): number | null {
  if (!subStatsByModule) return null;
  if (mod.moduleSlug) {
    return modulesCount?.[mod.moduleSlug] ?? null;
  }
  const packSlug = mod.kategori.toLowerCase();
  const packStats = subStatsByModule[packSlug];
  if (!packStats) return null;

  const subSet = new Set(mod.subcategories.map((s) => s.toLowerCase()));
  const normSet = new Set(mod.subcategories.map((s) => formatSubkategori(s).toLowerCase()));
  let total = 0;
  for (const [subLabel, qty] of Object.entries(packStats)) {
    const raw = subLabel.toLowerCase();
    const norm = formatSubkategori(subLabel).toLowerCase();
    if (subSet.has(raw) || normSet.has(norm)) {
      total += qty;
    }
  }
  return total;
}
