'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Check, Coins, Copy, Crown, Loader2, Shield, Swords, Users, Zap } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { ArcadeCompletion } from '@/lib/arcadeGames';
import { getArcadeCorrectOptions } from '@/lib/arcadeGames';
import {
  BOSS_RAID_MAX_PLAYERS,
  BOSS_RAID_PROGRESS_KEY,
  BOSS_RAID_QUESTION_COUNT,
  BOSS_RAID_QUESTION_SECONDS,
  DEFAULT_BOSS_RAID_PROGRESS,
  awardBossRaidProgress,
  bossHpForParty,
  bossRaidCounterDamage,
  bossRaidDamage,
  bossRaidUpgradeCost,
  parseBossRaidProgress,
  selectBossRaidQuestions,
  upgradeRaidGear,
  xpToNextRaidLevel,
  type BossRaidProgress,
} from '@/lib/bossRaid';
import { getOrCreateUserId } from '@/lib/gameLogic';
import { parseExplanationSections } from '@/lib/studyReview';
import RichMathText, { renderMathInline } from './RichMathText';
import { FORMASI_TO_ROLE } from '@/lib/heroModels';
import type { Formasi } from '@/lib/types';
import { startOpenRoomPublisher, subscribeOpenRooms, type OpenRoomListing } from '@/lib/openRoomsSupabase';
import RoomInvitePicker from './RoomInvitePicker';
import { supabase } from '@/lib/supabase';
import type { Question } from '@/lib/types';
import type { SceneEventType, SceneFighter } from './BattleScene';
import type { FighterPose } from './RiggedFighter';

const BattleScene = dynamic(() => import('./BattleScene'), { ssr: false });

type RaidScreen = 'menu' | 'lobby' | 'battle';
type RaidPhase = 'question' | 'resolved' | 'finished';
type RaidMode = 'solo' | 'coop';
type RaidEventType = Extract<SceneEventType, 'idle' | 'player_attack' | 'player_crit' | 'enemy_attack' | 'ultimate' | 'player_defeat' | 'enemy_defeat'>;

interface RaidMember {
  userId: string;
  nickname: string;
  formasi: Formasi;
  weaponLevel: number;
  armorLevel: number;
}

interface RaidAnswerResult {
  option: string;
  correct: boolean;
  damage: number;
}

interface RaidSnapshot {
  phase: RaidPhase;
  players: RaidMember[];
  questionIds: string[];
  questionIndex: number;
  deadlineAt: number;
  bossHp: number;
  bossMaxHp: number;
  hpByPlayer: Record<string, number>;
  comboByPlayer: Record<string, number>;
  correctByPlayer: Record<string, number>;
  wrongByPlayer: Record<string, number>;
  submittedUserIds: string[];
  answersByPlayer: Record<string, RaidAnswerResult>;
  eventId: number;
  eventType: RaidEventType;
  won?: boolean;
}

interface BossRaidViewProps {
  questions: Question[];
  nickname: string;
  formasi: Formasi;
  initialRoomCode?: string;
  onInitialRoomCodeConsumed?: () => void;
  onBack: () => void;
  onComplete: (completion: ArcadeCompletion) => void;
}

const RAID_BOSS_NAME = 'Raja Distraktor';
const DEFAULT_NICKNAME = 'Pejuang';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNumberRecord(value: unknown): value is Record<string, number> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === 'number' && Number.isFinite(item));
}

function isRaidSnapshot(value: unknown): value is RaidSnapshot {
  if (!isRecord(value)) return false;
  const validPhase = value.phase === 'question' || value.phase === 'resolved' || value.phase === 'finished';
  return validPhase
    && Array.isArray(value.players)
    && value.players.length > 0
    && value.players.length <= BOSS_RAID_MAX_PLAYERS
    && value.players.every((player) =>
      isRecord(player)
      && typeof player.userId === 'string'
      && typeof player.nickname === 'string'
      && (player.formasi === 'cumlaude' || player.formasi === 'umum' || player.formasi === 'daerah')
      && typeof player.weaponLevel === 'number'
      && player.weaponLevel >= 1
      && player.weaponLevel <= 20
      && typeof player.armorLevel === 'number'
      && player.armorLevel >= 1
      && player.armorLevel <= 20
    )
    && Array.isArray(value.questionIds)
    && value.questionIds.length > 0
    && value.questionIds.length <= BOSS_RAID_QUESTION_COUNT
    && value.questionIds.every((id) => typeof id === 'string')
    && typeof value.questionIndex === 'number'
    && value.questionIndex >= 0
    && value.questionIndex < value.questionIds.length
    && typeof value.deadlineAt === 'number'
    && typeof value.bossHp === 'number'
    && typeof value.bossMaxHp === 'number'
    && isNumberRecord(value.hpByPlayer)
    && isNumberRecord(value.comboByPlayer)
    && isNumberRecord(value.correctByPlayer)
    && isNumberRecord(value.wrongByPlayer)
    && Array.isArray(value.submittedUserIds)
    && value.submittedUserIds.every((id) => typeof id === 'string')
    && isRecord(value.answersByPlayer)
    && Object.values(value.answersByPlayer).every((answer) =>
      isRecord(answer)
      && typeof answer.option === 'string'
      && typeof answer.correct === 'boolean'
      && typeof answer.damage === 'number'
    )
    && typeof value.eventId === 'number'
    && (value.eventType === 'idle'
      || value.eventType === 'player_attack'
      || value.eventType === 'player_crit'
      || value.eventType === 'enemy_attack'
      || value.eventType === 'ultimate'
      || value.eventType === 'player_defeat'
      || value.eventType === 'enemy_defeat');
}

