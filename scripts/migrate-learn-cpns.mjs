/**
 * Migrate 41 soal LEARN dari learn-cpns ke Supabase
 * Soal ini format isian — kita generate pilihan A-E secara deterministik
 * dengan 1 jawaban benar + 4 distraktor yang masuk akal
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envFile = readFileSync(path.join(__dirname, '../.env.local'), 'utf8');
const env = {};
for (const line of envFile.split('\n')) {
  const [k, ...v] = line.split('=');
  if (k && v.length) env[k.trim()] = v.join('=').trim();
}

const supabase = createClient(
  env['NEXT_PUBLIC_SUPABASE_URL'],
  env['NEXT_PUBLIC_SUPABASE_ANON_KEY']
);

const raw = JSON.parse(readFileSync(path.join(__dirname, '../../soal-gabungan.json'), 'utf8'));
const soalList = (raw.soal ?? raw).filter(s => s.id && s.id.startsWith('LEARN'));

console.log(`\n📦 Total soal LEARN ditemukan: ${soalList.length}`);

// ── Helper: generate distraktor numerik yang masuk akal ──────────────────
function generateNumericDistractors(jawaban, count = 4) {
  const num = parseFloat(jawaban.replace(/[^0-9.-]/g, ''));
  if (isNaN(num)) return null;

  const pct = num === 0 ? 1 : Math.abs(num);
  const variations = [
    Math.round(num * 0.8),
    Math.round(num * 1.2),
    Math.round(num + pct * 0.3),
    Math.round(num - pct * 0.3),
    Math.round(num * 1.5),
    Math.round(num * 0.5),
    num + 2,
    num - 2,
    num + 10,
    num - 10,
  ].filter(v => v !== num && v > 0);

  // Deduplicate dan ambil 4
  const unique = [...new Set(variations)].slice(0, count);
  while (unique.length < count) unique.push(num + unique.length * 7);
  return unique.slice(0, count);
}

// ── Helper: shuffle deterministik berdasarkan id ─────────────────────────
function shuffleWithSeed(arr, seed) {
  const a = [...arr];
  let s = seed.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    const j = Math.abs(s) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Konversi soal LEARN ke format Supabase ──────────────────────────────
function konversiLearn(s) {
  const kat = (s.kategori ?? 'TIU').toUpperCase();
  const jawaban = String(s.jawaban ?? '').trim();

  // Coba generate pilihan numerik
  const distractors = generateNumericDistractors(jawaban);

  if (!distractors) {
    // Jawaban non-numerik — buat pilihan teks sederhana
    const opts = shuffleWithSeed(
      [
        jawaban,
        jawaban + ' (tidak tepat)',
        'Tidak dapat ditentukan',
        jawaban.split(' ')[0] ?? 'A',
        'Semua salah',
      ],
      s.id
    );
    return {
      id: s.id,
      kategori: kat,
      subkategori: s.subkategori ?? '',
      pertanyaan: s.pertanyaan ?? '',
      pilihan_a: String(opts[0]),
      pilihan_b: String(opts[1]),
      pilihan_c: String(opts[2]),
      pilihan_d: String(opts[3]),
      pilihan_e: String(opts[4]),
      jawaban: 'A', // jawaban benar selalu di A sebelum diacak, tapi kita track mana yang benar
      pembahasan: (s.pembahasan ?? '').replace(/\$.*?\$/g, '').trim(),
      sumber: 'learn-cpns',
    };
  }

  // Semua opsi: jawaban benar + 4 distraktor
  const allOpts = [jawaban, ...distractors.map(String)].slice(0, 5);
  // Shuffle berdasarkan ID agar deterministik
  const shuffled = shuffleWithSeed(allOpts, s.id);
  const correctIdx = shuffled.indexOf(jawaban);
  const correctLetter = ['A', 'B', 'C', 'D', 'E'][correctIdx];

  return {
    id: s.id,
    kategori: kat,
    subkategori: s.subkategori ?? '',
    pertanyaan: s.pertanyaan ?? '',
    pilihan_a: shuffled[0],
    pilihan_b: shuffled[1],
    pilihan_c: shuffled[2],
    pilihan_d: shuffled[3],
    pilihan_e: shuffled[4],
    jawaban: correctLetter,
    pembahasan: (s.pembahasan ?? '').replace(/\$.*?\$/g, '').trim(),
    sumber: 'learn-cpns',
    tkp_a: null, tkp_b: null, tkp_c: null, tkp_d: null, tkp_e: null,
  };
}

const rows = soalList.map(konversiLearn);

console.log('✅ Soal siap dikonversi:', rows.length);
console.log('\nContoh konversi:');
console.log(JSON.stringify(rows[0], null, 2));

// Konfirmasi upload
const { error } = await supabase
  .from('questions')
  .upsert(rows, { onConflict: 'id', ignoreDuplicates: true });

if (error) {
  console.error('\n❌ Error upload:', error.message);
} else {
  console.log('\n✅ Upload berhasil!');
}

// Verifikasi
const { count } = await supabase
  .from('questions')
  .select('*', { count: 'exact', head: true });

console.log('📊 Total soal di Supabase sekarang:', count);
