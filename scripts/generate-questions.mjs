#!/usr/bin/env node
/**
 * Generator bank soal CPNS (TIU numerik/verbal/logika + TKP skenario).
 *
 * Skema output mengikuti data/questions.json:
 *   { id, kategori, subkategori, pertanyaan, pilihan: {A..E}, jawaban, pembahasan, tkpScores }
 *
 * Pemakaian:
 *   node scripts/generate-questions.mjs                    # tulis data/questions.gen.json (default 45000 soal)
 *   node scripts/generate-questions.mjs --target 1000      # jumlah soal
 *   node scripts/generate-questions.mjs --seed 123         # seed RNG (reproducible)
 *   node scripts/generate-questions.mjs --out data/x.json  # path output
 *   node scripts/generate-questions.mjs --merge            # gabungkan ke data/questions.json (backup otomatis)
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
function argVal(flag, def) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : def;
}
const TARGET = Math.max(1, parseInt(argVal('--target', '45000'), 10) || 45000);
const SEED = parseInt(argVal('--seed', String(Date.now() % 100000)), 10);
const OUT_PATH = path.resolve(process.cwd(), argVal('--out', path.join('data', 'questions.gen.json')));
const MERGE = args.includes('--merge');
const DATA_PATH = path.resolve(process.cwd(), 'data', 'questions.json');
const OPTIONS = ['A', 'B', 'C', 'D', 'E'];

/* ---------------- RNG (mulberry32, seeded) ---------------- */
let rngState = SEED >>> 0;
function rng() {
  rngState |= 0; rngState = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
const pick = (arr) => arr[randInt(0, arr.length - 1)];
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------------- format angka ---------------- */
function fmt(n) {
  const neg = n < 0;
  const s = String(Math.abs(Math.round(n)));
  const grouped = s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + grouped;
}
function fmtDec(x, digits = 1) {
  const s = x.toFixed(digits);
  return s.replace('.', ',').replace(/,0+$/, '');
}

/* ---------------- bank data ---------------- */
const NAMA = [
  'Andi', 'Budi', 'Citra', 'Dedi', 'Eka', 'Fitri', 'Gilang', 'Hani', 'Irfan', 'Joko',
  'Kirana', 'Lukman', 'Maya', 'Nanda', 'Oki', 'Putri', 'Rina', 'Sari', 'Tono', 'Umar',
  'Vina', 'Wawan', 'Yusuf', 'Zahra', 'Agus', 'Bintang', 'Dewi', 'Fajar', 'Indah', 'Rudi',
];
const ATASAN = ['Pak Hartono', 'Bu Lestari', 'Pak Wibowo', 'Bu Anggraini', 'Pak Santoso', 'Bu Rahmawati'];
const TEMPAT = [
  'kantor kelurahan', 'dinas pendidikan', 'puskesmas', 'kantor kecamatan', 'balai desa',
  'dinas kesehatan', 'kantor imigrasi', 'rumah sakit umum daerah', 'dinas sosial',
  'kantor pelayanan pajak', 'perpustakaan daerah', 'dinas perhubungan',
];

// [kata, sinonim] — distraktor diambil dari kata lain di bank ini
const SINONIM = [
  ['abstrak', 'maya'], ['ad interim', 'sementara'], ['afeksi', 'kasih sayang'], ['agitasi', 'ajakan'],
  ['akurat', 'tepat'], ['andal', 'tangguh'], ['anulir', 'pembatalan'], ['aristokrat', 'bangsawan'],
  ['asumsi', 'dugaan'], ['autentik', 'asli'], ['baku', 'standar'], ['bonafid', 'tepercaya'],
  ['dedikasi', 'pengabdian'], ['defisit', 'kekurangan'], ['delegasi', 'utusan'], ['distorsi', 'penyimpangan'],
  ['donasi', 'sumbangan'], ['efisien', 'hemat'], ['ekspansi', 'perluasan'], ['elegan', 'anggun'],
  ['eminen', 'terkemuka'], ['enkripsi', 'penyandian'], ['epilog', 'penutup'], ['eufemisme', 'penghalusan kata'],
  ['evakuasi', 'pemindahan'], ['faksi', 'golongan'], ['fiktif', 'khayalan'], ['fleksibel', 'luwes'],
  ['fluktuatif', 'tidak tetap'], ['formal', 'resmi'], ['fundamental', 'mendasar'], ['fusi', 'penggabungan'],
  ['generik', 'umum'], ['gradasi', 'tingkatan'], ['hipotesis', 'dugaan awal'], ['identik', 'sama persis'],
  ['ilusi', 'khayalan'], ['implementasi', 'penerapan'], ['implisit', 'tersirat'], ['insentif', 'tambahan penghasilan'],
  ['insinuasi', 'sindiran'], ['integritas', 'kejujuran'], ['intervensi', 'campur tangan'], ['intuisi', 'gerak hati'],
  ['invalid', 'tidak sah'], ['ironi', 'sindiran halus'], ['itikad', 'niat'], ['kalkulasi', 'perhitungan'],
  ['kargo', 'muatan'], ['koheren', 'padu'], ['kolaborasi', 'kerja sama'], ['kompatibel', 'sesuai'],
  ['konklusi', 'kesimpulan'], ['konkret', 'nyata'], ['konsekuen', 'konsisten'], ['konvensi', 'kesepakatan'],
  ['kredibel', 'dapat dipercaya'], ['legitimasi', 'pengesahan'], ['mediasi', 'penengah'], ['mobilitas', 'pergerakan'],
  ['moderat', 'sedang'], ['motivasi', 'dorongan'], ['negosiasi', 'perundingan'], ['netral', 'tidak memihak'],
  ['niscaya', 'pasti'], ['nomaden', 'berpindah-pindah'], ['norma', 'aturan'], ['nostalgia', 'kerinduan'],
  ['oportunis', 'pencari kesempatan'], ['optimal', 'terbaik'], ['orisinal', 'asli murni'], ['paradoks', 'bertentangan'],
  ['partisipasi', 'keterlibatan'], ['pragmatis', 'bersifat praktis'], ['prestisius', 'bergengsi'], ['prioritas', 'yang didahulukan'],
  ['progresif', 'maju'], ['promosi', 'penawaran'], ['rasional', 'masuk akal'], ['reboisasi', 'penanaman kembali'],
  ['regulasi', 'peraturan'], ['relevan', 'berkaitan'], ['reputasi', 'nama baik'], ['restriksi', 'pembatasan'],
  ['sakral', 'suci'], ['segregasi', 'pemisahan'], ['selektif', 'pilih-pilih'], ['sensitif', 'peka'],
  ['signifikan', 'berarti'], ['simultan', 'serentak'], ['skeptis', 'ragu'], ['stagnan', 'tidak berkembang'],
  ['superior', 'unggul'], ['surplus', 'kelebihan'], ['toleransi', 'tenggang rasa'], ['transparan', 'terbuka'],
  ['universal', 'menyeluruh'], ['utopis', 'khayali'], ['valid', 'sah'], ['verbal', 'lisan'],
  ['vibrasi', 'getaran'], ['virtual', 'maya'], ['vital', 'penting'], ['yuridis', 'hukum'],
  ['adisi', 'penambahan'], ['afinitas', 'kedekatan'], ['akreditasi', 'pengakuan'], ['amnesti', 'pengampunan'],
  ['anekdot', 'cerita singkat'], ['apatis', 'acuh'], ['atribut', 'ciri'], ['benefit', 'manfaat'],
  ['birokrasi', 'tata pemerintahan'], ['deliberasi', 'musyawarah'], ['diktator', 'penguasa sewenang-wenang'],
  ['diskresi', 'kebijakan khusus'], ['dominasi', 'penguasaan'], ['ekuivalen', 'setara'], ['embrio', 'bakal'],
  ['empiris', 'berdasar pengalaman'], ['fantasi', 'angan-angan'], ['fenomena', 'gejala'], ['frustrasi', 'kekecewaan'],
  ['galat', 'keliru'], ['garansi', 'jaminan'], ['glosarium', 'daftar istilah'], ['harmoni', 'keselarasan'],
  ['imitasi', 'tiruan'], ['independen', 'mandiri'], ['induksi', 'penyimpulan'], ['inovasi', 'pembaruan'],
  ['insolven', 'pailit'], ['jargon', 'istilah khusus'], ['justifikasi', 'pembenaran'], ['kalkulus', 'batu ginjal'],
  ['koalisi', 'gabungan'], ['komoditas', 'barang dagangan'], ['konfrontasi', 'pertentangan'], ['kuota', 'jatah'],
  ['legitim', 'sah'], ['literatur', 'kepustakaan'], ['manuver', 'gerakan taktis'], ['moratorium', 'penghentian sementara'],
];

// [kata, antonim]
const ANTONIM = [
  ['abstrak', 'konkret'], ['absurd', 'masuk akal'], ['adil', 'zalim'], ['akurat', 'meleset'],
  ['aktif', 'pasif'], ['anarkis', 'tertib'], ['asli', 'palsu'], ['asimetris', 'simetris'],
  ['berani', 'pengecut'], ['canggih', 'sederhana'], ['cermat', 'ceroboh'], ['deduktif', 'induktif'],
  ['defisit', 'surplus'], ['demokratis', 'otoriter'], ['dependen', 'mandiri'], ['dinamis', 'statis'],
  ['efisien', 'boros'], ['eksplisit', 'tersirat'], ['eksternal', 'internal'], ['eksklusif', 'inklusif'],
  ['empati', 'apatis'], ['feminin', 'maskulin'], ['fiktif', 'nyata'], ['fleksibel', 'kaku'],
  ['fluktuatif', 'stabil'], ['generik', 'khusus'], ['global', 'lokal'], ['heterogen', 'homogen'],
  ['horizontal', 'vertikal'], ['imun', 'rentan'], ['inferior', 'superior'], ['inovatif', 'tradisional'],
  ['irasional', 'rasional'], ['kaku', 'luwes'], ['kekal', 'fana'], ['kompak', 'berselisih'],
  ['kompleks', 'sederhana'], ['konsekuen', 'inkonsisten'], ['kontinu', 'terputus'], ['kredibel', 'meragukan'],
  ['kuantitatif', 'kualitatif'], ['legal', 'ilegal'], ['longgar', 'ketat'], ['mayoritas', 'minoritas'],
  ['maksimal', 'minimal'], ['manual', 'otomatis'], ['marginal', 'sentral'], ['moderat', 'ekstrem'],
  ['modern', 'tradisional'], ['monoton', 'bervariasi'], ['musykil', 'mungkin'], ['netral', 'memihak'],
  ['nisbi', 'mutlak'], ['objektif', 'subjektif'], ['optimistis', 'pesimistis'], ['orisinal', 'tiruan'],
  ['parsial', 'total'], ['permanen', 'temporer'], ['positif', 'negatif'], ['primitif', 'modern'],
  ['progresif', 'regresif'], ['realistis', 'utopis'], ['relatif', 'mutlak'], ['sakral', 'duniawi'],
  ['samar', 'jelas'], ['selektif', 'sembarangan'], ['senyap', 'gaduh'], ['seragam', 'beragam'],
  ['signifikan', 'tidak berarti'], ['sinkron', 'tak serentak'], ['solid', 'rapuh'], ['spesifik', 'umum'],
  ['stabil', 'labil'], ['sukarela', 'terpaksa'], ['suram', 'cerah'], ['tanggap', 'lambat'],
  ['tangguh', 'rapuh'], ['tegas', 'ragu'], ['teliti', 'ceroboh'], ['tepat', 'meleset'],
  ['teratur', 'acak'], ['terbuka', 'tertutup'], ['toleran', 'fanatik'], ['universal', 'khusus'],
  ['virtual', 'nyata'], ['vital', 'sepele'], ['wajar', 'aneh'], ['yakin', 'ragu'],
  ['kontekstual', 'tekstual'], ['prominen', 'biasa'], ['laten', 'nyata'], ['individual', 'kolektif'],
  ['matang', 'mentah'], ['plural', 'tunggal'], ['sporadis', 'teratur'], ['lancar', 'tersendat'],
];

// Analogi: { rel, pairs: [[a, b], ...] } — a : b = c : ? dengan pasangan dari rel yang sama
const ANALOGI_GROUPS = [
  { rel: 'profesi dan tempat kerja', pairs: [
    ['dokter', 'rumah sakit'], ['guru', 'sekolah'], ['pilot', 'kokpit'], ['nelayan', 'laut'],
    ['petani', 'sawah'], ['hakim', 'pengadilan'], ['koki', 'dapur'], ['pustakawan', 'perpustakaan'],
    ['montir', 'bengkel'], ['masinis', 'kereta api'], ['nahkoda', 'kapal'], ['dosen', 'universitas'],
    ['pramugari', 'pesawat'], ['tentara', 'markas'], ['peternak', 'kandang'], ['kasir', 'toko'],
  ] },
  { rel: 'alat dan fungsinya', pairs: [
    ['pisau', 'memotong'], ['gunting', 'menggunting'], ['jarum', 'menjahit'], ['pensil', 'menulis'],
    ['penghapus', 'menghapus'], ['termometer', 'mengukur suhu'], ['kompas', 'menunjukkan arah'],
    ['sapu', 'menyapu'], ['kamera', 'memotret'], ['mikroskop', 'mengamati benda kecil'],
    ['teleskop', 'mengamati bintang'], ['timbangan', 'menimbang'], ['penggaris', 'mengukur panjang'],
    ['kunci', 'membuka'], ['senter', 'menerangi'], ['payung', 'melindungi dari hujan'],
  ] },
  { rel: 'profesi dan alat kerjanya', pairs: [
    ['dokter', 'stetoskop'], ['petani', 'cangkul'], ['nelayan', 'jala'], ['tukang kayu', 'gergaji'],
    ['penjahit', 'jarum'], ['pelukis', 'kuas'], ['fotografer', 'kamera'], ['hakim', 'palu'],
    ['montir', 'kunci pas'], ['koki', 'wajan'], ['petinju', 'sarung tinju'], ['arsitek', 'penggaris'],
  ] },
  { rel: 'hewan dan makanannya', pairs: [
    ['sapi', 'rumput'], ['kelinci', 'wortel'], ['kucing', 'ikan'], ['anjing', 'tulang'],
    ['panda', 'bambu'], ['monyet', 'pisang'], ['lebah', 'nektar'], ['harimau', 'daging'],
    ['burung', 'ulat'], ['itik', 'cacing'], ['koala', 'eukaliptus'], ['kambing', 'rumput kering'],
  ] },
  { rel: 'negara dan ibu kotanya', pairs: [
    ['Indonesia', 'Jakarta'], ['Jepang', 'Tokyo'], ['Prancis', 'Paris'], ['Inggris', 'London'],
    ['Malaysia', 'Kuala Lumpur'], ['Thailand', 'Bangkok'], ['Vietnam', 'Hanoi'], ['Filipina', 'Manila'],
    ['Tiongkok', 'Beijing'], ['India', 'New Delhi'], ['Australia', 'Canberra'], ['Belanda', 'Amsterdam'],
    ['Jerman', 'Berlin'], ['Italia', 'Roma'], ['Mesir', 'Kairo'], ['Arab Saudi', 'Riyadh'],
  ] },
  { rel: 'negara dan mata uangnya', pairs: [
    ['Indonesia', 'rupiah'], ['Jepang', 'yen'], ['Amerika Serikat', 'dolar'], ['Inggris', 'poundsterling'],
    ['Malaysia', 'ringgit'], ['Thailand', 'baht'], ['Tiongkok', 'yuan'], ['India', 'rupee'],
    ['Korea Selatan', 'won'], ['Vietnam', 'dong'], ['Arab Saudi', 'riyal'], ['Turki', 'lira'],
    ['Rusia', 'rubel'], ['Filipina', 'peso'],
  ] },
  { rel: 'bagian dan keseluruhannya', pairs: [
    ['roda', 'mobil'], ['pintu', 'rumah'], ['daun', 'pohon'], ['bab', 'buku'],
    ['jari', 'tangan'], ['layar', 'televisi'], ['keyboard', 'laptop'], ['ban', 'sepeda'],
    ['kelopak', 'bunga'], ['cabang', 'pohon'], ['sayap', 'burung'], ['sirip', 'ikan'],
    ['atap', 'rumah'], ['tombol', 'remote'],
  ] },
  { rel: 'benda dan bahan pembuatnya', pairs: [
    ['meja', 'kayu'], ['baju', 'kain'], ['roti', 'tepung terigu'], ['gelas', 'kaca'],
    ['cincin', 'emas'], ['tembok', 'bata'], ['gula', 'tebu'], ['kecap', 'kedelai'],
    ['patung', 'tanah liat'], ['tahu', 'kacang kedelai'], ['selai', 'buah'], ['tas', 'kulit'],
  ] },
  { rel: 'hewan dan anaknya', pairs: [
    ['ayam', 'anak ayam'], ['kucing', 'anak kucing'], ['anjing', 'anak anjing'], ['sapi', 'pedet'],
    ['kambing', 'cempe'], ['kuda', 'anak kuda'], ['domba', 'anak domba'], ['kerbau', 'anak kerbau'],
    ['gajah', 'anak gajah'], ['harimau', 'anak harimau'],
  ] },
];

// Silogisme: kelompok istilah
const SIL_KELAS = [
  { items: ['guru', 'dokter', 'perawat', 'petani', 'nelayan', 'polisi', 'tentara', 'pengusaha', 'seniman', 'atlet', 'peneliti', 'pustakawan', 'arsitek', 'wartawan', 'hakim', 'jaksa'],
    sifat: ['rajin', 'disiplin', 'jujur', 'tekun', 'kreatif', 'sabar', 'berbakat', 'pekerja keras', 'berdedikasi', 'profesional', 'bertanggung jawab', 'ulet'] },
  { items: ['kucing', 'harimau', 'singa', 'macan tutul', 'luwak', 'musang'],
    sifat: ['mamalia', 'pemakan daging', 'hewan berkaki empat', 'hewan peliharaan'] },
  { items: ['ikan paus', 'ikan lumba-lumba', 'ikan hiu', 'ikan pari', 'ikan duyung'],
    sifat: ['hidup di air', 'bernafas dengan paru-paru', 'hewan laut', 'vertebrata'] },
  { items: ['mangga', 'rambutan', 'durian', 'nangka', 'manggis', 'salak'],
    sifat: ['buah tropis', 'mengandung vitamin', 'tumbuh di Indonesia', 'berbiji'] },
  { items: ['kereta api', 'bus', 'pesawat', 'kapal feri', 'angkutan kota'],
    sifat: ['kendaraan umum', 'membutuhkan bahan bakar', 'alat transportasi', 'berpenumpang banyak'] },
];

/* ---------------- util soal ---------------- */
function buildOptions(correct, distractors) {
  const seen = new Set([String(correct)]);
  const ds = [];
  for (const d of shuffle(distractors)) {
    const s = String(d);
    if (!seen.has(s)) { seen.add(s); ds.push(s); }
    if (ds.length === 4) break;
  }
  if (ds.length < 4) return null;
  const all = shuffle([String(correct), ...ds]);
  const pilihan = {};
  OPTIONS.forEach((k, i) => { pilihan[k] = all[i]; });
  const jawaban = OPTIONS[all.indexOf(String(correct))];
  return { pilihan, jawaban };
}

function numericDistractors(ans, spreads) {
  const out = new Set();
  const cands = [];
  for (const s of spreads) cands.push(ans + s, ans - s, ans * s);
  cands.push(ans + 1, ans - 1, ans + 2, ans - 2, ans * 2, Math.round(ans / 2), ans + 10, ans - 10, Math.round(ans * 1.5));
  for (const c of shuffle(cands)) {
    if (Number.isFinite(c) && c !== ans && c > 0 && !out.has(c)) out.add(c);
    if (out.size >= 6) break;
  }
  return [...out];
}

/* ================= TIU: DERET ANGKA ================= */
function genDeret() {
  const kind = randInt(1, 8);
  let seq, next, rule;
  if (kind === 1) { // aritmetika
    const a = randInt(2, 60), b = randInt(2, 15) * pick([1, 1, -1]);
    seq = Array.from({ length: 5 }, (_, i) => a + i * b);
    next = a + 5 * b; rule = `selisih tetap ${b > 0 ? '+' : '−'}${fmt(Math.abs(b))}`;
  } else if (kind === 2) { // geometri
    const a = randInt(1, 8), r = pick([2, 2, 3, 4]);
    seq = Array.from({ length: 4 }, (_, i) => a * Math.pow(r, i));
    next = a * Math.pow(r, 4); rule = `dikali ${r}`;
  } else if (kind === 3) { // selisih naik
    const a = randInt(2, 40), d0 = randInt(1, 6), s = randInt(1, 5);
    seq = [a]; for (let i = 0; i < 5; i++) seq.push(seq[i] + d0 + i * s);
    next = seq[5] + d0 + 5 * s;
    rule = `selisih bertingkat ${fmt(d0)}, ${fmt(d0 + s)}, ${fmt(d0 + 2 * s)}, ... (naik ${fmt(s)})`;
  } else if (kind === 4) { // dua deret selang-seling
    const a = randInt(1, 20), b1 = randInt(2, 8), c = randInt(20, 60), b2 = randInt(2, 8);
    seq = [];
    for (let i = 0; i < 3; i++) { seq.push(a + i * b1); seq.push(c + i * b2); }
    next = c + 3 * b2;
    rule = `dua pola selang-seling: suku ganjil +${b1}, suku genap +${b2}`;
  } else if (kind === 5) { // u(n+1) = u(n)*k + m
    const a = randInt(1, 6), k = pick([2, 2, 3]), m = randInt(1, 5);
    seq = [a]; for (let i = 0; i < 4; i++) seq.push(seq[i] * k + m);
    next = seq[4] * k + m;
    rule = `setiap suku dikali ${k} lalu ditambah ${m}`;
  } else if (kind === 6) { // kuadrat + c
    const n0 = randInt(1, 5), c = randInt(1, 9);
    seq = Array.from({ length: 5 }, (_, i) => Math.pow(n0 + i, 2) + c);
    next = Math.pow(n0 + 5, 2) + c;
    rule = `pola bilangan kuadrat ${c > 0 ? 'ditambah' : 'dikurang'} ${fmt(Math.abs(c))}`;
  } else if (kind === 7) { // fibonacci-like
    const a = randInt(1, 12), b = randInt(1, 12);
    seq = [a, b]; for (let i = 2; i < 6; i++) seq.push(seq[i - 1] + seq[i - 2]);
    next = seq[5] + seq[4];
    rule = 'setiap suku adalah jumlah dua suku sebelumnya';
  } else { // pola bergantian x2, +c
    const a = randInt(1, 8), k = 2, c = randInt(2, 6);
    seq = [a];
    for (let i = 0; i < 5; i++) seq.push(i % 2 === 0 ? seq[i] * k : seq[i] + c);
    next = seq[5] * k; // posisi 6 genap -> kali
    rule = `pola bergantian: ×${k}, +${c}, ×${k}, +${c}, ...`;
  }
  if (next <= 0) return null;
  const stem = `${seq.map(fmt).join(', ')}, .... Bilangan yang tepat untuk melanjutkan deret tersebut adalah ...`;
  const bo = buildOptions(fmt(next), numericDistractors(next, [2, 4, 8]).map(fmt));
  if (!bo) return null;
  return {
    subkategori: 'Deret Angka',
    pertanyaan: stem,
    ...bo,
    pembahasan: `Pola deret: ${rule}. Suku berikutnya dihitung dengan pola yang sama, sehingga jawabannya ${fmt(next)}.`,
  };
}

/* ================= TIU: BERHITUNG ================= */
function genBerhitung() {
  const kind = randInt(1, 8);
  let q, ans, expl;
  if (kind === 1) { // operasi campuran
    const a = randInt(10, 99), b = randInt(3, 15), c = randInt(2, 12), d = randInt(5, 60);
    ans = a + b * c - d;
    q = `${fmt(a)} + ${fmt(b)} × ${fmt(c)} − ${fmt(d)} = ...`;
    expl = `Kerjakan perkalian dulu: ${b} × ${c} = ${b * c}. Lalu ${a} + ${b * c} − ${d} = ${ans}.`;
  } else if (kind === 2) { // persen
    const p = pick([5, 10, 15, 20, 25, 30, 40, 60, 75, 80]);
    const n = randInt(2, 60) * pick([20, 40, 50, 100]);
    ans = (p / 100) * n;
    q = `${p}% dari ${fmt(n)} adalah ...`;
    expl = `${p}% × ${fmt(n)} = ${p}/100 × ${fmt(n)} = ${fmt(ans)}.`;
  } else if (kind === 3) { // pecahan dari bilangan
    const b = pick([2, 3, 4, 5, 6, 8]);
    const a = randInt(1, b - 1);
    const n = b * randInt(4, 40);
    ans = (a / b) * n;
    q = `${a}/${b} dari ${fmt(n)} adalah ...`;
    expl = `${a}/${b} × ${fmt(n)} = ${a} × ${fmt(n / b)} = ${fmt(ans)}.`;
  } else if (kind === 4) { // kuadrat / akar
    if (rng() < 0.5) {
      const n = randInt(11, 40);
      ans = n * n;
      q = `${n}² = ...`;
      expl = `${n}² = ${n} × ${n} = ${fmt(ans)}.`;
    } else {
      const n = randInt(12, 50);
      q = `√${fmt(n * n)} = ...`;
      ans = n;
      expl = `Karena ${n} × ${n} = ${fmt(n * n)}, maka √${fmt(n * n)} = ${n}.`;
    }
  } else if (kind === 5) { // pembagian campuran desimal sederhana
    const b = pick([4, 5, 8, 20, 25, 50]);
    const ansDec = randInt(3, 60) / (b === 4 ? 4 : b === 5 ? 5 : b === 8 ? 8 : b === 20 ? 20 : b === 25 ? 25 : 50) * randInt(1, 3);
    const n = Math.round(ansDec * b);
    q = `${fmt(n)} : ${b} = ...`;
    ans = n / b;
    const ansStr = Number.isInteger(ans) ? fmt(ans) : fmtDec(ans, 2);
    const ds = numericDistractors(Math.round(ans * 100), [50, 100, 25]).map((x) => {
      const v = x / 100;
      return Number.isInteger(v) ? fmt(v) : fmtDec(v, 2);
    });
    const bo = buildOptions(ansStr, ds);
    if (!bo) return null;
    return { subkategori: 'Berhitung', pertanyaan: q, ...bo, pembahasan: `${fmt(n)} : ${b} = ${ansStr}.` };
  } else if (kind === 6) { // FPB / KPK
    const g = pick([3, 4, 5, 6, 7, 8, 9]);
    const a = g * pick([2, 3, 4]), b = g * pick([5, 6, 7]);
    if (rng() < 0.5) {
      ans = g; // FPB jika multiplier coprime — paksa coprime
      const m1 = a / g, m2 = b / g;
      const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));
      if (gcd(m1, m2) !== 1) return null;
      q = `Faktor Persekutuan Terbesar (FPB) dari ${fmt(a)} dan ${fmt(b)} adalah ...`;
      expl = `${a} = ${g} × ${m1} dan ${b} = ${g} × ${m2}. Karena ${m1} dan ${m2} saling prima, FPB = ${g}.`;
    } else {
      const l = (a * b) / g;
      const gcd2 = (x, y) => (y === 0 ? x : gcd2(y, x % y));
      if (gcd2(a / g, b / g) !== 1) return null;
      ans = l;
      q = `Kelipatan Persekutuan Terkecil (KPK) dari ${fmt(a)} dan ${fmt(b)} adalah ...`;
      expl = `KPK = (${fmt(a)} × ${fmt(b)}) : FPB = (${fmt(a)} × ${fmt(b)}) : ${g} = ${fmt(l)}.`;
    }
  } else if (kind === 7) { // rata-rata
    const n = pick([4, 5, 6, 8]);
    const avg = randInt(6, 95);
    const total = n * avg;
    ans = total;
    q = `Rata-rata dari ${n} bilangan adalah ${avg}. Jumlah ke-${n} bilangan tersebut adalah ...`;
    expl = `Jumlah = rata-rata × banyak bilangan = ${avg} × ${n} = ${fmt(total)}.`;
  } else { // pangkat tiga / kombinasi
    const n = randInt(3, 15);
    ans = n * n * n;
    q = `${n}³ = ...`;
    expl = `${n}³ = ${n} × ${n} × ${n} = ${fmt(ans)}.`;
  }
  if (ans === undefined || ans <= 0) return null;
  const bo = buildOptions(fmt(ans), numericDistractors(ans, [2, 3, 5]).map(fmt));
  if (!bo) return null;
  return { subkategori: 'Berhitung', pertanyaan: q, ...bo, pembahasan: expl };
}

