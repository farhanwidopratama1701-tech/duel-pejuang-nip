import {
  buildNumericDistractors,
  fmtDec,
  fmtInt,
  makeMcq,
  makeScaledQuestion,
  pick,
  randInt,
} from './pack-helpers.mjs';

const ROLES_PPPK = [
  'PPPK analis kebijakan', 'PPPK perencana program', 'PPPK arsiparis ahli pertama', 'PPPK pranata komputer',
  'PPPK penyuluh lapangan', 'PPPK administrator layanan publik', 'PPPK analis SDM aparatur', 'PPPK pengelola pengadaan',
  'PPPK auditor kepatuhan', 'PPPK pustakawan instansi', 'PPPK pengelola keuangan', 'PPPK pengawas mutu',
  'PPPK pembina masyarakat', 'PPPK verifikator data', 'PPPK koordinator tim proyek', 'PPPK sekretaris pelaksana',
];

const AGENCIES_PPPK = [
  'di Sekretariat Daerah Kabupaten', 'di Dinas Kependudukan dan Pencatatan Sipil', 'di RSUD Rujukan Provinsi',
  'di Dinas Pendidikan Kota', 'di Inspektorat Wilayah', 'di Unit Pelayanan Terpadu Satu Pintu',
  'di Badan Perencanaan Pembangunan Daerah', 'di Kementerian Teknis Pusat', 'di Dinas Sosial Daerah',
  'di Badan Kepegawaian Daerah', 'di Dinas Kesehatan Kabupaten', 'di Balai Pelatihan Teknis Wilayah',
];

const PRESSURES_PPPK = [
  'saat target triwulan tinggal tiga hari lagi', 'ketika tim inti sedang kekurangan personel',
  'di tengah masa transisi kebijakan baru instansi', 'saat tekanan audiens publik cukup tinggi',
  'dalam kondisi anggaran operasional yang ketat', 'pada masa evaluasi kinerja tahunan satuan kerja',
  'ketika aplikasi pendukung sedang mengalami pembaruan', 'saat pimpinan berada dalam rapat koordinasi eksternal',
];

/* ============================================================================
 * 1. PPPK MANAJERIAL (1-4, A-D)
 * ============================================================================ */
const MANAJERIAL_SCENARIOS = [
  {
    sub: 'Integritas',
    dilema: 'rekan kerja dekat meminta Anda meloloskan berkas pencairan kegiatan yang bukti pendukungnya belum lengkap agar dana tidak hangus akhir tahun',
    opts: [
      'Menolak dengan santun namun tegas sambil mengarahkan rekan untuk melengkapi bukti riil sesuai ketentuan sebelum pencairan diproses',
      'Meminta rekan memperbaiki bagian paling mencolok saja lalu menyerahkan keputusan persetujuan selanjutnya kepada bendahara',
      'Menunda berkas di meja kerja tanpa memberi tahu alasannya dengan harapan rekan tersebut mengerti sendiri kekurangannya',
      'Menyetujui pencairan terlebih dahulu atas dasar solidaritas tim dengan janji kuitansi menyusul setelah dana cair',
    ],
    inti: 'Integritas ASN dalam menegakkan kepatuhan aturan keuangan dan menolak kompromi atas dokumen tidak sah.',
    alasan: 'memegang prinsip kejujuran administratif secara tegas sekaligus menjaga komunikasi santun dengan solusi patuh SOP.',
    tips: 'Pada skala 1–4 PPPK Manajerial, hindari kompromi "loloskan dulu, bukti menyusul" karena integritas bersifat mutlak.',
  },
  {
    sub: 'Kerja Sama',
    dilema: 'anggota tim berbeda unit masih lambat menyerahkan kontribusi bagiannya sehingga menyulitkan integrasi naskah kerja kelompok',
    opts: [
      'Menginisiasi koordinasi aktif menanyakan hambatan teknis anggota terkait, berbagi templat kerja, serta menyepakati jadwal sinkronisasi bersama',
      'Mengirimkan pengingat tertulis via grup koordinasi resmi lalu meneruskan penyusunan bagian tim lain sambil menunggu',
      'Mengerjakan porsi tugas anggota lain diam-diam tanpa melibatkan yang bersangkutan agar cepat rampung tanpa diskusi',
      'Membiarkan bagian tersebut kosong saat rapat evaluasi supaya keterlambatan unit tersebut terlihat jelas oleh pimpinan',
    ],
    inti: 'Kerja sama lintas unit yang membangun sinergi dan membantu rekan mengatasi kendala koordinatif.',
    alasan: 'menghubungkan kolaborasi aktif dengan fasilitasi solusi praktis agar target kelompok tercapai menyeluruh.',
    tips: 'Skor 4 selalu mengajak sinergi nyata dan komunikasi timbal balik, bukan jalan sendiri atau saling menyalahkan.',
  },
  {
    sub: 'Komunikasi',
    dilema: 'audiens rapat berasal dari lintas bidang teknis dan non-teknis sehingga istilah regulasi yang Anda paparkan memicu kebingungan peserta',
    opts: [
      'Menyederhanakan bahasa paparan menjadi poin konkret beserta contoh dampak operasionalnya, membuka sesi klarifikasi dua arah, dan merangkum kesepakatan tertulis',
      'Melanjutkan paparan hingga akhir lalu membagikan salinan slide regulasi lengkap supaya peserta membaca ulang seusai rapat',
      'Meminta peserta yang belum paham membaca definisi istilah baku di bagian glosarium lampiran dokumen',
      'Tetap menggunakan istilah teknis penuh karena seluruh peserta rapat dianggap wajib menguasai jargon birokrasi secara mandiri',
    ],
    inti: 'Komunikasi efektif yang menyesuaikan gaya bahasa dengan audiens beragam serta memastikan kesamaan pemahaman.',
    alasan: 'mengadaptasi pesan menjadi lugas tanpa mengurangi akurasi isi dan memverifikasi pemahaman dua arah.',
    tips: 'Komunikasi skor 4 menekankan penyesuaian pesan dengan audiens dan pengecekan umpan balik bersama.',
  },
  {
    sub: 'Orientasi pada Hasil',
    dilema: 'target capaian layanan baru ditingkatkan 20% dibandingkan tahun lalu sementara jumlah personel pelaksana tetap sama',
    opts: [
      'Menganalisis titik bottleneck alur kerja saat ini, menerapkan penyederhanaan SOP/otomasi yang terukur, dan memantau progres mingguan bersama tim hingga target tercapai',
      'Bekerja lebih disiplin mengurangi waktu jeda tidak perlu agar volume berkas yang selesai per hari meningkat bertahap',
      'Menjalankan alur kerja seperti biasa terlebih dahulu sambil berharap peningkatan target otomatis terkejar pada akhir semester',
      'Menyatakan target terlalu berat untuk kapasitas SDM sekarang dan mengusulkan penurunan target sejak awal tahun',
    ],
    inti: 'Orientasi pada hasil melalui perbaikan proses kerja terukur guna melampaui standar mutu meski sumber daya tetap.',
    alasan: 'menggunakan evaluasi akar hambatan dan efisiensi metode kerja demi mutu kinerja optimal.',
    tips: 'Skor 4 Orientasi pada Hasil selalu mengoptimalkan metode dan standar mutu, bukan sekadar bekerja lebih lama tanpa strategi.',
  },
  {
    sub: 'Pelayanan Publik',
    dilema: 'pemohon layanan mengeluhkan ketidakjelasan estimasi waktu penyelesaian berkas di loket pengajuan permohonan publik',
    opts: [
      'Menjelaskan alur proses serta kepastian batas waktu layanan secara transparan kepada pemohon dan mengusulkan pemasangan papan/infografis SLA di area tunggu',
      'Memberikan perkiraan waktu selesai secara ramah kepada pemohon tersebut setelah mengecek antrean berkas harian',
      'Meminta pemohon mengecek kembali status berkas tiga hari lagi tanpa penjelasan rincian tahapan proses',
      'Menyampaikan bahwa lama proses tergantung padatnya pekerjaan belakang layar sehingga estimasi waktu tidak dapat dijanjikan',
    ],
    inti: 'Pelayanan publik berstandar mutu, kepastian informasi SLA, dan perbaikan sarana informasi bagi publik.',
    alasan: 'langsung menjawab kebutuhan pemohon secara jujur sekaligus mendorong perbaikan transparan bagi warga berikutnya.',
    tips: 'Pilih solusi yang melayani warga hari ini sekaligus membenahi informasi sistem agar keluhan serupa tidak berulang.',
  },
  {
    sub: 'Pengembangan Diri',
    dilema: 'instansi menerapkan standar analisis data berbasis perangkat lunak baru yang belum pernah Anda gunakan sebelumnya',
    opts: [
      'Mengambil inisiatif belajar mandiri melalui dokumentasi resmi serta latihan kasus nyata, mempraktikkan langsung di pekerjaan, lalu berbagi kiat ringkas ke rekan',
      'Mengikuti pelatihan wajib yang dijadwalkan bagian SDM lalu mempraktikkan fitur dasar sesuai petunjuk modul',
      'Menunggu rekan satu ruangan menguasai aplikasi tersebut terlebih dahulu supaya bisa bertanya langkah demi langkah',
      'Meminta tugas pengolahan data dipindahkan ke staf lain karena merasa latar belakang Anda bukan di bidang komputasi',
    ],
    inti: 'Pengembangan diri berkelanjutan dengan belajar proaktif dan mentransfer pengetahuan ke tim kerja.',
    alasan: 'proaktif menutup kesenjangan kompetensi sekaligus meningkatkan kapabilitas kolektif unit.',
    tips: 'Skor 4 selalu menandai pembelajar aktif yang menerapkannya dan menularkan ilmu ke orang lain.',
  },
  {
    sub: 'Mengelola Perubahan',
    dilema: 'sebagian staf menolak perubahan alur layanan digital baru karena khawatir kehilangan kenyamanan rutinitas kerja lama',
    opts: [
      'Mendengarkan kekhawatiran staf secara empatik, menjelaskan manfaat jangka panjang bagi efisiensi tim, serta mengajak uji coba bertahap secara mendampingi',
      'Menerapkan aturan baru pada tugas pribadi dengan konsisten agar menjadi contoh nyata keberhasilan perubahan bagi rekan lain',
      'Membiarkan rekan memakai cara lama selama masa transisi hingga pimpinan menerbitkan teguran resmi tertulis',
      'Mengungkapkan ketidaksetujuan pribadi terhadap kebijakan baru supaya sejalan dengan keluhan mayoritas staf di kantor',
    ],
    inti: 'Mengelola perubahan dengan keterbukaan, persuasi empatik, dan pendampingan adaptif bagi tim.',
    alasan: 'merangkul resistensi secara empatik disertai pembuktian manfaat nyata lewat uji coba bertahap.',
    tips: 'Jangan memaksakan tanpa dialog dan jangan ikut menolak perubahan kebijakan yang sah.',
  },
  {
    sub: 'Pengambilan Keputusan',
    dilema: 'Anda harus memilih satu dari dua vendor penyedia sistem pencatatan di tengah keterbatasan informasi rekam jejak teknis keduanya',
    opts: [
      'Mengumpulkan data objektif tambahan mengenai portofolio, mengecek kesesuaian spesifikasi maupun risiko ke pihak teknis berwenang, lalu memutuskan berbasis kriteria terukur',
      'Memilih vendor berbiaya paling murah sesuai pagu terendah agar tidak menimbulkan sorotan audit pemborosan anggaran',
      'Menunda keputusan tanpa batas waktu pasti sambil menunggu arahan terperinci langkah demi langkah dari atasan',
      'Memilih salah satu secara cepat berdasarkan rekomendasi lisan kenalan dekat agar jadwal penandatanganan tidak bergeser',
    ],
    inti: 'Pengambilan keputusan berbasis data faktual, kalkulasi risiko terukur, dan kewenangan jabatan yang jelas.',
    alasan: 'menghindari keputusan impulsif maupun kelumpuhan keputusan dengan memverifikasi bukti objektif terlebih dahulu.',
    tips: 'Keputusan manajerial terbaik mengutamakan verifikasi data + mitigasi risiko di atas asumsi atau harga termurah semata.',
  },
];

