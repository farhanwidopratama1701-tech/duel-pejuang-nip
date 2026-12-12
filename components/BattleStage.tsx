'use client';

// components/BattleStage.tsx
// Arena pertarungan visual 1v1, 2v2 Duo, & 3v3 Trio dengan karakter Chibi ber-rigging
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame } from 'lucide-react';
import type { ActiveArenaEmote, BattleMode, BotDifficulty, Formasi, RoomMember } from '@/lib/types';
import { FloatingEmoteBubble } from './ArenaEmoteBar';
import RiggedFighter, { type FighterPose, type FighterVariant } from './RiggedFighter';
import type { HeroRole, SceneFighter } from './BattleScene';
import { useLite3dMode } from '@/lib/displayPrefs';

const BattleScene = dynamic(() => import('./BattleScene'));

export type BattleEventType =
  | 'idle'
  | 'player_attack'
  | 'player_crit'
  | 'player_miss'
  | 'enemy_attack'
  | 'player_heal'
  | 'enemy_heal'
  | 'ultimate'
  | 'player_defeat'
  | 'enemy_defeat';

export interface BattleEvent {
  id: number;
  type: BattleEventType;
  value?: number;
  label?: string;
  attackerId?: string;
}

interface BattleStageProps {
  myName: string;
  myFormasi: Formasi;
  oppName: string;
  oppFormasi: Formasi;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  battleMode?: BattleMode;
  myUserId?: string;
  myTeamMembers?: RoomMember[];
  oppTeamMembers?: RoomMember[];
  combo: number;
  isStunned: boolean;
  isFinalClash?: boolean;
  isSuddenDeath?: boolean;
  event: BattleEvent | null;
  myEmote?: ActiveArenaEmote | null;
  oppEmote?: ActiveArenaEmote | null;
}

const FORMATION_ROLE: Record<Formasi, HeroRole> = {
  cumlaude: 'assassin',
  umum: 'tank',
  daerah: 'healer',
};

const BOT_ROLE: Record<BotDifficulty, HeroRole> = {
  magang: 'tank',
  pns: 'healer',
  eselon: 'assassin',
};

const MIXED_ROLES: HeroRole[] = ['tank', 'healer', 'assassin'];

function resolveRole(member: RoomMember, botDifficulty: BotDifficulty, index = 0, squadSize = 1): HeroRole {
  if (member.isBot) {
    if (member.userId.includes('ally')) return FORMATION_ROLE[member.formasi];
    if (squadSize <= 1) return BOT_ROLE[botDifficulty];
    const baseIdx = MIXED_ROLES.indexOf(BOT_ROLE[botDifficulty]);
    return MIXED_ROLES[(baseIdx + index) % MIXED_ROLES.length];
  }
  return FORMATION_ROLE[member.formasi];
}

function formatStageName(name: string, compact: boolean): string {
  if (!compact) return name;
  return name.replace(/^Rekan Bot\s+/i, 'Rekan ').replace(/^Bot\s+/i, '');
}

const BOT_VARIANT: Record<BotDifficulty, FighterVariant> = {
  magang: 'bot_magang',
  pns: 'bot_pns',
  eselon: 'bot_eselon',
};

function resolveFallbackVariant(member: RoomMember, botDifficulty: BotDifficulty): FighterVariant {
  if (member.isBot) return member.userId.includes('ally') ? member.formasi : BOT_VARIANT[botDifficulty];
  return member.formasi;
}

