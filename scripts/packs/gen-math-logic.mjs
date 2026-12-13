import {
  buildNumericDistractors,
  fmtDec,
  fmtInt,
  makeMcq,
  pick,
  randInt,
  shuffleWithRng,
} from './pack-helpers.mjs';

const ENTITIES = [
  'peserta pelatihan', 'pegawai instansi', 'auditor muda', 'kandidat CASN', 'staf perencana',
  'operator layanan', 'petugas arsip', 'analis anggaran', 'relawan lapangan', 'anggota tim evaluasi',
  'peserta ujian', 'pengawas mutu', 'koordinator wilayah', 'petugas survei', 'asisten peneliti',
];

const CITIES = [
  ['Jakarta', 'Bandung'], ['Surabaya', 'Malang'], ['Semarang', 'Yogyakarta'], ['Medan', 'Pematangsiantar'],
  ['Makassar', 'Parepare'], ['Palembang', 'Prabumulih'], ['Denpasar', 'Singaraja'], ['Padang', 'Bukittinggi'],
  ['Banjarmasin', 'Martapura'], ['Pontianak', 'Singkawang'], ['Manado', 'Bitung'], ['Samarinda', 'Balikpapan'],
];

const NAMES = [
  'Andi', 'Budi', 'Citra', 'Dian', 'Eko', 'Fitri', 'Gilang', 'Hana', 'Ilham', 'Jihan',
  'Kamil', 'Laras', 'Mahesa', 'Nadia', 'Oka', 'Putri', 'Qori', 'Raka', 'Sinta', 'Taufik',
  'Ulfa', 'Vino', 'Wulan', 'Yuda', 'Zahra',
];

/* ============================================================================
 * 1. TIU (Target 5.000 -> ~3.400 generated)
 * ============================================================================ */
function genTiuDeret(collector, rng) {
  const mode = randInt(rng, 0, 5);
  let seq = [];
  let ans = 0;
  let patternDesc = '';
  let tip = 'Selalu uji selisih tingkat 1 lalu tingkat 2 atau cek pola selang-seling bila naik-turun.';

  if (mode === 0) {
    // Selisih bertingkat +a, +(a+d), +(a+2d)...
    const s = randInt(rng, 2, 45);
    const d0 = randInt(rng, 2, 9);
    const dd = randInt(rng, 2, 6);
    seq = [s];
    for (let i = 0; i < 5; i++) seq.push(seq[i] + d0 + i * dd);
    ans = seq[5] + d0 + 5 * dd;
    patternDesc = `selisih bertambah tetap +${dd} pada tiap suku (+${d0}, +${d0 + dd}, +${d0 + 2 * dd}, dst.)`;
  } else if (mode === 1) {
    // Kombinasi x2 +/- k atau x3 +/- k
    const mul = pick(rng, [2, 3]);
    const k = pick(rng, [-3, -2, -1, 1, 2, 3, 4]);
    const s = randInt(rng, 2, 11);
    seq = [s];
    for (let i = 0; i < 4; i++) seq.push(seq[i] * mul + k);
    ans = seq[4] * mul + k;
    patternDesc = `setiap suku dikalikan ${mul} lalu ${k >= 0 ? `ditambah ${k}` : `dikurangi ${Math.abs(k)}`}`;
  } else if (mode === 2) {
    // Larik ganda (alternating): ganjil +a, genap +b
    const a0 = randInt(rng, 4, 30);
    const da = randInt(rng, 3, 14);
    const b0 = randInt(rng, 40, 120);
    const db = pick(rng, [-7, -5, -4, -3, 5, 6, 8, 9]);
    seq = [a0, b0, a0 + da, b0 + db, a0 + 2 * da, b0 + 2 * db];
    ans = a0 + 3 * da;
    patternDesc = `pola dua larik: posisi ganjil selalu ${da >= 0 ? `+${da}` : da}, sedangkan posisi genap ${db >= 0 ? `+${db}` : db}`;
    tip = 'Saat angka terlihat melompat-lompat, pisahkan dulu posisi ganjil (1,3,5,7) dari posisi genap (2,4,6).';
  } else if (mode === 3) {
    // Fibonacci tergeneralisasi + offset
    const s0 = randInt(rng, 2, 12);
    const s1 = randInt(rng, 3, 15);
    const off = pick(rng, [0, 1, 2, -1]);
    seq = [s0, s1];
    for (let i = 2; i < 6; i++) seq.push(seq[i - 1] + seq[i - 2] + off);
    ans = seq[5] + seq[4] + off;
    patternDesc = off === 0
      ? 'pola Fibonacci (suku berikutnya = jumlah 2 suku sebelumnya)'
      : `pola jumlah 2 suku sebelumnya lalu ${off > 0 ? `+ ${off}` : `- ${Math.abs(off)}`}`;
  } else if (mode === 4) {
    // Deret kuadrat bergeser n^2 + c
    const startN = randInt(rng, 2, 9);
    const c = pick(rng, [-3, -2, -1, 0, 1, 2, 3, 5, 7]);
    seq = [];
    for (let i = 0; i < 5; i++) seq.push((startN + i) ** 2 + c);
    ans = (startN + 5) ** 2 + c;
    patternDesc = `bilangan kuadrat berurutan mulai ${startN}² ${c === 0 ? '' : (c > 0 ? `+ ${c}` : `- ${Math.abs(c)}`)}`.trim();
  } else {
    // Deret Huruf E-J-O-T-Y
    const step = pick(rng, [2, 3, 4, 5]);
    const start = randInt(rng, 0, 25 - step * 4);
    const letters = [];
    for (let i = 0; i < 4; i++) letters.push(String.fromCharCode(65 + start + i * step));
    const ansChar = String.fromCharCode(65 + start + 4 * step);
    const dChars = shuffleWithRng(
      [1, -1, 2, -2, 3]
        .map((delta) => start + 4 * step + delta)
        .filter((idx) => idx >= 0 && idx < 26)
        .map((idx) => String.fromCharCode(65 + idx)),
      rng
    ).slice(0, 4);
    return makeMcq({
      id: collector.nextId('tiu-gen'),
      kategori: 'TIU',
      subkategori: 'Deret Angka',
      pertanyaan: `Tentukan huruf lanjutan yang tepat untuk melengkapi seri: ${letters.join(' — ')} — …`,
      correct: ansChar,
      distractors: dChars,
      intiSoal: `Mengidentifikasi lompatan indeks alfabet konsisten pada seri huruf.`,
      caraPahami: `Konversi memakai jangkar E=5, J=10, O=15, T=20, Y=25 menghasilkan posisi ${letters.map((ch) => `${ch}(${ch.charCodeAt(0) - 64})`).join(', ')}. Selisih konstan +${step}, sehingga posisi ke-5 adalah ${start + 4 * step + 1} (${ansChar}).`,
      tips: 'Ubah huruf ke angka 1–26 lewat patokan E-J-O-T-Y agar selisih langsung terbaca.',
      rng,
    });
  }

  const distractors = buildNumericDistractors(ans, [ans + 2, ans - 2, ans + 4, ans - 3, ans + 6]);
  return makeMcq({
    id: collector.nextId('tiu-gen'),
    kategori: 'TIU',
    subkategori: 'Deret Angka',
    pertanyaan: `Bilangan yang paling tepat untuk melanjutkan deret ${seq.join(', ')}, … adalah`,
    correct: fmtInt(ans),
    distractors,
    intiSoal: 'Menemukan aturan perubahan suku pada barisan bilangan untuk menentukan suku berikutnya.',
    caraPahami: `Dari barisan ${seq.join(', ')}, terlihat ${patternDesc}. Meneruskan aturan tersebut ke suku berikutnya menghasilkan ${fmtInt(ans)}.`,
    tips: tip,
    rng,
  });
}

function genTiuBerhitung(collector, rng) {
  const mode = randInt(rng, 0, 5);
  let pertanyaan = '';
  let ans = 0;
  let formatFn = fmtInt;
  let cara = '';
  let tip = 'Gunakan pemfaktoran distributif, pecahan istimewa, atau hukum simetri a%×b = b%×a untuk hemat waktu.';

  if (mode === 0) {
    // Identitas selisih kuadrat + offset: a^2 - b^2 + c
    const b = randInt(rng, 18, 95);
    const diff = pick(rng, [4, 6, 8, 12, 14, 16, 20]);
    const a = b + diff;
    const extra = randInt(rng, 5, 40);
    ans = a * a - b * b + extra;
    pertanyaan = `Hasil dari ${a}² − ${b}² + ${extra} adalah …`;
    cara = `Gunakan a² − b² = (a + b)(a − b) = (${a} + ${b})(${a} − ${b}) = ${a + b} × ${diff} = ${fmtInt((a + b) * diff)}. Ditambah ${extra} menghasilkan ${fmtInt(ans)}.`;
  } else if (mode === 1) {
    // Persentase simetri: p% dari A + q% dari B
    const p = pick(rng, [12, 15, 20, 25, 30, 35, 40, 45]);
    const A = randInt(rng, 4, 24) * 25;
    const q = pick(rng, [10, 12, 16, 20, 24, 25, 30]);
    const B = randInt(rng, 3, 20) * 25;
    ans = (p * A + q * B) / 100;
    formatFn = (x) => fmtDec(x, 2);
    pertanyaan = `Nilai dari ${p}% × ${fmtInt(A)} + ${q}% × ${fmtInt(B)} adalah …`;
    cara = `${p}% × ${A} = ${fmtDec((p * A) / 100, 2)}, dan ${q}% × ${B} = ${fmtDec((q * B) / 100, 2)}. Penjumlahan keduanya tepat ${formatFn(ans)}.`;
  } else if (mode === 2) {
    // Persamaan linear ax + b = cx + d, tanya kx + m
    const xVal = randInt(rng, 3, 18);
    const c = randInt(rng, 2, 6);
    const a = c + randInt(rng, 2, 5);
    const b = randInt(rng, 4, 25);
    const d = (a - c) * xVal + b;
    const k = randInt(rng, 2, 6);
    const m = pick(rng, [-5, -3, 2, 4, 7]);
    ans = k * xVal + m;
    pertanyaan = `Jika ${a}x + ${b} = ${c}x + ${d}, maka nilai ${k}x ${m >= 0 ? `+ ${m}` : `− ${Math.abs(m)}`} adalah …`;
    cara = `(${a} − ${c})x = ${d} − ${b} → ${a - c}x = ${d - b} → x = ${xVal}. Substitusikan x = ${xVal} ke ekspresi ${k}x ${m >= 0 ? `+ ${m}` : `− ${Math.abs(m)}`} diperoleh ${ans}.`;
    tip = 'Periksa selalu apakah pertanyaan menanyakan nilai x atau ekspresi turunan seperti kx ± m!';
  } else if (mode === 3) {
    // Distributif A*B + A*C - A*D
    const A = pick(rng, [12, 15, 18, 24, 25, 32, 36, 45]);
    const B = randInt(rng, 14, 48);
    const C = randInt(rng, 12, 35);
    const D = randInt(rng, 5, Math.min(B + C - 2, 30));
    ans = A * (B + C - D);
    pertanyaan = `Hitung nilai paling cepat dari (${A} × ${B}) + (${A} × ${C}) − (${A} × ${D}) = …`;
    cara = `Tarik faktor persekutuan ${A}: ${A} × (${B} + ${C} − ${D}) = ${A} × ${B + C - D} = ${fmtInt(ans)}.`;
  } else if (mode === 4) {
    // Rasio bertingkat A:B
    const p = randInt(rng, 2, 7);
    const q = randInt(rng, p + 1, 11);
    const mul = randInt(rng, 6, 25);
    const sum = (p + q) * mul;
    ans = (q - p) * mul;
    pertanyaan = `Perbandingan anggaran kegiatan A dan B adalah ${p} : ${q}. Jika total anggaran kedua kegiatan Rp${fmtInt(sum)} juta, berapakah selisih anggaran keduanya (dalam juta)?`;
    cara = `Selisih rasio = (${q} − ${p}) = ${q - p} bagian dari total ${p + q} bagian → (${q - p}/${p + q}) × ${fmtInt(sum)} = ${fmtInt(ans)} juta.`;
  } else {
    // Diskon bertingkat
    const d1 = pick(rng, [10, 15, 20, 25, 30]);
    const d2 = pick(rng, [10, 15, 20]);
    const price = randInt(rng, 4, 20) * 100000;
    ans = price * (1 - d1 / 100) * (1 - d2 / 100);
    pertanyaan = `Sebuah perangkat kerja seharga Rp${fmtInt(price)} mendapat diskon beruntun ${d1}% lalu diskon tambahan ${d2}%. Harga bersih yang harus dibayar adalah …`;
    cara = `Faktor bayar bertahap = (100% − ${d1}%) × (100% − ${d2}%) = ${(100 - d1) / 100} × ${(100 - d2) / 100}. Harga akhir = Rp${fmtInt(price)} × ${fmtDec((1 - d1 / 100) * (1 - d2 / 100), 4)} = Rp${fmtInt(ans)}.`;
    formatFn = (x) => `Rp${fmtInt(x)}`;
  }

  const stepDist = Math.max(2, Math.round(Math.abs(ans) * 0.08));
  const distractors = buildNumericDistractors(
    ans,
    [ans + stepDist, ans - stepDist, ans + 2 * stepDist, ans + (stepDist > 5 ? -5 : 4)],
    formatFn
  );
  return makeMcq({
    id: collector.nextId('tiu-gen'),
    kategori: 'TIU',
    subkategori: 'Berhitung',
    pertanyaan,
    correct: formatFn(ans),
    distractors,
    intiSoal: 'Menyelesaikan operasi aritmatika dan aljabar praktis secara tepat.',
    caraPahami: cara,
    tips: tip,
    rng,
  });
}