function genPppkManajerial(collector, rng) {
  const role = pick(rng, ROLES_PPPK);
  const ag = pick(rng, AGENCIES_PPPK);
  const press = pick(rng, PRESSURES_PPPK);
  const scen = pick(rng, MANAJERIAL_SCENARIOS);
  const qText = pick(rng, [
    `Sebagai ${role} ${ag} ${press}, Anda mendapati ${scen.dilema}. Tindakan paling profesional yang Anda lakukan adalah …`,
    `Dalam tugas Anda sebagai ${role} ${ag} ${press}, terjadi situasi di mana ${scen.dilema}. Respons manajerial terbaik Anda adalah …`,
    `Ketika bertugas sebagai ${role} ${ag} ${press} dan menghadapi kondisi bahwa ${scen.dilema}, langkah prioritas Anda ialah …`,
  ]);
  return makeScaledQuestion({
    id: collector.nextId('pppk-man-gen'),
    moduleSlug: 'pppk-manajerial',
    subkategori: scen.sub,
    scoreScale: '1-4',
    pertanyaan: qText,
    rankedOptions: scen.opts,
    intiSikap: scen.inti,
    alasanBest: scen.alasan,
    tips: scen.tips,
    rng,
  });
}

/* ============================================================================
 * 2. PPPK SOSIOKULTURAL (1-4, A-D)
 * ============================================================================ */
const SOSKULTUR_SCENARIOS = [
  {
    sub: 'Kepekaan terhadap Perbedaan Budaya',
    dilema: 'warga penerima program di wilayah penugasan baru memiliki pantangan tradisi lokal terkait tata cara bertamu dan hari pertemuan warga',
    opts: [
      'Mempelajari tata krama lokal dengan tulus, menyesuaikan jadwal sosialisasi secara hormat bersama tokoh masyarakat, tanpa mengorbankan esensi program dinas',
      'Tetap menggunakan prosedur komunikasi resmi nasional secara sopan sambil menjaga jarak aman agar tidak salah ucap adat',
      'Menyerahkan urusan koordinasi adat kepada staf putra daerah saja karena khawatir kurang tepat membawa diri',
      'Menganggap kebiasaan lokal menghambat jadwal birokrasi sehingga memaksa pertemuan berlangsung sesuai surat dinas kota',
    ],
    inti: 'Kepekaan budaya melalui penghormatan adat lokal serta penyesuaian dialog yang inklusif.',
    alasan: 'membangun penerimaan sosial secara elegan tanpa membenturkan tradisi warga dengan misi pelayanan.',
    tips: 'ASN perekat bangsa menghormati kearifan lokal tanpa kehilangan obyektivitas pelayanan.',
  },
  {
    sub: 'Kemampuan Berhubungan Sosial',
    dilema: 'suasana ruang kerja terasa kaku dan terpecah ke dalam kelompok-kelompok kecil pegawai berdasarkan kesamaan daerah asal maupun angkatan',
    opts: [
      'Berinisiatif membuka komunikasi ramah lintas kelompok dalam pekerjaan maupun diskusi santai agar terbangun jejaring kerja kolaboratif tanpa sekat eksklusif',
      'Bersikap sopan terhadap semua rekan namun tetap lebih sering berdiskusi bersama teman satu angkatan saja',
      'Menunggu kegiatan gathering resmi dari kantor baru mencoba mengenal pegawai dari bagian lain',
      'Memilih fokus pada meja kerja masing-masing dan menghindari interaksi sosial lintas bidang selama tidak ada perintah rapat',
    ],
    inti: 'Membangun hubungan sosial inklusif lintas suku, generasi, dan seksi di lingkungan kerja.',
    alasan: 'mencairkan pengkotak-kotakan kelompok melalui inisiatif komunikasi inklusif yang menguatkan sinergi tim.',
    tips: 'Hindari sikap eksklusif atau pasif; skor 4 aktif menjadi jembatan sosial antargolongan.',
  },
  {
    sub: 'Kepekaan terhadap Konflik',
    dilema: 'desas-desus bernada prasangka antarsuku terkait rotasi jabatan memicu ketegangan komunikasi di antara dua subbagian kantor',
    opts: [
      'Menjadi penengah yang sejuk, mengajak kedua pihak fokus pada kriteria kinerja objektif yang transparan, serta melaporkan indikasi provokasi ke pimpinan secara tepat',
      'Tidak ikut menyebarkan desas-desus serta mengingatkan rekan terdekat secara pribadi agar berhati-hati menerima isu',
      'Menjaga jarak dari kedua kelompok yang bertikai agar tidak dianggap memihak salah satu pihak dalam isu rotasi',
      'Membiarkan ketegangan mereda dengan sendirinya atau ikut membahas prasangka itu bersama rekan seangkatan',
    ],
    inti: 'Kepekaan meredam potensi konflik sosial dengan objektivitas dan dialog konstruktif.',
    alasan: 'aktif mencegah eskalasi sentimen identitas dengan meluruskan fokus ke parameter profesional yang transparan.',
    tips: 'Jangan bersikap acuh terhadap benih perpecahan sosial di unit kerja.',
  },
  {
    sub: 'Empati',
    dilema: 'seorang pemohon layanan penyandang tuli datang tanpa pendamping dan tampak cemas karena kesulitan memahami instruksi panggilan antrean',
    opts: [
      'Menyambut dengan gestur ramah penuh hormat, berkomunikasi jelas menggunakan tulisan/alat bantu visual yang mudah dipahami, dan mengantarkan hingga loket layanan prioritas',
      'Memberikan kertas dan pena agar pemohon menuliskan keperluannya lalu mengarahkan ke meja petugas berikutnya',
      'Memanggil petugas keamanan untuk mendampingi pemohon menunggu giliran bersama antrean reguler lainnya',
      'Meminta pemohon kembali di lain waktu dengan membawa anggota keluarga yang dapat menerjemahkan',
    ],
    inti: 'Empati aktif yang menjamin hak akses layanan setara bagi penyandang disabilitas dan kelompok rentan.',
    alasan: 'segera memfasilitasi komunikasi aksesibel yang memuliakan martabat pemohon hingga pelayanan tuntas.',
    tips: 'Empati tingkat tertinggi terlihat dari tindakan nyata menghilangkan hambatan akses pemohon rentan saat itu juga.',
  },
];

function genPppkSoskultur(collector, rng) {
  const role = pick(rng, ROLES_PPPK);
  const ag = pick(rng, AGENCIES_PPPK);
  const press = pick(rng, PRESSURES_PPPK);
  const scen = pick(rng, SOSKULTUR_SCENARIOS);
  const qText = pick(rng, [
    `Saat bertugas sebagai ${role} ${ag} ${press}, Anda menghadapi situasi di mana ${scen.dilema}. Tindakan sosiokultural paling tepat adalah …`,
    `Dalam kapasitas ${role} ${ag} ${press}, muncul dinamika yakni ${scen.dilema}. Sikap perekat bangsa yang Anda tunjukkan ialah …`,
    `Ketika bekerja sebagai ${role} ${ag} ${press} dan mendapati kenyataan bahwa ${scen.dilema}, langkah terbaik yang Anda ambil adalah …`,
  ]);
  return makeScaledQuestion({
    id: collector.nextId('pppk-sos-gen'),
    moduleSlug: 'pppk-sosiokultural',
    subkategori: scen.sub,
    scoreScale: '1-4',
    pertanyaan: qText,
    rankedOptions: scen.opts,
    intiSikap: scen.inti,
    alasanBest: scen.alasan,
    tips: scen.tips,
    rng,
  });
}

/* ============================================================================
 * 3. PPPK WAWANCARA (1-4, A-D)
 * ============================================================================ */