/* ================= TIU: PERBANDINGAN KUANTITATIF ================= */
function genPerbandingan() {
  const kind = randInt(1, 5);
  let pDesc, qDesc, rel; // rel: '>' | '<' | '=' | '?'
  if (kind === 1) {
    const a = randInt(3, 25), b = randInt(3, 25), c = randInt(3, 25), d = randInt(3, 25);
    const P = a * b, Q = c * d;
    if (P === Q) return null;
    rel = P > Q ? '>' : '<';
    pDesc = `${a} × ${b}`; qDesc = `${c} × ${d}`;
  } else if (kind === 2) {
    const p1 = pick([10, 20, 25, 50, 75]), n1 = randInt(2, 30) * 20;
    const p2 = pick([10, 20, 25, 50, 75]), n2 = randInt(2, 30) * 20;
    const P = (p1 / 100) * n1, Q = (p2 / 100) * n2;
    if (P === Q) return null;
    rel = P > Q ? '>' : '<';
    pDesc = `${p1}% dari ${fmt(n1)}`; qDesc = `${p2}% dari ${fmt(n2)}`;
  } else if (kind === 3) {
    const a = randInt(2, 15), b = randInt(2, 15);
    const P = a * a, Q = b * b;
    if (P === Q) return null;
    rel = P > Q ? '>' : '<';
    pDesc = `${a}²`; qDesc = `${b}²`;
  } else if (kind === 4) { // tidak dapat ditentukan (tanda x tidak diketahui)
    const k1 = randInt(2, 6), k2 = k1 + randInt(1, 3);
    pDesc = `${k1}x`; qDesc = `${k2}x`;
    rel = '?';
    const stem = `Jika x adalah bilangan real, P = ${pDesc} dan Q = ${qDesc}, maka hubungan antara P dan Q adalah ...`;
    const pilihan = { A: 'P > Q', B: 'P < Q', C: 'P = Q', D: 'P ≥ Q', E: 'Hubungan P dan Q tidak dapat ditentukan' };
    return {
      subkategori: 'Perbandingan Kuantitatif',
      pertanyaan: stem,
      pilihan,
      jawaban: 'E',
      pembahasan: `Karena tanda x tidak diketahui: jika x > 0 maka P < Q, jika x = 0 maka P = Q, dan jika x < 0 maka P > Q. Jadi hubungan tidak dapat ditentukan.`,
    };
  } else {
    const p = randInt(5, 12), l = randInt(2, p - 1), s = Math.round(Math.sqrt(p * l));
    const P = s * s, Q = p * l;
    if (P === Q) return null;
    rel = P > Q ? '>' : '<';
    pDesc = `luas persegi dengan sisi ${s} cm`;
    qDesc = `luas persegi panjang dengan panjang ${p} cm dan lebar ${l} cm`;
  }
  const stem = `P = ${pDesc} dan Q = ${qDesc}. Hubungan antara P dan Q adalah ...`;
  const pilihan = { A: 'P > Q', B: 'P < Q', C: 'P = Q', D: 'P ≥ Q', E: 'Hubungan P dan Q tidak dapat ditentukan' };
  const jawaban = rel === '>' ? 'A' : 'B';
  return {
    subkategori: 'Perbandingan Kuantitatif',
    pertanyaan: stem,
    pilihan,
    jawaban,
    pembahasan: `Hitung nilai P dan Q secara langsung: ${rel === '>' ? 'P lebih besar daripada Q' : 'P lebih kecil daripada Q'}, sehingga jawabannya P ${rel} Q.`,
  };
}