function genTiuPerbandingan(collector, rng) {
  const mode = randInt(rng, 0, 3);
  let descP = '';
  let descQ = '';
  let valP = 0;
  let valQ = 0;
  let context = '';

  if (mode === 0) {
    const p1 = pick(rng, [12, 15, 18, 20, 24, 25, 30, 35]);
    const v1 = randInt(rng, 2, 18) * 50;
    const p2 = pick(rng, [14, 16, 20, 22, 25, 28, 32]);
    const v2 = randInt(rng, 2, 18) * 50;
    valP = (p1 * v1) / 100;
    valQ = (p2 * v2) / 100;
    context = `Diketahui P = ${p1}% dari ${fmtInt(v1)} dan Q = ${p2}% dari ${fmtInt(v2)}.`;
    descP = `${valP}`;
    descQ = `${valQ}`;
  } else if (mode === 1) {
    const workers = randInt(rng, 6, 20);
    const days = randInt(rng, 8, 25);
    const mult = randInt(rng, 2, 5);
    const newWorkers = workers + mult;
    valP = (workers * days) / newWorkers;
    valQ = randInt(rng, Math.max(3, Math.floor(valP) - 2), Math.ceil(valP) + 2);
    context = `Suatu pekerjaan selesai oleh ${workers} orang dalam ${days} hari. Jika dikerjakan ${newWorkers} orang, waktu selesai adalah P hari, sedangkan Q = ${valQ}.`;
    descP = `${fmtDec(valP, 2)} hari`;
    descQ = `${valQ} hari`;
  } else if (mode === 2) {
    const x = randInt(rng, 3, 15);
    const y = randInt(rng, 3, 15);
    const c1 = randInt(rng, 2, 5);
    const c2 = randInt(rng, 2, 5);
    valP = c1 * x + c2 * y;
    valQ = c2 * x + c1 * y;
    context = `Diketahui x = ${x} dan y = ${y}. Nilai P = ${c1}x + ${c2}y dan Q = ${c2}x + ${c1}y.`;
    descP = `${valP}`;
    descQ = `${valQ}`;
  } else {
    const a = randInt(rng, 3, 14);
    const b = randInt(rng, 2, 12);
    valP = (a + b) * (a + b);
    valQ = a * a + b * b + randInt(rng, 5, 2 * a * b + 15);
    context = `Untuk a = ${a} dan b = ${b}, diketahui P = (a + b)² dan Q = a² + b² + ${valQ - a * a - b * b}.`;
    descP = `${valP}`;
    descQ = `${valQ}`;
  }

  let correct = 'Hubungan P dan Q tidak dapat ditentukan';
  if (Math.abs(valP - valQ) < 1e-9) correct = 'P = Q';
  else if (valP > valQ) correct = 'P > Q';
  else correct = 'P < Q';

  const pool = ['P > Q', 'P < Q', 'P = Q', '2P = 3Q', 'Hubungan P dan Q tidak dapat ditentukan'];
  const distractors = pool.filter((x) => x !== correct);

  return makeMcq({
    id: collector.nextId('tiu-gen'),
    kategori: 'TIU',
    subkategori: 'Perbandingan Kuantitatif',
    pertanyaan: `${context} Manakah hubungan yang benar antara kuantitas P dan Q?`,
    correct,
    distractors,
    intiSoal: 'Membandingkan dua besaran kuantitatif P dan Q tanpa perlu tersesat oleh satuan berbeda.',
    caraPahami: `Dengan menghitung nilai masing-masing diperoleh P = ${descP} dan Q = ${descQ}. Maka perbandingan tepat adalah ${correct}.`,
    tips: 'Sederhanakan kedua ruas sebelum menghitung penuh, lalu cek apakah P = Q atau selisih positif/negatif.',
    rng,
  });
}

function genTiuSoalCerita(collector, rng) {
  const mode = randInt(rng, 0, 3);
  let pertanyaan = '';
  let ans = 0;
  let formatFn = (v) => `${fmtDec(v, 2)} jam`;
  let cara = '';

  if (mode === 0) {
    // Berpapasan berlawanan arah berangkat bersamaan atau selisih waktu
    const [k1, k2] = pick(rng, CITIES);
    const v1 = randInt(rng, 4, 9) * 10;
    const v2 = randInt(rng, 4, 8) * 10;
    const tHour = pick(rng, [2, 2.5, 3, 3.5, 4]);
    const jarak = (v1 + v2) * tHour;
    ans = tHour;
    pertanyaan = `Jarak kota ${k1} ke ${k2} adalah ${fmtInt(jarak)} km. Sebuah mobil berangkat dari ${k1} pukul 07.00 dengan kecepatan ${v1} km/jam menuju ${k2}, dan pada saat bersamaan bus berangkat dari ${k2} menuju ${k1} berkecepatan ${v2} km/jam. Setelah berapa lama keduanya berpapasan?`;
    cara = `Berlawanan arah -> kecepatan dijumlahkan: v_gab = ${v1} + ${v2} = ${v1 + v2} km/jam. Waktu berpapasan t = ${jarak} / ${v1 + v2} = ${fmtDec(ans, 2)} jam.`;
  } else if (mode === 1) {
    // Kerja bareng 2 tim/keran
    const t1 = pick(rng, [6, 10, 12, 15, 20, 30]);
    const t2 = pick(rng, [10, 12, 15, 20, 30, 60]);
    const eff = (t1 * t2) / (t1 + t2);
    ans = eff;
    formatFn = (v) => `${fmtDec(v, 2)} menit`;
    pertanyaan = `Pompa A dapat mengisi tandon posko layanan hingga penuh dalam ${t1} menit, sedangkan Pompa B dalam ${t2} menit. Jika kedua pompa dibuka bersamaan, waktu yang diperlukan untuk mengisi penuh tandon tersebut adalah …`;
    cara = `Kecepatan gabungan = 1/${t1} + 1/${t2} = (${t1 + t2})/${t1 * t2}. Waktu selesai = (${t1}×${t2})/(${t1}+${t2}) = ${formatFn(ans)}.`;
  } else if (mode === 2) {
    // Nilai rata-rata gabungan (weighted average)
    const n1 = randInt(rng, 10, 30);
    const m1 = randInt(rng, 68, 86);
    const n2 = randInt(rng, 2, 10);
    const m2 = randInt(rng, 75, 96);
    ans = (n1 * m1 + n2 * m2) / (n1 + n2);
    formatFn = (v) => fmtDec(v, 2);
    pertanyaan = `Rata-rata skor Tryout ${n1} ${pick(rng, ENTITIES)} adalah ${m1}. Jika ditambah nilai ${n2} peserta susulan dengan rata-rata ${m2}, rata-rata skor gabungan menjadi …`;
    cara = `Jumlah nilai total = (${n1}×${m1}) + (${n2}×${m2}) = ${n1 * m1 + n2 * m2}. Dibagi total ${n1 + n2} peserta menghasilkan ${formatFn(ans)}.`;
  } else {
    // Skala peta
    const scaleKmPerCm = randInt(rng, 2, 15);
    const cm = randInt(rng, 4, 24);
    ans = cm * scaleKmPerCm;
    formatFn = (v) => `${fmtInt(v)} km`;
    pertanyaan = `Pada peta berskala 1 : ${fmtInt(scaleKmPerCm * 100000)}, jarak antara dua kantor pelayanan diukur ${cm} cm. Jarak sebenarnya kedua kantor tersebut adalah …`;
    cara = `Coret 5 nol di penyebut skala untuk ubah cm ke km: 1 cm = ${scaleKmPerCm} km. Jarak sebenarnya = ${cm} × ${scaleKmPerCm} = ${fmtInt(ans)} km.`;
  }

  const delta = ans < 5 ? 0.5 : Math.max(1, Math.round(ans * 0.1));
  const distractors = buildNumericDistractors(
    ans,
    [ans + delta, Math.max(0.5, ans - delta), ans + 2 * delta, ans + 3 * delta],
    formatFn
  );
  return makeMcq({
    id: collector.nextId('tiu-gen'),
    kategori: 'TIU',
    subkategori: 'Soal Cerita',
    pertanyaan,
    correct: formatFn(ans),
    distractors,
    intiSoal: 'Memodelkan masalah kecepatan, debit gabungan, rata-rata berbobot, atau skala peta ke bentuk matematika.',
    caraPahami: cara,
    tips: 'Samakan satuan dulu (menit vs jam, cm vs km) sebelum mengeksekusi pembagian atau perkalian.',
    rng,
  });
}

