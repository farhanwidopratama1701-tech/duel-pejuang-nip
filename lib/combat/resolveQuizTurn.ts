import { calculateDamage, getStunDuration, type DamageResult } from '@/lib/gameLogic';
import type { Formasi, Question } from '@/lib/types';

export type HeroAnimationState =
  | 'idle'
  | 'attack'
  | 'crit'
  | 'hit'
  | 'stun'
  | 'heal'
  | 'ultimate';

export type CombatEffect =
  | 'weapon-trail'
  | 'lightning-trail'
  | 'critical-flash'
  | 'impact-spark'
  | 'shield-impact'
  | 'stun-stars'
  | 'heal-aura'
  | 'screen-shake';

export interface CombatVisualCue {
  target: 'attacker' | 'defender';
  animation: HeroAnimationState;
  effects: CombatEffect[];
  durationMs: number;
}

export interface ResolveQuizTurnInput {
  question: Question;
  selectedOption: string;
  formasi: Formasi;
  targetFormasi?: Formasi;
  /** Sisa waktu dari timer soal 20 detik. */
  timeLeft: number;
  combo: number;
  isFinalClash?: boolean;
}

export interface QuizTurnResolution extends DamageResult {
  /** State animasi hero penjawab; aturan damage tetap berasal dari gameLogic. */
  animationState: HeroAnimationState;
  /** Durasi stun hero penjawab dalam milidetik, nol jika tidak terkena stun. */
  attackerStunMs: number;
  selfHeal: number;
  energyGain: number;
  /** Cue presentasi untuk renderer arena; tidak mengubah hasil gameplay. */
  visualCues: CombatVisualCue[];
}

/**
 * Mengubah satu jawaban soal menjadi hasil gameplay dan cue visual.
 * TWK/TIU yang salah memberi stun; TKP mengikuti skor bertingkat yang sudah ada.
 */
export function resolveQuizTurn(input: ResolveQuizTurnInput): QuizTurnResolution {
  const {
    question,
    selectedOption,
    formasi,
    targetFormasi,
    timeLeft,
    combo,
    isFinalClash = false,
  } = input;

  const damageResult = calculateDamage(
    question,
    selectedOption,
    formasi,
    timeLeft,
    combo,
    isFinalClash
  );

  const isWrongCoreQuestion = !damageResult.isCorrect && question.kategori !== 'TKP';
  const attackerStunMs = isWrongCoreQuestion ? getStunDuration(formasi) : 0;
  const selfHeal =
    formasi === 'daerah' && question.kategori === 'TKP' && damageResult.tkpScore === 5
      ? 8
      : 0;
  const energyGain = damageResult.isCorrect || damageResult.tkpScore >= 4 ? 1 : 0;
  const animationState: HeroAnimationState = damageResult.damage > 0
    ? damageResult.isCritical ? 'crit' : 'attack'
    : attackerStunMs > 0 ? 'stun' : 'idle';

  const visualCues: CombatVisualCue[] = [];

  if (damageResult.damage > 0) {
    const attackEffects: CombatEffect[] = ['weapon-trail'];
    if (damageResult.isCritical) attackEffects.push('critical-flash', 'screen-shake');
    if (formasi === 'cumlaude' && damageResult.speedBonus > 0) {
      attackEffects.push('lightning-trail');
    }
    visualCues.push({
      target: 'attacker',
      animation: damageResult.isCritical ? 'crit' : 'attack',
      effects: attackEffects,
      durationMs: damageResult.isCritical ? 450 : 400,
    });

    const hitEffects: CombatEffect[] = ['impact-spark'];
    if (targetFormasi === 'umum') hitEffects.push('shield-impact');
    visualCues.push({
      target: 'defender',
      animation: 'hit',
      effects: hitEffects,
      durationMs: 350,
    });
  }

  if (attackerStunMs > 0) {
    visualCues.push({
      target: 'attacker',
      animation: 'stun',
      effects: ['stun-stars'],
      durationMs: attackerStunMs,
    });
  }

  if (selfHeal > 0) {
    visualCues.push({
      target: 'attacker',
      animation: 'heal',
      effects: ['heal-aura'],
      durationMs: 600,
    });
  }

  return {
    ...damageResult,
    animationState,
    attackerStunMs,
    selfHeal,
    energyGain,
    visualCues,
  };
}
