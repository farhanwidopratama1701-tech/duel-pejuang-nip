import fs from 'node:fs';
import path from 'node:path';

export const PACKS_DIR = path.resolve(process.cwd(), 'public', 'data', 'packs');
export const MANIFEST_PATH = path.resolve(process.cwd(), 'public', 'data', 'catalog-manifest.json');
export const SKD_PATH = path.resolve(process.cwd(), 'data', 'questions.json');
export const EXTRA_PATH = path.resolve(process.cwd(), 'data', 'extraTracks.json');

export const TARGET_PER_MODULE = 5000;
export const OPTIONS = ['A', 'B', 'C', 'D', 'E'];
export const PPPK_OPTIONS = ['A', 'B', 'C', 'D'];

export const ALL_ACTIVE_PACK_SLUGS = [
  'twk',
  'tiu',
  'tkp',
  'skb-matstat',
  'skb-komputer',
  'skb-hayat',
  'skb-sosbud',
  'stan-tpa',
  'stan-tbi',
  'stis-math',
  'pppk-manajerial',
  'pppk-sosiokultural',
  'pppk-wawancara',
  'pppk-teknis-pendidikan',
  'pppk-teknis-kesehatan',
  'pppk-teknis-administrasi',
  'skb-psikotes',
];

export function normalizeStem(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function normalizeQuestionIdentity(question) {
  const stem = normalizeStem(question?.pertanyaan);
  return question?.imageSrc ? `${stem} image:${question.imageSrc}` : stem;
}

export function createRng(seedStr) {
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

export function shuffleWithRng(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function pick(rng, arr) {
  return arr[randInt(rng, 0, arr.length - 1)];
}

export function fmtInt(n) {
  const neg = n < 0;
  const s = String(Math.abs(Math.round(n)));
  return (neg ? '-' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function fmtDec(n, digits = 2) {
  const fixed = Number(n.toFixed(digits));
  if (Number.isInteger(fixed)) return fmtInt(fixed);
  return String(fixed).replace('.', ',');
}

export function isPlayable(q) {
  if (!q || typeof q !== 'object') return false;
  if (q.kategori === 'TKP') return Boolean(q.tkpScores || q.jawaban);
  return Boolean(q.jawaban);
}

/**
 * Buat registry global lintas seluruh 85.000 soal agar ID & stem dijamin 100% unik.
 */
export function createPackCollector(moduleSlug, seeds, globalSeenIds, globalSeenStems) {
  const items = [];
  for (const q of seeds) {
    if (!isPlayable(q)) continue;
    const stem = normalizeQuestionIdentity(q);
    if (!q.id || globalSeenIds.has(q.id)) continue;
    if (!stem || globalSeenStems.has(stem)) continue;
    globalSeenIds.add(q.id);
    globalSeenStems.add(stem);
    items.push(q);
  }

  let seq = 1;
  return {
    moduleSlug,
    items,
    count() {
      return items.length;
    },
    needsMore() {
      return items.length < TARGET_PER_MODULE;
    },
    nextId(prefix) {
      let id = `${prefix}-${String(seq++).padStart(4, '0')}`;
      while (globalSeenIds.has(id)) {
        id = `${prefix}-${String(seq++).padStart(4, '0')}`;
      }
      return id;
    },
    tryAdd(q) {
      if (!q || items.length >= TARGET_PER_MODULE) return false;
      const stem = normalizeQuestionIdentity(q);
      if (!stem || globalSeenStems.has(stem) || globalSeenIds.has(q.id)) return false;
      if (typeof q.pembahasan !== 'string' || q.pembahasan.trim().length < 150) return false;

      // Pastikan semua opsi yang aktif unik satu sama lain
      const keys = q.scoreScale === '1-4' ? PPPK_OPTIONS : OPTIONS;
      const seenOpt = new Set();
      for (const k of keys) {
        const val = normalizeStem(q.pilihan?.[k]);
        if (!val || seenOpt.has(val)) return false;
        seenOpt.add(val);
      }

      globalSeenIds.add(q.id);
      globalSeenStems.add(stem);
      items.push(q);
      return true;
    },
  };
}

/** Bentuk soal pilihan ganda A-E (TWK, TIU, SKB Rumpun, Kedinasan, Psikotes, PPPK Teknis). */
export function makeMcq({
  id,
  kategori,
  subkategori,
  moduleSlug,
  pertanyaan,
  correct,
  distractors, // array 4 item unik
  intiSoal,
  caraPahami,
  mengapaSalahMap,
  tips,
  rng,
}) {
  const rawDistractors = [];
  const seen = new Set([normalizeStem(correct)]);
  for (const d of distractors) {
    const nd = normalizeStem(d);
    if (!nd || seen.has(nd)) continue;
    seen.add(nd);
    rawDistractors.push(String(d));
    if (rawDistractors.length === 4) break;
  }
  if (rawDistractors.length < 4) return null;

  const tagged = [
    { text: String(correct), ok: true },
    ...rawDistractors.map((text) => ({ text, ok: false })),
  ];
  const perm = shuffleWithRng(tagged, rng);
  const pilihan = {};
  let jawaban = 'A';
  for (let i = 0; i < 5; i++) {
    const k = OPTIONS[i];
    pilihan[k] = perm[i].text;
    if (perm[i].ok) jawaban = k;
  }

  const wrongLines = OPTIONS.map((k) => {
    if (k === jawaban) return `• Opsi ${k} (${pilihan[k]}): BENAR sesuai konsep inti soal.`;
    const reason = (mengapaSalahMap && mengapaSalahMap[pilihan[k]]) || 'tidak memenuhi ketentuan atau perhitungan soal ini.';
    return `• Opsi ${k} (${pilihan[k]}): kurang tepat karena ${reason}`;
  }).join('\n');

  const pembahasan = [
    `Inti Soal: ${intiSoal}`,
    `Cara Pahami: ${caraPahami}`,
    `Bedah Pilihan:\n${wrongLines}`,
    `Tips Anti Ketipu: ${tips}`,
  ].join('\n\n');

  const item = {
    id,
    kategori,
    subkategori,
    pertanyaan,
    pilihan,
    jawaban,
    pembahasan,
    tkpScores: null,
  };
  if (moduleSlug) item.moduleSlug = moduleSlug;
  return item;
}

/** Bentuk soal TKP berbobot 5-4-3-2-1 (A-E) atau PPPK berbobot 4-3-2-1 (A-D). */
export function makeScaledQuestion({
  id,
  subkategori,
  moduleSlug,
  scoreScale, // '1-5' atau '1-4'
  pertanyaan,
  rankedOptions, // [best, second, third, fourth, fifth?]
  intiSikap,
  alasanBest,
  tips,
  rng,
}) {
  const isPppk = scoreScale === '1-4';
  const keys = isPppk ? PPPK_OPTIONS : OPTIONS;
  const maxScore = isPppk ? 4 : 5;
  if (rankedOptions.length < maxScore) return null;

  const tagged = [];
  const seen = new Set();
  for (let i = 0; i < maxScore; i++) {
    const txt = String(rankedOptions[i]).trim();
    const nt = normalizeStem(txt);
    if (!nt || seen.has(nt)) return null;
    seen.add(nt);
    tagged.push({ text: txt, score: maxScore - i });
  }

  const perm = shuffleWithRng(tagged, rng);
  const pilihan = { A: '', B: '', C: '', D: '', E: '' };
  const tkpScores = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  let bestKey = 'A';

  for (let i = 0; i < maxScore; i++) {
    const k = keys[i];
    pilihan[k] = perm[i].text;
    tkpScores[k] = perm[i].score;
    if (perm[i].score === maxScore) bestKey = k;
  }

  const analysis = [...perm.map((entry, idx) => ({ ...entry, key: keys[idx] }))]
    .sort((a, b) => b.score - a.score)
    .map((entry) => `• Opsi ${entry.key} (Skor ${entry.score}): ${entry.text}`)
    .join('\n');

  const pembahasan = [
    `Inti Sikap ASN: ${intiSikap}`,
    `Kenapa Paling Tepat: Opsi ${bestKey} (Skor ${maxScore}) unggul karena ${alasanBest}`,
    `Analisis Opsi:\n${analysis}`,
    `Tips Anti Ketipu: ${tips}`,
  ].join('\n\n');

  const item = {
    id,
    kategori: 'TKP',
    subkategori,
    pertanyaan,
    pilihan,
    jawaban: null,
    pembahasan,
    tkpScores,
  };
  if (moduleSlug) item.moduleSlug = moduleSlug;
  if (isPppk) item.scoreScale = '1-4';
  return item;
}

/**
 * Helper cepat membuat distraktor numerik unik di sekitar nilai benar.
 */
export function buildNumericDistractors(correctNum, candidates, formatFn = fmtInt) {
  const targetStr = formatFn(correctNum);
  const out = [];
  const seen = new Set([targetStr]);
  for (const c of candidates) {
    const s = formatFn(c);
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
      if (out.length === 4) return out;
    }
  }
  let step = 1;
  while (out.length < 4) {
    for (const delta of [step, -step]) {
      const s = formatFn(correctNum + delta);
      if (!seen.has(s)) {
        seen.add(s);
        out.push(s);
        if (out.length === 4) return out;
      }
    }
    step += 1;
  }
  return out;
}

export function ensureDirs() {
  fs.mkdirSync(PACKS_DIR, { recursive: true });
}
