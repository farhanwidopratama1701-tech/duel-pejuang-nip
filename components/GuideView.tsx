'use client';

import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';

interface GuideViewProps {
  onBack: () => void;
}

const sections = [
  {
    title: '🎮 Cara Main',
    color: 'bg-indigo-50 border-indigo-200',
    items: [
      'Jawab soal SKD (TWK, TIU, TKP) untuk memberikan damage ke HP lawan.',
      'Setiap soal diberi waktu 20 detik — jika habis, soal dilewati otomatis.',
      'Pemain dengan HP tersisa terbanyak di akhir memenangkan duel.',
      'HP lawan menyentuh 0 → kamu langsung menang!',
    ],
  },
  {
    title: '💥 Sistem Damage',
    color: 'bg-orange-50 border-orange-200',
    items: [
      'TWK & TIU benar → 20 damage ke lawan.',
      'TWK & TIU salah → kamu kena Stun 3 detik (tidak bisa jawab).',
      'TKP skor 5 → Critical Hit! 25 damage.',
      'TKP skor 3–4 → 15 damage.',
      'TKP skor 1–2 → 5 damage.',
    ],
  },
  {
    title: '🎖️ Formasi (Role)',
    color: 'bg-emerald-50 border-emerald-200',
    items: [
      '⚡ Cumlaude (Burst) — +5 damage ekstra jika jawab benar < 5 detik.',
      '🛡️ Umum (Tank) — HP awal 120, durasi stun hanya 1.5 detik.',
      '💚 Putra/Putri Daerah (Support) — +8 HP tiap jawab TKP skor 5.',
    ],
  },
  {
    title: '⚡ Sistem Skill & Energi',
    color: 'bg-yellow-50 border-yellow-200',
    items: [
      'Jawab benar (atau TKP skor ≥ 4) → dapat +1 Energi (maks 4).',
      '✂️ Skill 1 "Coret 2 Opsi" (1⚡) — Sembunyikan 2 pilihan terburuk.',
      '🌐 Skill 2 "Server Sibuk" (2⚡) — Lawan kena popup Error BKN, harus klik Refresh 3×.',
      '⭐ Ultimate "Jalur Orang Dalam" (4⚡) — Auto jawab benar, 2× damage, +15 HP, skip soal.',
    ],
  },
  {
    title: '🏆 Sistem Rank',
    color: 'bg-purple-50 border-purple-200',
    items: [
      'Menang → +25 Poin SKD.',
      'Win Streak ≥ 3 → Bonus x2 menjadi +50 Poin SKD! 🔥',
      'Kalah → -15 Poin SKD (minimal 0, tidak minus).',
      'Mode Latihan vs Bot tidak mengubah poin rank.',
      '🪨 Honorer K2 (0–99) → 🥉 CPNS Magang → 🥈 Pelaksana → 💎 Analis → 💜 Kasi → 🏆 Eselon I',
    ],
  },
  {
    title: '🌐 Mode Multiplayer',
    color: 'bg-sky-50 border-sky-200',
    items: [
      '"Buat Room" → Kamu dapat kode 4 karakter (mis: NIP8), bagikan ke teman.',
      '"Gabung Room" → Masukkan kode teman untuk masuk duel.',
      'Butuh konfigurasi Supabase di .env.local untuk mode online.',
      'Mode Latihan vs Bot selalu tersedia tanpa Supabase.',
    ],
  },
];

export default function GuideView({ onBack }: GuideViewProps) {
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b-2 border-slate-900 shadow-[0_3px_0px_0px_#0f172a]">
        <div className="flex items-center gap-3 px-4 py-3 max-w-sm mx-auto">
          <motion.button
            onClick={onBack}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-slate-100 flex items-center justify-center shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-0.5 active:shadow-none transition-all"
            whileTap={{ scale: 0.9 }}
          >
            <ArrowLeft className="w-5 h-5 text-slate-900" />
          </motion.button>
          <h1 className="font-black text-slate-900 text-xl" style={{ fontFamily: 'var(--font-syne)' }}>📖 Panduan Main</h1>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-sm mx-auto px-4 py-5 flex flex-col gap-4">
        {sections.map((sec, si) => (
          <motion.div
            key={si}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: si * 0.07, type: 'spring', stiffness: 240, damping: 22 }}
            className={`rounded-2xl border-2 border-slate-200 p-4 ${sec.color}`}
          >
            <h2 className="font-black text-slate-900 text-base mb-3">{sec.title}</h2>
            <ul className="flex flex-col gap-2">
              {sec.items.map((item, ii) => (
                <li key={ii} className="flex items-start gap-2 text-sm text-slate-700 font-semibold">
                  <span className="text-slate-400 font-black mt-0.5 flex-shrink-0">▸</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        ))}

        {/* CTA */}
        <motion.button
          onClick={onBack}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="w-full py-4 bg-indigo-500 hover:bg-indigo-600 text-white font-black text-lg rounded-2xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all mt-2"
          whileTap={{ y: 4 }}
        >
          Siap Bertanding! ⚔️
        </motion.button>
      </div>
    </div>
  );
}
