'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { playSound } from '@/lib/soundEffects';

interface SabotageModalProps {
  onDismiss: () => void;
}

export default function SabotageModal({ onDismiss }: SabotageModalProps) {
  const [clicks, setClicks] = useState(0);
  const needed = 3;

  const handleRefresh = () => {
    playSound('click');
    const next = clicks + 1;
    setClicks(next);
    if (next >= needed) {
      playSound('correct');
      onDismiss();
    }
  };

  return (
    <motion.div
      className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-sm rounded-2xl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <motion.div
        className="bg-[#131c31] border-2 border-red-500 rounded-2xl p-5 max-w-xs w-full text-center shadow-2xl"
        animate={{ x: [-4, 4, -3, 3, -1, 1, 0] }}
        transition={{ repeat: Infinity, repeatDelay: 1.6, duration: 0.36, ease: 'easeInOut' }}
      >
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/20 text-red-400 font-display font-black text-xs mb-2">
          <AlertTriangle className="w-4 h-4" />
          ERROR 504 · SABOTASE
        </div>

        <h3 className="font-display font-black text-white text-xl mb-1">Server BKN Penuh!</h3>
        <p className="text-xs text-slate-300 mb-4 leading-snug">
          Lawan mengganggu koneksimu ke SSCASN. Tekan Refresh untuk memulihkan.
        </p>

        <div className="flex justify-center gap-2 mb-4">
          {Array.from({ length: needed }).map((_, i) => (
            <div
              key={i}
              className={`w-3.5 h-3.5 rounded-full border transition-colors ${
                i < clicks ? 'bg-emerald-400 border-emerald-300' : 'bg-slate-800 border-slate-600'
              }`}
            />
          ))}
        </div>

        <motion.button
          onClick={handleRefresh}
          whileTap={{ y: 3 }}
          className="w-full flex items-center justify-center gap-2 bg-red-500 hover:bg-red-400 text-white font-display font-black py-3 text-sm rounded-xl border-b-4 border-red-700 active:border-b-0 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          REFRESH ({clicks}/{needed})
        </motion.button>
      </motion.div>
    </motion.div>
  );
}
