'use client';

import { motion } from 'framer-motion';
import { ArrowLeft, Swords, Flame, Shield, Zap, Trophy } from 'lucide-react';
import { playSound } from '@/lib/soundEffects';

interface GuideViewProps {
  onBack: () => void;
}

const SECTIONS = [
  {
    icon: Swords,
    color: 'text-emerald-400',
    title: 'Cara Main & Aturan Duel',
    items: [
      'Jawab 20 soal SKD (TWK, TIU, TKP) untuk menguras HP lawan.',
      'Waktu tiap soal 20 detik — jika habis, combo reset dan soal dilewati.',
      'HP lawan 0 duluan langsung menang! Jika seri di soal ke-20, masuk Sudden Death (hingga 5 soal penentuan).',
    ],
  },
  {
    icon: Flame,
    color: 'text-rose-400',
    title: 'Damage, Speed & Final Clash',
    items: [
      'TWK/TIU benar → 20 base damage (+5/+8 bonus jika jawab dalam < 5 detik). Salah → kena Stun!',
      'TKP skor 5 → 25 damage (Critical), skor 3–4 → 15, skor 1–2 → 5.',
      'Combo 2x (+25% DMG) dan Combo 4x+ (+50% DMG).',
      'Final Clash aktif otomatis saat HP salah satu ≤ 30% → semua serangan +50% damage!',
    ],
  },
  {
    icon: Shield,
    color: 'text-sky-400',
    title: 'Formasi (Role)',
    items: [
      'Cumlaude (Burst) — +8 speed bonus jika jawab benar < 5 detik.',
      'Umum (Tank) — HP awal 120, durasi stun salah cuma 1.5 detik.',
      'Putra/Putri Daerah (Support) — +8 HP tiap jawab TKP skor 5.',
    ],
  },
  {
    icon: Zap,
    color: 'text-amber-400',
    title: 'Skill & Energi',
    items: [
      'Jawab benar / TKP skor ≥ 4 → +1 Energi (maks 4).',
      'Coret 2 (1 Energi) — Hilangkan 2 opsi terburuk secara acak.',
      'Skill 2 Unik Role (2 Energi) — Sabotase lawan sekaligus efek role: Cumlaude (+15 DMG instan), Umum (+18 HP), Daerah (+22 HP tim).',
      'Jalur Dalam (4 Energi) — Instant 40 damage (55 saat Final Clash) + 15 HP + skip soal.',
    ],
  },
  {
    icon: Trophy,
    color: 'text-violet-400',
    title: 'Mode Mabar (1v1, 2v2, 3v3) & Rank',
    items: [
      'Pilih mode 1v1 (Duel), 2v2 (Duo), atau 3v3 (Trio) — bisa buat Room Mabar atau latihan bareng Bot!',
      'Di Room Mabar, pemain bisa pindah tim (Tim A vs Tim B), dan Host bisa isi slot kosong pakai Bot.',
      'Bot BKN: Magang (+10 RP), PNS (+18 RP), atau Eselon (+30 RP).',
      'Mabar Online: Menang +25 RP (Win Streak ≥ 3 → +50 RP), Kalah -15 RP.',
    ],
  },
];

export default function GuideView({ onBack }: GuideViewProps) {
  return (
    <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 flex flex-col gap-4 p-4 pb-6 md:p-5 bg-[#0b1120] md:bg-[#11192c] md:rounded-3xl md:border md:border-slate-800">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            playSound('click');
            onBack();
          }}
          aria-label="Kembali"
          className="w-11 h-11 rounded-xl bg-[#18233d] border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer flex-shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="font-display font-black text-lg text-white leading-none">Panduan Main</h1>
          <p className="text-[11px] font-bold text-slate-400 mt-0.5">Mekanik, role, dan skill arena</p>
        </div>
      </div>

      {/* Sections */}
      <div className="flex flex-col gap-3">
        {SECTIONS.map((sec, si) => {
          const Icon = sec.icon;
          return (
            <motion.div
              key={sec.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: si * 0.04, duration: 0.25 }}
              className="bg-[#131c31] border border-slate-800 rounded-2xl p-4"
            >
              <div className="flex items-center gap-2 mb-2.5">
                <Icon className={`w-4 h-4 ${sec.color} flex-shrink-0`} />
                <h2 className="font-display font-extrabold text-sm text-white">{sec.title}</h2>
              </div>
              <ul className="flex flex-col gap-1.5">
                {sec.items.map((item, ii) => (
                  <li key={ii} className="flex items-start gap-2 text-xs font-semibold text-slate-300 leading-relaxed">
                    <span className={`font-black mt-0.5 flex-shrink-0 ${sec.color}`}>•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          );
        })}

        <motion.button
          onClick={() => {
            playSound('click');
            onBack();
          }}
          whileTap={{ y: 4 }}
          className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 border-b-[5px] border-emerald-700 active:border-b-0 rounded-2xl text-white font-display font-black text-base mt-1 cursor-pointer"
        >
          SIAP BERTANDING
        </motion.button>
      </div>
    </div>
  );
}
