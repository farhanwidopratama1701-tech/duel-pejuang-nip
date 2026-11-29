'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface SabotageModalProps {
  onDismiss: () => void;
}

export default function SabotageModal({ onDismiss }: SabotageModalProps) {
  const [clicks, setClicks] = useState(0);
  const needed = 3;

  const handleRefresh = () => {
    const next = clicks + 1;
    setClicks(next);
    if (next >= needed) {
      onDismiss();
    }
  };

  return (
    <motion.div
      className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/90 rounded-2xl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <motion.div
        className="bg-slate-800 border-2 border-red-500 rounded-2xl p-6 max-w-xs w-full text-center shadow-[6px_6px_0px_0px_#ef4444]"
        animate={{ x: [-4, 4, -3, 3, -1, 1, 0] }}
        transition={{ repeat: Infinity, repeatDelay: 1.8, duration: 0.4, ease: 'easeInOut' }}
      >
        {/* Error header */}
        <div className="flex items-center justify-center gap-2 mb-3">
          <AlertTriangle className="text-red-400 w-6 h-6" />
          <span className="text-red-400 font-black text-lg">ERROR 504</span>
        </div>

        <h3 className="text-white font-black text-xl mb-1">Server BKN Penuh!</h3>
        <p className="text-slate-300 text-sm mb-4">
          Koneksi ke SSCASN terputus. Terlalu banyak pejuang NIP online sekarang. Silakan refresh halaman.
        </p>

        {/* Refresh progress */}
        <div className="flex justify-center gap-2 mb-4">
          {Array.from({ length: needed }).map((_, i) => (
            <div
              key={i}
              className={`w-3 h-3 rounded-full border-2 border-slate-500 transition-colors ${
                i < clicks ? 'bg-green-400 border-green-400' : 'bg-slate-700'
              }`}
            />
          ))}
        </div>

        <button
          onClick={handleRefresh}
          className="w-full flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white font-black py-3 rounded-xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
        >
          <RefreshCw className="w-4 h-4" />
          🔄 Refresh ({clicks}/{needed})
        </button>

        <p className="text-slate-500 text-xs mt-2">
          Klik {needed - clicks}x lagi untuk melanjutkan
        </p>
      </motion.div>
    </motion.div>
  );
}