function genTiuSilogisme(collector, rng) {
  const subjects = [
    ['pendaftar yang lolos administrasi', 'mendapat kartu ujian CAT', 'mengikuti seleksi kompetensi dasar'],
    ['pegawai unit pelayanan', 'mengikuti lokakarya etika digital', 'mendapat sertifikat kompetensi layanan'],
    ['berkas pengajuan sertifikasi', 'diverifikasi tim inspektorat', 'dicatat ke sistem pelaporan pusat'],
    ['peserta pembekalan pra-tugas', 'menguasai standar operasional baku', 'ditempatkan di posko layanan utama'],
    ['arsip dinas berklasifikasi vital', 'disimpan pada lemari tahan api', 'terdaftar di berita acara inventaris'],
    ['usulan inovasi daerah', 'lolos kurasi panel ahli', 'diterbitkan dalam indeks tata kelola'],
    ['anggota tim audit internal', 'menyelesaikan modul manajemen risiko', 'berhak menandatangani kertas kerja'],
    ['produk layanan berbasis aplikasi', 'melewati uji keamanan penetrasi', 'mendapat persetujuan integrasi SPLP'],
    ['calon penyuluh lapangan', 'menuntaskan orientasi wilayah binaan', 'diterbitkan surat tugas operasional'],
    ['dokumen kontrak barang modal', 'diteliti pejabat pembuat komitmen', 'diarsipkan dalam portal pengadaan'],
    ['pegawai tugas belajar', 'menyerahkan laporan kemajuan semester', 'memperoleh perpanjangan izin belajar'],
    ['panitia pengadaan elektronik', 'mematuhi pakta integritas pengadaan', 'diizinkan membuka dokumen penawaran'],
    ['tim pengolah data sensus', 'menjalani kalibrasi kuesioner lapangan', 'menerima akses basis data terenkripsi'],
    ['tenaga kesehatan siaga bencana', 'menyelesaikan simulasi triase START', 'ditugaskan ke posko darurat terdepan'],
    ['widyaiswara diklat teknis', 'menyusun modul pembelajaran digital', 'menjadi penguji sertifikasi kompetensi'],
  ];

  const names = shuffleWithRng(NAMES, rng);
  const unitName = pick(rng, ['Direktorat A', 'Bagian Umum', 'Kantor Wilayah', 'Unit Kepatuhan', 'Seksi Layanan', 'Balai Teknis', 'Tim Proyek', 'Subbagian Data']);
  const [sub, p2, p3] = pick(rng, subjects);
  const person = `${names[0]} (${unitName})`;
  const pattern = randInt(rng, 0, 3);

  let p1Text = '';
  let p2Text = '';
  let correct = '';
  let distractors = [];
  let rule = '';

  if (pattern === 0) {
    // Modus Tollens + Rantai: P -> Q, Q -> R, ~R -> ~P
    p1Text = `Jika seseorang termasuk ${sub}, maka ia ${p2}.`;
    p2Text = `Jika ia ${p2}, maka ia ${p3}.`;
    const p3Text = `Diketahui ${person} tidak ${p3}.`;
    correct = `${person} bukan termasuk ${sub}.`;
    distractors = [
      `${person} tetap ${p2} meski belum selesai.`,
      `Sebagian yang bukan ${sub} tetap ${p3}.`,
      `${person} termasuk ${sub} dengan syarat khusus.`,
      `Tidak ada hubungan antara status ${person} dan proses verifikasi.`,
    ];
    rule = 'Rantai implikasi P → Q → R disimpulkan P → R. Kontraposisi (Modus Tollens) atas ~R wajib menghasilkan ~P.';
    return makeMcq({
      id: collector.nextId('tiu-gen'),
      kategori: 'TIU',
      subkategori: 'Silogisme',
      pertanyaan: `${p1Text} ${p2Text} ${p3Text} Kesimpulan yang paling sah adalah …`,
      correct,
      distractors,
      intiSoal: 'Menarik simpulan sah melalui rantai implikasi (Silogisme Hipotetis) dan Modus Tollens.',
      caraPahami: rule,
      tips: 'Jika ~Q atau ~R muncul di premis fakta, carilah simpulan ~P; jangan memilih opsi yang membalik implikasi!',
      rng,
    });
  } else if (pattern === 1) {
    // Semua A adalah B; Sebagian A adalah C -> Sebagian B adalah C
    p1Text = `Semua ${sub} wajib ${p2}.`;
    p2Text = `Sebagian ${sub} di wilayah Timur juga ${p3}.`;
    correct = `Sebagian yang ${p2} juga ${p3}.`;
    distractors = [
      `Semua yang ${p2} pasti ${p3}.`,
      `Semua yang ${p3} tidak perlu ${p2}.`,
      `Tidak ada ${sub} yang ${p2} sekaligus ${p3}.`,
      `Semua ${sub} bukan bagian dari kelompok yang ${p3}.`,
    ];
    rule = 'Hukum kuantor: kombinasi "Semua" dan "Sebagian" hanya boleh menghasilkan simpulan berkuantor "Sebagian", tidak boleh "Semua".';
  } else if (pattern === 2) {
    // Disjungtif P v Q; ~P -> Q
    const alt = pick(rng, ['mengikuti briefing daring', 'menyerahkan ringkasan laporan', 'menghubungi pembimbing unit']);
    p1Text = `Setiap ${pick(rng, ENTITIES)} harus memilih antara ${p2} atau ${alt}.`;
    p2Text = `Saat jadwal evaluasi tiba, ${person} tercatat tidak ${alt}.`;
    correct = `${person} pasti ${p2}.`;
    distractors = [
      `${person} tidak menjalankan kedua pilihan tersebut.`,
      `Semua rekan ${person} memilih ${alt}.`,
      `${person} akan dikenai sanksi tanpa kepastian pilihan.`,
      `Tidak dapat ditentukan apakah ${person} ${p2}.`,
    ];
    rule = 'Silogisme Disjungtif: dari premis (P atau Q) dengan fakta (~Q), maka P harus benar.';
  } else {
    // Modus Ponens sederhana yang menipu dengan variasi negasi ekuivalen
    p1Text = `Setiap kali ${person} bertugas sebagai ${pick(rng, ['koordinator', 'sekretaris', 'verifikator'])}, sistem otomatis ${p3}.`;
    p2Text = `Hari Senin ini ${person} menerima penugasan sebagai ${pick(rng, ['koordinator', 'sekretaris', 'verifikator'])} maupun tidak — tepatnya pada shift pagi ${person} benar-benar ditugaskan sebagai verifikator yang sama dengan syarat utama tadi, yakni ia bertugas penuh.`;
    // Buat jauh lebih bersih dan ringkas:
    const role = pick(rng, ['koordinator shift', 'verifikator berkas', 'petugas loket prioritas', 'operator rekapitulasi']);
    p1Text = `Apabila ${person} ditetapkan menjadi ${role}, seluruh tim wajib ${p2}.`;
    p2Text = `Hari ini surat tugas ${person} sebagai ${role} resmi berlaku.`;
    correct = `Seluruh tim wajib ${p2}.`;
    distractors = [
      `${person} dibebaskan dari kewajiban ${p2}.`,
      `Hanya sebagian kecil tim yang perlu ${p2}.`,
      `Penetapan ${role} dibatalkan karena tidak ${p2}.`,
      `Simpulan hanya berlaku bila ${person} tidak bertugas.`,
    ];
    rule = 'Modus Ponens: premis P → Q dan fakta P menghasilkan kesimpulan pasti Q.';
  }

  return makeMcq({
    id: collector.nextId('tiu-gen'),
    kategori: 'TIU',
    subkategori: 'Silogisme',
    pertanyaan: `${p1Text} ${p2Text} Berdasarkan kedua premis tersebut, simpulan yang sah adalah …`,
    correct,
    distractors,
    intiSoal: 'Menerapkan kaidah penarikan kesimpulan deduktif tanpa memasukkan asumsi luar premis.',
    caraPahami: rule,
    tips: 'Patuhi mutlak isi premis dan waspadai jebakan kuantor "Semua" saat salah satu premis bernilai "Sebagian".',
    rng,
  });
}

function genTiuAnalitis(collector, rng) {
  const mode = randInt(rng, 0, 1);
  if (mode === 0) {
    // 5 orang urutan nilai/tinggi/kecepatan
    const perm = shuffleWithRng(NAMES, rng).slice(0, 5); // index 0 = tertinggi, 4 = terendah
    const attr = pick(rng, [
      ['skor evaluasi', 'lebih tinggi daripada', 'tertinggi ke-2', 1],
      ['skor evaluasi', 'lebih tinggi daripada', 'terendah ke-2', 3],
      ['usia masa kerja', 'lebih tinggi daripada', 'tertinggi ke-1', 0],
      ['indeks kinerja', 'lebih tinggi daripada', 'terendah ke-1', 4],
    ]);
    const [noun, cmp, targetLabel, targetIdx] = attr;
    const p1 = `${perm[0]} memiliki ${noun} ${cmp} ${perm[1]}`;
    const p2 = `${perm[2]} berada tepat di antara ${perm[1]} dan ${perm[3]}`;
    const p3 = `${perm[4]} lebih rendah daripada ${perm[3]}`;
    const p4 = `${perm[1]} ${cmp} ${perm[2]}`;
    const ans = perm[targetIdx];
    const distractors = perm.filter((n) => n !== ans);
    return makeMcq({
      id: collector.nextId('tiu-gen'),
      kategori: 'TIU',
      subkategori: 'Analitis',
      pertanyaan: `Dalam rekap ${noun} lima pegawai (${shuffleWithRng(perm, rng).join(', ')}): ${p1}; ${p2}; ${p4}; serta ${p3}. Siapakah yang menempati peringkat ${targetLabel}?`,
      correct: ans,
      distractors,
      intiSoal: 'Menyusun rantai urutan komparatif (>) dari beberapa syarat parsial.',
      caraPahami: `Dengan simbol > diperoleh urutan lengkap dari tertinggi ke terendah: ${perm.join(' > ')}. Maka peringkat ${targetLabel} ditempati oleh ${ans}.`,
      tips: 'Langsung tulis tanda > pada kertas buram dan sambungkan elemen beririsan sebelum menjawab.',
      rng,
    });
  }

  // Modulo-7 jadwal
  const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const startIdx = randInt(rng, 0, 6);
  const offset = randInt(rng, 25, 290);
  const ansIdx = (startIdx + offset) % 7;
  const ansDay = DAYS[ansIdx];
  const distractors = DAYS.filter((d) => d !== ansDay).slice(0, 4);
  return makeMcq({
    id: collector.nextId('tiu-gen'),
    kategori: 'TIU',
    subkategori: 'Analitis',
    pertanyaan: `Rapat koordinasi pertama dilaksanakan pada hari ${DAYS[startIdx]}. Jika audit berikutnya dijadwalkan tepat ${offset} hari setelah hari tersebut, jatuh pada hari apakah audit dilaksanakan?`,
    correct: ansDay,
    distractors: shuffleWithRng(DAYS.filter((d) => d !== ansDay), rng).slice(0, 4),
    intiSoal: 'Menentukan hari pada kalender menggunakan sisa bagi modulo 7.',
    caraPahami: `Setiap 7 hari berulang ke hari yang sama. Hitung ${offset} mod 7 = ${offset % 7}. Melangkah ${offset % 7} hari setelah ${DAYS[startIdx]} tepat jatuh pada hari ${ansDay}.`,
    tips: 'Bagi selisih hari dengan 7 dan gunakan sisa baginya saja agar hitungan selesai dalam 5 detik.',
    rng,
  });
}