/* ================= TIU: SOAL CERITA ================= */
function genSoalCerita() {
  const kind = randInt(1, 8);
  const n1 = pick(NAMA), n2 = pick(NAMA.filter((n) => n !== n1));
  let q, ans, expl;
  if (kind === 1) { // jarak/kecepatan/waktu
    const v = pick([40, 50, 60, 70, 80]), t = randInt(2, 6);
    if (rng() < 0.5) {
      ans = v * t;
      q = `${n1} mengendarai mobil dengan kecepatan rata-rata ${v} km/jam selama ${t} jam. Jarak yang ditempuh ${n1} adalah ... km`;
      expl = `Jarak = kecepatan × waktu = ${v} × ${t} = ${fmt(ans)} km.`;
    } else {
      const s = v * t;
      ans = v;
      q = `${n1} menempuh jarak ${fmt(s)} km dalam waktu ${t} jam. Kecepatan rata-rata ${n1} adalah ... km/jam`;
      expl = `Kecepatan = jarak : waktu = ${fmt(s)} : ${t} = ${fmt(v)} km/jam.`;
    }
  } else if (kind === 2) { // diskon
    const harga = randInt(5, 100) * 10000;
    const d = pick([10, 15, 20, 25, 30, 40, 50]);
    ans = harga - (d / 100) * harga;
    q = `Sebuah toko memberikan diskon ${d}% untuk sebuah barang seharga Rp${fmt(harga)}. Harga yang harus dibayar pembeli adalah ...`;
    expl = `Diskon = ${d}% × Rp${fmt(harga)} = Rp${fmt((d / 100) * harga)}. Harga bayar = Rp${fmt(harga)} − Rp${fmt((d / 100) * harga)} = Rp${fmt(ans)}.`;
    const bo = buildOptions(`Rp${fmt(ans)}`, numericDistractors(ans, [10000, 20000, 5000]).map((x) => `Rp${fmt(x)}`));
    if (!bo) return null;
    return { subkategori: 'Soal Cerita', pertanyaan: q, ...bo, pembahasan: expl };
  } else if (kind === 3) { // untung persen
    const beli = randInt(5, 200) * 1000;
    const u = pick([5, 10, 15, 20, 25, 30]);
    ans = beli + (u / 100) * beli;
    q = `${n1} membeli barang seharga Rp${fmt(beli)} kemudian menjualnya dengan keuntungan ${u}%. Harga jual barang tersebut adalah ...`;
    expl = `Untung = ${u}% × Rp${fmt(beli)} = Rp${fmt((u / 100) * beli)}. Harga jual = Rp${fmt(beli)} + Rp${fmt((u / 100) * beli)} = Rp${fmt(ans)}.`;
    const bo = buildOptions(`Rp${fmt(ans)}`, numericDistractors(ans, [10000, 5000, 2000]).map((x) => `Rp${fmt(x)}`));
    if (!bo) return null;
    return { subkategori: 'Soal Cerita', pertanyaan: q, ...bo, pembahasan: expl };
  } else if (kind === 4) { // pekerjaan bersama
    const a = pick([4, 5, 6, 8, 10, 12]), b = pick([4, 5, 6, 8, 10, 12].filter((x) => x !== a));
    const days = (a * b) / (a + b);
    q = `${n1} dapat menyelesaikan sebuah pekerjaan dalam ${a} hari, sedangkan ${n2} dalam ${b} hari. Jika mereka bekerja bersama-sama, pekerjaan itu selesai dalam ... hari`;
    const ansStr = Number.isInteger(days) ? fmt(days) : fmtDec(days, 1);
    const ds = [a + b, Math.abs(a - b), Math.min(a, b), Math.max(a, b) / 2, days + 1, days - 1]
      .filter((x) => x > 0 && Math.abs(x - days) > 0.001)
      .map((x) => (Number.isInteger(x) ? fmt(x) : fmtDec(x, 1)));
    const bo = buildOptions(ansStr, ds);
    if (!bo) return null;
    return {
      subkategori: 'Soal Cerita', pertanyaan: q, ...bo,
      pembahasan: `Laju ${n1} = 1/${a} per hari, laju ${n2} = 1/${b} per hari. Laju gabungan = 1/${a} + 1/${b} = ${(a + b)}/${a * b}, sehingga waktu = ${a * b}/${a + b} = ${ansStr} hari.`,
    };
  } else if (kind === 5) { // perbandingan uang
    const p = randInt(2, 7), qv = randInt(2, 7);
    const unit = randInt(2, 40) * 1000;
    const total = (p + qv) * unit;
    ans = p * unit;
    q = `Perbandingan uang ${n1} dan ${n2} adalah ${p} : ${qv}. Jika jumlah uang mereka Rp${fmt(total)}, maka besar uang ${n1} adalah ...`;
    expl = `Total bagian = ${p} + ${qv} = ${p + qv}. Uang ${n1} = ${p}/${p + qv} × Rp${fmt(total)} = Rp${fmt(ans)}.`;
    const bo = buildOptions(`Rp${fmt(ans)}`, [qv * unit, total, (p + 1) * unit, (p - 1) * unit, total / 2].filter((x) => x > 0 && x !== ans).map((x) => `Rp${fmt(x)}`));
    if (!bo) return null;
    return { subkategori: 'Soal Cerita', pertanyaan: q, ...bo, pembahasan: expl };
  } else if (kind === 6) { // rata-rata nilai
    const n = pick([4, 5, 6]);
    const vals = Array.from({ length: n }, () => randInt(6, 10) * 10);
    const sum = vals.reduce((s, x) => s + x, 0);
    ans = sum / n;
    q = `Nilai ulangan ${n1} pada ${n} mata pelajaran adalah ${vals.join(', ')}. Rata-rata nilai ${n1} adalah ...`;
    const ansStr = Number.isInteger(ans) ? fmt(ans) : fmtDec(ans, 1);
    const ds = numericDistractors(Math.round(ans * 10), [10, 20, 5]).map((x) => {
      const v = x / 10;
      return Number.isInteger(v) ? fmt(v) : fmtDec(v, 1);
    });
    const bo = buildOptions(ansStr, ds);
    if (!bo) return null;
    return { subkategori: 'Soal Cerita', pertanyaan: q, ...bo, pembahasan: `Rata-rata = (${vals.join(' + ')}) : ${n} = ${fmt(sum)} : ${n} = ${ansStr}.` };
  } else if (kind === 7) { // usia
    const k = pick([2, 3, 4]);
    const child = randInt(5, 15);
    const parent = k * child + randInt(15, 25);
    const sum = parent + child;
    ans = child;
    q = `Jumlah umur ${n1} dan anaknya adalah ${sum} tahun. Jika umur ${n1} ${Math.round(parent / child)} kali umur anaknya dikurangi ${k * child + 0 - parent + parent - k * child === 0 ? '' : ''}`.trim();
    // sederhanakan: pakai bentuk kelipatan persis
    const parent2 = k * child;
    const sum2 = parent2 + child;
    ans = child;
    q = `Jumlah umur ${n1} dan anaknya ${sum2} tahun. Umur ${n1} ${k} kali umur anaknya. Umur anaknya adalah ... tahun`;
    expl = `Misal umur anak = x, maka umur ${n1} = ${k}x. Jadi x + ${k}x = ${sum2} → ${k + 1}x = ${sum2} → x = ${ans}.`;
  } else { // konsumsi bensin
    const perLiter = pick([8, 10, 12, 15, 20]);
    const jarak = perLiter * randInt(5, 30);
    ans = jarak / perLiter;
    q = `Sebuah mobil dapat menempuh ${perLiter} km dengan 1 liter bensin. Untuk menempuh jarak ${fmt(jarak)} km, bensin yang dibutuhkan adalah ... liter`;
    expl = `Bensin = jarak : konsumsi = ${fmt(jarak)} : ${perLiter} = ${fmt(ans)} liter.`;
  }
  if (ans === undefined || ans <= 0) return null;
  const bo = buildOptions(fmt(ans), numericDistractors(ans, [2, 4, 6]).map(fmt));
  if (!bo) return null;
  return { subkategori: 'Soal Cerita', pertanyaan: q, ...bo, pembahasan: expl };
}