const WAWANCARA_SCENARIOS = [
  {
    sub: 'Integritas Pribadi & Kejujuran',
    dilema: 'Anda tanpa sengaja menghilangkan bukti kuitansi kecil perjalanan dinas senilai ratusan ribu sementara laporan SPJ harus diserahkan besok pagi',
    opts: [
      'Melaporkan kehilangan secara jujur ke bendahara dan PPK, melampirkan bukti pendukung sah seperti riwayat transaksi resmi/surat pernyataan sesuai aturan pertanggungjawaban at-cost tanpa merekayasa kuitansi',
      'Mencari apakah salinan faktur masih bisa diminta ulang ke pihak penyedia resmi sebelum menyerahkan laporan terlambat sehari',
      'Mengurangi jumlah klaim yang hilang namun tetap mencantumkan estimasi biaya seadanya pada kolom kuitansi lain',
      'Membeli atau membuat nota pengganti fiktif agar total nilai SPJ terlihat utuh sesuai pagu harian',
    ],
    inti: 'Integritas mutlak anti-manipulasi dalam pertanggungjawaban keuangan negara (SPJ at-cost).',
    alasan: 'mempertahankan kejujuran akuntabel dengan prosedur administratif sah tanpa menyentuh pemalsuan nota.',
    tips: 'Dalam soal wawancara PPPK, secuil nota fiktif/rekayasa langsung menempatkan opsi pada skor 1!',
  },
  {
    sub: 'Benturan Kepentingan & Objektivitas',
    dilema: 'saudara kandung Anda ternyata ikut mendaftar sebagai salah satu peserta/peserta tender proyek di instansi tempat Anda bertugas dalam tim verifikasi',
    opts: [
      'Segera mendeklarasikan benturan kepentingan secara tertulis kepada pimpinan dan mengundurkan diri dari proses penilaian berkas/tender tersebut demi menjaga objektivitas penuh',
      'Tetap menilai secara profesional berkas lain namun meminta rekan tim lain menandatangani khusus berkas milik keluarga Anda',
      'Mengikuti seluruh rapat penilaian seperti biasa tanpa memberi tahu tim sepanjang merasa mampu bersikap netral',
      'Memberikan bocoran kriteria penilaian atau memprioritaskan kelulusan berkas saudara sendiri sebagai bentuk bakti keluarga',
    ],
    inti: 'Pencegahan konflik kepentingan (conflict of interest) lewat keterbukaan deklarasi dan penarikan diri dari pengambilan keputusan.',
    alasan: 'melindungi kredibilitas proses seleksi/pengadaan dari potensi keberpihakan maupun kecurigaan publik.',
    tips: 'Wajib deklarasi resmi dan menarik diri dari tim penilai bila ada relasi keluarga terlibat.',
  },
  {
    sub: 'Komitmen Pelayanan & Etos Kerja',
    dilema: 'pada penugasan wilayah terpencil, jam pengawasan pimpinan lebih longgar dan jaringan internet sering lambat sehingga beberapa rekan terbiasa pulang lebih awal',
    opts: [
      'Tetap menjaga disiplin kehadiran, menuntaskan target kinerja harian sesuai standar penuh meski tanpa pengawasan langsung, serta mencari solusi kerja produktif secara luring',
      'Menyelesaikan tugas utama pagi hari dengan cepat agar pekerjaan kantor tetap aman bila sore jaringan sedang terganggu',
      'Mengikuti pola kepulangan rekan senior secara bertahap supaya tidak dianggap sok rajin di lingkungan kerja baru',
      'Mengurangi porsi penyelesaian tugas harian selama atasan langsung tidak melakukan inspeksi mendadak di lokasi',
    ],
    inti: 'Integritas diri dan etos komitmen kerja intrinsik tanpa bergantung pengawasan eksternal atasan.',
    alasan: 'membuktikan konsistensi disiplin ASN sejati yang bekerja berdasarkan tanggung jawab amanah jabatan.',
    tips: 'Skor 4 wawancara menunjukkan konsistensi integritas dan kedisiplinan bahkan saat pengawasan minimal.',
  },
  {
    sub: 'Moralitas & Penolakan Gratifikasi',
    dilema: 'pihak rekanan menitipkan bingkisan bernilai materi tinggi kepada staf resepsionis untuk Anda atas kelancaran pengesahan layanan minggu lalu',
    opts: [
      'Menolak atau mengembalikan bingkisan secara santun beserta penjelasan kode etik bebas gratifikasi ASN, dan apabila sudah terlanjur diterima, melaporkannya ke UPG/KPK maksimal 30 hari kerja',
      'Mengirimkan pesan terima kasih singkat lalu menyerahkan bingkisan tersebut ke bagian umum agar dibagikan kepada seluruh petugas keamanan kantor',
      'Menerima saja sebagai bentuk penghormatan adat masyarakat selama nilai pemberian tidak disepakati di muka sebelum layanan',
      'Menyimpannya di rumah dengan janji tidak akan memengaruhi keputusan layanan bila rekanan datang lagi',
    ],
    inti: 'Moralitas aparatur bersih bebas gratifikasi terkait jabatan serta kepatuhan mekanisme UPG/KPK.',
    alasan: 'menutup rapat peluang gratifikasi sejak awal dan menegakkan kepatuhan pelaporan resmi UPG/KPK.',
    tips: 'Membagikan hadiah rekanan kepada rekan kantor tetap melanggar aturan gratifikasi; wajib ditolak atau dilaporkan UPG!',
  },
  {
    sub: 'Netralitas & Kode Etik Media Sosial',
    dilema: 'atasan non-karier mengajak Anda membagikan materi kampanye tokoh tertentu di akun media sosial pribadi Anda dengan alasan kekompakan jajaran dinas',
    opts: [
      'Menolak secara santun dengan menjelaskan batas aturan hukum netralitas ASN serta tetap menjaga profesionalisme pelaksanaan tugas pelayanan publik bagi seluruh warga',
      'Memilih diam mendengarkan ajakan tersebut dan mengatur privasi unggahan hanya untuk kalangan keluarga terdekat saja',
      'Memberi tanda suka pada materi tersebut sebagai bentuk basa-basi tanpa mengunggah ulang di lini masa utama',
      'Ikut menyebarkan konten politik itu melalui akun anonim kedua agar tidak dikaitkan langsung dengan identitas pegawai',
    ],
    inti: 'Ketegasan menjaga asas netralitas ASN di ruang digital serta penolakan bijak atas ajakan melanggar etika.',
    alasan: 'menegakkan aturan netralitas UU ASN secara bermartabat walaupun berasal dari dorongan figur senior.',
    tips: 'Baik like, komentar dukungan, maupun akun kedua tetap melanggar ketentuan netralitas ASN!',
  },
  {
    sub: 'Kerahasiaan Data & Amanah Jabatan',
    dilema: 'seorang kenalan lama dari media sosial meminta rincian data pribadi penerima bantuan maupun nilai aset kontrak pesaing yang sedang Anda kelola di sistem dinas',
    opts: [
      'Menolak tegas permintaan akses data non-publik dan mengarahkannya mengajukan permohonan informasi resmi melalui PPID sesuai klasifikasi UU KIP',
      'Memberikan ringkasan angka global secara lisan tanpa membagikan salinan dokumen fisik maupun tangkapan layar',
      'Meminta kenalan itu menghubungi rekan bidang lain dengan alasan Anda sedang sibuk rapat seharian',
      'Mengirimkan sebagian data terbatas melalui pesan pribadi dengan pesan agar tidak disebarluaskan kepada pihak ketiga',
    ],
    inti: 'Menjaga kerahasiaan data pribadi dan informasi dikecualikan sesuai sumpah jabatan aparatur.',
    alasan: 'melindungi hak privasi dan kerahasiaan negara dengan mengarahkan pemohon melalui koridor PPID resmi.',
    tips: 'Data terproteksi hanya boleh keluar melalui mekanisme PPID sah, bukan jalur pertemanan pribadi.',
  },
  {
    sub: 'Disiplin Aset Negara & Fasilitas Dinas',
    dilema: 'saat akhir pekan kendaraan dinas operasional kantor yang berada di bawah tanggung jawab Anda diminta saudara untuk digunakan ke acara pernikahan luar kota',
    opts: [
      'Menolak dengan halus sambil menjelaskan bahwa aset BMN/BMD hanya diperuntukkan bagi pelaksanaan tugas kedinasan sesuai aturan pengelolaan barang negara',
      'Mengizinkan pemakaian hanya jarak dekat dalam kota asalkan bahan bakar diisi penuh kembali sebelum Senin pagi',
      'Meminjamkan kendaraan tersebut setelah melepas sementara atribut pelat dinas merahnya agar tidak mencolok',
      'Menyerahkan kunci kendaraan kepada saudara sebagai bentuk membalas budi keluarga asalkan tidak terjadi kerusakan fisik',
    ],
    inti: 'Kepatuhan penuh penggunaan fasilitas dan Barang Milik Negara khusus untuk tugas kedinasan.',
    alasan: 'menjaga integritas pemanfaatan aset publik dari penyalahgunaan untuk kepentingan pribadi maupun keluarga.',
    tips: 'Aset negara dilarang keras dipakai untuk keperluan pribadi di luar kedinasan meski biaya bensin ditanggung pemakai.',
  },
  {
    sub: 'Konsistensi Kebijakan & Kepatuhan Hukum',
    dilema: 'Anda diminta merevisi angka evaluasi capaian kinerja tahunan agar terlihat melampaui target 100% supaya unit kerja mendapat insentif tambahan',
    opts: [
      'Menolak penggelembungan angka dan menyajikan data riil objektif disertai analisis kendala lapangan serta rencana perbaikan nyata periode berikutnya',
      'Melampirkan angka riil di catatan kaki laporan sembari membiarkan ringkasan eksekutif mencantumkan angka target penuh',
      'Meminta persetujuan tertulis anggota tim lain agar tanggung jawab penyesuaian angka ditanggung bersama',
      'Mengubah beberapa indikator capaian tanpa data bukti dukung supaya reputasi pimpinan unit tetap terjaga',
    ],
    inti: 'Keberanian moral menyajikan laporan kinerja berbasis fakta (evidence-based) dan anti-rekayasa statistik.',
    alasan: 'memastikan pimpinan dan publik memperoleh potret akuntabel guna perbaikan layanan yang autentik.',
    tips: 'Integritas wawancara menekankan kejujuran data meski menghadapi tekanan menjaga citra atau mengejar insentif.',
  },
];

function genPppkWawancara(collector, rng) {
  const role = pick(rng, ROLES_PPPK);
  const ag = pick(rng, AGENCIES_PPPK);
  const press = pick(rng, PRESSURES_PPPK);
  const scen = pick(rng, WAWANCARA_SCENARIOS);
  const qText = pick(rng, [
    `Dalam wawancara berbasis nilai moralitas dan integritas sebagai ${role} ${ag} ${press}, bagaimana sikap Anda jika ${scen.dilema}?`,
    `Anda berhadapan dengan situasi di mana ${scen.dilema} saat menjabat ${role} ${ag} ${press}. Keputusan integritas terbaik Anda ialah …`,
    `Menguji keteguhan etika ASN: ketika menjadi ${role} ${ag} ${press} lalu terjadi kondisi bahwa ${scen.dilema}, jawaban tindakan paling tepat adalah …`,
  ]);
  return makeScaledQuestion({
    id: collector.nextId('pppk-waw-gen'),
    moduleSlug: 'pppk-wawancara',
    subkategori: scen.sub,
    scoreScale: '1-4',
    pertanyaan: qText,
    rankedOptions: scen.opts,
    intiSikap: scen.inti,
    alasanBest: scen.alasan,
    tips: scen.tips,
    rng,
  });
}

