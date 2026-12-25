import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ALL_ACTIVE_PACK_SLUGS, MANIFEST_PATH, PACKS_DIR, SKD_PATH } from './pack-helpers.mjs';

const IDS_PATH = path.resolve(process.cwd(), 'data/skd-curated-ids.json');
export const SKD_SLUGS = ['twk', 'tiu', 'tkp'];

export function readCuratedSkd() {
  const ids = new Set(JSON.parse(fs.readFileSync(IDS_PATH, 'utf8')));
  const bank = JSON.parse(fs.readFileSync(SKD_PATH, 'utf8'));
  const result = Object.fromEntries(SKD_SLUGS.map((slug) => [slug, []]));
  for (const q of bank) {
    const slug = String(q.kategori).toLowerCase();
    if (ids.has(q.id) && SKD_SLUGS.includes(slug)) result[slug].push(q);
  }
  if (Object.values(result).flat().length !== ids.size) {
    throw new Error('Daftar kurasi SKD tidak sesuai bank soal.');
  }
  return result;
}

// Update only the three derived SKD shards and their existing catalog entries.
export function writeCuratedSkdPacks() {
  const packs = readCuratedSkd();
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  for (const slug of SKD_SLUGS) {
    const items = packs[slug];
    fs.writeFileSync(path.join(PACKS_DIR, slug + '.json'), JSON.stringify(items));
    const stats = {};
    const samples = [];
    const seen = new Set();
    for (const q of items) {
      const label = String(q.subkategori || 'Umum').replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
      stats[label] = (stats[label] ?? 0) + 1;
      if (samples.length < 4 && !seen.has(label)) {
        samples.push(q);
        seen.add(label);
      }
    }
    manifest.modules[slug] = items.length;
    manifest.subStatsByModule[slug] = stats;
    manifest.sampleByModule[slug] = samples;
  }
  const hash = createHash('sha256');
  for (const slug of ALL_ACTIVE_PACK_SLUGS) {
    hash.update(slug);
    hash.update('\0');
    hash.update(fs.readFileSync(path.join(PACKS_DIR, slug + '.json')));
  }
  manifest.version = 'catalog-v2-' + hash.digest('hex').slice(0, 20);
  manifest.total = Object.values(manifest.modules).reduce((a, b) => a + b, 0);
  manifest.skdTotal = SKD_SLUGS.reduce((n, slug) => n + manifest.modules[slug], 0);
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest));
  console.log('Paket SKD:', SKD_SLUGS.map((slug) => slug + '=' + packs[slug].length).join(', '));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeCuratedSkdPacks();
}