/* ================= TIU: SILOGISME ================= */
function genSilogisme() {
  const kelas = pick(SIL_KELAS);
  const [A, B, C] = shuffle(kelas.items).slice(0, 3).concat(shuffle(kelas.sifat).slice(0, 3)).length >= 3
    ? [...shuffle(kelas.items).slice(0, 2), ...shuffle(kelas.sifat).slice(0, 1)]
    : [];
  const kind = randInt(1, 4);
  const [x, y] = shuffle(kelas.items).slice(0, 2);
  const z = pick(kelas.sifat);
  if (!x || !y || !z) return null;
  let stem, correct, wrongs, expl;
  if (kind === 1) {
    stem = `Semua ${x} adalah ${z}. Semua yang ${z} adalah makhluk yang ${pick(kelas.sifat.filter((s) => s !== z)) || 'bermanfaat'}.`;
    const z2 = stem.includes('bermanfaat') ? 'bermanfaat' : stem.match(/adalah makhluk yang (.+)\./)[1];
    stem = `Semua ${x} adalah ${z}. Semua yang ${z} juga ${z2}. Kesimpulan yang tepat adalah ...`;
    correct = `Semua ${x} adalah ${z2}`;
    wrongs = [`Sebagian ${x} bukan ${z2}`, `Semua ${z2} adalah ${x}`, `Tidak ada ${x} yang ${z2}`, `Hanya sebagian ${x} yang ${z}`];
    expl = `Premis: ${x} ⊂ ${z} ⊂ ${z2}. Karena semua ${x} termasuk ${z} dan semua ${z} termasuk ${z2}, maka semua ${x} pasti ${z2}.`;
  } else if (kind === 2) {
    stem = `Tidak ada ${x} yang ${z}. Semua ${y} adalah ${z}. Kesimpulan yang tepat adalah ...`;
    correct = `Tidak ada ${y} yang merupakan ${x}`;
    wrongs = [`Semua ${y} adalah ${x}`, `Sebagian ${y} adalah ${x}`, `Semua ${x} adalah ${y}`, `Sebagian ${x} adalah ${y}`];
    expl = `Semua ${y} termasuk golongan ${z}, sedangkan tidak ada ${x} yang ${z}. Jadi ${x} dan ${y} terpisah: tidak ada ${y} yang merupakan ${x}.`;
  } else if (kind === 3) {
    const nama = pick(NAMA);
    stem = `Semua ${x} adalah ${z}. ${nama} adalah seorang ${x}. Kesimpulan yang tepat adalah ...`;
    correct = `${nama} adalah ${z}`;
    wrongs = [`${nama} bukan ${z}`, `${nama} belum tentu ${z}`, `Sebagian ${x} bukan ${z}`, `Semua ${z} adalah ${x}`];
    expl = `Karena ${nama} termasuk ${x} dan semua ${x} adalah ${z}, maka ${nama} pasti ${z}.`;
  } else {
    stem = `Semua ${x} adalah ${z}. Sebagian ${y} adalah ${x}. Kesimpulan yang tepat adalah ...`;
    correct = `Sebagian ${y} adalah ${z}`;
    wrongs = [`Semua ${y} adalah ${z}`, `Tidak ada ${y} yang ${z}`, `Semua ${z} adalah ${y}`, `Sebagian ${x} bukan ${z}`];
    expl = `Sebagian ${y} termasuk ${x}, dan semua ${x} adalah ${z}. Jadi sebagian ${y} itu pasti juga ${z}.`;
  }
  const bo = buildOptions(correct, wrongs);
  if (!bo) return null;
  return { subkategori: 'Silogisme', pertanyaan: stem, ...bo, pembahasan: expl };
}