/* ============================================================================
 * 4. PPPK TEKNIS PENDIDIKAN (A-E)
 * ============================================================================ */
const MAPEL_LIST = [
  'Matematika', 'Bahasa Indonesia', 'IPA Terpadu', 'IPS Terpadu', 'PPKn', 'Informatika',
  'Bahasa Inggris', 'Seni Budaya', 'PJOK', 'Ekonomi', 'Biologi', 'Fisika', 'Kimia', 'Sejarah',
];
const FASE_LIST = [
  'Fase A (Kelas I–II SD)', 'Fase B (Kelas III–IV SD)', 'Fase C (Kelas V–VI SD)',
  'Fase D (SMP)', 'Fase E (Kelas X SMA/SMK)', 'Fase F (Kelas XI–XII SMA)',
];
const SCHOOL_ENVS = [
  'di sekolah negeri perkotaan', 'di sekolah penggerak kabupaten', 'di madrasah inklusif wilayah penyangga',
  'di sekolah daerah khusus 3T', 'di SMK pusat keunggulan industri', 'di unit pembelajaran kolaboratif gugus',
];

function genPppkPendidikan(collector, rng) {
  const mode = randInt(rng, 0, 2);
  const mapel = pick(rng, MAPEL_LIST);
  const fase = pick(rng, FASE_LIST);
  const school = pick(rng, SCHOOL_ENVS);

  if (mode === 0) {
    // Hitungan ketuntasan asesmen formatif -> keputusan reteaching (>50%), bimbingan kelompok (20-50%), individu (<20%)
    const totalSiswa = randInt(rng, 20, 44);
    const tipeKetuntasan = randInt(rng, 0, 2);
    let belumTuntas = 0;
    let ans = '';
    let alasan = '';
    if (tipeKetuntasan === 0) {
      belumTuntas = randInt(rng, Math.floor(totalSiswa * 0.56), totalSiswa - 1);
      ans = 'Pembelajaran ulang (reteaching) klasikal memakai strategi, media, dan contoh yang berbeda sebelum melakukan asesmen perbaikan';
      alasan = `melampaui ambang 50%, sehingga kendala bersifat klasikal pada penyajian konsep awal`;
    } else if (tipeKetuntasan === 1) {
      belumTuntas = randInt(rng, Math.ceil(totalSiswa * 0.22), Math.floor(totalSiswa * 0.48));
      ans = 'Bimbingan belajar kelompok kecil yang difokuskan pada miskonsepsi topik spesifik bersama pendampingan guru';
      alasan = `berada pada rentang 20%–50%, sehingga tepat ditangani melalui penguatan kelompok terarah tanpa mengulang seluruh kelas`;
    } else {
      belumTuntas = randInt(rng, 1, Math.max(1, Math.floor(totalSiswa * 0.18)));
      ans = 'Bimbingan individual, pemanfaatan tutor sebaya, atau penugasan khusus terarah sembari kelas utama melanjutkan pengayaan';
      alasan = `berada di bawah 20%, sehingga paling efektif diselesaikan secara individual atau tutor sebaya`;
    }
    const pctGagal = ((belumTuntas / totalSiswa) * 100).toFixed(1);
    const allChoices = [
      'Pembelajaran ulang (reteaching) klasikal memakai strategi, media, dan contoh yang berbeda sebelum melakukan asesmen perbaikan',
      'Bimbingan belajar kelompok kecil yang difokuskan pada miskonsepsi topik spesifik bersama pendampingan guru',
      'Bimbingan individual, pemanfaatan tutor sebaya, atau penugasan khusus terarah sembari kelas utama melanjutkan pengayaan',
      'Mengatrol langsung seluruh nilai siswa agar tepat mencapai KKTP tanpa tindak lanjut diagnostik',
      'Membagikan kembali soal ujian identik tanpa jeda umpan balik maupun pendampingan belajar',
    ];
    return makeMcq({
      id: collector.nextId('pppk-pend-gen'),
      kategori: 'TWK',
      moduleSlug: 'pppk-teknis-pendidikan',
      subkategori: 'Asesmen Diagnostik & Formatif',
      pertanyaan: `Pada mata pelajaran ${mapel} ${fase} ${school} dengan ${totalSiswa} peserta didik, hasil asesmen menunjukkan ${belumTuntas} siswa (${pctGagal}%) belum mencapai KKTP. Tindak lanjut pedagogis yang paling proporsional sesuai persentase tersebut adalah …`,
      correct: ans,
      distractors: allChoices.filter((x) => x !== ans),
      intiSoal: 'Menentukan intervensi tindak lanjut remedial berdasarkan proporsi ketidaktuntasan belajar.',
      caraPahami: `Proporsi ${belumTuntas}/${totalSiswa} = ${pctGagal}% ${alasan}. Patokan pedagogik: <20% individual/tutor sebaya, 20–50% bimbingan kelompok, >50% pembelajaran ulang klasikal beda metode.`,
      tips: 'Ingat patokan tindak lanjut: >50% klasikal (ubah metode), 20–50% bimbingan kelompok, <20% bimbingan individual.',
      rng,
    });
  }

  const pendCases = [
    {
      sub: 'Kurikulum Merdeka & CP-ATP',
      q: 'urutan alur perencanaan pembelajaran yang runtut dimulai dari kompetensi pemerintah per fase hingga perangkat ajar di kelas',
      a: 'Capaian Pembelajaran (CP) → Tujuan Pembelajaran (TP) → Alur Tujuan Pembelajaran (ATP) → Modul Ajar & Asesmen Awal',
      w: [
        'Alur Tujuan Pembelajaran (ATP) → Capaian Pembelajaran (CP) → Tujuan Pembelajaran (TP) → Ujian Akhir',
        'Modul Ajar → Indikator KD → Program Tahunan → Capaian Pembelajaran (CP)',
        'Asesmen Sumatif Akhir → Capaian Pembelajaran (CP) → Silabus Nasional → Kriteria Ketuntasan',
        'Tujuan Pembelajaran (TP) → Capaian Pembelajaran (CP) → RPP Seragam Pusat → Penilaian Angka',
      ],
      cara: 'Pemerintah menetapkan CP per fase; pendidik merumuskannya menjadi TP lalu menyusunnya secara logis berjenjang ke dalam ATP sebelum menyusun Modul Ajar.',
    },
    {
      sub: 'Pembelajaran Berdiferensiasi',
      q: 'bentuk diferensiasi ketika guru menyajikan ragam bahan bacaan infografis, video pendek, dan audio untuk materi konsep yang sama sesuai gaya dan kesiapan murid',
      a: 'Diferensiasi konten berdasarkan profil serta kesiapan belajar murid menuju TP yang sama',
      w: [
        'Diferensiasi lingkungan fisik yang hanya mengubah posisi tempat duduk baris depan dan belakang',
        'Penurunan standar kompetensi wajib sehingga murid berkebutuhan khusus diberi target di luar tujuan belajar',
        'Diferensiasi produk karena guru melarang siswa membuat karya akhir sesuai minatnya',
        'Pengelompokan permanen berdasarkan peringkat rapor untuk memisahkan siswa unggulan dan lambat sepanjang tahun',
      ],
      cara: 'Diferensiasi konten memvariasikan cara/materi sumber agar murid dengan kesiapan berbeda mengakses konsep inti yang sama.',
    },
    {
      sub: 'Teori Belajar Vygotsky & Scaffolding',
      q: 'penerapan Zone of Proximal Development (ZPD) dan Scaffolding ketika siswa mampu menyelesaikan soal tingkat dasar tetapi masih buntu pada pemecahan masalah kompleks',
      a: 'Memberikan bantuan bertahap (petunjuk terarah, contoh terbimbing, dan pertanyaan pemantik) lalu menguranginya pelan-pelan seiring kemandirian siswa',
      w: [
        'Mengerjakan seluruh jawaban soal di papan tulis agar siswa tinggal menyalin lengkap langkah penyelesaian',
        'Membiarkan siswa berlatih soal paling sulit sendirian tanpa umpan balik selama satu bulan penuh',
        'Mengulang hafalan definisi kata demi kata berdasar stimulus-respons perilaku semata',
        'Mengelompokkan seluruh siswa lemah menjadi satu ruang khusus tanpa peran rekan sebaya yang lebih mahir',
      ],
      cara: 'ZPD adalah rentang antara kemampuan mandiri siswa dengan kemampuan terbantu tutor/sebaya; Scaffolding melepas dukungan bertahap saat siswa makin mahir.',
    },
    {
      sub: 'Taksonomi Bloom Revisi (HOTS)',
      q: 'rumusan indikator asesmen level HOTS (C4–C6 Analisis, Evaluasi, Mencipta) pada Taksonomi Bloom Revisi',
      a: 'Membandingkan keunggulan dua model pemecahan masalah, mengevaluasi kelayakan bukti argumen, atau merancang solusi prototipe baru',
      w: [
        'Menyebutkan pengertian dan menghafal tanggal peristiwa sejarah utama dari buku teks (C1)',
        'Menuliskan kembali bunyi rumus pokok beserta daftar simbol satuannya sesuai catatan guru (C1–C2)',
        'Menghitung satu kali soal latihan rutin memakai angka persis contoh di papan tulis (C3 prosedural)',
        'Menyalin definisi konsep kunci ke dalam buku ringkasan dengan ejaan baku (C1)',
      ],
      cara: 'Level HOTS mencakup C4 (Menganalisis), C5 (Mengevaluasi), dan C6 (Mencipta/Merancang), bukan sekadar mengingat (C1) atau memahami (C2).',
    },
    {
      sub: 'Budaya Positif & Segitiga Restitusi',
      q: 'tahapan penanganan pelanggaran tata tertib siswa berbasis Budaya Positif (Segitiga Restitusi) yang memulihkan tanggung jawab internal siswa',
      a: 'Menstabilkan identitas murid, memvalidasi tindakan/kebutuhan di balik perilaku salah, serta menanyakan keyakinan kelas dan solusi perbaikan diri',
      w: [
        'Menghukum siswa berdiri di halaman apel pagi agar timbul rasa malu dan efek jera langsung di hadapan kelas lain',
        'Langsung memanggil orang tua memberikan surat peringatan tanpa mengajak murid berefleksi terlebih dahulu',
        'Memotong otomatis nilai ujian kognitif mata pelajaran sebesar dua puluh poin atas keterlambatan piket',
        'Mengabaikan pelanggaran siswa berprestasi supaya tetap menjaga nama baik kelas saat lomba akademik',
      ],
      cara: 'Segitiga Restitusi mengubah fokus dari hukuman eksternal menuju perbaikan kesalahan yang berakar pada keyakinan kelas dan harga diri siswa.',
    },
    {
      sub: 'Kurikulum Merdeka & CP-ATP',
      q: 'peran utama asesmen diagnostik awal (assessment for learning) di awal topik baru sebelum merancang aktivitas belajar',
      a: 'Memetakan penguasaan prasyarat konsep, minat, serta kesiapan murid guna menyesuaikan strategi dan tingkat pendampingan ajar',
      w: [
        'Menentukan nilai akhir rapor semester pada hari pertama sekolah sebelum materi diajarkan',
        'Menyeleksi siapa murid yang langsung dinyatakan tidak naik kelas pada bulan pertama',
        'Menggantikan seluruh proses asesmen formatif selama satu tahun ajaran penuh',
        'Menyeragamkan soal latihan identik berkesulitan tinggi bagi seluruh siswa tanpa melihat kesiapan',
      ],
      cara: 'Asesmen awal bukan penentu nilai rapor, melainkan peta diagnostik agar pengajaran tepat sasaran sesuai level kesiapan siswa.',
    },
    {
      sub: 'Pembelajaran Berdiferensiasi',
      q: 'penerapan Universal Design for Learning (UDL) dan diferensiasi produk bagi kelas heterogen yang memiliki siswa berkebutuhan khusus maupun gaya kinestetik',
      a: 'Memberikan kebebasan pilihan bentuk unjuk karya (infografis, demonstrasi lisan, laporan tertulis, atau prototipe) yang mengukur rubrik esensial tujuan pembelajaran sama',
      w: [
        'Mewajibkan seluruh siswa tanpa kecuali membuat esai tertulis sepanjang sepuluh halaman meski terdapat disleksia berat',
        'Membebaskan murid berkebutuhan khusus dari seluruh aktivitas belajar dengan memberinya nilai minimum otomatis',
        'Mengelompokkan tugas berdasarkan preferensi pribadi guru tanpa mencantumkan kriteria penilaian rubrik yang adil',
        'Memisahkan siswa berkemampuan lambat ke ruang perpustakaan selama jam pelajaran inti berlangsung',
      ],
      cara: 'UDL & diferensiasi produk mempertahankan standar esensial rubrik kompetensi sambil membuka beragam jalur ekspresi aksesibel.',
    },
    {
      sub: 'Teori Belajar Vygotsky & Scaffolding',
      q: 'perbedaan tahapan perkembangan kognitif Piaget (Operasional Konkret 7–11 tahun vs Operasional Formal ≥11 tahun) dalam memilih media ajar',
      a: 'Siswa Operasional Konkret membutuhkan benda manipulatif nyata atau visualisasi konkret sebelum beranjak ke penalaran simbolik abstrak pada tahap Formal',
      w: [
        'Siswa kelas awal SD langsung diajarkan logika deduktif aksimatik abstrak tanpa alat peraga benda nyata',
        'Peserta didik remaja SMP selalu dilarang menggunakan model hipotesis abstrak dalam eksperimen sains',
        'Kemampuan belajar seluruh usia identik sehingga alat peraga hanya berfungsi sebagai hiasan dinding kelas',
        'Tahap sensori-motor hanya terjadi pada mahasiswa tingkat akhir saat praktik laboratorium lapangan',
      ],
      cara: 'Menurut Jean Piaget, anak usia SD (7–11 thn, Operasional Konkret) berpikir logis pada objek konkret; abstraksi hipotetis matang saat memasuki Operasional Formal.',
    },
  ];

  const c = pick(rng, pendCases);
  const batchCtx = pick(rng, ['dalam lokakarya MGMP/KKG', 'saat penyusunan modul ajar semester berjalan', 'ketika supervisi kelas akademik berlangsung', 'dalam evaluasi tengah semester tim kurikulum', 'ketika mendampingi transisi kelas heterogen', 'saat penyelarasan asesmen berbasis kompetensi']);
  const gradeNote = pick(rng, ['pada rombel berjumlah 32 siswa', 'untuk kelompok belajar reguler dan inklusif', 'dalam pelaksanaan projek penguatan karakter', 'pada kelas dengan variasi kemampuan tinggi']);
  return makeMcq({
    id: collector.nextId('pppk-pend-gen'),
    kategori: 'TWK',
    moduleSlug: 'pppk-teknis-pendidikan',
    subkategori: c.sub,
    pertanyaan: `Guru mata pelajaran ${mapel} pada ${fase} ${school} (${gradeNote}) sedang memetakan strategi ${batchCtx}. Berkaitan dengan ${c.q}, pilihan paling tepat adalah …`,
    correct: c.a,
    distractors: c.w,
    intiSoal: `Penguasaan konsep profesional pedagogi dan kurikulum pada topik ${c.sub}.`,
    caraPahami: c.cara,
    tips: 'Utamakan pembelajaran berpusat pada kesiapan murid, asesmen formatif bermakna, dan disiplin restoratif bebas hukuman fisik/malu.',
    rng,
  });
}