export default function BattleStage({
  myName,
  myFormasi,
  oppName,
  oppFormasi,
  isBot,
  botDifficulty = 'pns',
  battleMode = '1v1',
  myUserId = 'me',
  myTeamMembers,
  oppTeamMembers,
  combo,
  isStunned,
  isFinalClash = false,
  isSuddenDeath = false,
  event,
  myEmote = null,
  oppEmote = null,
}: BattleStageProps) {
  const isPlayerSideAttack =
    event?.type === 'player_attack' || event?.type === 'player_crit' || event?.type === 'ultimate';
  const isEnemySideAttack = event?.type === 'enemy_attack';
  const isCrit = event?.type === 'player_crit';
  const isMiss = event?.type === 'player_miss';
  const isPlayerHeal = event?.type === 'player_heal';
  const isEnemyHeal = event?.type === 'enemy_heal';
  const isHeal = isPlayerHeal || isEnemyHeal;
  const isUlt = event?.type === 'ultimate';
  const lite3d = useLite3dMode();
  const [sceneReady, setSceneReady] = useState(false);
  const show3dScene = !lite3d && sceneReady;

  const rawLeftTeam: RoomMember[] =
    myTeamMembers && myTeamMembers.length > 0
      ? myTeamMembers
      : [{ userId: myUserId, nickname: myName || 'Kamu', formasi: myFormasi, team: 'A', maxHp: 100 }];

  const rawRightTeam: RoomMember[] =
    oppTeamMembers && oppTeamMembers.length > 0
      ? oppTeamMembers
      : [{ userId: 'opp', nickname: oppName, formasi: oppFormasi, team: 'B', maxHp: 100, isBot }];

  // 1v1 must stay one fighter per side even if stale squad data arrives.
  const leftTeam = battleMode === '1v1' ? rawLeftTeam.slice(0, 1) : rawLeftTeam;
  const rightTeam = battleMode === '1v1' ? rawRightTeam.slice(0, 1) : rawRightTeam;

  const squadSize = Math.max(leftTeam.length, rightTeam.length);
  const isTrio = squadSize >= 3;
  const fighterSize = isTrio ? 40 : squadSize === 2 ? 58 : 76;

  const getLeftPose = (member: RoomMember): FighterPose => {
    if (event?.type === 'player_defeat') return 'defeat';
    if (event?.type === 'enemy_defeat') return 'victory';
    if (isPlayerSideAttack && (!event?.attackerId || event.attackerId === member.userId)) {
      return isUlt ? 'ultimate' : isCrit ? 'crit' : 'attack';
    }
    if (isPlayerHeal && (!event?.attackerId || event.attackerId === member.userId)) return 'heal';
    if (isEnemySideAttack) return 'hit';
    if (isStunned && member.userId === myUserId) return 'stun';
    return 'idle';
  };

  const getRightPose = (member: RoomMember): FighterPose => {
    if (event?.type === 'enemy_defeat') return 'defeat';
    if (event?.type === 'player_defeat') return 'victory';
    if (isEnemyHeal && (!event?.attackerId || event.attackerId === member.userId)) return 'heal';
    if (isEnemySideAttack && (!event?.attackerId || event.attackerId === member.userId)) {
      return 'attack';
    }
    if (isPlayerSideAttack) return 'hit';
    return 'idle';
  };
  const LEFT_TINTS = [undefined, 0x38bdf8, 0x818cf8];
  const RIGHT_TINTS = [0xfb7185, 0xf97316, 0xc084fc];
  const botTintStrength = botDifficulty === 'eselon' ? 0.65 : botDifficulty === 'pns' ? 0.56 : 0.46;

  const sceneFighters: SceneFighter[] = [
    ...leftTeam.map((member, idx) => ({
      id: member.userId,
      role: resolveRole(member, botDifficulty, idx, leftTeam.length),
      side: 'left' as const,
      pose: getLeftPose(member),
      tintHex: member.userId === myUserId ? undefined : LEFT_TINTS[idx % LEFT_TINTS.length],
      tintStrength: 0.56,
    })),
    ...rightTeam.map((member, idx) => ({
      id: member.userId,
      role: resolveRole(member, botDifficulty, idx, rightTeam.length),
      side: 'right' as const,
      pose: getRightPose(member),
      tintHex: RIGHT_TINTS[idx % RIGHT_TINTS.length],
      tintStrength: botTintStrength,
    })),
  ];

  return (
    <div
      className={`relative w-full min-w-0 overflow-hidden rounded-2xl bg-[#131c31] border px-3 py-2 transition-colors ${
        isSuddenDeath || isFinalClash ? 'border-red-500/80' : 'border-slate-800'
      }`}
    >
      {/* Subtle arena floor strip */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-slate-950/45 border-t border-slate-800/60" />

      {/* Status Strip */}
      <div className="relative z-10 flex items-center justify-center gap-2 min-h-[20px] mb-0.5 flex-wrap">
        {isSuddenDeath && (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-display font-black uppercase tracking-wider bg-red-500 text-white">
            Sudden Death
          </span>
        )}
        {!isSuddenDeath && isFinalClash && (
          <motion.span
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 1.1 }}
            className="px-2.5 py-0.5 rounded-full text-[10px] font-display font-black uppercase tracking-wider bg-red-500 text-white"
          >
            Final Clash · 1.5x DMG
          </motion.span>
        )}

        <AnimatePresence mode="wait">
          {combo >= 2 ? (
            <motion.div
              key={`combo-${combo}`}
              initial={{ scale: 0.7, opacity: 0, y: -4 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.7, opacity: 0 }}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-display font-black ${
                combo >= 4 ? 'bg-rose-500 text-white' : 'bg-amber-400 text-slate-950'
              }`}
            >
              <Flame className="w-3 h-3" />
              <span>COMBO {combo}x</span>
              <span className="opacity-80">({combo >= 4 ? '+50%' : '+25%'})</span>
            </motion.div>
          ) : !isFinalClash && !isSuddenDeath ? (
            <span className="text-[10px] font-display font-bold uppercase tracking-widest text-slate-400">
              {battleMode === '3v3' ? 'Mabar Trio 3v3' : battleMode === '2v2' ? 'Mabar Duo 2v2' : 'Arena Mabar 1v1'}
            </span>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Fighters Row */}
      <div className="relative z-10 h-[124px] lg:h-[300px]">
        {/* Animated Taunt Emote Bubbles */}
        <div className="pointer-events-none absolute inset-x-2 top-1.5 sm:inset-x-4 sm:top-2.5 z-30 flex items-start justify-between gap-2">
          <div className="flex justify-start">
            <FloatingEmoteBubble activeEmote={myEmote} align="left" compact />
          </div>
          <div className="flex justify-end">
            <FloatingEmoteBubble activeEmote={oppEmote} align="right" compact />
          </div>
        </div>
        {!lite3d && (
          <BattleScene
            className="z-0"
            fighters={sceneFighters}
            eventId={event?.id}
            eventType={event?.type}
            attackerId={event?.attackerId}
            isClash={isFinalClash || isSuddenDeath}
            onReady={() => setSceneReady(true)}
          />
        )}
        <div className={`relative z-10 flex h-full min-w-0 items-end justify-between ${isTrio ? 'gap-0' : 'gap-1'}`}>
        {/* Left Squad (Your Team) */}
        <div className={isTrio ? 'grid w-[42%] min-w-0 flex-none grid-cols-3 items-end gap-0.5' : 'flex items-end justify-start'}>
          {leftTeam.map((m, idx) => (
            <div
              key={m.userId}
              className={`flex min-w-0 flex-col items-center ${!isTrio && idx > 0 ? '-ml-2' : ''}`}
            >
              <div className={show3dScene ? 'invisible' : undefined}>
                <RiggedFighter
                  variant={resolveFallbackVariant(m, botDifficulty)}
                  pose={getLeftPose(m)}
                  facing="right"
                  size={fighterSize}
                />
              </div>
              <span className={`-mt-1 max-w-full truncate text-center font-extrabold text-slate-200 ${isTrio ? 'text-[8px] leading-[10px]' : 'text-[9px] max-w-[52px]'}`}>
                {formatStageName(m.nickname, isTrio)}
              </span>
            </div>
          ))}
        </div>

        {/* Center Slash / VFX / Damage Callout */}
        <div className={`relative flex h-20 min-w-0 items-center justify-center ${isTrio ? 'w-[16%] flex-none px-0.5' : 'min-w-[78px] flex-1'}`}>
          <AnimatePresence>
            {(isPlayerSideAttack || isUlt) && (
              <motion.svg
                key={`slash-${event?.id}`}
                viewBox="0 0 80 60"
                className="absolute w-14 h-10 pointer-events-none"
                initial={{ opacity: 0, scale: 0.5, x: -10 }}
                animate={{ opacity: [0.95, 0], scale: 1.2, x: 14 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.36, ease: 'easeOut' }}
              >
                <path
                  d="M10 46 Q42 12 72 18 Q44 26 16 52 Z"
                  fill={isCrit || isUlt ? '#fbbf24' : '#38bdf8'}
                />
              </motion.svg>
            )}
          </AnimatePresence>

          <AnimatePresence mode="popLayout">
            {event && event.type !== 'idle' && (
              <motion.div
                key={event.id}
                initial={{ scale: 0.5, opacity: 0, y: 8 }}
                animate={{ scale: isCrit || isUlt ? 1.12 : 1, opacity: 1, y: -4 }}
                exit={{ scale: 0.75, opacity: 0, y: -14 }}
                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                className="relative z-10 flex flex-col items-center text-center pointer-events-none"
              >
                <span
                  className={`font-display font-black text-base leading-none drop-shadow whitespace-nowrap ${
                    isCrit || isUlt
                      ? 'text-amber-400'
                      : isHeal
                      ? 'text-emerald-400'
                      : isMiss || isEnemySideAttack
                      ? 'text-rose-400'
                      : 'text-sky-300'
                  }`}
                >
                  {isCrit && 'CRIT '}
                  {isMiss && 'MISS!'}
                  {isHeal && '+'}
                  {isUlt && 'ULT! '}
                  {!isMiss && event.value !== undefined && `${isHeal ? '' : '-'}${event.value} HP`}
                </span>
                {event.label && (
                  <span className="mt-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-slate-900/95 text-amber-300 border border-slate-700 whitespace-nowrap max-w-[125px] truncate">
                    {event.label}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Squad (Enemy Team) */}
        <div className={isTrio ? 'grid w-[42%] min-w-0 flex-none grid-cols-3 items-end gap-0.5' : 'flex items-end justify-end'}>
          {rightTeam.map((m, idx) => (
            <div
              key={m.userId}
              className={`flex min-w-0 flex-col items-center ${!isTrio && idx > 0 ? '-ml-2' : ''}`}
            >
              <div className={show3dScene ? 'invisible' : undefined}>
                <RiggedFighter
                  variant={resolveFallbackVariant(m, botDifficulty)}
                  pose={getRightPose(m)}
                  facing="left"
                  size={fighterSize}
                />
              </div>
              <span className={`-mt-1 max-w-full truncate text-center font-extrabold text-slate-200 ${isTrio ? 'text-[8px] leading-[10px]' : 'text-[9px] max-w-[52px]'}`}>
                {formatStageName(m.nickname, isTrio)}
              </span>
            </div>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
}
