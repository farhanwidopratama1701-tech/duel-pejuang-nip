import {
  makeMcq,
  makeScaledQuestion,
  pick,
  randInt,
  shuffleWithRng,
} from './pack-helpers.mjs';

/* ============================================================================
 * 1. TWK GENERATOR (Target 5.000 -> ~3.615 generated)
 * ============================================================================ */

const TWK_ROLES = [
  'analis layanan publik', 'staf perencanaan daerah', 'auditor muda inspektorat', 'penyuluh lapangan',
  'operator sistem kepegawaian', 'petugas loket terpadu', 'sekretaris tim kerja', 'ketua panitia kegiatan',
  'bendahara pengeluaran unit', 'pengawas ketertiban kota', 'pustakawan instansi', 'pramubakti senior',
  'arsiparis dinas', 'koordinator posko bencana', 'tenaga medis puskesmas', 'guru aparatur negeri',
  'panitia pengadaan barang', 'verifikator berkas izin', 'fasilitator pemberdayaan desa', 'pejabat fungsional muda',
];

const TWK_PLACES = [
  'kantor pelayanan terpadu satu pintu', 'rapat musyawarah perencanaan daerah', 'unit kerja kementerian pusat',
  'forum koordinasi lintas dinas', 'posko tanggap darurat kabupaten', 'balai latihan kerja wilayah',
  'lingkungan perumahan dinas ASN', 'loket administrasi kependudukan', 'rapat penyusunan anggaran tahunan',
  'forum mediasi sengketa warga', 'lingkungan sekolah negeri binaan', 'rumah sakit rujukan daerah',
  'kantor perwakilan wilayah perbatasan', 'rapat evaluasi kinerja triwulanan',
];

