import type { Formasi } from '@/lib/types';
import type { HeroAnimationState } from './resolveQuizTurn';

export interface HeroAssetDefinition {
  modelUrl: string;
  weaponUrl: string;
  /** Nama action/clip yang harus tersedia di dalam file GLB. */
  clips: Record<HeroAnimationState, string>;
}

const standardClips: Record<HeroAnimationState, string> = {
  idle: 'Idle',
  attack: 'Attack',
  crit: 'Crit',
  hit: 'Hit',
  stun: 'Stun',
  heal: 'Heal',
  ultimate: 'Ultimate',
};

/**
 * Kontrak lokasi model untuk renderer 3D berikutnya.
 * Model Umum sudah di-rig, tetapi BattleStage masih memakai SVG dan belum ada clip animasi.
 */
export const HERO_ASSETS: Record<Formasi, HeroAssetDefinition> = {
  cumlaude: {
    modelUrl: '/models/heroes/cumlaude/cumlaude.glb',
    weaponUrl: '/models/weapons/pena-pedang.glb',
    clips: { ...standardClips },
  },
  umum: {
    modelUrl: '/models/heroes/umum/umum-rigged.glb',
    weaponUrl: '/models/weapons/tameng-pegawai.glb',
    clips: { ...standardClips },
  },
  daerah: {
    modelUrl: '/models/heroes/daerah/daerah.glb',
    weaponUrl: '/models/weapons/tongkat-daerah.glb',
    clips: { ...standardClips },
  },
};
