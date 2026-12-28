#!/usr/bin/env node
/**
 * Idempotent normalizer for PDF-extracted math notation & explanation layout.
 * Never modifies question IDs, categories, answer keys, TKP scores, or calculation results.
 *
 * Usage:
 *   node scripts/normalize-question-math.mjs --dry-run
 *   node scripts/normalize-question-math.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BANK_PATH = path.join(ROOT, 'data/questions.json');
const DRY_RUN = process.argv.includes('--dry-run');

const SUP_TO_DIGIT = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
};

const UNICODE_FRAC_MAP = {
  '¼': '1/4', '½': '1/2', '¾': '3/4',
  '⅓': '1/3', '⅔': '2/3',
  '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5',
  '⅙': '1/6', '⅚': '5/6',
  '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8',
};

function supDigitsToAscii(str) {
  return [...str].map((ch) => SUP_TO_DIGIT[ch] ?? ch).join('');
}

/**
 * Convert Mathematical Alphanumeric Symbols (e.g. 𝑥, 𝑦, 𝑛, 𝐾, 𝑍, bold/italic digits)
 * to regular ASCII equivalents via NFKC.
 */
function normalizeMathAlphanumerics(text) {
  return text.replace(/[\u{1D400}-\u{1D7FF}]/gu, (ch) => ch.normalize('NFKC'));
}

/**
 * Restore PDF-flattened superscript fractions such as:
 *   "5 ¹ 4"  -> "5 1/4"
 *   "1 ² 3"  -> "1 2/3"
 *   "−²⁰ 4"  -> "−20/4"
 *   "⁵ 6"    -> "5/6"
 *   "¹⁰ 100" -> "10/100"
 * Leaves real powers such as "3⁴ = 81" or "9² = 81" untouched.
 */
function normalizeFlattenedFractions(text) {
  let out = text;
  // Negative numerator superscript fraction: "−²⁰ 4"
  out = out.replace(/([−-])\s*([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s+(\d+)(?=\s|$|[÷×+\-−:=,.)])/gu, (_m, sign, sup, den) => {
    return `${sign}${supDigitsToAscii(sup)}/${den}`;
  });
  // Mixed or simple superscript fraction: "5 ¹ 4", "1 ² 3", "⁵ 6"
  out = out.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s+(\d+)(?=\s|$|[÷×+\-−:=,.)])/gu, (_m, sup, den) => {
    return `${supDigitsToAscii(sup)}/${den}`;
  });
  return out;
}

function normalizeUnicodeFractions(text) {
  return text.replace(/[¼½¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/gu, (ch) => UNICODE_FRAC_MAP[ch] ?? ch);
}

/**
 * Fix spaced Indonesian decimals inside calculation expressions ("3, 5" -> "3,5")
 * without touching comma-separated lists ("3, 5, 7, 9" or "16, 25, 49").
 */
function normalizeSpacedDecimalsInCalc(text) {
  return text.replace(
    /((?:÷|×|\+|=|−|-)\s*)(\d+),\s+(\d+)(?!\s*,)/g,
    '$1$2,$3'
  );
}

/**
 * Replace "2akar2" or "akar 225" with canonical radical notation ("2√2", "√225")
 * so RichMathText renders them uniformly with a radical sign and optional index.
 */
function normalizePlainAkar(text) {
  return text.replace(/(^|[^\p{L}])(\d*)\s*akar\s*(\d+)/giu, (_m, lead, coeff, rad) => {
    return `${lead}${coeff}√${rad}`;
  });
}

function normalizeDotDecimalsInLangkah(text) {
  // Convert decimal dot numbers with 1-2 decimal digits (e.g. "6.5", "3.25") to Indonesian comma.
  // Never touch 3-digit Indonesian thousands separators like "1.200", "4.700", "1.000"!
  return text.replace(/(?<!\d)(\d+)\.(\d{1,2})(?!\d|\.)/g, '$1,$2');
}

function cleanFooterTag(text) {
  return text.replace(
    /\s+(?:Operasi Pecahan|Pola Bilangan\s*\([^)]+\)|Taksiran|Hitung Cepat)\s*#\d+\s*$/g,
    ''
  );
}

/**
 * Break cramped calculation paragraphs so each step, equation, and verification check
 * stands on its own readable line (essential on narrow mobile screens).
 */
