'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { playSound } from '@/lib/soundEffects';
import { THEME as T } from '@/lib/theme';

interface WaitingRoomProps {
  roomCode: string;
  onCancel: () => void;
}

const WAITING_NOTES = [
  'Mempersiapkan paket soal SKD...',
  'Menyeimbangkan status formasi...',
  'Membuka ruang duel 1v1...',
  'Siapkan fokus untuk soal hitungan cepat...',
  'Jawab di atas 12 detik sisa untuk bonus speed...',
];

export default function WaitingRoom({ roomCode, onCancel }: WaitingRoomProps) {
  const [copied, setCopied] = useState(false);
  const [noteIdx, setNoteIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(Date.now());

  useEffect(() => {
    const t = setInterval(() => {
      setNoteIdx((i) => (i + 1) % WAITING_NOTES.length);
    }, 3000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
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
    <div
      className="min-h-screen flex flex-col items-center justify-center p-5 relative"
      style={{ backgroundColor: '#1a2d5c' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="w-full max-w-xl bg-white p-6"
        style={{
          border: `2px solid ${T.ink}`,
          borderRadius: '20px',
          boxShadow: `5px 5px 0 0 ${T.ink}`,
        }}
      >
        {/* Status header strip */}
        <div
          className="flex items-center justify-between pb-3 mb-5"
          style={{ borderBottom: `1.5px solid ${T.line}` }}
        >
          <div className="flex items-center gap-2">
            <motion.span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: T.red }}
              animate={{ opacity: [1, 0.25, 1] }}
              transition={{ duration: 1.1, repeat: Infinity }}
            />
            <span
              className="text-xs font-black uppercase tracking-[0.16em]"
              style={{ color: T.ink, fontFamily: 'var(--font-syne)' }}
            >
              Menunggu Lawan
            </span>
          </div>
          <span
            className="text-xs font-black tabular-nums px-2 py-0.5 rounded-md"
            style={{ backgroundColor: T.paper, color: T.muted, fontFamily: 'var(--font-syne)' }}
          >
            {mins > 0 ? `${mins}m ` : ''}{secs.toString().padStart(2, '0')}s
          </span>
        </div>

        {/* Big Room Code Ticket */}
        <div
          className="p-5 mb-4 text-center relative"
          style={{
            backgroundColor: T.ink,
            borderRadius: '14px',
          }}
        >
          <p
            className="text-[11px] font-bold uppercase tracking-[0.22em] mb-1"
            style={{ color: T.amber, fontFamily: 'var(--font-syne)' }}
          >
            KODE ROOM
          </p>
          <p
            className="text-5xl font-black tracking-[0.22em] text-white leading-none py-1 select-all"
            style={{ fontFamily: 'var(--font-syne)' }}
          >
            {roomCode}
          </p>
          <p className="text-xs mt-2" style={{ color: T.arenaMuted }}>
            Bagikan kode ini ke lawan mainmu
          </p>
        </div>

        {/* Rotating tip box */}
        <div
          className="px-3.5 py-2.5 mb-5 min-h-[46px] flex items-center justify-center text-center"
          style={{
            backgroundColor: T.paper,
            border: `1.5px solid ${T.line}`,
            borderRadius: '10px',
          }}
        >
          <AnimatePresence mode="wait">
            <motion.p
              key={noteIdx}
              className="text-xs font-bold"
              style={{ color: T.muted }}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25 }}
            >
              {WAITING_NOTES[noteIdx]}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Copy Code Button */}
        <motion.button
          onClick={handleCopy}
          className="w-full flex items-center justify-center gap-2 py-3.5 font-black text-sm text-white mb-2.5 cursor-pointer"
          style={{
            backgroundColor: copied ? T.teal : T.red,
            border: `2px solid ${copied ? T.tealDark : T.redDark}`,
            borderRadius: '16px',
            boxShadow: `4px 4px 0 0 ${copied ? T.tealDark : T.redDark}`,
            fontFamily: 'var(--font-syne)',
          }}
          whileTap={{ x: 4, y: 4, boxShadow: '0 0 0 0' }}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'KODE TERSALIN' : 'SALIN KODE ROOM'}
        </motion.button>

        {/* Cancel */}
        <button
          onClick={() => {
            playSound('click');
            onCancel();
          }}
          className="w-full py-2.5 font-bold text-xs transition-opacity hover:opacity-75 cursor-pointer"
          style={{
            color: T.muted,
            border: `1.5px solid ${T.line}`,
            borderRadius: '12px',
          }}
        >
          Batalkan & Kembali
        </button>
      </motion.div>
    </div>
  );
}