function readRaidMembers(channel: RealtimeChannel): RaidMember[] {
  const state = channel.presenceState() as Record<string, unknown[]>;
  const seen = new Set<string>();
  const members: RaidMember[] = [];
  for (const metadata of Object.values(state).flat()) {
    if (!isRecord(metadata)) continue;
    const { userId, nickname, formasi, weaponLevel, armorLevel } = metadata;
    if (
      typeof userId !== 'string'
      || typeof nickname !== 'string'
      || (formasi !== 'cumlaude' && formasi !== 'umum' && formasi !== 'daerah')
      || typeof weaponLevel !== 'number'
      || typeof armorLevel !== 'number'
      || seen.has(userId)
    ) continue;
    seen.add(userId);
    members.push({
      userId,
      nickname,
      formasi,
      weaponLevel: Math.max(1, Math.min(20, Math.floor(weaponLevel))),
      armorLevel: Math.max(1, Math.min(20, Math.floor(armorLevel))),
    });
  }
  return members;
}

function getLocalUserId(): string {
  return `${getOrCreateUserId()}-${Math.random().toString(36).slice(2, 6)}`;
}

function createRaidSnapshot(players: RaidMember[], questionIds: string[]): RaidSnapshot {
  const bossMaxHp = bossHpForParty(players.length);
  return {
    phase: 'question',
    players,
    questionIds,
    questionIndex: 0,
    deadlineAt: Date.now() + BOSS_RAID_QUESTION_SECONDS * 1000,
    bossHp: bossMaxHp,
    bossMaxHp,
    hpByPlayer: Object.fromEntries(players.map((player) => [
      player.userId,
      100 + (player.armorLevel - 1) * 8,
    ])),
    comboByPlayer: Object.fromEntries(players.map((player) => [player.userId, 0])),
    correctByPlayer: Object.fromEntries(players.map((player) => [player.userId, 0])),
    wrongByPlayer: Object.fromEntries(players.map((player) => [player.userId, 0])),
    submittedUserIds: [],
    answersByPlayer: {},
    eventId: 0,
    eventType: 'idle',
  };
}