const PANCASILA_CASES = [
  {
    sila: 'Ketuhanan Yang Maha Esa (Sila ke-1)',
    situasi: 'menyediakan jadwal ibadah yang adil dan melarang pemaksaan keyakinan dalam penyusunan jadwal piket hari besar',
    inti: 'Menghormati kebebasan beragama dan membangun kerukunan antarpemeluk tanpa diskriminasi.',
    wrong: [
      'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
      'Persatuan Indonesia (Sila ke-3)',
      'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
      'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    ],
  },
  {
    sila: 'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
    situasi: 'memberikan perlakuan bermartabat, antrean prioritas bagi lansia/disabilitas, dan menolak segala perundungan antarrekan',
    inti: 'Menjunjung tinggi harkat martabat manusia, kesetaraan hak asasi, dan tenggang rasa kemanusiaan.',
    wrong: [
      'Ketuhanan Yang Maha Esa (Sila ke-1)',
      'Persatuan Indonesia (Sila ke-3)',
      'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
      'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    ],
  },
  {
    sila: 'Persatuan Indonesia (Sila ke-3)',
    situasi: 'mengutamakan keutuhan kepentingan bangsa di atas ego golongan atau kedaerahan saat terjadi perbedaan latar belakang tim',
    inti: 'Mengutamakan persatuan, kesatuan, dan solidaritas kebangsaan melampaui sekat primordial.',
    wrong: [
      'Ketuhanan Yang Maha Esa (Sila ke-1)',
      'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
      'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
      'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    ],
  },
  {
    sila: 'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
    situasi: 'mengedepankan dialog musyawarah mufakat, menghargai suara minoritas, dan menjalankan keputusan bersama secara ikhlas',
    inti: 'Pengambilan keputusan demokratis melalui musyawarah mufakat disertai tanggung jawab moral atas hasil forum.',
    wrong: [
      'Ketuhanan Yang Maha Esa (Sila ke-1)',
      'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
      'Persatuan Indonesia (Sila ke-3)',
      'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    ],
  },
  {
    sila: 'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    situasi: 'menjaga keseimbangan hak dan kewajiban, menggunakan fasilitas negara secara hemat tanpa gaya hidup mewah, dan menyalurkan subsidi tepat sasaran',
    inti: 'Pemerataan kesejahteraan, etos kerja adil, antikemewahan pada sumber daya publik, dan penghormatan hak orang lain.',
    wrong: [
      'Ketuhanan Yang Maha Esa (Sila ke-1)',
      'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
      'Persatuan Indonesia (Sila ke-3)',
      'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
    ],
  },
  {
    sila: 'Ketuhanan Yang Maha Esa (Sila ke-1)',
    situasi: 'menolak segala bentuk ujaran penodaan agama di forum resmi unit kerja serta memastikan kebebasan beribadah bagi pemohon layanan lintas keyakinan',
    inti: 'Ketakwaan, toleransi aktif, dan penghindaran paksaan keyakinan dalam tata kelola pemerintahan.',
    wrong: [
      'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
      'Persatuan Indonesia (Sila ke-3)',
      'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
      'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    ],
  },
  {
    sila: 'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
    situasi: 'menggalang solidaritas kemanusiaan cepat tanpa membedakan latar belakang etnis bagi warga terdampak banjir bandang di daerah tetangga',
    inti: 'Pengakuan kesetaraan derajat manusia dan kepekaan kemanusiaan universal dalam bertindak.',
    wrong: [
      'Ketuhanan Yang Maha Esa (Sila ke-1)',
      'Persatuan Indonesia (Sila ke-3)',
      'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
      'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    ],
  },
  {
    sila: 'Persatuan Indonesia (Sila ke-3)',
    situasi: 'bangga memakai produk karya UMKM dalam negeri pada pengadaan seragam kerja serta meredam sentimen putra daerah versus pendatang',
    inti: 'Cinta tanah air, pengutamaan produk nasional, dan persaudaraan sebangsa di atas sekat wilayah.',
    wrong: [
      'Ketuhanan Yang Maha Esa (Sila ke-1)',
      'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
      'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
      'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    ],
  },
  {
    sila: 'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
    situasi: 'menerima hasil keputusan rapat yang telah disepakati mayoritas peserta dengan lapang dada tanpa melakukan boikot kerja di belakang forum',
    inti: 'Etika demokrasi bermartabat: menyampaikan usul secara santun dan tunduk bertanggung jawab pada kesepakatan musyawarah.',
    wrong: [
      'Ketuhanan Yang Maha Esa (Sila ke-1)',
      'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
      'Persatuan Indonesia (Sila ke-3)',
      'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    ],
  },
  {
    sila: 'Keadilan Sosial bagi Seluruh Rakyat Indonesia (Sila ke-5)',
    situasi: 'menghargai hak cipta karya analisis rekan muda dalam laporan resmi dan menjaga ruang publik agar tidak dikuasai sekelompok pihak secara sepihak',
    inti: 'Menghargai karya orang lain, menolak monopoli fasilitas umum, dan menegakkan keadilan distributif.',
    wrong: [
      'Ketuhanan Yang Maha Esa (Sila ke-1)',
      'Kemanusiaan yang Adil dan Beradab (Sila ke-2)',
      'Persatuan Indonesia (Sila ke-3)',
      'Kerakyatan yang Dipimpin oleh Hikmat Kebijaksanaan dalam Permusyawaratan/Perwakilan (Sila ke-4)',
    ],
  },
];

const UUD_FACTS = [
  {
    pasal: 'Pasal 1 Ayat (3) UUD 1945',
    fakta: 'menegaskan bahwa Negara Indonesia adalah negara hukum (rechtsstaat), bukan negara kekuasaan belaka (machtsstaat)',
    pengecoh: ['Pasal 1 Ayat (1) UUD 1945', 'Pasal 1 Ayat (2) UUD 1945', 'Pasal 27 Ayat (1) UUD 1945', 'Pasal 28D Ayat (1) UUD 1945'],
    pelajaran: 'Setiap tindakan aparatur dan lembaga negara harus memiliki dasar hukum sah, bukan kehendak sepihak pejabat.',
  },
  {
    pasal: 'Pasal 7A dan 7B UUD 1945',
    fakta: 'mengatur pemberhentian Presiden/Wakil Presiden dalam masa jabatannya oleh MPR atas usul DPR setelah terlebih dahulu diputus terbukti oleh Mahkamah Konstitusi (MK)',
    pengecoh: ['Pasal 5 Ayat (1) UUD 1945', 'Pasal 11 Ayat (1) UUD 1945', 'Pasal 20A Ayat (1) UUD 1945', 'Pasal 24A Ayat (1) UUD 1945'],
    pelajaran: 'Impeachment melibatkan DPR sebagai pengusul, MK sebagai pemutus hukum dalam maks 90 hari, dan MPR sebagai pelaksana putusan.',
  },
  {
    pasal: 'Pasal 20 Ayat (5) UUD 1945',
    fakta: 'menetapkan bahwa Rancangan Undang-Undang yang telah disetujui bersama DPR dan Presiden sah menjadi UU dan wajib diundangkan apabila Presiden tidak mengesahkannya dalam waktu 30 hari',
    pengecoh: ['Pasal 22 Ayat (2) UUD 1945', 'Pasal 23 Ayat (2) UUD 1945', 'Pasal 19 Ayat (1) UUD 1945', 'Pasal 21 UUD 1945'],
    pelajaran: 'Batas 30 hari mencegah RUU yang sudah disetujui bersama DPR-Presiden macet hanya karena belum ditandatangani.',
  },
  {
    pasal: 'Pasal 22 Ayat (1)-(2) UUD 1945',
    fakta: 'memberikan kewenangan kepada Presiden dalam hal ihwal kegentingan yang memaksa untuk menetapkan Perppu yang wajib mendapat persetujuan DPR dalam persidangan berikutnya',
    pengecoh: ['Pasal 5 Ayat (2) UUD 1945', 'Pasal 20 Ayat (2) UUD 1945', 'Pasal 24C Ayat (1) UUD 1945', 'Pasal 12 UUD 1945'],
    pelajaran: 'Perppu setara UU dan langsung berlaku sementara, namun akan dicabut apabila DPR menolak menyetujuinya pada masa sidang berikutnya.',
  },
  {
    pasal: 'Pasal 23E UUD 1945',
    fakta: 'mengamanatkan kepada Badan Pemeriksa Keuangan (BPK) yang bebas dan mandiri untuk memeriksa pengelolaan dan tanggung jawab keuangan negara serta menyerahkan hasilnya ke DPR, DPD, dan DPRD',
    pengecoh: ['Pasal 23D UUD 1945', 'Pasal 23F UUD 1945', 'Pasal 23G UUD 1945', 'Pasal 24B UUD 1945'],
    pelajaran: 'BPK menyerahkan hasil pemeriksaan kepada lembaga perwakilan rakyat; tindak lanjut temuan menjadi kewenangan aparat penegak hukum/instansi.',
  },
  {
    pasal: 'Pasal 24C Ayat (1) UUD 1945',
    fakta: 'menetapkan kewenangan Mahkamah Konstitusi mengadili pada tingkat pertama dan terakhir yang putusannya bersifat final atas pengujian UU terhadap UUD, sengketa kewenangan lembaga, pembubaran parpol, dan sengketa hasil pemilu',
    pengecoh: ['Pasal 24A Ayat (1) UUD 1945', 'Pasal 24B Ayat (1) UUD 1945', 'Pasal 22E Ayat (5) UUD 1945', 'Pasal 25 UUD 1945'],
    pelajaran: 'MK menguji UU terhadap UUD, sedangkan Mahkamah Agung (Pasal 24A) menguji peraturan perundang-undangan DI BAWAH undang-undang terhadap undang-undang.',
  },
  {
    pasal: 'Pasal 27 Ayat (3) UUD 1945',
    fakta: 'menyatakan setiap warga negara berhak dan wajib ikut serta dalam upaya pembelaan negara',
    pengecoh: ['Pasal 30 Ayat (1) UUD 1945', 'Pasal 27 Ayat (1) UUD 1945', 'Pasal 28A UUD 1945', 'Pasal 29 Ayat (2) UUD 1945'],
    pelajaran: 'Bedakan Pasal 27(3) tentang hak dan kewajiban BELA NEGARA dari Pasal 30(1) tentang PERTAHANAN DAN KEAMANAN NEGARA.',
  },
  {
    pasal: 'Pasal 31 Ayat (4) UUD 1945',
    fakta: 'mewajibkan negara memprioritaskan anggaran pendidikan sekurang-kurangnya 20% dari APBN dan APBD guna memenuhi kebutuhan penyelenggaraan pendidikan nasional',
    pengecoh: ['Pasal 31 Ayat (1) UUD 1945', 'Pasal 32 Ayat (1) UUD 1945', 'Pasal 33 Ayat (3) UUD 1945', 'Pasal 34 Ayat (1) UUD 1945'],
    pelajaran: 'Mandat konstitusional 20% anggaran pendidikan berlaku baik di tingkat APBN pusat maupun APBD pemerintah daerah.',
  },
  {
    pasal: 'Pasal 33 Ayat (3) UUD 1945',
    fakta: 'menetapkan bahwa bumi, air, dan kekayaan alam yang terkandung di dalamnya dikuasai oleh negara dan dipergunakan untuk sebesar-besar kemakmuran rakyat',
    pengecoh: ['Pasal 33 Ayat (1) UUD 1945', 'Pasal 33 Ayat (2) UUD 1945', 'Pasal 34 Ayat (2) UUD 1945', 'Pasal 28H Ayat (1) UUD 1945'],
    pelajaran: 'Ayat (1) = kekeluargaan, Ayat (2) = cabang produksi penting, Ayat (3) = bumi-air-kekayaan alam, Ayat (4) = demokrasi ekonomi berkelanjutan.',
  },
  {
    pasal: 'Pasal 37 UUD 1945',
    fakta: 'mengatur tata cara perubahan UUD dengan pengajuan sekurang-kurangnya 1/3 anggota MPR, dihadiri 2/3 anggota, disetujui 50%+1 seluruh anggota MPR, dan khusus bentuk NKRI tidak dapat dilakukan perubahan',
    pengecoh: ['Pasal 3 Ayat (1) UUD 1945', 'Pasal 2 Ayat (1) UUD 1945', 'Pasal 36C UUD 1945', 'Pasal 18B UUD 1945'],
    pelajaran: 'Pasal 37 Ayat (5) mengunci bentuk Negara Kesatuan Republik Indonesia sebagai klausul abadi tak dapat diubah.',
  },
  {
    pasal: 'Pasal 28J Ayat (2) UUD 1945',
    fakta: 'menyatakan bahwa dalam menjalankan hak dan kebebasannya, setiap orang wajib tunduk pada pembatasan yang ditetapkan oleh undang-undang demi menjamin pengakuan serta penghormatan atas hak orang lain dan moral, nilai agama, keamanan, dan ketertiban umum',
    pengecoh: ['Pasal 28A UUD 1945', 'Pasal 28E Ayat (3) UUD 1945', 'Pasal 28I Ayat (1) UUD 1945', 'Pasal 28D Ayat (1) UUD 1945'],
    pelajaran: 'Pasal 28J(2) merupakan pasal pembatasan HAM di tingkat konstitusi agar kebebasan individu tetap bertanggung jawab.',
  },
  {
    pasal: 'Pasal 22E Ayat (1) UUD 1945',
    fakta: 'menetapkan asas penyelenggaraan pemilihan umum di Indonesia setiap lima tahun sekali secara langsung, umum, bebas, rahasia, jujur, dan adil (Luber Jurdil)',
    pengecoh: ['Pasal 19 Ayat (2) UUD 1945', 'Pasal 22D Ayat (1) UUD 1945', 'Pasal 6A Ayat (1) UUD 1945', 'Pasal 18 Ayat (4) UUD 1945'],
    pelajaran: 'Asas Luber Jurdil dan periodisasi 5 tahunan pemilu diatur terpadu dalam Bab VIIB Pasal 22E.',
  },
  {
    pasal: 'Pasal 24B Ayat (1) UUD 1945',
    fakta: 'mengatur kedudukan Komisi Yudisial (KY) yang bersifat mandiri serta berwenang mengusulkan pengangkatan hakim agung dan menjaga serta menegakkan kehormatan, keluhuran martabat, dan perilaku hakim',
    pengecoh: ['Pasal 24A Ayat (3) UUD 1945', 'Pasal 24C Ayat (2) UUD 1945', 'Pasal 23F Ayat (1) UUD 1945', 'Pasal 25 UUD 1945'],
    pelajaran: 'KY tidak memutus perkara pengadilan, melainkan mengawasi perilaku hakim dan mengusulkan calon hakim agung.',
  },
  {
    pasal: 'Pasal 18 Ayat (2) dan (5) UUD 1945',
    fakta: 'memberikan kewenangan kepada pemerintahan daerah untuk mengatur dan mengurus sendiri urusan pemerintahan menurut asas otonomi seluas-luasnya serta tugas pembantuan, kecuali urusan pemerintahan yang oleh undang-undang ditentukan sebagai urusan Pemerintah Pusat',
    pengecoh: ['Pasal 18B Ayat (2) UUD 1945', 'Pasal 17 Ayat (1) UUD 1945', 'Pasal 22D Ayat (2) UUD 1945', 'Pasal 4 Ayat (1) UUD 1945'],
    pelajaran: 'Otonomi luas daerah tetap berada dalam bingkai NKRI dan mengecualikan 6 urusan absolut Pemerintah Pusat.',
  },
  {
    pasal: 'Pasal 34 Ayat (1)-(2) UUD 1945',
    fakta: 'mengamanatkan bahwa fakir miskin dan anak-anak yang terlantar dipelihara oleh negara serta negara mengembangkan sistem jaminan sosial bagi seluruh rakyat',
    pengecoh: ['Pasal 27 Ayat (2) UUD 1945', 'Pasal 33 Ayat (1) UUD 1945', 'Pasal 28H Ayat (3) UUD 1945', 'Pasal 31 Ayat (2) UUD 1945'],
    pelajaran: 'Bab XIV menggabungkan kedaulatan ekonomi rakyat (Pasal 33) dan jaminan kesejahteraan sosial (Pasal 34).',
  },
];

const NKRI_SEJARAH_FACTS = [
  {
    sub: 'NKRI',
    topik: 'Urusan Pemerintahan Absolut (UU 23/2014)',
    soalPola: 'Berdasarkan UU No. 23 Tahun 2014, manakah kewenangan yang mutlak menjadi Urusan Pemerintahan Absolut Pemerintah Pusat (bukan urusan otonomi daerah) terkait',
    benar: 'politik luar negeri, pertahanan, keamanan, yustisi, moneter dan fiskal nasional, serta agama',
    salah: [
      'pendidikan dasar, kesehatan daerah, pekerjaan umum, dan penataan ruang kota',
      'pengelolaan pasar tradisional, retribusi parkir, izin bangunan lokal, dan pariwisata kabupaten',
      'penanggulangan kemiskinan tingkat desa, koperasi wilayah, dan pemberdayaan perempuan daerah',
      'pengendalian lalu lintas kabupaten, persampahan lokal, dan penerbitan IMB daerah',
    ],
    cara: '6 urusan absolut pusat dalam UU 23/2014 wajib dihafal akronimnya: Po-Per-Ke-Yu-Mo-A (Politik LN, Pertahanan, Keamanan, Yustisi, Moneter/Fiskal, Agama).',
  },
  {
    sub: 'NKRI',
    topik: 'Batas Maritim & UNCLOS 1982',
    soalPola: 'Sesuai hukum laut UNCLOS 1982 hasil perjuangan Deklarasi Djuanda, batas Zona Ekonomi Eksklusif (ZEE) Indonesia tempat negara memiliki hak berdaulat atas sumber daya alam hayati/nonhayati adalah selebar',
    benar: '200 mil laut diukur dari garis pangkal kepulauan Indonesia',
    salah: [
      '12 mil laut diukur dari garis air surut pantai terluar',
      '24 mil laut sebagai zona tambahan pengawasan bea cukai',
      '100 mil laut khusus eksplorasi perikanan tangkap nasional',
      '350 mil laut tanpa mempertimbangkan klaim negara tetangga',
    ],
    cara: 'Laut Teritorial = 12 mil (kedaulatan penuh), Zona Tambahan = 24 mil, ZEE = 200 mil laut (hak berdaulat eksplorasi sumber daya alam).',
  },
  {
    sub: 'Sejarah Indonesia',
    topik: 'Sidang BPUPKI & Panitia Sembilan',
    soalPola: 'Dalam dinamika perumusan dasar negara menjelang Proklamasi Kemerdekaan terkait',
    benar: 'Piagam Jakarta tanggal 22 Juni 1945 yang disusun Panitia Sembilan kemudian disempurnakan PPKI pada 18 Agustus 1945 demi menjaga persatuan bangsa Indonesia yang majemuk',
    salah: [
      'Deklarasi Sutan Sjahrir pada 14 November 1945 tentang sistem kabinet parlementer',
      'Keputusan KNIP pada 16 Oktober 1945 yang mengubah fungsi legislatif sementara',
      'Konferensi Meja Bundar di Den Haag yang menata bentuk negara serikat sementara',
      'Perjanjian Linggarjati di Kuningan terkait pengakuan de facto Jawa, Madura, dan Sumatra',
    ],
    cara: 'Panitia Sembilan merumuskan Piagam Jakarta (22 Juni 1945); sehari setelah Proklamasi (18 Agustus 1945), PPKI mengubah tujuh kata sila pertama menjadi "Ketuhanan Yang Maha Esa" untuk menjaga keutuhan wilayah Timur.',
  },
  {
    sub: 'Sejarah Indonesia',
    topik: 'Sumpah Pemuda 1928 & Kebangkitan Nasional',
    soalPola: 'Salah satu tonggak penguatan identitas nasional sebelum kemerdekaan saat Kongres Pemuda II tanggal 28 Oktober 1928 di Batavia yang berkaitan dengan',
    benar: 'ikrar bertumpah darah satu Indonesia, berbangsa satu Indonesia, dan menjunjung bahasa persatuan Bahasa Indonesia yang diiringi kumandang instrumental Indonesia Raya',
    salah: [
      'pembentukan organisasi modern pertama Budi Utomo oleh dr. Sutomo pada 20 Mei 1908',
      'pengiriman delegasi diplomasi pertama ke Konvensi Asia-Afrika di Bandung tahun 1955',
      'perlawanan senjata Serangan Umum 1 Maret 1949 di Yogyakarta di bawah Jenderal Sudirman',
      'dekret pembubaran konstituante dan pemberlakuan kembali UUD 1945 tanggal 5 Juli 1959',
    ],
    cara: 'Kongres Pemuda II (27–28 Oktober 1928) menghasilkan Sumpah Pemuda serta memperkenalkan lagu Indonesia Raya ciptaan W.R. Supratman.',
  },
  {
    sub: 'Bhinneka Tunggal Ika',
    topik: 'Semboyan Sutasoma & Multikulturalisme ASN',
    soalPola: 'Makna filosofis Bhinneka Tunggal Ika karya Mpu Tantular dalam Kitab Sutasoma yang relevan bagi tata laksana birokrasi modern adalah',
    benar: 'mengakui serta menghormati keragaman suku, adat, bahasa, dan keyakinan sebagai kekuatan integratif demi keutuhan tujuan bernegara',
    salah: [
      'menyeragamkan seluruh adat dan bahasa daerah menjadi satu corak tunggal budaya perkotaan',
      'memisahkan wilayah pelayanan publik berdasarkan kesamaan etnis mayoritas kecamatan',
      'membatasi akses ekspresi tradisi lokal di ruang publik instansi pemerintahan',
      'mengutamakan budaya mayoritas setempat di atas standar prosedur pelayanan nasional',
    ],
    cara: 'Bhinneka Tunggal Ika bukan asimilasi paksa yang menghapus perbedaan, melainkan kesatuan tujuan di tengah keragaman warga negara.',
  },
  {
    sub: 'Integritas',
    topik: 'Pelaporan Gratifikasi UU Tipikor (UPG / KPK)',
    soalPola: 'Sesuai Pasal 12B dan 12C UU No. 20 Tahun 2001 tentang Pemberantasan Tindak Pidana Korupsi, apabila seorang pejabat negeri/ASN terpaksa menerima pemberian terkait jabatan yang dikirimkan diam-diam tanpa sepengetahuan saat itu, batas waktu maksimal pelaporan kepada KPK/UPG agar terlepas dari ancaman pidana adalah',
    benar: '30 (tiga puluh) hari kerja terhitung sejak tanggal gratifikasi diterima',
    salah: [
      '7 (tujuh) hari kalender dengan syarat mendapat persetujuan lisan kepala seksi',
      '60 (enam puluh) hari kerja setelah tahun anggaran berjalan resmi ditutup BPK',
      '14 (empat belas) hari kerja setelah penerima mengembalikan separuh nilai hadiah',
      '90 (sembilan puluh) hari kerja asalkan dicatat pada buku tamu pribadi unit kerja',
    ],
    cara: 'Pasal 12C ayat (2) UU Tipikor menegaskan laporan wajib disampaikan paling lambat 30 hari kerja sejak tanggal gratifikasi diterima.',
  },
  {
    sub: 'Integritas',
    topik: '9 Nilai Antikorupsi KPK',
    soalPola: 'Dalam pelatihan pembangunan karakter integritas KPK dikenal 9 nilai antikorupsi (Jujur, Peduli, Mandiri, Disiplin, Tanggung Jawab, Kerja Keras, Sederhana, Berani, Adil). Manakah sikap operasional yang mencerminkan integritas inti terkait',
    benar: 'konsisten menolak suap atau penggelembungan SPJ maupun fiktif meskipun tidak diawasi atasan langsung serta berani melapor sesuai prosedur resmi',
    salah: [
      'mengikuti kebiasaan lama rekan unit mencairkan honor fiktif agar tetap menjaga kekompakan',
      'menerima bingkisan vendor di luar jam kantor karena dianggap sekadar tradisi ucapan terima kasih',
      'menunda pelaporan selisih kas kecil hingga pemeriksaan akhir tahun oleh auditor eksternal',
      'membocorkan seluruh draf dokumen audit internal ke grup percakapan media sosial publik',
    ],
    cara: 'Integritas menyelaraskan pikiran, ucapan, dan perbuatan berdasar kebenaran hukum sekalipun tanpa kehadiran pengawas.',
  },
  {
    sub: 'Sejarah Indonesia',
    topik: 'Perjanjian Roem-Royen & KMB 1949',
    soalPola: 'Rangkaian diplomasi penting tahun 1949 untuk menghentikan agresi militer dan memperoleh pengakuan kedaulatan penuh dari Kerajaan Belanda berpuncak pada',
    benar: 'Konferensi Meja Bundar (KMB) di Den Haag pada 23 Agustus–2 November 1949 dengan pengakuan kedaulatan RI dalam bentuk RIS pada 27 Desember 1949',
    salah: [
      'Perjanjian Linggarjati di Kuningan yang mengesahkan de facto wilayah Sumatra, Jawa, dan Madura saja',
      'Perjanjian Renville di atas kapal perang USS Renville yang mengakui Garis Van Mook',
      'Deklarasi Djuanda tahun 1957 mengenai penyatuan wilayah perairan antar-pulau Nusantara',
      'Perjanjian New York tahun 1962 terkait penyelesaian sengketa wilayah Irian Barat',
    ],
    cara: 'KMB Den Haag mengakhiri konflik bersenjata dengan Belanda dan mengantarkan penyerahan kedaulatan resmi pada 27 Desember 1949.',
  },
  {
    sub: 'Sejarah Indonesia',
    topik: 'Dekrit Presiden 5 Juli 1959',
    soalPola: 'Kegagalan Badan Konstituante menyusun undang-undang dasar baru memicu krisis ketatanegaraan pada masa Demokrasi Liberal yang berakhir melalui Dekrit Presiden 5 Juli 1959 dengan diktum utama',
    benar: 'pembubaran Konstituante, berlakunya kembali UUD 1945 dan tidak berlakunya lagi UUDS 1950, serta pembentukan MPRS dan DPAS',
    salah: [
      'pembentukan Kabinet Gotong Royong serta pembubaran Dewan Perwakilan Rakyat Daerah seluruh Indonesia',
      'pengubahan bentuk negara kesatuan menjadi serikat otonom berbasis provinsi kepulauan',
      'penetapan pemilihan umum parlemen serentak dan pengangkatan menteri oleh parlemen',
      'penyatuan seluruh partai politik ke dalam satu majelis tunggal di tingkat kecamatan',
    ],
    cara: 'Tiga poin resmi Dekrit Presiden 5 Juli 1959 mengakhiri era UUDS 1950 dan mengembalikan Indonesia pada UUD 1945.',
  },
  {
    sub: 'Bhinneka Tunggal Ika',
    topik: 'Pencegahan Diskriminasi UU 40/2008',
    soalPola: 'Berdasarkan UU No. 40 Tahun 2008 tentang Penghapusan Diskriminasi Ras dan Etnis, kewajiban aparatur penyelenggara negara dalam merespons keberagaman pemohon layanan di loket publik ialah',
    benar: 'menjamin perlakuan setara, bebas pembedaan ras/etnis, dan menyediakan akses informasi yang sama bagi seluruh warga negara',
    salah: [
      'mengutamakan pemohon yang berasal dari domisili suku dominan demi kelancaran komunikasi harian',
      'mensyaratkan surat keterangan adat tambahan hanya kepada warga pendatang antarprovinsi',
      'membatasi kuota layanan administrasi bagi warga yang tidak fasih berbahasa daerah setempat',
      'memisahkan jalur antrean berdasarkan asal daerah kelahiran tanpa kebutuhan kerentanan fisik',
    ],
    cara: 'UU 40/2008 melarang segala bentuk pembatasan atau pengecualian hak pelayanan publik atas dasar ras maupun etnis.',
  },
  {
    sub: 'NKRI',
    topik: 'Core Values ASN BerAKHLAK & Netralitas',
    soalPola: 'Dalam UU No. 20 Tahun 2023 tentang ASN dan orientasi nilai dasar BerAKHLAK, sikap netralitas aparatur sipil negara pada tahun politik kontestasi pemilu ditunjukkan oleh perilaku',
    benar: 'tidak memihak, tidak menjadi juru kampanye atau mengarahkan pilihan pemilih, dan tidak menggunakan fasilitas jabatan untuk peserta pemilu mana pun',
    salah: [
      'memberi tanda suka dan menyebarkan materi kampanye salah satu pasangan calon melalui akun media sosial pribadi ASN',
      'mengizinkan kendaraan dinas operasional dipakai untuk mengantar logistik acara tim pemenangan kandidat',
      'menjanjikan percepatan pencairan bantuan sosial khusus warga yang mendukung tokoh petahana',
      'menghadiri deklarasi dukungan politik terbuka bersama jajaran aparat desa pada hari kerja efektif',
    ],
    cara: 'Asas netralitas mewajibkan ASN bebas dari pengaruh intervensi golongan/parpol, termasuk di media sosial dan penggunaan aset dinas.',
  },
];

// Bank kata baku KBBI & salah eja untuk soal Bahasa Indonesia yang super autentik & tak terbatas
const KBBI_PAIRS = [
  ['analisis', 'analisa'], ['apotek', 'apotik'], ['atlet', 'atlit'], ['antre', 'antri'],
  ['asas', 'azaz'], ['autentik', 'otentik'], ['cenderamata', 'cinderamata'], ['definisi', 'difinisi'],
  ['ekstrem', 'ekstrim'], ['embus', 'hembus'], ['februari', 'pebruari'], ['frekuensi', 'frekwensi'],
  ['hakikat', 'hakekat'], ['hierarki', 'hirarki'], ['izin', 'ijin'], ['jadwal', 'jadual'],
  ['jenazah', 'jenasah'], ['karier', 'karir'], ['kompleks', 'komplek'], ['kreativitas', 'kreatifitas'],
  ['kualitas', 'kwalitas'], ['kuitansi', 'kwitansi'], ['lubang', 'lobang'], ['merek', 'merk'],
  ['metode', 'metoda'], ['miliar', 'milyar'], ['nasihat', 'nasehat'], ['nomor', 'nomer'],
  ['objek', 'obyek'], ['peduli', 'perduli'], ['praktik', 'praktek'], ['provinsi', 'propinsi'],
  ['risiko', 'resiko'], ['saksama', 'seksama'], ['sekadar', 'sekedar'], ['sintesis', 'sintesa'],
  ['sistem', 'sistim'], ['subjek', 'subyek'], ['teknik', 'tehnik'], ['terampil', 'trampil'],
  ['utang', 'hutang'], ['zaman', 'jaman'], ['aktivitas', 'aktifitas'], ['efektivitas', 'efektifitas'],
  ['produktivitas', 'produktifitas'], ['inovatif', 'inopatif'], ['kategori', 'katagori'], ['khawatir', 'khuwatir'],
  ['legalisasi', 'legalisir'], ['standardisasi', 'standarisasi'], ['sertifikat', 'sertipikat'], ['verifikasi', 'veripikasi'],
];

const KTSP_WORDS = [
  ['mengubah', 'merubah', 'ubah'], ['memengaruhi', 'mempengaruhi', 'pengaruh'], ['memedulikan', 'mempedulikan', 'peduli'],
  ['memesona', 'mempesona', 'pesona'], ['memerkosa', 'memperkosa', 'perkosa'], ['mengontrak', 'mengkontrak', 'kontrak'],
  ['menyosialisasikan', 'mensosialisasikan', 'sosialisasi'], ['menargetkan', 'mentargetkan', 'target'],
  ['memopulerkan', 'mempopulerkan', 'populer'], ['menerapkan', 'menterapkan', 'terap'],
  ['menyekolahkan', 'mensekolahkan', 'sekolah'], ['mengelola', 'mengkelola', 'kelola'],
];

function genTwkQuestion(collector, rng) {
  const bucket = randInt(rng, 0, 4);
  const role = pick(rng, TWK_ROLES);
  const place = pick(rng, TWK_PLACES);

  if (bucket === 0) {
    // Pancasila Kasus
    const item = pick(rng, PANCASILA_CASES);
    const frame = pick(rng, [
      `Sebagai seorang ${role} di ${place}, sikap ${item.situasi} merupakan pengamalan paling utama dari sila …`,
      `Dalam pelaksanaan tugas seorang ${role} pada ${place}, keputusan untuk ${item.situasi} paling mencerminkan nilai …`,
      `Ketika menghadapi tantangan di ${place}, tindakan seorang ${role} yang ${item.situasi} mencerminkan penegakan butir Pancasila pada sila …`,
    ]);
    return makeMcq({
      id: collector.nextId('twk-gen'),
      kategori: 'TWK',
      subkategori: 'Pancasila',
      pertanyaan: frame,
      correct: item.sila,
      distractors: item.wrong,
      intiSoal: 'Mengidentifikasi penerapan butir-butir Pancasila (Sila 1–5) pada konteks pelayanan publik dan sosial.',
      caraPahami: `Sila yang tepat adalah ${item.sila} karena menekankan inti perilaku: ${item.inti}`,
      tips: 'Petakan kata kunci: toleransi agama=1, kesetaraan martabat=2, keutuhan bangsa=3, musyawarah=4, pemerataan/antikemewahan=5.',
      rng,
    });
  }

  if (bucket === 1) {
    // UUD 1945
    const u = pick(rng, UUD_FACTS);
    const frame = pick(rng, [
      `Seorang ${role} di ${place} sedang menelaah landasan konstitusional negara yang ${u.fakta}. Ketentuan ini secara tegas diatur di dalam …`,
      `Dalam rapat penyusunan pedoman di ${place}, ${role} menjelaskan norma UUD 1945 yang ${u.fakta}. Pasal manakah yang menjadi rujukan hukumnya?`,
      `Jika dikaji berdasarkan struktur hukum tata negara pada kasus di ${place}, ketentuan konstitusi yang ${u.fakta} tercantum dalam …`,
    ]);
    return makeMcq({
      id: collector.nextId('twk-gen'),
      kategori: 'TWK',
      subkategori: 'UUD 1945',
      pertanyaan: frame,
      correct: u.pasal,
      distractors: u.pengecoh,
      intiSoal: 'Penguasaan pasal strategis UUD 1945 pasca-amendemen dan mekanisme lembaga negara.',
      caraPahami: `${u.pasal} secara eksplisit memuat aturan dimaksud. ${u.pelajaran}`,
      tips: 'Kelompokkan pasal UUD berdasarkan rumpun: Bab I (bentuk/kedaulatan), Bab VII (DPR), VIIIA (BPK), IX (MA/MK), X-XIV (HAM & Ekonomi/Sosial).',
      rng,
    });
  }

  if (bucket === 2) {
    // NKRI / Sejarah / Bhinneka / Integritas
    const f = pick(rng, NKRI_SEJARAH_FACTS);
    return makeMcq({
      id: collector.nextId('twk-gen'),
      kategori: 'TWK',
      subkategori: f.sub,
      pertanyaan: `Pada konteks pembinaan wawasan ${f.topik} yang dibahas oleh ${role} di ${place}: ${f.soalPola} …`,
      correct: f.benar,
      distractors: f.salah,
      intiSoal: `Memahami regulasi nasional, sejarah perjuangan, kebhinekaan, atau integritas pada topik ${f.topik}.`,
      caraPahami: f.cara,
      tips: 'Pastikan selalu membedakan angka batas hukum (30 hari kerja UPG, 200 mil ZEE) maupun kronologi sejarah antarperiode.',
      rng,
    });
  }

  // Bucket 3 & 4: Bahasa Indonesia (Kata Baku KBBI & Peluluhan K-T-S-P & Kata Depan)
  if (rng() > 0.4) {
    const picked = shuffleWithRng(KBBI_PAIRS, rng);
    const target = picked[0]; // [baku, nonbaku]
    const w1 = picked[1];
    const w2 = picked[2];
    const w3 = picked[3];
    const w4 = picked[4];
    const askWhichCorrect = rng() > 0.5;
    const nouns = ['naskah laporan keuangan', 'dokumen usulan anggaran', 'berita acara pemeriksaan', 'telaahan staf pimpinan', 'modul panduan layanan', 'surat edaran resmi instansi'];
    const doc = pick(rng, nouns);

    if (askWhichCorrect) {
      return makeMcq({
        id: collector.nextId('twk-gen'),
        kategori: 'TWK',
        subkategori: 'Bahasa Indonesia',
        pertanyaan: `Saat menyunting ${doc} yang disusun oleh ${role} di ${place}, manakah kalimat yang seluruh kata serapannya SUDAH BAKU sesuai kaidah KBBI dan EYD V?`,
        correct: `Tim memverifikasi ${target[0]} kebutuhan serta meninjau ${w1[0]} kerja lapangan.`,
        distractors: [
          `Tim memverifikasi ${target[1]} kebutuhan serta meninjau ${w1[0]} kerja lapangan.`,
          `Tim memverifikasi ${target[0]} kebutuhan serta meninjau ${w2[1]} kerja lapangan.`,
          `Tim memverifikasi ${w3[1]} anggaran serta meninjau ${w4[0]} kerja lapangan.`,
          `Tim memverifikasi ${w4[1]} berkas serta memeriksa ${w1[1]} layanan publik.`,
        ],
        intiSoal: 'Mengidentifikasi ketepatan ejaan kata baku bahasa Indonesia (KBBI) pada naskah dinas.',
        caraPahami: `Bentuk baku sesuai KBBI adalah "${target[0]}" dan "${w1[0]}", sedangkan bentuk seperti "${target[1]}", "${w2[1]}", "${w3[1]}", dan "${w4[1]}" termasuk ragam tidak baku.`,
        tips: 'Hafalkan pasangan rawan tertukar i/e/y/p seperti risiko, nasihat, kuitansi, hierarki, sistem, dan analisis.',
        rng,
      });
    }

    return makeMcq({
      id: collector.nextId('twk-gen'),
      kategori: 'TWK',
      subkategori: 'Bahasa Indonesia',
      pertanyaan: `Dalam ${doc} oleh ${role} di ${place}, ditemukan penyimpangan kata tidak baku. Kalimat manakah yang mengandung kata TIDAK BAKU?`,
      correct: `Unit pelaksana wajib menjaga ${target[1]} layanan sebelum ${w1[0]} dilaksanakan.`,
      distractors: [
        `Unit pelaksana wajib menjaga ${target[0]} layanan sebelum ${w1[0]} dilaksanakan.`,
        `Seluruh ${w2[0]} pelayanan dicatat dengan ${w3[0]} di atas meja resepsionis.`,
        `Penetapan ${w4[0]} kegiatan mengikuti prosedur pada ${picked[5][0]} pengadaan.`,
        `Tim teknis memperbarui ${picked[6][0]} aplikasi demi kelancaran laporan ${picked[7][0]}.`,
      ],
      intiSoal: 'Mendeteksi kata tidak baku dalam kalimat efektif administrasi perkantoran.',
      caraPahami: `Kata "${target[1]}" tidak baku menurut KBBI; penulisan baku yang benar adalah "${target[0]}". Seluruh kalimat pengecoh lainnya memakai bentuk baku (${w1[0]}, ${w2[0]}, ${w3[0]}, ${w4[0]}).`,
      tips: 'Baca kata serapan per kata secara kritis: cek akhiran -tas/-tif, vokal u/o, serta gugus konsonan ks/kw.',
      rng,
    });
  }

  // Peluluhan K-T-S-P
  const ktsp = shuffleWithRng(KTSP_WORDS, rng);
  const t = ktsp[0]; // [baku, salah, dasar]
  return makeMcq({
    id: collector.nextId('twk-gen'),
    kategori: 'TWK',
    subkategori: 'Bahasa Indonesia',
    pertanyaan: `Ketika menyusun pengumuman oleh ${role} di ${place}, penggunaan kata berimbuhan meN- berdasarkan kaidah peluluhan K-T-S-P yang BENAR terdapat pada kalimat …`,
    correct: `Kebijakan baru itu bertujuan ${t[0]} tata kelola sekaligus ${ktsp[1][0]} mutu layanan publik.`,
    distractors: [
      `Kebijakan baru itu bertujuan ${t[1]} tata kelola sekaligus ${ktsp[1][0]} mutu layanan publik.`,
      `Kebijakan baru itu bertujuan ${t[0]} tata kelola sekaligus ${ktsp[1][1]} mutu layanan publik.`,
      `Tim teknis tengah ${ktsp[2][1]} dampak perubahan tanpa ${ktsp[3][0]} pegawai baru.`,
      `Pimpinan meminta setiap seksi ${ktsp[3][1]} aturan agar pelayanan semakin baik.`,
    ],
    intiSoal: 'Hukum peluluhan fonem awal K, T, S, P pada pengimbuhan awalan meN-.',
    caraPahami: `Awalan meN- meluluhkan huruf awal K/T/S/P apabila diikuti huruf vokal (dan tidak berlaku untuk gugus konsonan seperti "memprakarsai"). Bentuk yang tepat adalah "${t[0]}" (dari "${t[2]}") dan "${ktsp[1][0]}" (dari "${ktsp[1][2]}").`,
    tips: 'Jika kata dasar diawali K, T, S, atau P + vokal (bukan klaster konsonan), huruf pertamanya WAJIB luluh!',
    rng,
  });
}

export function fillTwkPack(collector, rng) {
  let guard = 0;
  while (collector.needsMore() && guard < 80000) {
    guard += 1;
    const q = genTwkQuestion(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

/* ============================================================================
 * 2. TKP GENERATOR (Target 5.000 -> ~2.965 generated)
 * ============================================================================ */
const TKP_PROFILES = [
  'petugas layanan front-office PTSP', 'analis kepegawaian daerah', 'operator sistem aplikasi dinas',
  'bendahara proyek pengadaan', 'pranata komputer instansi', 'verifikator bantuan sosial',
  'arsiparis kearsipan daerah', 'tenaga kesehatan puskesmas', 'penyuluh lapangan masyarakat',
  'staf pengelola aduan publik', 'koordinator tim evaluasi kinerja', 'pegawai baru penempatan daerah',
  'panitia seleksi administrasi', 'analis kebijakan lintas sektor', 'staf kehumasan birokrasi',
  'petugas tata usaha kantor kecamatan', 'pengawas sarana operasional', 'auditor kepatuhan unit kerja',
];

const TKP_CONSTRAINTS = [
  'menjelang penutupan jam pelayanan sore', 'saat sistem jaringan pusat mengalami gangguan',
  'di tengah jadwal tenggat pelaporan atasan yang ketat', 'ketika antrean warga sedang membludak',
  'sementara rekan satu tim sedang berhalangan dinas luar', 'dengan keterbatasan perangkat komputer pendukung',
  'pada minggu pertama penempatan di unit baru', 'saat pimpinan berada di luar kota untuk rapat koordinasi',
  'ketika muncul keluhan warga di kanal aspirasi resmi', 'di saat anggaran operasional sedang diefisiensikan',
];

const TKP_LOCATIONS = [
  'di Dinas Kependudukan dan Catatan Sipil', 'di Rumah Sakit Umum Daerah', 'di Kantor Pelayanan Terpadu Satu Pintu',
  'di Puskesmas Kecamatan', 'di Kantor Kecamatan', 'di Dinas Pendidikan Wilayah', 'di Badan Kepegawaian Daerah',
  'di Unit Layanan Pengadaan', 'di Dinas Sosial Kabupaten', 'di Inspektorat Daerah',
  'di Balai Latihan Kerja', 'di Sekretariat Daerah',
];

const TKP_SCENARIOS = [
  {
    sub: 'pelayanan_publik',
    dilema: 'seorang warga lanjut usia datang membawa berkas permohonan yang ternyata kurang lengkap satu dokumen pendukung sementara jarak rumahnya cukup jauh',
    opts: [
      'Menyapa ramah, membantu memverifikasi berkas yang ada, menjelaskan daftar kekurangan secara tertulis lengkap beserta opsi unggah daring jika tersedia tanpa melanggar SOP kelengkapan',
      'Memeriksa sisa berkas secara cepat, memberi tanda bagian yang kurang secara lisan lalu meminta warga melengkapinya besok agar bisa diproses segera',
      'Menerima sementara berkas seadanya dengan catatan lisan dan berjanji menyelesaikannya kapan pun dokumen susulan dikirimkan',
      'Menyarankan warga mencari informasi syarat lengkap terlebih dahulu di papan pengumuman sebelum mengantre kembali di loket',
      'Menolak langsung seluruh berkas dengan nada singkat karena aturan administrasi mengharuskan kelengkapan mutlak sebelum diterima loket',
    ],
    inti: 'Pelayanan publik yang empatik, ramah, informatif, dan membantu masyarakat namun tetap menjaga kepatuhan SOP.',
    alasan: 'memberikan bantuan konkret dan solusi tertulis kepada kelompok rentan tanpa melanggar ketentuan sah berkas.',
    tips: 'Pilih tindakan yang membantu tuntas secara proaktif TANPA menerabas SOP resmi.',
  },
  {
    sub: 'pelayanan_publik',
    dilema: 'aplikasi antrean daring macet total sehingga warga yang sudah mendaftar sejak pagi memprotes keras karena nomor antreannya tidak muncul di layar',
    opts: [
      'Meminta maaf dengan tenang atas kendala teknis, segera mencatat urutan pendaftar secara manual berbasis bukti registrasi sembari berkoordinasi dengan tim IT agar loket tetap berjalan tertib',
      'Menenangkan warga dan meminta mereka menunggu sejenak hingga aplikasi pulih tanpa membatalkan antrean yang sudah terdaftar',
      'Meminta warga mendaftar ulang keesokan harinya agar antrean hari itu tidak kacau saat sistem kembali normal',
      'Menutup sementara loket pendaftaran hingga petugas IT Pusat selesai memperbaiki server antrean sepenuhnya',
      'Menyalahkan kendala jaringan pusat di hadapan pemohon sambil menunggu instruksi lanjutan dari pimpinan',
    ],
    inti: 'Kontinuitas pelayanan prima saat terjadi gangguan infrastruktur teknis dengan komunikasi empatik.',
    alasan: 'segera membuka jalur mitigasi manual yang tertib agar hak pelayanan masyarakat tetap terpenuhi tanpa kepanikan.',
    tips: 'Ketika sistem error di soal TKP Pelayanan Publik, skor 5 selalu menyiapkan cadangan manual tertib + koordinasi IT.',
  },
  {
    sub: 'jejaring_kerja',
    dilema: 'divisi lain menunda pengiriman data rekap yang Anda butuhkan sehingga laporan gabungan terancam terlambat',
    opts: [
      'Menghubungi koordinator divisi terkait secara santun untuk menanyakan kendala teknis, menawarkan bantuan sinkronisasi format tabel, serta melaporkan progres koordinasi ke atasan',
      'Mengirimkan pesan pengingat resmi via surat elektronik dan memberi kelonggaran tambahan dua jam sambil menyiapkan bagian draf laporan Anda terlebih dahulu',
      'Menunggu data dikirimkan hingga batas akhir tenggat baru kemudian menuliskan catatan keterlambatan unit tersebut di laporan',
      'Mengerjakan laporan hanya memakai perkiraan angka unit sendiri tanpa menunggu konfirmasi data lintas divisi agar cepat selesai',
      'Melaporkan langsung divisi tersebut ke rapat pimpinan tanpa menanyakan dulu akar kendala yang sedang mereka alami',
    ],
    inti: 'Kemampuan membangun jejaring koordinatif lintas unit kerja dengan komunikasi asertif dan solutif.',
    alasan: 'mengajak dialog kolaboratif untuk memecahkan hambatan nyata lintas bidang sembari menjaga transparansi.',
    tips: 'Jejaring terbaik menggabungkan komunikasi persuasif lintas unit dan bantuan teknis ringan alih-alih saling menyalahkan.',
  },
  {
    sub: 'jejaring_kerja',
    dilema: 'dalam rapat lintas bidang terjadi perbedaan tajam metode kerja antara tim Anda dan unit mitra hingga suasana diskusi mulai memanas',
    opts: [
      'Mengajak semua pihak meninjau ulang tujuan bersama, memfasilitasi pemetaan kelebihan tiap usulan secara objektif berbasis data, lalu menyepakati skema kerja kompromi yang terukur',
      'Mendengarkan kedua usulan dengan tenang lalu mengusulkan pemungutan suara agar rapat segera memiliki keputusan jelas',
      'Mempertahankan metode tim Anda secara sopan namun tetap bersedia mengikuti keputusan akhir apabila disetujui pimpinan rapat',
      'Diam menyimak perdebatan antarunit karena merasa perbedaan metode merupakan wewenang masing-masing ketua tim',
      'Menolak berkompromi dan menghentikan kerja sama sementara bila unit mitra tidak menyetujui metode yang Anda susun',
    ],
    inti: 'Sinergi lintas tim, pengendalian emosi di forum, dan pencarian titik temu berbasis sasaran kinerja.',
    alasan: 'mendinginkan ketegangan dan mengarahkan diskusi kepada integrasi data serta tujuan bersama organisasi.',
    tips: 'Hindari opsi pasif ataupun keras kepala; prioritaskan dialog berbasis tujuan bersama.',
  },
  {
    sub: 'sosial_budaya',
    dilema: 'di lingkungan penugasan baru terdapat perbedaan kebiasaan tutur bahasa daerah serta tata krama warga lokal yang kerap memicu salah paham antarpegawai',
    opts: [
      'Membuka diri mempelajari etika serta kosakata dasar budaya setempat, bersikap hormat pada keragaman adat, dan menjadi jembatan komunikasi inklusif antarpihak di kantor',
      'Menjaga sikap ramah dan sopan menggunakan bahasa Indonesia baku kepada semua pihak agar terhindar dari kesalahpahaman budaya',
      'Meminta rekan yang lebih senior menjelaskan kebiasaan lokal hanya ketika mendapati tugas turun langsung menemui tokoh masyarakat',
      'Tetap membatasi pergaulan profesional sebatas rekan kerja satu daerah asal agar komunikasi sehari-hari terasa nyaman',
      'Menganggap kebiasaan lokal menghambat efektivitas kerja sehingga meminta seluruh warga menyesuaikan cara bicara birokrasi kota',
    ],
    inti: 'Adaptasi sosial budaya, penghormatan keberagaman, dan peran perekat kebangsaan dalam pelayanan.',
    alasan: 'berinisiatif aktif mempelajari kultur setempat dan memfasilitasi harmoni lintas latar belakang.',
    tips: 'ASN harus menjadi perekat sosial yang terbuka belajar adat lokal dan anti-eksklusivisme.',
  },
  {
    sub: 'sosial_budaya',
    dilema: 'rencana acara sosialisasi kebijakan bertepatan dengan hari pelaksanaan upacara adat penting warga desa setempat',
    opts: [
      'Berdiskusi santun dengan tokoh adat untuk mencari penyesuaian waktu atau menyelaraskan jadwal sosialisasi agar tetap efektif tanpa mengganggu kekhusyukan tradisi warga',
      'Memindahkan jadwal sosialisasi ke hari lain setelah berkoordinasi dengan kepala seksi agar partisipasi warga tetap tinggi',
      'Tetap menggelar acara sesuai surat undangan resmi namun memberi toleransi bagi warga yang hadir terlambat seusai upacara',
      'Melaksanakan acara hanya dengan perwakilan perangkat desa yang bersedia hadir di balai pertemuan',
      'Tetap memaksakan kehadiran seluruh kepala keluarga karena agenda pemerintah pusat dianggap jauh lebih mendesak daripada acara adat',
    ],
    inti: 'Kepekaan sosial budaya dan kemampuan mengharmonisasikan agenda program pemerintah dengan kearifan lokal.',
    alasan: 'mengedepankan komunikasi kultural dengan tokoh masyarakat agar program negara disambut baik sekaligus adat tetap dihormati.',
    tips: 'Penghargaan kearifan lokal tanpa membatalkan target dinas merupakan kunci skor tertinggi.',
  },
  {
    sub: 'teknologi_informasi',
    dilema: 'instansi mewajibkan peralihan pelaporan dari berkas manual ke aplikasi SPBE terbaru sementara sebagian rekan kerja senior masih kesulitan mengoperasikannya',
    opts: [
      'Menguasai fitur aplikasi baru terlebih dahulu, menerapkan dalam pekerjaan harian sekaligus membuatkan panduan ringkas dan mendampingi rekan senior saat sesi praktik bersama',
      'Mengikuti pelatihan sistem baru dengan serius lalu menerapkan seluruh alur digital pada tugas pribadi serta siap membantu jika rekan meminta tolong',
      'Menggunakan aplikasi digital secara bertahap untuk fitur dasar sementara laporan tambahan masih dicetak ganda agar terasa aman',
      'Menunggu tutorial resmi dari tim IT pusat dirilis lengkap sebelum berani beralih penuh dari pencatatan kertas manual',
      'Tetap mempertahankan input manual selamanya dengan alasan lebih cepat selesai daripada harus belajar alur sistem baru',
    ],
    inti: 'Adaptasi teknologi informasi, efisiensi digital SPBE, keamanan akun, dan kesediaan mendampingi rekan tim.',
    alasan: 'cepat beradaptasi secara mandiri sekaligus mengakselerasi transformasi digital satu unit kerja melalui pendampingan.',
    tips: 'Skor 5 TIK selalu memadukan kemauan belajar cepat, penerapan konsisten, serta berbagi ilmu digital ke tim.',
  },
  {
    sub: 'teknologi_informasi',
    dilema: 'Anda menerima pesan mencurigakan mengatasnamakan admin pusat yang meminta Anda memasukkan kata sandi akun portal kepegawaian melalui tautan tidak resmi',
    opts: [
      'Tidak mengeklik tautan tersebut, segera memverifikasi keabsahan informasi langsung kepada unit pengelola TIK resmi, dan memperingatkan rekan kerja agar waspada terhadap modus phishing',
      'Mengabaikan pesan mencurigakan itu dan langsung menghapusnya dari kotak masuk agar tidak sempat tersentuh',
      'Mengonfirmasi dulu kepada atasan langsung sebelum mengambil keputusan membuka atau mengabaikan tautan',
      'Mengunjungi tautan menggunakan peramban samaran sekadar untuk memastikan tampilan portalnya asli atau palsu',
      'Mengisi data seadanya di tautan tersebut atau meneruskan pesan ke grup unit untuk menanyakan siapa pengirimnya',
    ],
    inti: 'Kesadaran keamanan siber (cyber hygiene), perlindungan data ASN, dan pencegahan kebocoran kredensial.',
    alasan: 'melindungi kerahasiaan akun, memastikan validasi lewat kanal resmi IT, dan melindungi rekan kerja dari ancaman sama.',
    tips: 'Jangan pernah membagikan password atau membuka tautan eksternal tak resmi; kombinasikan pelaporan IT + edukasi tim.',
  },
  {
    sub: 'profesionalisme',
    dilema: 'atasan memberikan penugasan mendadak berprioritas tinggi tepat ketika Anda memiliki urusan keluarga yang tidak terlalu mendesak pada sore hari',
    opts: [
      'Menyetujui penugasan secara profesional, mengatur skala prioritas agar pekerjaan selesai tuntas sesuai standar kualitas, serta mengomunikasikan penyesuaian jadwal dengan keluarga secara bijak',
      'Menyelesaikan bagian utama penugasan dinas hingga tuntas di kantor dan menunda urusan pribadi keesokan harinya',
      'Meminta petunjuk batasan minimal pengerjaan tugas kepada atasan supaya tetap bisa meninggalkan kantor tepat waktu',
      'Menyerahkan sebagian pekerjaan baru kepada rekan kerja lain tanpa memantau konsistensi hasil akhirnya',
      'Menolak penugasan langsung dengan alasan tugas tersebut di luar agenda rencana kerja mingguan yang sudah dicatat',
    ],
    inti: 'Profesionalisme, tanggung jawab mutu kinerja, dan pemisahan tegas antara amanah dinas dengan kepentingan pribadi.',
    alasan: 'memastikan target organisasi terselesaikan tuntas bermutu tinggi tanpa mengorbankan komunikasi baik.',
    tips: 'Di atas urusan pribadi non-darurat, profesionalisme menuntut penuntasan tugas berkualitas dan terkoordinasi.',
  },
  {
    sub: 'profesionalisme',
    dilema: 'Anda menemukan kesalahan input angka signifikan pada laporan triwulan yang baru saja disetujui dan dikirimkan ke pimpinan wilayah kemarin sore',
    opts: [
      'Segera mengakui kekeliruan secara jujur kepada atasan langsung disertai draf revisi yang telah diverifikasi ulang dan mekanisme cek silang agar tidak berulang',
      'Langsung memperbaiki angka di sistem internal tanpa memberi tahu atasan agar pimpinan tidak perlu repot menandatangani ulang',
      'Menunggu apakah tim penerima di wilayah menyadari kesalahan tersebut sebelum mengajukan ralat laporan',
      'Menjelaskan kepada pimpinan bahwa kekeliruan muncul akibat data mentah seksi lain yang kurang rapi',
      'Membiarkan laporan lama beredar dan berencana memperbaikinya diam-diam pada periode triwulan berikutnya',
    ],
    inti: 'Akuntabilitas profesional, kejujuran mengakui kekeliruan kerja, dan perbaikan sistemik berbasis data.',
    alasan: 'bertanggung jawab penuh atas akurasi data dengan perbaikan cepat, transparan, serta langkah pencegahan ke depan.',
    tips: 'Jangan menutupi kesalahan atau melempar kesalahan ke rekan; transparansi + solusi akurat adalah skor 5.',
  },
  {
    sub: 'anti_radikalisme',
    dilema: 'sebuah grup percakapan pegawai diramaikan pesan berantai bernada ujaran kebencian serta ajakan memboikot kebijakan resmi negara yang belum jelas kebenarannya',
    opts: [
      'Memverifikasi fakta lewat kanal resmi pemerintah, mengingatkan grup secara santun berbasis data agar tidak menyebar hoaks intoleran, dan menjaga netralitas serta persatuan ASN',
      'Tidak ikut menyebarkan pesan berantai tersebut serta merujuk pada informasi resmi kementerian ketika ada rekan bertanya langsung',
      'Menyimak perkembangan diskusi dalam diam agar tidak menyinggung perasaan anggota grup lain yang menyukai pesan itu',
      'Keluar sementara dari grup percakapan hingga topik pembahasan mereda agar terhindar dari perdebatan',
      'Ikut meneruskan pesan ke grup lain supaya warga mengetahui isu yang sedang ramai diperbincangkan tanpa memeriksa sumbernya',
    ],
    inti: 'Kewaspadaan anti-radikalisme, literasi verifikasi fakta, penolakan intoleransi secara bijak, dan kesetiaan pada NKRI.',
    alasan: 'menangkal disinformasi intoleran dengan klarifikasi fakta resmi dan sikap santun menjaga kondusivitas.',
    tips: 'Opsi "diam atau membiarkan ujaran kebencian beredar" biasanya turun ke skor 2–3; edukasi berbasis fakta dan empati bernilai 5.',
  },
  {
    sub: 'anti_radikalisme',
    dilema: 'seorang rekan kerja baru secara terang-terangan menolak mengikuti upacara hari besar nasional dan meremehkan simbol negara karena paham eksklusif tertentu',
    opts: [
      'Mengajak berdialog secara persuasif dan penuh empati tentang nilai kebangsaan serta kewajiban ASN perekat NKRI, lalu melapor secara berjenjang ke pimpinan/BKD bila pembinaan awal tidak diindahkan',
      'Mengingatkan dengan tegas namun sopan mengenai kewajiban kode etik ASN menjaga kesetiaan kepada Pancasila dan UUD 1945',
      'Menghindari berdiskusi dengannya agar tidak memicu perdebatan ideologis di jam kerja unit layanan',
      'Langsung menegurnya di hadapan seluruh rekan saat apel pagi supaya memberi efek jera seketika',
      'Membiarkan sikap tersebut berlangsung karena menganggap kepatuhan terhadap simbol negara merupakan urusan pribadi masing-masing pegawai',
    ],
    inti: 'Pembinaan wawasan kebangsaan, ketegasan menolak sikap antipancasilais secara persuasif-berjenjang.',
    alasan: 'memadukan pendekatan humanis yang mengedukasi dengan eskalasi pembinaan resmi bila indikasi radikalisme berlanjut.',
    tips: 'Gabungkan dialog persuasif berbasis wawasan kebangsaan dengan mekanisme pembinaan institusional resmi.',
  },
];

function genTkpQuestion(collector, rng) {
  const profile = pick(rng, TKP_PROFILES);
  const loc = pick(rng, TKP_LOCATIONS);
  const constraint = pick(rng, TKP_CONSTRAINTS);
  const scen = pick(rng, TKP_SCENARIOS);
  const frame = pick(rng, [
    `Anda bertugas sebagai ${profile} ${loc} ${constraint}. Tiba-tiba ${scen.dilema}. Tindakan pertama yang paling tepat Anda ambil adalah …`,
    `Saat menjalankan peran ${profile} ${loc} ${constraint}, Anda dihadapkan pada situasi di mana ${scen.dilema}. Sikap terbaik Anda adalah …`,
    `Dalam kapasitas Anda sebagai ${profile} ${loc} ${constraint}, terjadi peristiwa yakni ${scen.dilema}. Langkah paling bijak yang seharusnya dilakukan adalah …`,
  ]);

  return makeScaledQuestion({
    id: collector.nextId('tkp-gen'),
    subkategori: scen.sub,
    scoreScale: '1-5',
    pertanyaan: frame,
    rankedOptions: scen.opts,
    intiSikap: scen.inti,
    alasanBest: scen.alasan,
    tips: scen.tips,
    rng,
  });
}

export function fillTkpPack(collector, rng) {
  let guard = 0;
  while (collector.needsMore() && guard < 80000) {
    guard += 1;
    const q = genTkpQuestion(collector, rng);
    if (q) collector.tryAdd(q);
  }
}
