#!/usr/bin/env node
/**
 * Normalizes legacy TKP items in data/questions.json that have duplicate option scores
 * (e.g. 1,1,2,2,5) into unique BKN-standard [5, 4, 3, 2, 1] scores and updates their
 * Analisis Opsi section consistently.
 */
import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve(process.cwd(), 'data', 'questions.json');
const KEYS = ['A', 'B', 'C', 'D', 'E'];

function extractOptionReasons(pembahasan) {
  const reasons = {};
  const lines = String(pembahasan || '').split('\n');
  for (const line of lines) {
    const m = /^•\s*Skor\s+\d+\s+—\s+Opsi\s+([A-E])\s*\(".*?"\):\s*(.+)$/i.exec(line.trim());
    if (m) {
      reasons[m[1].toUpperCase()] = m[2].trim();
    }
  }
  return reasons;
}

function heuristicConstructiveness(optionText, existingReason = '') {
  const txt = `${optionText} ${existingReason}`.toLowerCase();
  let score = 0;

  // High positive / cautious ASN behaviors
  if (/(menolak|tolak|lapor|ingatkan|nasihat|edukasi|klarifikasi|verifikasi|cari tahu|prosedur|resmi|kode etik|transparan|jujur|bertanggung jawab|konsultasi|diskusi|solusi|evaluasi|bantu|koreksi)/.test(txt)) {
    score += 35;
  }
  if (/(dengan sopan|jalur resmi|pihak berwenang|secara pribadi|berkala)/.test(txt)) {
    score += 15;
  }
  if (/(tidak tegas|langsung eskalasi|kurang komunikatif|tanpa bicara|belum menyeluruh|terpaku)/.test(txt)) {
    score += 10;
  }

  // Passive / undecided middle behaviors
  if (/(diam|abaikan|biarkan|membiarkan|menunggu|tunggu|mengalihkan|keluar|menghindar|pertimbang|ragu|netral|serahkan)/.test(txt)) {
    score += 5;
  }

  // Harmful / rule-breaking / destructive behaviors
  if (/(terima|menerima|ikut|menyukai|suka|membagikan|sebarkan|menyebarkan|serang|menyerang|bohong|berbohong|palsu|karang|mengarang|sembunyi|menyembunyikan|hapus bukti|salahkan|menyalahkan|nego|imbalan|mark-?up|anggaran|mengambil|memanfaatkan|melanggar|berbahaya|negatif|mendukung|berlebihan)/.test(txt)) {
    score -= 45;
  }
  if (/(minta bagian|menguntungkan diri|syarat|suap|korupsi|kekerasan)/.test(txt)) {
    score -= 25;
  }

  return score;
}

function bandReason(score, optText, existingReason) {
  if (score === 5) {
    return (
      existingReason ||
      'Langkah paling matang & lengkap: langsung menyelesaikan inti masalah secara profesional, solutif, dan sesuai aturan ASN.'
    );
  }

  // If original reason already describes a valid distinction (and doesn't mislabel a passive option as 1)
  if (existingReason && !/Sangat berisiko/i.test(existingReason) && score >= 3) {
    return existingReason;
  }

  if (score === 4) {
    return `Langkah baik kedua (${optText.toLowerCase()}) — sudah menunjukkan niat positif atau menjaga aturan, namun dampak/komunikasinya belum selengkap opsi skor 5.`;
  }
  if (score === 3) {
    return 'Sikap netral/kompromi: aman agar masalah tidak meluas, tetapi belum aktif menghadirkan solusi tuntas.';
  }
  if (score === 2) {
    return 'Kurang tepat: cenderung pasif, ragu-ragu, atau membiarkan persoalan berlarut tanpa penyelesaian nyata.';
  }
  return 'Skor terendah: tindakan kontra-produktif, menghambat solusi, atau bertentangan dengan kode etik serta integritas ASN.';
}

function main() {
  const questions = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  let fixedCount = 0;

  for (const q of questions) {
    if (q.kategori !== 'TKP' || !q.tkpScores) continue;
    const vals = KEYS.map((k) => q.tkpScores[k]);
    const sortedSig = [...vals].sort((a, b) => a - b).join(',');
    if (sortedSig === '1,2,3,4,5') continue;

    // Preserve the exact 5-point key
    const sortedByOrig = [...KEYS].sort((a, b) => q.tkpScores[b] - q.tkpScores[a]);
    const bestKey = sortedByOrig[0];
    const reasons = extractOptionReasons(q.pembahasan);

    const others = KEYS.filter((k) => k !== bestKey).map((k) => ({
      key: k,
      orig: q.tkpScores[k],
      heur: heuristicConstructiveness(q.pilihan[k], reasons[k] || ''),
    }));

    others.sort((a, b) => {
      if (b.orig !== a.orig) return b.orig - a.orig;
      if (b.heur !== a.heur) return b.heur - a.heur;
      return a.key.localeCompare(b.key);
    });

    const newScores = { [bestKey]: 5 };
    const remainingBands = [4, 3, 2, 1];
    others.forEach((item, idx) => {
      newScores[item.key] = remainingBands[idx];
    });
    q.tkpScores = {
      A: newScores.A,
      B: newScores.B,
      C: newScores.C,
      D: newScores.D,
      E: newScores.E,
    };

    // Rebuild Analisis Opsi cleanly without stale disclaimer
    const idxAnalisis = q.pembahasan.indexOf('Analisis Opsi:');
    const prefix = idxAnalisis >= 0 ? q.pembahasan.slice(0, idxAnalisis).trimEnd() : q.pembahasan.trimEnd();
    const rankedKeys = [...KEYS].sort((a, b) => q.tkpScores[b] - q.tkpScores[a]);
    const bulletLines = rankedKeys.map((k) => {
      const sc = q.tkpScores[k];
      return `• Skor ${sc} — Opsi ${k} ("${q.pilihan[k]}"): ${bandReason(sc, q.pilihan[k], reasons[k])}`;
    });
    q.pembahasan =
      `${prefix}\n\nAnalisis Opsi:\n${bulletLines.join('\n')}\n\n` +
      `Tips Anti Ketipu: Urutkan dampak setiap opsi dari 5 sampai 1 — pilih tindakan yang paling proaktif, berintegritas, dan memberi solusi nyata sesuai SOP.`;
    fixedCount += 1;
  }

  fs.writeFileSync(DATA_PATH, `${JSON.stringify(questions, null, 2)}\n`, 'utf8');
  console.log(`[DONE] Normalized ${fixedCount} TKP items to unique [5,4,3,2,1] scores.`);
}

main();