/* ============================================================================
 * 5. PPPK TEKNIS KESEHATAN (A-E)
 * ============================================================================ */
const HEALTH_UNITS = [
  'IGD Rumah Sakit Rujukan', 'Puskesmas Layanan Primer', 'Ruang Rawat Inap Bedah', 'Poli Anak & Imunisasi',
  'Ruang Bersalin Poned', 'Instalasi Farmasi Klinis', 'Unit Lab Patologi Klinik', 'Posyandu Siklus Hidup ILP',
  'Klinik Isolasi Penyakit Menular', 'Ruang Observasi HCU', 'Instalasi Bedah Sentral (IBS)', 'Unit Kesehatan Kerja Lapangan',
];

function genPppkKesehatan(collector, rng) {
  const unit = pick(rng, HEALTH_UNITS);
  const mode = randInt(rng, 0, 3);

  if (mode === 0) {
    // Hitungan cairan infus TPM atau Resusitasi Luka Bakar Baxter (4 * BB * %TBSA)
    if (rng() > 0.45) {
      const bb = randInt(rng, 40, 95);
      const tbsa = randInt(rng, 18, 65);
      const total24 = 4 * bb * tbsa;
      const first8 = total24 / 2;
      return makeMcq({
        id: collector.nextId('pppk-kes-gen'),
        kategori: 'TWK',
        moduleSlug: 'pppk-teknis-kesehatan',
        subkategori: 'Bantuan Hidup Dasar (BHD)',
        pertanyaan: `Pasien dewasa di ${unit} berbobot badan ${bb} kg mengalami luka bakar derajat II–III seluas ${tbsa}% luas permukaan tubuh (TBSA). Berapa total cairan kristaloid 24 jam menurut formula Baxter/Parkland dan berapa porsi yang harus diberikan pada 8 jam pertama?`,
        correct: `${fmtInt(total24)} mL (24 jam) dan ${fmtInt(first8)} mL (8 jam I)`,
        distractors: [
          `${fmtInt(total24)} mL (24 jam) dan ${fmtInt(Math.round(total24 / 3))} mL (8 jam I)`,
          `${fmtInt(2 * bb * tbsa)} mL (24 jam) dan ${fmtInt(bb * tbsa)} mL (8 jam I)`,
          `${fmtInt(total24 + 500)} mL (24 jam) dan ${fmtInt(first8)} mL (8 jam I)`,
          `${fmtInt(total24)} mL (24 jam) dan ${fmtInt(total24)} mL (8 jam I)`,
        ],
        intiSoal: 'Menghitung resusitasi cairan luka bakar memakai Formula Parkland/Baxter 4 mL × BB × %TBSA.',
        caraPahami: `Total 24 jam = 4 × ${bb} × ${tbsa} = ${fmtInt(total24)} mL. Separuhnya (${fmtInt(first8)} mL) wajib masuk dalam 8 jam pertama sejak waktu kejadian trauma, lalu separuh sisanya dalam 16 jam berikutnya.`,
        tips: 'Formula Baxter: 4 mL × kgBB × %luas luka bakar, dibagi 50% pada 8 jam pertama dan 50% pada 16 jam berikutnya.',
        rng,
      });
    }
    const vClean = pick(rng, [500, 750, 1000, 1250, 1500, 2000, 2500]);
    const hClean = randInt(rng, 4, 16);
    const fac = pick(rng, [15, 20, 60]);
    const tpmExact = Math.round((vClean * fac) / (hClean * 60));
    return makeMcq({
      id: collector.nextId('pppk-kes-gen'),
      kategori: 'TWK',
      moduleSlug: 'pppk-teknis-kesehatan',
      subkategori: 'Bantuan Hidup Dasar (BHD)',
      pertanyaan: `Di ${unit}, dokter menginstruksikan pemberian cairan infus ${vClean} mL habis dalam ${hClean} jam memakai set infus berfaktor tetes ${fac} tetes/mL. Kecepatan tetesan (TPM) yang paling mendekati ialah …`,
      correct: `${tpmExact} tetes/menit`,
      distractors: buildNumericDistractors(
        tpmExact,
        [tpmExact + 5, Math.max(4, tpmExact - 5), tpmExact * 2, Math.max(2, Math.round(tpmExact / 2))],
        (v) => `${v} tetes/menit`
      ),
      intiSoal: 'Menghitung kecepatan tetesan infus (TPM) klinis memakai faktor tetes makro/mikro.',
      caraPahami: `TPM = (Volume mL × Faktor tetes) / (Jam × 60) = (${vClean} × ${fac}) / (${hClean} × 60) ≈ ${tpmExact} tetes/menit.`,
      tips: 'Jangan lupa mengalikan jam dengan 60 di penyebut agar satuannya menjadi tetes per MENIT!',
      rng,
    });
  }

  if (mode === 1) {
    // Triage Bencana START dinamis berbasis klinis R-P-M atau GCS
    if (rng() > 0.35) {
      const rr = randInt(rng, 12, 42);
      const crt = randInt(rng, 1, 5);
      const obeys = rr <= 30 && crt <= 2 ? rng() > 0.3 : rng() > 0.55;
      const canWalk = rr <= 24 && crt <= 2 && obeys && rng() > 0.55;
      let label = 'KUNING (Tunda / Delayed)';
      let reason = 'tidak mampu berjalan namun RR ≤ 30x/menit, perfusi CRT ≤ 2 detik, dan masih mengikuti perintah';
      if (canWalk) {
        label = 'HIJAU (Luka Ringan / Minor)';
        reason = 'korban masih mampu berjalan mandiri ke area aman sesuai algoritma START';
      } else if (rr > 30 || crt > 2 || !obeys) {
        label = 'MERAH (Gawat Darurat / Immediate)';
        reason = `terdapat tanda bahaya RPM (RR=${rr}x/mnt, CRT=${crt} detik, atau gangguan kesadaran gagal mengikuti perintah)`;
      }
      const allTags = [
        'MERAH (Gawat Darurat / Immediate)',
        'KUNING (Tunda / Delayed)',
        'HIJAU (Luka Ringan / Minor)',
        'HITAM (Meninggal / Expectant)',
        'BIRU (Observasi Administratif Non-Klinis)',
      ];
      return makeMcq({
        id: collector.nextId('pppk-kes-gen'),
        kategori: 'TWK',
        moduleSlug: 'pppk-teknis-kesehatan',
        subkategori: 'Kegawatdaruratan & Triage Bencana START',
        pertanyaan: `Saat penanganan massal di ${unit}, korban dievaluasi berstatus: ${canWalk ? 'mampu berjalan sendiri' : 'tidak mampu berjalan'}, napas ${rr} kali/menit, pengisian kapiler (CRT) ${crt} detik, dan ${obeys ? 'mampu mengikuti perintah sederhana' : 'gagal merespons perintah sederhana'}. Tag triase START yang benar adalah …`,
        correct: label,
        distractors: allTags.filter((t) => t !== label),
        intiSoal: 'Klasifikasi triase bencana metode START berdasarkan parameter RPM (Respirasi, Perfusi, Mental).',
        caraPahami: `Menurut protokol START (30-2-Can Do), korban masuk kategori ${label} karena ${reason}.`,
        tips: 'Patokan 30-2-Can Do: RR > 30, CRT > 2s, atau gagal ikut perintah → langsung MERAH!',
        rng,
      });
    }
    const eye = randInt(rng, 1, 4);
    const ver = randInt(rng, 1, 5);
    const mot = randInt(rng, 1, 6);
    const gcs = eye + ver + mot;
    return makeMcq({
      id: collector.nextId('pppk-kes-gen'),
      kategori: 'TWK',
      moduleSlug: 'pppk-teknis-kesehatan',
      subkategori: 'Kegawatdaruratan & Triage Bencana START',
      pertanyaan: `Pemeriksaan Glasgow Coma Scale (GCS) pasien trauma kepala di ${unit} menunjukkan skor Eye E = ${eye}, Verbal V = ${ver}, dan Motorik M = ${mot}. Berapakah skor total GCS dan kategori tingkat kesadarannya?`,
      correct: `GCS ${gcs} (${gcs >= 14 ? 'Ringan / Composmentis-Apatis' : gcs >= 9 ? 'Cedera Kepala Sedang' : 'Berat / Penurunan Kesadaran Kritis'})`,
      distractors: [
        `GCS ${gcs + 1} (${gcs + 1 >= 14 ? 'Ringan / Composmentis-Apatis' : gcs + 1 >= 9 ? 'Cedera Kepala Sedang' : 'Berat / Penurunan Kesadaran Kritis'})`,
        `GCS ${Math.max(3, gcs - 1)} (${Math.max(3, gcs - 1) >= 14 ? 'Ringan / Composmentis-Apatis' : Math.max(3, gcs - 1) >= 9 ? 'Cedera Kepala Sedang' : 'Berat / Penurunan Kesadaran Kritis'})`,
        `GCS ${gcs + 2} (Skala Maksimal 20)`,
        `GCS ${Math.max(3, gcs - 2)} (Skala Minimum 0)`,
      ],
      intiSoal: 'Menjumlahkan skor GCS E(1–4) + V(1–5) + M(1–6) dan klasifikasi keparahan klinisnya.',
      caraPahami: `Total GCS = E(${eye}) + V(${ver}) + M(${mot}) = ${gcs}. Skala GCS berkisar dari minimum 3 (koma dalam) hingga 15 (composmentis penuh).`,
      tips: 'Skor terendah GCS adalah 3 (bukan 0!) dan tertinggi 15; nilai ≤ 8 merupakan indikasi cedera berat/proteksi jalan napas.',
      rng,
    });
  }

  const kesCases = [
    {
      sub: 'Keselamatan Pasien (6 SKP)',
      q: 'penanda wajib pada Sasaran Keselamatan Pasien ke-1 sebelum pemberian obat, pengambilan darah, atau tindakan medis',
      a: 'Memakai minimal dua identitas aktif pasien (Nama Lengkap sesuai gelang dan Tanggal Lahir/No. Rekam Medis), dilarang memakai nomor kamar atau tempat tidur',
      w: [
        'Cukup menanyakan nomor tempat tidur pasien agar verifikasi berlangsung kurang dari tiga detik',
        'Memanggil nama panggilan singkat lalu mencocokkan warna selimut kamar rawat inap',
        'Menanyakan identitas sekali saja saat pasien pertama kali mendaftar di loket depan rumah sakit',
        'Menggunakan nama wali penunggu pasien sebagai pengganti tanggal lahir pada gelang pasien',
      ],
      cara: 'SKP 1 mewajibkan 2 identitas unik pasien (Nama + Tgl Lahir / No RM); nomor kamar dilarang keras karena pasien sering berpindah kamar.',
    },
    {
      sub: 'Keselamatan Pasien (6 SKP)',
      q: 'teknik komunikasi efektif serah terima maupun pelaporan kondisi kritis per telepon kepada dokter (SKP 2)',
      a: 'Menyampaikan pesan dengan format SBAR (Situation, Background, Assessment, Recommendation) lalu mencatat, membaca ulang (Read Back), dan memastikan konfirmasi TBAK',
      w: [
        'Menyampaikan instruksi verbal terburu-buru tanpa membacakan ulang dosis angka maupun ejaan nama obat',
        'Mengirim singkatan bebas tanpa konfirmasi tertulis di rekam medis dalam 24 jam',
        'Menyimpan daftar obat mirip LASA (Look Alike Sound Alike) secara berdampingan tanpa label penanda khusus',
        'Melakukan prosedur pembedahan sebelum penandaan sisi lokasi operasi dan fase Time Out tim bedah selesai',
      ],
      cara: 'SKP 2 mewajibkan SBAR untuk pelaporan klinis serta TBAK (Tulis, Baca ulang/Eja untuk LASA, Konfirmasi) pada instruksi lisan/telepon.',
    },
    {
      sub: 'Pencegahan & Pengendalian Infeksi (WHO 5 Moments)',
      q: 'kedudukan hand hygiene sesuai 5 Momen Cuci Tangan WHO apabila petugas akan memakaikan sarung tangan medis (handscoon) steril',
      a: 'Wajib melakukan kebersihan tangan tepat sebelum memakai maupun segera sesudah melepas sarung tangan karena sarung tangan tidak menggantikan cuci tangan',
      w: [
        'Cuci tangan cukup digantikan pemakaian sarung tangan ganda tanpa perlu handrub alkohol',
        'Kebersihan tangan hanya diwajibkan setelah melepas sarung tangan, sedangkan sebelumnya tidak perlu',
        'Pemakaian sarung tangan bedah membebaskan seluruh petugas dari momen ke-1 dan ke-5 WHO',
        'Hand hygiene cukup dilakukan di akhir sif kerja setelah seluruh pasien selesai ditangani',
      ],
      cara: 'Sarung tangan dapat berpori mikroskopis atau mengontaminasi saat dilepas; 5 Momen WHO wajib sebelum & sesudah kontak serta sebelum tindakan aseptik.',
    },
    {
      sub: 'Manajemen Limbah Medis Fasyankes',
      q: 'pemilahan tepat untuk spuit jarum suntik bekas pasien dan botol kaca ampul pecahan tajam',
      a: 'Dimasukkan langsung tanpa recapping ke wadah Safety Box keras tahan tusuk & antibocor berlabel limbah benda tajam/infeksius',
      w: [
        'Dimasukkan ke kantong plastik hitam bersama limbah domestik kertas administrasi poli',
        'Dibuang ke plastik kuning lunak tanpa kotak pelindung setelah ditutup ulang jarumnya dengan kedua tangan',
        'Disimpan dalam plastik ungu khusus limbah sitotoksik obat kemoterapi',
        'Dimasukkan ke wadah coklat khusus limbah bahan kimia kedaluwarsa laboratorium',
      ],
      cara: 'Jarum/benda tajam WAJIB masuk Safety Box antibocor tanpa menyarungkan kembali tutup jarum dengan dua tangan (mencegah needle stick injury).',
    },
    {
      sub: 'Manajemen Limbah Medis Fasyankes',
      q: 'pengkodean warna kantong limbah medis menurut standar manajemen fasilitas kesehatan Indonesia',
      a: 'Kuning untuk limbah infeksius/patologis, Hitam untuk domestik non-medis, Ungu untuk sitotoksik, Coklat untuk farmasi/kimia kedaluwarsa, dan Merah untuk radioaktif',
      w: [
        'Hijau untuk seluruh jarum tajam operasi dan Biru untuk botol sitotoksik kemoterapi',
        'Hitam untuk darah bekas transfusi infeksius dan Kuning untuk sisa makanan pasien non-infeksius',
        'Putih untuk limbah radioaktif isotop nuklir dan Merah untuk bungkus kardus administrasi',
        'Coklat untuk kasa nanah infeksius ruang isolasi dan Ungu untuk sampah daun taman rumah sakit',
      ],
      cara: 'Kode warna baku mempermudah pengolahan insinerasi/autoklaf sesuai tingkat risiko bahaya tiap limbah.',
    },
    {
      sub: 'Pelayanan Kesehatan Primer & Posyandu ILP',
      q: 'evaluasi kondisi Vaccine Vial Monitor (VVM) dan penyimpanan rantai dingin (Cold Chain 2–8°C) sebelum imunisasi diberikan kepada bayi',
      a: 'Vaksin layak pakai pada VVM kondisi A atau B (kotak dalam lebih terang dari lingkaran luar) dan diletakkan di rak tengah kulkas pada suhu terjaga 2–8°C',
      w: [
        'Vaksin tetap boleh disuntikkan pada VVM kondisi C dan D sepanjang belum melewati tanggal kedaluwarsa botol',
        'Vaksin DPT dan Hepatitis B disimpan langsung menyentuh dinding pembeku freezer bersuhu di bawah −15°C',
        'Vaksin dibiarkan di suhu ruangan terbuka selama empat hari agar mudah diambil saat layanan Posyandu',
        'Kotak dalam VVM berwarna lebih gelap dari lingkaran luar menandakan vaksin baru diproduksi dan paling ampuh',
      ],
      cara: 'VVM C dan D menandakan paparan panas kumulatif melampaui batas sehingga vaksin HARUS dibuang (tidak layak pakai), dan DPT/HepB rusak bila beku.',
    },
    {
      sub: 'Bantuan Hidup Dasar (BHD)',
      q: 'penanganan awal paling kritis pada pasien dewasa dengan Syok Anafilaksis pascainjeksi antibiotik maupun kedaruratan henti jantung RJP',
      a: 'Segera berikan injeksi Epinefrin (Adrenalin) secara intramuskular pada paha mid-anterolateral untuk syok anafilaksis, atau mulai RJP 30:2 (100–120x/menit, kedalaman 5–6 cm) pada henti jantung',
      w: [
        'Memberikan antihistamin oral terlebih dahulu lalu menunda adrenalin hingga tekanan darah turun di bawah 50 mmHg',
        'Melakukan kompresi dada sedalam 1–2 cm dengan kecepatan 40 kali/menit agar tulang iga terhindar dari tekanan',
        'Mengutamakan pemberian dua napas buatan berkepanjangan sebelum mengecek respons dan nadi karotis',
        'Menunggu hasil laboratorium darah lengkap sebelum melakukan intervensi awal henti napas atau syok anafilaksis',
      ],
      cara: 'Epinefrin IM 0,3–0,5 mg (dewasa) adalah terapi lini pertama penyelamat nyawa Syok Anafilaksis; BHD AHA dewasa memakai rasio 30:2 dengan kecepatan 100–120/menit dan recoil penuh.',
    },
  ];
  const k = pick(rng, kesCases);
  const shiftCtx = pick(rng, [
    'pada shift jaga pagi', 'pada shift jaga sore', 'pada piket malam layanan darurat',
    'saat audit akreditasi mutu', 'ketika pelatihan simulasi nakes', 'pada kunjungan lapangan pasien berisiko',
    'saat serah terima jaga antarshift', 'ketika pembinaan keselamatan pasien bulanan',
  ]);
  const cohortCtx = pick(rng, [
    'untuk kelompok pasien prioritas rentan', 'dalam skema pencegahan insiden keselamatan pasien',
    'di lingkungan pelayanan fasyankes terpadu', 'saat pemenuhan standar mutu akreditasi KARS/Puskesmas',
    'pada penatalaksanaan pasien rawat inap akut', 'dalam penanganan rujukan kegawatdaruratan terpadu',
    'saat supervisi pengendalian infeksi nosokomial', 'untuk kesiapan respons cepat tim medis faskes',
  ]);
  const teamLead = pick(rng, ['dokter penanggung jawab layanan', 'ketua komite mutu klinis', 'perawat primer shift', 'petugas PPI terlatih', 'koordinator instalasi pelayanan', 'farmasis klinis jaga']);
  return makeMcq({
    id: collector.nextId('pppk-kes-gen'),
    kategori: 'TWK',
    moduleSlug: 'pppk-teknis-kesehatan',
    subkategori: k.sub,
    pertanyaan: `Bersama ${teamLead}, tenaga kesehatan di ${unit} ${shiftCtx} (${cohortCtx}) meninjau protokol ${k.q}. Standar prosedur klinis paling tepat ialah …`,
    correct: k.a,
    distractors: k.w,
    intiSoal: `Standar klinis mutu dan keselamatan pasien pada ${k.sub}.`,
    caraPahami: k.cara,
    tips: 'Utamakan keselamatan pasien absolut: identifikasi 2 penanda, Safety Box tanpa recapping, VVM A/B, serta Epinefrin IM segera pada anafilaksis.',
    rng,
  });
}