/* ================= TIU: ANALOGI ================= */
function genAnalogi() {
  const g = pick(ANALOGI_GROUPS);
  const [p1, p2] = shuffle(g.pairs).slice(0, 2);
  if (!p1 || !p2) return null;
  const wrongsPool = ANALOGI_GROUPS.filter((og) => og !== g).flatMap((og) => og.pairs.map((p) => p[1]));
  const wrongs = shuffle(wrongsPool).slice(0, 6);
  const bo = buildOptions(p2[1], wrongs);
  if (!bo) return null;
  return {
    subkategori: 'Analogi',
    pertanyaan: `${p1[0]} : ${p1[1]} = ${p2[0]} : ...`,
    ...bo,
    pembahasan: `Hubungan "${p1[0]} : ${p1[1]}" adalah ${g.rel}. Pasangan yang setara untuk "${p2[0]}" adalah "${p2[1]}".`,
  };
}

/* ================= TIU: SINONIM / ANTONIM ================= */
function genSinonim() {
  const [kata, sin] = pick(SINONIM);
  const wrongs = shuffle(SINONIM.filter(([k]) => k !== kata).map(([, s]) => s)).slice(0, 6);
  const templates = [
    `Sinonim dari kata "${kata}" adalah ...`,
    `Persamaan kata "${kata}" adalah ...`,
    `Kata "${kata}" memiliki makna yang sama dengan ...`,
  ];
  const bo = buildOptions(sin, wrongs);
  if (!bo) return null;
  return {
    subkategori: 'Sinonim',
    pertanyaan: pick(templates),
    ...bo,
    pembahasan: `Kata "${kata}" bersinonim dengan "${sin}". Pilihan lain memiliki makna berbeda.`,
  };
}
function genAntonim() {
  const [kata, ant] = pick(ANTONIM);
  const wrongs = shuffle(ANTONIM.filter(([k]) => k !== kata).map(([, a]) => a)).slice(0, 6);
  const templates = [
    `Antonim dari kata "${kata}" adalah ...`,
    `Lawan kata "${kata}" adalah ...`,
    `Kata yang berlawanan makna dengan "${kata}" adalah ...`,
  ];
  const bo = buildOptions(ant, wrongs);
  if (!bo) return null;
  return {
    subkategori: 'Antonim',
    pertanyaan: pick(templates),
    ...bo,
    pembahasan: `Lawan kata "${kata}" adalah "${ant}".`,
  };
}

