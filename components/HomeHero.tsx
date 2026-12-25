'use client';

import Image from 'next/image';
import { Flame, Play, ClipboardList, Swords } from 'lucide-react';
import { playSound } from '@/lib/soundEffects';

interface HomeHeroProps {
  nickname: string;
  formasi: string;
  streakDays: number;
  onStudy?: () => void;
  onTryout: () => void;
  onPlay: () => void;
}

export default function HomeHero({ nickname, formasi, streakDays, onStudy, onTryout, onPlay }: HomeHeroProps) {
  const action = (callback: () => void) => () => { playSound('click'); callback(); };
  return (
    <section aria-labelledby="stitch-home-heading" className="stitch-home-hero">
      <div className="stitch-home-intro">
        <span className="inline-flex items-center gap-2 rounded-sm border border-[#172033] bg-[#d8f7e8] px-3 py-1 text-xs font-bold text-[#0a2e1f]">
          <Flame size={15} aria-hidden="true" /> {streakDays} hari streak belajar
        </span>
        <h1 id="stitch-home-heading" className="max-w-[20ch] font-display text-[30px] font-bold leading-[1.15] tracking-tight text-ink sm:text-[40px]">
          Halo{nickname ? `, ${nickname}` : ', Pejuang'}! Siap kejar NIP hari ini?
        </h1>
        <p className="max-w-[52ch] text-base leading-relaxed text-ink-2">
          Kamu di jalur Formasi {formasi}. Lanjutkan latihan, pahami pembahasan, dan ukur kesiapanmu lewat simulasi Tryout CAT.
        </p>
      </div>
      <div className="stitch-home-art">
        <Image src="/images/stitch/pejuang-beranda.png" alt="Ilustrasi Pejuang NIP" width={1200} height={896}
          priority className="stitch-home-image" />
        <div className="stitch-home-caption">
          <span>Pejuang NIP</span><span>{formasi}</span>
        </div>
      </div>
      <div className="stitch-home-actions">
        {onStudy && <button type="button" className="stitch-action bg-primary text-white" onClick={action(onStudy)}><Play size={17} /> Lanjut Belajar</button>}
        <button type="button" className="stitch-action bg-secondary text-ink" onClick={action(onTryout)}><ClipboardList size={17} /> Mulai Tryout</button>
        <button type="button" className="stitch-action bg-[#ff765f] text-ink" onClick={action(onPlay)}><Swords size={17} /> Duel Arena</button>
      </div>
    </section>
  );
}
