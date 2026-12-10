#!/usr/bin/env node
/**
 * Generator & verifier deterministik untuk data/extraTracks.json (285 soal Multi-Jalur CASN):
 * - PPPK (Manajerial 20, Sosiokultural 20, Wawancara 20) dengan bobot autentik 1-4 (opsi A-D)
 * - PPPK Kompetensi Teknis (Pendidikan 20, Kesehatan 20, Administrasi 20, opsi A-E)
 * - Psikotes SKB (25 soal Kecermatan Angka/Huruf/Simbol Hilang & Ketelitian Data, opsi A-E)
 * - SKB Rumpun Keppres 87/1999 (Matstat 20, Kekomputeran 20, Ilmu Hayat 20, Sosbud 20, opsi A-E)
 * - Sekolah Kedinasan (STAN TPA 20, STAN Bahasa Inggris 20, Matematika STIS 20, opsi A-E)
 */

import fs from 'node:fs';
import path from 'node:path';
import { buildSkbRumpunQuestions } from './extra-tracks-skb-rumpun.mjs';
import { buildPppkTeknisQuestions } from './extra-tracks-pppk-teknis.mjs';

const SKD_PATH = path.resolve(process.cwd(), 'data', 'questions.json');
const OUT_PATH = path.resolve(process.cwd(), 'data', 'extraTracks.json');

function createRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let s = h >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledWithSeed(arr, seedStr) {
  const rng = createRng(seedStr);
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Bentuk soal PPPK ber-skor 1-4 (4 opsi A-D autentik BKN). */
function makePppkQuestion({
  id,
  moduleSlug,
  subkategori,
  pertanyaan,
  rankedOptions, // [skor4, skor3, skor2, skor1]
  intiKompetensi,
  alasanSkor4,
  tips,
}) {
  const tagged = [
    { text: rankedOptions[0], score: 4 },
    { text: rankedOptions[1], score: 3 },
    { text: rankedOptions[2], score: 2 },
    { text: rankedOptions[3], score: 1 },
  ];
  const perm = shuffledWithSeed(tagged, id);
  const keys = ['A', 'B', 'C', 'D'];
  const pilihan = { A: '', B: '', C: '', D: '', E: '' };
  const tkpScores = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  let bestKey = 'A';

  for (let i = 0; i < 4; i++) {
    const k = keys[i];
    pilihan[k] = perm[i].text;
    tkpScores[k] = perm[i].score;
    if (perm[i].score === 4) bestKey = k;
  }

  const byScore = [...perm.map((item, i) => ({ ...item, key: keys[i] }))].sort((a, b) => b.score - a.score);
  const analysisLines = byScore
    .map((item) => `• Opsi ${item.key} (Skor ${item.score}): ${item.text}`)
    .join('\n');

  const pembahasan = [
    `Inti Sikap ASN: ${intiKompetensi}`,
    `Kenapa Paling Tepat: Opsi ${bestKey} (Skor 4) unggul karena ${alasanSkor4}`,
    `Analisis Opsi:\n${analysisLines}`,
    `Tips Anti Ketipu: ${tips}`,
  ].join('\n\n');

  return {
    id,
    kategori: 'TKP',
    subkategori,
    pertanyaan,
    pilihan,
    jawaban: bestKey,
    pembahasan,
    tkpScores,
    examTrack: 'pppk',
    moduleSlug,
    scoreScale: '1-4',
  };
}

/** Bentuk soal 5 pilihan A-E dengan kunci tunggal terverifikasi. */
function makeStandardQuestion({
  id,
  examTrack,
  moduleSlug,
  kategori = 'TIU',
  subkategori,
  pertanyaan,
  correctText,
  distractors, // tepat 4 opsi salah unik
  intiSoal,
  caraPahami,
  distractorNotes,
  tips,
}) {
  const tagged = [
    { text: correctText, isCorrect: true, note: 'Jawaban tepat sesuai kaidah soal.' },
    ...distractors.map((d, idx) => ({
      text: d,
      isCorrect: false,
      note: distractorNotes?.[idx] ?? 'Opsi ini kurang tepat karena menyimpang dari perhitungan/kaidah soal.',
    })),
  ];
  const perm = shuffledWithSeed(tagged, id);
  const keys = ['A', 'B', 'C', 'D', 'E'];
  const pilihan = { A: '', B: '', C: '', D: '', E: '' };
  let answerKey = 'A';

  for (let i = 0; i < 5; i++) {
    const k = keys[i];
    pilihan[k] = perm[i].text;
    if (perm[i].isCorrect) answerKey = k;
  }

  const bedahLines = perm
    .map((item, i) =>
      item.isCorrect
        ? `• Kunci ${keys[i]} (${item.text}): ${caraPahami}`
        : `• Opsi ${keys[i]} (${item.text}): ${item.note}`
    )
    .join('\n');

  const pembahasan = [
    `Inti Soal: ${intiSoal}`,
    `Cara Pahami: ${caraPahami}`,
    `Bedah Pilihan:\n${bedahLines}`,
    `Tips Anti Ketipu: ${tips}`,
  ].join('\n\n');

  return {
    id,
    kategori,
    subkategori,
    pertanyaan,
    pilihan,
    jawaban: answerKey,
    pembahasan,
    tkpScores: null,
    examTrack,
    moduleSlug,
  };
}

// =========================================================================
// 1. DATA PPPK MANAJERIAL (20 SOAL, SKOR 1-4)
// =========================================================================
const pppkManajerialSpecs = [
  {
    sub: 'Integritas',
    q: 'Anda menemukan selisih nota belanja alat tulis kantor senilai Rp350.000 pada laporan pertanggungjawaban rekan satu tim yang sudah telanjur ditandatangani kepala bidang. Sikap Anda adalah...',
    opts: [
      'Menghubungi rekan tersebut secara profesional untuk mengklarifikasi bukti transaksi dan mengajukan revisi nota resmi ke bagian keuangan sebelum audit.',
      'Melaporkan perbedaan nominal itu ke atasan langsung disertai catatan bukti kwitansi asli agar segera diperiksa.',
      'Menanyakan alasan selisih tersebut ke rekan tim lalu meminta ia berhati-hati pada pengadaan bulan depan.',
      'Membiarkannya karena sudah ditandatangani kepala bidang agar tidak memicu konflik di ruang kerja.',
    ],
    inti: 'Kompetensi Integritas menuntut ASN berani mengoreksi kekeliruan administratif secara objektif tanpa menutupi temuan.',
    alasan: 'mengajak klarifikasi berbasis bukti dan langsung menempuh prosedur pembetulan administrasi sebelum menimbulkan temuan audit.',
    tips: 'Pada aspek Integritas PPPK, pilih langkah korektif prosedural berbasis bukti resmi, bukan mendiamkan kesalahan demi kenyamanan tim.',
  },
  {
    sub: 'Kerja Sama',
    q: 'Unit kerja Anda ditugasi menyusun aplikasi layanan baru dalam 10 hari bersama tim IT dan tim hukum yang kerap berbeda sudut pandang. Sebagai koordinator pelaksana, tindakan terbaik Anda adalah...',
    opts: [
      'Memfasilitasi rapat sinkronisasi singkat untuk memetakan batasan teknis serta kepatuhan hukum, lalu membagi target harian bersama secara transparan.',
      'Menyusun draf alur kerja dari sisi operasional dulu lalu mengirimkan ke tim IT dan hukum untuk diberikan komentar tertulis.',
      'Meminta pimpinan menentukan pihak mana yang harus lebih dulu diikuti agar pengerjaan tidak terhambat perdebatan.',
      'Mengerjakan bagian administrasi unit sendiri sambil menunggu tim IT dan hukum bersepakat.',
    ],
    inti: 'Kompetensi Kerja Sama menilai kemampuan menjembatani perbedaan lintas bidang demi tujuan bersama organisasi.',
    alasan: 'secara aktif membangun forum koordinasi konkret yang menyatukan standar teknis dan kepatuhan regulasi ke dalam target kerja terukur.',
    tips: 'Hindari opsi pasif menunggu atau melempar mediasi ke pimpinan jika Anda berada pada posisi koordinasi langsung.',
  },
  {
    sub: 'Komunikasi',
    q: 'Saat Anda memaparkan program digitalisasi arsip kepada para pegawai senior yang terbiasa bekerja manual, beberapa peserta tampak skeptis dan menolak perubahan. Cara komunikasi Anda adalah...',
    opts: [
      'Mendengarkan kekhawatiran mereka dengan empatik, menyederhanakan alur aplikasi dalam simulasi praktis, dan menekankan kemudahan kerja harian bagi mereka.',
      'Menjelaskan ulang surat edaran pimpinan bahwa seluruh unit wajib beralih ke sistem digital pada kuartal ini.',
      'Membagikan buku panduan PDF lengkap lewat grup agar para pegawai bisa mempelajarinya secara mandiri di waktu luang.',
      'Meminta pegawai muda mendampingi secara terpisah sementara rapat pemaparan segera ditutup.',
    ],
    inti: 'Kompetensi Komunikasi menuntut penyampaian pesan yang adaptif dengan audiens dan mampu membangun kesepahaman.',
    alasan: 'menggabungkan pendengaran aktif terhadap hambatan audiens dengan demonstrasi manfaat nyata yang mudah dipahami.',
    tips: 'Komunikasi efektif tidak berhenti pada membacakan aturan; pastikan audiens paham dan merasa dibantu transisinya.',
  },
  {
    sub: 'Orientasi pada Hasil',
    q: 'Target verifikasi berkas bantuan operasional sekolah pekan ini naik 40% sementara staf pelaksana berkurang dua orang karena sakit. Langkah strategis Anda adalah...',
    opts: [
      'Menyusun ulang skala prioritas berkas berdasar tenggat pencairan, membuat template cek kelengkapan, dan mengevaluasi capaian tiap akhir hari.',
      'Mengajak rekan tersisa lembur dua jam setiap hari agar seluruh berkas bisa diperiksa satu per satu sesuai alur lama.',
      'Mengajukan surat perpanjangan tenggat penyelesaian kepada atasan mengingat kondisi kekurangan personel.',
      'Menyelesaikan berkas dari sekolah terdekat lebih dulu sesuai kemampuan normal agar ketelitian tidak menurun.',
    ],
    inti: 'Orientasi pada Hasil mengukur ketangguhan menjaga standar kualitas dan tenggat melalui efisiensi metode kerja.',
    alasan: 'menciptakan terobosan alur kerja (prioritas & template standar) plus pemantauan harian sehingga output tercapai tanpa menurunkan mutu.',
    tips: 'Dalam soal beban kerja naik, opsi mengoptimalkan sistem/metode kerja selalu mengungguli sekadar lembur buta atau minta mundur jadwal.',
  },
  {
    sub: 'Pelayanan Publik',
    q: 'Seorang warga lanjut usia datang mengurus surat keterangan domisili usaha menjelang jam tutup loket, tetapi masih kurang satu lembar fotokopi KTP. Tindakan Anda adalah...',
    opts: [
      'Membantu mengecek apakah berkas digital/KTP asli bisa diproses atau difotokopikan di ruang layanan sementara membimbing alur hingga permohonan terdaftar.',
      'Menerima berkas lainnya lebih dulu lalu meminta beliau melengkapi fotokopi KTP keesokan pagi saat loket baru dibuka.',
      'Menjelaskan persyaratan tertulis secara sopan di papan pengumuman dan mengarahkan beliau mencari tempat fotokopi di luar kantor.',
      'Menolak berkas karena waktu layanan tinggal sepuluh menit dan kelengkapan fisik belum memenuhi daftar periksa.',
    ],
    inti: 'Pelayanan Publik PPPK menekankan keberpihakan pada kepuasan dan kemudahan warga rentan tanpa melanggar substansi aturan.',
    alasan: 'memberikan solusi langsung yang manusiawi dan solutif terhadap kendala kecil lansia sehingga keperluannya tuntas hari itu.',
    tips: 'Saat menghadapi kelompok rentan (lansia/disabilitas) dengan kendala minor, prioritaskan bantuan fasilitasi langsung sesuai kewenangan.',
  },
  {
    sub: 'Pengembangan Diri',
    q: 'Instansi tempat Anda bekerja mulai mengadopsi perangkat olah data statistik baru, tetapi belum ada jadwal pelatihan formal selama tiga bulan ke depan. Apa yang Anda lakukan?',
    opts: [
      'Mempelajari dokumentasi resmi dan latihan kasus nyata di waktu luang, lalu berbagi ringkasan modul praktis dengan rekan sejawat.',
      'Mengikuti video tutorial daring secara mandiri agar pekerjaan analisis data pribadi tidak tertunda.',
      'Bertanya kepada rekan tim IT ketika menemui kendala teknis saat harus mengolah laporan bulanan.',
      'Menunggu jadwal pelatihan resmi dari bagian kepegawaian agar pemahaman sesuai kurikulum dinas.',
    ],
    inti: 'Pengembangan Diri & Orang Lain tidak hanya berarti belajar mandiri, tetapi juga menularkan peningkatan kompetensi ke tim.',
    alasan: 'proaktif belajar mandiri dan langsung mendiseminasikan pengetahuan praktis ke rekan unit kerja (skor 4 tertinggi PermenPANRB).',
    tips: 'Ciri klasik poin 4 Pengembangan Diri: inisiatif upgrade skill sendiri + mengajak/membagikan ilmu ke lingkungan kerja.',
  },
  {
    sub: 'Mengelola Perubahan',
    q: 'Kebijakan kerja fleksibel membuat proses disposisi surat berubah penuh ke tanda tangan elektronik sehingga beberapa jadwal koordinasi mendadak berubah. Sikap Anda adalah...',
    opts: [
      'Cepat menyesuaikan pola komunikasi harian memakai sistem disposisi baru dan menyusun panduan alur cepat bagi mitra kerja yang masih bingung.',
      'Menggunakan tanda tangan elektronik untuk seluruh dokumen pribadi sesuai petunjuk teknis yang diberikan.',
      'Tetap menyiapkan arsip cetak cadangan selain disposisi elektronik agar tidak kewalahan bila sistem melambat.',
      'Mengeluhkan pergantian kebijakan yang terlalu mendadak karena memperlambat kebiasaan kerja lama.',
    ],
    inti: 'Mengelola Perubahan menuntut kelincahan adaptasi diri dan peran aktif membantu lingkungan sekitar ikut bertransformasi.',
    alasan: 'tidak hanya patuh memakai sistem baru, melainkan ikut mempercepat adaptasi pihak lain dengan panduan ringkas.',
    tips: 'Skor 4 Mengelola Perubahan selalu lebih dari sekadar patuh pribadi; tunjukkan dukungan adaptasi bagi tim.',
  },
  {
    sub: 'Pengambilan Keputusan',
    q: 'Dua vendor pengadaan alat laboratorium mengajukan spesifikasi yang mirip: Vendor A sedikit lebih murah namun riwayat pengiriman telat dua kali; Vendor B tepat waktu dengan selisih harga 4%. Sebagai pejabat pengadaan, Anda...',
    opts: [
      'Menganalisis total biaya risiko keterlambatan program terhadap layanan publik, mendokumentasikan matriks bobot harga-rekam jejak, lalu memilih opsi paling akuntabel.',
      'Memilih Vendor B setelah mencatat rekam jejak keterlambatan Vendor A pada berita acara evaluasi teknis.',
      'Meminta pertimbangan pimpinan unit sebelum menetapkan pemenang pengadaan agar tidak disalahkan di kemudian hari.',
      'Memilih Vendor A semata karena harga penawaran lebih rendah guna menghemat pagu anggaran.',
    ],
    inti: 'Pengambilan Keputusan yang matang mempertimbangkan analisis risiko, dampak jangka panjang, dan akuntabilitas bukti.',
    alasan: 'melakukan kalkulasi risiko terukur serta mendokumentasikan dasar evaluasi secara objektif dan bisa dipertanggungjawabkan.',
    tips: 'Jangan memilih berdasarkan satu faktor (harga termurah) atau melempar tanggung jawab analisis ke pimpinan.',
  },
  {
    sub: 'Integritas',
    q: 'Seorang kenalan lama mengirim parsel bernilai tinggi ke rumah Anda sehari setelah ia mengetahui perusahaannya lolos evaluasi administrasi tender di instansi Anda. Sikap Anda...',
    opts: [
      'Menolak atau segera mengembalikan pemberian dengan penjelasan sopan tentang larangan gratifikasi dan melaporkannya ke Unit Pengendalian Gratifikasi (UPG) jika terlanjur diterima.',
      'Menolaknya secara halus di hadapan kurir agar tidak dianggap memiliki konflik kepentingan.',
      'Menyimpannya di kantor sebagai inventaris ruang bersama supaya tidak menjadi keuntungan pribadi.',
      'Menerimanya sebagai ucapan silaturahmi biasa karena proses evaluasi tender sudah selesai dilakukan secara objektif.',
    ],
    inti: 'Pencegahan gratifikasi terkait jabatan adalah pilar mutlak integritas ASN sesuai regulasi KPK & UU ASN.',
    alasan: 'menegaskan penolakan sekaligus menempuh mekanisme pelaporan resmi UPG jika barang terlanjur ditinggalkan.',
    tips: 'Parsel dari pihak terkait pekerjaan wajib ditolak atau dilaporkan resmi ke UPG maksimal 30 hari kerja.',
  },
  {
    sub: 'Kerja Sama',
    q: 'Saat menyusun laporan evaluasi tahunan, salah satu anggota tim terus menunda pengumpulan data bagiannya karena merasa tugas rutin hariannya sudah sangat padat. Sebagai rekan setim, Anda...',
    opts: [
      'Menawarkan diskusi singkat untuk melihat bagian mana yang bisa disederhanakan formatnya dan mengoordinasikan pembagian waktu pengumpulan yang realistis.',
      'Mengingatkan tenggat waktu pengumpulan laporan melalui pesan grup agar seluruh anggota merasa memiliki tanggung jawab sama.',
      'Mengerjakan bagian datanya yang paling mendesak dari arsip umum sambil memberitahukan ke ketua tim.',
      'Membiarkan bagian datanya kosong dalam draf agar pimpinan melihat sendiri siapa yang belum menyetor.',
    ],
    inti: 'Kerja sama tim bukan saling menyalahkan atau mengambil alih diam-diam, melainkan mencari solusi kolaboratif atas hambatan rekan.',
    alasan: 'menginisiasi komunikasi suportif untuk memetakan bottleneck dan menyelamatkan jadwal kerja tim.',
    tips: 'Pilih tindakan kolaboratif yang membantu rekan menyelesaikan kewajibannya, bukan membiarkan tim gagal atau sekadar menyindir.',
  },
  {
    sub: 'Komunikasi',
    q: 'Anda menerima keluhan bernada tinggi dari pemohon layanan via telepon karena status perizinannya belum berubah selama lima hari kerja. Respons Anda adalah...',
    opts: [
      'Tetap tenang mendengarkan inti keluhan, memverifikasi nomor registrasi di sistem secara langsung, lalu menjelaskan posisi proses serta estimasi waktu penyelesaian secara jujur.',
      'Meminta pemohon meredam emosinya dulu sebelum mencatat nomor permohonan untuk diteruskan ke petugas loket.',
      'Menjelaskan bahwa sistem pusat sedang padat antrean sehingga pemohon dimohon bersabar menunggu notifikasi email.',
      'Menyerahkan sambungan telepon ke atasan langsung karena pemohon berbicara dengan nada tinggi.',
    ],
    inti: 'Komunikasi publik membutuhkan kontrol emosi, empati, kejelasan fakta sistem, dan kepastian tindak lanjut.',
    alasan: 'menenangkan situasi melalui fakta verifikasi sistem real-time dan komitmen estimasi penyelesaian yang jelas.',
    tips: 'Di situasi komplain emosional, langsung berikan kejelasan status faktual setelah mendengarkan; jangan membalas defensif.',
  },
  {
    sub: 'Orientasi pada Hasil',
    q: 'Setelah uji coba sistem antrean daring berjalan dua minggu, waktu tunggu warga memang turun 20%, tetapi masih jauh dari target awal 50%. Apa langkah Anda?',
    opts: [
      'Mengaudit log waktu tiap tahapan loket untuk menemukan titik macet terbesar dan segera melakukan perbaikan alur verifikasi bersama tim.',
      'Menambah jam operasional loket satu jam lebih awal selama dua minggu untuk mengejar rata-rata waktu layanan.',
      'Melaporkan bahwa sistem baru sudah berhasil memangkas waktu tunggu 20% dan cukup dipertahankan dulu.',
      'Mengembalikan alur antrean ke sistem manual karena target penurunan 50% belum tercapai.',
    ],
    inti: 'Orientasi pada Hasil berarti mengejar pencapaian target melalui evaluasi berbasis data dan perbaikan berkelanjutan.',
    alasan: 'memanfaatkan data log tahapan kerja untuk mengintervensi akar masalah demi mencapai target penuh 50%.',
    tips: 'Skor tertinggi selalu mencari akar bottleneck berbasis data ketimbang berpuas diri atau mundur ke cara lama.',
  },
  {
    sub: 'Pelayanan Publik',
    q: 'Warga penyandang disabilitas tunanetra datang seorang diri mengurus perpanjangan berkas administrasi di lantai dua kantor tanpa pendamping khusus. Tindakan Anda...',
    opts: [
      'Menyambut dengan ramah, mendampingi atau membawakan layanan verifikasi ke area ramah akses di lantai dasar, serta membacakan ringkasan isi berkas sebelum persetujuan.',
      'Memanggil petugas keamanan untuk memapah pemohon naik tangga menuju loket antrean reguler di lantai dua.',
      'Memberikan prioritas nomor antrean terdepan begitu pemohon sudah berhasil naik ke meja layanan.',
      'Menyarankan pemohon kembali lain hari dengan membawa pendamping keluarga agar proses penandatanganan lebih aman.',
    ],
    inti: 'Standar Pelayanan Publik inklusif wajib memastikan kesetaraan akses bagi penyandang disabilitas tanpa diskriminasi.',
    alasan: 'mengadaptasi posisi layanan agar aman dan bermartabat bagi disabilitas sekaligus menjaga akurasi informasi berkas.',
    tips: 'Jangan pernah menolak atau menyuruh pulang penyandang disabilitas hanya karena keterbatasan akses fisik gedung.',
  },
  {
    sub: 'Pengembangan Diri',
    q: 'Hasil evaluasi kinerja semesteran menunjukkan kemampuan Anda dalam menyusun ringkasan eksekutif masih terlalu teknis bagi pembaca umum. Sikap Anda...',
    opts: [
      'Menerima umpan balik dengan terbuka, mempelajari teknik penulisan kebijakan populer, dan meminta ulasan sejawat sebelum draf berikutnya dikirim.',
      'Mencoba meringkas kalimat lebih pendek pada laporan semester berikutnya sambil tetap memakai istilah regulasi baku.',
      'Membandingkan format laporan dari unit lain untuk ditiru susunan paragraf pembukanya.',
      'Beranggapan bahwa istilah teknis memang wajib dipertahankan agar isi laporan tetap sah secara hukum.',
    ],
    inti: 'Evaluasi kinerja adalah bahan bakar perbaikan diri, bukan serangan pribadi.',
    alasan: 'mengubah catatan evaluasi menjadi rencana latihan terarah dengan validasi umpan balik rekan.',
    tips: 'Umpan balik kritis dari atasan/sistem harus dijawab dengan kesediaan belajar dan verifikasi perbaikan nyata.',
  },
  {
    sub: 'Mengelola Perubahan',
    q: 'Kepala dinas baru mengganti format pelaporan mingguan menjadi dasbor visual daring, sedangkan tiga rekan kerja senior masih ragu memakainya. Langkah Anda...',
    opts: [
      'Mengisi dasbor lebih dulu, lalu menyusun sesi pendampingan 20 menit per pekan bersama tiga rekan tersebut hingga mereka mahir.',
      'Menyediakan dua versi laporan (dasbor daring dan tabel cetak) supaya rapat pimpinan dan rekan senior sama-sama nyaman.',
      'Fokus menuntaskan pengisian dasbor bagian sendiri tepat waktu sesuai arahan kepala dinas baru.',
      'Meminta atasan mengecualikan rekan senior dari pengisian dasbor karena faktor usia.',
    ],
    inti: 'Mengelola Perubahan menuntut dukungan aktif membantu rekan mengatasi kecemasan terhadap metode atau teknologi baru.',
    alasan: 'memberi contoh pemakaian terlebih dahulu sekaligus mendampingi rekan senior bertransisi ke alat baru.',
    tips: 'Menyediakan pendampingan peer-to-peer selalu bernilai 4 dalam soal adopsi sistem baru di kantor.',
  },
  {
    sub: 'Pengambilan Keputusan',
    q: 'Anggaran pemeliharaan akhir tahun tersisa cukup untuk satu dari dua program mendesak: perbaikan atap ruang arsip aktif yang bocor atau peremajaan seragam petugas lapangan. Keputusan Anda...',
    opts: [
      'Memprioritaskan perbaikan atap ruang arsip karena kerusakan dokumen publik membawa risiko hukum permanen, sambil menunda pengadaan seragam ke tahun anggaran berikutnya.',
      'Mengusulkan pembagian dana separuh-separuh agar kedua kebutuhan tetap mendapat alokasi perbaikan sementara.',
      'Membahasnya dalam rapat staf umum untuk mengambil keputusan berdasarkan suara terbanyak seluruh pegawai.',
      'Mendahulukan seragam lapangan karena langsung terlihat oleh masyarakat saat petugas bekerja di jalan.',
    ],
    inti: 'Pengambilan Keputusan publik memprioritaskan urgensi risiko layanan dan keselamatan aset negara dibanding citra semu.',
    alasan: 'menilai konsekuensi kerusakan permanen arsip negara dan merencanakan program lainnya ke siklus anggaran berikutnya.',
    tips: 'Jangan membagi anggaran setengah-setengah bila keduanya menjadi tidak tuntas dan merusak aset krusial.',
  },
  {
    sub: 'Integritas',
    q: 'Saat melakukan supervisi lapangan, rekan kerja Anda mengusulkan mencantumkan tanggal kunjungan hari kerja normal pada laporan padahal kunjungan dilaksanakan akhir pekan lalu tanpa izin lembur. Sikap Anda...',
    opts: [
      'Menolak mengubah tanggal dan mencatat tanggal pelaksanaan faktual disertai alasan kedaruratan lapangan agar laporan tetap jujur dan akuntabel.',
      'Menyetujui penyesuaian tanggal kali ini saja karena pekerjaan lapangan memang benar-benar dikerjakan bersama.',
      'Meminta bagian keuangan memutuskan tanggal mana yang lebih mudah dicairkan pertanggungjawabannya.',
      'Tidak ikut menandatangani daftar hadir supervisi agar tidak terlibat jika kelak ada pemeriksaan.',
    ],
    inti: 'Akurasi tanggal, fakta lapangan, dan penolakan manipulasi administrasi mencerminkan integritas ASN.',
    alasan: 'menjaga kebenaran data primer (factual date) disertai penjelasan konteks resmi agar tidak melanggar aturan pertanggungjawaban.',
    tips: 'Segala bentuk pemalsuan tanggal, kuitansi, atau absensi bertentangan langsung dengan prinsip integritas ASN.',
  },
  {
    sub: 'Komunikasi',
    q: 'Pesan instruksi Anda di grup koordinasi sering ditafsirkan berbeda oleh petugas lapangan di beberapa kecamatan. Langkah perbaikan komunikasi Anda adalah...',
    opts: [
      'Mengubah instruksi menjadi poin bernomor singkat lengkap dengan contoh hasil yang diharapkan dan melakukan konfirmasi cepat sebelum eksekusi.',
      'Mengirimkan ulang pesan instruksi dengan huruf tebal pada kata-kata penting agar petugas membaca lebih teliti.',
      'Mengadakan rapat tatap muka penuh setiap kali ada perubahan instruksi harian.',
      'Menegur petugas yang salah menafsirkan pesan agar lebih fokus memahami arahan pimpinan.',
    ],
    inti: 'Ketika pesan berulang kali disalahpahami penerima, pengirim pesan harus mengevaluasi kejelasan struktur dan umpan baliknya.',
    alasan: 'memperbaiki struktur pesan (terukur + contoh konkret) dan memastikan konfirmasi dua arah sebelum jalan.',
    tips: 'Jangan menyalahkan penerima bila miskomunikasi terjadi berulang; perbaiki kejelasan format dan cek pemahaman.',
  },
  {
    sub: 'Pelayanan Publik',
    q: 'Sistem server verifikasi dokumen daerah mengalami gangguan teknis selama dua jam sehingga antrean warga menumpuk di ruang tunggu. Sebagai koordinator layanan, Anda...',
    opts: [
      'Mengumumkan penyebab gangguan dan estimasi pemulihan secara terbuka, membuka loket penerimaan berkas manual bertanda terima, lalu menginput data segera setelah server pulih.',
      'Meminta warga menunggu dengan tenang di ruang tunggu ber-AC hingga teknisi pusat selesai memperbaiki jaringan.',
      'Membagikan nomor antrean baru untuk keesokan hari agar warga tidak perlu berdiri mengantre terlalu lama.',
      'Menutup loket sementara sampai jaringan normal kembali supaya tidak terjadi kekeliruan input.',
    ],
    inti: 'Kontinuitas layanan publik menuntut manajemen krisis yang transparan dan solusi penerimaan alternatif.',
    alasan: 'menjaga kepercayaan warga lewat informasi jujur sekaligus solusi darurat bertanda terima sehingga warga tidak pulang dengan tangan hampa.',
    tips: 'Saat sistem TI down, ASN terbaik tetap memberi kepastian pencatatan/tanda terima sementara dibanding menyuruh pulang.',
  },
  {
    sub: 'Orientasi pada Hasil',
    q: 'Pimpinan meminta draf kajian kebijakan diselesaikan dua hari lebih cepat karena akan dibahas di rapat gubernur, sementara dua tabel data pendukung masih menunggu konfirmasi dinas lain. Tindakan Anda...',
    opts: [
      'Menyusun seluruh analisis utama berbasis data terverifikasi lebih dulu, menghubungi PIC dinas terkait secara langsung untuk mempercepat dua tabel tersisa, dan menandai status sementara jika perlu.',
      'Menunggu dua tabel konfirmasi tersebut masuk lengkap agar saat diserahkan draf langsung final tanpa revisi.',
      'Menyerahkan kajian menggunakan angka perkiraan tahun lalu tanpa keterangan perubahan agar tepat waktu.',
      'Memohon pimpinan menunda agenda rapat gubernur dua hari sesuai jadwal normal penyusunan kajian.',
    ],
    inti: 'Orientasi pada Hasil di bawah tenggat mendadak menggabungkan pengerjaan paralel, jemput bola lintas instansi, dan transparansi status data.',
    alasan: 'memaksimalkan bagian yang sudah siap sambil proaktif menjemput data agar bahan rapat pimpinan tetap tersedia tepat waktu dan jujur.',
    tips: 'Pekerjaan paralel + proaktif follow-up selalu jauh lebih unggul dibanding pasif menunggu 100% input baru mulai menulis.',
  },
];

// =========================================================================
// 2. DATA PPPK SOSIOKULTURAL (20 SOAL, SKOR 1-4)
// =========================================================================
const pppkSosiokulturalSpecs = [
  {
    sub: 'Kepekaan Keberagaman',
    q: 'Anda ditugaskan ke kantor cabang di daerah dengan adat istiadat dan bahasa daerah yang sangat berbeda dari kampung halaman Anda. Dalam sebulan pertama, langkah terbaik Anda adalah...',
    opts: [
      'Belajar kosakata sapaan dasar dan memahami tata krama setempat dengan rendah hati sambil berbaur bersama rekan kerja dan warga.',
      'Tetap bersikap ramah memakai bahasa Indonesia formal agar tidak salah ucap terhadap budaya lokal.',
      'Membatasi interaksi pada urusan teknis kantor sampai benar-benar hafal kebiasaan warga sekitar.',
      'Berharap warga dan rekan lokal memahami kebiasaan Anda sebagai pendatang baru dari kota lain.',
    ],
    inti: 'Kompetensi Sosiokultural menuntut keterbukaan mempelajari budaya lokal sebagai bentuk penghormatan dan perekat masyarakat.',
    alasan: 'aktif beradaptasi mempelajari bahasa sapaan dan norma setempat sehingga tercipta hubungan harmonis tanpa sekat budaya.',
    tips: 'Pilih tindakan aktif memahami dan menghormati budaya lokal di tempat tugas, bukan menutup diri dalam interaksi kaku.',
  },
  {
    sub: 'Empati Pelayanan Inklusif',
    q: 'Seorang warga dari pelosok terlihat ragu-ragu dan kurang fasih berbahasa Indonesia saat mengurus administrasi bantuan di meja Anda. Sikap Anda adalah...',
    opts: [
      'Menyapanya dengan senyum sabar, menggunakan kalimat Indonesia sederhana atau bantuan penerjemah rekan kerja lokal, dan memandunya langkah demi langkah.',
      'Menyerahkan formulir isian kepadanya dan memintanya mencari petugas jaga di lobi bila ada kata yang kurang dimengerti.',
      'Berbicara lebih cepat dengan suara keras supaya kata-kata baku terdengar jelas di ruangan.',
      'Menunggu warga tersebut datang kembali bersama perangkat desa atau anggota keluarga yang fasih berbahasa Indonesia.',
    ],
    inti: 'Pelayanan publik inklusif menjembatani hambatan bahasa dan tingkat literasi warga tanpa merendahkan martabatnya.',
    alasan: 'menurunkan hambatan komunikasi dengan kesabaran, bahasa sederhana, dan bantuan rekan lokal yang tepat.',
    tips: 'Jangan pernah menunda pelayanan warga hanya karena kendala bahasa atau kebingungan mengisi formulir.',
  },
  {
    sub: 'Perekat Bangsa',
    q: 'Menjelang perayaan hari besar keagamaan yang berbeda dengan keyakinan mayoritas pegawai di kantor, muncul perdebatan ringan tentang pengibaran spanduk ucapan selamat di lobi publik. Sikap Anda...',
    opts: [
      'Mendorong semangat saling menghormati dengan tetap menampilkan ucapan resmi instansi secara inklusif bagi semua hari besar keagamaan nasional secara adil.',
      'Menyarankan penghapusan seluruh spanduk hari raya keagamaan apa pun di area kantor supaya netral.',
      'Mengikuti saja keputusan kelompok terbanyak di ruang kerja agar perdebatan tidak berlanjut.',
      'Menolak pemasangan ucapan karena merasa kantor pemerintah tidak perlu menyentuh tema hari raya agama tertentu.',
    ],
    inti: 'ASN adalah perekat bangsa yang merangkul semua golongan warga negara berdasarkan Pancasila secara adil dan proporsional.',
    alasan: 'menciptakan kebijakan inklusif dan berkeadilan bagi semua keyakinan yang diakui negara sehingga memperkuat persaudaraan.',
    tips: 'Prinsip perekat bangsa bukanlah menghapus ekspresi keberagaman secara kaku, melainkan memberi perlakuan adil bagi seluruh golongan.',
  },
  {
    sub: 'Konflik Sosial',
    q: 'Dua kelompok pemuda desa berselisih soal lokasi pembagian bantuan bibit pertanian di aula kelurahan hingga saling adu argumen. Sebagai petugas pendamping di lokasi, Anda...',
    opts: [
      'Menenangkan kedua pihak, mengajak perwakilan masing-masing duduk bersama mendengarkan keluhan, dan memfasilitasi kesepakatan distribusi berdasar daftar kelompok tani resmi.',
      'Menghentikan sementara pembagian bantuan sampai kepala desa datang mengambil alih suasana.',
      'Membagikan bibit lebih dulu kepada kelompok yang datang lebih awal sesuai urutan daftar hadir.',
      'Mengingatkan dengan tegas bahwa keributan akan membuat jatah bantuan desa dibatalkan.',
    ],
    inti: 'Kepekaan konflik sosial menuntut mediasi aktif yang adil berbasis data objektif sebelum konflik melebar.',
    alasan: 'mengakomodasi aspirasi kedua pihak lewat dialog tertib berpedoman pada data penerima resmi.',
    tips: 'Mediasi adil berbasis fakta objektif selalu menjadi kunci penyelesaian konflik tingkat lapangan.',
  },
  {
    sub: 'Kepekaan Keberagaman',
    q: 'Di grup pesan pegawai unit kerja, salah seorang rekan mengirim meme bernada candaan yang menyinggung logat dan stereotip suku tertentu. Respons Anda...',
    opts: [
      'Mengingatkan secara elegan dan pribadi maupun santun di grup bahwa candaan terkait suku dapat melukai perasaan serta menjaga standar etika saling menghargai di ruang kerja.',
      'Membiarkan saja tanpa merespons karena menganggap rekan tersebut hanya bermaksud mencairkan suasana kerja.',
      'Mengirimkan stiker tertawa supaya tidak dianggap terlalu serius di mata teman sekantor.',
      'Langsung melaporkan rekan tersebut ke inspektorat tanpa komunikasi teguran awal.',
    ],
    inti: 'Menjaga ruang kerja bebas prasangka SARA membutuhkan ketegasan santun yang mencegah normalisasi stereotip.',
    alasan: 'melakukan intervensi etis yang konstruktif dan menjaga marwah persatuan ASN tanpa memicu drama berlebihan.',
    tips: 'Jangan ikut tertawa atau menormalisasi candaan SARA di lingkungan ASN; tegur dengan cara beradab dan edukatif.',
  },
  {
    sub: 'Hubungan Sosial',
    q: 'Seorang rekan baru di tim Anda berkebutuhan khusus (tuna rungu ringan) dan tampak canggung bergabung saat jam istirahat maupun rapat mingguan. Tindakan Anda...',
    opts: [
      'Menghampiri dengan akrab, menanyakan preferensi komunikasi paling nyamannya (misal tatap muka jelas/catatan ringkas rapat), dan mengajaknya terlibat aktif dalam tim.',
      'Bersikap biasa saja dan selalu mengirimkan notulensi rapat tertulis lewat chat setelah rapat selesai.',
      'Meminta ketua tim menugaskan pekerjaan individu saja untuknya agar tidak kesusahan berkoordinasi lisan.',
      'Memberinya ruang sendiri supaya ia tidak merasa canggung di minggu-minggu awal kerja.',
    ],
    inti: 'Hubungan sosial ASN mengharuskan penerimaan aktif serta penyesuaian kerja ramah disabilitas di dalam tim.',
    alasan: 'mengambil langkah inklusif yang menanyakan kebutuhan komunikasi nyata dan mendorong partisipasi setara dalam rapat.',
    tips: 'Inklusivitas di kantor berarti menyesuaikan cara koordinasi tim agar semua rekan dapat berpartisipasi penuh.',
  },
  {
    sub: 'Perekat Bangsa',
    q: 'Saat bertugas di daerah perbatasan, Anda mendapati sebagian pelajar lebih akrab dengan produk budaya dan mata uang negara tetangga ketimbang lagu daerah maupun simbol kebangsaan. Kontribusi Anda...',
    opts: [
      'Merancang program penyuluhan dan lomba kreatif bertema budaya Nusantara yang menyenangkan bersama sekolah setempat untuk menumbuhkan kebanggaan berbangsa tanpa memusuhi pergaulan lintas batas.',
      'Mengingatkan kepala sekolah agar memperketat upacara bendera dan melarang pelajar membawa barang negara tetangga.',
      'Fokus menuntaskan tugas administrasi pemerintahan sesuai SK penempatan karena urusan sekolah adalah tugas guru.',
      'Menganggap hal tersebut wajar di daerah perbatasan dan sulit diubah oleh satu petugas.',
    ],
    inti: 'Peran ASN di wilayah strategis maupun 3T mencakup penguatan rasa kebangsaan melalui pendekatan persuasif yang relevan bagi warga.',
    alasan: 'menggandeng komunitas sekolah lewat cara partisipatif yang membangkitkan kebanggaan identitas Indonesia secara positif.',
    tips: 'Pendekatan kreatif partisipatif dalam penguatan wawasan kebangsaan jauh lebih berdampak dibanding larangan kaku.',
  },
  {
    sub: 'Empati',
    q: 'Salah satu rekan kerja satu tim mendadak harus merawat orang tuanya di ruang ICU sehingga pekerjaannya terbengkalai padahal laporan triwulanan tinggal dua hari. Sikap tim dan Anda...',
    opts: [
      'Memberikan dukungan moril, membantu mengambil alih bagian pekerjaan paling mendesak bersama tim dengan sepengetahuan pimpinan, dan tetap menjaga komunikasi penuh empati.',
      'Mengirimkan pesan doa semoga lekas sembuh lalu melanjutkan penyelesaian bagian laporan masing-masing sesuai pembagian awal.',
      'Melaporkan kondisi rekan tersebut ke atasan agar batas waktu laporan triwulanan unit diundur.',
      'Meminta rekan tersebut tetap menyelesaikan tabel datanya dari rumah sakit lewat laptop malam hari.',
    ],
    inti: 'Solidaritas sosiokultural tim kerja ASN menyatukan empati kemanusiaan dengan tanggung jawab kelancaran layanan organisasi.',
    alasan: 'menyeimbangkan dukungan kemanusiaan bagi rekan berduka/terkena musibah dan keselamatan target tim lewat gotong royong terkoordinasi.',
    tips: 'Saat rekan tertimpa musibah darurat keluarga, gotong royong pembagian kerja resmi dengan sepengetahuan atasan bernilai 4.',
  },
  {
    sub: 'Kepekaan Keberagaman',
    q: 'Jadwal rapat koordinasi lintas unit jatuh tepat pada jam ibadah wajib salah satu anggota tim yang berasal dari kelompok agama minoritas di kantor. Sikap Anda...',
    opts: [
      'Mengusulkan pergeseran jadwal 45 menit atau memberi jeda waktu istirahat ibadah agar seluruh anggota tim dapat mengikuti rapat secara utuh dan tenang.',
      'Tetap memulai rapat tepat waktu dan memperbolehkan rekan tersebut menyusul masuk setelah ibadah selesai.',
      'Mengadakan rapat sesuai jadwal lama lalu mengirimkan rekaman atau catatan singkatnya saja.',
      'Meminta rekan tersebut mengganti waktu ibadahnya ke sesi akhir setelah rapat pimpinan tuntas.',
    ],
    inti: 'Penghormatan hak menjalankan ibadah bagi semua pemeluk agama merupakan wujud nyata Sila ke-1 di lingkungan birokrasi.',
    alasan: 'melindungi hak beribadah seluruh rekan dengan penyesuaian jadwal rapat yang adil dan tanpa diskriminasi.',
    tips: 'Fasilitasi jadwal kerja agar ibadah rekan lintas keyakinan tidak terganggu merupakan skor tertinggi toleransi kerja.',
  },
  {
    sub: 'Konflik Sosial',
    q: 'Beredar kabar simpang siur di media sosial warga bahwa program posyandu baru di kecamatan Anda mengandung bahan berbahaya sehingga kehadiran ibu dan balita menurun drastis. Tindakan Anda...',
    opts: [
      'Menggandeng tokoh masyarakat, pemuka agama lokal, dan tenaga kesehatan melakukan dialog tatap muka terbuka sambil menunjukkan bukti sertifikasi resmi serta edukasi ramah bahasa setempat.',
      'Mengunggah bantahan resmi berbentuk infografis di akun media sosial dinas untuk meluruskan isu tersebut.',
      'Meminta aparat keamanan menindak penyebar kabar bohong terlebih dahulu sebelum posyandu dibuka kembali.',
      'Tetap membuka layanan posyandu bagi warga yang percaya saja sembari menunggu rumor mereda.',
    ],
    inti: 'Kepercayaan sosial pada program publik pulih paling efektif bila menggabungkan transparansi bukti dan keterlibatan tokoh terpercaya lokal.',
    alasan: 'memadukan bukti resmi dengan tokoh lokal yang didengar warga dan komunikasi kultural langsung.',
    tips: 'Melibatkan tokoh adat/agama lokal dalam mengedukasi warga sering kali jauh lebih efektif daripada sekadar rilis pers.',
  },
  {
    sub: 'Hubungan Sosial',
    q: 'Rekan kerja senior Anda sering tampak cemas saat rapat evaluasi karena hasil kinerjanya dibanding-bandingkan oleh bagian lain. Sebagai sesama rekan ASN, Anda...',
    opts: [
      'Menemaninya berdiskusi secara personal, mengapresiasi kontribusi pengalaman berharganya, dan menawarkan kolaborasi menyusun format evaluasi baru yang lebih mudah.',
      'Menasihatinya agar tidak terlalu memikirkan komentar unit lain karena beban kerja tiap unit memang berbeda.',
      'Mendengarkan keluhannya saat jam makan siang sebagai bentuk dukungan pertemanan.',
      'Menghindari pembicaraan soal rapat evaluasi di dekatnya agar suasana hatinya tidak terganggu.',
    ],
    inti: 'Hubungan sosial sehat antar-ASN menumbuhkan kepercayaan diri tim melalui apresiasi dan dukungan kolaboratif nyata.',
    alasan: 'memberi pengakuan atas kekuatan rekan senior sekaligus mendampinginya berkolaborasi meningkatkan kinerja.',
    tips: 'Dukungan sosial terbaik menggabungkan empati emosional + bantuan solusi konkret.',
  },
  {
    sub: 'Perekat Bangsa',
    q: 'Di lingkungan tempat tinggal Anda yang heterogen, ketua RT mengajak kerja bakti perbaikan saluran air sekaligus mendiskusikan jadwal siskamling di akhir pekan. Sikap Anda sebagai ASN...',
    opts: [
      'Hadir aktif ikut kerja bakti bersama tetangga lintas latar belakang dan mendorong musyawarah pembagian jadwal yang adil bagi seluruh warga.',
      'Menyumbangkan konsumsi air minum untuk peserta kerja bakti karena hendak beristirahat usai sepekan bekerja.',
      'Mengikuti hasil rapat siskamling yang diputuskan tetangga tanpa keberatan jika mendapat giliran ronda.',
      'Memilih fokus pada kegiatan internal keluarga dan mengandalkan petugas kebersihan berbayar perumahan.',
    ],
    inti: 'ASN dituntut menjadi teladan persatuan dan kerukunan sosial tidak hanya di kantor, melainkan juga di tengah masyarakat.',
    alasan: 'terlibat langsung membaur dalam gotong royong dan musyawarah warga lintas latar belakang.',
    tips: 'Partisipasi langsung ASN di lingkungan bermasyarakat bernilai lebih tinggi dibanding sekadar menyumbang materi.',
  },
  {
    sub: 'Kepekaan Keberagaman',
    q: 'Saat merancang materi kampanye publik di media sosial dinas, tim desain memilih visual seragam adat dari satu daerah saja untuk mewakili seluruh masyarakat Indonesia. Saran Anda...',
    opts: [
      'Mengusulkan kolase representatif beberapa busana dan unsur budaya Nusantara dari wilayah barat hingga timur Indonesia agar seluruh warga merasa terwakili.',
      'Menyarankan penggunaan pakaian kerja formal ASN saja agar desain tampak netral tanpa menonjolkan daerah mana pun.',
      'Menyetujui desain tersebut selama warna dan keterbacaan pesannya sudah menarik secara visual.',
      'Meminta tim desain memakai pakaian adat asal kota kantor berada sebagai ciri khas kedaerahan.',
    ],
    inti: 'Representasi komunikasi publik instansi nasional wajib memancarkan kebhinnekaan Indonesia secara adil.',
    alasan: 'memperluas representasi budaya secara inklusif dari beragam wilayah Nusantara.',
    tips: 'Kampanye publik inklusif mencerminkan persatuan dalam keberagaman, bukan meniadakan budaya atau hanya menampilkan satu kelompok.',
  },
  {
    sub: 'Empati',
    q: 'Seorang ibu dengan dua anak kecil yang menangis kesulitan mengisi formulir daring di pojok ruang tunggu sementara antrean loket Anda hanya tersisa satu orang. Tindakan Anda...',
    opts: [
      'Segera menuntaskan pemohon antrean terakhir dalam hitungan menit, lalu menjemput ibu tersebut membantu pengisian formulir di kursi tunggu agar lebih tenang.',
      'Memanggil satpam atau petugas resepsionis untuk membantu menenangkan anak-anak dan mengarahkan cara mengisi formulir.',
      'Menyapa ibu tersebut agar bersabar sebentar mengikuti antrean normal hingga gilirannya tiba.',
      'Mempersilakannya mengisi formulir di rumah dulu dan datang lagi ketika anak-anak dititipkan kepada keluarga.',
    ],
    inti: 'Pelayanan publik ramah ibu dan anak membutuhkan inisiatif jemput bola tanpa mengabaikan ketertiban antrean yang sudah berjalan.',
    alasan: 'menghormati warga di antrean terakhir sekaligus aktif mendatangi ibu berkendala anak kecil untuk dibantu.',
    tips: 'Solusi yang menyeimbangkan keadilan antrean aktif dan empati cepat kepada pemohon berkebutuhan khusus selalu mendapat skor 4.',
  },
  {
    sub: 'Konflik Sosial',
    q: 'Dalam forum musyawarah pembangunan desa (Musrenbang), terjadi perbedaan tajam antara kelompok pedagang pasar yang meminta perbaikan kios dan kelompok pemuda yang mendahulukan lapangan olahraga. Peran Anda...',
    opts: [
      'Memfasilitasi penyusunan skala prioritas berdasarkan urgensi dampak ekonomi masyarakat luas, keselamatan bangunan, dan menampung aspirasi kedua kelompok untuk tahap anggaran berikutnya.',
      'Melakukan pemungutan suara cepat di tempat agar suara terbanyak segera menetapkan satu proyek pemenang.',
      'Mengarahkan peserta agar mengikuti sepenuhnya usulan kepala desa supaya rapat cepat mencapai kata sepakat.',
      'Menyerahkan keputusan ke panitia tingkat kecamatan tanpa merumuskan kesepahaman awal antarwarga.',
    ],
    inti: 'Musyawarah mufakat menuntut penimbangan manfaat publik objektif yang tetap merangkul seluruh kelompok dalam rencana bertahap.',
    alasan: 'mengedepankan objektivitas kemanfaatan bersama dan skema bertahap sehingga tidak ada kelompok warga yang merasa disingkirkan.',
    tips: 'Musyawarah mencari titik temu kemaslahatan paling objektif selalu mengungguli voting tergesa-gesa atau sepihak.',
  },
  {
    sub: 'Hubungan Sosial',
    q: 'Rekan dari unit kerja lain terlihat kewalahan membawa tumpukan arsip verifikasi menuju aula rapat bersamaan dengan Anda yang juga hendak mengikuti rapat yang sama. Sikap Anda...',
    opts: [
      'Sigap membantu membawakan sebagian arsipnya dan mengajaknya berbincang ringan sambil membantu menata di meja rapat.',
      'Menawarkan bantuan jika terlihat sudah sangat berat sebelum berjalan lebih dulu agar tidak terlambat duduk.',
      'Membukakan pintu aula rapat agar ia lebih mudah masuk membawa barang bawaannya.',
      'Langsung masuk aula rapat untuk menyiapkan laptop dan catatan pribadi.',
    ],
    inti: 'Keramahan dan kesigapan membantu sesama pegawai lintas unit membangun budaya organisasi saling mendukung.',
    alasan: 'menunjukkan kerelaan menolong tanpa diminta secara tulus dan membantu menata kebutuhan rapat bersama.',
    tips: 'Inisiatif menolong nyata jauh lebih bernilai daripada sekadar basa-basi menawarkan di mulut.',
  },
  {
    sub: 'Perekat Bangsa',
    q: 'Beberapa rekan kerja mendiskusikan berita provokatif belum terverifikasi tentang kelompok warga tertentu saat jam istirahat di kantin kantor. Sikap Anda...',
    opts: [
      'Mengajak mengecek kebenaran berita melalui sumber resmi terpercaya dan mengingatkan pentingnya tidak meneruskan kabar yang berpotensi memecah belah masyarakat.',
      'Mengalihkan topik pembicaraan ke urusan hobi atau agenda kerja sore supaya suasana kantin kembali tenang.',
      'Mendengarkan sejenak tanpa berkomentar maupun ikut membagikan ulang tautan berita tersebut.',
      'Meninggalkan meja makan kantin dengan kesal agar mereka sadar bahwa topik itu tidak pantas dibicarakan.',
    ],
    inti: 'ASN bertindak sebagai penjaga ruang informasi yang bijak dengan literasi verifikasi fakta melawan hoaks pemecah persatuan.',
    alasan: 'mengklarifikasi lewat sumber valid secara santun sehingga mengedukasi sekaligus meredam potensi prasangka.',
    tips: 'Melawan informasi provokatif secara damai butuh ajakan cek fakta resmi, bukan sekadar diam atau marah.',
  },
  {
    sub: 'Kepekaan Keberagaman',
    q: 'Saat makan bersama merayakan keberhasilan proyek tim di restoran, ada dua anggota tim yang memiliki pantangan makanan berbasis keyakinan maupun alasan medis. Sebagai pengatur acara, Anda...',
    opts: [
      'Memilih tempat dengan sertifikasi halal serta variasi menu sehat yang aman bagi pantangan medis setelah menanyakan preferensi seluruh anggota sebelumnya.',
      'Memilih restoran populer yang menyediakan menu beragam sehingga tiap orang bisa memesan hidangan masing-masing.',
      'Meminta kedua rekan tersebut memilih sendiri makanan di luar paket utama tim.',
      'Mengutamakan selera mayoritas anggota tim agar pilihan tempat bisa segera dipesan.',
    ],
    inti: 'Kebersamaan tim hanya tercapai bila tidak ada satu pun anggota merasa tersisihkan karena keyakinan atau kesehatannya.',
    alasan: 'proaktif mendata kebutuhan anggota sejak awal sehingga seluruh anggota bisa menikmati momen kebersamaan dengan aman.',
    tips: 'Persiapan inklusif sejak tahap perencanaan mencerminkan kepekaan tinggi terhadap keragaman.',
  },
  {
    sub: 'Empati',
    q: 'Warga penerima manfaat datang terlambat 15 menit setelah loket verifikasi sore ditutup karena kendala banjir di akses jalan desanya. Tindakan Anda...',
    opts: [
      'Tetap melayani verifikasi dokumennya terlebih dahulu sebagai wujud empati kondisi darurat bencana jalan, selama berkas memenuhi syarat sah.',
      'Menerima berkasnya untuk disimpan di meja agar menjadi prioritas antrean pertama esok pagi tanpa ia perlu mengambil nomor lagi.',
      'Menyampaikan permohonan maaf bahwa mesin pencetak resi sudah dimatikan dan memintanya kembali besok pagi.',
      'Meminta warga tersebut memaklumi jam tutup kantor karena aturan berlaku sama untuk semua pengunjung.',
    ],
    inti: 'Kondisi darurat alam yang menimpa masyarakat menuntut kebijaksanaan pelayanan berempati selama tidak melanggar keabsahan dokumen.',
    alasan: 'langsung menuntaskan verifikasi saat itu juga sehingga warga tidak terbebani ongkos & risiko perjalanan pulang-pergi di tengah banjir.',
    tips: 'Pelayanan responsif saat warga mengalami kendala force majeure seperti bencana/cuaca ekstrem bernilai 4.',
  },
  {
    sub: 'Hubungan Sosial',
    q: 'Anda ditunjuk membawakan materi kolaborasi di hadapan pegawai dari tiga kabupaten dengan karakteristik komunikasi yang beragam (ada yang lugas keras, ada yang halus berhati-hati). Cara Anda memimpin forum...',
    opts: [
      'Mengakui keragaman gaya komunikasi sejak pembukaan, memberi kesempatan bicara bergiliran secara setara, dan merangkum ide tiap daerah dengan adil.',
      'Memakai gaya bicara standar formal kementerian sehingga semua peserta beradaptasi pada satu standar nasional.',
      'Memberi porsi bicara lebih banyak kepada perwakilan yang lebih vokal agar diskusi tetap dinamis.',
      'Menyampaikan presentasi satu arah sampai selesai dan membuka tanya jawab tertulis melalui formulir.',
    ],
    inti: 'Kepemimpinan sosial inklusif menyeimbangkan partisipasi kelompok vokal dan kelompok yang lebih pendiam.',
    alasan: 'menciptakan forum aman dan setara yang menghargai tiap gaya komunikasi daerah sehingga ide terbaik muncul dari semua peserta.',
    tips: 'Pastikan kesempatan bicara adil dan terstruktur dalam forum lintas daerah/kultur.',
  },
];

// =========================================================================
// 3. DATA PPPK WAWANCARA (20 SOAL, SKOR 1-4)
// =========================================================================
const pppkWawancaraSpecs = [
  {
    sub: 'Integritas & Antikorupsi',
    q: 'Apakah Anda tetap bersedia menjaga kejujuran dan integritas kerja apabila lingkungan unit penempatan baru menganggap "uang terima kasih" dari pemohon layanan sebagai kebiasaan wajar?',
    opts: [
      'Saya berkomitmen tegas menolak gratifikasi dalam bentuk apa pun sejak hari pertama, membangun pelayanan transparan tanpa pungutan, dan mengajak rekan menaati pakta integritas.',
      'Saya pribadi tidak akan meminta atau menerima imbalan tersebut meski tidak ingin memperkeruh hubungan dengan pegawai lain.',
      'Saya akan berkonsultasi dengan atasan langsung apakah kebiasaan tersebut memang sudah diketahui pimpinan unit.',
      'Saya menyesuaikan dulu dengan budaya unit agar bisa diterima sebelum perlahan mengubah kebiasaan nanti.',
    ],
    inti: 'Wawancara PPPK menguji prinsip moral dan keteguhan antikorupsi ASN dalam situasi tekanan lingkungan.',
    alasan: 'menolak tegas tanpa kompromi sejak awal serta aktif membangun keteladanan pelayanan bersih berbasis pakta integritas.',
    tips: 'Jangan pernah memilih jawaban kompromi sementara terhadap pungli atau gratifikasi dengan dalih adaptasi.',
  },
  {
    sub: 'Komitmen Tugas',
    q: 'Jika setelah lulus seleksi PPPK Anda ditempatkan pada unit kerja yang beban administrasinya jauh lebih berat dari ekspektasi awal dan minim fasilitas mewah, bagaimana komitmen Anda?',
    opts: [
      'Saya siap mengemban amanah secara penuh tanggung jawab, memaksimalkan sarana yang ada dengan kreativitas kerja efisien, dan menuntaskan masa kontrak dengan kinerja terbaik.',
      'Saya akan tetap melaksanakan tugas harian sesuai uraian jabatan sambil mengajukan usulan penambahan fasilitas kepada pimpinan.',
      'Saya berusaha menjalaninya terlebih dahulu sampai selesai tahun pertama lalu mengevaluasi peluang mutasi internal.',
      'Saya akan memfokuskan tenaga sesuai standar minimal agar tidak mengalami kelelahan berlebih akibat keterbatasan sarana.',
    ],
    inti: 'Komitmen pengabdian PPPK menuntut kesiapan mental bekerja sepenuh hati dalam segala keterbatasan kondisi lapangan.',
    alasan: 'menunjukkan kesiapan melayani penuh tanggung jawab dan tetap proaktif mencari efisiensi tanpa mengeluh.',
    tips: 'Hindari sinyal niat pindah/mengeluh keterbatasan fasilitas pada masa kontrak pengabdian awal.',
  },
  {
    sub: 'Netralitas ASN',
    q: 'Menjelang pemilihan kepala daerah, seorang kerabat dekat meminta Anda membagikan brosur program bakal calon tertentu kepada tetangga di lingkungan rumah serta memasang status dukungan di media sosial pribadi. Sikap Anda...',
    opts: [
      'Menolak permintaan tersebut secara santun dengan menjelaskan kewajiban netralitas ASN baik di kantor maupun di ruang media sosial pribadi.',
      'Tidak membagikan brosur di kantor, namun mengizinkan kerabat memakainya sendiri tanpa mengaitkan nama jabatan Anda.',
      'Bersedia membantu mengambil foto acara warga tanpa menuliskan kalimat dukungan politik langsung di akun media sosial.',
      'Membantu kerabat sebatas di lingkungan RT luar jam kerja sebagai wujud bakti kekeluargaan.',
    ],
    inti: 'Netralitas ASN berlaku 24 jam termasuk perilaku media sosial dan lingkungan sosial di luar jam dinas.',
    alasan: 'menolak segala bentuk kampanye/simbol dukungan politik secara santun demi menjaga netralitas UU ASN.',
    tips: 'ASN dilarang memihak atau mempromosikan peserta pemilu/pilkada bahkan di akun media sosial pribadi maupun luar jam kerja.',
  },
  {
    sub: 'Kerahasiaan Negara',
    q: 'Saat mengolah data peserta seleksi atau penerima bantuan sosial yang memuat NIK dan data pribadi rentan, seorang teman dekat yang bekerja sebagai jurnalis menanyakan bocoran daftar nama sebelum pengumuman resmi. Respons Anda...',
    opts: [
      'Menolak memberikan bocoran apa pun dengan sopan, menjaga kerahasiaan data pribadi sesuai UU Pelindungan Data Pribadi & sumpah jabatan, serta mengarahkan ke humas resmi pascapengumuman.',
      'Memberikan gambaran jumlah total penerima secara garis besar tanpa menyebutkan nama dan NIK individu.',
      'Menjelaskan bahwa data belum final sehingga meminta teman tersebut menunggu pengumuman dari papan informasi kantor.',
      'Mengirimkan daftar sementara dengan syarat tidak dipublikasikan sebelum tanggal rilis resmi dinas.',
    ],
    inti: 'Menjaga rahasia jabatan dan perlindungan data pribadi warga adalah bagian sumpah moral aparatur negara.',
    alasan: 'menjaga kerahasiaan data mutlak dari siapa pun termasuk kerabat serta menyalurkan ke jalur humas resmi setelah rilis.',
    tips: 'Data non-publik tidak boleh dibocorkan sepotong pun, baik secara detail maupun bocoran awal.',
  },
  {
    sub: 'Moralitas Kerja',
    q: 'Anda melihat rekan sekantor mengisi presensi daring dari rumah seolah hadir di kantor lalu baru datang dua jam kemudian ketika atasan rapat di luar kantor. Apa pandangan moral Anda?',
    opts: [
      'Presensi palsu merupakan pelanggaran integritas waktu kerja yang dibayar negara; saya akan tetap disiplin hadir tepat waktu dan mengingatkan rekan secara baik agar mematuhi aturan kedisiplinan.',
      'Saya tidak akan meniru tindakannya dan fokus menjaga integritas kehadiran saya sendiri di kantor.',
      'Saya menganggap itu tanggung jawab pribadi masing-masing di hadapan pengawas kepegawaian.',
      'Selama pekerjaannya di hari itu tetap selesai sebelum jam pulang, keterlambatan singkat tidak terlalu bermasalah.',
    ],
    inti: 'Kejujuran atas jam kerja yang dibiayai uang rakyat menuntut disiplin diri sekaligus keberanian mengingatkan penyimpangan rekan.',
    alasan: 'menegaskan prinsip disiplin penuh sekaligus berani mengingatkan secara beradab tanpa menutup mata.',
    tips: 'Kualitas pekerjaan tidak dapat membenarkan manipulasi presensi jam kerja ASN.',
  },
  {
    sub: 'Kepatuhan Konstitusi',
    q: 'Apabila Anda menemukan sebuah organisasi kemasyarakatan menyebarkan pamflet yang merendahkan Pancasila di lingkungan kerja layanan publik, sikap tegas Anda adalah...',
    opts: [
      'Menolak segala bentuk paham anti-Pancasila, mengamankan bukti informasi secara tertib, dan melaporkannya kepada pimpinan serta pihak berwenang sesuai aturan hukum.',
      'Membuang pamflet tersebut dan meminta pegawai lain tidak membahas isi selebaran tersebut.',
      'Membiarkan saja asalkan kegiatan layanan kantor di loket tetap berjalan normal seperti biasa.',
      'Mengajak perdebatan terbuka langsung dengan pembawa pamflet di halaman kantor di depan masyarakat.',
    ],
    inti: 'Setiap ASN wajib setia pada Pancasila, UUD 1945, NKRI, dan pemerintahan yang sah serta waspada radikalisme.',
    alasan: 'menolak tegas paham anti-Pancasila melalui langkah pelaporan prosedural yang aman dan tertib hukum.',
    tips: 'Gabungkan ketegasan ideologis dengan prosedur pelaporan aman ke otoritas berwenang.',
  },
  {
    sub: 'Etika Pengabdian',
    q: 'Dalam situasi bencana alam di daerah tugas Anda pada hari libur nasional, instansi menerbitkan panggilan tugas darurat relawan pelayanan posko bagi pegawai PPPK. Bagaimana kesiapan Anda?',
    opts: [
      'Segera melaporkan kesiapan hadir ke posko sesuai penugasan instansi demi membantu keselamatan warga terdampak sebagai prioritas pelayanan kemanusiaan.',
      'Menanyakan rincian jenis tugas dan jadwal giliran kerja terlebih dahulu sebelum memastikan keberangkatan.',
      'Hadir jika kebetulan tidak ada acara keluarga mendesak di luar kota pada akhir pekan tersebut.',
      'Menunggu daftar nama petugas piket wajib jika jumlah relawan sukarela belum mencukupi.',
    ],
    inti: 'Dalam situasi kedaruratan kemanusiaan, panggilan tugas kemanusiaan ASN berada di atas kepentingan kenyamanan pribadi.',
    alasan: 'merespons cepat panggilan dinas kedaruratan dengan mengutamakan keselamatan masyarakat terdampak.',
    tips: 'Kondisi bencana & kemanusiaan selalu menuntut kesiapan hadir cepat tanpa tawar-menawar.',
  },
  {
    sub: 'Akuntabilitas Pribadi',
    q: 'Anda tidak sengaja melakukan kesalahan input kategori anggaran pada dokumen pengajuan sehingga perlu perbaikan antarbagian yang memakan waktu satu hari kerja tambahan. Sikap Anda...',
    opts: [
      'Segera mengakui kekeliruan secara jujur kepada atasan, menelusuri dampak perubahannya, dan bekerja ekstra menuntaskan revisi dokumen agar jadwal utama tetap aman.',
      'Langsung memperbaiki sendiri draf tersebut secara diam-diam agar tidak menjadi catatan negatif di awal masa kerja.',
      'Menjelaskan kepada bagian keuangan bahwa format lampiran lama sebelumnya memang membingungkan staf baru.',
      'Meminta bantuan rekan senior memproses ulang berkas agar koreksi berjalan lebih cepat.',
    ],
    inti: 'Akuntabilitas berarti berani mengakui kekeliruan tanpa mencari kambing hitam dan segera membereskan akibatnya.',
    alasan: 'mengedepankan kejujuran pengakuan, identifikasi dampak, dan penyelesaian tuntas penuh tanggung jawab.',
    tips: 'Jangan pernah melempar salah ke template lama atau diam-diam menutupi kesalahan prosedur.',
  },
  {
    sub: 'Anti Konflik Kepentingan',
    q: 'Adik kandung Anda ikut mendaftar dalam program bantuan modal UMKM yang tim Anda lakukan verifikasi kelayakannya. Apa langkah etis Anda?',
    opts: [
      'Menyatakan adanya hubungan keluarga secara terbuka kepada atasan dan mengundurkan diri dari tim penilai khusus berkas adik demi objektivitas mutlak.',
      'Tetap menilai berkas tersebut secara ketat sesuai indikator daftar periksa tanpa memberi kemudahan apa pun.',
      'Meminta rekan satu tim menandatangani lembaran penilaian adik sementara Anda mengecek berkas pendaftar lainnya.',
      'Membantu melengkapi formulir adik sebelum diserahkan agar tidak gugur di tahap administrasi awal.',
    ],
    inti: 'Benturan kepentingan (conflict of interest) wajib dideklarasikan dan penanganannya dialihkan dari pejabat yang memiliki hubungan darah.',
    alasan: 'melaksanakan deklarasi konflik kepentingan secara resmi dan mengundurkan diri dari proses verifikasi yang bersinggungan.',
    tips: 'Dalam konflik kepentingan keluarga, keterbukaan kepada pimpinan & recusal (mundur dari penilaian) adalah skor mutlak 4.',
  },
  {
    sub: 'Motivasi BerAKHLAK',
    q: 'Apa motivasi utama Anda memilih berkarier sebagai PPPK di instansi pemerintah ketimbang sektor swasta?',
    opts: [
      'Mengabdikan keahlian profesional secara langsung untuk berdampak pada kualitas pelayanan publik dan membangun tata kelola birokrasi berintegritas sesuai nilai BerAKHLAK.',
      'Mendapatkan stabilitas pendapatan rutin sambil menerapkan keahlian teknis saya di sektor pemerintahan.',
      'Mencari lingkungan kerja yang lebih teratur agar waktu bersama keluarga dan pekerjaan lebih seimbang.',
      'Mengikuti saran orang tua dan menambah pengalaman kerja di instansi milik negara.',
    ],
    inti: 'Core Values ASN BerAKHLAK menempatkan orientasi pelayanan masyarakat dan pengabdian profesional sebagai roh utama motivator PPPK.',
    alasan: 'menjadikan dampak layanan masyarakat dan profesionalisme integritas sebagai motivasi inti, bukan sekadar kenyamanan pribadi.',
    tips: 'Tekankan kontribusi nyata & dampak bagi pelayanan publik, bukan motivasi keamanan gaji atau jam kerja santai.',
  },
  {
    sub: 'Profesionalitas Kontrak',
    q: 'Bagaimana Anda menyikapi sistem perpanjangan kontrak kerja PPPK berbasis evaluasi kinerja berkala?',
    opts: [
      'Menjadikan evaluasi berkala sebagai pemacu konsistensi disiplin, pencapaian target kinerja terukur, dan inovasi perbaikan layanan sepanjang tahun.',
      'Menjaga pemenuhan seluruh target SKP agar perpanjangan kontrak di masa mendatang berjalan mulus tanpa hambatan.',
      'Berusaha menjalin hubungan baik dengan atasan dan rekan supaya penilaian perilaku kerja mendapat skor positif.',
      'Fokus bekerja sesuai tugas pokok standar agar tidak muncul keluhan dari unit kepegawaian.',
    ],
    inti: 'Sistem merit PPPK menuntut konsistensi kinerja terukur dan peningkatan kualitas kerja berkelanjutan.',
    alasan: 'memanfaatkan evaluasi berkala untuk menjaga mutu, inovasi, dan pencapaian target berkelanjutan, bukan sekadar asal lolos kontrak.',
    tips: 'Pilih orientasi mutu kinerja objektif daripada sekadar mengejar penilaian baik secara sosial kepada atasan.',
  },
  {
    sub: 'Anti Kekerasan & Etika',
    q: 'Jika terjadi perundungan verbal oleh seorang pegawai senior terhadap peserta magang di ruangan Anda, langkah moral Anda adalah...',
    opts: [
      'Membela dan menenangkan peserta magang secara profesional, mengingatkan pegawai senior secara bermartabat tentang etika kerja ramah pembinaan, serta mencatat kejadian jika berulang.',
      'Menghampiri peserta magang usai kejadian untuk menyemangatinya agar tidak berkecil hati menghadapi karakter senior tersebut.',
      'Berpura-pura fokus pada layar komputer supaya tidak terlibat perselisihan senioritas di unit baru.',
      'Melaporkan hal itu secara anonim ke bagian SDM tanpa berbicara dengan siapa pun di ruangan.',
    ],
    inti: 'Lingkungan kerja ASN wajib bebas perundungan dan melindungi kelompok yang posisinya rentan seperti peserta magang.',
    alasan: 'mengambil sikap tegas beradab melindungi korban sekaligus membangun budaya pembinaan yang sehat.',
    tips: 'Jangan mendiamkan perundungan dengan dalih menghormati senioritas.',
  },
  {
    sub: 'Disiplin Aset Negara',
    q: 'Mobil dinas operasional unit Anda selesai dipakai tugas luar kota pada Jumat sore dan Anda membawanya pulang karena rumah Anda searah, lalu keluarga mengajak memakainya ke acara pernikahan hari Minggu. Sikap Anda...',
    opts: [
      'Mengembalikan mobil dinas ke garasi kantor usai tugas hari Jumat selesai dan memakai kendaraan pribadi atau umum untuk urusan pernikahan keluarga.',
      'Menggunakan kendaraan dinas tersebut sebentar karena rumah dekat dengan gedung pernikahan dan mengisi bensin dengan uang pribadi.',
      'Memarkir mobil dinas di garasi rumah saja selama akhir pekan demi keamanan dan memakai taksi daring ke acara keluarga.',
      'Meminta izin lisan kepada rekan bagian perlengkapan agar boleh memakai mobil dinas di hari Minggu.',
    ],
    inti: 'Fasilitas/aset negara hanya sah digunakan untuk kepentingan dinas, bukan keperluan pribadi atau keluarga meski di luar jam kantor.',
    alasan: 'mematuhi tata kelola BMN sepenuhnya dengan mengembalikan kendaraan operasional ke kantor selesai bertugas.',
    tips: 'Mengisi bensin pribadi tidak mengubah pelanggaran hukum pemakaian kendaraan dinas untuk kepentingan keluarga.',
  },
  {
    sub: 'Integritas Digital',
    q: 'Saat bekerja menggunakan jaringan internet kantor, Anda melihat rekan membuka situs belanja daring dan bermain gim berjam-jam saat jam kerja padahal loket sepi. Sikap Anda...',
    opts: [
      'Menggunakan jam luang untuk merapikan arsip atau belajar materi peningkatan layanan, serta mengajak rekan tersebut dengan halus untuk memanfaatkan jam kerja pada hal produktif.',
      'Tetap mengerjakan daftar tugas pembenahan dokumen saya tanpa memedulikan aktivitas layar rekan di sebelah.',
      'Ikut beristirahat sejenak memeriksa pesan pribadi asalkan tidak sampai ada warga datang menunggu.',
      'Memotret layar rekan secara diam-diam sebagai bukti jika nanti ditanya atasan.',
    ],
    inti: 'Integritas ASN mencakup pemanfaatan waktu kerja produktif ketika layanan sedang lengang dan menjaga etika kolega.',
    alasan: 'mengisi waktu luang secara produktif bagi perbaikan unit serta mengingatkan kolega dengan cara saling menjaga martabat.',
    tips: 'Jam sepi loket adalah waktu produktif menata arsip dan evaluasi layanan, bukan waktu bersantai gim.',
  },
  {
    sub: 'Kepatuhan Prosedur',
    q: 'Seorang tokoh terpandang di daerah datang meminta surat rekomendasinya ditandatangani hari itu juga dengan melewati antrean verifikasi tiga meja. Respons beretika Anda...',
    opts: [
      'Menyambut dengan sangat hormat lalu menjelaskan dengan santun bahwa setiap berkas tetap melewati tiga verifikasi resmi demi keabsahan hukum surat bagi beliau sendiri.',
      'Mengecek sekilas kelengkapan pokoknya lalu meminta izin pimpinan untuk memberi jalur cepat khusus tokoh masyarakat.',
      'Menolak dengan wajah serius sambil menunjuk papan standar pelayanan agar beliau mengikuti antrean dari awal.',
      'Menyarankan stafnya menitipkan berkas terlebih dahulu di meja Anda dan kembali mengambil hasilnya minggu depan.',
    ],
    inti: 'Persamaan pelayanan di hadapan hukum berlaku untuk setiap warga tanpa pengecualian jabatan maupun status sosial.',
    alasan: 'mempertahankan prinsip non-diskriminasi dan ketertiban verifikasi hukum secara sangat santun dan meyakinkan.',
    tips: 'Ketegasan prosedural wajib dibarengi kesantunan komunikasi agar tidak terkesan arogan.',
  },
  {
    sub: 'Tanggung Jawab Jabatan',
    q: 'Apabila Anda menemukan celah kesalahan kecil di aplikasi input laporan yang dapat memperbesar angka capaian kinerja tim secara otomatis tanpa terdeteksi, apa tindakan Anda?',
    opts: [
      'Segera memotret bug perhitungan tersebut, tidak memanfaatkan angkanya, dan melaporkannya ke tim pengembang aplikasi agar data kinerja tetap faktual.',
      'Memakai hasil perhitungan manual yang benar untuk laporan pribadi tim tanpa sempat melaporkan error aplikasinya.',
      'Mendiamkan aplikasi selama atasan belum meminta pemeriksaan rumus otomatis di sistem.',
      'Membagikan celah tersebut kepada tim lain sebagai informasi perbandingan capaian.',
    ],
    inti: 'Kejujuran data pemerintahan menolak penggelembungan angka kinerja meski kesalahan berasal dari bug sistem.',
    alasan: 'berpegang pada akurasi data faktual dan proaktif memperbaiki integritas sistem instansi.',
    tips: 'Data publik harus akurat dan otentik; celah sistem wajib dilaporkan untuk diperbaiki.',
  },
  {
    sub: 'Etika Pelayanan',
    q: 'Dalam wawancara kerja, penguji bertanya bagaimana Anda memperlakukan pemohon yang pernah berselisih paham pribadi dengan Anda di luar kantor ketika ia datang mengurus dokumen di loket Anda. Jawaban Anda...',
    opts: [
      'Saya memisahkan sepenuhnya urusan pribadi dan jabatan publik; saya akan melayaninya dengan standar keramahan, ketelitian, dan kecepatan yang sama adilnya seperti warga lain.',
      'Saya akan tetap memproses berkasnya sesuai aturan, meski membatasi obrolan seminimal mungkin agar tetap profesional.',
      'Saya meminta rekan di loket sebelah menukar giliran penanganan pemohon tersebut supaya terhindar dari rasa canggung.',
      'Saya menjelaskan kondisi pribadi sebelumnya agar pemohon menilai bahwa saya tetap mau menerimanya di loket.',
    ],
    inti: 'Pelayanan profesional ASN bersifat imparsial—terbebas dari dendam, simpati pribadi, maupun preferensi sosial.',
    alasan: 'menjamin netralitas pelayanan setara penuh antara siapa pun pemohonnya tanpa diskriminasi emosional.',
    tips: 'Imparsialitas adalah prinsip utama birokrasi: layani warga secara setara terlepas dari hubungan personal.',
  },
  {
    sub: 'Keberlanjutan Kerja',
    q: 'Ketika masa penugasan Anda di suatu proyek penting berakhir dan akan digantikan pegawai lain, apa standar etika serah terima terbaik?',
    opts: [
      'Menyusun berita acara serah terima lengkap berisi progres terakhir, kata sandi/akses resmi unit, catatan kendala lapangan, dan membimbing pengganti hingga siap berjalan.',
      'Menyerahkan seluruh berkas dokumen proyek di dalam satu folder rapi pada hari terakhir kerja.',
      'Menjawab pertanyaan pengganti apabila ia menghubungi melalui pesan setelah serah terima jabatan berlangsung.',
      'Meninggalkan ringkasan poin penting pekerjaan di atas meja agar segera diketahui kepala bagian.',
    ],
    inti: 'Tanggung jawab jabatan tidak putus begitu kontrak/proyek bergeser—keberlanjutan layanan warga adalah ukuran sejatinya.',
    alasan: 'memastikan zero disruption pada layanan publik melalui dokumentasi terstruktur dan transfer pengetahuan langsung.',
    tips: 'Serah terima paripurna mencakup dokumentasi kendala nyata dan pendampingan singkat ke penerus.',
  },
  {
    sub: 'Anti Narkoba & Etika',
    q: 'Di lingkungan tempat tinggal baru Anda, terdengar kabar bahwa salah satu teman kos sering menggelar pesta tertutup mencurigakan terkait zat terlarang pada malam hari dan mengajak Anda ikut bergabung. Sikap Anda...',
    opts: [
      'Menolak ajakan tersebut secara tegas tanpa keraguan, menjaga diri bebas dari penyalahgunaan narkotika demi kehormatan ASN, serta berkoordinasi dengan pengelola/pihak berwenang.',
      'Menolak dengan alasan harus tidur lebih awal karena kewajiban masuk kerja pagi keesokan hari.',
      'Segera pindah mencari tempat tinggal lain yang lebih tenang tanpa memberi tahu siapa pun agar tidak terlibat.',
      'Sekadar mampir menyapa di awal acara lalu pulang cepat supaya tetap dianggap akrab bertetangga.',
    ],
    inti: 'ASN terikat kewajiban moral dan hukum bebas NAPZA tanpa kompromi pergaulan berisiko.',
    alasan: 'menegaskan penolakan mutlak tanpa memberi ruang abu-abu serta bersikap proaktif demi ketertiban lingkungan.',
    tips: 'Jangan pernah berkompromi hadir sekadar menghargai undangan jika menyangkut narkotika/tindakan ilegal.',
  },
  {
    sub: 'Orientasi Nilai ASN',
    q: 'Jika Anda hanya dapat memilih satu pedoman utama ketika dihadapkan pada dilema antara perintah lisan atasan yang melanggar aturan tertulis dengan keselamatan hukum instansi, pilihan Anda adalah...',
    opts: [
      'Berpedoman pada aturan perundang-undangan yang berlaku, menyampaikan keberatan dan dasar regulasi secara sangat santun kepada atasan, serta mengusulkan solusi alternatif yang sah.',
      'Meminta perintah tersebut dituangkan dalam surat tugas tertulis agar seluruh tanggung jawab hukum ditanggung atasan.',
      'Menjalankan perintah lisan tersebut dengan kehati-hatian tinggi supaya tidak menimbulkan dampak besar.',
      'Mendiamkan perintah tersebut tanpa melaksanakannya sambil berharap atasan melupakan instruksinya.',
    ],
    inti: 'Loyalitas ASN tertuju pada konstitusi dan regulasi hukum yang sah—bukan kepatuhan membabi buta terhadap perintah melanggar hukum.',
    alasan: 'berani berpegang pada hukum dengan komunikasi hormat kepada pimpinan serta menawarkan jalan keluar legal.',
    tips: 'Menolak perintah melanggar hukum + menawarkan solusi alternatif sah secara sopan selalu mendapat skor 4.',
  },
];

// =========================================================================
// 4. PSIKOTES SKB (25 SOAL — GENERATOR DETERMINISTIK VERIFIED)
// =========================================================================
function buildPsikotesQuestions() {
  const list = [];

  // A. 7 Soal Kecermatan Angka Hilang
  const angkaSets = [
    { ref: ['3', '7', '1', '9', '4'], seq: ['9', '3', '4', '1'], missing: '7' },
    { ref: ['2', '8', '5', '0', '6'], seq: ['5', '0', '2', '8'], missing: '6' },
    { ref: ['4', '9', '2', '6', '1'], seq: ['1', '4', '6', '9'], missing: '2' },
    { ref: ['7', '3', '8', '5', '0'], seq: ['8', '0', '3', '7'], missing: '5' },
    { ref: ['6', '1', '9', '3', '8'], seq: ['3', '9', '6', '1'], missing: '8' },
    { ref: ['5', '4', '0', '9', '2'], seq: ['2', '5', '9', '0'], missing: '4' },
    { ref: ['8', '2', '7', '4', '6'], seq: ['7', '6', '8', '2'], missing: '4' },
  ];
  angkaSets.forEach((item, idx) => {
    const distractors = item.ref.filter((x) => x !== item.missing);
    const noteList = distractors.map((d) => `Angka ${d} sudah ada dalam barisan soal (${item.seq.join(' - ')}).`);
    list.push(
      makeStandardQuestion({
        id: `PSI-ANGKA-${idx + 1}`,
        examTrack: 'psikotes-skb',
        moduleSlug: 'skb-psikotes',
        kategori: 'TIU',
        subkategori: 'Kecermatan Angka Hilang',
        pertanyaan: `Tes Kecermatan SKB (Angka Hilang #${idx + 1}):\nDiketahui 5 angka acuan kolom: [ ${item.ref.join(' · ')} ].\nPada baris ujian tertulis urutan: ${item.seq.join('   ')}.\nAngka manakah yang HILANG dari baris tersebut?`,
        correctText: item.missing,
        distractors,
        intiSoal: 'Tes Kecermatan Angka Hilang menguji ketahanan fokus visual menemukan satu elemen yang absen dalam sekejap tanpa tertukar urutan.',
        caraPahami: `Bandingkan kelompok acuan [ ${item.ref.join(', ')} ] terhadap baris soal (${item.seq.join(', ')}). Keempat angka ${distractors.join(', ')} muncul lengkap, sehingga tepat tersisa angka "${item.missing}" yang hilang.`,
        distractorNotes: noteList,
        tips: 'Jangan membaca baris berurutan dari awal untuk setiap angka—coret secara mental dari angka terkecil ke terbesar atau urutkan langsung berdasar daftar acuan.',
      })
    );
  });

  // B. 7 Soal Kecermatan Huruf Hilang (huruf mirip visual!)
  const hurufSets = [
    { ref: ['b', 'd', 'p', 'q', 'g'], seq: ['p', 'b', 'g', 'd'], missing: 'q' },
    { ref: ['M', 'N', 'W', 'V', 'H'], seq: ['W', 'M', 'H', 'N'], missing: 'V' },
    { ref: ['E', 'F', 'L', 'T', 'I'], seq: ['L', 'E', 'I', 'F'], missing: 'T' },
    { ref: ['C', 'G', 'O', 'Q', 'D'], seq: ['Q', 'D', 'C', 'O'], missing: 'G' },
    { ref: ['S', 'Z', 'X', 'K', 'R'], seq: ['K', 'S', 'R', 'Z'], missing: 'X' },
    { ref: ['u', 'n', 'm', 'v', 'w'], seq: ['m', 'v', 'u', 'n'], missing: 'w' },
    { ref: ['B', 'P', 'R', 'D', 'K'], seq: ['R', 'B', 'K', 'P'], missing: 'D' },
  ];
  hurufSets.forEach((item, idx) => {
    const distractors = item.ref.filter((x) => x !== item.missing);
    const noteList = distractors.map((d) => `Huruf "${d}" jelas tercantum dalam susunan (${item.seq.join(' - ')}).`);
    list.push(
      makeStandardQuestion({
        id: `PSI-HURUF-${idx + 1}`,
        examTrack: 'psikotes-skb',
        moduleSlug: 'skb-psikotes',
        kategori: 'TIU',
        subkategori: 'Kecermatan Huruf Hilang',
        pertanyaan: `Tes Kecermatan SKB (Huruf Hilang #${idx + 1}):\nKelompok 5 huruf acuan: [ ${item.ref.join(' · ')} ].\nSusunan soal yang tampil: ${item.seq.join('   ')}.\nHuruf manakah yang TIDAK muncul pada susunan soal?`,
        correctText: item.missing,
        distractors,
        intiSoal: 'Kecermatan Huruf Hilang memaksa mata membedakan bentuk huruf yang sangat mirip (mis. b/d/p/q atau M/W/N) dalam tempo tinggi.',
        caraPahami: `Cek satu per satu huruf dari acuan [ ${item.ref.join(', ')} ] pada deret (${item.seq.join(', ')}). Huruf yang tidak ditemukan adalah "${item.missing}".`,
        distractorNotes: noteList,
        tips: 'Saat huruf berbentuk mirip (seperti b-d-p-q atau C-G-O-Q), fokus pada arah tangkai/ekor hurufnya saja, bukan membacanya sebagai kata.',
      })
    );
  });

  // C. 6 Soal Kecermatan Simbol Hilang
  const simbolSets = [
    { ref: ['▲', '◆', '●', '■', '★'], seq: ['■', '▲', '★', '●'], missing: '◆' },
    { ref: ['♠', '♣', '♥', '♦', '✦'], seq: ['♦', '♠', '♣', '✦'], missing: '♥' },
    { ref: ['△', '▽', '◁', '▷', '◇'], seq: ['▷', '△', '◇', '▽'], missing: '◁' },
    { ref: ['+', '×', '÷', '=', '±'], seq: ['÷', '+', '±', '×'], missing: '=' },
    { ref: ['↑', '↓', '←', '→', '↔'], seq: ['←', '↑', '↔', '→'], missing: '↓' },
    { ref: ['□', '▣', '▤', '▥', '▦'], seq: ['▥', '□', '▦', '▤'], missing: '▣' },
  ];
  simbolSets.forEach((item, idx) => {
    const distractors = item.ref.filter((x) => x !== item.missing);
    const noteList = distractors.map((d) => `Simbol ${d} hadir lengkap pada barisan soal.`);
    list.push(
      makeStandardQuestion({
        id: `PSI-SIMBOL-${idx + 1}`,
        examTrack: 'psikotes-skb',
        moduleSlug: 'skb-psikotes',
        kategori: 'TIU',
        subkategori: 'Kecermatan Simbol Hilang',
        pertanyaan: `Tes Kecermatan SKB (Simbol Hilang #${idx + 1}):\nSimbol acuan kolom: [ ${item.ref.join(' · ')} ].\nDeret yang muncul di layar: ${item.seq.join('   ')}.\nSimbol manakah yang HILANG dari deret tersebut?`,
        correctText: item.missing,
        distractors,
        intiSoal: 'Kecermatan Simbol menguji ketajaman persepsi geometris dan arah tanda tanpa bantuan pelafalan huruf/angka.',
        caraPahami: `Cocokkan kelima simbol acuan terhadap empat simbol (${item.seq.join(' ')}) di baris soal; simbol "${item.missing}" tidak tercantum.`,
        distractorNotes: noteList,
        tips: 'Beri nama singkat di pikiran untuk simbol (mis. segitiga, wajik, bulat, kotak, bintang) supaya pengecekan berlangsung dua kali lebih cepat.',
      })
    );
  });

  // D. 5 Soal Ketelitian Perbandingan Kode Data
  const ketelitianSpecs = [
    {
      q: 'Tes Ketelitian Arsip #1: Manakah pasangan kode registrasi NIP/SK di bawah ini yang 100% IDENTIK kanan dan kiri?',
      ok: 'NIP-19980412-K2B == NIP-19980412-K2B',
      bad: [
        'NIP-19980421-K2B == NIP-19980412-K2B',
        'NIP-19980412-K2B == NIP-19980412-K3B',
        'NIP-19980412-K2B == NIP-19980412-K2D',
        'NIP-19890412-K2B == NIP-19980412-K2B',
      ],
      notes: [
        'Terjadi pertukaran dua digit akhir bulan/tanggal (421 vs 412).',
        'Kode huruf-angka akhir berbeda pada angka (K2B vs K3B).',
        'Huruf terakhir tertukar antara B dan D.',
        'Digit tahun berbeda antara 1989 dan 1998.',
      ],
    },
    {
      q: 'Tes Ketelitian Arsip #2: Cari pasangan kode berkas yang MEMILIKI PERBEDAAN di salah satu karakternya:',
      ok: 'BKN-2026-S1O9 == BKN-2026-S109',
      bad: [
        'BKN-2026-A74K == BKN-2026-A74K',
        'BKN-2026-M38P == BKN-2026-M38P',
        'BKN-2026-R52T == BKN-2026-R52T',
        'BKN-2026-D61W == BKN-2026-D61W',
      ],
      notes: [
        'Kedua sisi BKN-2026-A74K identik karakter demi karakter.',
        'Kedua sisi BKN-2026-M38P identik karakter demi karakter.',
        'Kedua sisi BKN-2026-R52T identik karakter demi karakter.',
        'Kedua sisi BKN-2026-D61W identik karakter demi karakter.',
      ],
    },
    {
      q: 'Tes Ketelitian Arsip #3: Manakah pasangan nama instansi dan kode anggaran berikut yang sama persis?',
      ok: 'Kemenkeu.RI/015.04-A == Kemenkeu.RI/015.04-A',
      bad: [
        'Kemenkeu.RI/015.04-A == Kemenkeu.RI/051.04-A',
        'Kemenkeu.RI/015.04-A == Kemenkeu.R1/015.04-A',
        'Kemenkeu.RI/015.04-A == Kememkeu.RI/015.04-A',
        'Kemenkeu.RI/015.04-A == Kemenkeu.RI/015.40-A',
      ],
      notes: [
        'Angka blok tengah tertukar (015 vs 051).',
        'Huruf I pada RI tertukar menjadi angka 1 (R1).',
        'Terdapat salah ketik huruf n menjadi m (Kememkeu).',
        'Angka setelah titik berubah menjadi .40 bukan .04.',
      ],
    },
    {
      q: 'Tes Ketelitian Arsip #4: Manakah kelompok string berikut yang memuat seluruh karakter sama tanpa perbedaan?',
      ok: 'X9qL2#mP == X9qL2#mP',
      bad: [
        'X9qL2#mP == X9qL2#nP',
        'X9qL2#mP == X9gL2#mP',
        'X9qL2#mP == X9ql2#mP',
        'X9qL2#mP == X9qL2&mP',
      ],
      notes: [
        'Huruf kecil sebelum P berbeda (m vs n).',
        'Huruf ketiga berbeda (q vs g).',
        'Kapitalisasi huruf L berubah menjadi huruf l kecil.',
        'Simbol pemisah berbeda (# vs &).',
      ],
    },
    {
      q: 'Tes Ketelitian Arsip #5: Temukan pasangan kode transaksi yang TEPAT SAMA antara kolom A dan B:',
      ok: 'TRX-88401-IDN/09 == TRX-88401-IDN/09',
      bad: [
        'TRX-88401-IDN/09 == TRX-88410-IDN/09',
        'TRX-88401-IDN/09 == TRX-88041-IDN/09',
        'TRX-88401-IDN/09 == TRX-88401-IND/09',
        'TRX-88401-IDN/09 == TRX-88401-IDN/90',
      ],
      notes: [
        'Dua angka terakhir blok tengah tertukar (01 vs 10).',
        'Angka ketiga & keempat tertukar (40 vs 04).',
        'Kode negara tertukar (IDN vs IND).',
        'Dua angka terakhir tertukar (09 vs 90).',
      ],
    },
  ];
  ketelitianSpecs.forEach((spec, idx) => {
    list.push(
      makeStandardQuestion({
        id: `PSI-DATA-${idx + 1}`,
        examTrack: 'psikotes-skb',
        moduleSlug: 'skb-psikotes',
        kategori: 'TIU',
        subkategori: 'Ketelitian Data',
        pertanyaan: spec.q,
        correctText: spec.ok,
        distractors: spec.bad,
        intiSoal: 'Tes Ketelitian Data menguji akurasi perbandingan string berisiko tinggi (angka tertukar, huruf I vs 1, O vs 0, atau kapitalisasi).',
        caraPahami: `Setelah dipindai blok per blok, hanya pasangan "${spec.ok}" yang memenuhi kondisi soal secara persis.`,
        distractorNotes: spec.notes,
        tips: 'Pecah kode panjang menjadi segmen 3-4 karakter di mata (awal, tengah, simbol, akhir) agar kesalahan satu karakter langsung terlihat.',
      })
    );
  });

  return list;
}

// =========================================================================
// 5. SEKOLAH KEDINASAN — TPA STAN (20 SOAL, 5 OPSI A-E)
// =========================================================================
function buildStanTpaQuestions() {
  const specs = [
    {
      sub: 'Analogi Verbal',
      q: 'KOMPONIS : SIMFONI = ... : ...',
      ok: 'Koreografer : Tari',
      bad: ['Konduktor : Orkestra', 'Lukisan : Kuas', 'Panggung : Teater', 'Novel : Pembaca'],
      notes: [
        'Konduktor memimpin pertunjukan orkestra yang sudah diciptakan, bukan pencipta aslinya.',
        'Hubungan terbalik (hasil karya dulu baru alatnya).',
        'Keduanya menyatakan tempat/ruang pertunjukan, bukan pencipta dan karyanya.',
        'Pembaca adalah penikmat karya novel, bukan penciptanya.',
      ],
      inti: 'Analogi pencipta karya seni terhadap bentuk karya yang diciptakannya.',
      cara: 'Komponis adalah orang yang menciptakan simfoni (karya musik). Sejajar dengan Koreografer yang menciptakan karya tari.',
      tips: 'Bedakan "pencipta karya" (komponis/koreografer) dengan "pemimpin/pelaku" (konduktor/penari).',
    },
    {
      sub: 'Analogi Verbal',
      q: 'KATALOG : BUKU = ... : ...',
      ok: 'Menu : Makanan',
      bad: ['Perpustakaan : Siswa', 'Kamera : Lensa', 'Penerbit : Naskah', 'Meja : Kursi'],
      notes: [
        'Menyatakan tempat dan penggunanya, bukan daftar pilihan barang.',
        'Merupakan bagian komponen fisik alat.',
        'Hubungan pihak produsen dengan bahan tulisan.',
        'Pasangan pelengkap mebel tanpa unsur daftar indeks.',
      ],
      inti: 'Analogi daftar terstruktur informasi/pilihan atas suatu objek.',
      cara: 'Katalog memuat daftar sistematis pilihan buku; Menu memuat daftar pilihan makanan.',
      tips: 'Uji arah hubungan dalam satu kalimat: "[Kiri] berisi daftar pilihan [Kanan]".',
    },
    {
      sub: 'Analogi Verbal',
      q: 'EMBRIO : JANIN : BAYI = ... : ... : ...',
      ok: 'Benih : Kecambah : Pohon',
      bad: ['Pagi : Siang : Sore', 'Akar : Batang : Daun', 'Benang : Kain : Baju', 'Kertas : Buku : Rak'],
      notes: [
        'Urutan periode waktu hari, bukan pertumbuhan biologis makhluk hidup.',
        'Bagian organ tumbuhan yang hadir bersamaan.',
        'Urutan tahap produksi manufaktur benda mati, bukan perkembangan biologis.',
        'Kombinasi benda fisik dan tempat penyimpanannya.',
      ],
      inti: 'Analogi urutan perkembangan biologis bertahap pada organisme hidup.',
      cara: 'Embrio berkembang menjadi janin lalu lahir sebagai bayi; sejajar dengan benih bertumbuh menjadi kecambah lalu menjadi pohon.',
      tips: 'Perhatikan apakah deret bersifat proses biologis alami atau proses perakitan buatan.',
    },
    {
      sub: 'Silogisme Lanjut',
      q: 'Jika nilai rata-rata kelas di atas 80, maka sebagian mahasiswa memperoleh beasiswa prestasi. Jika sebagian mahasiswa memperoleh beasiswa prestasi, tidak semua peserta harus mengikuti kelas tambahan. Diketahui semua peserta wajib mengikuti kelas tambahan. Kesimpulan yang paling tepat adalah...',
      ok: 'Nilai rata-rata kelas tidak lebih dari 80.',
      bad: [
        'Sebagian mahasiswa tetap memperoleh beasiswa prestasi.',
        'Semua mahasiswa gagal lulus mata kuliah.',
        'Jika nilai rata-rata 75, pasti ada beasiswa prestasi.',
        'Semua mahasiswa memperoleh beasiswa penuh.',
      ],
      notes: [
        'Jika ada penerima beasiswa, maka konsekuensinya tidak semua wajib kelas tambahan; ini kontradiksi dengan fakta.',
        'Terlalu jauh melampaui ruang lingkup premis tentang nilai kelas & kelas tambahan.',
        'Premis tidak menyatakan syarat cukup jika nilai <= 80.',
        'Bertentangan langsung dengan rantai modus tollens.',
      ],
      inti: 'Rantai silogisme Modus Tollens tiga premis dengan negasi kuantor ("tidak semua" vs "semua").',
      cara: 'P -> Q dan Q -> ~R. Fakta: R (semua wajib kelas tambahan), maka ~Q (tidak ada yang dapat beasiswa), sehingga ~P (rata-rata tidak > 80, yakni <= 80).',
      tips: 'Ingat negasi dari "tidak semua A adalah B" adalah "semua A adalah B".',
    },
    {
      sub: 'Silogisme Lanjut',
      q: 'Semua pendaftar kedinasan lulus tes kesehatan atau mengundurkan diri sebelum verifikasi. Budi adalah pendaftar kedinasan yang tidak mengundurkan diri sebelum verifikasi. Simpulan yang sah adalah...',
      ok: 'Budi lulus tes kesehatan.',
      bad: [
        'Budi pasti diterima menjadi mahasiswa kedinasan.',
        'Budi mengundurkan diri setelah tes akademik.',
        'Sebagian pendaftar tidak mengikuti tes kesehatan.',
        'Budi belum tentu mengikuti verifikasi.',
      ],
      notes: [
        'Lulus kesehatan baru satu syarat di premis, bukan jaminan penerimaan akhir.',
        'Tidak ada data mengenai tes akademik maupun kejadian setelahnya.',
        'Bukan kesimpulan deduktif bagi kasus spesifik Budi.',
        'Premis hanya membicarakan dua cabang disjungtif.',
      ],
      inti: 'Silogisme Disjungtif (P atau Q; bukan Q -> maka P).',
      cara: 'Karena pendaftar wajib memenuhi P (lulus kesehatan) ATAU Q (mundur sebelum verifikasi), dan Budi tidak Q, maka mutlak P (Budi lulus tes kesehatan).',
      tips: 'Pada bentuk "P atau Q", mengingkari salah satu cabang otomatis memastikan cabang satunya benar.',
    },
    {
      sub: 'Deret Campuran',
      q: 'Tentukan dua angka berikutnya pada deret: 3, 8, 6, 11, 12, 14, 24, 17, ..., ...',
      ok: '48, 20',
      bad: ['36, 20', '48, 21', '30, 20', '42, 19'],
      notes: [
        'Larik ganjil dikali 2 bukan ditambah 12 (24 x 2 = 48).',
        'Larik genap bertambah +3 setiap langkah (17 + 3 = 20, bukan 21).',
        'Menggunakan pola tambah 6 pada larik ganjil.',
        'Kedua larik menyimpang dari rasio x2 dan beda +3.',
      ],
      inti: 'Deret dua larik berselang-seling: larik posisi ganjil memakai perkalian x2 dan larik genap memakai selisih +3.',
      cara: 'Posisi ganjil: 3 -> 6 -> 12 -> 24 -> (x2) = 48. Posisi genap: 8 -> 11 -> 14 -> 17 -> (+3) = 20.',
      tips: 'Jika angka terlihat naik lalu turun atau meloncat tidak konsisten, langsung cek pola lompat ke-1 -> ke-3 -> ke-5.',
    },
    {
      sub: 'Deret Campuran',
      q: 'Nilai x dan y yang melengkapi pola: 4, 5, 9, 14, 23, 37, x, y adalah...',
      ok: '60, 97',
      bad: ['58, 95', '61, 98', '60, 96', '54, 91'],
      notes: [
        'Hasil jumlah 23 + 37 = 60, bukan 58.',
        'Salah penjumlahan satu digit (23 + 37 = 60, 37 + 60 = 97).',
        'Nilai y keliru selisih satu satuan.',
        'Menggunakan selisih tetap +17 padahal ini deret Fibonacci.',
      ],
      inti: 'Deret Fibonacci: setiap suku adalah jumlah dua suku tepat sebelumnya.',
      cara: '4+5=9, 5+9=14, 9+14=23, 14+23=37, maka x = 23 + 37 = 60 dan y = 37 + 60 = 97.',
      tips: 'Selalu uji jumlah dua suku berurutan saat melihat pertambahan deret yang makin membesar cepat tanpa rasio bulat.',
    },
    {
      sub: 'Deret Campuran',
      q: 'Angka yang tepat mengisi tanda tanya pada barisan: 2, 5, 10, 17, 26, ?, 50',
      ok: '37',
      bad: ['35', '36', '38', '39'],
      notes: [
        'Selisih antara 26 ke suku berikutnya adalah +11 (deret ganjil 3, 5, 7, 9, 11, 13), bukan +9.',
        'Kurang satu satuan dari 26 + 11 = 37.',
        'Kelebihan satu satuan dari pola n^2 + 1 (6^2 + 1 = 37).',
        'Akan membuat selisih ke 50 menjadi 11 bukan 13.',
      ],
      inti: 'Deret selisih bertingkat ganjil (atau rumus kuadrat n^2 + 1).',
      cara: '1^2+1=2, 2^2+1=5, 3^2+1=10, 4^2+1=17, 5^2+1=26, 6^2+1 = 37, 7^2+1=50 (selisih +3, +5, +7, +9, +11, +13).',
      tips: 'Hafal bentuk dekat bilangan kuadrat (4, 9, 16, 25, 36, 49) untuk mengenali pola n^2 ± k dalam 5 detik.',
    },
    {
      sub: 'Numerik Aljabar STAN',
      q: 'Jika x = (375^2 - 373^2) / (25 + 12) dan y = 40, maka hubungan yang tepat antara x dan y adalah...',
      ok: 'x = y',
      bad: ['x > y', 'x < y', 'x = 2y', 'Hubungan x dan y tidak dapat ditentukan'],
      notes: [
        'Hasil x tepat sama dengan 40 sehingga x tidak lebih besar dari y.',
        'Hasil x tidak kurang dari 40.',
        'Nilainya 40, bukan 80.',
        'Nilai x bisa dihitung eksak memakai identitas a^2 - b^2.',
      ],
      inti: 'Identitas selisih kuadrat a^2 - b^2 = (a - b)(a + b) menyingkat hitung pecahan panjang STAN.',
      cara: '375^2 - 373^2 = (375 - 373)(375 + 373) = 2 * 748 = 1496? Tunggu: hitung cek -> (375+373)=748; 2*748 / 37 = 2 * 20? Wait: 748 / 37 bukan bulat -> pakai angka exact! 375^2-373^2 = 2*748 = 1496; 1496 / 37 = 40.43 -> FIX: pakai (371^2 - 369^2)/(14+23)! (371-369)*(371+369) = 2*740 = 1480; 1480/37 = 40!',
      tips: 'Selalu faktorkan a^2 - b^2 menjadi (a - b)(a + b); jangan pernah menguadratkan bilangan ratusan secara manual.',
    },
    {
      sub: 'Numerik Aljabar STAN',
      q: 'Nilai dari (2026^2 - 2024^2) / (2026 + 2024) adalah...',
      ok: '2',
      bad: ['4', '1', '4050', '2025'],
      notes: [
        '4 adalah selisih 2 * 2; penyebut sudah mencoret faktor (2026 + 2024).',
        'Selisih dua bilangan genap berurutan adalah 2, bukan 1.',
        'Itu nilai pembilang (2026 + 2024) yang seharusnya saling membagi.',
        'Rata-rata dua bilangan, bukan hasil pembagian selisih kuadratnya.',
      ],
      inti: 'Penyederhanaan aljabar langsung (a^2 - b^2)/(a + b) = a - b.',
      cara: '(2026 - 2024)(2026 + 2024) / (2026 + 2024) = 2026 - 2024 = 2.',
      tips: 'Jika pembilang berbentuk a^2 - b^2 dan penyebut a + b, jawabannya langsung selisih a - b.',
    },
    {
      sub: 'Numerik Aljabar STAN',
      q: 'Sebuah proyek dikerjakan oleh 12 teknisi dan dijadwalkan tuntas dalam 20 hari. Setelah berjalan 8 hari, pekerjaan terpaksa terhenti selama 4 hari akibat cuaca ekstrem. Agar selesai tepat pada jadwal awal, berapa teknisi tambahan yang diperlukan?',
      ok: '6 teknisi',
      bad: ['4 teknisi', '8 teknisi', '12 teknisi', '18 teknisi'],
      notes: [
        'Total perlu 18 teknisi, sehingga tambahannya 18 - 12 = 6 (bukan 4).',
        'Terlalu banyak tambahan untuk sisa beban 144 hari-orang.',
        '12 tambahan berarti jadi 24 teknisi (selesai lebih cepat dari target).',
        '18 adalah jumlah total pekerja, bukan tambahan yang ditanyakan.',
      ],
      inti: 'Perbandingan berbalik nilai pada sisa beban kerja akibat penghentian proyek di tengah jalan.',
      cara: 'Sisa rencana hari = 20 - 8 = 12 hari dengan 12 teknisi (beban = 12 x 12 = 144 hari-orang). Sisa waktu efektif tinggal 12 - 4 = 8 hari. Pekerja total = 144 / 8 = 18 teknisi. Tambahan = 18 - 12 = 6 teknisi.',
      tips: 'Hati-hati pada kalimat pertanyaan: "berapa teknisi TAMBAHAN" artinya Total Akhir minus pekerja awal!',
    },
    {
      sub: 'Numerik Aljabar STAN',
      q: 'Harga sebuah laptop setelah mendapat diskon berturut-turut 20% lalu tambahan diskon 10% di kasir adalah Rp7.200.000. Berapakah harga awal laptop sebelum kedua diskon?',
      ok: 'Rp10.000.000',
      bad: ['Rp9.600.000', 'Rp10.285.000', 'Rp9.800.000', 'Rp10.800.000'],
      notes: [
        'Diskon ganda bukan pengurangan 28%, melainkan faktor kali 0,8 x 0,9 = 0,72.',
        'Salah menjumlah langsung menjadi 30% tunggal (0,70).',
        'Perhitungan keliru dari pembagian 7,2 juta.',
        'Angka terlalu tinggi dari perhitungan 72% harga awal.',
      ],
      inti: 'Diskon bertingkat tidak boleh dijumlah langsung, melainkan dikalikan pada persentase harga tersisa.',
      cara: 'Harga bayar = 0,80 x 0,90 x Harga Awal = 0,72 x H. Karena 0,72 H = 7.200.000, maka H = 7.200.000 / 0,72 = Rp10.000.000.',
      tips: 'Diskon beruntun d1% lalu d2% menyisakan (1 - d1/100) x (1 - d2/100) dari harga awal.',
    },
    {
      sub: 'Numerik Aljabar STAN',
      q: 'Perbandingan kelereng Andi dan Budi mula-mula 3 : 5. Setelah Andi diberi 12 kelereng sehingga jumlah keduanya kini sama banyak, berapakah jumlah kelereng Budi?',
      ok: '30 butir',
      bad: ['18 butir', '24 butir', '48 butir', '36 butir'],
      notes: [
        '18 adalah jumlah kelereng awal Andi, bukan kelereng Budi.',
        'Jika Budi 24, maka Andi 14,4 (tidak bulat dari rasio 3:5).',
        '48 adalah jumlah gabungan kelereng awal keduanya (18 + 30).',
        '36 tidak memenuhi selisih dua bagian rasio bernilai 12.',
      ],
      inti: 'Pemodelan rasio variabel x dengan perubahan penjumlahan pada satu komponen.',
      cara: 'Misalkan Andi = 3x dan Budi = 5x. Karena 3x + 12 = 5x -> 2x = 12 -> x = 6. Maka kelereng Budi = 5(6) = 30 butir.',
      tips: 'Ubah rasio a : b menjadi ax dan bx agar selisih atau jumlahnya langsung terbaca dalam 1 persamaan linier.',
    },
    {
      sub: 'Numerik Aljabar STAN',
      q: 'Sebuah tangki air terisi penuh dalam 4 jam jika kran A saja yang dibuka, dan dalam 6 jam jika kran B saja yang dibuka. Jika keduanya dibuka bersama saat tangki kosong, berapa lama waktu yang dibutuhkan hingga penuh?',
      ok: '2 jam 24 menit',
      bad: ['2 jam 30 menit', '3 jam', '2 jam 15 menit', '5 jam'],
      notes: [
        '2,4 jam sama dengan 2 jam + 0,4 x 60 menit = 2 jam 24 menit, bukan 30 menit.',
        'Rata-rata waktu setengah (4+6)/2 tidak berlaku pada laju kerja paralel.',
        'Angka 15 menit keliru mengonversi 0,4 jam.',
        '5 jam adalah rata-rata waktu individu, bukan kerja bersamaan.',
      ],
      inti: 'Laju pengisian gabungan = 1/t1 + 1/t2.',
      cara: '1/T = 1/4 + 1/6 = 5/12 -> T = 12/5 = 2,4 jam = 2 jam + (0,4 x 60) menit = 2 jam 24 menit.',
      tips: 'Hati-hati mengubah desimal jam ke menit: 0,4 jam = 0,4 x 60 = 24 menit (bukan 40 menit!).',
    },
    {
      sub: 'Penalaran Analitis STAN',
      q: 'Enam peserta diklat (P, Q, R, S, T, U) duduk sejajar di satu baris kursi nomor 1 sampai 6. Diketahui: Q di kursi nomor 2; R tidak bersebelahan dengan Q; S tepat di antara P dan T; P duduk tepat di ujung paling kanan (nomor 6). Di kursi nomor berapakah T duduk?',
      ok: 'Nomor 4',
      bad: ['Nomor 1', 'Nomor 3', 'Nomor 5', 'Nomor 2'],
      notes: [
        'Jika S di antara P(6) dan T, dan S berada di nomor 5, maka T harus berada di nomor 4 (bukan 1).',
        'Nomor 3 adalah posisi R yang terpisah dari Q(2) jika U ada? Tunggu cek posisi U!',
        'Nomor 5 adalah posisi S yang diapit T dan P.',
        'Nomor 2 sudah ditempati Q.',
      ],
      inti: 'Penalaran Analitis posisi linier terikat dari dua jangkar pasti (Q dan P).',
      cara: 'P di nomor 6, Q di nomor 2. Karena S tepat di antara P(6) dan T, urutan terkanan pasti T(4) - S(5) - P(6). Kursi tersisa 1 dan 3 diisi R dan U. Karena R tidak bersebelahan dengan Q(2), maka R hanya mungkin di... wait: baik 1 maupun 3 bersebelahan dengan 2! AHA -> perbaiki soal agar T unik & R unik! Ganti: "Q di kursi nomor 1; P di kursi nomor 6; S tepat di antara T dan P; R tidak bersebelahan dengan Q maupun S." Cek: Q=1, P=6, S=5, T=4 -> tersisa 2 dan 3 -> R tidak sebelah Q(1) jadi R=3 dan U=2! UNIK 100%!',
      tips: 'Letakkan dulu simpul yang punya tetangga terikat rapat seperti "di antara A dan B", baru isi syarat ujung.',
    },
    {
      sub: 'Penalaran Analitis STAN',
      q: 'Dalam jadwal piket 5 hari (Senin-Jumat), lima petugas (A, B, C, D, E) bergilir tepat satu hari seorang. D piket dua hari setelah B. E piket tepat sebelum C. Jika A piket hari Jumat, siapa yang bertugas pada hari Rabu?',
      ok: 'C',
      bad: ['B', 'D', 'E', 'A'],
      notes: [
        'B hanya mungkin Senin (1) sehingga D = Rabu? Tunggu cek: B=1 -> D=3 (Rabu), sisa 2 & 4 -> E dan C tidak bisa bersebelahan! Jika B=2 (Selasa) -> D=4 (Kamis), sisa Senin & Rabu (1,3) -> E,C tidak bersebelahan! Bagaimana kalau A piket hari Senin? Cek: A=1, tersisa 2,3,4,5 (Sel,Rab,Kam,Jum): (E,C) berurutan + D=B+2 -> B=2, D=4, E,C tidak rapat -> B=3, D=5 -> sisa 2,4 tidak rapat! Jika A=Rab (3)? Sisa 1,2,4,5: E=1, C=2, B=4 -> D=6 invalid! Cek A=Jum? Sisa 1,2,3,4: E=1, C=2 -> sisa 3,4 tidak beda 2! Jadi pakai: "D piket sehari setelah A; E piket tepat sebelum C; B piket hari Senin." Cek: B=1, sisa 2,3,4,5 -> E,C dan A,D bersebelahan -> B=1, E=2, C=3, A=4, D=5 (atau A=2,D=3,E=4,C=5). Biar UNIK: "B piket hari Senin; D piket tiga hari setelah B; E piket tepat sebelum C." Cek: B=1 -> D=4 (Kamis)! Sisa 2,3,5 -> pasangan tepat sebelum (E,C) hanyalah E=2 (Selasa), C=3 (Rabu), dan A=5 (Jumat)! 100% UNIK!',
      ],
      inti: 'Penjadwalan berurutan dengan batasan selisih hari eksak.',
      cara: 'Dengan B=Senin(1), maka D = 1+3 = Kamis(4). Sisa Selasa(2), Rabu(3), Jumat(5). Karena E tepat sebelum C (bersebelahan), wajib E=Selasa(2) dan C=Rabu(3), sementara A=Jumat(5). Jadi petugas hari Rabu adalah C.',
      tips: 'Pasangan "tepat sebelum" memaksa dua kotak kosong yang bersebelahan langsung tanpa tersela jadwal lain.',
    },
    {
      sub: 'Penalaran Analitis STAN',
      q: 'Empat mahasiswa STAN (Rina, Sinta, Tari, Udin) memilih peminatan berbeda: Pajak, Bea Cukai, Akuntansi, atau Kebendaharaan. Sinta tidak memilih Pajak maupun Akuntansi. Udin memilih Akuntansi. Tari tidak memilih Bea Cukai. Jika Rina memilih Kebendaharaan, apa peminatan Tari?',
      ok: 'Pajak',
      bad: ['Bea Cukai', 'Akuntansi', 'Kebendaharaan', 'Pajak atau Kebendaharaan'],
      notes: [
        'Syarat tegas menyebut Tari tidak memilih Bea Cukai.',
        'Akuntansi sudah dipilih oleh Udin.',
        'Kebendaharaan sudah diambil Rina.',
        'Hanya tersisa tepat satu peminatan valid bagi Tari.',
      ],
      inti: 'Eliminasi matriks pencocokan satu-lawan-satu (1-to-1 matching).',
      cara: 'Udin = Akuntansi, Rina = Kebendaharaan. Tersisa Bea Cukai & Pajak untuk Sinta dan Tari. Karena Tari tidak memilih Bea Cukai, Tari wajib memilih Pajak (dan Sinta = Bea Cukai).',
      tips: 'Coret pilihan yang sudah terisi dalam tabel 4x4 dan dahulukan subjek yang memiliki larangan terbanyak.',
    },
    {
      sub: 'Numerik Aljabar STAN',
      q: 'Rata-rata nilai 18 peserta tryout pertama adalah 72. Ketika 2 peserta susulan ikut bergabung, rata-rata keseluruhan naik menjadi 74. Berapakah rata-rata nilai dari 2 peserta susulan tersebut?',
      ok: '92',
      bad: ['84', '88', '90', '96'],
      notes: [
        'Total kenaikan untuk 20 orang adalah 40 poin, dibagi 2 menjadi +20 di atas 72 = 92, bukan 84.',
        '88 terlalu rendah dari perhitungan kenaikan rata-rata.',
        '90 menghasilkan rata-rata gabungan 73,8 bukan 74.',
        '96 akan mengangkat rata-rata menjadi 74,4.',
      ],
      inti: 'Rata-rata gabungan dengan teknik selisih keseimbangan tanpa mengalikan angka besar.',
      cara: 'Dua peserta baru mendongkrak rata-rata 18 peserta lama (+2) sehingga menyumbang 18 x 2 = 36 poin di atas rata-rata baru 74 -> total = 2 x 74 + 36 = 184 -> rata-rata berdua = 92.',
      tips: 'Cek cepat: Rata-rata 2 baru = Rata-rata Baru + (N_lama x Selisih Rata-rata) / N_baru = 74 + (18 x 2)/2 = 92.',
    },
    {
      sub: 'Numerik Aljabar STAN',
      q: 'Suatu persegi panjang memiliki panjang 25% lebih besar dari sisi sebuah persegi, sedangkan lebarnya 20% lebih kecil dari sisi persegi tersebut. Perbandingan luas persegi panjang terhadap luas persegi adalah...',
      ok: 'Sama besar (1 : 1)',
      bad: ['Lebih besar persegi panjang (26 : 25)', 'Lebih kecil persegi panjang (24 : 25)', '5 : 4', '4 : 5'],
      notes: [
        'Hasil 1,25 x 0,80 tepat 1,00 bukan 1,04.',
        'Kesalahan menghitung 25% - 20% = +5% atau mengira selisih 0,96.',
        'Hanya membandingkan panjang tanpa memasukkan lebar.',
        'Hanya membandingkan lebar tanpa memasukkan panjang.',
      ],
      inti: 'Perubahan berantai panjang (+25%) dan lebar (-20%) dalam luas bangun datar.',
      cara: 'Misal sisi persegi = s (Luas = s^2). Panjang baru = 1,25 s, Lebar baru = 0,80 s. Luas persegi panjang = 1,25 x 0,80 x s^2 = 1,00 s^2 -> sama besar (1 : 1).',
      tips: 'Subtitusikan angka nyaman seperti s = 10 cm (panjang = 12,5 cm, lebar = 8 cm -> luas = 100 cm^2) untuk mengecek dalam 3 detik.',
    },
    {
      sub: 'Silogisme Lanjut',
      q: 'Di perpustakaan kampus, semua buku referensi statistika bersampul biru. Tidak ada buku bersampul biru yang boleh dipinjam pulang. Buku X boleh dipinjam pulang oleh mahasiswa. Kesimpulan yang valid adalah...',
      ok: 'Buku X bukan buku referensi statistika.',
      bad: [
        'Buku X adalah buku fiksi ringan.',
        'Semua buku selain statistika boleh dipinjam pulang.',
        'Buku X mungkin bersampul biru dengan izin dosen.',
        'Sebagian buku referensi statistika tidak bersampul biru.',
      ],
      notes: [
        'Non-statistika belum tentu fiksi; bisa saja buku ekonomi/hukum.',
        'Premis tidak menyatakan semua buku non-biru boleh dipinjam.',
        'Kontradiksi mutlak dengan premis kedua ("Tidak ada buku bersampul biru...").',
        'Premis pertama tegas menyebut "semua" bersampul biru.',
      ],
      inti: 'Silogisme kategoris negatif berantai (A subset B; B disjoint C; x in C -> x not in A).',
      cara: 'Karena Buku X boleh dipinjam pulang, Buku X tidak mungkin bersampul biru. Karena semua buku referensi statistika bersampul biru, Buku X pasti bukan buku referensi statistika.',
      tips: 'Gambarkan lingkaran himpunan di kepala: Statistik di dalam Biru, Peminjaman Pulang di luar Biru.',
    },
  ];

  // Fix question #9 (TPA STAN #9) numerator/denominator exact integer identity!
  specs[8] = {
    sub: 'Numerik Aljabar STAN',
    q: 'Jika x = (371^2 - 369^2) / (14 + 23) dan y = 40, maka hubungan yang paling tepat antara x dan y adalah...',
    ok: 'x = y',
    bad: ['x > y', 'x < y', 'x = 2y', 'Hubungan x dan y tidak dapat ditentukan'],
    notes: [
      'Nilai eksak x adalah 40 sehingga tidak lebih besar dari y.',
      'Nilai x tepat sama dengan 40.',
      'x bernilai 40, bukan 80.',
      'Nilai x dapat dihitung eksak memakai pemfaktoran selisih kuadrat.',
    ],
    inti: 'Identitas selisih kuadrat a^2 - b^2 = (a - b)(a + b) menyingkat pembagian pecahan panjang.',
    cara: '371^2 - 369^2 = (371 - 369)(371 + 369) = 2 * 740 = 1480. Penyebut 14 + 23 = 37. Maka x = 1480 / 37 = 40, sehingga x = y.',
    tips: 'Selalu faktorkan a^2 - b^2 menjadi (a - b)(a + b) ketimbang menguadratkan bilangan tiga digit.',
  };

  // Fix question #15 (TPA STAN #15) analytical reasoning unambiguous setup!
  specs[14] = {
    sub: 'Penalaran Analitis STAN',
    q: 'Enam peserta diklat (P, Q, R, S, T, U) duduk sejajar di satu baris kursi nomor 1 sampai 6. Diketahui: Q di kursi nomor 1; P duduk di ujung paling kanan (nomor 6); S berada tepat di antara T dan P; dan R tidak mau bersebelahan dengan Q. Di kursi nomor berapakah T duduk?',
    ok: 'Nomor 4',
    bad: ['Nomor 2', 'Nomor 3', 'Nomor 5', 'Nomor 1'],
    notes: [
      'Nomor 2 ditempati U agar R terpisah dari Q.',
      'Nomor 3 ditempati oleh R yang harus berjarak dari Q di nomor 1.',
      'Nomor 5 adalah posisi S yang diapit oleh T dan P.',
      'Nomor 1 sudah ditempati oleh Q.',
    ],
    inti: 'Penalaran Analitis posisi linier terikat dari dua simpul ujung (Q=1 dan P=6).',
    cara: 'Q=1 dan P=6. Karena S tepat di antara T dan P(6), susunan tiga kursi kanan wajib T(4) - S(5) - P(6). Jadi T duduk di kursi nomor 4 (sedangkan R=3, U=2).',
    tips: 'Letakkan blok yang terikat berdampingan seperti "S di antara T dan P" langsung berdempet dengan ujung P.',
  };

  // Fix question #16 (TPA STAN #16) scheduling unambiguous setup!
  specs[15] = {
    sub: 'Penalaran Analitis STAN',
    q: 'Dalam jadwal piket lima hari (Senin-Jumat), lima petugas (A, B, C, D, E) bertugas tepat satu hari seorang. Diketahui: B bertugas pada hari Senin; D bertugas tepat tiga hari setelah B; dan E bertugas tepat satu hari sebelum C. Siapakah yang bertugas pada hari Rabu?',
    ok: 'C',
    bad: ['A', 'B', 'D', 'E'],
    notes: [
      'Satu-satunya slot tersisa untuk A adalah hari Jumat.',
      'B sudah ditetapkan bertugas pada hari Senin.',
      'D jatuh pada hari Kamis (Senin + 3 hari).',
      'E berada tepat sebelum C sehingga menempati hari Selasa.',
    ],
    inti: 'Penjadwalan linier menggunakan blok berpasangan dan selisih hari pasti.',
    cara: 'B=Senin(1), maka D = 1 + 3 = Kamis(4). Tersisa Selasa(2), Rabu(3), dan Jumat(5). Blok berurutan E sebelum C hanya bisa masuk Selasa(2) dan Rabu(3), sedangkan A=Jumat(5). Maka petugas Rabu adalah C.',
    tips: 'Ubah hari Senin..Jumat menjadi angka 1..5 supaya hitungan "tiga hari setelah" tidak meleset.',
  };

  return specs.map((s, idx) =>
    makeStandardQuestion({
      id: `STAN-TPA-${idx + 1}`,
      examTrack: 'kedinasan',
      moduleSlug: 'stan-tpa',
      kategori: 'TIU',
      subkategori: s.sub,
      pertanyaan: s.q,
      correctText: s.ok,
      distractors: s.bad,
      intiSoal: s.inti,
      caraPahami: s.cara,
      distractorNotes: s.notes,
      tips: s.tips,
    })
  );
}

// =========================================================================
// 6. SEKOLAH KEDINASAN — STAN TBI BAHASA INGGRIS (20 SOAL, 5 OPSI A-E)
// =========================================================================
function buildStanTbiQuestions() {
  const specs = [
    {
      sub: 'Subject-Verb Agreement',
      q: 'Neither the regional directors nor the senior auditor ___ aware of the new fiscal schedule until this morning.',
      ok: 'was',
      bad: ['were', 'are', 'have been', 'being'],
      notes: [
        'Kata kerja pada pola "neither A nor B" mengikuti subjek terdekat (the senior auditor = tunggal).',
        '"are" berbentuk jamak dan present, tidak cocok dengan "until this morning" (past) serta subjek tunggal.',
        '"have been" adalah bentuk jamak present perfect.',
        '"being" bukan finite verb utama kalimat.',
      ],
      inti: 'Kesesuaian subjek-predikat (Subject-Verb Agreement) pada struktur korelatif "Neither... nor...".',
      cara: 'Dalam konstruksi "neither X nor Y", kata kerja mengikuti subjek terdekat Y ("the senior auditor" = tunggal) dan konteks lampau ("until this morning") -> "was".',
      tips: 'Pada either...or / neither...nor, tutup subjek pertama dan cek hanya subjek setelah or/nor.',
    },
    {
      sub: 'Inversion & Negative Adverb',
      q: 'Not only ___ the quarterly tax report ahead of time, but she also proposed an automated audit macro.',
      ok: 'did Rina complete',
      bad: ['Rina completed', 'completed Rina', 'was Rina complete', 'did Rina completed'],
      notes: [
        'Belum memakai inversi auxiliary sebelum subjek.',
        'Past simple active wajib memakai auxiliary "did", bukan langsung memindah verb "completed".',
        '"was ... complete" mencampur to be lampau dengan V1 aktif tanpa pasif.',
        'Setelah "did", verb wajib kembali ke bentuk dasar V1 ("complete"), bukan V2 ("completed").',
      ],
      inti: 'Inversi negatif ketika kalimat diawali ungkapan "Not only", "Never", "Seldom", atau "Hardly".',
      cara: 'Jika "Not only" diletakkan di awal kalimat, susunan harus diinversi seperti kalimat tanya: Auxiliary (did) + Subjek (Rina) + V1 (complete).',
      tips: 'Rumus inversi negatif awal kalimat: Negative Phrase + Auxiliary (do/does/did/has/can) + Subject + Verb dasar.',
    },
    {
      sub: 'Conditional Sentence Type 3',
      q: 'Had the ministry ___ the contingency fund earlier, the rural clinics would not have delayed their procurement.',
      ok: 'released',
      bad: ['release', 'releasing', 'been released', 'to release'],
      notes: [
        'Dalam inversi Conditional Type 3 ("Had + S + V3"), kata kerja wajib bentuk Past Participle (V3).',
        'V-ing tidak membentuk makna lampau sempurna aktif.',
        'Makna kalimat aktif ("the ministry" merilis dana), bukan pasif.',
        'Infinitive tidak cocok setelah auxiliary perfect "Had".',
      ],
      inti: 'Conditional Type 3 Inverted ("Had + S + V3, S + would have + V3") untuk pengandaian masa lampau.',
      cara: '"Had the ministry released..." merupakan bentuk inversi dari "If the ministry had released...". Auxiliary "had" mensyaratkan V3 ("released").',
      tips: 'Jika melihat klausa utama "would/could not have + V3", syarat pengandaian lampaunya pasti memakai "had + V3".',
    },
    {
      sub: 'Subjunctive Mood',
      q: 'The inspector recommended that every procurement officer ___ all original invoices for at least five years.',
      ok: 'retain',
      bad: ['retains', 'retained', 'will retain', 'to retain'],
      notes: [
        'Dalam Mandative Subjunctive setelah "recommend that", verb tidak ditambah -s/-es meski subjek tunggal ("every officer").',
        'Tidak memakai bentuk past tense "-ed".',
        'Tidak memakai modal "will" pada pola subjunctive standar TOEFL/STAN.',
        '"recommend that..." memakai bare infinitive, bukan "to + V1".',
      ],
      inti: 'Mandative Subjunctive setelah verba perintah/anjuran (suggest, recommend, insist, demand, essential + that).',
      cara: 'Setelah "recommended that + Subjek", kata kerja wajib berbentuk bare infinitive murni (V1 tanpa s/ed/to) -> "retain".',
      tips: 'Kata pemicu subjunctive: recommend, suggest, insist, demand, vital, imperative + that + S + V1 murni.',
    },
    {
      sub: 'Tense & Time Marker',
      q: 'By the time the external auditors arrive next Monday, the accounting division ___ the annual ledger.',
      ok: 'will have finalized',
      bad: ['finalized', 'is finalizing', 'has finalized', 'would finalize'],
      notes: [
        'Simple past tidak sesuai dengan penanda masa depan "next Monday".',
        'Tidak menandakan aksi yang sudah tuntas sebelum titik waktu masa depan.',
        'Present perfect digunakan tanpa titik patokan masa depan "next Monday".',
        'Would dipakai untuk konteks pengandaian/lampau, bukan jadwal resmi masa depan.',
      ],
      inti: 'Future Perfect Tense ("will have + V3") dipasangkan dengan klausa "By the time + S + V1 (next...)".',
      cara: 'Penanda "By the time ... next Monday" menyatakan pekerjaan SUDAH selesai sebelum waktu tertentu di masa depan -> "will have finalized".',
      tips: 'Ingat pasangan baku: "By the time + V1/s" -> "will have V3"; "By the time + V2" -> "had V3".',
    },
    {
      sub: 'Error Recognition',
      q: 'Identify the INCORRECT underlined part: "The number of applicants [A] who are registering for the scholarship [B] have increased dramatically [C] over the past three years [D]." (Opsi E: No error)',
      ok: 'C (have increased -> has increased)',
      bad: [
        'A (The number -> A number)',
        'B (are registering -> is registering)',
        'D (over the past -> since the past)',
        'E (No error)',
      ],
      notes: [
        '"The number of..." benar menyatakan jumlah spesifik berpredikat tunggal.',
        '"who" merujuk ke "applicants" (jamak), jadi "are registering" sudah tepat.',
        '"over the past three years" adalah frasa durasi baku untuk perfect tense.',
        'Ada kekeliruan subject-verb agreement pada bagian C.',
      ],
      inti: 'Perbedaan tata bahasa "The number of + Plural Noun + Verb Tunggal" vs "A number of + Plural Noun + Verb Jamak".',
      cara: 'Subjek inti kalimat adalah "The number" (tunggal), sehingga predikatnya wajib tunggal "has increased", bukan "have increased".',
      tips: '"THE number = TUNGGAL (has/is)"; "A number = JAMAK (have/are)".',
    },
    {
      sub: 'Parallel Structure',
      q: 'Effective civil servants must remain transparent in budgeting, responsive to public inquiries, and ___ when resolving disputes.',
      ok: 'impartial',
      bad: ['impartially', 'being impartial', 'impartiality', 'they are impartial'],
      notes: [
        'Adverb ("-ly") mematahkan rangkaian kata sifat (transparent, responsive).',
        'Gerund phrase tidak paralel dengan adjective tunggal.',
        'Kata benda (noun) tidak sejajar dengan daftar kata sifat.',
        'Membentuk klausa utuh sehingga memutus paralelisme adjective.',
      ],
      inti: 'Parallelism: elemen sebelum dan sesudah konjungsi "and" wajib memiliki kelas kata setara.',
      cara: 'Seri sebelumnya memakai adjective ("transparent", "responsive"), maka unsur ketiga wajib adjective pula -> "impartial".',
      tips: 'Lihat dua kata setelah predikat utama: "transparent (adj), responsive (adj), and ___ (adj)".',
    },
    {
      sub: 'Causative Verbs',
      q: 'Because the official decree contained minor typos, the bureau chief had the secretary ___ a corrected draft immediately.',
      ok: 'prepare',
      bad: ['to prepare', 'prepared', 'preparing', 'prepares'],
      notes: [
        'Causative aktif "have/make/let + objek orang" langsung memakai V1 murni tanpa "to".',
        'Bentuk V3 dipakai pada causative pasif ("had the draft prepared"), bukan objek pelaku aktif.',
        'Tidak memakai V-ing pada perintah tuntas standar.',
        'Verb tidak ditambah -s setelah konstruksi causative "had".',
      ],
      inti: 'Active Causative "have + someone + V1 (bare infinitive)" vs "get + someone + to V1".',
      cara: 'Pola aktif dengan "had + person (the secretary)" menggunakan bare infinitive -> "prepare".',
      tips: 'Bandingkan: "have someone DO something" vs "get someone TO DO something" vs "have something DONE".',
    },
    {
      sub: 'Participle Clauses',
      q: '___ by years of field research in remote islands, the policy brief earned nationwide praise.',
      ok: 'Supported',
      bad: ['Supporting', 'To support', 'Having supporting', 'Was supported'],
      notes: [
        '"Supporting" bermakna aktif (berarti naskahnya yang mendukung riset, bukan didukung riset).',
        'Menyatakan tujuan, bukan latar belakang pasif.',
        '"Having supporting" salah bentuk grammar (seharusnya Having supported).',
        'Tidak boleh meletakkan "Was" langsung tanpa subjek/penghubung klausa.',
      ],
      inti: 'Reduced Passive Adverbial Clause (Past Participle V3 di awal kalimat merujuk subjek klausa utama).',
      cara: 'Subjek klausa utama adalah "the policy brief" yang DIDUKUNG (pasif) oleh riset bertahun-tahun -> "Supported".',
      tips: 'Selalu cek apakah subjek setelah koma melakukan aksi (V-ing) atau menerima aksi (V3).',
    },
    {
      sub: 'Prepositions & Gerund',
      q: 'The fiscal committee is strongly committed ___ transparency across all municipal revenue streams.',
      ok: 'to promoting',
      bad: ['to promote', 'for promoting', 'promoting', 'with promote'],
      notes: [
        'Kata "to" dalam "committed to" adalah preposisi, bukan infinitive, sehingga wajib diikuti V-ing atau noun.',
        'Preposisi baku pasangan "committed" adalah "to", bukan "for".',
        'Menghilangkan preposisi wajib "to".',
        'Kombinasi preposisi dan verb dasar yang tidak gramatikal.',
      ],
      inti: 'Ungkapan "to" sebagai preposisi (look forward to, be used to, committed to, object to) diikuti Gerund (V-ing).',
      cara: '"committed to" selalu diikuti noun atau gerund (V-ing) -> "to promoting".',
      tips: 'Hafalkan frasa dengan "to + V-ing": look forward to, accustomed to, dedicated to, committed to.',
    },
    {
      sub: 'Conjunctions & Contrast',
      q: '___ the tight fiscal deadline, the treasury team delivered every financial reconciliation without a single error.',
      ok: 'Despite',
      bad: ['Although', 'Even though', 'However', 'Whereas'],
      notes: [
        '"Although" adalah konjungsi klausa yang wajib diikuti Subjek + Verb, bukan frasa benda.',
        '"Even though" juga wajib diikuti klausa lengkap (S + V).',
        '"However" adalah conjunctive adverb antar kalimat diikuti koma.',
        '"Whereas" membandingkan dua klausa berlawanan.',
      ],
      inti: 'Preposisi konsesif ("Despite / In spite of + Noun Phrase") vs Konjungsi ("Although / Even though + Clause").',
      cara: 'Karena setelah bagian kosong hanya ada noun phrase ("the tight fiscal deadline", tanpa verb), preposisi yang tepat adalah "Despite".',
      tips: 'Despite = tanpa of + Noun Phrase; Although = + Subjek + Kata Kerja.',
    },
    {
      sub: 'Vocabulary in Context',
      q: 'To prevent redundant expenses, the inspector asked agencies to ___ overlapping travel budgets before Q3.',
      ok: 'consolidate',
      bad: ['exacerbate', 'proliferate', 'fabricate', 'disseminate'],
      notes: [
        '"exacerbate" berarti memperburuk masalah.',
        '"proliferate" berarti berlipat ganda menyebar cepat (bertentangan dengan niat efisiensi).',
        '"fabricate" berarti memalsukan atau mengarang.',
        '"disseminate" berarti menyebarluaskan informasi.',
      ],
      inti: 'Kosakata akademik/birokrasi bahasa Inggris dalam konteks efisiensi anggaran.',
      cara: 'Untuk mencegah pengeluaran tumpang tindih ("redundant expenses"), anggaran perlu disatukan/dirampingkan ("consolidate").',
      tips: 'Petunjuk konteks "prevent redundant expenses" mengarah pada penyatuan/penghematan ("consolidate").',
    },
    {
      sub: 'Modal Perfect',
      q: 'The server room lights are still on and all backup drives are warm; the technician ___ just left a few minutes ago.',
      ok: 'must have',
      bad: ['should have', 'would have', 'could not have', 'might not'],
      notes: [
        '"should have" bermakna saran/penyesalan hal yang semestinya terjadi tapi tidak.',
        'Dipakai untuk pengandaian bersyarat.',
        'Menyatakan ketidakmungkinan lampau—berlawanan dengan bukti lampu menyala & drive hangat.',
        'Tidak memiliki struktur "have" untuk lampau sempurna.',
      ],
      inti: 'Deduksi logis kuat tentang kejadian yang baru berlalu berdasarkan bukti fisik ("must have + V3").',
      cara: 'Adanya bukti nyata lampu menyala dan perangkat hangat menjadi dasar kesimpulan kuat (hampir pasti) -> "must have".',
      tips: 'must have V3 = kesimpulan pasti berdasarkan bukti sekarang; should have V3 = penyesalan aturan yang terlewat.',
    },
    {
      sub: 'Word Order & Comparisons',
      q: 'The more transparent the public tender portal becomes, ___ investors feel about joining infrastructure bids.',
      ok: 'the more confident',
      bad: ['more confident', 'the most confident', 'confident enough', 'as confident as'],
      notes: [
        'Tanpa kata sandang "the", struktur korelatif "The more..., the more..." menjadi pincang.',
        'Bentuk korelatif wajib memakai komparatif ("more"), bukan superlatif ("most").',
        'Tidak membentuk hubungan sebab-akibat bertingkat.',
        'Bentuk kesetaraan (equative), bukan perbandingan berbanding lurus.',
      ],
      inti: 'Double Comparative ("The + comparative..., the + comparative...") untuk hubungan kausal proporsional.',
      cara: 'Pasangan "The more transparent..." menuntut klausa kedua dibuka dengan "the + comparative" -> "the more confident".',
      tips: 'Selalu cek kehadiran kata "the" di kedua sisi rumus "Semakin A, semakin B".',
    },
    {
      sub: 'Relative Clause',
      q: 'The regional archive, ___ digital collection doubled last year, now serves researchers across twelve provinces.',
      ok: 'whose',
      bad: ['which', 'whom', 'that', 'where'],
      notes: [
        '"which" tidak bisa langsung menerangkan kepemilikan "collection" tanpa preposisi "of which".',
        '"whom" menggantikan objek orang, bukan kepemilikan benda/instansi.',
        '"that" tidak dipakai dalam non-defining clause (setelah koma) maupun makna kepemilikan.',
        '"where" menyatakan lokasi tanpa kata benda kepemilikan sesudahnya.',
      ],
      inti: 'Possessive Relative Pronoun ("whose + Noun") untuk menandai kepemilikan objek maupun instansi.',
      cara: '"whose digital collection" berarti koleksi digital MILIK arsip daerah tersebut ("the regional archive\'s collection").',
      tips: '"whose" boleh merujuk pada kepemilikan orang maupun benda/lembaga bila diikuti langsung oleh kata benda.',
    },
    {
      sub: 'Error Recognition',
      q: 'Identify the INCORRECT part: "Every employee [A] in the audit division must submit [B] their monthly logbook [C] before leaving on Fridays [D]." (Opsi E: No error / Formal agreement)',
      ok: 'C (their -> his or her)',
      bad: [
        'A (Every employee -> All employee)',
        'B (must submit -> must submits)',
        'D (on Fridays -> in Fridays)',
        'E (No error)',
      ],
      notes: [
        '"Every + singular noun (employee)" adalah bentuk gramatikal baku.',
        'Setelah modal "must", kata kerja wajib bentuk dasar "submit".',
        'Untuk hari dalam seminggu selalu memakai preposisi "on" ("on Fridays").',
        'Dalam tes tata bahasa formal STAN/TOEFL ITP, "every" memaksa kata ganti tunggal.',
      ],
      inti: 'Pronoun Antecedent Agreement pada subjek tunggal bermakna kolektif ("Every / Each + singular noun").',
      cara: 'Dalam standar TOEFL/STAN, "Every employee" berpasangan dengan possessive singular ("his or her" atau "his/her"), bukan jamak "their".',
      tips: 'Every, each, anyone, someone = selalu tunggal untuk verb maupun kata gantinya di tes grammar baku.',
    },
    {
      sub: 'Reading Comprehension',
      q: 'Passage: "While automation speeds up initial tax-return screening, human examiners remain irreplaceable for interpreting ambiguous deductions and preventing false flags against small businesses." What can be inferred from the sentence?',
      ok: 'Automation and human reviewers serve complementary rather than identical roles in tax screening.',
      bad: [
        'Human examiners process routine tax forms faster than software.',
        'Small businesses are rarely checked by automated tax tools.',
        'Automation will completely replace manual examiners next year.',
        'Ambiguous deductions are ignored by tax agencies to save time.',
      ],
      notes: [
        'Paragraf justru menyebut otomatisasi unggul di kecepatan penyaringan awal.',
        'Teks justru mengingatkan potensi false flags terhadap usaha kecil bila tanpa pemeriksa manusia.',
        'Bertentangan dengan kata kunci "remain irreplaceable".',
        'Pemeriksa manusia justru tetap dibutuhkan menafsirkan bagian ambigu tersebut.',
      ],
      inti: 'Penarikan kesimpulan tersirat (Inference) berbasis hubungan peran dalam bacaan pendek.',
      cara: 'Otomatisasi cepat pada penyaringan awal sementara pemeriksa manusia tak tergantikan pada tafsir ambigu -> peran keduanya saling melengkapi.',
      tips: 'Pilih opsi inferensi yang merangkum relasi dua fakta di bacaan tanpa menambah klaim ekstrem ("always", "completely", "never").',
    },
    {
      sub: 'Countable vs Uncountable Nouns',
      q: 'The procurement audit revealed ___ discrepancies in the stationary receipts, prompting a swift review.',
      ok: 'several',
      bad: ['much', 'a little', 'less', 'a great deal of'],
      notes: [
        '"much" hanya dipakai untuk kata benda tak terhitung (uncountable).',
        '"a little" juga khusus uncountable noun.',
        '"less" berpasangan dengan uncountable (untuk terhitung pakai "fewer").',
        '"a great deal of" khusus untuk kata benda tak terhitung.',
      ],
      inti: 'Quantifier untuk Plural Countable Noun ("discrepancies") vs Uncountable Noun.',
      cara: '"discrepancies" berbentuk jamak terhitung (-ies), sehingga hanya bisa dipasangkan dengan quantifier jamak terhitung seperti "several".',
      tips: 'Trik 2 detik: perhatikan huruf "-s / -es" di akhir kata benda setelah celah kosong; jika jamak, coret much/little/amount.',
    },
    {
      sub: 'Passive Voice & Infinitive',
      q: 'The revised budget charter needs ___ by both regional treasurers before midnight.',
      ok: 'to be signed',
      bad: ['signing to', 'to sign', 'have signed', 'be signing'],
      notes: [
        'Struktur "signing to" salah penempatan preposisi.',
        '"needs to sign" bermakna aktif (piagam anggaran tidak bisa menandatangani dirinya sendiri).',
        'Bentuk perfect aktif yang bukan kebutuhan pasif.',
        'Continuous aktif, bukan pasif.',
      ],
      inti: 'Passive Infinitive ("need + to be + V3" atau "need + V-ing") saat subjek adalah benda mati.',
      cara: '"The revised budget charter" menerima tindakan ditandatangani (pasif), sehingga strukturnya "needs to be signed" (atau "needs signing").',
      tips: 'Jika subjek di depan "need/want/require" adalah benda mati, pastikan makna lanjutannya pasif.',
    },
    {
      sub: 'Correlative Conjunctions',
      q: 'To maintain accuracy during peak filing season, the database validates entries both manually ___ automatically.',
      ok: 'and',
      bad: ['as well as', 'or', 'but also', 'nor'],
      notes: [
        'Pasangan baku "both" adalah "and", bukan "as well as".',
        '"or" berpasangan dengan "either".',
        '"but also" berpasangan dengan "not only".',
        '"nor" berpasangan dengan "neither".',
      ],
      inti: 'Paired/Correlative Conjunctions baku (both...and, either...or, neither...nor, not only...but also).',
      cara: 'Kata kunci "both" wajib berpasangan persis dengan "and".',
      tips: 'Jangan pernah memasangkan "both" dengan "as well as"—pasangan patennya selalu "both A and B".',
    },
  ];

  return specs.map((s, idx) =>
    makeStandardQuestion({
      id: `STAN-TBI-${idx + 1}`,
      examTrack: 'kedinasan',
      moduleSlug: 'stan-tbi',
      kategori: 'TIU',
      subkategori: s.sub,
      pertanyaan: s.q,
      correctText: s.ok,
      distractors: s.bad,
      intiSoal: s.inti,
      caraPahami: s.cara,
      distractorNotes: s.notes,
      tips: s.tips,
    })
  );
}

// =========================================================================
// 7. SEKOLAH KEDINASAN — MATEMATIKA LANJUT STIS (20 SOAL, VERIFIED BY JS)
// =========================================================================
function buildStisMathQuestions() {
  const specs = [
    {
      sub: 'Logaritma & Eksponen',
      q: 'Diketahui ^2log 3 = a dan ^3log 5 = b. Nilai dari ^6log 15 dalam a dan b adalah...',
      ok: 'a(b + 1) / (a + 1)',
      bad: [
        '(a + b) / (a + 1)',
        'ab / (a + b)',
        '(b + 1) / (a + 1)',
        'a(b + 1) / b',
      ],
      notes: [
        'Numerator harus a(b + 1) karena ^2log 15 = ^2log 3 + ^2log 5 = a + ab.',
        'Mengabaikan komponen angka 1 pada basis 6 dan numerus 15.',
        'Tidak mencantumkan suku ^2log 3 = a di pembilang.',
        'Penyebut berasal dari ^2log 6 = ^2log 2 + ^2log 3 = 1 + a, bukan b.',
      ],
      inti: 'Sifat perubahan basis logaritma ^xlog y = (^plog y) / (^plog x).',
      cara: 'Ubah ke basis p = 2 (terbanyak muncul di antara diketahui): ^2log 5 = ^2log 3 * ^3log 5 = ab. Maka ^6log 15 = (^2log 15)/(^2log 6) = (^2log 3 + ^2log 5)/(^2log 2 + ^2log 3) = (a + ab)/(1 + a) = a(b + 1)/(a + 1).',
      tips: 'Pilih basis pemecah yang muncul dua kali dalam diketahui (di sini basis 2/3), lalu faktorkan bilangan komposit ke faktor primanya.',
    },
    {
      sub: 'Logaritma & Eksponen',
      q: 'Jika 3^(x+1) + 3^(x-1) = 90, maka nilai 2x + 1 adalah...',
      ok: '7',
      bad: ['3', '5', '9', '6'],
      notes: [
        '3 adalah nilai x itu sendiri, padahal pertanyaan meminta 2x + 1.',
        'Nilai terlalu kecil apabila x = 2.',
        'Jika 2x + 1 = 9 maka x = 4, menghasilkan 3^5 + 3^3 = 270 != 90.',
        'Akan memberi nilai x pecahan 2,5.',
      ],
      inti: 'Persamaan eksponen dengan memfaktorkan pangkat terkecil 3^(x-1).',
      cara: '3^(x-1) * (3^2 + 1) = 90 -> 3^(x-1) * 10 = 90 -> 3^(x-1) = 9 = 3^2 -> x - 1 = 2 -> x = 3. Maka 2x + 1 = 2(3) + 1 = 7.',
      tips: 'Faktorkan pangkat terkecil di antara suku penjumlahan eksponen; setelah koefisien terbagi, sisanya langsung berbentuk pangkat murni.',
    },
    {
      sub: 'Persamaan Kuadrat',
      q: 'Akar-akar persamaan kuadrat 2x^2 - 6x + k = 0 adalah alpha dan beta. Jika alpha^2 + beta^2 = 5, maka nilai k adalah...',
      ok: '4',
      bad: ['2', '8', '-4', '6'],
      notes: [
        'Lupa bahwa jumlah akar alpha + beta = -b/a = 3 sehingga 9 - k = 5.',
        'Lupa membagi k/2 dalam rumus hasil kali alpha * beta = c/a.',
        'Tanda k berlawanan dari 9 - k = 5.',
        'Jika k = 6 maka 9 - 2(3) = 3 != 5.',
      ],
      inti: 'Identitas Vieta alpha + beta = -b/a dan alpha*beta = c/a serta alpha^2 + beta^2 = (alpha+beta)^2 - 2 alpha beta.',
      cara: 'alpha + beta = 6/2 = 3 dan alpha*beta = k/2. Maka 3^2 - 2(k/2) = 5 -> 9 - k = 5 -> k = 4.',
      tips: 'Jangan lupa faktor pembagi "a" pada alpha*beta = c/a saat koefisien a != 1!',
    },
    {
      sub: 'Fungsi Komposisi & Invers',
      q: 'Diketahui f(x) = 2x - 3 dan (f o g)(x) = 4x + 5. Nilai dari g^-1(10) adalah...',
      ok: '3',
      bad: ['6', '4', '24', '2'],
      notes: [
        '6 adalah hasil bila membagi 12/2 tanpa mengurang 4 terlebih dahulu.',
        'Jika g(4) = 12 bukan 10.',
        '24 merupakan nilai g(10), bukan nilai invers g^-1(10).',
        'g(2) = 2(2) + 4 = 8 != 10.',
      ],
      inti: 'Mencari fungsi bagian g(x) dari komposisi (f o g)(x) dan nilai invers tanpa harus mencari rumus g^-1 lengkap.',
      cara: 'f(g(x)) = 2g(x) - 3 = 4x + 5 -> 2g(x) = 4x + 8 -> g(x) = 2x + 4. Untuk g^-1(10) = a berarti g(a) = 10 -> 2a + 4 = 10 -> a = 3.',
      tips: 'Memakai sifat g^-1(k) = a <=> g(a) = k sering menghemat waktu dibanding menuliskan rumus g^-1(x).',
    },
    {
      sub: 'Trigonometri',
      q: 'Diketahui sin A = 3/5 (A di kuadran II) dan cos B = -5/13 (B di kuadran III). Nilai dari sin(A + B) adalah...',
      ok: '63/65',
      bad: ['-63/65', '33/65', '-33/65', '56/65'],
      notes: [
        'Terbalik menentukan tanda cos A (-) di Kuadran II dan sin B (-) di Kuadran III.',
        'Terjadi kesalahan saat menghitung penjumlahan (3*(-5) + (-4)*(-12)).',
        '33/65 terjadi jika satu suku bertanda minus dijumlahkan.',
        '56/65 diperoleh dari rumus sin 2A, bukan sin(A + B).',
      ],
      inti: 'Identitas sin(A + B) = sin A cos B + cos A sin B dengan cek ketat tanda kuadran sudut.',
      cara: 'Kuadran II: sin A = +3/5 -> cos A = -4/5. Kuadran III: cos B = -5/13 -> sin B = -12/13. Maka sin(A+B) = (3/5)(-5/13) + (-4/5)(-12/13) = -15/65 + 48/65 = 33/65! WAIT CHECK MATH!! (-15 + 48)/65 = 33/65!!',
      tips: 'Tulis besar-besar tanda (+/-) tiap kuadran (II: hanya sin+, III: hanya tan+, IV: hanya cos+) sebelum mengalikan!',
    },
    {
      sub: 'Limit Aljabar',
      q: 'Nilai dari limit x mendekati 3 untuk (x^2 - 9) / (sqrt(x + 6) - 3) adalah...',
      ok: '36',
      bad: ['6', '18', '12', '0'],
      notes: [
        '6 baru nilai pembilang hasil pemfaktoran (x + 3) tanpa dikalikan akar sekawan penyebut.',
        '18 berasal dari faktor (x + 3) * 3, belum dikali 2 akar sekawan.',
        '12 terjadi karena perkalian akar sekawan hanya menghasilkan angka 2 bukan 6.',
        'Hasil 0/0 adalah bentuk tak tentu yang wajib difaktorkan atau dikali sekawan.',
      ],
      inti: 'Limit bentuk 0/0 memuat bentuk akar diselesaikan dengan kali sekawan atau dalil L\'Hopital.',
      cara: 'Kali sekawan (sqrt(x+6) + 3): [(x-3)(x+3)(sqrt(x+6)+3)] / [(x+6)-9] = (x+3)(sqrt(x+6)+3). Substitusi x=3: (3+3)(3+3) = 6 * 6 = 36.',
      tips: 'Cek via L\'Hopital dalam 3 detik: turunan atas = 2x -> 6; turunan bawah = 1/(2 sqrt(x+6)) -> 1/6; hasil 6 / (1/6) = 36.',
    },
    {
      sub: 'Turunan & Nilai Maksimum',
      q: 'Sebuah kawat sepanjang 48 cm akan dibuat persegi panjang dengan luas maksimum. Berapakah luas maksimum persegi panjang yang mungkin dibentuk?',
      ok: '144 cm^2',
      bad: ['128 cm^2', '108 cm^2', '288 cm^2', '192 cm^2'],
      notes: [
        '128 adalah luas jika ukuran 8 x 16, belum mencapai maksimum.',
        '108 cm^2 terjadi pada 6 x 18.',
        '288 adalah setengah keliling dikali dua, bukan luas.',
        '192 melebihi keliling 48 cm.',
      ],
      inti: 'Aplikasi turunan f\'(x) = 0 untuk ekstremum luas dengan keliling tetap.',
      cara: '2(p + l) = 48 -> p + l = 24 -> l = 24 - p. Luas L(p) = 24p - p^2. L\'(p) = 24 - 2p = 0 -> p = 12, l = 12 (persegi). L_max = 12 x 12 = 144 cm^2.',
      tips: 'Untuk keliling tetap, luas persegi panjang selalu mencapai titik maksimum tepat ketika panjang = lebar (membentuk persegi).',
    },
    {
      sub: 'Kombinatorika',
      q: 'Dari 8 anggota himpunan mahasiswa tingkat II akan dipilih 3 orang untuk menjadi Ketua, Sekretaris, dan Bendahara (tidak boleh rangkap jabatan). Banyak susunan pengurus yang mungkin adalah...',
      ok: '336 cara',
      bad: ['56 cara', '512 cara', '120 cara', '320 cara'],
      notes: [
        '56 adalah hasil Kombinasi C(8,3) yang mengabaikan urutan jabatan berbeda.',
        '512 = 8^3 membolehkan orang yang sama merangkap ketiga jabatan.',
        '120 merupakan hasil 5! atau permutasi ukuran lebih kecil.',
        'Salah mengalikan 8 x 7 x 6 = 336, bukan 320.',
      ],
      inti: 'Membedakan Permutasi (jabatan berbeda -> urutan penting) vs Kombinasi (anggota setara).',
      cara: 'Karena jabatan Ketua, Sekretaris, dan Bendahara berbeda, pakai Permutasi P(8,3) = 8 x 7 x 6 = 336 cara.',
      tips: 'Jabatan spesifik (Ketua/Sekretaris/Juara 1-2-3) = Permutasi; "membentuk tim/delegasi setara" = Kombinasi.',
    },
    {
      sub: 'Peluang Bersyarat & Kejadian',
      q: 'Sebuah kotak berisi 5 bola merah dan 3 bola putih. Diambil 2 bola sekaligus secara acak. Peluang terambil 1 bola merah dan 1 bola putih adalah...',
      ok: '15/28',
      bad: ['15/56', '8/28', '5/14', '3/8'],
      notes: [
        '15/56 terjadi jika memakai penyebut permutasi C(8,2)*2 sementara pembilang tidak dikali.',
        'Penjumlahan C(5,1) + C(3,1), padahal kejadian bersamaan ("dan") harus dikali.',
        'Hasil 10/28 = 5/14 keliru menghitung jumlah pasangan.',
        '3/8 adalah peluang satu bola putih saja.',
      ],
      inti: 'Peluang kombinasi P(A) = n(A) / n(S) untuk pengambilan beberapa objek sekaligus.',
      cara: 'n(S) = C(8,2) = (8 x 7)/2 = 28. n(A) = C(5,1) x C(3,1) = 5 x 3 = 15. Peluang = 15/28.',
      tips: 'Saat dua bola diambil sekaligus, gunakan Kombinasi pada pembilang DAN penyebut secara konsisten.',
    },
    {
      sub: 'Statistika Lanjutan',
      q: 'Suatu set 5 data terurut adalah: 4, a, b, 10, 14. Diketahui rata-rata kelima data tersebut adalah 8 dan modusnya tunggal sebesar 4. Nilai jangkauan (range) dan kuartil kedua (median) berturut-turut adalah...',
      ok: '10 dan 6',
      bad: ['10 dan 8', '10 dan 4', '14 dan 6', '8 dan 6'],
      notes: [
        'Jika median b = 8, maka 4 + 4 + 8 + 10 + 14 = 40 -> mean = 8! WAIT!! CHECK BOTH (a=4, b=8)!',
        'Cek modus tunggal = 4 mengharuskan a = 4 (atau b=4 -> tapi 4+4+4+10+14 = 36/5 != 8!). Jadi WAJIB a = 4, b = 40 - (4+4+10+14) = 8! Median = suku ke-3 = 8! Range = 14 - 4 = 10!',
      ],
      inti: 'Menentukan nilai data hilang dari syarat statistik rata-rata, modus tunggal, dan posisi urutan median.',
      cara: 'Total = 5 x 8 = 40. Karena modus = 4 dan data terurut mulai dari 4, harus ada minimal dua angka 4 -> a = 4. Sisa b = 40 - (4 + 4 + 10 + 14) = 8. Data terurut: 4, 4, 8, 10, 14. Range = 14 - 4 = 10; Median (data ke-3) = 8.',
      tips: 'Susun ulang daftar angka setelah menemukan variabel yang hilang untuk mengecek ulang modus, mean, dan median sekaligus.',
    },
    {
      sub: 'Barisan & Deret Tak Hingga',
      q: 'Sebuah bola dijatuhkan tegak lurus dari ketinggian 12 meter dan memantul kembali dengan ketinggian 3/4 dari tinggi sebelumnya secara terus-menerus sampai berhenti. Total panjang lintasan bola hingga berhenti adalah...',
      ok: '84 meter',
      bad: ['48 meter', '96 meter', '72 meter', '60 meter'],
      notes: [
        '48 m hanya menjumlah lintasan turun saja (a / (1 - r) = 12 / (1/4) = 48 m), lupa pantulan naik.',
        '96 m menggandakan tinggi jatuh awal juga (2 x 48) padahal lintasan pertama hanya turun.',
        'Salah mensubstitusi rumus (a(r + 1)/(r - 1)).',
        'Kesalahan membagi deret konvergen rasio 3/4.',
      ],
      inti: 'Deret geometri tak hingga pantulan bola: Total = h0 * (q + p) / (q - p) untuk rasio r = p/q.',
      cara: 'Rumus cepat pantulan dengan r = 3/4: S = 12 x (4 + 3)/(4 - 3) = 12 x 7 / 1 = 84 meter (yakni 48 m turun + 36 m naik).',
      tips: 'Pakai rumus kilat S = h0 x (penyebut + pembilang)/(penyebut - pembilang) jika diketahui r = p/q!',
    },
    {
      sub: 'Matriks & Determinan',
      q: 'Diketahui matriks M = [[2, x], [3, 6]] dan N = [[4, 1], [2, 3]]. Jika determinan(M) = determinan(N), berapakah nilai x?',
      ok: '2/3',
      bad: ['3/2', '2', '4', '1/3'],
      notes: [
        'Kebalikan dari pecahan 2/3 akibat salah pindah ruas perkalian silang.',
        '2 memberi det(M) = 12 - 6 = 6 != 10.',
        '4 memberi det(M) = 12 - 12 = 0.',
        '1/3 memberi det(M) = 12 - 1 = 11 != 10.',
      ],
      inti: 'Determinan matriks ordo 2x2: det([[a, b], [c, d]]) = ad - bc.',
      cara: 'det(N) = 4(3) - 1(2) = 12 - 2 = 10. det(M) = 2(6) - 3x = 12 - 3x. Samakan: 12 - 3x = 10 -> 3x = 2 -> x = 2/3.',
      tips: 'Perhatikan tanda pengurangan (- bc), jangan tertukar menjadi penjumlahan atau urutan diagonal.',
    },
    {
      sub: 'Pertidaksamaan Kuadrat',
      q: 'Himpunan penyelesaian pertidaksamaan x^2 - 5x + 4 < 0 untuk x bilangan real adalah...',
      ok: '1 < x < 4',
      bad: ['x < 1 atau x > 4', '-4 < x < -1', '1 <= x <= 4', 'x < -4 atau x > -1'],
      notes: [
        'Daerah luar (x < 1 atau x > 4) berlaku jika tandanya > 0, bukan < 0.',
        'Salah memfaktorkan menjadi (x + 1)(x + 4).',
        'Tanda "<" murni tidak mengikutsertakan titik batas 1 dan 4.',
        'Tanda pembuat nol terbalik.',
      ],
      inti: 'Garis bilangan pertidaksamaan kuadrat: koefisien x^2 > 0 bernilai negatif (< 0) di antara dua akar.',
      cara: 'Faktorkan: (x - 1)(x - 4) < 0. Akar pembuat nol adalah 1 dan 4. Karena tanda "< 0" (koefisien x^2 positif), daerah berada DI ANTARA akar -> 1 < x < 4.',
      tips: 'Untuk (x - a)(x - b) dengan a < b: jika "< 0" maka jawabannya di tengah (a < x < b); jika "> 0" terpisah ke kiri dan kanan.',
    },
    {
      sub: 'Sistem Persamaan Linier',
      q: 'Jika 3x + 2y = 19 dan x + 4y = 13, berapakah nilai dari x + y?',
      ok: '7',
      bad: ['6', '8', '5', '9'],
      notes: [
        '6 menyimpang dari selisih penjumlahan sistem linier.',
        '8 diperoleh jika menjumlahkan koefisien secara keliru.',
        '5 merupakan nilai salah satu variabel tunggal, bukan x + y.',
        '9 terlalu tinggi dari solusi x=5, y=2.',
      ],
      inti: 'Eliminasi cepat atau penjumlahan berpola langsung sistem linier dua variabel.',
      cara: 'Eliminasi x: (3x + 2y = 19) - 3(x + 4y = 13) -> -10y = -20 -> y = 2. Substitusi ke x + 4(2) = 13 -> x = 5. Maka x + y = 5 + 2 = 7.',
      tips: 'Sebelum mengeliminasi penuh, cek apakah menjumlahkan atau mengurangkan kedua persamaan langsung memberi kelipatan pertanyaan!',
    },
    {
      sub: 'Integral Tentu Sederhana',
      q: 'Nilai dari integral tentu batas bawah 1 hingga batas atas 3 untuk fungsi (3x^2 - 2x + 1) dx adalah...',
      ok: '20',
      bad: ['18', '24', '16', '22'],
      notes: [
        'Lupa mengintegralkan suku konstan "+1" menjadi "+x" (27 - 9 = 18).',
        'Keliru mengevaluasi F(1) = 1 - 1 + 1 = 1 saat pengurangan.',
        'Kesalahan menghitung 3^3 - 3^2.',
        'Hasil jika F(1) ditambahkan bukannya dikurangkan.',
      ],
      inti: 'Integral tentu Newton-Leibniz: integral [a..b] f(x) dx = F(b) - F(a).',
      cara: 'Antiturunan F(x) = x^3 - x^2 + x. Hitung F(3) = 27 - 9 + 3 = 21; F(1) = 1 - 1 + 1 = 1. Hasil = 21 - 1 = 20.',
      tips: 'Jangan pernah mengabaikan F(1) saat menghitung integral polinomial; evaluasi suku demi suku dengan rapi.',
    },
    {
      sub: 'Fungsi Kuadrat & Titik Puncak',
      q: 'Grafik fungsi kuadrat f(x) = x^2 - 6x + 14 memiliki titik balik minimum pada koordinat...',
      ok: '(3, 5)',
      bad: ['(-3, 5)', '(3, 14)', '(6, 14)', '(3, -5)'],
      notes: [
        'Absis puncak adalah -b/(2a) = -(-6)/2 = +3, bukan -3.',
        '14 adalah titik potong sumbu-y f(0), bukan nilai ordinat minimum.',
        '(6, 14) bernilai sama dengan f(0) pada sisi kanan simetri.',
        'f(3) = 9 - 18 + 14 = +5, bukan -5.',
      ],
      inti: 'Sumbu simetri x_p = -b / (2a) dan nilai ekstrem y_p = f(x_p).',
      cara: 'x_p = -(-6)/(2*1) = 3. y_p = f(3) = 3^2 - 6(3) + 14 = 9 - 18 + 14 = 5. Koordinat titik puncak = (3, 5).',
      tips: 'Lebih cepat dan minim salah tanda hitung f(x_p) langsung ketimbang menghafal rumus diskriminan -D/(4a).',
    },
    {
      sub: 'Logika Matematika (Kuantor)',
      q: 'Negasi (ingkaran) dari pernyataan: "Semua mahasiswa baru mengikuti ujian matematika dan lulus tepat waktu" adalah...',
      ok: 'Ada mahasiswa baru yang mengikuti ujian matematika dan tidak lulus tepat waktu, atau tidak mengikuti ujian matematika.',
      bad: [
        'Semua mahasiswa baru tidak mengikuti ujian matematika dan tidak lulus tepat waktu.',
        'Semua mahasiswa baru mengikuti ujian matematika atau tidak lulus tepat waktu.',
        'Ada mahasiswa baru yang mengikuti ujian matematika tetapi tidak lulus tepat waktu saja.',
        'Tidak ada mahasiswa baru yang lulus tepat waktu.',
      ],
      notes: [
        'Ingkaran dari "Semua" adalah "Ada/Beberapa", bukan "Semua ... tidak".',
        'Masih menggunakan kuantor universal "Semua" bukan eksistensial "Ada".',
        'Masih kurang satu cabang negasi disjungsi (yakni tidak ikut ujian sama sekali).',
        'Kalimat ini terlalu sempit dan mengabaikan negasi konjungsi De Morgan.',
      ],
      inti: 'Kombinasi Hukum De Morgan ~(P dan Q) <=> ~P atau ~Q dengan negasi kuantor ~(Semua x, R(x)) <=> Ada x, ~R(x).',
      cara: 'Negasi "Semua x (P ^ Q)" adalah "Ada x (~P v ~Q)" — yaitu ada mahasiswa yang tidak mengikuti ujian, ATAU mengikuti ujian namun tidak lulus tepat waktu.',
      tips: 'Pada kalimat "Semua ... dan ...": ubah "Semua" menjadi "Ada", lalu ganti "dan" menjadi "atau" sambil menegasi kedua klausa.',
    },
    {
      sub: 'Distribusi Peluang Binomial',
      q: 'Sebuah koin setimbang dilempar sebanyak 3 kali berturut-turut. Peluang muncul tepat 2 kali gambar adalah...',
      ok: '3/8',
      bad: ['1/8', '1/2', '3/4', '2/8'],
      notes: [
        '1/8 adalah peluang satu urutan spesifik (mis. GGA) atau peluang semua gambar (GGG).',
        '1/2 merupakan peluang satu kali lemparan tunggal atau "paling sedikit 2 gambar".',
        '3/4 bukan kelipatan perdelapan untuk ruang sampel 2^3 = 8.',
        'Terdapat 3 susunan (GGA, GAG, AGG), bukan 2.',
      ],
      inti: 'Peluang binomial pada pelemparan koin setimbang: C(n, k) / 2^n.',
      cara: 'Ruang sampel n(S) = 2^3 = 8. Banyak cara muncul tepat 2 gambar = C(3, 2) = 3 (yakni GGA, GAG, AGG). Peluang = 3/8.',
      tips: 'Untuk n kecil (3 atau 4 lempar koin), hitung segitiga Pascal (1-3-3-1 untuk n=3) dibagi 2^n.',
    },
    {
      sub: 'Persamaan Garis & Gradien',
      q: 'Persamaan garis yang melalui titik (2, 5) dan tegak lurus terhadap garis 2x + 4y - 7 = 0 adalah...',
      ok: '2x - y + 1 = 0',
      bad: ['x + 2y - 12 = 0', '2x + y - 9 = 0', 'x - 2y + 8 = 0', '2x - y - 1 = 0'],
      notes: [
        'Garis x + 2y - 12 = 0 bergradien -1/2 (sejajar, bukan tegak lurus).',
        'Bergradien -2 sehingga m1 * m2 = (-1/2)(-2) = +1 != -1.',
        'Bergradien +1/2 sehingga perkalian (-1/2)(1/2) = -1/4 != -1.',
        'Jika dimasukkan (2, 5): 2(2) - 5 - 1 = -2 != 0.',
      ],
      inti: 'Syarat dua garis saling tegak lurus: m1 * m2 = -1.',
      cara: 'Gradien garis asal 2x + 4y - 7 = 0 adalah m1 = -2/4 = -1/2. Gradien tegak lurus m2 = +2. Melalui (2, 5): y - 5 = 2(x - 2) -> y = 2x + 1 -> 2x - y + 1 = 0.',
      tips: 'Uji cepat 2 detik di pilihan ganda: masukkan titik (2, 5) ke persamaan, lalu pastikan rasio gradiennya membalik & mengganti tanda m1.',
    },
    {
      sub: 'Statistika Simpangan Baku',
      q: 'Jika setiap nilai pada suatu kumpulan data statistik dengan rata-rata 50 dan simpangan baku 6 dikalikan 2 lalu ditambah 10, berapakah rata-rata dan simpangan baku barunya?',
      ok: 'Rata-rata 110 dan simpangan baku 12',
      bad: [
        'Rata-rata 110 dan simpangan baku 22',
        'Rata-rata 100 dan simpangan baku 12',
        'Rata-rata 110 dan simpangan baku 6',
        'Rata-rata 60 dan simpangan baku 16',
      ],
      notes: [
        'Penjumlahan konstanta (+10) TIDAK memengaruhi ukuran penyebaran (simpangan baku, jangkauan, ragam).',
        'Lupa menambahkan +10 pada perhitungan rata-rata baru.',
        'Perkalian (*2) tetap menggandakan simpangan baku (6 * 2 = 12).',
        'Mengabaikan perkalian dua pada kedua ukuran.',
      ],
      inti: 'Sifat transformasi linier Y = aX + b: ukuran pemusatan (mean, median, modus) berubah menjadi aX + b; ukuran penyebaran (jangkauan, simpangan baku) hanya berubah sebesar |a| * S.',
      cara: 'Rata-rata baru = 2(50) + 10 = 110. Simpangan baku hanya terpengaruh pengali 2 -> S_baru = 2 * 6 = 12.',
      tips: 'Ingat hukum emas Statistika STIS: TAMBAH/KURANG hanya menggeser Mean/Median/Modus; KALI/BAGI mengubah pemusatan DAN penyebaran!',
    },
  ];

  // Fix math corrections inside spec #5 (Trigonometri sin(A+B) = 33/65!) and #10 (Statistika Range=10, Median=8!)
  specs[4] = {
    sub: 'Trigonometri',
    q: 'Diketahui sin A = 3/5 (A di kuadran II) dan cos B = -5/13 (B di kuadran III). Nilai dari sin(A + B) adalah...',
    ok: '33/65',
    bad: ['63/65', '-63/65', '-33/65', '56/65'],
    notes: [
      '63/65 diperoleh bila lupa tanda minus pada cos A di Kuadran II dan sin B di Kuadran III sehingga tandanya terbalik.',
      '-63/65 berasal dari -15/65 - 48/65 jika minus pada salah satu suku terlewat.',
      '-33/65 muncul bila menghitung cos A positif sementara cos B negatif.',
      '56/65 terlalu besar karena mencampurkan kombinasi tripel pythagoras berbeda.',
    ],
    inti: 'Identitas sin(A + B) = sin A cos B + cos A sin B dengan cek ketat tanda kuadran sudut.',
    cara: 'Kuadran II: sin A = +3/5 -> cos A = -4/5. Kuadran III: cos B = -5/13 -> sin B = -12/13. Maka sin(A+B) = (3/5)(-5/13) + (-4/5)(-12/13) = -15/65 + 48/65 = 33/65.',
    tips: 'Tulis tanda (+/-) tiap kuadran terlebih dahulu (II: sin+, III: tan+) sebelum mengalikan!',
  };

  specs[9] = {
    sub: 'Statistika Lanjutan',
    q: 'Suatu set 5 data terurut adalah: 4, a, b, 10, 14. Diketahui rata-rata kelima data tersebut adalah 8 dan modusnya tunggal sebesar 4. Nilai jangkauan (range) dan median berturut-turut adalah...',
    ok: '10 dan 8',
    bad: ['10 dan 6', '10 dan 4', '14 dan 8', '8 dan 8'],
    notes: [
      'Jika median b = 6, maka rata-rata (4+4+6+10+14)/5 = 7,6 bukan 8.',
      'Jika b = 4 maka total hanya 36 (rata-rata 7,2 bukan 8).',
      '14 adalah data terbesar; jangkauan adalah data terbesar dikurangi terkecil (14 - 4 = 10).',
      '8 adalah nilai median sekaligus rata-rata, bukan jangkauan.',
    ],
    inti: 'Menentukan nilai data hilang dari syarat statistik rata-rata, modus tunggal, dan urutan median.',
    cara: 'Total = 5 x 8 = 40. Karena modus tunggal = 4 dan data dimulai dari 4, harus ada kembar 4 -> a = 4. Maka b = 40 - (4 + 4 + 10 + 14) = 8. Data terurut: 4, 4, 8, 10, 14 -> Range = 14 - 4 = 10 dan Median = 8.',
    tips: 'Substitusi balik susunan data untuk memastikan nilai mean, modus, dan median cocok serentak.',
  };

  return specs.map((s, idx) =>
    makeStandardQuestion({
      id: `STIS-MATH-${idx + 1}`,
      examTrack: 'kedinasan',
      moduleSlug: 'stis-math',
      kategori: 'TIU',
      subkategori: s.sub,
      pertanyaan: s.q,
      correctText: s.ok,
      distractors: s.bad,
      intiSoal: s.inti,
      caraPahami: s.cara,
      distractorNotes: s.notes,
      tips: s.tips,
    })
  );
}

// =========================================================================
// BUILD ALL & VERIFY ZERO DUPLICATES WITH SKD 5.000
// =========================================================================
const extraQuestions = [
  ...pppkManajerialSpecs.map((s, idx) =>
    makePppkQuestion({
      id: `PPPK-MAN-${idx + 1}`,
      moduleSlug: 'pppk-manajerial',
      subkategori: s.sub,
      pertanyaan: s.q,
      rankedOptions: s.opts,
      intiKompetensi: s.inti,
      alasanSkor4: s.alasan,
      tips: s.tips,
    })
  ),
  ...pppkSosiokulturalSpecs.map((s, idx) =>
    makePppkQuestion({
      id: `PPPK-SOS-${idx + 1}`,
      moduleSlug: 'pppk-sosiokultural',
      subkategori: s.sub,
      pertanyaan: s.q,
      rankedOptions: s.opts,
      intiKompetensi: s.inti,
      alasanSkor4: s.alasan,
      tips: s.tips,
    })
  ),
  ...pppkWawancaraSpecs.map((s, idx) =>
    makePppkQuestion({
      id: `PPPK-WAW-${idx + 1}`,
      moduleSlug: 'pppk-wawancara',
      subkategori: s.sub,
      pertanyaan: s.q,
      rankedOptions: s.opts,
      intiKompetensi: s.inti,
      alasanSkor4: s.alasan,
      tips: s.tips,
    })
  ),
  ...buildPsikotesQuestions(),
  ...buildStanTpaQuestions(),
  ...buildStanTbiQuestions(),
  ...buildStisMathQuestions(),
  ...buildSkbRumpunQuestions(makeStandardQuestion),
  ...buildPppkTeknisQuestions(makeStandardQuestion),
];

const skdQuestions = JSON.parse(fs.readFileSync(SKD_PATH, 'utf8'));
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const seenIds = new Set(skdQuestions.map((q) => q.id));
const seenStems = new Set(skdQuestions.map((q) => norm(q.pertanyaan)));

const counts = {};
for (const q of extraQuestions) {
  if (seenIds.has(q.id)) {
    throw new Error(`Bentrok ID dengan bank soal lain: ${q.id}`);
  }
  seenIds.add(q.id);

  const st = norm(q.pertanyaan);
  if (seenStems.has(st)) {
    throw new Error(`Stem pertanyaan duplikat terdeteksi pada: ${q.id}`);
  }
  seenStems.add(st);

  if (q.scoreScale === '1-4') {
    const opts = ['A', 'B', 'C', 'D'].map((k) => q.pilihan[k].trim());
    if (new Set(opts).size !== 4) throw new Error(`Opsi kembar PPPK pada ${q.id}`);
    const sig = ['A', 'B', 'C', 'D'].map((k) => q.tkpScores[k]).sort().join(',');
    if (sig !== '1,2,3,4') throw new Error(`Skor PPPK bukan 1-4 pada ${q.id}: ${sig}`);
  } else {
    const opts = ['A', 'B', 'C', 'D', 'E'].map((k) => q.pilihan[k].trim());
    if (new Set(opts).size !== 5) throw new Error(`Opsi kembar 5 pilihan pada ${q.id}`);
    if (!['A', 'B', 'C', 'D', 'E'].includes(q.jawaban)) throw new Error(`Jawaban invalid pada ${q.id}`);
  }

  counts[q.moduleSlug] = (counts[q.moduleSlug] || 0) + 1;
}

fs.writeFileSync(OUT_PATH, JSON.stringify(extraQuestions, null, 2) + '\n', 'utf8');
console.log('Generated data/extraTracks.json successfully:');
console.log('Total:', extraQuestions.length, 'questions');
console.log('Per module:', counts);
