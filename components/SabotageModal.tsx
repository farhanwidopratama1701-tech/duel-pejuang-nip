'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { THEME as T } from '@/lib/theme';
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
      className="absolute inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(13,13,20,0.88)', borderRadius: '16px' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <motion.div
        className="p-5 max-w-xs w-full text-center"
        style={{
          backgroundColor: T.paper,
          border: `2px solid ${T.red}`,
          borderRadius: '16px',
          boxShadow: `4px 4px 0 0 ${T.red}`,
        }}
        animate={{ x: [-4, 4, -3, 3, -1, 1, 0] }}
        transition={{ repeat: Infinity, repeatDelay: 1.6, duration: 0.36, ease: 'easeInOut' }}
      >
        <div className="flex items-center justify-center gap-2 mb-2">
          <AlertTriangle className="w-5 h-5" style={{ color: T.red }} />
          <span
            className="font-black text-sm tracking-wider"
            style={{ color: T.red, fontFamily: 'var(--font-syne)' }}
          >
            ERROR 504 · SABOTASE
          </span>
        </div>

        <h3
          className="font-black text-xl mb-1"
          style={{ color: T.ink, fontFamily: 'var(--font-syne)' }}
        >
          Server BKN Penuh!
        </h3>
        <p className="text-xs mb-4 leading-snug" style={{ color: T.muted }}>
          Lawan mengganggu koneksimu ke SSCASN. Klik Refresh untuk memulihkan!
        </p>

        {/* Progress dots */}
        <div className="flex justify-center gap-2 mb-4">
          {Array.from({ length: needed }).map((_, i) => (
            <div
              key={i}
              className="w-3.5 h-3.5 rounded-full transition-colors"
              style={{
                backgroundColor: i < clicks ? T.teal : T.line,
                border: `1.5px solid ${T.ink}`,
              }}
            />
          ))}
        </div>

        <motion.button
          onClick={handleRefresh}
          className="w-full flex items-center justify-center gap-2 text-white font-black py-3 text-sm cursor-pointer"
          style={{
            backgroundColor: T.red,
            border: `2px solid ${T.redDark}`,
            borderRadius: '12px',
            boxShadow: `3px 3px 0 0 ${T.redDark}`,
            fontFamily: 'var(--font-syne)',
          }}
          whileTap={{ x: 3, y: 3, boxShadow: '0 0 0 0' }}
        >
          <RefreshCw className="w-4 h-4" />
          REFRESH ({clicks}/{needed})
        </motion.button>

        <p className="text-[11px] font-bold mt-2.5" style={{ color: T.muted }}>
          Klik {needed - clicks}x lagi untuk lanjut
        </p>
      </motion.div>
    </motion.div>
  );
}