/* ================= TKP: SKENARIO ================= */
// Setiap template: sub, text(s), dan 5 opsi bertingkat tier 5..1
const TKP_TEMPLATES = [
  { sub: 'Pelayanan Publik',
    text: (s) => `Anda bertugas di loket pelayanan ${s.T}. Saat jam sibuk, seorang warga lanjut usia tampak kebingungan mengisi formulir, sementara antrean di belakangnya cukup panjang. Sikap Anda ...`,
    opts: [
      [5, (s) => `Meminta rekan membantu mengelola antrean, lalu membantu warga tersebut mengisi formulir sampai selesai`],
      [4, (s) => `Membantu warga tersebut mengisi formulir dengan cepat sambil tetap melayani antrean`],
      [3, (s) => `Meminta warga tersebut menunggu sampai antrean berkurang`],
      [2, (s) => `Memberikan formulir dan memintanya mengisi sendiri sesuai contoh yang tersedia`],
      [1, (s) => `Memintanya kembali lain waktu agar tidak menghambat antrean`],
    ] },
  { sub: 'Pelayanan Publik',
    text: (s) => `Seorang warga datang ke ${s.T} dan marah-marah karena merasa berkasnya dipersulit, padahal memang ada dokumen yang belum lengkap. Tindakan Anda ...`,
    opts: [
      [5, (s) => `Tetap tenang, mendengarkan keluhannya, lalu menjelaskan kekurangan dokumen dan membantu mencarikan solusi tercepat`],
      [4, (s) => `Menjelaskan aturan persyaratan dengan sopan dan memintanya melengkapi dokumen`],
      [3, (s) => `Meminta maaf dan menyarankannya menemui atasan Anda`],
      [2, (s) => `Menjelaskan bahwa Anda hanya menjalankan aturan yang berlaku`],
      [1, (s) => `Meminta keamanan menenangkan warga tersebut agar tidak mengganggu pelayanan`],
    ] },
  { sub: 'Pelayanan Publik',
    text: (s) => `Menjelang jam tutup ${s.T}, masih ada warga yang datang untuk mengurus dokumen penting yang dibutuhkan esok hari. Padahal Anda sudah bersiap pulang. Sikap Anda ...`,
    opts: [
      [5, (s) => `Tetap melayani warga tersebut hingga selesai karena merupakan kebutuhan mendesak`],
      [4, (s) => `Melayani sebisa mungkin dan meminta izin atasan bila harus melewati jam kerja`],
      [3, (s) => `Memeriksa berkasnya dulu dan memintanya datang lebih awal esok hari`],
      [2, (s) => `Menyarankannya datang esok pagi dan berjanji mendahulukannya`],
      [1, (s) => `Menolak dengan alasan jam pelayanan sudah berakhir`],
    ] },
  { sub: 'Jejaring Kerja',
    text: (s) => `Tim Anda di ${s.T} mendapat tugas besar dengan tenggat ketat. Salah satu rekan Anda, ${s.R}, terlihat kesulitan menyelesaikan bagiannya. Padahal tugas Anda sendiri belum selesai. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menyelesaikan tugas sendiri dengan lebih efisien, lalu menawarkan bantuan kepada ${s.R}`],
      [4, (s) => `Mendiskusikan pembagian ulang tugas bersama tim agar semua selesai tepat waktu`],
      [3, (s) => `Memberi semangat kepada ${s.R} sambil fokus pada tugas sendiri`],
      [2, (s) => `Melaporkan kesulitan ${s.R} kepada ${s.A} agar diberi arahan`],
      [1, (s) => `Membiarkan ${s.R} menyelesaikan sendiri karena itu tanggung jawabnya`],
    ] },
  { sub: 'Jejaring Kerja',
    text: (s) => `${s.A} meminta Anda bekerja sama dengan ${s.R}, rekan dari unit lain yang selama ini kurang cocok dengan Anda, untuk menyelesaikan proyek di ${s.T}. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menyambut baik dan mengajak ${s.R} berdiskusi membagi peran sesuai keahlian masing-masing`],
      [4, (s) => `Menjalankan kerja sama secara profesional dan mengesampingkan masalah pribadi`],
      [3, (s) => `Bersedia bekerja sama tetapi membatasi komunikasi pada hal pekerjaan saja`],
      [2, (s) => `Meminta ${s.A} mempertimbangkan rekan lain yang lebih cocok`],
      [1, (s) => `Menerima tugas tetapi mengerjakan bagian sendiri tanpa melibatkan ${s.R}`],
    ] },
  { sub: 'Jejaring Kerja',
    text: (s) => `Dalam rapat koordinasi di ${s.T}, ide yang Anda usulkan dikritik tajam oleh ${s.R} di depan peserta rapat. Padahal Anda sudah mempersiapkannya dengan matang. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menerima kritik dengan terbuka, menjelaskan dasar pemikiran Anda, dan mengajak menyempurnakan ide bersama`],
      [4, (s) => `Meminta penjelasan lebih rinci atas kritik tersebut untuk perbaikan usulan`],
      [3, (s) => `Mendengarkan kritiknya dan mempertimbangkan kembali usulan setelah rapat`],
      [2, (s) => `Menjelaskan bahwa usulan sudah dipersiapkan matang dan meminta rapat melanjutkan agenda`],
      [1, (s) => `Membalas kritik dengan menunjukkan kelemahan usulan ${s.R} sebelumnya`],
    ] },
  { sub: 'Sosial Budaya',
    text: (s) => `Anda baru dipindah ke ${s.T} di daerah yang adat dan bahasanya berbeda dari daerah asal Anda. Rekan kerja baru Anda sering bercanda menggunakan bahasa daerah yang belum Anda pahami. Sikap Anda ...`,
    opts: [
      [5, (s) => `Memanfaatkannya sebagai kesempatan belajar bahasa dan budaya setempat sambil aktif bergaul`],
      [4, (s) => `Menanyakan arti candaannya dengan santai agar cepat akrab dengan rekan kerja`],
      [3, (s) => `Tersenyum saja meski belum paham, sambil perlahan mempelajari bahasa setempat`],
      [2, (s) => `Meminta rekan menggunakan bahasa Indonesia saat berbicara dengan Anda`],
      [1, (s) => `Membatasi interaksi karena merasa sulit menyesuaikan diri`],
    ] },
  { sub: 'Sosial Budaya',
    text: (s) => `Di ${s.T}, Anda mendapati rekan kerja, ${s.R}, menjalankan ibadah sesuai keyakinannya di waktu istirahat, sehingga kadang ia bergabung agak terlambat saat kerja kelompok. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menghormati hak ibadahnya dan mengatur jadwal kerja kelompok agar tidak berbenturan dengan waktu ibadah`],
      [4, (s) => `Mengingatkan jadwal kerja kelompok sambil tetap menghormati waktu ibadahnya`],
      [3, (s) => `Memaklumi dan menunggunya bergabung tanpa banyak bertanya`],
      [2, (s) => `Memintanya mengatur waktu agar tidak terlambat bergabung`],
      [1, (s) => `Melaporkan kebiasaan tersebut kepada ${s.A} karena mengganggu kerja tim`],
    ] },
  { sub: 'Sosial Budaya',
    text: (s) => `Tetangga di lingkungan tempat tinggal Anda mengadakan acara adat yang ramai hingga malam hari, padahal besok Anda harus bekerja pagi di ${s.T}. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menghormati acara adat tersebut, menghadirinya sebentar sebagai bentuk kebersamaan, lalu beristirahat`],
      [4, (s) => `Memaklumi karena acara adat tidak setiap hari, dan beristirahat lebih awal`],
      [3, (s) => `Menutup jendela dan mencoba tidur meski agak terganggu`],
      [2, (s) => `Meminta panitia mengecilkan volume suara dengan sopan`],
      [1, (s) => `Menegur panitia karena acaranya mengganggu istirahat Anda`],
    ] },
  { sub: 'Teknologi Informasi',
    text: (s) => `${s.T} tempat Anda bekerja mulai menerapkan sistem layanan digital yang baru. Anda belum terbiasa menggunakannya, sementara warga sudah mulai bertanya. Sikap Anda ...`,
    opts: [
      [5, (s) => `Mempelajari sistem baru itu secara mandiri dan bertanya pada rekan yang paham agar bisa melayani dengan lancar`],
      [4, (s) => `Mengikuti panduan resmi sistem dan berlatih di luar jam sibuk`],
      [3, (s) => `Menggunakan fitur dasarnya dulu sambil perlahan mempelajari fitur lain`],
      [2, (s) => `Meminta rekan yang lebih paham menangani pertanyaan warga terkait sistem`],
      [1, (s) => `Menunggu pelatihan resmi sebelum menggunakan sistem tersebut`],
    ] },
  { sub: 'Teknologi Informasi',
    text: (s) => `Anda menemukan dokumen internal ${s.T} yang seharusnya rahasia tersebar di grup media sosial. Dokumen itu pertama kali diunggah oleh akun yang Anda kenali milik rekan kerja. Sikap Anda ...`,
    opts: [
      [5, (s) => `Melaporkan temuan kepada ${s.A} dan unit keamanan informasi agar ditindak sesuai prosedur`],
      [4, (s) => `Menghubungi rekan tersebut untuk segera menghapus unggahannya, lalu melaporkan kejadiannya`],
      [3, (s) => `Mengingatkan di grup bahwa dokumen tersebut bersifat internal`],
      [2, (s) => `Menyimpan bukti penyebaran dokumen untuk berjaga-jaga`],
      [1, (s) => `Membiarkannya karena bukan Anda yang mengunggah`],
    ] },
  { sub: 'Teknologi Informasi',
    text: (s) => `Rekan Anda, ${s.R}, meminta username dan password akun kerja Anda karena akunnya sedang bermasalah dan ia harus menyelesaikan tugas mendesak di ${s.T}. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menolak dengan sopan dan membantunya melapor ke admin sistem agar akunnya segera pulih`],
      [4, (s) => `Menjelaskan bahwa akun bersifat pribadi dan menawarkan bantuan menyelesaikan tugasnya bersama`],
      [3, (s) => `Memintanya menggunakan komputer Anda dengan pengawasan Anda`],
      [2, (s) => `Memberikan akses hanya untuk hari itu dan memintanya mengganti password setelahnya`],
      [1, (s) => `Memberikan akun Anda karena situasinya mendesak`],
    ] },
  { sub: 'Profesionalisme',
    text: (s) => `${s.A} memberikan Anda tugas tambahan yang sebenarnya di luar uraian tugas pokok Anda di ${s.T}, sementara beban kerja Anda sedang penuh. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menerima tugas dengan lapang dada, mengatur skala prioritas, dan mengomunikasikan target waktu yang realistis`],
      [4, (s) => `Menerima tugas sambil mendiskusikan penyesuaian tenggat dengan ${s.A}`],
      [3, (s) => `Menerima tugas dan mengerjakannya setelah tugas pokok selesai`],
      [2, (s) => `Menjelaskan beban kerja Anda dan meminta tugas diberikan bertahap`],
      [1, (s) => `Menolak karena tugas tersebut bukan tanggung jawab Anda`],
    ] },
  { sub: 'Profesionalisme',
    text: (s) => `Anda mengetahui rekan kerja Anda, ${s.R}, sering datang terlambat dan meninggalkan pekerjaan lebih awal di ${s.T}, sehingga sebagian tugasnya terbengkalai. Sikap Anda ...`,
    opts: [
      [5, (s) => `Mengingatkan ${s.R} secara pribadi dengan baik dan membantunya menata jadwal kerjanya`],
      [4, (s) => `Menyampaikan dalam forum tim pentingnya kedisiplinan tanpa menyebut nama`],
      [3, (s) => `Fokus menyelesaikan tugas sendiri dengan sebaik mungkin sebagai contoh`],
      [2, (s) => `Melaporkan kondisi tersebut kepada ${s.A} agar ditindaklanjuti`],
      [1, (s) => `Membiarkannya karena itu urusan ${s.R} dengan atasan`],
    ] },
  { sub: 'Profesionalisme',
    text: (s) => `Anda diminta ${s.A} menyelesaikan laporan dalam ${s.N} hari, padahal biasanya butuh waktu lebih lama. Padahal akhir pekan ini Anda sudah punya acara keluarga. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menyusun rencana kerja yang efisien agar laporan selesai tepat waktu tanpa mengorbankan kualitas`],
      [4, (s) => `Mengerjakan lembur di hari kerja dan tetap meluangkan waktu singkat untuk keluarga`],
      [3, (s) => `Meminta tambahan waktu kepada ${s.A} dengan alasan kualitas laporan`],
      [2, (s) => `Membatalkan acara keluarga demi menyelesaikan laporan`],
      [1, (s) => `Mengerjakan laporan seadanya yang penting selesai tepat waktu`],
    ] },
  { sub: 'Anti Radikalisme',
    text: (s) => `Di media sosial, Anda melihat unggahan yang berisi ajakan memerangi kelompok lain atas nama agama dan dibagikan di grup warga ${s.T}. Sikap Anda ...`,
    opts: [
      [5, (s) => `Tidak ikut menyebarkan, melaporkan konten tersebut, dan mengingatkan anggota grup akan bahaya hoaks serta ujaran kebencian`],
      [4, (s) => `Melaporkan konten ke platform media sosial dan tidak menanggapinya`],
      [3, (s) => `Menghapus tautan tersebut dari grup tanpa banyak komentar`],
      [2, (s) => `Mengabaikannya karena tidak ingin terlibat masalah`],
      [1, (s) => `Membagikannya ke grup lain untuk meminta pendapat`],
    ] },
  { sub: 'Anti Radikalisme',
    text: (s) => `Seorang kenalan mengajak Anda mengikuti kelompok kajian yang menolak Pancasila dan menganggap sistem pemerintahan Indonesia sesat. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menolak dengan tegas, menjelaskan pentingnya Pancasila sebagai dasar negara, dan menjauhi kelompok tersebut`],
      [4, (s) => `Menolak ajakannya dan mengingatkannya tentang bahaya paham radikal`],
      [3, (s) => `Menolak halus dengan alasan sibuk bekerja di ${s.T}`],
      [2, (s) => `Mendengarkan penjelasannya dulu tanpa berniat bergabung`],
      [1, (s) => `Datang sekali untuk mengetahui isi kajiannya`],
    ] },
  { sub: 'Anti Radikalisme',
    text: (s) => `Rekan kerja Anda di ${s.T}, ${s.R}, mulai sering menyampaikan pandangan bahwa hanya kelompoknya yang benar dan mengajak rekan lain menjauhi yang berbeda pendapat. Sikap Anda ...`,
    opts: [
      [5, (s) => `Mengajaknya berdialog tentang pentingnya toleransi dan keberagaman, serta melapor jika sikapnya makin mengganggu`],
      [4, (s) => `Mengingatkan bahwa di lingkungan kerja ASN menjunjung keberagaman dan persatuan`],
      [3, (s) => `Menjaga jarak dari topik tersebut agar suasana kerja tetap kondusif`],
      [2, (s) => `Menyarankan rekan lain tidak menanggapi ajakannya`],
      [1, (s) => `Membiarkannya karena setiap orang bebas berpendapat`],
    ] },
  { sub: 'Integritas',
    text: (s) => `Saat bertugas di ${s.T}, seorang warga menawarkan sejumlah uang agar pengurusan dokumennya dipercepat, melewati antrean warga lain. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menolak tegas dan menjelaskan bahwa semua warga dilayani sesuai antrean dan prosedur`],
      [4, (s) => `Menolak pemberiannya dan tetap melayani sesuai prosedur yang berlaku`],
      [3, (s) => `Menolak sambil menjelaskan jalur resmi percepatan layanan jika tersedia`],
      [2, (s) => `Mengabaikan tawarannya dan melanjutkan pekerjaan`],
      [1, (s) => `Menerima uangnya karena dokumennya memang akan tetap diproses`],
    ] },
  { sub: 'Integritas',
    text: (s) => `${s.A} meminta Anda mengubah data laporan di ${s.T} agar hasilnya terlihat lebih baik dari kenyataan. Anda tahu data asli sudah diverifikasi. Sikap Anda ...`,
    opts: [
      [5, (s) => `Menolak dengan sopan, menjelaskan risiko memanipulasi data, dan menawarkan solusi perbaikan kinerja yang jujur`],
      [4, (s) => `Meminta perintah tertulis resmi sambil menjelaskan keberatan Anda atas perubahan data`],
      [3, (s) => `Mengubah data sesuai permintaan tetapi menyimpan salinan data asli`],
      [2, (s) => `Meminta waktu mempertimbangkan dan berdiskusi dengan rekan senior`],
      [1, (s) => `Mengubah data sesuai permintaan karena itu perintah atasan`],
    ] },
  { sub: 'Kepemimpinan',
    text: (s) => `Anda ditunjuk ${s.A} menjadi ketua tim kecil di ${s.T}. Pada hari pertama, dua anggota tim Anda berselisih pendapat tentang cara membagi tugas. Sikap Anda ...`,
    opts: [
      [5, (s) => `Memfasilitasi diskusi agar keduanya menyampaikan pendapat, lalu mengambil keputusan pembagian yang adil sesuai keahlian`],
      [4, (s) => `Menengahi dengan membagi tugas berdasarkan beban yang seimbang`],
      [3, (s) => `Meminta keduanya menyelesaikan perbedaan pendapat secara kekeluargaan`],
      [2, (s) => `Memutuskan pembagian tugas sendiri agar tidak berlarut-larut`],
      [1, (s) => `Melaporkan perselisihan itu kepada ${s.A} agar diberi arahan`],
    ] },
  { sub: 'Kepemimpinan',
    text: (s) => `Tim Anda gagal mencapai target yang ditetapkan ${s.A} di ${s.T}. Sebagai ketua tim, dalam rapat evaluasi Anda akan ...`,
    opts: [
      [5, (s) => `Bertanggung jawab atas hasil tim, memaparkan evaluasi penyebab kegagalan, dan mengusulkan rencana perbaikan`],
      [4, (s) => `Menjelaskan kendala yang dihadapi tim beserta solusi ke depannya`],
      [3, (s) => `Meminta masukan anggota tim tentang penyebab gagalnya target`],
      [2, (s) => `Menjelaskan bahwa beberapa anggota kurang maksimal menjalankan tugas`],
      [1, (s) => `Menjelaskan bahwa target dari awal memang tidak realistis`],
    ] },
];