function genTiuAnalogi(collector, rng) {
  const families = [
    // Alat : Profesi
    [
      ['STETOSKOP', 'DOKTER'], ['TERMOMETER', 'PERAWAT'], ['MIKROSKOP', 'PENELITI'],
      ['TEODOLIT', 'SURVEYOR'], ['PALU HAKIM', 'HAKIM'], ['KUAS', 'PELUKIS'],
      ['PAHAT', 'PEMATUNG'], ['OSILOSKOP', 'TEKNISI ELEKTRO'], ['KOMPAS', 'NAKHODA'],
      ['SEXTAN', 'NAVIGATOR'], ['BAROMETER', 'METEOROLOG'], ['KALKULATOR', 'AKUNTAN'],
      ['LOUPE', 'AHLI PERMATA'], ['GRAMOFON', 'ARSIPARIS AUDIO'],
    ],
    // Ilmu : Objek Kajian
    [
      ['KARDIOLOGI', 'JANTUNG'], ['DERMATOLOGI', 'KULIT'], ['OFTALMOLOGI', 'MATA'],
      ['ENTOMOLOGI', 'SERANGGA'], ['ORNITOLOGI', 'BURUNG'], ['IKTIOLOGI', 'IKAN'],
      ['BOTANI', 'TUMBUHAN'], ['MIKOLOGI', 'JAMUR'], ['SEISMOLOGI', 'GEMPA BUMI'],
      ['VULKANOLOGI', 'GUNUNG API'], ['DEMOGRAFI', 'KEPENDUDUKAN'], ['EPIDEMIOLOGI', 'WABAH PENYAKIT'],
    ],
    // Satuan : Besaran
    [
      ['PASCAL', 'TEKANAN'], ['JOULE', 'ENERGI'], ['NEWTON', 'GAYA'], ['HERTZ', 'FREKUENSI'],
      ['WATT', 'DAYA'], ['KELVIN', 'SUHU'], ['CANDELA', 'INTENSITAS CAHAYA'], ['AMPERE', 'ARUS LISTRIK'],
      ['KNOT', 'KECEPATAN KAPAL'], ['DESIBEL', 'TARAF BUNYI'], ['OHM', 'HAMBATAN LISTRIK'], ['LUMEN', 'FLUKS CAHAYA'],
    ],
    // Bagian : Keseluruhan
    [
      ['PASAL', 'UNDANG-UNDANG'], ['BAB', 'BUKU'], ['BAIT', 'PUISI'], ['ADegan', 'DRAMA'],
      ['SEL', 'JARINGAN'], ['ATOM', 'MOLEKUL'], ['RUKUN', 'KELURAHAN'], ['KECAMATAN', 'KABUPATEN'],
      ['SILABUS', 'KURIKULUM'], ['KELOPAK', 'BUNGA'], ['KROMOSOM', 'GENOM'],
    ],
  ];

  const famIdx = randInt(rng, 0, families.length - 1);
  const pool = families[famIdx];
  const picked = shuffleWithRng(pool, rng);
  const [a1, a2] = picked[0];
  const [b1, b2] = picked[1];

  const correct = `${b1} : ${b2}`;
  // Buat 4 distraktor dengan membalik arah atau mengambil relasi salah dari keluarga lain
  const otherFam = families[(famIdx + 1) % families.length];
  const distractors = [
    `${b2} : ${b1}`,
    `${picked[2][1]} : ${picked[2][0]}`,
    `${otherFam[0][0]} : ${otherFam[0][1]}`,
    `${otherFam[1][0]} : ${otherFam[1][1]}`,
  ];

  const relLabel = ['alat dan profesi pengguna', 'bidang ilmu dan objek kajiannya', 'satuan baku dan besarannya', 'bagian penyusun dan keseluruhannya'][famIdx];
  return makeMcq({
    id: collector.nextId('tiu-gen'),
    kategori: 'TIU',
    subkategori: 'Analogi',
    pertanyaan: `Tentukan pasangan kata yang memiliki kesamaan pola hubungan dengan ${a1} : ${a2} = …`,
    correct,
    distractors,
    intiSoal: `Menemukan padanan jenis dan arah hubungan (${relLabel}).`,
    caraPahami: `Hubungan ${a1} → ${a2} bermakna ${relLabel} dengan urutan yang sama persis dengan ${b1} → ${b2}. Opsi yang urutannya terbalik (${b2} : ${b1}) otomatis salah arah.`,
    tips: 'Buat kalimat jembatan spesifik dari kata kiri ke kanan lalu uji kesesuaian arah di setiap opsi.',
    rng,
  });
}

