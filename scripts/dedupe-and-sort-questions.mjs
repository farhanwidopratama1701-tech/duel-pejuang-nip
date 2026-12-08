#!/usr/bin/env node
/**
 * Audit, deduplikasi (exact + fuzzy Jaccard), normalisasi subkategori kanonik,
 * dan sortir deterministik untuk data/questions.json.
 *
 * Pemakaian:
 *   node scripts/dedupe-and-sort-questions.mjs           # Audit saja (read-only)
 *   node scripts/dedupe-and-sort-questions.mjs --write   # Tulis hasil bersih & tersortir ke data/questions.json
 */

import fs from 'node:fs';
import path from 'node:path';

const WRITE = process.argv.includes('--write');
const DATA_PATH = path.resolve(process.cwd(), 'data', 'questions.json');
const OPTIONS = ['A', 'B', 'C', 'D', 'E'];
const CAT_ORDER = { TWK: 0, TIU: 1, TKP: 2 };

const ALIAS_MAP = {
  soalcerita: 'Soal Cerita',
  uud1945: 'UUD 1945',
  tata_negara: 'Tata Negara',
  belanegara: 'Bela Negara',
  bhineka: 'Bhinneka Tunggal Ika',
  bhinneka: 'Bhinneka Tunggal Ika',
  sejarah: 'Sejarah Kebangsaan',
  bahasa: 'Bahasa Indonesia',
  nasionalisme: 'Nasionalisme',
  pancasila: 'Pancasila',
  nkri: 'NKRI',
  integritas: 'Integritas',
  sinonim: 'Sinonim',
  verbal_sinonim: 'Sinonim',
  antonim: 'Antonim',
  analogi: 'Analogi',
  verbal_analogi: 'Analogi',
  analogi_berbentuk_kalimat: 'Analogi',
  deret: 'Deret Angka',
  numerik_deret: 'Deret Angka',
  aritmatika: 'Berhitung',
  numerik_aritmatika: 'Berhitung',
  silogisme: 'Silogisme',
  logika_silogisme: 'Silogisme',
  logika: 'Analitis',
  numerik_perbandingan: 'Perbandingan Kuantitatif',
  figural: 'Figural',
  pelayanan_publik: 'Pelayanan Publik',
  jejaring_kerja: 'Jejaring Kerja',
  sosial_budaya: 'Sosial Budaya',
  teknologi_informasi: 'Teknologi Informasi',
  profesionalisme: 'Profesionalisme',
  kepemimpinan: 'Kepemimpinan',
  anti_radikalisme: 'Anti Radikalisme',
};

export function canonicalSubkategori(sub) {
  const cleaned = String(sub || '').replace(/\s+/g, ' ').trim();
  const aliasKey = cleaned.toLowerCase().replace(/\s+/g, '_');
  if (ALIAS_MAP[aliasKey]) return ALIAS_MAP[aliasKey];
  const snake = cleaned.toLowerCase();
  if (ALIAS_MAP[snake]) return ALIAS_MAP[snake];
  return cleaned
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => {
      const up = w.toUpperCase();
      if (up === 'UUD' || up === 'NKRI' || up === 'TIK' || up === 'ASN') return up;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

export function normalizeStemStrict(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeForSimilarity(text) {
  const norm = normalizeStemStrict(text);
  const words = norm.split(' ').filter((w) => w.length >= 2);
  return new Set(words);
}

export function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  const [smaller, larger] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  for (const item of smaller) {
    if (larger.has(item)) intersection++;
  }
  return intersection / (setA.size + setB.size - intersection);
}

export function isNumericTemplateSub(sub) {
  return /^(Deret Angka|Berhitung|Perbandingan Kuantitatif|Figural)/i.test(sub || '');
}

function isDistinctOptions(q) {
  const vals = OPTIONS.map((k) => String(q.pilihan?.[k] || '').trim());
  return new Set(vals).size === 5 && vals.every((v) => v.length > 0);
}

function main() {
  const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  const seenExact = new Map();
  const kept = [];
  const exactDupes = [];
  const nearDupes = [];
  const brokenOptions = [];

  // Bucket tokens by category+subkategori to keep near-duplicate check fast and exact
  const bucketTokens = new Map();

  for (const item of raw) {
    const canonSub = canonicalSubkategori(item.subkategori);
    const stemKey = `${item.kategori}::${normalizeStemStrict(item.pertanyaan)}`;

    if (!isDistinctOptions(item)) {
      brokenOptions.push(item.id);
    }

    if (seenExact.has(stemKey)) {
      exactDupes.push({ dropped: item.id, kept: seenExact.get(stemKey) });
      continue;
    }

    const tok = tokenizeForSimilarity(item.pertanyaan);
    const bucketKey = `${item.kategori}::${canonSub}`;
    const existingList = bucketTokens.get(bucketKey) ?? [];
    const threshold = isNumericTemplateSub(canonSub) ? 0.92 : 0.78;

    let nearMatchId = null;
    for (const prev of existingList) {
      // Soal numerik / figural dibedakan oleh parameter angka atau visual diagram+opsinya
      if (isNumericTemplateSub(canonSub)) {
        const sameNumeric = prev.raw === item.pertanyaan && JSON.stringify(prev.pilihan) === JSON.stringify(item.pilihan);
        if (sameNumeric) {
          nearMatchId = { id: prev.id, sim: 1 };
          break;
        }
        continue;
      }
      const sim = jaccardSimilarity(tok, prev.tok);
      if (sim >= threshold) {
        nearMatchId = { id: prev.id, sim: Number(sim.toFixed(2)) };
        break;
      }
    }

    if (nearMatchId) {
      nearDupes.push({ dropped: item.id, kept: nearMatchId.id, sim: nearMatchId.sim, sub: canonSub });
      continue;
    }

    seenExact.set(stemKey, item.id);
    existingList.push({ id: item.id, tok, raw: item.pertanyaan, pilihan: item.pilihan });
    bucketTokens.set(bucketKey, existingList);

    kept.push({
      ...item,
      subkategori: canonSub,
    });
  }

  kept.sort((a, b) => {
    const catDiff = (CAT_ORDER[a.kategori] ?? 9) - (CAT_ORDER[b.kategori] ?? 9);
    if (catDiff !== 0) return catDiff;
    const subDiff = a.subkategori.localeCompare(b.subkategori, 'id');
    if (subDiff !== 0) return subDiff;
    return a.id.localeCompare(b.id, 'en');
  });

  console.log('=== Dedupe & Sort Audit ===');
  console.log(`Input items     : ${raw.length}`);
  console.log(`Kept unique     : ${kept.length}`);
  console.log(`Exact dupes     : ${exactDupes.length}`);
  console.log(`Near dupes      : ${nearDupes.length}`);
  console.log(`Broken options  : ${brokenOptions.length}${brokenOptions.length ? ' (' + brokenOptions.slice(0, 5).join(', ') + ')' : ''}`);
  if (nearDupes.length > 0) {
    console.log('Sample near dupes:', nearDupes.slice(0, 8));
  }

  if (WRITE) {
    fs.writeFileSync(DATA_PATH, JSON.stringify(kept, null, 2) + '\n', 'utf8');
    console.log(`\n[WRITTEN] ${kept.length} soal bersih & tersortir ke ${DATA_PATH}`);
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('dedupe-and-sort-questions.mjs')) {
  main();
}
