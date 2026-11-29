'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Formasi } from '@/lib/types';
import { FORMASI_INFO } from '@/lib/types';

interface DamageFloat {
  id: number;
  value: number;
  isHeal: boolean;
}

interface HpBarProps {
  hp: number;
  maxHp: number;
  label: string;
  formasi: Formasi;
  isEnemy?: boolean;
  deviceType?: 'mobile' | 'desktop';
}

export default function HpBar({ hp, maxHp, label, formasi, isEnemy = false, deviceType }: HpBarProps) {
  const [floats, setFloats]     = useState<DamageFloat[]>([]);
  const [isShaking, setIsShaking] = useState(false);
  const prevHp  = useRef(hp);
  const floatId = useRef(0);

  const pct        = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const isCritical = pct <= 20;
  const hpColor    = pct > 60 ? 'bg-emerald-500' : pct > 30 ? 'bg-yellow-500' : 'bg-red-500';
  const formasiInfo = FORMASI_INFO[formasi];
  const initials    = label.slice(0, 2).toUpperCase();

  useEffect(() => {
    if (prevHp.current === hp) return;
    const diff = hp - prevHp.current;

    if (diff < 0) {
      // Damage — shake
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 350);
    }

    // Floating number
    floatId.current++;
    const newFloat: DamageFloat = { id: floatId.current, value: Math.abs(diff), isHeal: diff > 0 };
    setFloats((prev) => [...prev, newFloat]);
    setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== newFloat.id)), 1100);

    prevHp.current = hp;
  }, [hp]);

  return (
    <div className={`flex flex-col gap-1 flex-1 ${isEnemy ? 'items-end' : 'items-start'}`}>

      {/* ── Player info ── */}
      <div className={`flex items-center gap-2 ${isEnemy ? 'flex-row-reverse' : 'flex-row'}`}>
        {/* Avatar + online dot */}
        <div className="relative flex-shrink-0">
          <div className="w-9 h-9 rounded-xl border-2 border-slate-900 bg-indigo-400 shadow-[2px_2px_0px_0px_#0f172a] flex items-center justify-center font-black text-white text-sm">
            {initials}
          </div>
          {/* Online dot — pulse ambient loop */}
          <motion.div
            className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white"
            animate={{ scale: [1, 1.4, 1], opacity: [1, 0.5, 1] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>

        <div className={`flex flex-col ${isEnemy ? 'items-end' : 'items-start'}`}>
          <div className={`flex items-center gap-1 ${isEnemy ? 'flex-row-reverse' : 'flex-row'}`}>
            <span className="font-black text-slate-900 text-sm leading-tight truncate max-w-24">{label}</span>
            {deviceType && (
              <span
                title={deviceType === 'mobile' ? 'Bermain dari HP' : 'Bermain dari Web Desktop'}
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded border border-slate-300 ${
                  deviceType === 'mobile' ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'
                }`}
              >
                {deviceType === 'mobile' ? '📱' : '💻'}
              </span>
            )}
          </div>
          <span className="text-xs font-semibold text-slate-600">{formasiInfo.icon} {formasiInfo.desc}</span>
        </div>
      </div>

      {/* ── HP Bar ── */}
      <motion.div
        className="relative w-full"
        // Shake on damage — fast oscillation, decaying amplitude
        animate={isShaking ? { x: [-6, 6, -5, 5, -3, 3, 0] } : { x: 0 }}
        transition={{ duration: 0.32, ease: 'easeOut' }}
      >
        {/* Critical HP outer pulse ring */}
        <AnimatePresence>
          {isCritical && (
            <motion.div
              key="critical-pulse"
              className="absolute inset-0 rounded-full border-2 border-red-500 pointer-events-none"
              animate={{ opacity: [0.7, 0, 0.7], scale: [1, 1.04, 1] }}
              transition={{ duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </AnimatePresence>

        <div className="w-full h-5 bg-slate-200 rounded-full border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${hpColor}`}
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 180, damping: 22 }}
          />
        </div>

        {/* HP text */}
        <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-slate-900 mix-blend-multiply select-none">
          {hp} / {maxHp}
        </span>

        {/* Floating damage/heal numbers */}
        <AnimatePresence>
          {floats.map((f) => (
            <motion.div
              key={f.id}
              className={`absolute top-0 left-1/2 font-black text-lg pointer-events-none z-10 ${
                f.isHeal ? 'text-emerald-600' : 'text-red-600'
              }`}
              initial={{ opacity: 1, y: 0, x: '-50%', scale: 1.2 }}
              animate={{ opacity: 0, y: -36, scale: 0.9 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.95, ease: [0.33, 1, 0.68, 1] }}
            >
              {f.isHeal ? '+' : '-'}{f.value}
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
