'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Formasi } from '@/lib/types';
import { FORMASI_INFO } from '@/lib/types';
import { getAvatarInitials } from '@/lib/gameLogic';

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
  avatarLabel?: string;
}

export default function HpBar({ hp, maxHp, label, formasi, isEnemy = false, deviceType, avatarLabel }: HpBarProps) {
  const [floats, setFloats] = useState<DamageFloat[]>([]);
  const [isShaking, setIsShaking] = useState(false);
  const prevHp = useRef(hp);
  const floatId = useRef(0);

  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const isCritical = pct <= 25;
  const hpColor = pct > 55 ? 'bg-emerald-500' : pct > 25 ? 'bg-amber-500' : 'bg-red-500';
  const formasiInfo = FORMASI_INFO[formasi];
  const initials = (avatarLabel ?? getAvatarInitials(label) ?? 'P').toUpperCase();

  useEffect(() => {
    if (prevHp.current === hp) return;
    const diff = hp - prevHp.current;

    if (diff < 0) {
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 350);
    }

    floatId.current++;
    const newFloat: DamageFloat = { id: floatId.current, value: Math.abs(diff), isHeal: diff > 0 };
    setFloats((prev) => [...prev, newFloat]);
    setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== newFloat.id)), 1100);

    prevHp.current = hp;
  }, [hp]);

  return (
    <div className={`flex flex-col gap-1.5 flex-1 min-w-0 ${isEnemy ? 'items-end' : 'items-start'}`}>
      {/* Player info */}
        <div className={`flex min-w-0 items-center gap-1.5 sm:gap-2 w-full ${isEnemy ? 'flex-row-reverse' : 'flex-row'}`}>
        <div
          className={`w-8 h-8 rounded-xl border-b-2 flex items-center justify-center font-display font-black text-xs text-white flex-shrink-0 ${
            isEnemy ? 'bg-rose-500 border-rose-700' : 'bg-sky-500 border-sky-700'
          }`}
        >
          {initials}
        </div>

        <div className={`flex min-w-0 flex-1 flex-col ${isEnemy ? 'items-end' : 'items-start'}`}>
          <div className={`flex items-center gap-1.5 ${isEnemy ? 'flex-row-reverse' : 'flex-row'}`}>
            <span title={label} className="min-w-0 max-w-[96px] truncate font-display font-extrabold text-white text-xs leading-tight sm:max-w-[140px]">
              {label}
            </span>
            {deviceType && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                {deviceType === 'mobile' ? 'HP' : 'PC'}
              </span>
            )}
          </div>
          <span title={formasiInfo.label} className="max-w-full truncate text-[10px] font-bold text-slate-400">{formasiInfo.label}</span>
        </div>
      </div>

      {/* HP Bar */}
      <motion.div
        className="relative w-full"
        animate={isShaking ? { x: [-5, 5, -4, 4, -2, 2, 0] } : { x: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      >
        <div
          className={`w-full h-5 bg-slate-900 rounded-full border overflow-hidden relative ${
            isCritical ? 'border-red-500' : 'border-slate-700'
          }`}
        >
          <motion.div
            className={`h-full rounded-full ${hpColor}`}
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 180, damping: 22 }}
          />
          <span className="absolute inset-0 flex items-center justify-center font-display font-black text-[11px] tabular-nums text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] select-none">
            {hp} / {maxHp}
          </span>
        </div>

        <AnimatePresence>
          {floats.map((f) => (
            <motion.div
              key={f.id}
              className={`absolute -top-6 left-1/2 font-display font-black text-base pointer-events-none z-20 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
                f.isHeal ? 'text-emerald-400' : 'text-red-400'
              }`}
              initial={{ opacity: 1, y: 0, x: '-50%', scale: 1.12 }}
              animate={{ opacity: 0, y: -20, scale: 0.92 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.85, ease: [0.33, 1, 0.68, 1] }}
            >
              {f.isHeal ? '+' : '-'}{f.value}
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
