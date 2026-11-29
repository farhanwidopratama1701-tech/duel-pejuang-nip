/**
 * Script migrate soal dari soal-gabungan.json ke Supabase questions table
 * Jalankan: node scripts/migrate-soal.mjs
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env.local manual
const envFile = readFileSync(path.join(__dirname, '../.env.local'), 'utf8');
const env = {};
for (const line of envFile.split('\n')) {
  const [k, ...v] = line.split('=');
  if (k && v.length) env[k.trim()] = v.join('=').trim();
}

const SUPABASE_URL  = env['NEXT_PUBLIC_SUPABASE_URL'];
const SUPABASE_KEY  = env['NEXT_PUBLIC_SUPABASE_ANON_KEY'];

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ NEXT_PUBLIC_SUPABASE_URL atau NEXT_PUBLIC_SUPABASE_ANON_KEY tidak ditemukan di .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Load soal gabungan
const gabunganPath = path.join(__dirname, '../../soal-gabungan.json');
let raw;
try {
  raw = JSON.parse(readFileSync(gabunganPath, 'utf8'));
} catch {
  // fallback ke questions.json lokal
  console.log('⚠️  soal-gabungan.json tidak ditemukan, pakai data/questions.json');
  raw = { soal: JSON.parse(readFileSync(path.join(__dirname, '../data/questions.json'), 'utf8')) };
}

const soalList = raw.soal ?? raw;
console.log(`\n📦 Total soal ditemukan: ${soalList.length}`);

// Konversi format
function konversi(s) {
  const pilihan = s.pilihan ?? s.o ?? {};
  const tkpScores = s.tkpScores ?? s.tkp_scores ?? null;

  return {
    id:          s.id,
    kategori:    (s.kategori ?? s.kat ?? 'TWK').toUpperCase(),
    subkategori: s.subkategori ?? s.sub ?? '',
    pertanyaan:  s.pertanyaan ?? s.q ?? '',
    pilihan_a:   pilihan.A ?? '',
    pilihan_b:   pilihan.B ?? '',
    pilihan_c:   pilihan.C ?? '',
    pilihan_d:   pilihan.D ?? '',
    pilihan_e:   pilihan.E ?? '',
    jawaban:     s.jawaban ?? s.k ?? null,
    pembahasan:  s.pembahasan ?? s.p ?? '',
    tkp_a:       tkpScores?.A ?? null,
    tkp_b:       tkpScores?.B ?? null,
    tkp_c:       tkpScores?.C ?? null,
    tkp_d:       tkpScores?.D ?? null,
    tkp_e:       tkpScores?.E ?? null,
    sumber:      s.sumber ?? 'local',
  };
}

// Validasi
function valid(s) {
  return s.id && s.pertanyaan && s.pilihan_a && s.pilihan_b &&
         ['TWK','TIU','TKP'].includes(s.kategori);
}

const rows = soalList.map(konversi).filter(valid);
console.log(`✅ Soal valid siap diupload: ${rows.length}`);

// Upload dalam batch 100
const BATCH = 100;
let uploaded = 0;
let skipped  = 0;
let errors   = 0;

for (let i = 0; i < rows.length; i += BATCH) {
  const batch = rows.slice(i, i + BATCH);
  const { error } = await supabase
    .from('questions')
    .upsert(batch, { onConflict: 'id', ignoreDuplicates: true });

  if (error) {
    console.error(`  ❌ Batch ${i}–${i + BATCH}: ${error.message}`);
    errors += batch.length;
  } else {
    uploaded += batch.length;
    process.stdout.write(`\r  📤 Upload: ${uploaded}/${rows.length} soal...`);
  }
}

console.log(`\n\n═══════════════════════════════════`);
console.log(`✅ SELESAI!`);
console.log(`   Berhasil upload : ${uploaded}`);
console.log(`   Error           : ${errors}`);
console.log(`═══════════════════════════════════`);

// Verifikasi
const { count } = await supabase
  .from('questions')
  .select('*', { count: 'exact', head: true });
console.log(`\n📊 Total soal di Supabase sekarang: ${count}`);
