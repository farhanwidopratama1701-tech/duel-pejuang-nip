'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, Swords } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { playSound } from '@/lib/soundEffects';

interface WaitingRoomProps {
  roomCode: string;
  onCancel: () => void;
}

const WAITING_NOTES = [
  'Siapkan fokus untuk soal hitungan cepat TIU!',
  'Jawab dalam < 5 detik untuk bonus Speed Damage.',
  'Gunakan skill 50:50 kalau ragu di soal TWK.',
  'Pertahankan Combo 4x untuk +50% ekstra damage.',
];

export default function WaitingRoom({ roomCode, onCancel }: WaitingRoomProps) {
  const [copied, setCopied] = useState(false);
  const [noteIdx, setNoteIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNoteIdx((i) => (i + 1) % WAITING_NOTES.length), 3200);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    playSound('click');
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(roomCode).then(() => {
      playSound('correct');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-5 bg-[#0b1120]">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm bg-[#131c31] border border-slate-700/80 rounded-3xl p-6 text-center"
      >
        {/* Radar Ring */}
        <div className="relative w-16 h-16 mx-auto mb-4 flex items-center justify-center">
          <motion.span
            className="absolute inset-0 rounded-full border-2 border-sky-400/50"
            animate={{ scale: [1, 1.45], opacity: [0.7, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
          <div className="w-14 h-14 rounded-2xl bg-sky-500 border-b-4 border-sky-700 flex items-center justify-center text-white">
            <Swords className="w-7 h-7" />
          </div>
        </div>

        <p className="text-xs font-extrabold uppercase tracking-wider text-sky-400">Matchmaking 1v1</p>
        <h2 className="font-display font-black text-2xl text-white mt-0.5">Menunggu Lawan…</h2>
        <p className="text-xs font-bold text-slate-400 mt-1 tabular-nums">
          Waktu tunggu: {mins > 0 ? `${mins}m ` : ''}{secs.toString().padStart(2, '0')}s
        </p>

        {/* Room Code Box */}
        <div className="mt-5 p-4 rounded-2xl bg-[#0b1120] border border-slate-800">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-400 mb-1">
            Kode Room
          </p>
          <p className="font-display font-black text-4xl tracking-[0.22em] text-white select-all">
            {roomCode}
          </p>
        </div>

        {/* Tip */}
        <div className="mt-4 min-h-[40px] flex items-center justify-center px-2">
          <AnimatePresence mode="wait">
            <motion.p
              key={noteIdx}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="text-xs font-semibold text-slate-400"
            >
              {WAITING_NOTES[noteIdx]}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          <motion.button
            onClick={handleCopy}
            whileTap={{ y: 4 }}
            className={`w-full py-3.5 rounded-2xl font-display font-black text-sm flex items-center justify-center gap-2 text-white border-b-4 active:border-b-0 cursor-pointer ${
              copied
                ? 'bg-emerald-500 border-emerald-700'
                : 'bg-sky-500 hover:bg-sky-400 border-sky-700'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Kode Tersalin!' : 'Salin Kode Room'}
          </motion.button>

          <button
            onClick={() => {
              playSound('click');
              onCancel();
            }}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            Batalkan
          </button>
        </div>
      </motion.div>
    </div>
  );
}
