'use client';

import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { THEME as T } from '@/lib/theme';
import { playSound } from '@/lib/soundEffects';

interface GuideViewProps {
  onBack: () => void;
}

const SECTIONS = [
  {
    num: '01',
    title: 'Cara Main & Aturan Duel',
    accent: T.ink,
    items: [
      'Jawab 20 soal SKD (TWK, TIU, TKP) untuk menguras HP lawan.',
      'Waktu tiap soal 20 detik — jika habis, combo reset dan soal dilewati.',
      'HP lawan 0 duluan → langsung menang! Jika seri di soal ke-20, masuk Sudden Death (hingga 5 soal penentuan).',
    ],
  },
  {
    num: '02',
    title: 'Damage, Speed & Final Clash',
    accent: T.red,
    items: [
      'TWK/TIU benar → 20 base damage (+5/+8 bonus jika jawab dalam < 5 detik). Salah → kena Stun!',
      'TKP skor 5 → 25 damage (Critical), skor 3–4 → 15, skor 1–2 → 5.',
      'Combo 2x (+25% DMG) dan Combo 4x+ (+50% DMG).',
      'Final Clash aktif otomatis saat HP salah satu ≤ 30% → semua serangan +50% damage!',
    ],
  },
  {
    num: '03',
    title: 'Formasi (Role)',
    accent: T.teal,
    items: [
      'Cumlaude (ATK+) — +8 speed bonus jika jawab benar < 5 detik.',
      'Umum (BAL) — HP awal 120, durasi stun salah cuma 1.5 detik.',
      'Putra/Putri Daerah (HEAL) — +8 HP tiap jawab TKP skor 5.',
    ],
  },
  {
    num: '04',
    title: 'Skill & Energi',
    accent: T.amberDark,
    items: [
      'Jawab benar / TKP skor ≥ 4 → +1 Energi (maks 4).',
      '50:50 Coret 2 (1 EN) — Hilangkan 2 opsi terburuk secara acak.',
      'LAG Server Sibuk (2 EN) — Di 1v1 bikin lawan harus klik Refresh 3x; di mode Bot menunda serangan Bot +4.5 detik.',
      'ULT Jalur Dalam (4 EN) — Instant 40 damage (55 saat Final Clash) + 15 HP + skip soal.',
    ],
  },
  {
    num: '05',
    title: 'Mode Bot & Rank Poin',
    accent: T.ink,
    items: [
      'Pilih level Bot: Magang (+10 RP), PNS (+18 RP), atau Eselon (+30 RP).',
      'Duel 1v1 Online: Menang +25 RP (Win Streak ≥ 3 → +50 RP), Kalah -15 RP.',
      'Buat Room dapat kode 4 huruf (mis: NIP8) untuk duel real-time bersama teman.',
    ],
  },
];

export default function GuideView({ onBack }: GuideViewProps) {
  return (
    <div
      className="min-h-screen md:min-h-[calc(100vh-3rem)] md:rounded-3xl p-5 flex flex-col items-center"
      style={{ backgroundColor: T.paper }}
    >
      {/* Header */}
      <div
        className="w-full max-w-sm flex items-center gap-3 pb-4 mb-5"
        style={{ borderBottom: `1.5px solid ${T.line}` }}
      >
        <motion.button
          onClick={() => {
            playSound('click');
            onBack();
          }}
          aria-label="Kembali"
          className="w-9 h-9 rounded-xl border-2 bg-white flex items-center justify-center cursor-pointer"
          style={{ borderColor: T.ink, boxShadow: `2px 2px 0 0 ${T.ink}` }}
          whileTap={{ x: 2, y: 2, boxShadow: '0 0 0 0' }}
        >
          <ArrowLeft className="w-4 h-4" style={{ color: T.ink }} />
        </motion.button>
        <div>
          <p
            className="text-[11px] font-bold uppercase tracking-[0.18em]"
            style={{ color: T.muted, fontFamily: 'var(--font-syne)' }}
          >
            Manual Pertempuran
          </p>
          <h1
            className="text-xl font-black leading-none"
            style={{ color: T.ink, fontFamily: 'var(--font-syne)', letterSpacing: '-0.02em' }}
          >
            PANDUAN MAIN
          </h1>
        </div>
      </div>

      {/* Sections */}
      <div className="w-full max-w-sm flex flex-col gap-3">
        {SECTIONS.map((sec, si) => (
          <motion.div
            key={sec.num}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: si * 0.05, duration: 0.25 }}
            className="bg-white p-4"
            style={{
              border: `2px solid ${T.ink}`,
              borderRadius: '14px',
              boxShadow: `3px 3px 0 0 ${T.ink}`,
            }}
          >
            <div className="flex items-center gap-2 mb-2.5">
              <span
                className="text-[10px] font-black px-2 py-0.5 rounded text-white"
                style={{ backgroundColor: sec.accent, fontFamily: 'var(--font-syne)' }}
              >
                {sec.num}
              </span>
              <h2
                className="font-black text-sm"
                style={{ color: T.ink, fontFamily: 'var(--font-syne)' }}
              >
                {sec.title}
              </h2>
            </div>
            <ul className="flex flex-col gap-1.5">
              {sec.items.map((item, ii) => (
                <li key={ii} className="flex items-start gap-2 text-xs font-semibold leading-relaxed" style={{ color: T.muted }}>
                  <span className="font-black mt-0.5 flex-shrink-0" style={{ color: sec.accent }}>—</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        ))}

        {/* CTA */}
        <motion.button
          onClick={() => {
            playSound('click');
            onBack();
          }}
          className="w-full py-4 text-white font-black text-base mt-2 cursor-pointer"
          style={{
            backgroundColor: T.red,
            border: `2px solid ${T.redDark}`,
            borderRadius: '20px',
            boxShadow: `4px 4px 0 0 ${T.redDark}`,
            fontFamily: 'var(--font-syne)',
          }}
          whileTap={{ x: 4, y: 4, boxShadow: '0 0 0 0' }}
        >
          SIAP BERTANDING →
        </motion.button>
      </div>
    </div>
  );
}
