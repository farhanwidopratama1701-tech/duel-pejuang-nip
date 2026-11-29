'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { playSound } from '@/lib/soundEffects';

interface WaitingRoomProps {
  roomCode: string;
  onCancel: () => void;
}

// Pixel-art style battle quotes while waiting
const BATTLE_QUOTES = [
  '⚔️ Mempersiapkan pertempuran...',
  '📋 Menyusun soal-soal mematikan...',
  '🎯 Mengasah strategi duel...',
  '🛡️ Memperkuat formasi...',
  '⚡ Mengisi energi tempur...',
  '🔥 Memanaskan mesin SKD...',
  '📚 Memanggil soal TWK level MAX...',
  '🤖 Bot BKN siap tempur!',
];

// Pixel "animation frames" for waiting character
const IDLE_FRAMES = ['🧑‍💼', '🧑‍💼', '💼', '📋', '📋', '📚', '📚', '🧑‍💼'];

export default function WaitingRoom({ roomCode, onCancel }: WaitingRoomProps) {
  const [copied, setCopied] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const [dotCount, setDotCount] = useState(1);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(Date.now());

  // Rotate quotes
  useEffect(() => {
    const t = setInterval(() => {
      setQuoteIdx((i) => (i + 1) % BATTLE_QUOTES.length);
    }, 2800);
    return () => clearInterval(t);
  }, []);

  // Animate character frames
  useEffect(() => {
    const t = setInterval(() => {
      setFrameIdx((i) => (i + 1) % IDLE_FRAMES.length);
    }, 350);
    return () => clearInterval(t);
  }, []);

  // Animated dots
  useEffect(() => {
    const t = setInterval(() => setDotCount((d) => (d % 3) + 1), 500);
    return () => clearInterval(t);
  }, []);

  // Elapsed timer
  useEffect(() => {
    const t = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // Sound on mount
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
  const dots = '.'.repeat(dotCount);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Pixel grid background */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(99,102,241,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.4) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      {/* Scanline overlay */}
      <div
        className="absolute inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.5) 2px, rgba(0,0,0,0.5) 4px)',
        }}
      />

      {/* Floating battle icons */}
      {['⚔️', '🛡️', '⚡', '🎯', '📋', '🔥'].map((emoji, i) => (
        <motion.div
          key={i}
          className="absolute text-2xl opacity-20 pointer-events-none select-none"
          style={{
            left: `${10 + i * 15}%`,
            top: `${15 + (i % 3) * 25}%`,
          }}
          animate={{
            y: [0, -18, 0],
            rotate: [0, i % 2 === 0 ? 15 : -15, 0],
          }}
          transition={{
            duration: 2.5 + i * 0.4,
            repeat: Infinity,
            delay: i * 0.3,
          }}
        >
          {emoji}
        </motion.div>
      ))}

      <motion.div
        initial={{ scale: 0.85, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="relative z-10 w-full max-w-sm"
      >
        {/* Arcade-style title bar */}
        <div className="bg-indigo-600 border-2 border-indigo-400 border-b-0 rounded-t-2xl px-4 py-2 flex items-center justify-between">
          <span className="text-indigo-200 text-xs font-black tracking-widest uppercase">DUEL PEJUANG NIP</span>
          <div className="flex gap-1">
            {['bg-red-500', 'bg-yellow-400', 'bg-emerald-400'].map((c, i) => (
              <div key={i} className={`w-2.5 h-2.5 rounded-full ${c}`} />
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border-2 border-indigo-500 border-t-0 rounded-b-2xl p-6 shadow-[0_0_30px_rgba(99,102,241,0.4)]">
          {/* Character animation */}
          <div className="text-center mb-4">
            <motion.div
              className="text-6xl mb-2 inline-block"
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
            >
              {IDLE_FRAMES[frameIdx]}
            </motion.div>
            <div className="flex items-center justify-center gap-1.5 mb-1">
              <motion.div className="w-2 h-2 bg-emerald-400 rounded-full" animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 0.8, repeat: Infinity }} />
              <p className="text-emerald-400 font-black text-sm">ONLINE • SIAP TEMPUR</p>
            </div>
          </div>

          {/* Status text */}
          <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 mb-4 text-center min-h-[52px] flex items-center justify-center">
            <AnimatePresence mode="wait">
              <motion.p
                key={quoteIdx}
                className="text-slate-300 font-bold text-sm"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
              >
                {BATTLE_QUOTES[quoteIdx]}{dots}
              </motion.p>
            </AnimatePresence>
          </div>

          {/* Elapsed time */}
          <div className="text-center mb-4">
            <span className="text-slate-500 text-xs font-bold">⏱ Mencari lawan: </span>
            <span className="text-indigo-400 font-black text-xs tabular-nums">
              {mins > 0 ? `${mins}m ` : ''}{secs.toString().padStart(2, '0')}s
            </span>
          </div>

          {/* Room code — big pixel display */}
          <div className="bg-black border-2 border-indigo-500 rounded-xl p-4 mb-4 shadow-[inset_0_0_15px_rgba(99,102,241,0.3)]">
            <p className="text-indigo-400 text-xs font-black tracking-[0.3em] text-center mb-2 uppercase">
              ▶ KODE ROOM ◀
            </p>
            <motion.p
              className="text-5xl font-black tracking-[0.25em] text-center"
              style={{
                fontFamily: 'monospace',
                color: '#a5f3fc',
                textShadow: '0 0 10px rgba(165,243,252,0.6), 0 0 20px rgba(165,243,252,0.3)',
              }}
              animate={{ opacity: [1, 0.85, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              {roomCode}
            </motion.p>
          </div>

          {/* Copy button */}
          <motion.button
            onClick={handleCopy}
            className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 font-black text-sm transition-all mb-3 ${
              copied
                ? 'bg-emerald-500 border-emerald-400 text-white shadow-[0_4px_0_0_#059669]'
                : 'bg-indigo-600 border-indigo-400 text-white shadow-[0_4px_0_0_#3730a3] hover:bg-indigo-500'
            } active:translate-y-[4px] active:shadow-none`}
            whileTap={{ scale: 0.97 }}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? '✓ TERSALIN!' : '📋 SALIN KODE'}
          </motion.button>

          <button
            onClick={onCancel}
            className="w-full py-2.5 rounded-xl border-2 border-slate-600 font-bold text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-all"
          >
            Batalkan
          </button>
        </div>
      </motion.div>
    </div>
  );
}
