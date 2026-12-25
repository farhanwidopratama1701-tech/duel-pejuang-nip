#!/usr/bin/env node
/**
 * Build seluruh 17 shard statis Ruang Belajar (masing-masing 5.000 soal unik = 85.000 soal total)
 * beserta manifest ringkas public/data/catalog-manifest.json untuk rendering cepat & hemat RAM.
 *
 * Pemakaian:
 *   node scripts/packs/build-all-packs.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readCuratedSkd, SKD_SLUGS } from './curated-skd.mjs';
import {
  ALL_ACTIVE_PACK_SLUGS,
  EXTRA_PATH,
  MANIFEST_PATH,
  PACKS_DIR,
  SKD_PATH,
  TARGET_PER_MODULE,
  createPackCollector,
  createRng,
  ensureDirs,
  normalizeStem,
  normalizeQuestionIdentity,
} from './pack-helpers.mjs';
import {
  fillPsikotesPack,
  fillSkbMatstatPack,
  fillStanTpaPack,
  fillStisMathPack,
  fillTiuPack,
} from './gen-math-logic.mjs';
import { fillTkpPack, fillTwkPack } from './gen-skd-twk-tkp.mjs';
import {
  fillPppkAdministrasiPack,
  fillPppkKesehatanPack,
  fillPppkManajerialPack,
  fillPppkPendidikanPack,
  fillPppkSoskulturPack,
  fillPppkWawancaraPack,
} from './gen-pppk-tracks.mjs';
import {
  fillSkbHayatPack,
  fillSkbKomputerPack,
  fillSkbSosbudPack,
  fillStanTbiPack,
} from './gen-skb-tbi-tracks.mjs';

function formatSubLabel(sub) {
  return String(sub || 'Umum')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

const GENERATORS = {
  twk: fillTwkPack,
  tiu: fillTiuPack,
  tkp: fillTkpPack,
  'skb-psikotes': fillPsikotesPack,
  'stan-tpa': fillStanTpaPack,
  'stan-tbi': fillStanTbiPack,
  'stis-math': fillStisMathPack,
  'skb-matstat': fillSkbMatstatPack,
  'skb-komputer': fillSkbKomputerPack,
  'skb-hayat': fillSkbHayatPack,
  'skb-sosbud': fillSkbSosbudPack,
  'pppk-manajerial': fillPppkManajerialPack,
  'pppk-sosiokultural': fillPppkSoskulturPack,
  'pppk-wawancara': fillPppkWawancaraPack,
  'pppk-teknis-pendidikan': fillPppkPendidikanPack,
  'pppk-teknis-kesehatan': fillPppkKesehatanPack,
  'pppk-teknis-administrasi': fillPppkAdministrasiPack,
};

function writeFileWithRetry(filePath, contents) {
  const retrySignal = new Int32Array(new SharedArrayBuffer(4));
  for (let attempt = 0; ; attempt++) {
    try {
      fs.writeFileSync(filePath, contents, 'utf8');
      return;
    } catch (error) {
      if (attempt >= 3 || !['EBUSY', 'EPERM', 'UNKNOWN'].includes(error?.code)) {
        throw error;
      }
      Atomics.wait(retrySignal, 0, 0, 100 * (attempt + 1));
    }
  }
}

function main() {
  const startMs = Date.now();
  ensureDirs();

  const skdBank = JSON.parse(fs.readFileSync(SKD_PATH, 'utf8'));
  const curatedSkd = readCuratedSkd();
  const extraBank = JSON.parse(fs.readFileSync(EXTRA_PATH, 'utf8'));

  const seedsBySlug = new Map(ALL_ACTIVE_PACK_SLUGS.map((slug) => [slug, []]));
  const sourceAdditionsBySlug = new Map(ALL_ACTIVE_PACK_SLUGS.map((slug) => [slug, []]));
  for (const q of skdBank) {
    const slug = String(q.kategori || '').toLowerCase();
    if (seedsBySlug.has(slug)) {
      const collectionId = String(q.source?.collectionId ?? q.sourceCollection ?? '').toLowerCase();
      if (collectionId.startsWith('sahatu-')) {
        sourceAdditionsBySlug.get(slug).push(q);
      } else {
        seedsBySlug.get(slug).push(q);
      }
    }
  }
  for (const q of extraBank) {
    if (q.moduleSlug && seedsBySlug.has(q.moduleSlug)) {
      seedsBySlug.get(q.moduleSlug).push(q);
    }
  }

  // Registrasikan ID & stem yang sudah ada dari bank utama agar tidak pernah terjadi tabrakan silang antarpaket
  const globalSeenIds = new Set();
  const globalSeenStems = new Set();

  // Pre-seed set hanya untuk validasi kolisi antarslug jika ada
  for (const list of [skdBank, extraBank]) {
    for (const q of list) {
      if (q?.id) globalSeenIds.add(q.id);
      const st = normalizeQuestionIdentity(q);
      if (st) globalSeenStems.add(st);
    }
  }

  // Kemudian reset sementara saat createPackCollector memasukkan seed awal tiap slug agar seed-nya ikut masuk ke pack-nya sendiri!
  const cleanIds = new Set();
  const cleanStems = new Set();

  const moduleCounts = {};
  const subStatsByModule = {};
  const sampleByModule = {};
  const contentHash = createHash('sha256');
  let totalWritten = 0;

  for (const slug of ALL_ACTIVE_PACK_SLUGS) {
    let items;
    if (SKD_SLUGS.includes(slug)) {
      items = curatedSkd[slug];
    } else {
      const rawSeeds = seedsBySlug.get(slug) ?? [];
      const collector = createPackCollector(slug, rawSeeds, cleanIds, cleanStems);
      // Pastikan generator tidak menabrak seed slug BELAKANG yang belum diproses
      const guardSeenIds = new Set([...cleanIds, ...globalSeenIds]);
      const guardSeenStems = new Set([...cleanStems, ...globalSeenStems]);
      const guardedCollector = {
        ...collector,
        tryAdd(q) {
          if (!q || collector.count() >= TARGET_PER_MODULE) return false;
          const st = normalizeQuestionIdentity(q);
          if (guardSeenIds.has(q.id) || guardSeenStems.has(st)) return false;
          const added = collector.tryAdd(q);
          if (added) {
            guardSeenIds.add(q.id);
            guardSeenStems.add(st);
          }
          return added;
        },
      };

      const rng = createRng(`pejuang-nip-5k-${slug}-v1`);
      const genFn = GENERATORS[slug];
      if (!genFn) {
        throw new Error(`Generator tidak ditemukan untuk modul '${slug}'`);
      }
      genFn(guardedCollector, rng);

      items = collector.items;
      if (items.length !== TARGET_PER_MODULE) {
        throw new Error(`Modul '${slug}' berhenti di ${items.length}/${TARGET_PER_MODULE} soal!`);
      }

      // Keep the standard 5,000-question generated pool intact, then append all
      // licensed Sahatu source questions as additional playable questions.
      const packIds = new Set(items.map((q) => q.id));
      const packStems = new Set(items.map(normalizeQuestionIdentity));
      for (const q of sourceAdditionsBySlug.get(slug) ?? []) {
        const stem = normalizeQuestionIdentity(q);
        if (!q?.id || !stem || packIds.has(q.id) || packStems.has(stem)) continue;
        if (!q.jawaban && !(q.kategori === 'TKP' && q.tkpScores)) continue;
        items.push(q);
        packIds.add(q.id);
        packStems.add(stem);
        cleanIds.add(q.id);
        cleanStems.add(stem);
      }

    }

    const outFile = path.join(PACKS_DIR, `${slug}.json`);
    const payload = JSON.stringify(items);
    writeFileWithRetry(outFile, payload);
    contentHash.update(slug);
    contentHash.update('\0');
    contentHash.update(payload);

    const sizeMb = (Buffer.byteLength(payload, 'utf8') / (1024 * 1024)).toFixed(2);
    const additions = items.length - TARGET_PER_MODULE;
    console.log(`[PACK] ${slug.padEnd(25)} : ${items.length} soal (${sizeMb} MB, seed ${rawSeeds.length}${additions ? `, tambahan sumber ${additions}` : ''})`);

    moduleCounts[slug] = items.length;
    totalWritten += items.length;

    const subMap = {};
    const samples = [];
    const seenSubSample = new Set();
    for (const q of items) {
      const label = formatSubLabel(q.subkategori);
      subMap[label] = (subMap[label] ?? 0) + 1;
      if (samples.length < 4 && !seenSubSample.has(label)) {
        seenSubSample.add(label);
        samples.push(q);
      }
    }
    subStatsByModule[slug] = subMap;
    sampleByModule[slug] = samples;
  }

  const manifest = {
    ok: true,
    version: `catalog-v2-${contentHash.digest('hex').slice(0, 20)}`,
    total: totalWritten,
    skdTotal: (moduleCounts.twk ?? 0) + (moduleCounts.tiu ?? 0) + (moduleCounts.tkp ?? 0),
    perModuleTarget: TARGET_PER_MODULE,
    moduleCount: ALL_ACTIVE_PACK_SLUGS.length,
    modules: moduleCounts,
    subStatsByModule,
    sampleByModule,
  };

  writeFileWithRetry(MANIFEST_PATH, JSON.stringify(manifest));
  const manSizeKb = (Buffer.byteLength(JSON.stringify(manifest), 'utf8') / 1024).toFixed(1);
  console.log(`\n[DONE] Total ${totalWritten.toLocaleString('id-ID')} soal pada ${ALL_ACTIVE_PACK_SLUGS.length} shard dalam ${((Date.now() - startMs) / 1000).toFixed(2)}s (manifest: ${manSizeKb} KB).`);
}

main();
