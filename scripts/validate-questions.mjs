#!/usr/bin/env node
/**
 * QA validator for data/questions.json.
 * Usage:
 *   node scripts/validate-questions.mjs           # Fails on schema/ID/playable/pool-quota errors; warns on legacy TKP nulls & duplicates
 *   node scripts/validate-questions.mjs --strict  # Also fails on legacy unplayable TKP rows or duplicate stems
 */

import fs from 'node:fs';
import path from 'node:path';

const STRICT = process.argv.includes('--strict');
const DATA_PATH = path.resolve(process.cwd(), 'data', 'questions.json');
const EXTRA_TRACKS_PATH = path.resolve(process.cwd(), 'data', 'extraTracks.json');
const FIGURAL_SPEC_PATH = path.resolve(process.cwd(), 'lib', 'figuralSpec.ts');
const OPTIONS = ['A', 'B', 'C', 'D', 'E'];
const PPPK_OPTIONS = ['A', 'B', 'C', 'D'];
const EXTRA_ACTIVE_MODULES = [
  'pppk-manajerial',
  'pppk-sosiokultural',
  'pppk-wawancara',
  'pppk-teknis-pendidikan',
  'pppk-teknis-kesehatan',
  'pppk-teknis-administrasi',
  'skb-psikotes',
  'skb-matstat',
  'skb-komputer',
  'skb-hayat',
  'skb-sosbud',
  'stan-tpa',
  'stan-tbi',
  'stis-math',
];
const CATEGORIES = new Set(['TWK', 'TIU', 'TKP']);
const BKN_MIN_QUOTA = { TWK: 30, TIU: 35, TKP: 45 };

