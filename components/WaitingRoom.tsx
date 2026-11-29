'use client';

import { motion } from 'framer-motion';
import { Copy, Check, Loader2 } from 'lucide-react';
import { useState } from 'react';

interface WaitingRoomProps {
  roomCode: string;
  onCancel: () => void;
}

export default function WaitingRoom({ roomCode, onCancel }: WaitingRoomProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(roomCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-100 to-sky-100 flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_0px_#0f172a] p-8 max-w-sm w-full text-center"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
          className="inline-block mb-4"
        >
          <Loader2 className="w-12 h-12 text-indigo-500" />
        </motion.div>

        <h2 className="text-2xl font-black text-slate-900 mb-2">Menunggu Lawan...</h2>
        <p className="text-slate-600 text-sm mb-6">Bagikan kode ini ke temanmu</p>

        {/* Room code */}
        <div className="bg-indigo-50 rounded-2xl border-2 border-indigo-300 p-4 mb-6">
          <p className="text-xs font-bold text-slate-500 mb-1">KODE ROOM</p>
          <p className="text-5xl font-black text-indigo-600 tracking-widest">{roomCode}</p>
        </div>

        <button
          onClick={handleCopy}
          className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-slate-900 font-black transition-all mb-3 shadow-[3px_3px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none ${
            copied ? 'bg-emerald-400 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
          }`}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Tersalin!' : 'Salin Kode'}
        </button>

        <button
          onClick={onCancel}
          className="w-full py-3 rounded-xl border-2 border-slate-300 font-bold text-slate-500 hover:bg-slate-50 transition-all"
        >
          Batalkan
        </button>
      </motion.div>
    </div>
  );
}