function genTKP() {
  const t = pick(TKP_TEMPLATES);
  const slots = { T: pick(TEMPAT), R: pick(NAMA), A: pick(ATASAN), N: String(randInt(2, 5)) };
  const pertanyaan = t.text(slots);
  const tiers = shuffle(t.opts); // acak posisi opsi
  const pilihan = {};
  const tkpScores = {};
  OPTIONS.forEach((k, i) => {
    pilihan[k] = tiers[i][1](slots);
    tkpScores[k] = tiers[i][0];
  });
  const jawaban = OPTIONS[tiers.findIndex(([score]) => score === 5)];
  return {
    subkategori: t.sub,
    pertanyaan,
    pilihan,
    jawaban,
    tkpScores,
    pembahasan: `Soal TKP dinilai dengan skala 1-5 per opsi. Opsi "${jawaban}" memperoleh skor tertinggi (5) karena menunjukkan sikap paling sesuai nilai ${t.sub}: proaktif, berorientasi solusi, dan menjunjung integritas. Opsi lain bernilai lebih rendah sesuai tingkat ketepatannya.`,
  };
}

/* ---------------- rencana distribusi ---------------- */
const PLAN = [
  { name: 'Deret Angka', kategori: 'TIU', gen: genDeret, weight: 20 },
  { name: 'Berhitung', kategori: 'TIU', gen: genBerhitung, weight: 20 },
  { name: 'Perbandingan Kuantitatif', kategori: 'TIU', gen: genPerbandingan, weight: 11 },
  { name: 'Soal Cerita', kategori: 'TIU', gen: genSoalCerita, weight: 13 },
  { name: 'Silogisme', kategori: 'TIU', gen: genSilogisme, weight: 7 },
  { name: 'Analogi', kategori: 'TIU', gen: genAnalogi, weight: 5 },
  { name: 'Sinonim', kategori: 'TIU', gen: genSinonim, weight: 2 },
  { name: 'Antonim', kategori: 'TIU', gen: genAntonim, weight: 2 },
  { name: 'TKP', kategori: 'TKP', gen: genTKP, weight: 20 },
];
const totalWeight = PLAN.reduce((s, p) => s + p.weight, 0);