function normalizeStem(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function normalizeQuestionIdentity(question) {
  const stem = normalizeStem(question?.pertanyaan);
  return question?.imageSrc ? `${stem} image:${question.imageSrc}` : stem;
}

function isPlayable(q) {
  if (q.kategori === 'TKP') {
    return Boolean(q.tkpScores || q.jawaban);
  }
  return Boolean(q.jawaban);
}

function main() {
  if (!fs.existsSync(DATA_PATH)) {
    console.error(`[ERROR] File tidak ditemukan: ${DATA_PATH}`);
    process.exit(1);
  }

  let questions;
  try {
    questions = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  } catch (err) {
    console.error('[ERROR] Gagal parse JSON data/questions.json:', err.message);
    process.exit(1);
  }

  if (!Array.isArray(questions) || questions.length === 0) {
    console.error('[ERROR] data/questions.json harus berupa array non-kosong.');
    process.exit(1);
  }

  const errors = [];
  const warnings = [];

  const seenIds = new Set();
  const seenStems = new Map();
  const duplicateStems = [];
  const unplayableTkpIds = [];
  const duplicateTkpScoreIds = [];
  const figuralQuestions = [];

  const totalByCat = { TWK: 0, TIU: 0, TKP: 0 };
  const playableByCat = { TWK: 0, TIU: 0, TKP: 0 };

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const idLabel = q?.id || `index:${i}`;

    if (!q || typeof q !== 'object') {
      errors.push(`[${idLabel}] Item bukan object valid.`);
      continue;
    }

    if (!q.id || typeof q.id !== 'string') {
      errors.push(`[index:${i}] Field 'id' wajib string non-kosong.`);
    } else if (seenIds.has(q.id)) {
      errors.push(`[${q.id}] ID soal duplikat.`);
    } else {
      seenIds.add(q.id);
    }

    if (!CATEGORIES.has(q.kategori)) {
      errors.push(`[${idLabel}] Kategori tidak valid: '${q.kategori}'.`);
      continue;
    }
    totalByCat[q.kategori] += 1;

    if (!q.subkategori || typeof q.subkategori !== 'string' || !q.subkategori.trim()) {
      errors.push(`[${idLabel}] Subkategori kosong.`);
    }

    if (!q.pertanyaan || typeof q.pertanyaan !== 'string' || !q.pertanyaan.trim()) {
      errors.push(`[${idLabel}] Pertanyaan kosong.`);
    } else {
      const stem = normalizeQuestionIdentity(q);
      const firstId = seenStems.get(stem);
      if (firstId) {
        duplicateStems.push({ id: idLabel, duplicateOf: firstId });
      } else {
        seenStems.set(stem, idLabel);
      }
    }

    if (!q.pilihan || typeof q.pilihan !== 'object') {
      errors.push(`[${idLabel}] Field 'pilihan' tidak ada.`);
    } else {
      for (const opt of OPTIONS) {
        const text = q.pilihan[opt];
        if (typeof text !== 'string' || !text.trim()) {
          errors.push(`[${idLabel}] Pilihan ${opt} kosong.`);
        }
      }
    }

    if (typeof q.pembahasan !== 'string' || !q.pembahasan.trim()) {
      warnings.push(`[${idLabel}] Pembahasan masih kosong.`);
    }
    if (q.imageSrc) {
      const imagePath = path.resolve(process.cwd(), 'public', String(q.imageSrc).replace(/^\/+/, ''));
      if (!fs.existsSync(imagePath)) {
        errors.push(`[${idLabel}] imageSrc tidak ditemukan: ${q.imageSrc}.`);
      }
    }

    if (q.kategori === 'TKP') {
      if (q.tkpScores !== null && q.tkpScores !== undefined) {
        if (typeof q.tkpScores !== 'object') {
          errors.push(`[${idLabel}] tkpScores bukan object valid.`);
        } else {
          for (const opt of OPTIONS) {
            const val = q.tkpScores[opt];
            if (typeof val !== 'number' || !Number.isInteger(val) || val < 1 || val > 5) {
              errors.push(`[${idLabel}] tkpScores.${opt} harus integer 1..5 (dapat: ${val}).`);
            }
          }
          const scoreSig = OPTIONS.map((opt) => q.tkpScores[opt])
            .sort((a, b) => a - b)
            .join(',');
          if (scoreSig !== '1,2,3,4,5') {
            duplicateTkpScoreIds.push(idLabel);
          }
        }
      } else if (!q.jawaban) {
        unplayableTkpIds.push(idLabel);
      }
    } else if (!OPTIONS.includes(String(q.jawaban || ''))) {
      errors.push(`[${idLabel}] Soal ${q.kategori} tidak memiliki kunci jawaban A-E.`);
    }

    if (isPlayable(q)) {
      playableByCat[q.kategori] += 1;
    }

    if (/figural/i.test(String(q.subkategori || ''))) {
      figuralQuestions.push({ id: idLabel, subkategori: q.subkategori, imageSrc: q.imageSrc });
    }
  }

  for (const cat of ['TWK', 'TIU', 'TKP']) {
    if (playableByCat[cat] < BKN_MIN_QUOTA[cat]) {
      errors.push(
        `Pool playable ${cat} kurang dari kuota minimum BKN Tryout SKD (${playableByCat[cat]} < ${BKN_MIN_QUOTA[cat]}).`
      );
    }
  }

  if (unplayableTkpIds.length > 0) {
    const msg =
      `${unplayableTkpIds.length} soal TKP unplayable (tkpScores: null & jawaban: null, mis. ` +
      `${unplayableTkpIds.slice(0, 3).join(', ')}) — otomatis difilter oleh isPlayableQuestion().`;
    if (STRICT) errors.push(msg);
    else warnings.push(msg);
  }

  if (duplicateTkpScoreIds.length > 0) {
    const msg =
      `${duplicateTkpScoreIds.length} soal TKP masih memiliki skor opsi kembar (bukan 1-2-3-4-5 unik, mis. ` +
      `${duplicateTkpScoreIds.slice(0, 3).join(', ')}).`;
    if (STRICT) errors.push(msg);
    else warnings.push(msg);
  }

  if (duplicateStems.length > 0) {
    const sample = duplicateStems
      .slice(0, 3)
      .map((d) => `${d.id}==${d.duplicateOf}`)
      .join(', ');
    const msg = `${duplicateStems.length} pasangan soal dengan teks pertanyaan identik (mis. ${sample}).`;
    if (STRICT) errors.push(msg);
    else warnings.push(msg);
  }

  // Validasi cakupan diagram SVG untuk soal Figural Serial & Figural Analogi
  let figuralDiagramIds = new Set();
  if (fs.existsSync(FIGURAL_SPEC_PATH)) {
    const specSrc = fs.readFileSync(FIGURAL_SPEC_PATH, 'utf8');
    const matches = specSrc.matchAll(/'([A-Z0-9-]+)':\s*\{\s*\n\s*kind:\s*'(?:sequence|analogy)'/g);
    figuralDiagramIds = new Set(Array.from(matches, (m) => m[1]));
  }
  const missingDiagrams = figuralQuestions.filter(
    (f) => /figural\s+(serial|analogi)/i.test(f.subkategori) && !f.imageSrc && !figuralDiagramIds.has(f.id)
  );
  if (missingDiagrams.length > 0) {
    errors.push(
      `${missingDiagrams.length} soal Figural Serial/Analogi belum punya diagram di lib/figuralSpec.ts (${missingDiagrams.map((m) => m.id).join(', ')})`
    );
  }

  // Validasi Jalur Lanjutan (data/extraTracks.json)
  let extraCount = 0;
  const extraModuleCounts = {};
  if (fs.existsSync(EXTRA_TRACKS_PATH)) {
    let extraQuestions = [];
    try {
      extraQuestions = JSON.parse(fs.readFileSync(EXTRA_TRACKS_PATH, 'utf8'));
    } catch (err) {
      errors.push(`[extraTracks] Gagal parse JSON: ${err.message}`);
    }

    if (Array.isArray(extraQuestions)) {
      extraCount = extraQuestions.length;
      for (let i = 0; i < extraQuestions.length; i++) {
        const q = extraQuestions[i];
        const idLabel = q?.id || `extra:${i}`;
        if (!q || typeof q !== 'object') {
          errors.push(`[${idLabel}] Item extra bukan object valid.`);
          continue;
        }
        if (!q.id || seenIds.has(q.id)) {
          errors.push(`[${idLabel}] ID soal extra kosong atau duplikat dengan bank utama.`);
        } else {
          seenIds.add(q.id);
        }

        const st = normalizeQuestionIdentity(q);
        if (!st) {
          errors.push(`[${idLabel}] Pertanyaan extra kosong.`);
        } else if (seenStems.has(st)) {
          errors.push(`[${idLabel}] Stem extra duplikat dengan ${seenStems.get(st)}.`);
        } else {
          seenStems.set(st, idLabel);
        }

        if (!q.moduleSlug) {
          errors.push(`[${idLabel}] moduleSlug wajib diisi pada extraTracks.`);
        } else {
          extraModuleCounts[q.moduleSlug] = (extraModuleCounts[q.moduleSlug] || 0) + 1;
        }

        if (q.scoreScale === '1-4') {
          for (const opt of PPPK_OPTIONS) {
            if (typeof q.pilihan?.[opt] !== 'string' || !q.pilihan[opt].trim()) {
              errors.push(`[${idLabel}] Opsi ${opt} wajib diisi pada PPPK skala 1-4.`);
            }
          }
          const scoreSig = PPPK_OPTIONS.map((opt) => q.tkpScores?.[opt])
            .sort((a, b) => a - b)
            .join(',');
          if (scoreSig !== '1,2,3,4') {
            errors.push(`[${idLabel}] Skor PPPK harus tepat 1,2,3,4 unik (dapat: ${scoreSig}).`);
          }
        } else {
          for (const opt of OPTIONS) {
            if (typeof q.pilihan?.[opt] !== 'string' || !q.pilihan[opt].trim()) {
              errors.push(`[${idLabel}] Opsi ${opt} kosong pada soal jalur lanjutan.`);
            }
          }
          if (!OPTIONS.includes(String(q.jawaban || ''))) {
            errors.push(`[${idLabel}] Soal extra standar tidak memiliki kunci A-E valid.`);
          }
        }

        if (typeof q.pembahasan !== 'string' || q.pembahasan.trim().length < 150) {
          errors.push(`[${idLabel}] Pembahasan extra terlalu singkat (< 150 karakter).`);
        }
      }

      for (const modSlug of EXTRA_ACTIVE_MODULES) {
        const qty = extraModuleCounts[modSlug] || 0;
        if (qty < 15) {
          errors.push(`[extraTracks] Modul aktif '${modSlug}' kurang dari 15 soal (${qty}).`);
        }
      }
    }
  }

  // Validasi 17 Shard Publik (public/data/packs/<slug>.json) + catalog-manifest.json (target 17 x 5.000 = 85.000)
  const PACKS_DIR = path.resolve(process.cwd(), 'public', 'data', 'packs');
  const MANIFEST_PATH = path.resolve(process.cwd(), 'public', 'data', 'catalog-manifest.json');
  const ALL_SHARD_SLUGS = ['twk', 'tiu', 'tkp', ...EXTRA_ACTIVE_MODULES];
  const TARGET_SHARD_SIZE = 5000;
  let totalShardQuestions = 0;

  if (fs.existsSync(PACKS_DIR)) {
    const globalShardIds = new Set();
    const globalShardStems = new Set();
    const shardCounts = {};

    for (const slug of ALL_SHARD_SLUGS) {
      const shardPath = path.join(PACKS_DIR, `${slug}.json`);
      if (!fs.existsSync(shardPath)) {
        errors.push(`[shard] File shard modul '${slug}' tidak ditemukan di ${shardPath}.`);
        continue;
      }
      let arr;
      try {
        arr = JSON.parse(fs.readFileSync(shardPath, 'utf8'));
      } catch (err) {
        errors.push(`[shard:${slug}] Gagal parse JSON: ${err.message}`);
        continue;
      }
      if (!Array.isArray(arr) || arr.length < TARGET_SHARD_SIZE) {
        errors.push(`[shard:${slug}] Jumlah soal kurang dari target 5.000 (${Array.isArray(arr) ? arr.length : 0}).`);
        continue;
      }

      shardCounts[slug] = arr.length;
      totalShardQuestions += arr.length;

      for (let i = 0; i < arr.length; i++) {
        const q = arr[i];
        const label = `${slug}:${q?.id || i}`;
        if (!q || typeof q !== 'object' || !q.id) {
          errors.push(`[shard:${label}] Item rusak atau ID kosong.`);
          continue;
        }
        if (globalShardIds.has(q.id)) {
          errors.push(`[shard:${label}] ID duplikat lintas shard.`);
        } else {
          globalShardIds.add(q.id);
        }

        const st = normalizeQuestionIdentity(q);
        if (!st) {
          errors.push(`[shard:${label}] Pertanyaan kosong.`);
        } else if (globalShardStems.has(st)) {
          errors.push(`[shard:${label}] Stem pertanyaan duplikat lintas 85.000 soal.`);
        } else {
          globalShardStems.add(st);
        }

        const optKeys = q.scoreScale === '1-4' ? PPPK_OPTIONS : OPTIONS;
        const seenOptTxt = new Set();
        for (const k of optKeys) {
          const val = String(q.pilihan?.[k] || '').trim().replace(/\s+/g, ' ');
          if (!val) {
            errors.push(`[shard:${label}] Opsi ${k} kosong.`);
          } else if (seenOptTxt.has(val)) {
            errors.push(`[shard:${label}] Opsi ${k} memiliki teks identik dengan opsi lain.`);
          } else {
            seenOptTxt.add(val);
          }
        }

        if (q.scoreScale === '1-4') {
          const sig = PPPK_OPTIONS.map((o) => q.tkpScores?.[o]).sort((a, b) => a - b).join(',');
          if (sig !== '1,2,3,4') {
            errors.push(`[shard:${label}] Skor PPPK harus 1,2,3,4 unik.`);
          }
        } else if (q.kategori === 'TKP') {
          const sig = OPTIONS.map((o) => q.tkpScores?.[o]).sort((a, b) => a - b).join(',');
          if (sig !== '1,2,3,4,5') {
            errors.push(`[shard:${label}] Skor TKP harus 1,2,3,4,5 unik.`);
          }
        } else if (!OPTIONS.includes(String(q.jawaban || ''))) {
          errors.push(`[shard:${label}] Jawaban valid A-E tidak ditemukan.`);
        }
      }
    }

    if (!fs.existsSync(MANIFEST_PATH)) {
      errors.push(`[manifest] File public/data/catalog-manifest.json tidak ditemukan.`);
    } else {
      try {
        const man = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
        if (man.total !== totalShardQuestions) {
          errors.push(`[manifest] Total manifest (${man.total}) != total shard aktual (${totalShardQuestions}).`);
        }
        for (const slug of ALL_SHARD_SLUGS) {
          if (man.modules?.[slug] !== shardCounts[slug]) {
            errors.push(`[manifest] Hitungan modul '${slug}' mismatch (${man.modules?.[slug]} vs ${shardCounts[slug]}).`);
          }
        }
      } catch (err) {
        errors.push(`[manifest] Gagal parse JSON: ${err.message}`);
      }
    }
  } else {
    warnings.push('Direktori public/data/packs belum dibangun (lewati validasi 17x5.000 shard).');
  }

  // Ringkasan laporan
  console.log('=== QA Bank Soal (data/questions.json) ===');
  console.log(`Total item        : ${questions.length}`);
  console.log(`Per kategori      : TWK=${totalByCat.TWK}, TIU=${totalByCat.TIU}, TKP=${totalByCat.TKP}`);
  console.log(
    `Playable pool     : TWK=${playableByCat.TWK} (min ${BKN_MIN_QUOTA.TWK}), ` +
      `TIU=${playableByCat.TIU} (min ${BKN_MIN_QUOTA.TIU}), ` +
      `TKP=${playableByCat.TKP} (min ${BKN_MIN_QUOTA.TKP})`
  );
  console.log(
    `Soal Figural TIU  : ${figuralQuestions.length} (diagram SVG terdaftar: ${figuralDiagramIds.size})`
  );
  if (extraCount > 0) {
    console.log(
      `Jalur Lanjutan    : ${extraCount} soal (${Object.entries(extraModuleCounts)
        .map(([k, v]) => `${k}=${v}`)
        .join(', ')})`
    );
  }
  if (totalShardQuestions > 0) {
    console.log(`Shard 17 Modul    : ${totalShardQuestions.toLocaleString('id-ID')} soal (${ALL_SHARD_SLUGS.length} x 5.000)`);
  }

  if (warnings.length > 0) {
    console.log(`\n[WARN] ${warnings.length} peringatan:`);
    for (const w of warnings) console.log(`  - ${w}`);
  }

  if (errors.length > 0) {
    console.error(`\n[FAIL] ${errors.length} error ditemukan:`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log(`\n[PASS] Validasi bank soal selesai (${STRICT ? 'strict' : 'standard'} mode).`);
}

main();
