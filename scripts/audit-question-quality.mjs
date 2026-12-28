#!/usr/bin/env node
/**
 * Automated quality scanner across the entire SKD question bank.
 * Usage:
 *   node scripts/audit-question-quality.mjs
 *   node scripts/audit-question-quality.mjs --write
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BANK_PATH = path.join(ROOT, 'data/questions.json');
const OUT_PATH = path.join(ROOT, 'data/question-quality-audit.json');
const WRITE = process.argv.includes('--write');

const raw = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
const questions = Array.isArray(raw) ? raw : raw.questions;

const PATTERNS = {
  flatSupFraction: /(?:\d+\s+)?[⁰¹²³⁴⁵⁶⁷⁸⁹]+\s+\d+(?=\s|$|[÷×+\-−:=,.)])/u,
  mathItalicChars: /[\u{1D400}-\u{1D7FF}]/u,
  caretPower: /\^/,
  plainAkar: /\b\d*\s*akar\s*\d/i,
  plainSqrt: /√(?:\d|\()/,
  unicodeFrac: /[¼½¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/u,
  dotDecimalInLangkah: /(?<!\d)\d+\.\d{1,2}(?!\d|\.)/,
  crampedSteps: /\d+\.\s+[^.\n]{20,}(?:Cek dengan Cara 2|Kenapa pilihan lain salah|✓\s*✗)/,
  orphanCheckCross: /✓\s*✗\s*(?:Kenapa|Pengecoh|Tips|Penyelesaian|Jawaban)/i,
  spacedDecimalInCalc: /(?:÷|×|\+|=|−|-)\s*\d+,\s+\d+(?!\s*,)/,
  footerTag: /\s+(?:Operasi Pecahan|Pola Bilangan\s*\([^)]+\)|Taksiran|Hitung Cepat)\s*#\d+\s*$/,
  refsImageNoSrc: /\b(gambar|figur|diagram|grafik|matriks|pola gambar|siluet)\b/i,
  refsTableNoPipe: /\b(perhatikan tabel|pada tabel|tabel berikut|tabel di bawah|tabel di atas)\b/i,
  rawHtml: /<\/?(?:p|br|div|span|table|tr|td|th|b|i|sup|sub|strong|em)\b/i,
};

function getSourceId(q) {
  return q.source?.collectionId || (String(q.id).toUpperCase().includes('YUDI') ? 'cpns-by-yudi' : 'legacy-non-pdf');
}

const totals = {};
const samples = {};
const bySource = {};
const quarantine = {
  missingImage: [],
  missingTable: [],
};

for (const key of Object.keys(PATTERNS)) {
  totals[key] = 0;
  samples[key] = [];
}

for (const q of questions) {
  const src = getSourceId(q);
  if (!bySource[src]) {
    bySource[src] = { count: 0 };
    for (const k of Object.keys(PATTERNS)) bySource[src][k] = 0;
  }
  bySource[src].count++;

  const stem = String(q.pertanyaan || '');
  const pemb = String(q.pembahasan || '');
  const lang = String(q.langkahHitung || '');
  const opts = Object.values(q.pilihan || {}).join(' ');
  const allText = `${stem}\n${opts}\n${pemb}\n${lang}`;

  for (const [key, re] of Object.entries(PATTERNS)) {
    let hit = false;
    if (key === 'dotDecimalInLangkah') {
      hit = re.test(lang);
    } else if (key === 'refsImageNoSrc') {
      const isVisualTopic = /figural/i.test(String(q.subkategori || ''));
      hit = (re.test(stem) || isVisualTopic) && !q.imageSrc && !/tabel/i.test(stem);
      if (hit) quarantine.missingImage.push({ id: q.id, source: src, subkategori: q.subkategori });
    } else if (key === 'refsTableNoPipe') {
      hit = re.test(stem) && !stem.includes('|') && !q.imageSrc;
      if (hit) quarantine.missingTable.push({ id: q.id, source: src, subkategori: q.subkategori });
    } else {
      hit = re.test(allText);
    }

    if (hit) {
      totals[key]++;
      bySource[src][key]++;
      if (samples[key].length < 5) samples[key].push(q.id);
    }
  }
}

const report = {
  scannedAt: new Date().toISOString(),
  totalQuestions: questions.length,
  totals,
  samples,
  bySource,
  quarantineCounts: {
    missingImage: quarantine.missingImage.length,
    missingTable: quarantine.missingTable.length,
  },
  quarantine,
};

console.log(`=== AUDIT BANK SOAL (${questions.length} soal) ===`);
for (const [key, count] of Object.entries(totals)) {
  console.log(`${key.padEnd(24)} ${String(count).padStart(5)}  ${samples[key].slice(0, 3).join(', ')}`);
}
console.log(`\nKarantina gambar hilang: ${quarantine.missingImage.length} | Karantina tabel tanpa pipe: ${quarantine.missingTable.length}`);

if (WRITE) {
  fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`Laporan disimpan ke ${OUT_PATH}`);
}
