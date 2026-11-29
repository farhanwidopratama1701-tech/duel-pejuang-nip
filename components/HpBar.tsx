'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Formasi } from '@/lib/types';
import { FORMASI_INFO } from '@/lib/types';
import { THEME as T } from '@/lib/theme';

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
  const [floats, setFloats] = useState<DamageFloat[]>([]);
  const [isShaking, setIsShaking] = useState(false);
  const prevHp = useRef(hp);
  const floatId = useRef(0);

  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const isCritical = pct <= 25;
  const hpColor = pct > 55 ? T.teal : pct > 25 ? T.amber : T.red;
  const formasiInfo = FORMASI_INFO[formasi];
  const initials = label.slice(0, 2).toUpperCase();
  const rim = isEnemy ? T.red : formasi === 'cumlaude' ? T.amber : formasi === 'daerah' ? T.teal : '#8ea0c8';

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
    <div className={`flex flex-col gap-1.5 flex-1 ${isEnemy ? 'items-end' : 'items-start'}`}>
      {/* Player info row — crisp light text on dark arena */}
      <div className={`flex items-center gap-2 ${isEnemy ? 'flex-row-reverse' : 'flex-row'}`}>
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center font-black text-[11px] text-white flex-shrink-0"
          style={{
            backgroundColor: isEnemy ? '#3a1218' : '#1b2438',
            border: `2px solid ${rim}`,
            boxShadow: `0 0 10px ${rim}`,
            fontFamily: 'var(--font-syne)',
          }}
        >
          {initials}
        </div>

        <div className={`flex flex-col ${isEnemy ? 'items-end' : 'items-start'}`}>
          <div className={`flex items-center gap-1.5 ${isEnemy ? 'flex-row-reverse' : 'flex-row'}`}>
            <span
              className="font-black text-sm leading-tight truncate max-w-24"
              style={{ color: T.paper, fontFamily: 'var(--font-syne)' }}
            >
              {label}
            </span>
            {deviceType && (
              <span
                title={deviceType === 'mobile' ? 'Bermain dari HP' : 'Bermain dari Web Desktop'}
                className="text-[9px] font-black px-1.5 py-0.5 rounded uppercase"
                style={{
                  backgroundColor: T.arenaCard,
                  color: T.arenaMuted,
                  border: `1px solid ${T.arenaLine}`,
                }}
              >
                {deviceType === 'mobile' ? 'HP' : 'WEB'}
              </span>
            )}
          </div>
          <span className="text-[11px] font-semibold" style={{ color: T.arenaMuted }}>
            {formasiInfo.label}
          </span>
        </div>
      </div>

      {/* Tactile solid HP bar */}
      <motion.div
        className="relative w-full"
        animate={isShaking ? { x: [-6, 6, -5, 5, -3, 3, 0] } : { x: 0 }}
        transition={{ duration: 0.32, ease: 'easeOut' }}
      >
        <div
          className="w-full h-3.5 rounded-full overflow-hidden relative"
          style={{
            backgroundColor: '#0c0e16',
            boxShadow: isCritical ? `0 0 0 1px ${T.red}` : 'inset 0 0 0 1px rgba(255,255,255,0.12)',
          }}
        >
          <motion.div
            className="h-full"
            style={{ backgroundColor: hpColor }}
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 180, damping: 22 }}
          />
          <span
            className="absolute inset-0 flex items-center justify-center text-[11px] font-black tabular-nums select-none text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]"
            style={{ fontFamily: 'var(--font-syne)' }}
          >
            {hp} / {maxHp}
          </span>
        </div>

        {/* Floating damage/heal numbers */}
        <AnimatePresence>
          {floats.map((f) => (
            <motion.div
              key={f.id}
              className="absolute top-0 left-1/2 font-black text-lg pointer-events-none z-10"
              style={{
                color: f.isHeal ? '#34d399' : T.red,
                fontFamily: 'var(--font-syne)',
                textShadow: '0 2px 0 #000',
              }}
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