function normalizeStem(text) {
  return String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function main() {
  // Muat stem yang sudah ada agar tidak duplikat dengan bank lama
  const seenStems = new Set();
  if (fs.existsSync(DATA_PATH)) {
    try {
      const existing = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
      for (const q of existing) seenStems.add(normalizeStem(q.pertanyaan));
      console.log(`Bank lama terdeteksi: ${existing.length} soal (stem dijadikan referensi anti-duplikat).`);
    } catch {
      console.log('[WARN] Gagal membaca data/questions.json sebagai referensi duplikat.');
    }
  }

  const out = [];
  const stats = {};
  const counters = { TIU: 0, TKP: 0, TWK: 0 };
  let produced = 0;

  for (const plan of PLAN) {
    const target = Math.round((plan.weight / totalWeight) * TARGET);
    let made = 0, attempts = 0;
    const maxAttempts = target * 8 + 200;
    while (made < target && attempts < maxAttempts) {
      attempts++;
      const q = plan.gen();
      if (!q) continue;
      const stemKey = normalizeStem(q.pertanyaan);
      if (seenStems.has(stemKey)) continue;
      seenStems.add(stemKey);
      counters[plan.kategori] += 1;
      const id = `GEN-${plan.kategori}-${String(counters[plan.kategori]).padStart(6, '0')}`;
      out.push({
        id,
        kategori: plan.kategori,
        subkategori: q.subkategori,
        pertanyaan: q.pertanyaan,
        pilihan: q.pilihan,
        jawaban: q.jawaban,
        pembahasan: q.pembahasan,
        tkpScores: q.tkpScores ?? null,
      });
      made++;
      produced++;
    }
    stats[plan.name] = { target, made, attempts };
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + '\n', 'utf8');

  console.log(`\n=== Generator Bank Soal (seed=${SEED}) ===`);
  for (const [name, s] of Object.entries(stats)) {
    console.log(`  ${name.padEnd(26)} target=${s.target}  dibuat=${s.made}${s.made < s.target ? '  (bank jenuh)' : ''}`);
  }
  console.log(`TOTAL dibuat: ${out.length} soal -> ${OUT_PATH}`);

  if (MERGE) {
    if (!fs.existsSync(DATA_PATH)) {
      console.error('[FAIL] --merge: data/questions.json tidak ditemukan.');
      process.exit(1);
    }
    const existing = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    const backup = DATA_PATH.replace(/\.json$/, `.backup-${Date.now()}.json`);
    fs.copyFileSync(DATA_PATH, backup);
    const merged = existing.concat(out);
    fs.writeFileSync(DATA_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8');
    console.log(`[MERGED] ${existing.length} + ${out.length} = ${merged.length} soal di data/questions.json`);
    console.log(`[BACKUP] ${backup}`);
    console.log('Saran: jalankan "node scripts/dedupe-and-sort-questions.mjs --write" lalu "node scripts/validate-questions.mjs".');
  }
}

main();