export function fillTiuPack(collector, rng) {
  const weights = [
    genTiuDeret, genTiuDeret,
    genTiuBerhitung, genTiuBerhitung,
    genTiuPerbandingan,
    genTiuSoalCerita, genTiuSoalCerita,
    genTiuSilogisme,
    genTiuAnalitis,
    genTiuAnalogi,
  ];
  let guard = 0;
  while (collector.needsMore() && guard < 60000) {
    guard += 1;
    const fn = weights[guard % weights.length];
    const q = fn(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

/* ============================================================================
 * 2. PSIKOTES SKB (Target 5.000 -> ~4.973 generated)
 * ============================================================================ */
const SYMBOLS_BANK = ['★', '◆', '▲', '●', '■', '✚', '✖', '✦', '◈', '▼', '◀', '▶', '⬟', '⬢'];
const LETTERS_CLEAN = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K', 'M', 'N', 'P', 'R', 'S', 'T', 'U', 'W', 'X', 'Y', 'Z'];
const DIGITS_ALL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function genPsikotesHilang(collector, rng) {
  const variant = randInt(rng, 0, 2);
  let pool = DIGITS_ALL;
  let sub = 'Kecermatan Angka Hilang';
  let typeName = 'angka';
  if (variant === 1) {
    pool = LETTERS_CLEAN;
    sub = 'Kecermatan Huruf Hilang';
    typeName = 'huruf';
  } else if (variant === 2) {
    pool = SYMBOLS_BANK;
    sub = 'Kecermatan Simbol Hilang';
    typeName = 'simbol';
  }

  const keySet = shuffleWithRng(pool, rng).slice(0, 5); // 5 kunci kolom
  const missingIdx = randInt(rng, 0, 4);
  const missingVal = keySet[missingIdx];
  const shown = shuffleWithRng(keySet.filter((_, i) => i !== missingIdx), rng);

  const keyDisp = keySet.join('  ');
  const shownDisp = shown.join('  ');
  const distractors = keySet.filter((x) => x !== missingVal);

  return makeMcq({
    id: collector.nextId('psi-gen'),
    kategori: 'TIU',
    moduleSlug: 'skb-psikotes',
    subkategori: sub,
    pertanyaan: `Kolom Kunci (5 ${typeName}): [ ${keyDisp} ]. Pada baris soal berikut tertulis: [ ${shownDisp} ]. Manakah 1 ${typeName} yang HILANG dari baris tersebut?`,
    correct: missingVal,
    distractors,
    intiSoal: `Uji kecermatan membandingkan 5 ${typeName} pada kolom acuan terhadap 4 ${typeName} di baris soal.`,
    caraPahami: `Lima ${typeName} pada kunci adalah ${keySet.join(', ')}. Keempat ${typeName} yang sudah tampil adalah ${shown.join(', ')}, sehingga elemen yang absen adalah ${missingVal}.`,
    tips: 'Pindai dari kiri ke kanan pada kunci lalu coret mental tiap simbol yang tampak agar terhindar dari kedipan ulang.',
    rng,
  });
}

function genPsikotesKetelitianData(collector, rng) {
  // Cek mana kode yang IDENTIK atau BERBEDA dari acuan 12-16 karakter
  const prefix = pick(rng, ['NIP', 'NIK', 'REG', 'SK', 'SATKER']);
  const p1 = String(randInt(rng, 1978, 2003));
  const p2 = String(randInt(rng, 10, 99));
  const p3 = String(randInt(rng, 1001, 9999));
  const p4 = String(randInt(rng, 100, 999));
  const target = `${prefix}-${p1}-${p2}${p3}-${p4}`;

  // Buat 4 distraktor dengan mutasi 1 digit/swap digit di tengah
  const rawChars = target.split('');
  const distractors = [];
  const used = new Set([target]);
  let tries = 0;
  while (distractors.length < 4 && tries < 40) {
    tries += 1;
    const copy = [...rawChars];
    const digitIndices = copy.map((c, idx) => (/\d/.test(c) ? idx : -1)).filter((i) => i >= 0);
    const idx = pick(rng, digitIndices);
    if (tries % 2 === 0 && digitIndices.length >= 2) {
      // swap adjacent digits
      const pos2 = digitIndices[(digitIndices.indexOf(idx) + 1) % digitIndices.length];
      [copy[idx], copy[pos2]] = [copy[pos2], copy[idx]];
    } else {
      const altDigit = String((Number(copy[idx]) + randInt(rng, 1, 8)) % 10);
      copy[idx] = altDigit;
    }
    const mut = copy.join('');
    if (!used.has(mut)) {
      used.add(mut);
      distractors.push(mut);
    }
  }
  if (distractors.length < 4) return null;

  return makeMcq({
    id: collector.nextId('psi-gen'),
    kategori: 'TIU',
    moduleSlug: 'skb-psikotes',
    subkategori: 'Ketelitian & Konsistensi Data',
    pertanyaan: `Kode Acuan Utama: "${target}". Pilih satu kode di bawah yang 100% IDENTIK karakter demi karakternya tanpa salah ketik:`,
    correct: target,
    distractors,
    intiSoal: 'Ketelitian pencocokan karakter numerik-alfabetik identik di bawah tekanan waktu.',
    caraPahami: `Kode yang sama persis dengan "${target}" hanya terdapat pada jawaban benar, sedangkan 4 pengecoh mengalami pertukaran posisi atau perubahan angka pada segmen tengah.`,
    tips: 'Bagi kode menjadi blok terpisah tanda hubung lalu verifikasi blok per blok agar mata tidak tertipu angka mirip (misal 6 vs 8 atau 3 vs 5).',
    rng,
  });
}

function genPsikotesSandi(collector, rng) {
  const words = [
    'integritas', 'nasional', 'birokrasi', 'disiplin', 'pelayanan', 'inovasi', 'akuntabel',
    'kolaborasi', 'kompeten', 'harmonis', 'adaptif', 'loyalitas', 'amanah', 'kredibel',
    'objektif', 'transparan', 'evaluasi', 'kinerja', 'statistika', 'arsiparis', 'kearsipan',
    'regulasi', 'prosedur', 'dokumen', 'verifikasi', 'otoritas', 'strategis', 'kapasitas',
  ];
  const word = pick(rng, words).toUpperCase().slice(0, randInt(rng, 5, 7));
  const shift = randInt(rng, 1, 5) * pick(rng, [1, -1]);
  const enc = (w, s) =>
    w
      .split('')
      .map((ch) => {
        const idx = ch.charCodeAt(0) - 65;
        return String.fromCharCode(65 + ((idx + s + 26) % 26));
      })
      .join('');

  const encoded = enc(word, shift);
  const distractors = [];
  for (const altShift of [shift + 1, shift - 1, shift + 2, -shift, shift + 3]) {
    const cand = enc(word, altShift);
    if (cand !== encoded && !distractors.includes(cand)) {
      distractors.push(cand);
    }
  }
  return makeMcq({
    id: collector.nextId('psi-gen'),
    kategori: 'TIU',
    moduleSlug: 'skb-psikotes',
    subkategori: 'Pola Kode & Sandi Simbol',
    pertanyaan: `Jika setiap huruf digeser konsisten sebesar ${shift > 0 ? `+${shift}` : shift} langkah pada alfabet (A=1..Z=26 melingkar), bagaimanakah sandi dari kata "${word}"?`,
    correct: encoded,
    distractors: distractors.slice(0, 4),
    intiSoal: 'Pengkodean substitusi geser huruf alfabet (Caesar cipher) secara konsisten.',
    caraPahami: `Menggeser tiap huruf pada "${word}" sebanyak ${shift > 0 ? `maju ${shift}` : `mundur ${Math.abs(shift)}`} posisi menghasilkan sandi "${encoded}".`,
    tips: 'Cukup cek huruf ke-1 dan huruf terakhir lebih dahulu untuk langsung mengeliminasi opsi yang keliru.',
    rng,
  });
}

export function fillPsikotesPack(collector, rng) {
  const gens = [genPsikotesHilang, genPsikotesHilang, genPsikotesKetelitianData, genPsikotesSandi];
  let guard = 0;
  while (collector.needsMore() && guard < 80000) {
    guard += 1;
    const q = gens[guard % gens.length](collector, rng);
    if (q) collector.tryAdd(q);
  }
}

/* ============================================================================
 * 3. STAN TPA (Target 5.000 -> ~4.978 generated)
 * ============================================================================ */
function genStanTpa(collector, rng) {
  const mode = randInt(rng, 0, 4);
  if (mode === 0) {
    // Aljabar kuadrat & sistem 2 variabel STAN
    const subMode = randInt(rng, 0, 2);
    if (subMode === 0) {
      const k = randInt(rng, 3, 45);
      const askCube = rng() > 0.5 && k <= 16;
      if (askCube) {
        const ans = k ** 3 - 3 * k;
        return makeMcq({
          id: collector.nextId('stan-tpa-gen'),
          kategori: 'TIU',
          moduleSlug: 'stan-tpa',
          subkategori: 'Aljabar & Operasi Cepat STAN',
          pertanyaan: `Diketahui nilai x + (1/x) = ${k}. Berapakah nilai dari x³ + (1/x³)?`,
          correct: fmtInt(ans),
          distractors: buildNumericDistractors(ans, [k ** 3, k ** 3 + 3 * k, k ** 3 - k, k * k - 2]),
          intiSoal: 'Identitas aljabar pangkat tiga (x + 1/x)³ = x³ + 1/x³ + 3(x + 1/x).',
          caraPahami: `x³ + 1/x³ = (x + 1/x)³ − 3(x + 1/x) = ${k}³ − 3(${k}) = ${fmtInt(k ** 3)} − ${3 * k} = ${fmtInt(ans)}.`,
          tips: 'Hafal bentuk ringkas k³ − 3k untuk menyelesaikan soal pangkat tiga kurang dari 10 detik.',
          rng,
        });
      }
      const ans = k * k - 2;
      return makeMcq({
        id: collector.nextId('stan-tpa-gen'),
        kategori: 'TIU',
        moduleSlug: 'stan-tpa',
        subkategori: 'Aljabar & Operasi Cepat STAN',
        pertanyaan: `Diketahui nilai x + (1/x) = ${k}. Berapakah nilai dari x² + (1/x²)?`,
        correct: fmtInt(ans),
        distractors: buildNumericDistractors(ans, [k * k, k * k + 2, 2 * k, k * k - 4]),
        intiSoal: 'Identitas pengkuadratan bentuk resiprokal (x + 1/x)².',
        caraPahami: `(x + 1/x)² = x² + 1/x² + 2 = ${k}² = ${fmtInt(k * k)}. Jadi x² + 1/x² = ${fmtInt(k * k)} − 2 = ${fmtInt(ans)}.`,
        tips: 'Ingat selisih selalu 2, bukan 1 atau tanpa pengurangan!',
        rng,
      });
    }
    if (subMode === 1) {
      // Eliminasi sistem linier 2 variabel -> tanya ax + by
      const x = randInt(rng, 2, 22);
      const y = randInt(rng, 2, 22);
      const a = randInt(rng, 2, 6);
      const b = randInt(rng, 2, 6);
      const c = randInt(rng, 2, 6);
      const d = randInt(rng, 2, 7);
      if (a * d === b * c) return null;
      const rhs1 = a * x + b * y;
      const rhs2 = c * x + d * y;
      const p = randInt(rng, 2, 7);
      const q = randInt(rng, 2, 7);
      const ans = p * x + q * y;
      return makeMcq({
        id: collector.nextId('stan-tpa-gen'),
        kategori: 'TIU',
        moduleSlug: 'stan-tpa',
        subkategori: 'Aljabar & Operasi Cepat STAN',
        pertanyaan: `Diketahui ${a}x + ${b}y = ${rhs1} dan ${c}x + ${d}y = ${rhs2}. Nilai dari ${p}x + ${q}y adalah …`,
        correct: fmtInt(ans),
        distractors: buildNumericDistractors(ans, [ans + p, ans - q, (p + q) * x, ans + 5]),
        intiSoal: 'Menyelesaikan sistem persamaan linear dua variabel (SPLDV) lalu menghitung kombinasi linearnya.',
        caraPahami: `Dengan eliminasi diperoleh x = ${x} dan y = ${y}. Substitusi ke ${p}x + ${q}y menghasilkan ${p}(${x}) + ${q}(${y}) = ${fmtInt(ans)}.`,
        tips: 'Cek dulu apakah penjumlahan atau selisih kedua persamaan langsung membentuk kelipatan pertanyaan sebelum mengeliminasi penuh.',
        rng,
      });
    }
    // Pecahan bersusun / rata-rata harmonik 2ab/(a+b) kecepatan pulang pergi
    const v1 = randInt(rng, 2, 9) * 10;
    const v2 = randInt(rng, 2, 9) * 10;
    if (v1 === v2) return null;
    const ans = (2 * v1 * v2) / (v1 + v2);
    return makeMcq({
      id: collector.nextId('stan-tpa-gen'),
      kategori: 'TIU',
      moduleSlug: 'stan-tpa',
      subkategori: 'Aljabar & Operasi Cepat STAN',
      pertanyaan: `Petugas inspeksi menempuh rute pergi sejauh d km berkecepatan tetap ${v1} km/jam dan menempuh rute pulang yang sama persis berkecepatan ${v2} km/jam. Kecepatan rata-rata seluruh perjalanan tersebut adalah …`,
      correct: `${fmtDec(ans, 2)} km/jam`,
      distractors: buildNumericDistractors(
        ans,
        [(v1 + v2) / 2, ans + 4, Math.max(5, ans - 4), (v1 * v2) / (v1 + v2)],
        (v) => `${fmtDec(v, 2)} km/jam`
      ),
      intiSoal: 'Menghitung rata-rata harmonik untuk jarak pergi-pulang yang identik.',
      caraPahami: `Untuk jarak sama, v_rata = 2·v₁·v₂ / (v₁ + v₂) = 2×${v1}×${v2} / (${v1 + v2}) = ${fmtDec(ans, 2)} km/jam.`,
      tips: 'JANGAN langsung mengambil rata-rata hitung (v₁+v₂)/2 karena waktu tempuh pergi dan pulang berbeda!',
      rng,
    });
  }
  if (mode === 1) {
    // Geometri Segitiga / Balok / Persentase Perubahan Luas Persegi Panjang
    const gMode = randInt(rng, 0, 2);
    if (gMode === 0) {
      const [a0, b0, c0] = pick(rng, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [9, 40, 41]]);
      const scale = randInt(rng, 1, 22);
      const a = a0 * scale;
      const b = b0 * scale;
      const c = c0 * scale;
      const keliling = a + b + c;
      const luas = (a * b) / 2;
      return makeMcq({
        id: collector.nextId('stan-tpa-gen'),
        kategori: 'TIU',
        moduleSlug: 'stan-tpa',
        subkategori: 'Geometri & Pengukuran STAN',
        pertanyaan: `Sebuah segitiga siku-siku memiliki alas ${a} cm dan sisi miring (hipotenusa) ${c} cm. Luas dan keliling segitiga tersebut berturut-turut adalah …`,
        correct: `${fmtInt(luas)} cm² dan ${fmtInt(keliling)} cm`,
        distractors: [
          `${fmtInt((a * c) / 2)} cm² dan ${fmtInt(keliling)} cm`,
          `${fmtInt(luas)} cm² dan ${fmtInt(keliling + 2 * scale)} cm`,
          `${fmtInt(luas * 2)} cm² dan ${fmtInt(keliling)} cm`,
          `${fmtInt(luas - scale)} cm² dan ${fmtInt(keliling - scale)} cm`,
        ],
        intiSoal: 'Menentukan sisi tegak lewat Tripel Pythagoras lalu menghitung luas dan keliling segitiga.',
        caraPahami: `Tinggi = √(${c}² − ${a}²) = ${b} cm. Maka Luas = ½ × ${a} × ${b} = ${fmtInt(luas)} cm² dan Keliling = ${a} + ${b} + ${c} = ${fmtInt(keliling)} cm.`,
        tips: 'Hafalkan tripel dasar (3-4-5, 5-12-13, 8-15-17, 7-24-25, 9-40-41) beserta kelipatannya.',
        rng,
      });
    }
    if (gMode === 1) {
      const p = randInt(rng, 8, 35);
      const l = randInt(rng, 6, Math.max(7, p - 2));
      const t = randInt(rng, 5, 25);
      const vol = p * l * t;
      const lp = 2 * (p * l + p * t + l * t);
      return makeMcq({
        id: collector.nextId('stan-tpa-gen'),
        kategori: 'TIU',
        moduleSlug: 'stan-tpa',
        subkategori: 'Geometri & Pengukuran STAN',
        pertanyaan: `Sebuah kotak arsip berbentuk balok berukuran panjang ${p} cm, lebar ${l} cm, dan tinggi ${t} cm. Berapakah volume serta luas permukaan luar balok tersebut?`,
        correct: `${fmtInt(vol)} cm³ dan ${fmtInt(lp)} cm²`,
        distractors: [
          `${fmtInt(vol)} cm³ dan ${fmtInt(lp / 2)} cm²`,
          `${fmtInt(vol + p * l)} cm³ dan ${fmtInt(lp)} cm²`,
          `${fmtInt(vol)} cm³ dan ${fmtInt(4 * (p + l + t))} cm²`,
          `${fmtInt(vol - l * t)} cm³ dan ${fmtInt(lp + 2 * p)} cm²`,
        ],
        intiSoal: 'Menghitung volume V = p·l·t dan luas permukaan 2(pl + pt + lt) pada balok.',
        caraPahami: `V = ${p}×${l}×${t} = ${fmtInt(vol)} cm³. Luas permukaan = 2(${p * l} + ${p * t} + ${l * t}) = ${fmtInt(lp)} cm².`,
        tips: 'Bedakan 4(p+l+t) untuk total panjang rusuk dengan 2(pl+pt+lt) untuk luas permukaan!',
        rng,
      });
    }
    // Persentase perubahan luas persegi panjang
    const dp = randInt(rng, 5, 45);
    const dl = randInt(rng, 5, 35);
    const dirL = rng() > 0.5 ? 1 : -1;
    const netPct = (1 + dp / 100) * (1 + (dirL * dl) / 100) * 100 - 100;
    const ansStr = `${netPct >= 0 ? 'naik' : 'turun'} ${fmtDec(Math.abs(netPct), 2)}%`;
    const naiveSum = dp + dirL * dl;
    return makeMcq({
      id: collector.nextId('stan-tpa-gen'),
      kategori: 'TIU',
      moduleSlug: 'stan-tpa',
      subkategori: 'Geometri & Pengukuran STAN',
      pertanyaan: `Jika panjang sebuah lahan persegi panjang diperbesar ${dp}% dan lebarnya ${dirL > 0 ? 'diperbesar' : 'diperkecil'} ${dl}%, bagaimana perubahan bersih luas lahan tersebut?`,
      correct: ansStr,
      distractors: [
        `${naiveSum >= 0 ? 'naik' : 'turun'} ${fmtDec(Math.abs(naiveSum), 2)}%`,
        `${netPct >= 0 ? 'turun' : 'naik'} ${fmtDec(Math.abs(netPct), 2)}%`,
        `${netPct >= 0 ? 'naik' : 'turun'} ${fmtDec(Math.abs(netPct) + 1.5, 2)}%`,
        `tetap tidak berubah (0%)`,
      ],
      intiSoal: 'Menghitung perubahan majemuk dua dimensi menggunakan faktor pengali rasio.',
      caraPahami: `Misalkan luas awal = 100%. Setelah perubahan: (${(1 + dp / 100).toFixed(2)}) × (${(1 + (dirL * dl) / 100).toFixed(2)}) = ${fmtDec(1 + netPct / 100, 4)} atau ${ansStr}.`,
      tips: 'Hindari sekadar menjumlah-kurangkan persentase panjang dan lebar; kalikan faktor rasio keduanya!',
      rng,
    });
  }
  if (mode === 2) {
    // Rata-rata / Persentase pajak & PPN ala STAN Keuangan Negara
    const dpp = randInt(rng, 5, 45) * 100000;
    const ppn = pick(rng, [10, 11, 12]);
    const pph = pick(rng, [1.5, 2, 2.5]);
    const brutto = dpp + (dpp * ppn) / 100;
    const pajakPph = (dpp * pph) / 100;
    const netPaid = brutto - pajakPph;
    return makeMcq({
      id: collector.nextId('stan-tpa-gen'),
      kategori: 'TIU',
      moduleSlug: 'stan-tpa',
      subkategori: 'Aritmatika Keuangan Negara',
      pertanyaan: `Tagihan Dasar Pengenaan Pajak (DPP) pengadaan bernilai Rp${fmtInt(dpp)}. Jika dikenakan PPN ${ppn}% serta dipotong PPh Pasal 22/23 sebesar ${fmtDec(pph, 1)}% dari DPP, berapakah kas bersih (neto) yang dibayarkan kepada penyedia?`,
      correct: `Rp${fmtInt(netPaid)}`,
      distractors: buildNumericDistractors(
        netPaid,
        [brutto, dpp - pajakPph, netPaid + pajakPph * 2, dpp + (dpp * (ppn + pph)) / 100],
        (v) => `Rp${fmtInt(v)}`
      ),
      intiSoal: 'Menghitung nilai kas neto setelah penambahan PPN dan pemotongan PPh atas DPP.',
      caraPahami: `PPN = ${ppn}% × ${fmtInt(dpp)} = ${fmtInt((dpp * ppn) / 100)}; PPh = ${pph}% × ${fmtInt(dpp)} = ${fmtInt(pajakPph)}. Kas bersih = DPP + PPN − PPh = Rp${fmtInt(netPaid)}.`,
      tips: 'PPN menambah tagihan sedangkan PPh mengurangi jumlah yang diterima vendor — selalu dihitung dari DPP sebelum PPN!',
      rng,
    });
  }
  if (mode === 3) {
    // Negasi & Kontraposisi logika STAN
    const topics = [
      ['penerimaan pajak melampaui target', 'belanja modal dipercepat'],
      ['realisasi anggaran triwulan mencapai 70%', 'evaluasi kementerian memperoleh nilai A'],
      ['pengendalian inflasi pangan terjaga', 'daya beli rumah tangga meningkat'],
      ['digitalisasi sistem kas berjalan lancar', 'rekonsiliasi rekening selesai tepat waktu'],
      ['kepatuhan pelaporan wajib pajak naik', 'rasio pajak nasional menguat'],
    ];
    const [P, Q] = pick(rng, topics);
    const idSub = randInt(rng, 100, 999);
    return makeMcq({
      id: collector.nextId('stan-tpa-gen'),
      kategori: 'TIU',
      moduleSlug: 'stan-tpa',
      subkategori: 'Penalaran Logis TPA STAN',
      pertanyaan: `[Kasus Kebijakan #${idSub}] Diberikan pernyataan majemuk: "Jika ${P}, maka ${Q}." Negasi (ingkaran) yang paling tepat atas pernyataan implikasi tersebut adalah …`,
      correct: `${P[0].toUpperCase() + P.slice(1)} dan ${Q} tidak terjadi.`,
      distractors: [
        `Jika tidak ${P}, maka ${Q} tidak terjadi.`,
        `Jika ${Q}, maka ${P} terjadi.`,
        `${P[0].toUpperCase() + P.slice(1)} atau ${Q} terjadi bersamaan.`,
        `Jika tidak ${Q}, maka tidak ${P}.`,
      ],
      intiSoal: 'Menentukan ingkaran logika yang tepat dari proposisi implikasi (P → Q).',
      caraPahami: 'Ingkaran ~(P → Q) ekuivalen dengan konjungsi (P ∧ ~Q), bukan sebuah implikasi baru!',
      tips: 'Ingat rumus cepat: ingkaran "Jika P maka Q" adalah "P DAN bukan Q" (penghubungnya berubah menjadi DAN, tanpa kata jika).',
      rng,
    });
  }

  // Deret campuran STAN
  const a = randInt(rng, 2, 20);
  const b = randInt(rng, 3, 18);
  const seq = [a, a + b, 2 * (a + b), 2 * (a + b) + b, 2 * (2 * (a + b) + b)];
  const ans = seq[4] + b;
  return makeMcq({
    id: collector.nextId('stan-tpa-gen'),
    kategori: 'TIU',
    moduleSlug: 'stan-tpa',
    subkategori: 'Deret & Pola Bilangan STAN',
    pertanyaan: `Tentukan suku selanjutnya dari barisan campuran ${seq.join(', ')}, …`,
    correct: fmtInt(ans),
    distractors: buildNumericDistractors(ans, [seq[4] * 2, ans + b, ans - b, ans + 4]),
    intiSoal: 'Mengenali pola operasi bergantian (+b, ×2, +b, ×2) pada barisan.',
    caraPahami: `Aturan barisan bergantian: +${b} kemudian ×2. Setelah langkah ×2 terakhir menghasilkan ${seq[4]}, langkah berikutnya adalah +${b} = ${ans}.`,
    tips: 'Uji rasio tiap loncatan dan pisahkan operasi penjumlahan dari perkalian secara berpasangan.',
    rng,
  });
}

export function fillStanTpaPack(collector, rng) {
  let guard = 0;
  while (collector.needsMore() && guard < 80000) {
    guard += 1;
    const q = genStanTpa(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

/* ============================================================================
 * 4. STIS MATEMATIKA (Target 5.000 -> ~4.978 generated)
 * ============================================================================ */
function genStisMath(collector, rng) {
  const mode = randInt(rng, 0, 5);
  if (mode === 0) {
    // Determinan matriks 2x2 atau cari nilai x agar singular
    const a = randInt(rng, 2, 12);
    const b = randInt(rng, 2, 12);
    const d = randInt(rng, 2, 12);
    const xAns = randInt(rng, 2, 14);
    const c = (a * d) / Math.max(1, b); // biar bebas gunakan bentuk det = ax*d - b*c = k
    const m11 = randInt(rng, 2, 8);
    const m12 = randInt(rng, 2, 9);
    const kVal = m11 * xAns - m12 * d;
    return makeMcq({
      id: collector.nextId('stis-gen'),
      kategori: 'TIU',
      moduleSlug: 'stis-math',
      subkategori: 'Matriks & Vektor',
      pertanyaan: `Diketahui matriks A = [[${m11}, ${m12}], [${d}, x]] memiliki determinan det(A) = ${kVal}. Berapakah nilai x?`,
      correct: fmtInt(xAns),
      distractors: buildNumericDistractors(xAns, [xAns + 2, xAns - 2, -xAns, Math.abs(xAns + 3)]),
      intiSoal: 'Menyelesaikan persamaan determinan matriks 2×2.',
      caraPahami: `det(A) = (${m11})(x) − (${m12})(${d}) = ${kVal} → ${m11}x − ${m12 * d} = ${kVal} → ${m11}x = ${kVal + m12 * d} → x = ${xAns}.`,
      tips: 'Selalu hitung diagonal utama dikurangi diagonal samping, hati-hati tanda negatif.',
      rng,
    });
  }
  if (mode === 1) {
    // Jumlah dan hasil kali akar kuadrat: x^2 + px + q = 0 -> x1^2 + x2^2
    const r1 = randInt(rng, -9, 12);
    const r2 = randInt(rng, -9, 12);
    if (r1 === 0 && r2 === 0) return null;
    const sum = r1 + r2;
    const prod = r1 * r2;
    const ans = r1 * r1 + r2 * r2;
    const eq = `x² ${sum >= 0 ? `− ${sum}` : `+ ${Math.abs(sum)}`}x ${prod >= 0 ? `+ ${prod}` : `− ${Math.abs(prod)}`} = 0`;
    return makeMcq({
      id: collector.nextId('stis-gen'),
      kategori: 'TIU',
      moduleSlug: 'stis-math',
      subkategori: 'Aljabar, Eksponen & Logaritma',
      pertanyaan: `Jika x₁ dan x₂ merupakan akar-akar persamaan kuadrat ${eq}, maka nilai x₁² + x₂² adalah …`,
      correct: fmtInt(ans),
      distractors: buildNumericDistractors(ans, [sum * sum, sum * sum + 2 * prod, ans + 4, ans - 2]),
      intiSoal: 'Menerapkan rumus Vieta x₁ + x₂ = −b/a dan x₁·x₂ = c/a tanpa memfaktorkan panjang.',
      caraPahami: `x₁ + x₂ = ${sum} dan x₁·x₂ = ${prod}. Gunakan x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂ = (${sum})² − 2(${prod}) = ${ans}.`,
      tips: 'Ingat identitas x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂ agar terhindar dari salah tanda pada b/a.',
      rng,
    });
  }
  if (mode === 2) {
    // Turunan & Nilai Stasioner: f(x) = a x^3 + b x^2 + c x -> cari gradien pada x = t
    const a = randInt(rng, 1, 5);
    const b = randInt(rng, -6, 8);
    const c = randInt(rng, -10, 12);
    const t = randInt(rng, 1, 5);
    const slope = 3 * a * t * t + 2 * b * t + c;
    return makeMcq({
      id: collector.nextId('stis-gen'),
      kategori: 'TIU',
      moduleSlug: 'stis-math',
      subkategori: 'Limit, Turunan & Integral',
      pertanyaan: `Gradien garis singgung kurva f(x) = ${a}x³ ${b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`}x² ${c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`}x pada titik berabsis x = ${t} adalah …`,
      correct: fmtInt(slope),
      distractors: buildNumericDistractors(slope, [slope + 2, slope - 2, 3 * a * t + 2 * b, slope + 6]),
      intiSoal: 'Menghitung gradien garis singgung melalui turunan pertama m = f\'(x).',
      caraPahami: `f'(x) = ${3 * a}x² ${2 * b >= 0 ? `+ ${2 * b}` : `− ${Math.abs(2 * b)}`}x ${c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`}. Pada x = ${t}: m = ${3 * a}(${t}²) + (${2 * b})(${t}) + (${c}) = ${slope}.`,
      tips: 'Absis adalah koordinat x; cukup substitusikan ke f\'(x), tidak perlu ke f(x)!',
      rng,
    });
  }
  if (mode === 3) {
    // Integral tentu polynomial ∫_low^high (3a x^2 + 2b x + c) dx
    const low = randInt(rng, 0, 3);
    const high = low + randInt(rng, 2, 4);
    const a = randInt(rng, 1, 4);
    const b = randInt(rng, 1, 6);
    const c = randInt(rng, -4, 8);
    const F = (x) => a * x ** 3 + b * x ** 2 + c * x;
    const ans = F(high) - F(low);
    return makeMcq({
      id: collector.nextId('stis-gen'),
      kategori: 'TIU',
      moduleSlug: 'stis-math',
      subkategori: 'Limit, Turunan & Integral',
      pertanyaan: `Hasil dari integral tentu ∫[${low}..${high}] (${3 * a}x² + ${2 * b}x ${c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`}) dx adalah …`,
      correct: fmtInt(ans),
      distractors: buildNumericDistractors(ans, [ans + 4, ans - 4, F(high), ans + 2 * b]),
      intiSoal: 'Menghitung integral tentu memakai Teorema Dasar Kalkulus F(b) − F(a).',
      caraPahami: `Antiturunan F(x) = ${a}x³ + ${b}x² ${c >= 0 ? `+ ${c}x` : `− ${Math.abs(c)}x`}. Maka F(${high}) − F(${low}) = ${F(high)} − ${F(low)} = ${ans}.`,
      tips: 'Selalu turunkan balik antiturunanmu sejenak sebelum memasukkan batas atas dan bawah.',
      rng,
    });
  }
  if (mode === 4) {
    // Kombinatorika C(n, k) pilih panitia
    const nMale = randInt(rng, 4, 8);
    const nFem = randInt(rng, 4, 8);
    const kM = randInt(rng, 2, Math.min(3, nMale));
    const kF = randInt(rng, 2, Math.min(3, nFem));
    const comb = (n, k) => {
      let num = 1;
      let den = 1;
      for (let i = 0; i < k; i++) {
        num *= n - i;
        den *= i + 1;
      }
      return Math.round(num / den);
    };
    const ans = comb(nMale, kM) * comb(nFem, kF);
    return makeMcq({
      id: collector.nextId('stis-gen'),
      kategori: 'TIU',
      moduleSlug: 'stis-math',
      subkategori: 'Peluang & Kombinatorika',
      pertanyaan: `Dari ${nMale} kandidat pria dan ${nFem} kandidat wanita akan dibentuk tim survei tanpa jabatan berurutan yang terdiri atas ${kM} pria dan ${kF} wanita. Banyak cara pemilihan tim adalah …`,
      correct: fmtInt(ans),
      distractors: buildNumericDistractors(ans, [comb(nMale, kM) + comb(nFem, kF), ans * 2, Math.round(ans / 2), ans + 12]),
      intiSoal: 'Menghitung banyaknya komposisi kelompok memakai kombinasi dan prinsip perkalian.',
      caraPahami: `Karena tim bersifat setara (tanpa jabatan), gunakan Kombinasi: C(${nMale},${kM}) × C(${nFem},${kF}) = ${comb(nMale, kM)} × ${comb(nFem, kF)} = ${ans} cara.`,
      tips: 'Gabungan syarat "DAN" memakai perkalian hasil kombinasi, sedangkan "ATAU" memakai penjumlahan.',
      rng,
    });
  }

  // Deret Geometri Tak Hingga S_inf = a / (1 - r)
  const den = pick(rng, [2, 3, 4, 5]);
  const num = randInt(rng, 1, den - 1);
  const a = randInt(rng, 3, 25) * (den - num);
  const ans = (a * den) / (den - num);
  return makeMcq({
    id: collector.nextId('stis-gen'),
    kategori: 'TIU',
    moduleSlug: 'stis-math',
    subkategori: 'Barisan & Deret STIS',
    pertanyaan: `Diketahui deret geometri tak hingga konvergen memiliki suku pertama a = ${a} dan rasio r = ${num}/${den}. Jumlah seluruh suku deret tak hingga (S∞) tersebut adalah …`,
    correct: fmtInt(ans),
    distractors: buildNumericDistractors(ans, [Math.round((a * den) / (den + num)), ans + den, ans - den, a * den]),
    intiSoal: 'Menerapkan rumus jumlah deret geometri tak hingga S∞ = a / (1 − r).',
    caraPahami: `S∞ = ${a} / (1 − ${num}/${den}) = ${a} / (${den - num}/${den}) = ${a} × ${den}/${den - num} = ${ans}.`,
    tips: 'Pastikan |r| < 1 agar deret konvergen, lalu hati-hati mengubah pembagian pecahan 1 − r menjadi perkalian terbalik.',
    rng,
  });
}

export function fillStisMathPack(collector, rng) {
  let guard = 0;
  while (collector.needsMore() && guard < 80000) {
    guard += 1;
    const q = genStisMath(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

/* ============================================================================
 * 5. SKB MATSTAT & AKTUARIA (Target 5.000 -> ~4.968 generated)
 * ============================================================================ */
function genSkbMatstat(collector, rng) {
  const mode = randInt(rng, 0, 6);
  if (mode === 0) {
    // Distribusi Peluang & Transformasi Linier E(aX+b), Var(aX+b)
    const ex = randInt(rng, 10, 80);
    const vx = randInt(rng, 4, 36);
    const a = pick(rng, [-4, -3, -2, 2, 3, 4, 5]);
    const b = randInt(rng, -15, 25);
    const eY = a * ex + b;
    const varY = a * a * vx;
    return makeMcq({
      id: collector.nextId('matstat-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-matstat',
      subkategori: 'Distribusi Peluang & Statistika',
      pertanyaan: `Peubah acak X memiliki nilai harapan E(X) = ${ex} dan varians Var(X) = ${vx}. Jika didefinisikan Y = ${a}X ${b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`}, maka nilai E(Y) dan Var(Y) berturut-turut adalah …`,
      correct: `${fmtInt(eY)} dan ${fmtInt(varY)}`,
      distractors: [
        `${fmtInt(eY)} dan ${fmtInt(Math.abs(a) * vx)}`,
        `${fmtInt(eY)} dan ${fmtInt(a * a * vx + Math.abs(b))}`,
        `${fmtInt(a * ex)} dan ${fmtInt(varY)}`,
        `${fmtInt(eY)} dan ${fmtInt(a * vx)}`,
      ],
      intiSoal: 'Sifat kelinieran nilai harapan dan varians terhadap transformasi skala-geser Y = aX + b.',
      caraPahami: `E(aX+b) = a·E(X) + b = (${a})(${ex}) + (${b}) = ${eY}. Varians tidak dipengaruhi konstanta geser b dan dikalikan kuadrat a: Var(aX+b) = a²·Var(X) = ${a * a} × ${vx} = ${varY}.`,
      tips: 'Ingat selalu bahwa a negatif sekali pun tetap menjadi positif (a²) pada varians dan konstanta +b hilang!',
      rng,
    });
  }
  if (mode === 1) {
    // Uji Hipotesis: Standard Error, Chi-Square df, ANOVA df, atau Ukuran Sampel Margin Error
    const infSub = randInt(rng, 0, 2);
    if (infSub === 0) {
      const sigma = randInt(rng, 8, 72);
      const sqrtn = randInt(rng, 2, 18);
      const n = sqrtn * sqrtn;
      const se = sigma / sqrtn;
      return makeMcq({
        id: collector.nextId('matstat-gen'),
        kategori: 'TIU',
        moduleSlug: 'skb-matstat',
        subkategori: 'Uji Hipotesis & Inferensia',
        pertanyaan: `Sebuah populasi memiliki simpangan baku σ = ${sigma}. Apabila diambil sampel acak sederhana berukuran n = ${n}, berapakah Standard Error (SE) dari rata-rata sampel tersebut?`,
        correct: fmtDec(se, 2),
        distractors: buildNumericDistractors(
          se,
          [sigma / n, sigma * sqrtn, se * 2, Math.max(0.5, se - 1)],
          (v) => fmtDec(v, 2)
        ),
        intiSoal: 'Menghitung galat baku rata-rata sampel (Standard Error of the Mean).',
        caraPahami: `SE = σ / √n = ${sigma} / √${n} = ${sigma} / ${sqrtn} = ${fmtDec(se, 2)}.`,
        tips: 'Jangan membagi langsung dengan n melainkan dengan √n!',
        rng,
      });
    }
    if (infSub === 1) {
      const r = randInt(rng, 2, 10);
      const c = randInt(rng, 2, 10);
      const df = (r - 1) * (c - 1);
      const ctx = pick(rng, ['kategori provinsi dan status bekerja', 'tingkat pendidikan dan jenis layanan', 'kelompok usia dan kepatuhan pelaporan', 'kelas pendapatan dan metode pembayaran']);
      return makeMcq({
        id: collector.nextId('matstat-gen'),
        kategori: 'TIU',
        moduleSlug: 'skb-matstat',
        subkategori: 'Uji Hipotesis & Inferensia',
        pertanyaan: `Uji independensi Chi-Square diterapkan pada tabel kontingensi ${r} baris × ${c} kolom mengenai ${ctx}. Berapakah derajat bebas (df) yang digunakan untuk membaca tabel distribusi χ²?`,
        correct: fmtInt(df),
        distractors: buildNumericDistractors(df, [r * c, r * c - 1, (r + 1) * (c + 1), df + 2]),
        intiSoal: 'Menentukan derajat bebas uji Chi-Square pada tabel kontingensi dua arah.',
        caraPahami: `Derajat bebas tabel kontingensi R×C dirumuskan df = (r − 1)(c − 1) = (${r} − 1)(${c} − 1) = ${df}.`,
        tips: 'Ingat kurangi 1 pada masing-masing baris dan kolom sebelum dikalikan.',
        rng,
      });
    }
    const mult = randInt(rng, 2, 9);
    const n0 = randInt(rng, 25, 160);
    const nTarget = n0 * mult * mult;
    return makeMcq({
      id: collector.nextId('matstat-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-matstat',
      subkategori: 'Uji Hipotesis & Inferensia',
      pertanyaan: `Sebuah survei awal memakai n = ${n0} responden. Jika peneliti ingin memperkecil Margin of Error (dan Standard Error) menjadi 1/${mult} kali semula pada tingkat kepercayaan sama, ukuran sampel minimal yang dibutuhkan adalah …`,
      correct: `${fmtInt(nTarget)} responden`,
      distractors: buildNumericDistractors(
        nTarget,
        [n0 * mult, n0 * (mult + 1), nTarget * 2, Math.round(nTarget / 2)],
        (v) => `${fmtInt(v)} responden`
      ),
      intiSoal: 'Hubungan kuadratik terbalik antara ukuran sampel dan Margin of Error (SE ∝ 1/√n).',
      caraPahami: `Agar SE turun menjadi 1/${mult}, pembagi √n harus naik ${mult} kali lipat sehingga n harus diperbesar ${mult}² = ${mult * mult} kali → ${n0} × ${mult * mult} = ${fmtInt(nTarget)} responden.`,
      tips: 'Memperkecil galat k kali lipat menuntut ukuran sampel k² kali lipat, bukan sekadar k kali!',
      rng,
    });
  }
  if (mode === 2) {
    // Regresi Linear & VIF / R^2
    const b0 = randInt(rng, 3, 75);
    const b1 = randInt(rng, 2, 22);
    const xVal = randInt(rng, 3, 45);
    const yHat = b0 + b1 * xVal;
    const r = pick(rng, [0.5, 0.6, 0.7, 0.8, 0.9]);
    const r2Pct = Math.round(r * r * 100);
    if (rng() > 0.35) {
      return makeMcq({
        id: collector.nextId('matstat-gen'),
        kategori: 'TIU',
        moduleSlug: 'skb-matstat',
        subkategori: 'Regresi & Korelasi',
        pertanyaan: `Model regresi linier sederhana OLS menghasilkan persamaan Ŷ = ${b0} + ${b1}X dengan koefisien korelasi r = ${fmtDec(r, 1)}. Berapakah prediksi nilai Y saat X = ${xVal} serta berapa persen keragaman Y yang mampu dijelaskan model?`,
        correct: `${fmtInt(yHat)} dan ${r2Pct}%`,
        distractors: [
          `${fmtInt(yHat)} dan ${Math.round(r * 100)}%`,
          `${fmtInt(b0 * xVal + b1)} dan ${r2Pct}%`,
          `${fmtInt(yHat + b1)} dan ${100 - r2Pct}%`,
          `${fmtInt(yHat - b0)} dan ${r2Pct}%`,
        ],
        intiSoal: 'Prediksi regresi linier sederhana dan koefisien determinasi R² = r².',
        caraPahami: `Substitusi X = ${xVal} memberi Ŷ = ${b0} + ${b1}(${xVal}) = ${yHat}. Pada regresi sederhana, R² = r² = (${r})² = ${r2Pct}%.`,
        tips: 'Jangan lupa mengkuadratkan r untuk memperoleh persentase variasi yang dijelaskan (R²)!',
        rng,
      });
    }
    const mVif = randInt(rng, 2, 25);
    const rsqPercent = ((1 - 1 / mVif) * 100).toFixed(2);
    const varName = pick(rng, ['Pendapatan Regional (X₁)', 'Tingkat Inflasi (X₂)', 'Belanja Modal (X₃)', 'Indeks Pendidikan (X₄)', 'Rasio Kredit (X₅)', 'Pengangguran Terbuka (X₆)']);
    const sector = pick(rng, ['model pertumbuhan ekonomi', 'analisis anggaran daerah', 'studi konsumsi rumah tangga', 'estimasi ketenagakerjaan']);
    return makeMcq({
      id: collector.nextId('matstat-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-matstat',
      subkategori: 'Regresi & Korelasi',
      pertanyaan: `Dalam ${sector}, ketika variabel ${varName} diregresikan terhadap seluruh prediktor lain diperoleh nilai 1 − Rj² = 1/${mVif}. Berapakah nilai Variance Inflation Factor (VIF) variabel tersebut?`,
      correct: fmtInt(mVif),
      distractors: buildNumericDistractors(mVif, [mVif + 2, mVif - 1, mVif * 2, Math.max(1, Math.round(mVif / 2))]),
      intiSoal: 'Menghitung metrik deteksi multikolinearitas Variance Inflation Factor (VIF = 1 / Tolerance).',
      caraPahami: `Nilai Tolerance adalah 1 − Rj² = 1/${mVif} (atau Rj² = ${rsqPercent}%). Maka VIF = 1 / (1/${mVif}) = ${mVif}.`,
      tips: 'Nilai VIF > 10 mengindikasikan multikolinearitas serius antarvariabel penjelas.',
      rng,
    });
  }
  if (mode === 3) {
    // Teknik Sampling (Alokasi Berimbang Stratified / Systematic interval)
    const k = randInt(rng, 12, 60);
    const n = randInt(rng, 15, 80);
    const N = k * n;
    const seedStart = randInt(rng, 1, k);
    const targetPos = randInt(rng, 3, Math.min(12, n));
    const ansSample = seedStart + (targetPos - 1) * k;
    return makeMcq({
      id: collector.nextId('matstat-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-matstat',
      subkategori: 'Teknik Sampling Statistik',
      pertanyaan: `Peneliti menerapkan Systematic Random Sampling atas kerangka N = ${fmtInt(N)} unit untuk mengambil sampel n = ${n}. Bila unit acak pertama terpilih di nomor urut ${seedStart}, pada nomor urut berapakah unit sampel ke-${targetPos} berada?`,
      correct: fmtInt(ansSample),
      distractors: buildNumericDistractors(ansSample, [seedStart + targetPos * k, targetPos * k, ansSample + 1, ansSample - k]),
      intiSoal: 'Menentukan interval k = N/n dan indeks elemen ke-m pada Systematic Sampling.',
      caraPahami: `Interval sampling k = ${N}/${n} = ${k}. Unit ke-${targetPos} = ${seedStart} + (${targetPos} − 1)×${k} = ${ansSample}.`,
      tips: 'Elemen pertama dihitung sebagai ke-1, sehingga loncatan ke elemen ke-m hanya (m − 1) kali interval k.',
      rng,
    });
  }
  if (mode === 4) {
    // Matematika Aktuaria: PV bunga majemuk atau probabilitas mortalitas
    const rate = pick(rng, [4, 5, 6, 8, 10]);
    const years = pick(rng, [2, 3, 4]);
    const factor = (1 + rate / 100) ** years;
    const pvBase = randInt(rng, 10, 90) * 1000000;
    const fv = Math.round(pvBase * factor);
    return makeMcq({
      id: collector.nextId('matstat-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-matstat',
      subkategori: 'Matematika Aktuaria & Finansial',
      pertanyaan: `Jika tingkat diskonto efektif tahunan adalah i = ${rate}% selama t = ${years} tahun, berapakah Present Value (nilai tunai sekarang) dari santunan masa depan sebesar Rp${fmtInt(fv)}?`,
      correct: `Rp${fmtInt(pvBase)}`,
      distractors: buildNumericDistractors(
        pvBase,
        [Math.round(fv / (1 + (rate * years) / 100)), pvBase + 1000000, pvBase - 1000000, fv],
        (v) => `Rp${fmtInt(v)}`
      ),
      intiSoal: 'Menghitung nilai tunai aktuaria PV = FV · vᵗ = FV / (1 + i)ᵗ.',
      caraPahami: `Faktor akumulasi (1 + ${rate / 100})^${years} = ${fmtDec(factor, 6)}. Maka PV = ${fmtInt(fv)} / ${fmtDec(factor, 6)} = Rp${fmtInt(pvBase)}.`,
      tips: 'Bunga majemuk memakai pangkat (1+i)ᵗ, bukan bunga tunggal (1 + i·t)!',
      rng,
    });
  }
  if (mode === 5) {
    // Aljabar Linear: Nilai Eigen 2x2 lewat Trace & Det
    const l1 = randInt(rng, 2, 12);
    const l2 = randInt(rng, 2, 12);
    const tr = l1 + l2;
    const det = l1 * l2;
    const d1 = randInt(rng, 1, tr - 1);
    const d2 = tr - d1;
    // Bentuk matriks [[d1, b], [c, d2]] dimana d1*d2 - b*c = det -> bc = d1*d2 - det
    const m12 = 1;
    const m21 = d1 * d2 - det;
    return makeMcq({
      id: collector.nextId('matstat-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-matstat',
      subkategori: 'Aljabar Linear & Matriks',
      pertanyaan: `Matriks B = [[${d1}, ${m12}], [${m21}, ${d2}]] memiliki Trace = ${tr} dan Determinan = ${det}. Hasil kali semua nilai eigen (λ₁ · λ₂) dan jumlah nilai eigen (λ₁ + λ₂) berturut-turut adalah …`,
      correct: `${det} dan ${tr}`,
      distractors: [
        `${tr} dan ${det}`,
        `${det} dan ${Math.abs(l1 - l2)}`,
        `${d1 * d2} dan ${tr}`,
        `${det + tr} dan ${tr - det}`,
      ],
      intiSoal: 'Hubungan fundamental nilai eigen matriks terhadap Determinan dan Trace.',
      caraPahami: `Hasil kali seluruh nilai eigen = det(B) = ${det}, dan jumlah seluruh nilai eigen = Trace(B) = ${d1} + ${d2} = ${tr}.`,
      tips: 'Tidak perlu menyusun polinomial karakteristik bila hanya ditanya jumlah atau hasil kali eigen!',
      rng,
    });
  }

  // Kalkulus & Optimasi: Normalisasi PDF atau Nilai Maksimum Kuadratik / Turunan Parsial
  if (rng() > 0.5) {
    const a = randInt(rng, 1, 5);
    const xOpt = randInt(rng, 2, 24);
    const b = 2 * a * xOpt;
    const c = randInt(rng, 10, 120);
    const maxVal = -a * xOpt * xOpt + b * xOpt + c;
    return makeMcq({
      id: collector.nextId('matstat-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-matstat',
      subkategori: 'Kalkulus & Optimasi',
      pertanyaan: `Fungsi manfaat bersih dirumuskan f(x) = −${a}x² + ${b}x + ${c}. Nilai maksimum global fungsi tersebut dicapai pada titik x dan bernilai puncak f(x) berturut-turut …`,
      correct: `x = ${xOpt} dengan maksimum ${fmtInt(maxVal)}`,
      distractors: [
        `x = ${xOpt * 2} dengan maksimum ${fmtInt(maxVal)}`,
        `x = ${xOpt} dengan maksimum ${fmtInt(maxVal + c)}`,
        `x = ${Math.max(1, xOpt - 2)} dengan maksimum ${fmtInt(maxVal - a * 4)}`,
        `x = ${xOpt + 1} dengan maksimum ${fmtInt(c)}`,
      ],
      intiSoal: 'Optimasi fungsi kuadratik cekung ke bawah melalui syarat stasioner f\'(x) = 0.',
      caraPahami: `f'(x) = −${2 * a}x + ${b} = 0 → x = ${b}/${2 * a} = ${xOpt}. Nilai maksimum = −${a}(${xOpt}²) + ${b}(${xOpt}) + ${c} = ${fmtInt(maxVal)}.`,
      tips: 'Pastikan koefisien x² negatif agar titik stasioner benar-benar merupakan maksimum global (f\'\'(x) < 0).',
      rng,
    });
  }
  const deg = pick(rng, [1, 2, 3, 4]);
  const aLow = randInt(rng, 0, 3);
  const bHigh = aLow + randInt(rng, 2, 7);
  const numDen = bHigh ** (deg + 1) - aLow ** (deg + 1);
  const kNum = deg + 1;
  const gDiv = (p, q) => (q === 0 ? p : gDiv(q, p % q));
  const dG = gDiv(kNum, numDen);
  return makeMcq({
    id: collector.nextId('matstat-gen'),
    kategori: 'TIU',
    moduleSlug: 'skb-matstat',
    subkategori: 'Kalkulus & Optimasi',
    pertanyaan: `Suatu fungsi densitas peluang (PDF) kontinu didefinisikan f(x) = c·x^${deg} pada selang ${aLow} ≤ x ≤ ${bHigh} dan 0 di luar selang itu. Nilai konstanta normalisasi c agar ∫ f(x) dx = 1 adalah …`,
    correct: `${kNum / dG}/${fmtInt(numDen / dG)}`,
    distractors: [
      `1/${fmtInt(numDen)}`,
      `${kNum}/${fmtInt(bHigh ** deg)}`,
      `${fmtInt(numDen / dG)}/${Math.max(1, kNum / dG)}`,
      `${deg + 2}/${fmtInt(numDen + 1)}`,
    ],
    intiSoal: 'Syarat integral total peluang = 1 pada variabel acak kontinu.',
    caraPahami: `∫[${aLow}..${bHigh}] c·x^${deg} dx = c · [(${bHigh}^${deg + 1} − ${aLow}^${deg + 1}) / ${deg + 1}] = c · (${numDen}/${kNum}) = 1, sehingga c = ${kNum / dG}/${numDen / dG}.`,
    tips: 'Integralkan pangkat x^p menjadi x^(p+1)/(p+1), evaluasi batas atas dikurangi batas bawah, lalu balik pecahannya untuk c.',
    rng,
  });
}

export function fillSkbMatstatPack(collector, rng) {
  let guard = 0;
  while (collector.needsMore() && guard < 80000) {
    guard += 1;
    const q = genSkbMatstat(collector, rng);
    if (q) collector.tryAdd(q);
  }
}
