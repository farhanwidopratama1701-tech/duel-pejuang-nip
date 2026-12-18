import type { Kategori } from './types';

export interface GuideSection {
  heading: string;
  directAnswer: string;
  bullets: string[];
}

export interface GuideTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface StrategyGuide {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  kategori: Kategori;
  targetSubcategory: string;
  studySlug: string;
  materiSlug: string;
  readMinutes: number;
  leadAnswer: string;
  table: GuideTable;
  sections: GuideSection[];
  faqs: { q: string; a: string }[];
}

export const STRATEGY_GUIDES: StrategyGuide[] = [
  {
    slug: 'cara-cepat-silogisme-tiu',
    title: 'Cara cepat jawab soal silogisme TIU CPNS dalam 30 detik',
    metaTitle: 'Trik cepat soal silogisme TIU CPNS (30 detik)',
    description:
      'Panduan terstruktur menjawab soal silogisme TIU CPNS dengan rumus modus ponens, modus tollens, dan pemetaan kuantor di bank 186 soal silogisme.',
    kategori: 'TIU',
    targetSubcategory: 'Silogisme',
    studySlug: 'tiu',
    materiSlug: 'tiu-silogisme-analitis',
    readMinutes: 5,
    leadAnswer:
      'Ubah premis silogisme menjadi notasi panah (P -> Q) lalu cek apakah soal memakai modus ponens, tollens, atau silogisme berantai. Teknik eliminasi langsung pada kuantor sebagian menyingkirkan tiga pilihan pengecoh dalam 15 detik pertama.',
    table: {
      caption: 'Ringkasan 4 pola penalaran silogisme TIU paling sering muncul',
      headers: ['Pola logika', 'Bentuk premis', 'Kesimpulan valid', 'Jebakan umum'],
      rows: [
        ['Modus Ponens', 'Jika P maka Q; P terjadi', 'Maka Q terjadi', 'Memilih tidak Q atau kondisi luar'],
        ['Modus Tollens', 'Jika P maka Q; tidak Q', 'Maka tidak P', 'Salah simpulkan tidak P menyebabkan tidak Q'],
        ['Rantai Implikasi', 'P -> Q dan Q -> R', 'P -> R atau ~R -> ~P', 'Membalik arah menjadi R -> P'],
        ['Kuantor Sebagian', 'Semua A = B; Sebagian B = C', 'Sebagian A mungkin C atau tidak simpul', 'Menggeneralisasi menjadi Semua A = C'],
      ],
    },
    sections: [
      {
        heading: 'Bagaimana cara membedakan modus tollens dan pembalikan premis yang salah?',
        directAnswer:
          'Modus tollens selalu menyangkal bagian akibat (Q) untuk menarik kesimpulan penyangkalan sebab (~P). Jika premis kedua menyangkal sebab (~P), penarikan kesimpulan tidak Q tidak sah secara logika.',
        bullets: [
          'Tulis huruf kode singkat seperti H -> L di tepi kertas buram agar kalimat panjang tidak mengecoh.',
          'Kontraposisi (~Q -> ~P) selalu bernilai sama dengan kalimat asal (P -> Q).',
          'Kata penghubung "atau" dari implikasi P -> Q ekuivalen dengan bentuk "~P atau Q".',
        ],
      },
      {
        heading: 'Apa aturan utama saat premis mencampur kata semua dan sebagian?',
        directAnswer:
          'Kesimpulan dari premis campuran "semua" dan "sebagian" tidak pernah boleh menggunakan kata "semua" sebagai kepastian. Kata "sebagian", "sementara", atau "ada" berarti minimal satu anggota.',
        bullets: [
          'Coret opsi yang mengklaim "semua" jika salah satu premis memuat kata "sebagian" atau "beberapa".',
          'Ingat negasi pernyataan "Semua X bersifat Y" adalah "Ada X yang tidak bersifat Y", bukan "Semua X tidak Y".',
          'Latih kepekaan pada 186 soal Silogisme di bank soal TIU Duel Pejuang NIP untuk mengenali variasi kalimat panjang.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Berapa target waktu ideal mengerjakan satu soal silogisme di Tryout CAT?',
        a: 'Target aman pengerjaan satu soal silogisme TIU adalah 35 hingga 45 detik agar kuota waktu 100 menit cukup untuk soal berhitung dan TKP.',
      },
      {
        q: 'Mengapa opsi kesimpulan sering ditulis dalam bentuk "atau"?',
        a: 'Pembuat soal sering mengubah kalimat implikasi "Jika P maka Q" menjadi bentuk logika setara "~P atau Q" untuk menguji pemahaman ekuivalensi proposisi.',
      },
    ],
  },
  {
    slug: 'strategi-tkp-pelayanan-publik-skor-5',
    title: 'Bedah pola jawaban skor 5 TKP pelayanan publik & jejaring kerja',
    metaTitle: 'Pola jawaban skor 5 TKP CPNS pelayanan publik',
    description:
      'Cara mengidentifikasi opsi skor 5 TKP Pelayanan Publik dan Jejaring Kerja dari bank sumber 2.035 soal TKP. Paket TKP aktif di direktori berisi 5.000 soal.',
    kategori: 'TKP',
    targetSubcategory: 'Pelayanan Publik',
    studySlug: 'tkp',
    materiSlug: 'tkp-pelayanan-publik',
    readMinutes: 5,
    leadAnswer:
      'Bank sumber memuat 2.035 soal TKP; paket belajar aktif dilengkapi hingga 5.000 butir. Pada soal Pelayanan Publik, kata kunci proaktif, empati, dan solusi konkret membantu membedakan opsi skor 5 dari skor 4, dengan tetap mengikuti SOP.',
    table: {
      caption: 'Matriks pembeda bobot skor 5 vs skor 1-4 pada TKP ASN',
      headers: ['Rentang skor', 'Ciri tindakan di opsi', 'Contoh sikap pelayanan', 'Tindakan saat ragu'],
      rows: [
        ['Skor 5 (Terbaik)', 'Proaktif, solutif cepat, tetap patuh aturan', 'Dengarkan keluhan, beri panduan resmi hingga tuntas', 'Pilih yang dampaknya langsung selesai'],
        ['Skor 4', 'Niat baik dan sopan, namun kurang tuntas', 'Menjelaskan aturan singkat lalu menyuruh antre ulang', 'Cek apakah ada opsi lebih lengkap'],
        ['Skor 3', 'Netral, normatif, atau menunggu arahan', 'Mencatat keluhan untuk dibahas pekan depan', 'Naikkan prioritas ke solusi aktif'],
        ['Skor 1-2', 'Melempar tugas, emosional, atau melanggar SOP', 'Meminta warga datang besok karena jam makan siang', 'Eliminasi pertama dalam 5 detik'],
      ],
    },
    sections: [
      {
        heading: 'Bagaimana membedakan opsi skor 5 dan skor 4 yang sama-sama terlihat sopan?',
        directAnswer:
          'Opsi skor 4 umumnya berhenti pada penjelasan prosedural yang benar, sedangkan opsi skor 5 menambahkan langkah bantuan nyata agar warga atau rekan kerja bisa langsung lanjut berproses.',
        bullets: [
          'Cek siapa subjek pelakunya: ASN yang mengambil inisiatif sendiri bernilai lebih tinggi dibanding sekadar mengarahkan ke meja lain.',
          'Pada aspek Jejaring Kerja, pilih opsi yang membuka komunikasi kolaboratif lintas divisi tanpa mengabaikan otoritas pimpinan.',
          'Hindari opsi yang berkorban secara tidak realistis jika bertabrakan dengan SOP pelayanan standar.',
        ],
      },
      {
        heading: 'Apa jenis skenario TKP yang paling sering menggerus skor di bawah 166?',
        directAnswer:
          'Soal konflik internal dengan rekan atau atasan serta dilema aplikasi digital di Teknologi Informasi paling sering menjebak peserta pada opsi aman skor 3.',
        bullets: [
          'Saat ada sistem error, pilih opsi memakai sistem resmi sekaligus menyiapkan prosedur darurat yang akuntabel.',
          'Jika rekan melanggar aturan ringan, pilih dialog pribadi yang sopan sebelum eskalasi formal kecuali menyangkut integritas dan kecurangan.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Apakah soal TKP punya nilai 0 jika dijawab salah?',
        a: 'Tidak. Pada SKD BKN setiap pilihan TKP A sampai E mendapat skor bertingkat 1 sampai 5, dan hanya soal yang dikosongkan bernilai 0.',
      },
      {
        q: 'Berapa ambang batas resmi kelulusan TKP CPNS formasi umum?',
        a: 'Ambang batas TKP formasi umum adalah 166 poin dari total maksimal 225 poin untuk 45 butir soal.',
      },
    ],
  },
  {
    slug: 'trik-deret-angka-berhitung-tiu',
    title: 'Pola deret angka bertingkat & berhitung cepat TIU CPNS',
    metaTitle: 'Trik deret angka & berhitung cepat TIU CPNS',
    description:
      'Klasifikasi pola deret lompat, Fibonacci, selisih bertingkat, serta aproksimasi pecahan persen yang diuji pada 768 soal numerik TIU.',
    kategori: 'TIU',
    targetSubcategory: 'Deret Angka',
    studySlug: 'tiu',
    materiSlug: 'tiu-deret-berhitung',
    readMinutes: 6,
    leadAnswer:
      'Periksa rasio antar suku lebih dulu untuk mendeteksi deret kali atau bagi, lalu ukur selisih tingkat satu dan tingkat dua jika perubahan naik perlahan. Untuk soal berhitung pecahan dan persen, bulatkan angka ke kelipatan 5 atau 10 terdekat agar opsi salah langsung tersisih.',
    table: {
      caption: 'Panduan cepat mengenali tipe deret angka dalam 10 detik',
      headers: ['Ciri urutan suku', 'Kemungkinan pola utama', 'Langkah cek pertama', 'Contoh pola'],
      rows: [
        ['Angka naik turun bergantian', 'Deret 2 larik atau 3 larik lompat', 'Hubungkan suku ke-1 -> ke-3 -> ke-5', '2, 10, 4, 20, 6, 30'],
        ['Kenaikan lambat lalu curam', 'Selisih bertingkat atau Fibonacci', 'Hitung Beda-1 lalu cek Beda-2', '+2, +4, +6, +8 / a+b'],
        ['Ada dua angka sama berurutan', 'Pola +0, pengulangan atau x1', 'Cek operasi x1, +0, atau pangkat', '3, 3, 6, 18, 72'],
        ['Semua angka dekat bilangan kuadrat', 'Pola n^2 +- konstanta', 'Bandingkan dengan 1, 4, 9, 16, 25, 36', '2, 5, 10, 17, 26'],
      ],
    },
    sections: [
      {
        heading: 'Kapan harus berhenti menghitung selisih biasa dan beralih ke pola lompat?',
        directAnswer:
          'Beralihlah ke pola dua larik (loncat satu suku) segera jika baris selisih pertama berubah tanda dari tambah menjadi kurang secara berulang.',
        bullets: [
          'Tandai suku ganjil (1, 3, 5) dan suku genap (2, 4, 6) secara terpisah di kertas corat-coret.',
          'Jika jumlah suku 8 atau 9 angka dengan jeda berulang tiap 3 posisi, uji pola 3 larik sekaligus.',
        ],
      },
      {
        heading: 'Bagaimana strategi menghemat waktu pada soal berhitung pecahan dan perbandingan kuantitatif?',
        directAnswer:
          'Hafalkan padanan pecahan desimal dasar (1/8 = 12,5%, 1/6 = 16,67%, 3/8 = 37,5%) dan cek digit satuan hasil perkalian sebelum menghitung seluruh digit.',
        bullets: [
          'Pada Perbandingan Kuantitatif (P vs Q), sederhanakan bentuk aljabar kedua sisi atau substitusikan angka uji positif, nol, dan negatif.',
          'Gunakan mode Fokus Numerik & Cerita pada Tryout TIU maupun Duel Mabar untuk membiasakan ritme hitung cepat.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Apakah soal berhitung TIU CPNS membolehkan penggunaan kalkulator?',
        a: 'Tidak. Peserta mengerjakan seluruh hitungan secara manual memakai kertas buram resmi yang disediakan panitia CAT BKN.',
      },
      {
        q: 'Berapa banyak soal numerik biasanya keluar di TIU 35 soal?',
        a: 'Dalam simulasi SKD 35 soal TIU, komponen numerik (berhitung, deret, perbandingan kuantitatif, soal cerita) mengisi sekitar 14 sampai 15 soal.',
      },
    ],
  },
  {
    slug: 'kuasai-soal-figural-visual-cpns',
    title: 'Strategi menjawab soal figural serial, analogi & ketidaksamaan TIU',
    metaTitle: 'Strategi jitu soal figural visual TIU CPNS',
    description:
      'Panduan membaca rotasi 45-90 derajat, inversi arsiran hitam-putih, dan pencerminan gambar dari 74 soal figural visual TIU CPNS.',
    kategori: 'TIU',
    targetSubcategory: 'Figural Serial',
    studySlug: 'tiu',
    materiSlug: 'tiu-figural',
    readMinutes: 5,
    leadAnswer:
      'Jangan mengamati seluruh gambar sekaligus pada soal figural. Pilih satu elemen paling menonjol seperti anak panah atau titik sudut, lacak arah putaran dan warna isi dari frame 1 ke frame 3, lalu eliminasi opsi yang gagal di langkah berikutnya.',
    table: {
      caption: 'Empat parameter wajib yang dicek berurutan pada soal figural',
      headers: ['Parameter visual', 'Apa yang diamati', 'Pola umum di BKN', 'Tips cepat'],
      rows: [
        ['Rotasi sudut', 'Arah jarum jam atau berlawanan', '45 derajat, 90 derajat, atau 180 derajat', 'Ikuti ujung panah atau segitiga'],
        ['Jumlah elemen', 'Penambahan atau pengurangan sisi/titik', '+1, x2, atau rotasi jumlah garis', 'Hitung jumlah sisi bangun'],
        ['Arsiran (Hitam/Putih)', 'Bergantian isi penuh dan kosong', 'Inversi penuh tiap langkah atau tiap 2 langkah', 'Eliminasi warna salah dulu'],
        ['Refleksi (Cermin)', 'Pencerminan sumbu vertikal/horizontal', 'Simbol berbalik arah horizontal di Analogi A:B', 'Bayangkan melipat gambar di sumbu tengah'],
      ],
    },
    sections: [
      {
        heading: 'Bagaimana cara menyaring opsi soal figural analogi A ke B seperti C ke D?',
        directAnswer:
          'Ubah hubungan antara gambar A dan gambar B menjadi dua kalimat aturan sederhana (misalnya putar 90 derajat dan balik warna), lalu terapkan persis aturan yang sama pada gambar C.',
        bullets: [
          'Cek perubahan ukuran atau garis pembentuk terlebih dulu sebelum detail titik kecil.',
          'Di soal Ketidaksamaan, hitung jumlah total sisi dan cek konsistensi rotasi atau posisi relatif bangun dalam (searah vs berlawanan).',
        ],
      },
      {
        heading: 'Di mana melatih soal figural agar gambar dan rotasinya akurat?',
        directAnswer:
          'Semua 74 soal figural di Duel Pejuang NIP, baik pada Bank Soal, Tryout CAT, maupun mode Duel Figural SVG, memakai rendering vektor SVG deterministik.',
        bullets: [
          'Pilih mode Fokus Materi "Figural SVG" di Lobby Arena Mabar atau Tryout TIU untuk menguji kecepatan baca pola visual dalam 20 detik.',
          'Gunakan fitur Bookmark untuk menyimpan pola kombinasi ganda yang masih membingungkan.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Berapa porsi soal figural di ujian SKD TIU BKN?',
        a: 'Umumnya tersedia sekitar 6 hingga 8 soal figural dari total 35 soal TIU yang mencakup serial, analogi gambar, dan ketidaksamaan.',
      },
    ],
  },
  {
    slug: 'pilar-negara-uud-1945-twk-hots',
    title: 'Strategi implementasi pilar negara & UUD 1945 di soal TWK HOTS',
    metaTitle: 'Strategi soal TWK HOTS Pilar Negara & UUD 1945',
    description:
      'Cara menalar kasus implementasi 45 butir Pancasila, kewenangan lembaga UUD 1945 pasca-amandemen, integritas, dan bela negara di TWK.',
    kategori: 'TWK',
    targetSubcategory: 'Pilar Negara',
    studySlug: 'twk',
    materiSlug: 'twk-pilar-negara',
    readMinutes: 6,
    leadAnswer:
      'Soal TWK terbaru tidak lagi menanyakan hafalan nomor pasal secara telanjang, melainkan skenario sikap warga negara atau sengketa kewenangan antar lembaga negara. Petakan inti kasus ke 45 butir pengamalan Pancasila dan fungsi konstitusional lembaga terkait.',
    table: {
      caption: 'Pemetaan cepat studi kasus TWK terhadap 4 Pilar Kebangsaan',
      headers: ['Isu utama dalam soal', 'Pilar / Topik', 'Kata kunci penentu', 'Fokus analisis'],
      rows: [
        ['Konflik kepentingan & suap', 'Integritas', 'Gratifikasi, whistleblower, netralitas ASN', 'Tolak & lapor sesuai kode etik'],
        ['Hak pilih & kesetaraan di hukum', 'Sila ke-2 vs Sila ke-5', 'Martabat kemanusiaan vs akses publik merata', 'Bedakan hak individu dan keadilan sosial'],
        ['Sengketa MK, MA, DPR, Presiden', 'UUD 1945 & Tata Negara', 'Uji materi UU (MK) vs peraturan di bawah UU (MA)', 'Cek hierarki UU No. 12/2011'],
        ['Disinformasi & ancaman siber', 'Bela Negara vs Nasionalisme', 'Kesadaran menjaga kedaulatan digital & persatuan', 'Wujud bela negara non-militer'],
      ],
    },
    sections: [
      {
        heading: 'Bagaimana membedakan pengamalan Sila ke-2 dan Sila ke-5 Pancasila dalam soal kasus?',
        directAnswer:
          'Sila ke-2 berfokus pada kesetaraan derajat manusia, simpati kemanusiaan, dan anti-perundungan, sedangkan Sila ke-5 menekankan pembagian sumber daya adil, hak bekerja, serta menghormati karya orang lain untuk kepentingan umum.',
        bullets: [
          'Aksi bantuan bencana dan membela korban perundungan mengarah ke Sila ke-2.',
          'Menjaga fasilitas umum, menolak korupsi anggaran, dan bersikap adil dalam distribusi bansos mengarah ke Sila ke-5.',
        ],
      },
      {
        heading: 'Apa pembeda utama Nasionalisme dan Bela Negara pada opsi TWK?',
        directAnswer:
          'Nasionalisme menonjolkan rasa cinta tanah air, kebanggaan produk lokal, dan persatuan di atas perbedaan suku/agama, sedangkan Bela Negara menekankan kerelaan berkontribusi aktif dan berkorban menghadapi ancaman nyata terhadap negara.',
        bullets: [
          'Keduanya sering muncul berdampingan pada opsi pengecoh; baca kalimat tanya terakhir apakah menekankan "identitas persatuan" atau "tindakan mempertahankan kedaulatan".',
          'Selalu cek apakah konteks kalimat menuntut penerapan Bahasa Indonesia baku (EYD V) bila soal berbentuk paragraf bacaan.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Apakah hafalan detail pasal UUD 1945 masih diperlukan untuk TWK?',
        a: 'Perlu untuk pasal inti seperti Pasal 1, 23, 24, 27-34 UUD 1945, khususnya dalam membedakan kewenangan eksekutif, legislatif, dan yudikatif.',
      },
    ],
  },
  {
    slug: 'manajemen-waktu-tryout-cat-bkn-100-menit',
    title: 'Manajemen waktu 110 soal Tryout CAT BKN dalam 100 menit',
    metaTitle: 'Manajemen waktu 110 soal Tryout CAT BKN (100 mnt)',
    description:
      'Pembagian waktu ideal TWK, TIU, dan TKP dalam 100 menit CAT BKN beserta strategi penggunaan tombol Ragu-ragu agar lolos passing grade.',
    kategori: 'TKP',
    targetSubcategory: 'Profesionalisme',
    studySlug: 'tkp',
    materiSlug: 'tkp-sosbud-profesional',
    readMinutes: 5,
    leadAnswer:
      'Bagi 100 menit CAT BKN menjadi tiga blok ketat: 25 menit untuk 30 soal TWK, 35 menit untuk 35 soal TIU, dan 32 menit untuk 45 soal TKP, dengan cadangan 8 menit akhir khusus meninjau ulang soal bertanda Ragu-ragu.',
    table: {
      caption: 'Alokasi waktu dan batas aman skor passing grade Formasi Umum BKN',
      headers: ['Pilar ujian', 'Jumlah soal', 'Target waktu', 'Ambang batas PG (Umum)'],
      rows: [
        ['TWK', '30 soal', '25 menit (~50 dtk/soal)', 'Min 65 / 150 (13 benar)'],
        ['TIU', '35 soal', '35 menit (~60 dtk/soal)', 'Min 80 / 175 (16 benar)'],
        ['TKP', '45 soal', '32 menit (~42 dtk/soal)', 'Min 166 / 225'],
        ['Review Ragu-ragu', 'Sisa tertandai', '8 menit akhir', 'Pastikan 0 soal kosong'],
      ],
    },
    sections: [
      {
        heading: 'Urutan pengerjaan soal mana yang paling aman untuk menjaga fokus di CAT BKN?',
        directAnswer:
          'Kerjakan pilar dengan tingkat bacaan berat (TKP atau TWK) saat pikiran masih segar, atau selesaikan soal pendek TIU Figural dan Deret lebih awal sebelum masuk ke soal cerita panjang.',
        bullets: [
          'Jangan pernah terpaku lebih dari 75 detik pada satu nomor hitungan atau bacaan panjang; pilih jawaban sementara terbaik lalu aktifkan status Ragu-ragu.',
          'Karena tidak ada sistem pengurangan nilai (minus 0), pastikan semua 110 nomor terisi sebelum menekan tombol Selesai.',
        ],
      },
      {
        heading: 'Bagaimana memanfaatkan fitur Tryout Mini dan Tryout Akbar di Duel Pejuang NIP?',
        directAnswer:
          'Gunakan Mini Tryout (37 soal / 35 menit) di hari kerja untuk menjaga kecepatan pacing, lalu uji ketahanan fokus penuh di paket 110 soal setiap akhir pekan pada Tryout Akbar Nasional.',
        bullets: [
          'Semua nomor bertanda Ragu-ragu dan jawaban salah pada Tryout otomatis masuk ke antrean Spaced Repetition (1, 3, dan 7 hari) di Ruang Belajar.',
          'Pantau perkembangan skor di Tab Rapor untuk memastikan ketiga pilar melewati ambang batas Formasi Umum, Cumlaude, atau Daerah.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Apakah soal TKP boleh dikerjakan paling awal di sistem CAT BKN?',
        a: 'Ya. Sistem CAT BKN dan simulator Tryout di Duel Pejuang NIP menyediakan Panel Nomor Soal bebas loncat kapan saja dari nomor 1 sampai 110.',
      },
    ],
  },
];

export function getGuideBySlug(slug: string): StrategyGuide | undefined {
  return STRATEGY_GUIDES.find((g) => g.slug === slug);
}