/* ============================================================================
 * 6. PPPK TEKNIS ADMINISTRASI (A-E)
 * ============================================================================ */
function genPppkAdministrasi(collector, rng) {
  const mode = randInt(rng, 0, 2);
  const inst = pick(rng, [
    'Sekretariat Daerah', 'Dinas Perizinan Terpadu', 'Kantor Kecamatan', 'Bappeda Kabupaten',
    'Inspektorat Daerah', 'Dinas Sosial & Tenaga Kerja', 'Bagian Umum Kementerian', 'Unit Layanan Pengadaan',
    'Badan Pengelola Keuangan & Aset', 'Dinas Komunikasi dan Informatika', 'Sekretariat DPRD', 'Badan Kepegawaian Daerah',
  ]);
  const admRole = pick(rng, ['Analis Tata Laksana', 'Pengelola BMN/BMD', 'PPID Pelaksana', 'Arsiparis Unit', 'Pejabat Pembuat Komitmen', 'Staf Standar Pelayanan']);

  if (mode === 0) {
    // Pengadaan Barang/Jasa: batas Pengadaan Langsung (200jt vs 100jt) ATAU perhitungan HEA Preferensi PDN/TKDN!
    if (rng() > 0.45) {
      const hps = randInt(rng, 20, 95) * 100; // dalam juta e.g., 2.500 juta atau gunakan 150-950 juta
      const bid = randInt(rng, 200, 900); // Rp juta
      const prefPct = randInt(rng, 5, 25); // KP = (TKDN% × pref max 25%) -> sebut langsung preferensi kp%
      const kpPct = prefPct;
      const hea = bid * (1 - kpPct / 100);
      return makeMcq({
        id: collector.nextId('pppk-adm-gen'),
        kategori: 'TWK',
        moduleSlug: 'pppk-teknis-administrasi',
        subkategori: 'Pengadaan Barang/Jasa Pemerintah (PBJ)',
        pertanyaan: `Dalam evaluasi tender barang di ${inst}, vendor produk dalam negeri mengajukan penawaran terkoreksi Rp${bid} juta dengan koefisien preferensi harga (KP) sebesar ${kpPct}%. Berapakah Harga Evaluasi Akhir (HEA) vendor tersebut guna pemeringkatan pengadaan?`,
        correct: `Rp${fmtDec(hea, 2)} juta`,
        distractors: [
          `Rp${fmtDec(bid * (1 + kpPct / 100), 2)} juta`,
          `Rp${fmtDec(bid - kpPct, 2)} juta`,
          `Rp${fmtDec(hea + bid * 0.05, 2)} juta`,
          `Rp${fmtDec((bid * kpPct) / 100, 2)} juta`,
        ],
        intiSoal: 'Menghitung Harga Evaluasi Akhir (HEA) sebagai insentif penggunaan Produk Dalam Negeri pada PBJ.',
        caraPahami: `Sesuai ketentuan preferensi harga Perpres PBJ, HEA = (1 − KP) × HP = (1 − ${kpPct / 100}) × ${bid} = Rp${fmtDec(hea, 2)} juta. Nilai kontrak pembayarannya kelak tetap mengikuti nilai penawaran terkoreksi sebelum diskon preferensi.`,
        tips: 'Koefisien Preferensi (KP) mengurangi angka evaluasi HEA agar produk lokal lebih unggul peringkat, namun nilai kontrak tetap memakai harga penawaran.',
        rng,
      });
    }
    const isKonsul = rng() > 0.5;
    const hps = isKonsul ? randInt(rng, 25, 99) : randInt(rng, 45, 199);
    const batas = isKonsul ? 'Rp100 juta' : 'Rp200 juta';
    const jenis = isKonsul ? 'Jasa Konsultansi perorangan/badan usaha' : 'pengadaan Barang atau Pekerjaan Konstruksi/Jasa Lainnya';
    return makeMcq({
      id: collector.nextId('pppk-adm-gen'),
      kategori: 'TWK',
      moduleSlug: 'pppk-teknis-administrasi',
      subkategori: 'Pengadaan Barang/Jasa Pemerintah (PBJ)',
      pertanyaan: `${admRole} bersama PPK di ${inst} menyusun paket ${jenis} bernilai HPS Rp${hps} juta yang tidak tersedia di e-Katalog. Metode pemilihan penyedia paling sesuai batas regulasi tersebut adalah …`,
      correct: `Pengadaan Langsung karena nilai HPS paket berada sampai dengan batas maksimal ${batas}`,
      distractors: [
        `Tender Umum Internasional karena nilai belanja melebihi sepuluh juta rupiah`,
        `Pemecahan paket menjadi empat SPK kecil agar terhindar dari pelaporan LPSE`,
        `Penunjukan Langsung sepihak tanpa pemenuhan syarat keadaan darurat atau kekhususan`,
        `Seleksi Terbatas berjenjang tiga tahap meski nilai di bawah ambang ${batas}`,
      ],
      intiSoal: 'Menentukan metode pemilihan penyedia PBJ Pemerintah sesuai Perpres 16/2018 jo. Perpres 12/2021.',
      caraPahami: `Batas maksimal Pengadaan Langsung untuk Barang/Konstruksi/Jasa Lainnya adalah Rp200 juta, sedangkan Jasa Konsultansi maksimal Rp100 juta (dengan prioritas utama tetap e-Purchasing jika barang tayang di e-Katalog serta wajib produk dalam negeri/PDN).`,
      tips: 'Ingat batas 200jt (Barang/Konstruksi/JL) vs 100jt (Konsultansi) dan dilarang keras memecah paket untuk menghindari tender!',
      rng,
    });
  }

  const admCases = [
    {
      sub: 'Tata Naskah Dinas & Jenis Surat',
      q: 'jenis naskah dinas yang digunakan untuk komunikasi resmi antarpejabat dalam satu lingkungan instansi serta penulisan alamat tujuan surat baku',
      a: 'Menggunakan Nota Dinas untuk korespondensi internal se-instansi dan menuliskan alamat tujuan langsung "Yth. Kepala…" tanpa kata "Kepada"',
      w: [
        'Menggunakan Nota Dinas untuk berkirim surat antar-kementerian dan menulis "Kepada Yth. Bapak Kepala"',
        'Mengirim Surat Tugas sebagai pengganti Peraturan Daerah untuk mengikat masyarakat umum',
        'Memakai Surat Edaran untuk menugaskan seorang staf melakukan perjalanan dinas individu (SPPD)',
        'Menempelkan hasil pindai gambar tanda tangan basah tanpa sertifikat elektronik BSrE pada surat elektronik SRIKANDI',
      ],
      cara: 'Nota Dinas bersifat internal satu instansi; dalam tata naskah baku, jangan menduplikasi "Kepada" di depan "Yth.", dan penandatanganan elektronik resmi wajib memakai TTE bersertifikat BSrE/QR.',
    },
    {
      sub: 'Standar Pelayanan Publik (UU 25/2009)',
      q: 'komponen Service Delivery (yang langsung berhubungan dan diumumkan kepada pengguna layanan) serta tindak lanjut aduan di SP4N-LAPOR!',
      a: 'Menetapkan 6 komponen Service Delivery (persyaratan, prosedur, jangka waktu, biaya/tarif, produk layanan, penanganan pengaduan) serta menanggapi SP4N-LAPOR! secara transparan tanpa intimidasi pelapor',
      w: [
        'Merahasiakan tarif maupun estimasi waktu penyelesaian di loket supaya masyarakat menanyakan langsung secara lisan',
        'Menghapus aduan masyarakat bernada kritis di kanal SP4N-LAPOR! agar indeks kepuasan tidak turun',
        'Menjadikan pengawasan internal atasan dan pelatihan pegawai (komponen Manufacturing) sebagai pengganti penanganan pengaduan warga',
        'Memungut biaya administrasi tambahan di luar Perda/PP PNBP resmi untuk mempercepat alur verifikasi',
      ],
      cara: 'UU 25/2009 membedakan 6 komponen Service Delivery (publik) dan 8 komponen Manufacturing (internal). Aduan SP4N-LAPOR! wajib ditindaklanjuti objektif bebas retaliasi.',
    },
    {
      sub: 'Pengelolaan Barang Milik Negara/Daerah (BMN/BMD)',
      q: 'pencatatan Kartu Inventaris Barang (KIB), perubahan status, serta penghapusan aset yang rusak berat atau hilang',
      a: 'Mencatat aset sesuai KIB-nya (A Tanah, B Peralatan/Mesin, C Gedung, D Jalan/Irigasi/Jaringan, E Aset Tetap Lainnya) serta menghapuskan aset rusak berat hanya setelah SK Penghapusan sah dan proses lelang/pemusnahan selesai',
      w: [
        'Menjual langsung aset komputer dinas yang rusak kepada petugas loak tanpa penetapan penghapusan maupun izin pengelola barang',
        'Mencatat seluruh kendaraan dinas beroda empat masuk ke kategori KIB A bersama aset tanah kantor',
        'Menghilangkan daftar barang inventaris yang usang dari pembukuan ruangan agar laporan tahunan terlihat rapi',
        'Meminjamkan kendaraan dinas milik instansi untuk operasional usaha keluarga di luar kepentingan tugas negara',
      ],
      cara: 'KIB diklasifikasi akurat (A=Tanah, B=Mesin/Kendaraan, C=Gedung, D=Jaringan, E=Buku/Koleksi) dan penghapusan BMN/BMD wajib berdasar persetujuan resmi serta berita acara agar bebas temuan BPK.',
    },
    {
      sub: 'Transparansi Informasi Publik (UU KIP 14/2008)',
      q: 'pengelolaan permohonan data publik oleh Pejabat Pengelola Informasi dan Dokumentasi (PPID) beserta kategori informasi yang dikecualikan',
      a: 'Menyediakan Informasi Berkala, Serta-Merta, dan Setiap Saat secara terbuka melalui PPID, serta hanya menutup informasi tertentu apabila lolos Uji Konsekuensi ketat sesuai Pasal 17 UU KIP',
      w: [
        'Menolak seluruh permintaan data anggaran operasional dari masyarakat dengan alasan seluruh dokumen kantor bersifat rahasia',
        'Menetapkan semua dokumen rapat rutin sebagai rahasia negara seumur hidup tanpa dasar Uji Konsekuensi tertulis',
        'Menunda informasi kedaruratan bencana daerah selama sepuluh hari kerja hingga mendapat izin lisan kepala seksi',
        'Menarik biaya konsultasi komersial tinggi di luar biaya salinan wajar sebelum memproses permohonan informasi warga',
      ],
      cara: 'UU KIP menegaskan prinsip keterbukaan sebagai aturan dan kerahasiaan sebagai pengecualian terbatas melalui Uji Konsekuensi tertulis oleh PPID.',
    },
    {
      sub: 'Keamanan & Akses Naskah Dinas (SKKAAD)',
      q: 'klasifikasi keamanan informasi surat dinas rahasia beserta pengendalian hak akses pegawai pada aplikasi persuratan SRIKANDI',
      a: 'Mengelompokkan naskah menurut klasifikasi SKKAAD (Sangat Rahasia, Rahasia, Terbatas, Biasa) serta membatasi akses dokumen terbatas/rahasia hanya kepada pejabat berwenang dengan jejak audit terekam',
      w: [
        'Mengunggah surat berklasifikasi Rahasia ke grup percakapan umum pegawai supaya semua seksi mudah menyimpannya',
        'Membuka hak akses administrator penuh kepada seluruh petugas magang agar verifikasi naskah berjalan lebih cepat',
        'Menggunakan satu kata sandi bersama untuk seluruh akun pengonsep dan penandatangan di ruang tata usaha',
        'Mencetak ulang berkas berkategori Terbatas sebagai kertas coretan nota belanja kantin unit kerja',
      ],
      cara: 'SKKAAD mencegah kebocoran dokumen strategis negara dengan prinsip Need-to-Know, kontrol akses berjenjang, dan pelacakan riwayat baca.',
    },
    {
      sub: 'Tata Naskah Dinas & Jenis Surat',
      q: 'fungsi Telaahan Staf, Berita Acara, dan Surat Edaran dalam tata persuratan pemerintahan',
      a: 'Telaahan Staf menganalisis persoalan untuk saran keputusan pimpinan, Berita Acara mengesahkan peristiwa/serah terima kegiatan, dan Surat Edaran memberi petunjuk pelaksanaan aturan tertentu secara seragam',
      w: [
        'Surat Edaran dapat membatalkan Undang-Undang yang telah disahkan DPR bersama Presiden',
        'Berita Acara hanya dipakai untuk penugasan perjalanan dinas luar negeri pejabat tinggi',
        'Telaahan Staf berisi pengumuman jadwal cuti bersama untuk disebarluaskan kepada warga masyarakat',
        'Instruksi lisan tanpa catatan dianggap memiliki kekuatan arsip resmi setara Berita Acara serah terima aset',
      ],
      cara: 'Mengenali fungsi spesifik tiap naskah dinas mencegah kesalahan penggunaan surat keputusan maupun dokumen pertanggungjawaban.',
    },
    {
      sub: 'Standar Pelayanan Publik (UU 25/2009)',
      q: 'pemanfaatan hasil Survei Kepuasan Masyarakat (SKM) untuk perbaikan berkelanjutan unit pelayanan',
      a: 'Memetakan unsur layanan bernilai terendah, menyusun Rencana Tindak Lanjut (RTL) perbaikan konkret, mengimplementasikan di periode berjalan, serta mempublikasikan laporan SKM kepada publik',
      w: [
        'Memilih hanya responden yang merasa puas agar indeks SKM tahunan selalu meraih predikat Sangat Baik',
        'Menyimpan hasil rekap SKM secara tertutup tanpa menindaklanjuti keluhan waktu tunggu layanan',
        'Menyalahkan masyarakat karena kurang teliti mengisi kuesioner ketika nilai unsur kejelasan petugas rendah',
        'Mengganti instrumen survei wajib Permenpan-RB menjadi komentar tidak terverifikasi di media sosial',
      ],
      cara: 'SKM wajib menghasilkan RTL terukur pada unsur terlemah dan dipublikasikan secara terbuka di area layanan maupun situs resmi.',
    },
  ];
  const c = pick(rng, admCases);
  const opsCtx = pick(rng, [
    'dalam rapat tata kelola internal', 'pada audit rutin kesekretariatan', 'saat pembinaan arsip dan administrasi',
    'dalam penyusunan SOP layanan tahunan', 'pada evaluasi reformasi birokrasi instansi', 'dalam pengendalian administrasi anggaran berjalan',
    'saat pendampingan zona integritas WBK/WBBM', 'dalam penertiban administrasi barang dan persuratan',
  ]);
  const docFocus = pick(rng, [
    'pedoman operasional baku triwulanan', 'daftar periksa kepatuhan hukum layanan', 'berita acara pengendalian mutu kerja',
    'kertas kerja verifikasi internal unit', 'panduan pelayanan terpadu satu pintu',
  ]);
  return makeMcq({
    id: collector.nextId('pppk-adm-gen'),
    kategori: 'TWK',
    moduleSlug: 'pppk-teknis-administrasi',
    subkategori: c.sub,
    pertanyaan: `${admRole} di ${inst} ${opsCtx} menyusun ${docFocus} untuk menata prosedur ${c.q}. Praktik tata kelola birokrasi paling tepat sesuai regulasi adalah …`,
    correct: c.a,
    distractors: c.w,
    intiSoal: `Penerapan standar tata kelola administrasi, layanan publik, atau pengadaan pada ${c.sub}.`,
    caraPahami: c.cara,
    tips: 'Bedakan Nota Dinas (internal) vs Surat Dinas (eksternal), catat KIB sesuai kode A–E, dan patuhi prinsip UU KIP terbuka secara default.',
    rng,
  });
}

export function fillPppkManajerialPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genPppkManajerial(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

export function fillPppkSoskulturPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genPppkSoskultur(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

export function fillPppkWawancaraPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genPppkWawancara(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

export function fillPppkPendidikanPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genPppkPendidikan(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

export function fillPppkKesehatanPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genPppkKesehatan(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

export function fillPppkAdministrasiPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genPppkAdministrasi(collector, rng);
    if (q) collector.tryAdd(q);
  }
}