function normalizeCalculationLayout(text) {
  let out = text;

  // Clean orphan "✓ ✗" artifact ONLY before explanation headings (keep check/cross grids intact)
  out = out.replace(/✓\s*✗\s*(?=(?:Kenapa|Pengecoh|Tips|Penyelesaian|Jawaban))/gi, '✓\n\n');

  // Specific repair for PDF-extracted "Hasil dari adalah ... <expr>" in Operasi Pecahan explanations
  out = out.replace(
    /Hasil dari adalah\s*\.\.\.\s*([^\n]+?)(?=\s+Tips dan Trik!|\s+Penyelesaian|\s*$)/i,
    (_m, expr) => {
      const cleanedExpr = expr
        .replace(/(\d+),\s+(\d+)/g, '$1,$2')
        .replace(/\s*([−-])\s*(\d)/g, ' $1 $2')
        .trim();
      return `Hasil dari ${cleanedExpr} adalah ...`;
    }
  );

  // Break before "Cek dengan Cara <n>:" (only when not already preceded by a newline)
  out = out.replace(/([^\n\s])[ \t]+(Cek dengan Cara\s+\d+\s*:)/gi, '$1\n$2');

  // Break before "Kenapa pilihan lain salah?" (only when not already preceded by a newline)
  out = out.replace(/([^\n\s])[ \t]+(Kenapa pilihan lain salah\??)/gi, '$1\n\n$2');

  // Break inline multi-equation steps like:
  // "4. Masukkan n = 85: x = 85 × 6 + 11. 85 × 6 bisa dipecah: 80 × 6 + 5 × 6 = 480 + 30 = 510. x = 510 + 11 = 521"
  out = out.replace(
    /(Masukkan\s+n\s*=\s*\d+\s*:)\s+([a-zA-Z]\s*=[^.\n]+)\.\s+([^.\n]+bisa dipecah:[^.\n]+)\.\s+([a-zA-Z]\s*=[^\n]+)/gi,
    '$1\n$2\n$3\n$4'
  );

  // Break before "✓ Jawaban:" when fused onto the end of a paragraph (not already newline)
  out = out.replace(/([^\n\s])[ \t]+(✓\s*Jawaban\s*:)/g, '$1\n\n$2');

  // Strip trailing PDF footer tags like "Operasi Pecahan #1"
  out = cleanFooterTag(out);

  // Collapse 3+ consecutive newlines cleanly
  out = out.replace(/\n{3,}/g, '\n\n');
  return out.trim();
}

function normalizeField(value, isLangkah = false) {
  if (typeof value !== 'string' || !value) return value;
  let next = value;
  next = normalizeMathAlphanumerics(next);
  next = normalizeUnicodeFractions(next);
  next = normalizeFlattenedFractions(next);
  next = normalizeSpacedDecimalsInCalc(next);
  next = normalizePlainAkar(next);
  if (isLangkah) {
    next = normalizeDotDecimalsInLangkah(next);
  } else {
    next = normalizeCalculationLayout(next);
  }
  return next;
}

const raw = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
const isArray = Array.isArray(raw);
const questions = isArray ? raw : raw.questions;

let changedCount = 0;
let changedFields = { pertanyaan: 0, pilihan: 0, pembahasan: 0, langkahHitung: 0 };

for (const q of questions) {
  let touched = false;

  const nextStem = normalizeField(q.pertanyaan, false);
  if (nextStem !== q.pertanyaan) {
    q.pertanyaan = nextStem;
    changedFields.pertanyaan++;
    touched = true;
  }

  if (q.pilihan && typeof q.pilihan === 'object') {
    for (const key of Object.keys(q.pilihan)) {
      const nextOpt = normalizeField(q.pilihan[key], false);
      if (nextOpt !== q.pilihan[key]) {
        q.pilihan[key] = nextOpt;
        changedFields.pilihan++;
        touched = true;
      }
    }
  }

  const nextPemb = normalizeField(q.pembahasan, false);
  if (nextPemb !== q.pembahasan) {
    q.pembahasan = nextPemb;
    changedFields.pembahasan++;
    touched = true;
  }

  if (q.langkahHitung) {
    const nextLang = normalizeField(q.langkahHitung, true);
    if (nextLang !== q.langkahHitung) {
      q.langkahHitung = nextLang;
      changedFields.langkahHitung++;
      touched = true;
    }
  }

  if (touched) changedCount++;
}

console.log(`${DRY_RUN ? '[DRY RUN] ' : ''}Soal diubah: ${changedCount} / ${questions.length}`);
console.log('Rincian field diubah:', changedFields);

const sampleIds = [
  'TGR-TIU-HITUNG-CEPAT-OPERASI-PECAHAN-1-30-SOAL-SAHATU-V1-0-011',
  'TGR-TIU-POLA-BILANGAN-SUKU-KE-N-1-028',
];
for (const id of sampleIds) {
  const s = questions.find((q) => q.id === id);
  if (s) {
    console.log(`\n--- SAMPLE ${id} ---`);
    console.log('pembahasan:', s.pembahasan);
    if (s.langkahHitung) console.log('langkahHitung:', s.langkahHitung);
  }
}

if (!DRY_RUN && changedCount > 0) {
  fs.writeFileSync(BANK_PATH, JSON.stringify(raw, null, 2) + '\n', 'utf8');
  console.log(`\nTersimpan ke ${BANK_PATH}`);
}