export default function BossRaidView({
  questions,
  nickname,
  formasi,
  initialRoomCode = '',
  onInitialRoomCodeConsumed,
  onBack,
  onComplete,
}: BossRaidViewProps) {
  const [screen, setScreen] = useState<RaidScreen>('menu');
  const [raidMode, setRaidMode] = useState<RaidMode>('solo');
  const [raidState, setRaidState] = useState<RaidSnapshot | null>(null);
  const [members, setMembers] = useState<RaidMember[]>([]);
  const [progress, setProgress] = useState<BossRaidProgress>({ ...DEFAULT_BOSS_RAID_PROGRESS });
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [isPublicRoom, setIsPublicRoom] = useState(true);
  const [openRooms, setOpenRooms] = useState<OpenRoomListing[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [timeNow, setTimeNow] = useState(0);
  const [myUserId, setMyUserId] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const userIdRef = useRef('');
  const channelRef = useRef<RealtimeChannel | null>(null);
  const publisherRef = useRef<ReturnType<typeof startOpenRoomPublisher> | null>(null);
  const membersRef = useRef<RaidMember[]>([]);
  const raidStateRef = useRef<RaidSnapshot | null>(null);
  const draftAnswersRef = useRef<Record<string, string>>({});
  const completedRef = useRef(false);
  const autoJoinCodeRef = useRef('');
  const progressRef = useRef(progress);
  const raidModeRef = useRef<RaidMode>('solo');
  const onCompleteRef = useRef(onComplete);
  const questionsById = useMemo(() => new Map(questions.map((question) => [question.id, question])), [questions]);
  const activeQuestion = raidState ? questionsById.get(raidState.questionIds[raidState.questionIndex]) : undefined;
  const explanationSections = useMemo(
    () => activeQuestion?.pembahasan ? parseExplanationSections(activeQuestion.pembahasan) : [],
    [activeQuestion],
  );
  const myMember = members.find((member) => member.userId === myUserId);
  const myHp = raidState?.hpByPlayer[myUserId] ?? 100;
  const currentAnswer = raidState?.answersByPlayer[myUserId];
  const timeLeft = raidState?.phase === 'question'
    ? Math.max(0, Math.ceil((raidState.deadlineAt - timeNow) / 1000))
    : 0;
  const answeredCount = raidState?.submittedUserIds.length ?? 0;
  const livingPlayerCount = raidState
    ? raidState.players.filter((player) => (raidState.hpByPlayer[player.userId] ?? 0) > 0).length
    : 0;

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(BOSS_RAID_PROGRESS_KEY);
        if (active && saved) {
          const storedProgress = parseBossRaidProgress(JSON.parse(saved) as unknown);
          progressRef.current = storedProgress;
          setProgress(storedProgress);
        }
      } catch {
        if (active) setError('Progres RPG tersimpan rusak atau tidak dapat dibaca.');
      } finally {
        if (active) setProgressLoaded(true);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (screen !== 'menu' || !supabase) return;
    return subscribeOpenRooms('boss-raid', setOpenRooms);
  }, [screen]);

  useEffect(() => {
    if (screen !== 'lobby' || !isHost || !isPublicRoom || !roomCode) {
      publisherRef.current?.stop();
      publisherRef.current = null;
      return;
    }
    const publisher = startOpenRoomPublisher({
      kind: 'boss-raid',
      roomCode,
      hostUserId: userIdRef.current,
      hostName: DEFAULT_NICKNAME,
      playerCount: 1,
      maxPlayers: BOSS_RAID_MAX_PLAYERS,
    });
    publisherRef.current = publisher;
    return () => {
      publisher.stop();
      if (publisherRef.current === publisher) publisherRef.current = null;
    };
  }, [screen, isHost, isPublicRoom, roomCode]);

  useEffect(() => {
    publisherRef.current?.update({ hostName: nickname || DEFAULT_NICKNAME, playerCount: members.length });
  }, [nickname, members.length, screen, isHost, isPublicRoom, roomCode]);

  useEffect(() => {
    if (screen !== 'battle' || raidState?.phase !== 'question') return;
    const timer = window.setInterval(() => setTimeNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [screen, raidState?.phase, raidState?.deadlineAt]);

  useEffect(() => {
    raidStateRef.current = raidState;
  }, [raidState]);

  useEffect(() => {
    membersRef.current = members;
    publisherRef.current?.update({ playerCount: members.length });
  }, [members]);

  const updateRaidState = useCallback((next: RaidSnapshot) => {
    raidStateRef.current = next;
    setRaidState(next);
  }, []);

  const updateRaidMode = useCallback((next: RaidMode) => {
    raidModeRef.current = next;
    setRaidMode(next);
  }, []);

  const ensureUserId = useCallback(() => {
    if (!userIdRef.current) {
      userIdRef.current = getLocalUserId();
      setMyUserId(userIdRef.current);
    }
    return userIdRef.current;
  }, []);

  const sendRoomEvent = useCallback((event: string, payload: unknown) => {
    const channel = channelRef.current;
    if (!channel) return;
    void channel.send({ type: 'broadcast', event, payload }).then((status) => {
      if (status !== 'ok') setError('Koneksi mabar terputus. Coba keluar lalu gabung kembali.');
    }).catch(() => {
      setError('Koneksi mabar terputus. Coba keluar lalu gabung kembali.');
    });
  }, []);

  const finalizeRaid = useCallback((snapshot: RaidSnapshot) => {
    if (completedRef.current) return;
    completedRef.current = true;
    const correctCount = snapshot.correctByPlayer[userIdRef.current] ?? 0;
    const wrongCount = snapshot.wrongByPlayer[userIdRef.current] ?? 0;
    const baseCompletion = {
      gameId: 'boss',
      correctCount,
      totalAnswered: correctCount + wrongCount,
      score: correctCount * 100 + (snapshot.won ? 400 : 0),
      won: Boolean(snapshot.won),
    } satisfies ArcadeCompletion;
    const nextProgress = awardBossRaidProgress(progressRef.current, baseCompletion);
    const completion: ArcadeCompletion = {
      ...baseCompletion,
      bossRaidReward: {
        xp: correctCount * 15 + (snapshot.won ? 100 : 25),
        coins: correctCount * 4 + (snapshot.won ? 45 : 10),
        level: nextProgress.level,
        weaponLevel: nextProgress.weaponLevel,
        armorLevel: nextProgress.armorLevel,
      },
    };
    progressRef.current = nextProgress;
    setProgress(nextProgress);
    try {
      window.localStorage.setItem(BOSS_RAID_PROGRESS_KEY, JSON.stringify(nextProgress));
    } catch {
      setError('Raid selesai, tetapi progres RPG gagal disimpan.');
    }
    onCompleteRef.current(completion);
  }, []);

  const applyIncomingSnapshot = useCallback((value: unknown) => {
    if (!isRaidSnapshot(value)) return;
    const previous = raidStateRef.current;
    if (
      previous
      && value.eventId < previous.eventId
      && value.questionIndex <= previous.questionIndex
    ) return;
    updateRaidState(value);
    setTimeNow(Date.now());
    setScreen('battle');
    if (!previous || value.questionIndex !== previous.questionIndex || value.phase === 'question') {
      setSelectedOption(null);
    }
    if (value.phase === 'finished') finalizeRaid(value);
  }, [finalizeRaid, updateRaidState]);

  const resolveRaidRound = useCallback((current: RaidSnapshot, submissions: Record<string, string>) => {
    if (current.phase !== 'question') return;
    const question = questionsById.get(current.questionIds[current.questionIndex]);
    if (!question) {
      setError('Soal raid tidak tersedia di bank lokal. Raid dihentikan agar progres tidak rusak.');
      return;
    }

    let bossHp = current.bossHp;
    const hpByPlayer = { ...current.hpByPlayer };
    const comboByPlayer = { ...current.comboByPlayer };
    const correctByPlayer = { ...current.correctByPlayer };
    const wrongByPlayer = { ...current.wrongByPlayer };
    const answersByPlayer: Record<string, RaidAnswerResult> = {};
    for (const player of current.players) {
      const currentHp = hpByPlayer[player.userId] ?? 0;
      const option = submissions[player.userId];
      if (currentHp <= 0) continue;
      const correct = Boolean(option && getArcadeCorrectOptions(question).some((key) => key === option));
      if (correct) {
        comboByPlayer[player.userId] = (comboByPlayer[player.userId] ?? 0) + 1;
        correctByPlayer[player.userId] = (correctByPlayer[player.userId] ?? 0) + 1;
        const damage = bossRaidDamage(comboByPlayer[player.userId], player.weaponLevel);
        bossHp = Math.max(0, bossHp - damage);
        answersByPlayer[player.userId] = { option, correct: true, damage };
      } else {
        comboByPlayer[player.userId] = 0;
        wrongByPlayer[player.userId] = (wrongByPlayer[player.userId] ?? 0) + 1;
        const damage = bossRaidCounterDamage(player.armorLevel);
        hpByPlayer[player.userId] = Math.max(0, currentHp - damage);
        answersByPlayer[player.userId] = { option: option ?? '', correct: false, damage };
      }
    }
    const allDefeated = current.players.every((player) => (hpByPlayer[player.userId] ?? 0) <= 0);
    const finished = bossHp <= 0 || allDefeated || current.questionIndex >= current.questionIds.length - 1;
    const anyCorrect = Object.values(answersByPlayer).some((answer) => answer.correct);
    const next: RaidSnapshot = {
      ...current,
      phase: finished ? 'finished' : 'resolved',
      bossHp,
      hpByPlayer,
      comboByPlayer,
      correctByPlayer,
      wrongByPlayer,
      answersByPlayer,
      submittedUserIds: Object.keys(submissions),
      eventId: current.eventId + 1,
      eventType: bossHp <= 0
        ? 'enemy_defeat'
        : allDefeated
          ? 'player_defeat'
          : anyCorrect
            ? 'player_attack'
            : 'enemy_attack',
      won: bossHp <= 0,
    };
    updateRaidState(next);
    if (raidModeRef.current === 'coop') sendRoomEvent('raid-state', next);
    if (finished) finalizeRaid(next);
  }, [finalizeRaid, questionsById, sendRoomEvent, updateRaidState]);

  const handleHostAnswer = useCallback((answererId: string, questionIndex: number, option: string) => {
    const current = raidStateRef.current;
    if (
      !current
      || current.phase !== 'question'
      || current.questionIndex !== questionIndex
      || !current.players.some((player) => player.userId === answererId)
      || current.submittedUserIds.includes(answererId)
      || !/^[ABCDE]$/.test(option)
    ) return;
    const submissions = { ...draftAnswersRef.current, [answererId]: option };
    draftAnswersRef.current = submissions;
    const submittedUserIds = Object.keys(submissions);
    const next = { ...current, submittedUserIds };
    updateRaidState(next);
    if (raidModeRef.current === 'coop') sendRoomEvent('raid-progress', { questionIndex, submittedUserIds });
    const livingPlayers = current.players.filter((player) => (current.hpByPlayer[player.userId] ?? 0) > 0);
    if (livingPlayers.every((player) => submittedUserIds.includes(player.userId))) {
      resolveRaidRound(next, submissions);
    }
  }, [resolveRaidRound, sendRoomEvent, updateRaidState]);

  const handleIncomingPlayerAnswer = useCallback((payload: unknown) => {
    if (!isRecord(payload)) return;
    if (
      typeof payload.userId !== 'string'
      || typeof payload.questionIndex !== 'number'
      || typeof payload.option !== 'string'
    ) return;
    handleHostAnswer(payload.userId, payload.questionIndex, payload.option);
  }, [handleHostAnswer]);

  const createMember = useCallback((userId: string): RaidMember => ({
    userId,
    nickname: nickname.trim() || DEFAULT_NICKNAME,
    formasi,
    weaponLevel: progressRef.current.weaponLevel,
    armorLevel: progressRef.current.armorLevel,
  }), [formasi, nickname]);

  const connectToRoom = useCallback((rawCode: string, host: boolean) => {
    if (!supabase) {
      setError('Mabar Boss Raid memerlukan koneksi Supabase yang aktif.');
      return;
    }
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) {
      setError('Kode room harus 4–8 karakter alfanumerik.');
      return;
    }
    if (isConnecting) return;
    setIsConnecting(true);
    setError('');
    channelRef.current?.unsubscribe();
    const userId = ensureUserId();
    const channel = supabase.channel(`boss-raid-${code}`, {
      config: { presence: { key: userId } },
    });
    channelRef.current = channel;
    let subscribed = false;
    const timeout = window.setTimeout(() => {
      if (subscribed) return;
      channel.unsubscribe();
      if (channelRef.current === channel) channelRef.current = null;
      setIsConnecting(false);
      setError('Koneksi room habis waktu. Coba lagi.');
    }, 8000);

    channel
      .on('presence', { event: 'sync' }, () => {
        const nextMembers = readRaidMembers(channel);
        if (!host && nextMembers.length > BOSS_RAID_MAX_PLAYERS) {
          setError('Room Boss Raid sudah penuh.');
          void channel.untrack();
          channel.unsubscribe();
          if (channelRef.current === channel) channelRef.current = null;
          setScreen('menu');
          return;
        }
        membersRef.current = nextMembers;
        setMembers(nextMembers);
      })
      .on('broadcast', { event: 'raid-answer' }, ({ payload }) => {
        if (host) handleIncomingPlayerAnswer(payload);
      })
      .on('broadcast', { event: 'raid-start' }, ({ payload }) => {
        if (!host) applyIncomingSnapshot(payload);
      })
      .on('broadcast', { event: 'raid-state' }, ({ payload }) => {
        if (!host) applyIncomingSnapshot(payload);
      })
      .on('broadcast', { event: 'raid-progress' }, ({ payload }) => {
        if (!isRecord(payload) || typeof payload.questionIndex !== 'number' || !Array.isArray(payload.submittedUserIds)) return;
        const current = raidStateRef.current;
        if (
          current
          && current.phase === 'question'
          && current.questionIndex === payload.questionIndex
          && payload.submittedUserIds.every((id) => typeof id === 'string')
        ) {
          updateRaidState({ ...current, submittedUserIds: payload.submittedUserIds as string[] });
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          subscribed = true;
          clearTimeout(timeout);
          setRoomCode(code);
          setIsHost(host);
          setScreen('lobby');
          updateRaidMode('coop');
          const member = createMember(userId);
          void channel.track(member).then((trackStatus) => {
            if (trackStatus !== 'ok') setError('Tidak berhasil masuk ke daftar peserta room.');
          }).catch(() => {
            setError('Tidak berhasil masuk ke daftar peserta room.');
          });
          setIsConnecting(false);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          subscribed = true;
          clearTimeout(timeout);
          channel.unsubscribe();
          if (channelRef.current === channel) channelRef.current = null;
          setIsConnecting(false);
          setError(host ? 'Gagal membuat room Boss Raid. Coba lagi.' : 'Room tidak ditemukan atau koneksi gagal.');
        }
      });
  }, [
    applyIncomingSnapshot,
    createMember,
    ensureUserId,
    handleIncomingPlayerAnswer,
    isConnecting,
    updateRaidMode,
    updateRaidState,
  ]);

  useEffect(() => {
    const code = initialRoomCode.trim().toUpperCase();
    if (!code || autoJoinCodeRef.current === code) return;
    autoJoinCodeRef.current = code;
    connectToRoom(code, false);
    onInitialRoomCodeConsumed?.();
  }, [connectToRoom, initialRoomCode, onInitialRoomCodeConsumed]);

  useEffect(() => {
    return () => {
      publisherRef.current?.stop();
      publisherRef.current = null;
      channelRef.current?.unsubscribe();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (screen !== 'battle' || !isHost || !raidState || raidState.phase !== 'question' || timeLeft > 0) return;
    resolveRaidRound(raidState, draftAnswersRef.current);
  }, [isHost, raidState, resolveRaidRound, screen, timeLeft]);

  const startSolo = () => {
    const selected = selectBossRaidQuestions(questions);
    if (selected.length === 0) {
      setError('Belum ada soal yang bisa dipakai untuk Boss Raid.');
      return;
    }
    const userId = ensureUserId();
    const player = createMember(userId);
    const snapshot = createRaidSnapshot([player], selected.map((question) => question.id));
    completedRef.current = false;
    draftAnswersRef.current = {};
    setMembers([player]);
    membersRef.current = [player];
    updateRaidMode('solo');
    setTimeNow(Date.now());
    setSelectedOption(null);
    updateRaidState(snapshot);
    setScreen('battle');
    setError('');
  };

  const startCoopRaid = () => {
    if (!isHost || !channelRef.current) return;
    const currentMembers = readRaidMembers(channelRef.current);
    if (currentMembers.length < 2) {
      setError('Ajak minimal satu teman dulu untuk memulai mabar.');
      return;
    }
    const selected = selectBossRaidQuestions(questions);
    if (selected.length === 0) {
      setError('Belum ada soal yang bisa dipakai untuk Boss Raid.');
      return;
    }
    const snapshot = createRaidSnapshot(currentMembers, selected.map((question) => question.id));
    completedRef.current = false;
    draftAnswersRef.current = {};
    setMembers(currentMembers);
    membersRef.current = currentMembers;
    setSelectedOption(null);
    updateRaidMode('coop');
    setTimeNow(Date.now());
    updateRaidState(snapshot);
    setScreen('battle');
    setError('');
    sendRoomEvent('raid-start', snapshot);
  };

  const quickMatch = () => {
    if (!supabase) {
      setError('Quick Match memerlukan koneksi Supabase yang aktif.');
      return;
    }
    if (isConnecting) return;
    setError('');
    const userId = ensureUserId();
    const room = openRooms.find((candidate) =>
      candidate.hostUserId !== userId
      && candidate.playerCount < candidate.maxPlayers
    );
    if (!room) {
      setError('Belum ada party Boss Raid terbuka. Buat room publik atau coba lagi sebentar.');
      return;
    }
    connectToRoom(room.roomCode, false);
  };

  const submitAnswer = (option: string) => {
    if (!raidState || raidState.phase !== 'question' || selectedOption || myHp <= 0) return;
    setSelectedOption(option);
    if (raidMode === 'solo' || isHost) {
      handleHostAnswer(myUserId, raidState.questionIndex, option);
      return;
    }
    const channel = channelRef.current;
    if (!channel) {
      setError('Koneksi room terputus. Jawaban belum terkirim.');
      setSelectedOption(null);
      return;
    }
    void channel.send({
      type: 'broadcast',
      event: 'raid-answer',
      payload: { userId: myUserId, questionIndex: raidState.questionIndex, option },
    }).then((status) => {
      if (status !== 'ok') {
        setError('Jawaban gagal dikirim ke host. Coba pilih lagi.');
        setSelectedOption(null);
      }
    }).catch(() => {
      setError('Jawaban gagal dikirim ke host. Coba pilih lagi.');
      setSelectedOption(null);
    });
  };

  const advanceRaid = () => {
    const current = raidStateRef.current;
    if (!isHost || !current || current.phase !== 'resolved') return;
    draftAnswersRef.current = {};
    setSelectedOption(null);
    const next: RaidSnapshot = {
      ...current,
      phase: 'question',
      questionIndex: current.questionIndex + 1,
      deadlineAt: Date.now() + BOSS_RAID_QUESTION_SECONDS * 1000,
      submittedUserIds: [],
      answersByPlayer: {},
      eventId: current.eventId + 1,
      eventType: 'idle',
      won: undefined,
    };
    updateRaidState(next);
    setTimeNow(Date.now());
    if (raidModeRef.current === 'coop') sendRoomEvent('raid-state', next);
  };

  const leaveRoom = () => {
    publisherRef.current?.stop();
    publisherRef.current = null;
    const channel = channelRef.current;
    channelRef.current = null;
    if (channel) {
      void channel.untrack().catch(() => {});
      channel.unsubscribe();
    }
    membersRef.current = [];
    setMembers([]);
    setRaidState(null);
    updateRaidMode('solo');
    setScreen('menu');
    setIsHost(false);
    setRoomCode('');
    setSelectedOption(null);
  };

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Kode room tidak dapat disalin. Salin kode secara manual.');
    }
  };

  const buyUpgrade = (kind: 'weapon' | 'armor') => {
    const updated = upgradeRaidGear(progressRef.current, kind);
    if (!updated) {
      const level = kind === 'weapon' ? progressRef.current.weaponLevel : progressRef.current.armorLevel;
      setError(level >= 20 ? 'Gear sudah mencapai level maksimum.' : 'Koin belum cukup untuk upgrade ini.');
      return;
    }
    progressRef.current = updated;
    setProgress(updated);
    setError('');
    try {
      window.localStorage.setItem(BOSS_RAID_PROGRESS_KEY, JSON.stringify(updated));
    } catch {
      setError('Upgrade berhasil, tetapi progres RPG gagal disimpan di perangkat ini.');
    }
  };

  const sceneFighters: SceneFighter[] = useMemo(() => {
    if (!raidState) return [];
    const playerFighters = raidState.players.map((player) => {
      const answer = raidState.answersByPlayer[player.userId];
      const isDefeated = (raidState.hpByPlayer[player.userId] ?? 0) <= 0;
      const pose: FighterPose = isDefeated
        ? 'defeat'
        : answer?.correct
          ? answer.damage >= 24 ? 'crit' : 'attack'
          : answer
            ? 'hit'
            : 'idle';
      return {
        id: player.userId,
        role: FORMASI_TO_ROLE[player.formasi],
        side: 'left' as const,
        pose,
      };
    });
    const bossPose = raidState.phase === 'finished'
      ? raidState.won ? 'defeat' : 'victory'
      : raidState.eventType === 'player_attack' || raidState.eventType === 'player_crit'
        ? 'hit'
        : raidState.eventType === 'enemy_attack'
          ? 'attack'
          : 'idle';
    return [
      ...playerFighters,
      {
        id: 'raid-boss',
        role: 'tank',
        side: 'right',
        pose: bossPose,
        tintHex: 0xef4444,
        tintStrength: 0.72,
      },
    ];
  }, [raidState]);

  const progressToNextLevel = xpToNextRaidLevel(progress.level);
  const progressPercent = Math.min(100, (progress.xp / progressToNextLevel) * 100);

  if (screen === 'lobby') {
    return (
      <section className="mx-auto max-w-3xl p-4 sm:p-6">
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={leaveRoom} aria-label="Keluar dari room Boss Raid" className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-300">Boss Raid · Party</p>
              <h1 className="font-display text-xl font-black text-white">Ruang Persiapan</h1>
            </div>
          </div>
          <span className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-black text-slate-200">{members.length}/{BOSS_RAID_MAX_PLAYERS} Pejuang</span>
        </header>

        <div className="rounded-3xl border border-slate-700 bg-gradient-to-br from-[#18233d] via-[#131c31] to-[#0b1120] p-5 shadow-2xl sm:p-7">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">{isPublicRoom ? 'Room publik' : 'Room privat'}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="font-display text-4xl font-black tracking-[0.18em] text-amber-300">{roomCode}</p>
            <button type="button" onClick={copyRoomCode} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-600 bg-slate-950/50 px-3 text-xs font-black text-slate-100 hover:bg-slate-800">
              {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Tersalin' : 'Salin kode'}
            </button>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {members.map((member, index) => (
              <div key={member.userId} className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-950/40 p-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-200">
                  {index === 0 ? <Crown className="h-4 w-4 text-amber-300" /> : <Users className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-white">{member.nickname}</p>
                  <p className="text-[10px] font-bold uppercase text-slate-400">{FORMASI_TO_ROLE[member.formasi]} · Lv {member.weaponLevel}</p>
                </div>
              </div>
            ))}
            {members.length === 0 && <p className="text-sm font-bold text-slate-400">Menyambungkan daftar pejuang…</p>}
          </div>
          <p className="mt-4 text-xs font-semibold leading-relaxed text-slate-400">
            Jawab soal masing-masing. Serangan benar mengurangi HP boss bersama; jawaban salah memicu serangan balik ke hero-mu.
          </p>
          {isHost && (
            <RoomInvitePicker
              roomKind="boss-raid"
              roomCode={roomCode}
              isHost={isHost}
              playerCount={members.length}
              maxPlayers={BOSS_RAID_MAX_PLAYERS}
            />
          )}
          {isHost ? (
            <button type="button" onClick={startCoopRaid} disabled={members.length < 2 || members.length > BOSS_RAID_MAX_PLAYERS} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-b-4 border-rose-700 bg-rose-500 px-4 font-display text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
              <Swords className="h-4 w-4" /> {members.length < 2 ? 'Menunggu teman bergabung…' : 'Mulai Boss Raid'}
            </button>
          ) : (
            <div className="mt-5 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/50 px-4 text-sm font-black text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin" /> Menunggu host memulai raid…
            </div>
          )}
        </div>
      </section>
    );
  }

  if (screen === 'battle' && raidState && activeQuestion) {
    const correctKeys = getArcadeCorrectOptions(activeQuestion);
    const isResolved = raidState.phase !== 'question';
    const isFinished = raidState.phase === 'finished';
    const hostCanAdvance = raidMode === 'solo' || isHost;
    return (
      <section className="mx-auto max-w-6xl p-3 sm:p-5">
        <header className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={raidMode === 'coop' ? leaveRoom : onBack} aria-label="Keluar dari Boss Raid" className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-300">{raidMode === 'coop' ? `Co-op · Room ${roomCode}` : 'Solo RPG Raid'}</p>
              <h1 className="font-display text-xl font-black text-white">Boss Battle 3D</h1>
            </div>
          </div>
          <span className={`rounded-xl border px-3 py-2 text-xs font-black tabular-nums ${timeLeft <= 5 && !isResolved ? 'border-rose-400/50 bg-rose-500/15 text-rose-200' : 'border-slate-700 bg-slate-900 text-slate-100'}`}>
            Soal {raidState.questionIndex + 1}/{raidState.questionIds.length} · {isResolved ? 'Hasil ronde' : `${timeLeft}s`}
          </span>
        </header>

        <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto_1fr]">
          <RaidHealthBar label={RAID_BOSS_NAME} current={raidState.bossHp} max={raidState.bossMaxHp} tone="rose" />
          <span className="hidden items-center justify-center px-2 font-display text-xs font-black text-slate-500 sm:flex">VS</span>
          <RaidHealthBar label={myMember?.nickname ?? nickname ?? DEFAULT_NICKNAME} current={myHp} max={100 + ((myMember?.armorLevel ?? progress.armorLevel) - 1) * 8} tone="sky" />
        </div>

        <div className="relative mb-3 h-56 overflow-hidden rounded-2xl border border-slate-700 bg-[#10182a] sm:h-72 lg:h-80">
          <BattleScene
            className="absolute inset-0"
            fighters={sceneFighters}
            eventId={raidState.eventId}
            eventType={raidState.eventType}
            attackerId={raidState.eventType === 'enemy_attack' ? 'raid-boss' : myUserId}
            isClash={raidState.bossHp < raidState.bossMaxHp * 0.3}
          />
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-between px-4">
            <span className="rounded-full border border-sky-300/30 bg-slate-950/70 px-3 py-1 text-[10px] font-black text-sky-100">{members.length > 1 ? `Party ${members.length}` : 'Hero Solo'}</span>
            <span className="rounded-full border border-rose-300/30 bg-slate-950/70 px-3 py-1 text-[10px] font-black text-rose-100">{RAID_BOSS_NAME}</span>
          </div>
        </div>

        {raidMode === 'coop' && (
          <div className="mb-3 flex flex-wrap gap-2" aria-label="Status party">
            {raidState.players.map((player) => (
              <span key={player.userId} className={`rounded-full border px-3 py-1 text-[10px] font-black ${raidState.submittedUserIds.includes(player.userId) ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>
                {player.nickname} · {raidState.hpByPlayer[player.userId] ?? 0} HP
                {raidState.submittedUserIds.includes(player.userId) && ' · siap'}
              </span>
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-slate-700 bg-gradient-to-br from-[#18233d] to-[#11192c] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[10px] font-black uppercase text-sky-200">{activeQuestion.moduleSlug ?? activeQuestion.kategori}</span>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-200">Jawaban benar = serang</span>
          </div>
          <div className="text-sm font-extrabold leading-relaxed text-white sm:text-base">
            <RichMathText text={activeQuestion.pertanyaan} />
          </div>
          {activeQuestion.imageSrc && (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-700 bg-slate-950/50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeQuestion.imageSrc}
                alt={activeQuestion.imageAlt || `Gambar soal ${activeQuestion.id}`}
                className="block max-h-72 w-full object-contain"
              />
            </div>
          )}
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {(Object.entries(activeQuestion.pilihan) as [string, string][]).filter(([, text]) => Boolean(text?.trim())).map(([key, text]) => {
              const correct = correctKeys.some((item) => item === key);
              const chosen = selectedOption === key || currentAnswer?.option === key;
              const style = isResolved
                ? correct
                  ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-50'
                  : chosen
                    ? 'border-rose-400/70 bg-rose-500/15 text-rose-50'
                    : 'border-slate-700 bg-slate-950/30 text-slate-400'
                : chosen
                  ? 'border-sky-400/70 bg-sky-500/15 text-white'
                  : 'border-slate-600 bg-slate-950/35 text-slate-100 hover:border-sky-400/60';
              return (
                <button key={key} type="button" disabled={Boolean(selectedOption) || isResolved || myHp <= 0} onClick={() => submitAnswer(key)} className={`flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 text-left text-xs font-bold transition disabled:cursor-default ${style}`}>
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg border border-current/20 text-[10px] font-black">{key}</span>
                  <span>{renderMathInline(text, `br-${activeQuestion.id}-${key}`)}</span>
                </button>
              );
            })}
          </div>
          {isResolved && (
            <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-50">
              <p className="font-black">{raidState.answersByPlayer[myUserId]?.correct ? 'Tebasan tepat!' : `Serangan balik! Jawaban: ${correctKeys.join(' / ')}`}</p>
              {activeQuestion.pembahasan && (
                <div className="mt-2 flex min-w-0 flex-col gap-2">
                  {explanationSections.map((section, index) => (
                    <section key={`${section.title}-${index}`} className="min-w-0 rounded-lg border border-amber-200/15 bg-black/10 px-3 py-2">
                      <h3 className="mb-1 text-[11px] font-black text-amber-100">{section.title}</h3>
                      <div className="break-words text-xs leading-6 text-amber-100/85 [overflow-wrap:anywhere]">
                        <RichMathText text={section.body} />
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          )}
          {raidState.phase === 'question' && raidMode === 'coop' && selectedOption && (
            <p role="status" className="mt-3 text-center text-xs font-bold text-sky-200">Jawaban terkirim · menunggu anggota party lain ({answeredCount}/{livingPlayerCount})</p>
          )}
          {isResolved && !isFinished && (
            hostCanAdvance ? (
              <button type="button" onClick={advanceRaid} className="mt-4 min-h-11 w-full rounded-xl border-b-4 border-sky-700 bg-sky-500 px-4 font-display text-sm font-black text-white hover:bg-sky-400">
                Lanjut ke soal berikutnya
              </button>
            ) : (
              <p role="status" className="mt-4 text-center text-xs font-black text-slate-300">Menunggu host melanjutkan raid…</p>
            )
          )}
          {isFinished && (
            <p className={`mt-4 text-center text-sm font-black ${raidState.won ? 'text-emerald-300' : 'text-rose-300'}`}>
              {raidState.won ? 'Boss tumbang! Progres RPG dan hadiah sudah dicatat.' : 'Raid berakhir. Kumpulkan XP lalu upgrade gear untuk percobaan berikutnya.'}
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl p-4 sm:p-6">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Kembali ke Game Center" className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-300">Mode RPG · Solo & Co-op</p>
            <h1 className="font-display text-2xl font-black text-white sm:text-3xl">Boss Raid 3D</h1>
          </div>
        </div>
        <span className="hidden items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-black text-slate-200 sm:inline-flex">
          <Users className="h-4 w-4 text-sky-300" /> Maks. {BOSS_RAID_MAX_PLAYERS}
        </span>
      </header>

      <div className="mb-4 rounded-2xl border border-slate-700 bg-gradient-to-r from-[#18233d] to-[#10182a] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-black text-white">{nickname || DEFAULT_NICKNAME} · Level {progress.level}</p>
            <p className="mt-1 text-xs font-bold text-slate-400">{progress.wins} kemenangan · {progress.raids} raid · {progress.xp}/{progressToNextLevel} XP</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs font-black text-amber-200">
            <Coins className="h-4 w-4" /> {progress.coins} koin
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-950/70">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <GearUpgradeButton kind="weapon" level={progress.weaponLevel} cost={bossRaidUpgradeCost('weapon', progress.weaponLevel)} disabled={progress.coins < bossRaidUpgradeCost('weapon', progress.weaponLevel) || progress.weaponLevel >= 20} onClick={() => buyUpgrade('weapon')} />
          <GearUpgradeButton kind="armor" level={progress.armorLevel} cost={bossRaidUpgradeCost('armor', progress.armorLevel)} disabled={progress.coins < bossRaidUpgradeCost('armor', progress.armorLevel) || progress.armorLevel >= 20} onClick={() => buyUpgrade('armor')} />
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" /> {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-sky-400/30 bg-gradient-to-br from-sky-500/15 via-[#18233d] to-[#0b1120] p-5 shadow-xl">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-300/20 bg-slate-950/50 text-sky-200"><Swords className="h-5 w-5" /></span>
          <h2 className="mt-4 font-display text-xl font-black text-white">Solo Raid</h2>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-300">Lawan boss sendirian, jawab 10 soal, jaga HP hero, dan kumpulkan XP untuk upgrade gear permanen.</p>
          <button type="button" disabled={!progressLoaded} onClick={startSolo} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-b-4 border-sky-700 bg-sky-500 px-4 font-display text-sm font-black text-white disabled:opacity-50">
            <Zap className="h-4 w-4" /> Mulai Solo
          </button>
        </div>

        <div className="rounded-3xl border border-rose-400/30 bg-gradient-to-br from-rose-500/15 via-[#18233d] to-[#0b1120] p-5 shadow-xl">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-300/20 bg-slate-950/50 text-rose-200"><Users className="h-5 w-5" /></span>
          <h2 className="mt-4 font-display text-xl font-black text-white">Mabar Co-op</h2>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-300">Party sampai tiga pejuang. Semua menjawab soal yang sama secara mandiri; damage boss digabung.</p>
          <label className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950/45 px-3 py-2 text-xs font-bold text-slate-200">
            <span>{isPublicRoom ? 'Buka untuk Quick Match' : 'Room privat dengan kode'}</span>
            <input type="checkbox" checked={isPublicRoom} onChange={(event) => setIsPublicRoom(event.target.checked)} className="h-4 w-4 accent-rose-400" />
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={isConnecting || !progressLoaded} onClick={() => {
              const code = Math.random().toString(36).slice(2, 8).toUpperCase();
              setRoomCode(code);
              setMembers([]);
              membersRef.current = [];
              connectToRoom(code, true);
            }} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-rose-300/30 bg-rose-500/15 px-3 text-xs font-black text-rose-100 disabled:opacity-50">
              {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crown className="h-4 w-4" />} Buat Room
            </button>
            <button type="button" disabled={isConnecting || !progressLoaded} onClick={quickMatch} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-900 px-3 text-xs font-black text-slate-100 disabled:opacity-50">
              {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4 text-amber-300" />} Quick Match
            </button>
          </div>
          <div className="mt-2 flex gap-2">
            <input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} maxLength={8} aria-label="Kode room Boss Raid" placeholder="Kode room" className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950/60 px-3 text-sm font-black uppercase tracking-wider text-white placeholder:font-semibold placeholder:tracking-normal placeholder:text-slate-500" />
            <button type="button" disabled={isConnecting || !progressLoaded || joinCode.length < 4} onClick={() => connectToRoom(joinCode, false)} className="min-h-10 rounded-xl border border-slate-600 bg-slate-800 px-4 text-xs font-black text-white disabled:opacity-50">
              Gabung
            </button>
          </div>
          {openRooms.length > 0 && (
            <div className="mt-3 border-t border-slate-700/80 pt-3">
              <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">Room publik</p>
              {openRooms.slice(0, 3).map((room) => (
                <button key={room.roomCode} type="button" disabled={isConnecting} onClick={() => connectToRoom(room.roomCode, false)} className="mb-1 flex min-h-9 w-full items-center justify-between rounded-lg bg-slate-950/40 px-3 text-xs font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-50">
                  <span>{room.hostName} · {room.playerCount}/{room.maxPlayers}</span><span className="font-black tracking-wider text-amber-200">{room.roomCode}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function RaidHealthBar({
  label,
  current,
  max,
  tone,
}: {
  label: string;
  current: number;
  max: number;
  tone: 'rose' | 'sky';
}) {
  const percent = Math.max(0, Math.min(100, (current / Math.max(1, max)) * 100));
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950/55 p-3">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs font-black text-white">
        <span className="truncate">{label}</span><span className="tabular-nums">{Math.ceil(current)}/{max}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div className={`h-full rounded-full transition-all duration-500 ${tone === 'rose' ? 'bg-gradient-to-r from-rose-600 to-orange-400' : 'bg-gradient-to-r from-sky-600 to-emerald-400'}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function GearUpgradeButton({
  kind,
  level,
  cost,
  disabled,
  onClick,
}: {
  kind: 'weapon' | 'armor';
  level: number;
  cost: number;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = kind === 'weapon' ? Swords : Shield;
  const label = kind === 'weapon' ? 'Senjata' : 'Armor';
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="flex min-h-10 items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950/40 px-3 text-left text-xs font-black text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-50">
      <span className="inline-flex items-center gap-2"><Icon className="h-4 w-4 text-sky-300" /> {label} Lv {level} → {Math.min(20, level + 1)}</span>
      <span className="inline-flex items-center gap-1 text-amber-200"><Coins className="h-3.5 w-3.5" />{cost}</span>
    </button>
  );
}
