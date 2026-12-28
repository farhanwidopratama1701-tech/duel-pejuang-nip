'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Globe,
  Lock,
  Mic,
  MicOff,
  Send,
  X,
  Users,
  BookOpen,
  UserPlus,
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  Sparkles,
  RefreshCw,
  Volume2,
  VolumeX,
  MonitorUp,
  MonitorOff,
  Maximize2,
  UserCircle2,
} from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Kategori, Question } from '@/lib/types';
import { getQuestionSourceId, type MixSelection } from '@/lib/studyQuestionMix';
import { loadSkdOverview, lookupQuestions, selectRoomSkd, type SkdOverview } from '@/lib/skdClient';
import {
  classifyRecoveryError,
  createInitialDiagnostics,
  formatDiagnosticHint,
  recordDiagnosticTransition,
  refreshRealtimeAuthForReconnect,
  type RecoveryDiagnostics,
} from '@/lib/realtimeRecovery';
import { scoreStudyDiscussion, type StudyAnswers } from '@/lib/studyDiscussionScore';
import {
  clearStudyDrafts,
  clearStudyRoomServerRun,
  clearStudyRunOutbox,
  enqueueStudyAnswer,
  fetchStudyRoomSync,
  getConnectionStatusLabel,
  getPendingStudyAnswers,
  getReconnectDelayMs,
  getStableStudyUserId,
  getStoredRunAnswers,
  getStoredRunAnswersByQuestion,
  markStudyAnswersSynced,
  mergeLockedAnswersByQuestion,
  mergeStudyAnswers,
  pushStudyAnswersToServer,
  pushStudyRoomSnapshot,
  readStudyDrafts,
  reduceStudyConnectionStatus,
  saveStudyDrafts,
  type ConnectionTransitionEvent,
  type StudyConnectionStatus,
  type StudyRoomSnapshot,
} from '@/lib/studyRoomSync';
import { supabase } from '@/lib/supabase';
import { getOrCreateUserId, isPlayableQuestion } from '@/lib/gameLogic';
import { createCleanMicStream, type CleanMicResult } from '@/lib/voiceAudioFilter';
import {
  DEFAULT_RTC_CONFIG,
  acquireMicStream,
  applyTurnRelayConfig,
  attachAndPlayRemoteAudio,
  attachAndPlayRemoteVideo,
  attachTrackToPeer,
  describeMicError,
  flushIceCandidates,
  isFatalConnectionState,
  isPolitePeer,
  queueOrAddIceCandidate,
  removeSpecificTracksFromPeer,
} from '@/lib/webrtcMedia';
import { claimAudioShareRoute, releaseAudioShareRoute } from '@/lib/audioShareRoute';
import ConnectionAlertBanner from '@/components/shared/ConnectionAlertBanner';
import { clearRoomRecovery, readRoomRecovery, requestedRoomRecovery, saveRoomRecovery, type StudyRecovery } from '@/lib/roomRecovery';
import { generateTryoutRoomCode } from '@/lib/tryoutLogic';
import { parseExplanationSections } from '@/lib/studyReview';
import QuestionExplanationExtras from '../QuestionExplanationExtras';
import QuestionSourceStatus from '../QuestionSourceStatus';
import {
  subscribeOpenRooms,
  startOpenRoomPublisher,
  fetchOpenRoomsFromServer,
  fetchRoomDirectoryEntry,
  syncRoomDirectoryAction,
  broadcastOpenRoomClosed,
  purgeClosedRoom,
  type OpenRoomListing,
  type RoomDirectoryEntryClient,
} from '@/lib/openRoomsSupabase';
import {
  joinPartyAsMember,
  leaveParty,
  closePartyForEveryone,
  registerHostedRoomCloser,
  requestCloseHostedParty,
  startPartyAsHost,
} from '@/lib/partySync';
import {
  loadFriendNetwork,
  lookupFriendById,
  sendFriendRequest,
  respondToFriendRequest,
  type FriendNetwork,
  type FriendLookupResult,
} from '@/lib/friendsSupabase';
import PlayerAvatar from '../PlayerAvatar';
import RoomInvitePicker from '../RoomInvitePicker';
import RichMathText, { renderMathInline } from '../RichMathText';

interface StudyRoomLobbyProps {
  nickname: string;
  questions: Question[];
  initialJoinCode?: string;
  onInitialJoinCodeConsumed?: () => void;
  onOpenProfile?: () => void;
  onStartTryoutRoom: () => void;
  onBack: () => void;
}

type Participant = {
  userId: string;
  nickname: string;
  isHost?: boolean;
  isCoHost?: boolean;
  isReady?: boolean;
  team?: 'A' | 'B' | null;
  answerState?: 'waiting' | 'answered';
};

type ChatMessage = {
  id: string;
  userId: string;
  nickname: string;
  text: string;
  at: number;
};

type LobbyTab = 'rooms' | 'friends';
type RoomCreationStep = 'closed' | 'activity' | 'study' | 'mix';
type TopicFilter = 'ALL' | 'YUDI' | Kategori | `SOURCE:${string}`;

const CORE_TOPIC_OPTIONS: { id: TopicFilter; label: string }[] = [
  { id: 'ALL', label: 'Semua SKD' },
  { id: 'TWK', label: 'TWK' },
  { id: 'TIU', label: 'TIU' },
  { id: 'TKP', label: 'TKP' },
];

function isYudiQuestion(q: Question): boolean {
  return q.id.toUpperCase().includes('YUDI') || q.source?.collectionId === 'cpns-by-yudi' || Boolean((q as { sourceCollection?: string }).sourceCollection === 'cpns-by-yudi');
}

function extractAccountIdFromEmail(email?: string | null): string | null {
  if (!email) return null;
  const match =
    /^player-([a-z0-9_-]{3,20})@(?:duel-pejuang-nip\.vercel\.app|accounts\.duel-pejuang-nip\.invalid)$/i.exec(
      email
    );
  return match ? match[1].toLowerCase() : null;
}

export default function StudyRoomLobby({
  nickname,
  questions,
  initialJoinCode = '',
  onInitialJoinCodeConsumed,
  onOpenProfile,
  onStartTryoutRoom,
  onBack,
}: StudyRoomLobbyProps) {
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('rooms');
  const [roomCreationStep, setRoomCreationStep] = useState<RoomCreationStep>('closed');
  const [mode, setMode] = useState<'choose' | 'waiting' | 'exam'>('choose');
  const [roomCode, setRoomCode] = useState('');
  const roomCodeRef = useRef('');
  useEffect(() => { roomCodeRef.current = roomCode; }, [roomCode]);
  const [joinInput, setJoinInput] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [isCoHost, setIsCoHost] = useState(false);
  const [maxParticipants, setMaxParticipants] = useState(20);
  const [isPublic, setIsPublic] = useState(true);
  const [topicFilter, setTopicFilter] = useState<TopicFilter>('ALL');
  const [subtopicFilter, setSubtopicFilter] = useState<string | null>(null);
  const [mixSelections, setMixSelections] = useState<MixSelection[]>([]);
  const [mixActualCounts, setMixActualCounts] = useState<Record<string, number>>({});
  const [startingMix, setStartingMix] = useState(false);
  const [mixSourceDraft, setMixSourceDraft] = useState<string[]>([]);
  const [mixCategoryDraft, setMixCategoryDraft] = useState<Kategori[]>([]);
  const [mixSubtopicDraft, setMixSubtopicDraft] = useState<string[]>([]);
  const [mixDraftCounts, setMixDraftCounts] = useState<Record<string, number>>({});
  const [mixMode, setMixMode] = useState(false);
  const [mixQuestionIds, setMixQuestionIds] = useState<string[] | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [openRooms, setOpenRooms] = useState<OpenRoomListing[]>([]);
  const [showHostLeaveModal, setShowHostLeaveModal] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [answerState, setAnswerState] = useState<Record<string, string>>({});
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [lockedQuestions, setLockedQuestions] = useState<Record<string, boolean>>({});
  const [studyAnswers, setStudyAnswers] = useState<StudyAnswers>({});
  const [discussionFinished, setDiscussionFinished] = useState(false);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const finishedRef = useRef(false);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [floatingEmotes, setFloatingEmotes] = useState<
    { id: string; nickname: string; emote: string; offsetX: number }[]
  >([]);
  const [myReady, setMyReady] = useState(true);
  const [lobbySection, setLobbySection] = useState<'belajar' | 'arena'>('belajar');
  const [extraSourceQuestions, setExtraSourceQuestions] = useState<Question[]>([]);

  // Voice & Speaker state (supports listening WITHOUT turning on mic!)
  const [micEnabled, setMicEnabled] = useState(false);
  const [micLoading, setMicLoading] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(true);
  const [activeSpeakers, setActiveSpeakers] = useState<string[]>([]);

  // Screen share state (Zoom-like screen sharing via WebRTC)
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [remoteScreenPresenter, setRemoteScreenPresenter] = useState<string | null>(null);
  const [remoteScreenStream, setRemoteScreenStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);

  // Account & Friends network state
  const [myAccountId, setMyAccountId] = useState<string | null>(null);
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
  const [copiedAccountId, setCopiedAccountId] = useState(false);
  const [friendNetwork, setFriendNetwork] = useState<FriendNetwork>({ friends: [], requests: [] });
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsError, setFriendsError] = useState('');
  const [friendNotice, setFriendNotice] = useState('');
  const [searchId, setSearchId] = useState('');
  const [searchingFriend, setSearchingFriend] = useState(false);
  const [lookupResult, setLookupResult] = useState<FriendLookupResult | null>(null);
  const [lookupEmpty, setLookupEmpty] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState('');
  const [roomRealtimeStatus, setRoomRealtimeStatus] = useState<StudyConnectionStatus>('connecting');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [diagHint, setDiagHint] = useState('');
  const [pendingAnswerCount, setPendingAnswerCount] = useState(0);
  const [hostOffline, setHostOffline] = useState(false);
  const [myStudyUserId, setMyStudyUserId] = useState('');
  const roomRealtimeStatusRef = useRef<StudyConnectionStatus>('connecting');
  const heartbeatFailuresRef = useRef(0);
  const diagRef = useRef<RecoveryDiagnostics>(createInitialDiagnostics('study', ''));

  const channelRef = useRef<RealtimeChannel | null>(null);
  const chatIdRef = useRef(0);
  const localStreamRef = useRef<MediaStream | null>(null);
  const roomAudioStreamRef = useRef<MediaStream | null>(null);
  const roomAudioRouteRef = useRef('');
  const cleanMicRef = useRef<CleanMicResult | null>(null);
  const localScreenRef = useRef<MediaStream | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingVoiceIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const pendingScreenIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteScreenStreamRef = useRef<MediaStream | null>(null);
  const screenRequestTimerRef = useRef<number | null>(null);
  const micTrackIdsRef = useRef<Set<string>>(new Set());
  const makingVoiceOfferRef = useRef<Set<string>>(new Set());
  const screenPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const closingRoomRef = useRef(false);
  const publisherRef = useRef<ReturnType<typeof startOpenRoomPublisher> | null>(null);
  const userIdRef = useRef('');
  const participantsRef = useRef<Participant[]>([]);
  const modeRef = useRef(mode);
  const hostIdRef = useRef('');
  const autoJoinCodeRef = useRef('');
  const speakerMutedRef = useRef(true);
  const micEnabledRef = useRef(false);
  const isSharingRef = useRef(false);
  const currentIndexRef = useRef(0);
  const revealedRef = useRef(false);
  const topicFilterRef = useRef<TopicFilter>('ALL');
  const subtopicFilterRef = useRef<string | null>(null);
  const mixSelectionsRef = useRef<MixSelection[]>([]);
  const mixQuestionIdsRef = useRef<string[] | null>(null);
  const selectionReqIdRef = useRef(0);
  const answerStateRef = useRef<Record<string, string>>({});
  const draftAnswersRef = useRef<Record<string, string>>({});
  const lockedQuestionsRef = useRef<Record<string, boolean>>({});
  const lockedAnswersByQRef = useRef<Record<string, Record<string, string>>>({});
  const studyAnswersRef = useRef<StudyAnswers>({});
  const roomPageRef = useRef<Map<string, Question>>(new Map());
  const nicknameRef = useRef(nickname);
  const isHostRef = useRef(false);
  const isPublicRef = useRef(true);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectSeqRef = useRef(0);
  const reconnectingRef = useRef(false);
  const flushingOutboxRef = useRef(false);
  const intentionalExitRef = useRef(false);
  const hostResumeTokenRef = useRef('');
  const attachRoomEventsRef = useRef<((channel: RealtimeChannel, uid: string) => void) | null>(null);
  const applyStudyDirectoryEntryRef = useRef<((entry: RoomDirectoryEntryClient) => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/data/source-packs/irit-tech-id-skb-prakom.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((rows: unknown) => {
        if (cancelled || !Array.isArray(rows)) return;
        setExtraSourceQuestions((rows as Question[]).filter(isPlayableQuestion));
      })
      .catch(() => {
        // The other source packages remain available if this optional pack is offline.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [overview, setOverview] = useState<SkdOverview | null>(null);
  const [localRoomSelection, setRoomSelection] = useState<{
    ids: string[]; groups: Record<Kategori, number>;
  } | null>(null);
  const [runId, setRunId] = useState('');
  const runIdRef = useRef('');
  const [sharedSelection, setSharedSelection] = useState<StudyRecovery['selection'] | null>(null);
  const roomSelection = mode === 'exam' && sharedSelection ? sharedSelection : localRoomSelection;
  const selectionRef = useRef<StudyRecovery['selection'] | null>(null);
  useEffect(() => { selectionRef.current = sharedSelection ?? roomSelection; }, [sharedSelection, roomSelection]);
  const [roomPage, setRoomPage] = useState<Map<string, Question>>(new Map());
  type ScoreQuestion = Pick<Question, 'id' | 'kategori' | 'jawaban' | 'tkpScores' | 'scoreScale'>;
  const [scoreQuestions, setScoreQuestions] = useState<Map<string, ScoreQuestion>>(() => new Map());
  useEffect(() => {
    const missing = Object.keys(studyAnswers).filter(id => !scoreQuestions.has(id));
    if (!missing.length) return;
    let active = true;
    void lookupQuestions(missing).then(items => {
      if (!active || !items.length) return;
      setScoreQuestions(prev => {
        const next = new Map(prev);
        for (const q of items) next.set(q.id, {
          id: q.id, kategori: q.kategori, jawaban: q.jawaban, tkpScores: q.tkpScores, scoreScale: q.scoreScale,
        });
        return next;
      });
    }).catch(() => {});
    return () => { active = false; };
  }, [studyAnswers, scoreQuestions]);

  useEffect(() => {
    let active = true;
    loadSkdOverview().then((data) => { if (active) setOverview(data); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const roomTopics = useMemo(() => {
    const core = overview?.topics ?? questions.map((q) => ({
      kategori: q.kategori, subkategori: q.subkategori || q.kategori,
      source: getQuestionSourceId(q), count: 1,
    }));
    return [...core, ...extraSourceQuestions.map((q) => ({
      kategori: q.kategori, subkategori: q.subkategori || q.kategori,
      source: getQuestionSourceId(q), count: 1,
    }))];
  }, [overview, questions, extraSourceQuestions]);

  const topicOptions = useMemo(() => {
    const sourceMap = new Map<string, number>();
    for (const t of roomTopics) {
      if (t.source) sourceMap.set(t.source, (sourceMap.get(t.source) ?? 0) + t.count);
    }
    const titles = new Map((overview?.collections ?? []).map((c) => [c.id, c.title]));
    const sourceOptions = Array.from(sourceMap, ([sourceId, count]) => ({
      id: sourceId === 'cpns-by-yudi' ? 'YUDI' as const : ('SOURCE:' + sourceId) as `SOURCE:${string}`,
      label: titles.get(sourceId) ?? (sourceId === 'cpns-by-yudi' ? 'CPNS by Yudi' : sourceId.replace(/-/g, ' ')),
      count,
    })).sort((a, b) => a.label.localeCompare(b.label, 'id'));
    return [...CORE_TOPIC_OPTIONS.map((option) => ({
      ...option, count: roomTopics.filter((t) => option.id === 'ALL' || t.kategori === option.id)
        .reduce((n, t) => n + t.count, 0),
    })), ...sourceOptions];
  }, [roomTopics, overview]);

  const sourceTopicOptions = topicOptions.filter((option) => option.id === 'YUDI' || String(option.id).startsWith('SOURCE:'));
  const mixSourceOptions = [
    { id: '*', label: 'Semua sumber' },
    ...sourceTopicOptions.map((option) => ({
      id: option.id === 'YUDI' ? 'cpns-by-yudi' : String(option.id).slice('SOURCE:'.length),
      label: option.label,
    })),
  ];
  const mixMaterialOptions = useMemo(() => Array.from(new Map(roomTopics.filter((q) =>
    (mixSourceDraft.length === 0 || mixSourceDraft.includes(q.source)) &&
    (mixCategoryDraft.length === 0 || mixCategoryDraft.includes(q.kategori))
  ).map((q) => {
    const label = q.subkategori || q.kategori;
    const key = q.kategori + '::' + label;
    return [key, { key, label, kategori: q.kategori }] as const;
  })).values()).sort((a, b) => a.kategori.localeCompare(b.kategori) || a.label.localeCompare(b.label, 'id')),
  [roomTopics, mixSourceDraft, mixCategoryDraft]);

  const topicPool = useMemo(() => roomTopics.filter((q) => {
    if (topicFilter === 'ALL') return true;
    if (topicFilter === 'YUDI') return q.source === 'cpns-by-yudi';
    if (String(topicFilter).startsWith('SOURCE:')) return q.source === String(topicFilter).slice(7);
    return q.kategori === topicFilter;
  }), [roomTopics, topicFilter]);

  const totalMixCount = useMemo(
    () => mixSelections.reduce((sum, selection) => sum + (mixActualCounts[selection.id] ?? selection.count), 0),
    [mixSelections, mixActualCounts]
  );
  const hasClampedMix = useMemo(
    () => mixSelections.some((selection) => (mixActualCounts[selection.id] ?? selection.count) < selection.count),
    [mixSelections, mixActualCounts]
  );

  const subtopicGroups = useMemo(() => {
    const map = new Map<string, { key: string; kategori: Kategori; label: string; count: number }>();
    for (const q of topicPool) {
      const label = q.subkategori || q.kategori;
      const key = q.kategori + '::' + label;
      const item = map.get(key) ?? { key, kategori: q.kategori, label, count: 0 };
      item.count += q.count;
      map.set(key, item);
    }
    const all = Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, 'id'));
    return (['TWK', 'TIU', 'TKP'] as const)
      .map((kat) => ({ kategori: kat, items: all.filter((i) => i.kategori === kat) }))
      .filter((g) => g.items.length > 0);
  }, [topicPool]);

  useEffect(() => {
    if (mode === 'exam' && sharedSelection) return;
    let active = true;
    void selectRoomSkd(topicFilter, subtopicFilter, mixMode ? mixSelections : []).then((data) => {
      if (!active) return;
      if (data.shortage) {
        setRoomSelection(null);
        return;
      }
      const useMixIds = mixMode && mixSelections.length > 0 && mixQuestionIds && mixQuestionIds.length > 0;
      setRoomSelection({ ids: useMixIds ? mixQuestionIds : data.ids, groups: data.groups });
    }).catch(() => { if (active) setError('Gagal memuat sesi belajar.'); });
    return () => { active = false; };
  }, [topicFilter, subtopicFilter, mixMode, mixSelections, mixQuestionIds, mode, sharedSelection]);

  useEffect(() => {
    if (mode !== 'exam' || !roomCode || !runId || !sharedSelection) return;
    saveRoomRecovery({
      kind: 'study', roomCode, runId, isHost, currentIndex, revealed,
      finished: discussionFinished, topicFilter, subtopicFilter, mixSelections,
      selection: sharedSelection, answers: studyAnswers, updatedAt: Date.now(),
    });
  }, [mode, roomCode, runId, isHost, currentIndex, revealed, discussionFinished, topicFilter,
    subtopicFilter, mixSelections, sharedSelection, studyAnswers]);

  const currentPage = Math.floor(currentIndex / 15);
  const reviewPage = reviewIndex === null ? null : Math.floor(reviewIndex / 15);
  useEffect(() => {
    if (!roomSelection?.ids.length) return;
    let active = true;
    const ids = roomSelection.ids;
    const pages = [currentPage, reviewPage].filter((i): i is number => i !== null);
    const pageIds = [...new Set(pages.flatMap((i) => {
      const start = i * 15;
      return ids.slice(start, start + 15);
    }))];
    void lookupQuestions(pageIds).then((items) => {
      if (active) setRoomPage(new Map(items.map((q) => [q.id, q])));
    }).catch(() => { if (active) setError('Gagal memuat halaman soal.'); });
    return () => { active = false; };
  }, [roomSelection, currentPage, reviewPage]);

  const roomCount = roomSelection?.ids.length ?? 0;
  const currentQuestion = roomPage.get(roomSelection?.ids[currentIndex] ?? '') ?? null;
  const reviewQuestion = reviewIndex === null ? null : roomPage.get(roomSelection?.ids[reviewIndex] ?? '') ?? null;
  const discussionScore = useMemo(() => {
    const stored = roomCode && runId && myStudyUserId ? getStoredRunAnswers(roomCode, runId, myStudyUserId) : {};
    const effectiveAnswers = mergeStudyAnswers(studyAnswers, stored);
    const score = scoreStudyDiscussion([...scoreQuestions.values()], effectiveAnswers);
    const groups = roomSelection?.groups ?? { TWK: 0, TIU: 0, TKP: 0 };
    for (const kat of ['TWK', 'TIU', 'TKP'] as const) score.groups[kat].max = groups[kat];
    return { ...score, max: groups.TWK + groups.TIU + groups.TKP, unanswered: roomCount - score.answered };
  }, [studyAnswers, roomSelection, roomCount, scoreQuestions, roomCode, runId, myStudyUserId]);
  const lockedOption = currentQuestion ? studyAnswers[currentQuestion.id] ?? null : null;
  const draftOption = currentQuestion ? draftAnswers[currentQuestion.id] ?? null : null;
  const isCurrentLocked = Boolean(currentQuestion && lockedQuestions[currentQuestion.id]);
  const isQuestionRevealed = revealed || isCurrentLocked;
  const selectedOption = lockedOption ?? draftOption;
  useEffect(() => { finishedRef.current = discussionFinished; }, [discussionFinished]);
  const currentExplanationSections = useMemo(
    () => currentQuestion?.pembahasan ? parseExplanationSections(currentQuestion.pembahasan) : [],
    [currentQuestion],
  );

  useEffect(() => {
    userIdRef.current = getStableStudyUserId(getOrCreateUserId());
  }, []);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    participantsRef.current = participants;
    if (isHost && publisherRef.current && participants.length > 0) {
      publisherRef.current.update({ playerCount: participants.length });
    }
  }, [participants, isHost]);

  useEffect(() => {
    speakerMutedRef.current = speakerMuted;
    audioElementsRef.current.forEach((audio) => {
      audio.muted = speakerMuted;
    });
  }, [speakerMuted]);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    isSharingRef.current = isSharingScreen;
  }, [isSharingScreen]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    revealedRef.current = revealed;
  }, [revealed]);

  useEffect(() => {
    topicFilterRef.current = topicFilter;
  }, [topicFilter]);

  useEffect(() => {
    subtopicFilterRef.current = subtopicFilter;
  }, [subtopicFilter]);

  useEffect(() => {
    mixSelectionsRef.current = mixSelections;
  }, [mixSelections]);

  useEffect(() => {
    answerStateRef.current = answerState;
  }, [answerState]);

  useEffect(() => {
    draftAnswersRef.current = draftAnswers;
  }, [draftAnswers]);

  useEffect(() => {
    lockedQuestionsRef.current = lockedQuestions;
  }, [lockedQuestions]);

  useEffect(() => {
    studyAnswersRef.current = studyAnswers;
  }, [studyAnswers]);

  useEffect(() => {
    roomPageRef.current = roomPage;
  }, [roomPage]);

  useEffect(() => {
    nicknameRef.current = nickname;
  }, [nickname]);

  useEffect(() => {
    isHostRef.current = isHost;
  }, [isHost]);

  useEffect(() => {
    isPublicRef.current = isPublic;
  }, [isPublic]);

  // Keep screen share <video> srcObject synced and expose read-only media diagnostics
  useEffect(() => {
    const videoEl = screenVideoRef.current;
    remoteScreenStreamRef.current = remoteScreenStream;
    if (!videoEl) return;
    const stream = localScreenStream ?? remoteScreenStream ?? null;
    void attachAndPlayRemoteVideo(videoEl, stream);
  }, [localScreenStream, remoteScreenStream, remoteScreenPresenter]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as unknown as Record<string, unknown>).__dpnStudyMediaDiag = () => ({
      roomCode: roomCodeRef.current,
      userId: userIdRef.current,
      isHost: isHostRef.current,
      realtimeStatus: roomRealtimeStatusRef.current,
      micEnabled: micEnabledRef.current,
      speakerMuted: speakerMutedRef.current,
      isSharingScreen: isSharingRef.current,
      roomAudioSharing: Boolean(roomAudioStreamRef.current),
      remoteScreenActive: Boolean(remoteScreenStreamRef.current),
      localMicTracks: localStreamRef.current?.getAudioTracks().map((t) => ({ id: t.id, readyState: t.readyState, enabled: t.enabled, settings: t.getSettings?.() })) ?? [],
      localMusicTracks: roomAudioStreamRef.current?.getAudioTracks().map((t) => ({ id: t.id, readyState: t.readyState, enabled: t.enabled })) ?? [],
      localScreenTracks: localScreenRef.current?.getVideoTracks().map((t) => ({ id: t.id, readyState: t.readyState, enabled: t.enabled })) ?? [],
      voicePeers: Array.from(peerConnectionsRef.current.entries()).map(([id, pc]) => ({
        id,
        connectionState: pc.connectionState,
        iceConnectionState: pc.iceConnectionState,
        signalingState: pc.signalingState,
        senders: pc.getSenders().filter((s) => s.track).map((s) => `${s.track!.kind}:${s.track!.readyState}`),
        receivers: pc.getReceivers().filter((r) => r.track).map((r) => `${r.track!.kind}:${r.track!.readyState}`),
      })),
      screenPeers: Array.from(screenPeersRef.current.entries()).map(([id, pc]) => ({
        id,
        connectionState: pc.connectionState,
        iceConnectionState: pc.iceConnectionState,
        signalingState: pc.signalingState,
        senders: pc.getSenders().filter((s) => s.track).map((s) => `${s.track!.kind}:${s.track!.readyState}`),
        receivers: pc.getReceivers().filter((r) => r.track).map((r) => `${r.track!.kind}:${r.track!.readyState}`),
      })),
    });
  }, []);

  useEffect(() => {
    if (mode !== 'choose' || !supabase) return;
    return subscribeOpenRooms('study', setOpenRooms);
  }, [mode]);

  const refreshFriends = useCallback(async () => {
    if (!supabase) {
      setIsSignedIn(false);
      setMyAccountId(null);
      setFriendsError('Supabase belum dikonfigurasi untuk fitur teman.');
      return;
    }
    setFriendsLoading(true);
    setFriendsError('');
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData?.user ?? null;
      if (!user) {
        setIsSignedIn(false);
        setMyAccountId(null);
        setFriendNetwork({ friends: [], requests: [] });
        return;
      }
      setIsSignedIn(true);
      setMyAccountId(extractAccountIdFromEmail(user.email));
      const data = await loadFriendNetwork();
      setFriendNetwork(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat daftar teman.';
      if (/auth session missing/i.test(msg)) {
        setIsSignedIn(false);
        setMyAccountId(null);
      } else {
        setFriendsError(msg);
      }
    } finally {
      setFriendsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode !== 'choose' || lobbyTab !== 'friends') return;
    const refreshTimer = window.setTimeout(() => {
      void refreshFriends();
    }, 0);
    return () => window.clearTimeout(refreshTimer);
  }, [mode, lobbyTab, refreshFriends]);

  const resetStudyMixState = useCallback(() => {
    selectionReqIdRef.current += 1;
    if (roomCodeRef.current) {
      clearStudyRunOutbox(roomCodeRef.current, runIdRef.current || undefined);
      clearStudyDrafts(roomCodeRef.current, runIdRef.current || undefined);
    }
    setPendingAnswerCount(0);
    setHostOffline(false);
    setStartingMix(false);
    setMixSelections([]);
    mixSelectionsRef.current = [];
    setMixActualCounts({});
    setMixQuestionIds(null);
    mixQuestionIdsRef.current = null;
    setMixMode(false);
    setMixSourceDraft([]);
    setMixCategoryDraft([]);
    setMixSubtopicDraft([]);
    setMixDraftCounts({});
    setSubtopicFilter(null);
    setCurrentIndex(0);
    setRevealed(false);
    setAnswerState({});
    setDraftAnswers({});
    draftAnswersRef.current = {};
    setLockedQuestions({});
    lockedQuestionsRef.current = {};
    lockedAnswersByQRef.current = {};
    setStudyAnswers({});
    studyAnswersRef.current = {};
    setDiscussionFinished(false);
    setReviewIndex(null);
    setSharedSelection(null);
    setRoomSelection(null);
    selectionRef.current = null;
    setRoomPage(new Map());
    setRunId('');
    runIdRef.current = '';
    setParticipants((prev) => prev.map((p) => ({ ...p, answerState: 'waiting' })));
  }, []);

  const cleanupMedia = useCallback(() => {
    cleanMicRef.current?.cleanup();
    cleanMicRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    roomAudioStreamRef.current?.getTracks().forEach((track) => track.stop());
    roomAudioStreamRef.current = null;
    if (roomAudioRouteRef.current) releaseAudioShareRoute(roomAudioRouteRef.current);
    roomAudioRouteRef.current = '';
    localScreenRef.current?.getTracks().forEach((track) => track.stop());
    localScreenRef.current = null;
    peerConnectionsRef.current.forEach((pc) => pc.close());
    peerConnectionsRef.current.clear();
    pendingVoiceIceRef.current.clear();
    makingVoiceOfferRef.current.clear();
    micTrackIdsRef.current.clear();
    if (screenRequestTimerRef.current !== null) {
      window.clearTimeout(screenRequestTimerRef.current);
      screenRequestTimerRef.current = null;
    }
    remoteScreenStreamRef.current = null;
    screenPeersRef.current.forEach((pc) => pc.close());
    screenPeersRef.current.clear();
    pendingScreenIceRef.current.clear();
    audioElementsRef.current.forEach((audio) => {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
    });
    audioElementsRef.current.clear();
    setMicEnabled(false);
    setIsSharingScreen(false);
    setLocalScreenStream(null);
    setRemoteScreenStream(null);
    setRemoteScreenPresenter(null);
    setActiveSpeakers([]);
  }, []);

  useEffect(() => {
    return () => {
      publisherRef.current?.stop();
      channelRef.current?.unsubscribe();
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const copyAccountId = () => {
    if (!myAccountId) return;
    navigator.clipboard?.writeText(myAccountId);
    setCopiedAccountId(true);
    setTimeout(() => setCopiedAccountId(false), 1500);
  };

  const handleLookupFriend = async () => {
    const raw = searchId.trim();
    if (!raw) return;
    setSearchingFriend(true);
    setFriendsError('');
    setFriendNotice('');
    setLookupResult(null);
    setLookupEmpty(false);
    try {
      const found = await lookupFriendById(raw);
      if (found) {
        setLookupResult(found);
      } else {
        setLookupEmpty(true);
      }
    } catch (err) {
      setFriendsError(err instanceof Error ? err.message : 'Pencarian akun gagal.');
    } finally {
      setSearchingFriend(false);
    }
  };

  const handleSendFriendRequest = async (target: FriendLookupResult) => {
    setSendingRequest(true);
    setFriendsError('');
    setFriendNotice('');
    try {
      await sendFriendRequest(target.userId);
      setFriendNotice(`Permintaan teman terkirim ke ${target.nickname}!`);
      setLookupResult(null);
      setSearchId('');
      await refreshFriends();
    } catch (err) {
      setFriendsError(err instanceof Error ? err.message : 'Gagal mengirim permintaan teman.');
    } finally {
      setSendingRequest(false);
    }
  };

  const handleRespondRequest = async (requestId: string, accept: boolean) => {
    setBusyRequestId(requestId);
    setFriendsError('');
    setFriendNotice('');
    try {
      await respondToFriendRequest(requestId, accept);
      setFriendNotice(accept ? 'Permintaan teman diterima!' : 'Permintaan teman ditolak.');
      await refreshFriends();
    } catch (err) {
      setFriendsError(err instanceof Error ? err.message : 'Gagal memproses permintaan teman.');
    } finally {
      setBusyRequestId('');
    }
  };

  const send = (event: string, payload: unknown) =>
    channelRef.current?.send({ type: 'broadcast', event, payload });

  const buildRoomSnapshot = useCallback((): StudyRoomSnapshot => ({
    roomCode: roomCodeRef.current,
    hostId: hostIdRef.current,
    hostNickname: nicknameRef.current || 'Host',
    mode: modeRef.current === 'exam' ? 'exam' : 'waiting',
    runId: runIdRef.current,
    currentIndex: currentIndexRef.current,
    revealed: revealedRef.current,
    discussionFinished: finishedRef.current,
    topicFilter: String(topicFilterRef.current),
    subtopicFilter: subtopicFilterRef.current,
    mixSelections: mixSelectionsRef.current,
    mixQuestionIds: mixQuestionIdsRef.current,
    selection: selectionRef.current,
    lockedQuestions: lockedQuestionsRef.current,
    lockedAnswersByQ: lockedAnswersByQRef.current,
    updatedAt: Date.now(),
  }), []);

  const persistRoomSnapshot = useCallback(() => {
    if (!roomCodeRef.current || userIdRef.current !== hostIdRef.current) return;
    const snap = buildRoomSnapshot();
    void pushStudyRoomSnapshot(snap, hostResumeTokenRef.current || undefined).catch(() => {});
  }, [buildRoomSnapshot]);

  const flushPendingAnswers = useCallback(async (opts?: { broadcast?: boolean }) => {
    const code = roomCodeRef.current;
    const currentRun = runIdRef.current;
    if (!code || flushingOutboxRef.current) return;
    const pending = getPendingStudyAnswers(code, currentRun || undefined);
    setPendingAnswerCount(pending.length);
    if (!pending.length) return;
    flushingOutboxRef.current = true;
    try {
      if (opts?.broadcast !== false && channelRef.current) {
        for (const entry of pending) {
          void channelRef.current.send({
            type: 'broadcast',
            event: 'study_answer',
            payload: {
              userId: entry.userId,
              nickname: entry.nickname,
              option: entry.option,
              index: entry.index,
              questionId: entry.questionId,
            },
          });
        }
      }
      const res = await pushStudyAnswersToServer(pending).catch(() => null);
      if (res?.ok && res.ackKeys.length) {
        markStudyAnswersSynced(res.ackKeys);
      }
    } finally {
      flushingOutboxRef.current = false;
      setPendingAnswerCount(getPendingStudyAnswers(code, runIdRef.current || undefined).length);
    }
  }, []);

  const dispatchConnectionEvent = useCallback((event: ConnectionTransitionEvent, reason?: string) => {
    const next = reduceStudyConnectionStatus(roomRealtimeStatusRef.current, event);
    const classified = reason ? classifyRecoveryError(reason) : undefined;
    diagRef.current = recordDiagnosticTransition(diagRef.current, {
      status: next,
      attempt: next === 'connected' ? 0 : reconnectAttemptRef.current,
      reason: reason ?? event.type,
      errorKind: classified?.kind,
      lastError: next === 'connected' ? '' : (classified?.message ?? undefined),
    });
    if (next !== roomRealtimeStatusRef.current) {
      roomRealtimeStatusRef.current = next;
      setRoomRealtimeStatus(next);
    }
    setDiagHint(formatDiagnosticHint(diagRef.current));
  }, []);

  const syncFromServer = useCallback(async (codeOverride?: string): Promise<boolean> => {
    const code = (codeOverride ?? roomCodeRef.current).trim().toUpperCase();
    if (!code) return false;
    try {
      const data = await fetchStudyRoomSync(code, runIdRef.current || undefined);
      if (roomCodeRef.current !== code) return false;
      const snap = data.snapshot;
      if (snap && snap.hostId && snap.hostId !== userIdRef.current) {
        // Authoritative server state when a participant is waiting, reconnecting, or catching up.
        if (snap.mode === 'waiting' && modeRef.current === 'exam') {
          clearRoomRecovery('study', code);
          resetStudyMixState();
          modeRef.current = 'waiting';
          setMode('waiting');
          return true;
        }
        const isNewRun = Boolean(snap.runId && snap.runId !== runIdRef.current);
        if (isNewRun && snap.selection?.ids?.length) {
          runIdRef.current = snap.runId;
          setRunId(snap.runId);
          selectionRef.current = snap.selection;
          setSharedSelection(snap.selection);
          setRoomSelection(snap.selection);
          setRoomPage(new Map());
          const restoredDrafts = readStudyDrafts(code, snap.runId);
          draftAnswersRef.current = restoredDrafts;
          setDraftAnswers(restoredDrafts);
          setDiscussionFinished(Boolean(snap.discussionFinished));
          finishedRef.current = Boolean(snap.discussionFinished);
          setReviewIndex(null);
        } else if (!selectionRef.current?.ids?.length && snap.selection?.ids?.length) {
          selectionRef.current = snap.selection;
          setSharedSelection(snap.selection);
          setRoomSelection(snap.selection);
        }
        if (snap.mode === 'exam' && snap.selection?.ids?.length) {
          const maxIdx = Math.max(0, snap.selection.ids.length - 1);
          const serverIdx = Math.min(Math.max(0, Number(snap.currentIndex ?? 0)), maxIdx);
          if (modeRef.current !== 'exam') {
            modeRef.current = 'exam';
            setMode('exam');
          }
          if (serverIdx !== currentIndexRef.current || isNewRun) {
            currentIndexRef.current = serverIdx;
            setCurrentIndex(serverIdx);
            const targetId = snap.selection.ids[serverIdx];
            const targetAnswers = targetId ? lockedAnswersByQRef.current[targetId] ?? {} : {};
            setAnswerState(targetAnswers);
            setParticipants((prev) =>
              prev.map((p) => ({ ...p, answerState: targetAnswers[p.userId] ? 'answered' : 'waiting' }))
            );
          }
          const targetId = snap.selection.ids[serverIdx];
          const serverRevealed = Boolean(snap.revealed || (targetId && snap.lockedQuestions?.[targetId]));
          if (serverRevealed !== revealedRef.current || isNewRun) {
            revealedRef.current = serverRevealed;
            setRevealed(serverRevealed);
          }
        }
        if (snap.discussionFinished) {
          setDiscussionFinished(true);
          finishedRef.current = true;
        }
        if (snap.lockedQuestions && Object.keys(snap.lockedQuestions).length) {
          const nextLocked = { ...lockedQuestionsRef.current, ...snap.lockedQuestions };
          lockedQuestionsRef.current = nextLocked;
          setLockedQuestions(nextLocked);
        }
      }
      if (data.answersByQ && Object.keys(data.answersByQ).length) {
        lockedAnswersByQRef.current = mergeLockedAnswersByQuestion(
          lockedAnswersByQRef.current,
          data.answersByQ
        );
        const uid = userIdRef.current;
        const myServerAnswers: StudyAnswers = {};
        for (const [qId, userMap] of Object.entries(data.answersByQ)) {
          if (userMap[uid]) myServerAnswers[qId] = userMap[uid];
        }
        const activeRun = runIdRef.current || snap?.runId || '';
        const myLocalStored = activeRun ? getStoredRunAnswers(code, activeRun, uid) : {};
        const mergedMine = mergeStudyAnswers(studyAnswersRef.current, myLocalStored, myServerAnswers);
        studyAnswersRef.current = mergedMine;
        setStudyAnswers(mergedMine);
        const activeQId = selectionRef.current?.ids[currentIndexRef.current];
        if (activeQId && lockedAnswersByQRef.current[activeQId]) {
          const qAnswers = lockedAnswersByQRef.current[activeQId];
          setAnswerState(qAnswers);
          setParticipants((prev) =>
            prev.map((p) => ({ ...p, answerState: qAnswers[p.userId] ? 'answered' : 'waiting' }))
          );
        }
      }
      return true;
    } catch {
      // Best-effort server sync; local outbox remains intact. Signal failure so
      // callers never falsely report `connected` when Wi-Fi is up without internet.
      return false;
    }
  }, [resetStudyMixState]);

  const commitDraftAnswer = useCallback((questionId: string, questionIndex: number) => {
    const draftOption = draftAnswersRef.current[questionId];
    if (!draftOption) return;
    const existingLocked = studyAnswersRef.current[questionId];
    const finalOption = existingLocked || draftOption;
    const question = roomPageRef.current.get(questionId);
    if (question) {
      const scoreQuestion: ScoreQuestion = {
        id: question.id, kategori: question.kategori, jawaban: question.jawaban,
        tkpScores: question.tkpScores, scoreScale: question.scoreScale,
      };
      setScoreQuestions((prev) => new Map(prev).set(scoreQuestion.id, scoreQuestion));
    }
    const uid = userIdRef.current;
    const code = roomCodeRef.current;
    const currentRun = runIdRef.current;
    if (!existingLocked) {
      const nextStudyAnswers = { ...studyAnswersRef.current, [questionId]: finalOption };
      studyAnswersRef.current = nextStudyAnswers;
      setStudyAnswers(nextStudyAnswers);
    }
    const prevByQ = lockedAnswersByQRef.current[questionId] ?? {};
    lockedAnswersByQRef.current[questionId] = { ...prevByQ, [uid]: finalOption };
    const currentId = selectionRef.current?.ids[currentIndexRef.current];
    if (!currentId || currentId === questionId) {
      setAnswerState((prev) => ({ ...prev, [uid]: finalOption }));
      setParticipants((prev) =>
        prev.map((p) => (p.userId === uid ? { ...p, answerState: 'answered' } : p))
      );
    }
    if (code && currentRun) {
      enqueueStudyAnswer({
        roomCode: code,
        runId: currentRun,
        userId: uid,
        nickname: nicknameRef.current || 'Pejuang',
        questionId,
        index: questionIndex,
        option: finalOption,
        lockedAt: Date.now(),
      });
      setPendingAnswerCount(getPendingStudyAnswers(code, currentRun).length);
      void flushPendingAnswers({ broadcast: true });
    } else {
      channelRef.current?.send({
        type: 'broadcast',
        event: 'study_answer',
        payload: {
          userId: uid,
          nickname: nicknameRef.current,
          option: finalOption,
          index: questionIndex,
          questionId,
        },
      });
    }
  }, [flushPendingAnswers]);

  const scheduleAutoReconnectRef = useRef<(() => void) | null>(null);

  const reconnectRoomChannel = useCallback(async (opts?: { manual?: boolean }) => {
    const code = roomCodeRef.current;
    if (!supabase || !code || modeRef.current === 'choose' || intentionalExitRef.current) return;
    if (opts?.manual && typeof navigator !== 'undefined' && !navigator.onLine) {
      dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
      setError('Perangkat masih offline. Nyalakan Wi-Fi atau data seluler, lalu tekan Refresh Jaringan lagi.');
      return;
    }
    if (reconnectingRef.current) return;
    if (opts?.manual) {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      reconnectAttemptRef.current = 0;
      setReconnectAttempt(0);
    }
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    const seq = ++reconnectSeqRef.current;
    reconnectingRef.current = true;
    dispatchConnectionEvent({ type: 'RECONNECT_START' });

    // Stop reconnect loop immediately if the server says this room was dissolved.
    const dirCheck = await fetchRoomDirectoryEntry('study', code).catch(() => null);
    if (seq !== reconnectSeqRef.current || intentionalExitRef.current) {
      reconnectingRef.current = false;
      return;
    }
    if (dirCheck?.status === 'dissolved') {
      reconnectingRef.current = false;
      purgeClosedRoom('study', code);
      clearRoomRecovery('study', code);
      dispatchConnectionEvent({ type: 'CHANNEL_LOST' });
      setError('Room sudah ditutup oleh host.');
      return;
    }

    const authCheck = await refreshRealtimeAuthForReconnect();
    if (!authCheck.ok) {
      diagRef.current = recordDiagnosticTransition(diagRef.current, {
        status: 'disconnected',
        errorKind: authCheck.errorKind,
        lastError: authCheck.errorMessage,
        reason: authCheck.errorMessage,
      });
      setDiagHint(formatDiagnosticHint(diagRef.current));
    } else if (authCheck.refreshed) {
      diagRef.current = recordDiagnosticTransition(diagRef.current, {
        status: 'reconnecting',
        authRefreshedAtMs: Date.now(),
        reason: 'Token auth diperbarui sebelum rejoin',
      });
    }

    const oldChannel = channelRef.current;
    channelRef.current = null;
    if (oldChannel) {
      try {
        await supabase.removeChannel(oldChannel);
      } catch {
        try { await oldChannel.unsubscribe(); } catch { /* ignore */ }
      }
    }
    if (seq !== reconnectSeqRef.current || intentionalExitRef.current || !roomCodeRef.current) {
      reconnectingRef.current = false;
      return;
    }

    const uid = userIdRef.current || getStableStudyUserId(getOrCreateUserId());
    userIdRef.current = uid;
    const amHost = uid === hostIdRef.current || isHostRef.current;
    const me: Participant = {
      userId: uid,
      nickname: nicknameRef.current || (amHost ? 'Host' : 'Pejuang'),
      isHost: amHost,
      isReady: participantsRef.current.find((item) => item.userId === uid)?.isReady ?? true,
    };

    const nextChannel = supabase.channel(`study-room-${code}`, {
      config: { presence: { key: uid } },
    });
    channelRef.current = nextChannel;
    attachRoomEventsRef.current?.(nextChannel, uid);

    nextChannel.subscribe((status) => {
      if (seq !== reconnectSeqRef.current || channelRef.current !== nextChannel) return;
      if (status === 'SUBSCRIBED') {
        dispatchConnectionEvent({ type: 'CHANNEL_SUBSCRIBED' });
        void (async () => {
          try {
            const trackStatus = await nextChannel.track(me);
            if (seq !== reconnectSeqRef.current || channelRef.current !== nextChannel) return;
            if (trackStatus !== 'ok') {
              dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
              reconnectingRef.current = false;
              scheduleAutoReconnectRef.current?.();
              return;
            }
            if (amHost) {
              setHostOffline(false);
              setError((prev) => (prev.includes('Host sedang offline') || prev.includes('Host sedang terkendala') || prev.includes('terputus') ? '' : prev));
              const snap = buildRoomSnapshot();
              await nextChannel.send({
                type: 'broadcast',
                event: 'room_state',
                payload: {
                  ...snap,
                  participants: participantsRef.current.some((p) => p.userId === uid)
                    ? participantsRef.current.map((p) => (p.userId === uid ? { ...p, ...me } : p))
                    : [me, ...participantsRef.current],
                  answerState: answerStateRef.current,
                  screenPresenter: isSharingRef.current ? nicknameRef.current : null,
                },
              });
              persistRoomSnapshot();
            } else {
              await nextChannel.send({
                type: 'broadcast',
                event: 'participant_join',
                payload: me,
              });
              await nextChannel.send({
                type: 'broadcast',
                event: 'room_sync_request',
                payload: {
                  userId: uid,
                  micEnabled: micEnabledRef.current,
                  roomAudioSharing: Boolean(roomAudioStreamRef.current),
                },
              });
            }
            await flushPendingAnswers({ broadcast: true });
            const syncOk = await syncFromServer(code);
            if (seq !== reconnectSeqRef.current || channelRef.current !== nextChannel) return;
            if (!syncOk) {
              // Wi-Fi may be connected without real internet access: NEVER report connected.
              reconnectingRef.current = false;
              dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
              scheduleAutoReconnectRef.current?.();
              return;
            }
            heartbeatFailuresRef.current = 0;
            reconnectAttemptRef.current = 0;
            setReconnectAttempt(0);
            reconnectingRef.current = false;
            setError((prev) =>
              prev.includes('CLOSED') ||
              prev.includes('CHANNEL_ERROR') ||
              prev.includes('TIMED_OUT') ||
              prev.includes('Gagal tersambung') ||
              prev.includes('terputus') ||
              prev.includes('offline') ||
              prev.includes('Host sedang')
                ? ''
                : prev
            );
            dispatchConnectionEvent({ type: 'HANDSHAKE_OK' });
            // Re-pull any active mic/music/screen-share tracks after network recovery or mobile wake.
            void nextChannel.send({
              type: 'broadcast',
              event: 'media_request',
              payload: { userId: uid },
            }).catch(() => {});
          } catch {
            if (seq !== reconnectSeqRef.current || channelRef.current !== nextChannel) return;
            reconnectingRef.current = false;
            dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
            scheduleAutoReconnectRef.current?.();
          }
        })();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        if (intentionalExitRef.current) return;
        reconnectingRef.current = false;
        dispatchConnectionEvent({ type: 'CHANNEL_LOST' });
        scheduleAutoReconnectRef.current?.();
      }
    });
  }, [buildRoomSnapshot, dispatchConnectionEvent, flushPendingAnswers, persistRoomSnapshot, syncFromServer]);

  const scheduleAutoReconnect = useCallback(() => {
    if (intentionalExitRef.current || modeRef.current === 'choose' || !roomCodeRef.current) return;
    if (reconnectTimerRef.current !== null) return;
    const delay = getReconnectDelayMs(reconnectAttemptRef.current);
    const nextAttempt = reconnectAttemptRef.current + 1;
    reconnectAttemptRef.current = nextAttempt;
    setReconnectAttempt(nextAttempt);
    reconnectTimerRef.current = window.setTimeout(() => {
      reconnectTimerRef.current = null;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
        // Keep checking slowly in case mobile OS misreports navigator.onLine.
        scheduleAutoReconnectRef.current?.();
        return;
      }
      void reconnectRoomChannel();
    }, delay);
  }, [dispatchConnectionEvent, reconnectRoomChannel]);

  useEffect(() => {
    scheduleAutoReconnectRef.current = scheduleAutoReconnect;
  }, [scheduleAutoReconnect]);

  // Mobile & laptop resume recovery + 10s end-to-end liveness heartbeat (catches Wi-Fi-ON-without-internet).
  useEffect(() => {
    if (mode === 'choose' || !roomCode) return;
    const checkOrReconnect = async () => {
      if (intentionalExitRef.current || document.visibilityState !== 'visible') return;
      if (!navigator.onLine) {
        heartbeatFailuresRef.current += 1;
        dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
        return;
      }
      const ch = channelRef.current;
      const channelState = ch ? (ch as { state?: string }).state : 'closed';
      if (!ch || channelState !== 'joined' || roomRealtimeStatusRef.current !== 'connected') {
        if (!reconnectingRef.current) void reconnectRoomChannel();
        return;
      }
      const ok = await syncFromServer(roomCode);
      if (ok) {
        heartbeatFailuresRef.current = 0;
        await flushPendingAnswers({ broadcast: false });
      } else {
        heartbeatFailuresRef.current += 1;
        dispatchConnectionEvent({ type: 'HEARTBEAT_FAIL', consecutiveFailures: heartbeatFailuresRef.current });
        if (heartbeatFailuresRef.current >= 2) {
          scheduleAutoReconnectRef.current?.();
        }
      }
    };
    const handleResume = () => {
      if (document.visibilityState !== 'visible') return;
      if (!navigator.onLine) {
        dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
        return;
      }
      void checkOrReconnect();
    };
    const handleOffline = () => {
      heartbeatFailuresRef.current = 2;
      dispatchConnectionEvent({ type: 'BROWSER_OFFLINE' });
      scheduleAutoReconnectRef.current?.();
    };
    const heartbeatTimer = window.setInterval(() => {
      void checkOrReconnect();
    }, 10_000);
    // Fast catch-up for non-host participants in case a mobile WebSocket silently drops
    // study_started / study_next broadcasts while the tab stays visible.
    const followHostCatchupTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (userIdRef.current && hostIdRef.current && userIdRef.current !== hostIdRef.current && roomCodeRef.current) {
        void syncFromServer(roomCodeRef.current);
      }
    }, 4_000);
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('pageshow', handleResume);
    window.addEventListener('focus', handleResume);
    window.addEventListener('online', handleResume);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.clearInterval(heartbeatTimer);
      window.clearInterval(followHostCatchupTimer);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('pageshow', handleResume);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('online', handleResume);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };
  }, [mode, roomCode, dispatchConnectionEvent, flushPendingAnswers, reconnectRoomChannel, syncFromServer]);

  const closeVoicePeer = (peerUserId: string) => {
    peerConnectionsRef.current.get(peerUserId)?.close();
    peerConnectionsRef.current.delete(peerUserId);
    pendingVoiceIceRef.current.delete(peerUserId);
    makingVoiceOfferRef.current.delete(peerUserId);
    audioElementsRef.current.get(peerUserId)?.remove();
    audioElementsRef.current.delete(peerUserId);
  };

  const toggleRoomSpeaker = () => {
    const nextMuted = !speakerMutedRef.current;
    speakerMutedRef.current = nextMuted;
    setSpeakerMuted(nextMuted);
    audioElementsRef.current.forEach((audio) => {
      audio.muted = nextMuted;
      if (!nextMuted) {
        void audio.play().catch(() => {
          setError('Browser memblokir suara otomatis. Ketuk Sound Room sekali lagi untuk mengizinkan audio.');
        });
      }
    });
    if (!nextMuted) {
      // Request active mic/music/screen publishers to send fresh offers (late listener & HP resume).
      send('media_request', { userId: userIdRef.current });
    }
  };

  const flushVoiceIce = async (peerUserId: string, pc: RTCPeerConnection) => {
    await flushIceCandidates(pc, pendingVoiceIceRef.current, peerUserId);
  };

  const configureVoiceRelay = async (pc: RTCPeerConnection) => {
    await applyTurnRelayConfig(pc);
  };

  // =========================================================
  // VOICE WEBRTC (Supports RECEIVE-ONLY listeners without mic!)
  // =========================================================
  const ensureVoicePeer = (peerUserId: string, initiator: boolean) => {
    if (!channelRef.current) return null;
    const existing = peerConnectionsRef.current.get(peerUserId);
    if (existing && !isFatalConnectionState(existing.connectionState)) {
      if (initiator) {
        const attachAndNegotiate = async () => {
          for (const track of localStreamRef.current?.getTracks() ?? []) {
            await attachTrackToPeer(existing, track, localStreamRef.current!);
          }
          for (const track of roomAudioStreamRef.current?.getAudioTracks() ?? []) {
            await attachTrackToPeer(existing, track, roomAudioStreamRef.current!);
          }
          if (existing.signalingState === 'stable' && !makingVoiceOfferRef.current.has(peerUserId)) {
            makingVoiceOfferRef.current.add(peerUserId);
            try {
              await configureVoiceRelay(existing);
              const offer = await existing.createOffer();
              await existing.setLocalDescription(offer);
              send('voice_offer', { targetUserId: peerUserId, fromUserId: userIdRef.current, offer });
            } finally {
              makingVoiceOfferRef.current.delete(peerUserId);
            }
          }
        };
        void attachAndNegotiate().catch(() => undefined);
      }
      return existing;
    }
    if (existing) closeVoicePeer(peerUserId);

    const pc = new RTCPeerConnection(DEFAULT_RTC_CONFIG);
    peerConnectionsRef.current.set(peerUserId, pc);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => pc.addTrack(track, localStreamRef.current!));
    }
    if (roomAudioStreamRef.current) {
      roomAudioStreamRef.current.getAudioTracks().forEach((track) => pc.addTrack(track, roomAudioStreamRef.current!));
    }

    pc.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      let audio = audioElementsRef.current.get(peerUserId);
      if (!audio) {
        audio = document.createElement('audio');
        document.body.appendChild(audio);
        audioElementsRef.current.set(peerUserId, audio);
      }
      void attachAndPlayRemoteAudio(audio, stream, !speakerMutedRef.current).then((res) => {
        if (!speakerMutedRef.current && res === 'autoplay_blocked') {
          setError('Browser HP memblokir autoplay audio. Ketuk tombol Sound Room sekali lagi untuk mendengar.');
        }
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected') {
        try {
          if (typeof pc.restartIce === 'function') pc.restartIce();
        } catch {
          // ignore
        }
        return;
      }
      if (isFatalConnectionState(pc.connectionState)) {
        closeVoicePeer(peerUserId);
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        send('voice_ice', {
          targetUserId: peerUserId,
          fromUserId: userIdRef.current,
          candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
        });
      }
    };

    if (initiator) {
      makingVoiceOfferRef.current.add(peerUserId);
      void configureVoiceRelay(pc)
        .then(() => pc.createOffer())
        .then((offer) => pc.setLocalDescription(offer).then(() => {
          send('voice_offer', { targetUserId: peerUserId, fromUserId: userIdRef.current, offer });
        }))
        .catch(() => undefined)
        .finally(() => {
          makingVoiceOfferRef.current.delete(peerUserId);
        });
    }
    return pc;
  };

  const stopRoomAudioShare = () => {
    const stream = roomAudioStreamRef.current;
    if (!stream) return;
    const trackIds = new Set(stream.getAudioTracks().map((track) => track.id));
    roomAudioStreamRef.current = null;
    stream.getTracks().forEach((track) => track.stop());
    if (roomAudioRouteRef.current) releaseAudioShareRoute(roomAudioRouteRef.current);
    roomAudioRouteRef.current = '';
    peerConnectionsRef.current.forEach((pc, peerUserId) => {
      void removeSpecificTracksFromPeer(pc, trackIds).then((changed) => {
        if (!changed || pc.signalingState !== 'stable' || makingVoiceOfferRef.current.has(peerUserId)) return;
        makingVoiceOfferRef.current.add(peerUserId);
        void configureVoiceRelay(pc)
          .then(() => pc.createOffer())
          .then((offer) => pc.setLocalDescription(offer).then(() => {
            send('voice_offer', { targetUserId: peerUserId, fromUserId: userIdRef.current, offer });
          }))
          .catch(() => undefined)
          .finally(() => {
            makingVoiceOfferRef.current.delete(peerUserId);
          });
      });
    });
    send('room_audio_leave', { userId: userIdRef.current });
  };

  const toggleRoomAudioShare = async () => {
    if (roomAudioStreamRef.current) {
      stopRoomAudioShare();
      return;
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getDisplayMedia) {
      setError('Berbagi audio room memerlukan browser Chrome/Edge terbaru dan koneksi HTTPS.');
      return;
    }
    const route = `room:${roomCode}`;
    if (!claimAudioShareRoute(route)) {
      setError('Audio sedang dibagikan ke Sound Public atau room lain. Hentikan pembagian audio itu dulu.');
      return;
    }
    setError('');
    try {
      const captured = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      captured.getVideoTracks().forEach((track) => track.stop());
      const audioTracks = captured.getAudioTracks();
      if (!audioTracks.length) {
        captured.getTracks().forEach((track) => track.stop());
        releaseAudioShareRoute(route);
        setError('Pilih tab YouTube dan aktifkan “Bagikan audio tab” pada dialog browser.');
        return;
      }
      roomAudioStreamRef.current = new MediaStream(audioTracks);
      roomAudioRouteRef.current = route;
      audioTracks[0].addEventListener('ended', stopRoomAudioShare, { once: true });
      send('room_audio_join', { userId: userIdRef.current, nickname: nicknameRef.current });
      participantsRef.current.forEach((participant) => {
        if (participant.userId !== userIdRef.current) ensureVoicePeer(participant.userId, true);
      });
    } catch (err) {
      releaseAudioShareRoute(route);
      const name = err instanceof Error ? err.name : '';
      setError(name === 'NotAllowedError' ? 'Berbagi audio room dibatalkan.' : 'Gagal mengambil audio tab untuk room.');
    }
  };

  useEffect(() => {
    const handleRoomAudioRequest = (event: Event) => {
      const detail = (event as CustomEvent<{ roomCode?: string; requestId?: string }>).detail;
      const requestedCode = detail?.roomCode?.trim().toUpperCase();
      const respond = (active: boolean, message: string) => {
        window.dispatchEvent(new CustomEvent('dpn-room-audio-share-result', {
          detail: { requestId: detail?.requestId, active, message },
        }));
      };
      if (!requestedCode || modeRef.current === 'choose' || !roomCode) {
        respond(false, 'Masuk ke lobby room dulu sebelum membagikan musik ke room.');
        return;
      }
      if (requestedCode !== roomCode.trim().toUpperCase()) {
        respond(false, 'Kode tidak cocok dengan room yang sedang dibuka. Masuk ke room tujuan dulu.');
        return;
      }
      void toggleRoomAudioShare().then(() => {
        respond(Boolean(roomAudioStreamRef.current), roomAudioStreamRef.current
          ? `Musik dibagikan ke room ${roomCode}.`
          : 'Pembagian musik room dihentikan atau tidak berhasil dimulai.');
      });
    };
    window.addEventListener('dpn-room-audio-share-request', handleRoomAudioRequest);
    return () => window.removeEventListener('dpn-room-audio-share-request', handleRoomAudioRequest);
  }, [roomCode]);

  const toggleMicrophone = async () => {
    if (micLoading) return;
    if (micEnabled) {
      // Only remove MIC tracks so shared room music keeps playing!
      const removedMicIds = new Set(micTrackIdsRef.current);
      micTrackIdsRef.current.clear();
      await Promise.allSettled(
        Array.from(peerConnectionsRef.current.values()).map((pc) =>
          removeSpecificTracksFromPeer(pc, removedMicIds)
        )
      );
      cleanMicRef.current?.cleanup();
      cleanMicRef.current = null;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      setMicEnabled(false);
      setActiveSpeakers((prev) => prev.filter((id) => id !== userIdRef.current));
      send('voice_mute', { userId: userIdRef.current });
      return;
    }
    setMicLoading(true);
    setError('');
    try {
      const acquired = await acquireMicStream();
      cleanMicRef.current?.cleanup();
      const filtered = await createCleanMicStream(acquired.stream);
      cleanMicRef.current = filtered;
      localStreamRef.current = filtered.stream;
      micTrackIdsRef.current = new Set(filtered.stream.getTracks().map((t) => t.id));
      acquired.track.addEventListener(
        'ended',
        () => {
          if (!micEnabledRef.current) return;
          const removedMicIds = new Set(micTrackIdsRef.current);
          micTrackIdsRef.current.clear();
          void Promise.allSettled(
            Array.from(peerConnectionsRef.current.values()).map((pc) =>
              removeSpecificTracksFromPeer(pc, removedMicIds)
            )
          );
          cleanMicRef.current?.cleanup();
          cleanMicRef.current = null;
          localStreamRef.current?.getTracks().forEach((t) => t.stop());
          localStreamRef.current = null;
          setMicEnabled(false);
          setActiveSpeakers((prev) => prev.filter((id) => id !== userIdRef.current));
          send('voice_mute', { userId: userIdRef.current });
          setError('Akses mikrofon terputus atau dicabut browser.');
        },
        { once: true }
      );
      if (acquired.headsetWarning) {
        setError(acquired.headsetWarning);
      }
      setMicEnabled(true);
      setActiveSpeakers((prev) => (prev.includes(userIdRef.current) ? prev : [...prev, userIdRef.current]));
      send('voice_join', { userId: userIdRef.current, nickname });

      // Upgrade existing healthy peer connections (only replace fatally dead PCs).
      participantsRef.current.forEach((p) => {
        if (p.userId === userIdRef.current) return;
        const old = peerConnectionsRef.current.get(p.userId);
        if (old && isFatalConnectionState(old.connectionState)) {
          closeVoicePeer(p.userId);
        }
        ensureVoicePeer(p.userId, true);
      });
    } catch (err) {
      setError(describeMicError(err));
    } finally {
      setMicLoading(false);
    }
  };

  // =========================================================
  // SCREEN SHARE WEBRTC (TURN relay + ICE queueing + late joiner!)
  // =========================================================
  const ensureScreenPeer = (peerUserId: string, initiator: boolean) => {
    if (!channelRef.current) return null;
    const existing = screenPeersRef.current.get(peerUserId);
    if (existing) {
      existing.close();
      screenPeersRef.current.delete(peerUserId);
    }

    const pc = new RTCPeerConnection(DEFAULT_RTC_CONFIG);
    screenPeersRef.current.set(peerUserId, pc);

    if (initiator && localScreenRef.current) {
      localScreenRef.current.getTracks().forEach((track) => pc.addTrack(track, localScreenRef.current!));
    }

    pc.ontrack = (event) => {
      if (screenRequestTimerRef.current !== null) {
        window.clearTimeout(screenRequestTimerRef.current);
        screenRequestTimerRef.current = null;
      }
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      remoteScreenStreamRef.current = stream;
      setRemoteScreenStream(stream);
      event.track.onended = () => {
        remoteScreenStreamRef.current = null;
        setRemoteScreenStream(null);
        setRemoteScreenPresenter(null);
      };
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected') {
        try {
          if (typeof pc.restartIce === 'function') pc.restartIce();
        } catch {
          // ignore
        }
        return;
      }
      if (pc.connectionState === 'failed') {
        setError('Layar gagal tersambung antarjaringan. Pastikan pengirim menekan Bagikan App ulang atau coba Refresh Jaringan.');
        pc.close();
        if (screenPeersRef.current.get(peerUserId) === pc) {
          screenPeersRef.current.delete(peerUserId);
        }
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        send('screen_ice', {
          targetUserId: peerUserId,
          fromUserId: userIdRef.current,
          candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
        });
      }
    };

    if (initiator) {
      void applyTurnRelayConfig(pc)
        .then(() => {
          if (pc.signalingState === 'closed') return null;
          return pc.createOffer();
        })
        .then((offer) => {
          if (!offer || pc.signalingState === 'closed') return;
          return pc.setLocalDescription(offer).then(() => {
            send('screen_offer', {
              targetUserId: peerUserId,
              fromUserId: userIdRef.current,
              presenterName: nicknameRef.current,
              offer,
            });
          });
        })
        .catch(() => undefined);
    }
    return pc;
  };

  const stopScreenShare = useCallback(() => {
    localScreenRef.current?.getTracks().forEach((track) => track.stop());
    localScreenRef.current = null;
    setLocalScreenStream(null);
    setIsSharingScreen(false);
    screenPeersRef.current.forEach((pc) => pc.close());
    screenPeersRef.current.clear();
    send('screen_stop', { userId: userIdRef.current });
  }, []);

  const toggleScreenShare = async () => {
    if (isSharingScreen) {
      stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError('Browser ini tidak mendukung fitur Bagikan Layar (Screen Share).');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      localScreenRef.current = stream;
      setLocalScreenStream(stream);
      setIsSharingScreen(true);
      setRemoteScreenPresenter(null);
      setRemoteScreenStream(null);
      setError('');

      // Auto-stop if user clicks browser's native "Stop sharing" button
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => stopScreenShare();
      }

      send('screen_start', { userId: userIdRef.current, presenterName: nickname });
      participantsRef.current.forEach((p) => {
        if (p.userId !== userIdRef.current) {
          ensureScreenPeer(p.userId, true);
        }
      });
    } catch {
      // User cancelled share prompt — do not show intrusive error
    }
  };

  const handleFullscreenScreen = () => {
    const el = screenVideoRef.current;
    if (!el) return;
    if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  };

  const triggerEmote = useCallback((senderName: string, emote: string) => {
    const id = `emote-${++chatIdRef.current}-${Math.random().toString(36).slice(2, 6)}`;
    const offsetX = Math.floor(Math.random() * 90) - 45;
    setChat((prev) =>
      [
        ...prev,
        {
          id,
          userId: 'emote',
          nickname: senderName || 'Pejuang',
          text: emote,
          at: Date.now(),
        },
      ].slice(-100)
    );
    setFloatingEmotes((prev) => [...prev.slice(-12), { id, nickname: senderName || 'Pejuang', emote, offsetX }]);
    window.setTimeout(() => {
      setFloatingEmotes((prev) => prev.filter((item) => item.id !== id));
    }, 2200);
  }, []);

  const attachRoomEvents = (channel: RealtimeChannel, uid: string) => {
    channel
      .on('presence', { event: 'sync' }, () => {
        const presence = channel.presenceState() as Record<string, Array<Record<string, unknown>>>;
        const knownById = new Map(participantsRef.current.map((p) => [p.userId, p]));
        const onlineParticipants = Object.values(presence).flatMap((metas) => metas.map((meta) => {
          const id = typeof meta.userId === 'string' ? meta.userId : '';
          const prev = knownById.get(id);
          return {
            userId: id,
            nickname: typeof meta.nickname === 'string' ? meta.nickname : (prev?.nickname || 'Pejuang'),
            isHost: id === hostIdRef.current,
            // Preserve authoritative server/local isReady; never revert from stale presence meta!
            isReady: prev?.isReady ?? Boolean(meta.isReady),
            answerState: prev?.answerState,
          };
        })).filter((participant) => participant.userId);
        if (onlineParticipants.length) {
          if (hostIdRef.current && onlineParticipants.some((p) => p.userId === hostIdRef.current)) {
            setHostOffline(false);
            setError((prev) => (prev.includes('Host sedang') ? '' : prev));
          }
          // Retain known host placeholder if temporarily absent during reconnect blip.
          const merged = hostIdRef.current && !onlineParticipants.some((p) => p.userId === hostIdRef.current)
            ? [...onlineParticipants, ...(knownById.has(hostIdRef.current) ? [knownById.get(hostIdRef.current)!] : [])]
            : onlineParticipants;
          participantsRef.current = merged;
          setParticipants(merged);
        }
      })
      .on('presence', { event: 'join' }, () => {
        window.setTimeout(() => {
          const presence = channel.presenceState() as Record<string, Array<Record<string, unknown>>>;
          const knownById = new Map(participantsRef.current.map((p) => [p.userId, p]));
          const onlineParticipants = Object.values(presence).flatMap((metas) => metas.map((meta) => {
            const id = typeof meta.userId === 'string' ? meta.userId : '';
            const prev = knownById.get(id);
            return {
              userId: id,
              nickname: typeof meta.nickname === 'string' ? meta.nickname : (prev?.nickname || 'Pejuang'),
              isHost: id === hostIdRef.current,
              isReady: prev?.isReady ?? Boolean(meta.isReady),
              answerState: prev?.answerState,
            };
          })).filter((participant) => participant.userId);
          if (onlineParticipants.length) {
            if (hostIdRef.current && onlineParticipants.some((p) => p.userId === hostIdRef.current)) {
              setHostOffline(false);
              setError((prev) => (prev.includes('Host sedang') ? '' : prev));
            }
            const merged = hostIdRef.current && !onlineParticipants.some((p) => p.userId === hostIdRef.current)
              ? [...onlineParticipants, ...(knownById.has(hostIdRef.current) ? [knownById.get(hostIdRef.current)!] : [])]
              : onlineParticipants;
            participantsRef.current = merged;
            setParticipants(merged);
          }
        }, 0);
      })
      .on('presence', { event: 'leave' }, () => {
        window.setTimeout(() => {
          if (channelRef.current !== channel) return;
          const presence = channel.presenceState() as Record<string, Array<Record<string, unknown>>>;
          const onlineIds = new Set(Object.values(presence).flatMap((metas) => metas.map((meta) => meta.userId).filter((id): id is string => typeof id === 'string')));
          if (hostIdRef.current && !onlineIds.has(hostIdRef.current)) {
            if (uid === hostIdRef.current) {
              setRoomRealtimeStatus('reconnecting');
              scheduleAutoReconnectRef.current?.();
              return;
            }
            // Host disconnect is NEVER a close or ready-reset signal; keep host slot & isReady intact!
            setHostOffline(true);
            setError('Host sedang terkendala jaringan. Room tetap terbuka — gunakan Refresh Jaringan bila status belum pulih.');
            const stillOnline = participantsRef.current.filter((participant) => onlineIds.has(participant.userId));
            const hostPlaceholder = participantsRef.current.find((participant) => participant.userId === hostIdRef.current);
            participantsRef.current = hostPlaceholder ? [...stillOnline, hostPlaceholder] : stillOnline;
            setParticipants(participantsRef.current);
            peerConnectionsRef.current.forEach((_pc, peerId) => {
              if (!onlineIds.has(peerId)) closeVoicePeer(peerId);
            });
            return;
          }
          participantsRef.current = participantsRef.current.filter((participant) => onlineIds.has(participant.userId) || participant.userId === hostIdRef.current);
          setParticipants(participantsRef.current);
          peerConnectionsRef.current.forEach((_pc, peerId) => {
            if (!onlineIds.has(peerId)) closeVoicePeer(peerId);
          });
        }, 0);
      })
      .on('broadcast', { event: 'room_state' }, ({ payload }) => {
        const state = payload as {
          hostId: string;
          runId?: string;
          selection?: StudyRecovery['selection'] | null;
          participants: Participant[];
          mode?: 'waiting' | 'exam';
          currentIndex: number;
          revealed: boolean;
          topicFilter?: TopicFilter;
          subtopicFilter?: string | null;
          mixSelections?: MixSelection[];
          mixQuestionIds?: string[] | null;
          discussionFinished?: boolean;
          answerState?: Record<string, string>;
          lockedQuestions?: Record<string, boolean>;
          lockedAnswersByQ?: Record<string, Record<string, string>>;
          screenPresenter?: string | null;
        };
        if (state.mode === 'exam' && state.runId && state.selection) {
          const isNewRun = state.runId !== runIdRef.current;
          const activeCode = roomCodeRef.current;
          runIdRef.current = state.runId;
          setRunId(state.runId);
          selectionRef.current = state.selection;
          setSharedSelection(state.selection);
          setRoomSelection(state.selection);
          if (state.lockedQuestions) {
            lockedQuestionsRef.current = { ...lockedQuestionsRef.current, ...state.lockedQuestions };
            setLockedQuestions(lockedQuestionsRef.current);
          }
          if (state.lockedAnswersByQ) {
            lockedAnswersByQRef.current = mergeLockedAnswersByQuestion(
              lockedAnswersByQRef.current,
              state.lockedAnswersByQ
            );
          }
          const saved = readRoomRecovery('study');
          const storedMine = activeCode ? getStoredRunAnswers(activeCode, state.runId, uid) : {};
          const storedByQ = activeCode ? getStoredRunAnswersByQuestion(activeCode, state.runId) : {};
          if (Object.keys(storedByQ).length) {
            lockedAnswersByQRef.current = mergeLockedAnswersByQuestion(lockedAnswersByQRef.current, storedByQ);
          }
          if (isNewRun) {
            setRoomPage(new Map());
            const restoredDrafts = activeCode ? readStudyDrafts(activeCode, state.runId) : {};
            draftAnswersRef.current = restoredDrafts;
            setDraftAnswers(restoredDrafts);
            const savedMine = saved?.kind === 'study' && saved.roomCode === activeCode && saved.runId === state.runId ? saved.answers : {};
            const merged = mergeStudyAnswers(savedMine, storedMine);
            studyAnswersRef.current = merged;
            setStudyAnswers(merged);
            const restoredLocked = Object.fromEntries(Object.keys(merged).map((id) => [id, true]));
            lockedQuestionsRef.current = { ...lockedQuestionsRef.current, ...restoredLocked };
            setLockedQuestions({ ...lockedQuestionsRef.current });
            if (saved?.kind === 'study' && saved.roomCode === activeCode && saved.runId !== state.runId) {
              clearRoomRecovery('study', activeCode);
            }
          } else {
            // Reconnect on the SAME runId: NEVER wipe local locked answers or drafts!
            const merged = mergeStudyAnswers(studyAnswersRef.current, storedMine);
            studyAnswersRef.current = merged;
            setStudyAnswers(merged);
            const restoredLocked = Object.fromEntries(Object.keys(merged).map((id) => [id, true]));
            lockedQuestionsRef.current = { ...lockedQuestionsRef.current, ...restoredLocked };
            setLockedQuestions({ ...lockedQuestionsRef.current });
          }
          // If the host already locked/revealed a question where this participant had a draft, commit it now!
          const activeQId = state.selection.ids[state.currentIndex];
          if (activeQId && (state.revealed || lockedQuestionsRef.current[activeQId]) && draftAnswersRef.current[activeQId]) {
            commitDraftAnswer(activeQId, state.currentIndex);
          }
          for (const [qId, isLocked] of Object.entries(lockedQuestionsRef.current)) {
            if (isLocked && draftAnswersRef.current[qId] && !studyAnswersRef.current[qId]) {
              const qIdx = state.selection.ids.indexOf(qId);
              if (qIdx >= 0) commitDraftAnswer(qId, qIdx);
            }
          }
          if (state.discussionFinished) {
            for (const [qId, opt] of Object.entries(draftAnswersRef.current)) {
              if (opt && !studyAnswersRef.current[qId]) {
                const qIdx = state.selection.ids.indexOf(qId);
                if (qIdx >= 0) commitDraftAnswer(qId, qIdx);
              }
            }
          }
          const qAnswers = activeQId ? lockedAnswersByQRef.current[activeQId] : undefined;
          if (qAnswers) {
            setAnswerState(qAnswers);
          } else if (activeQId && studyAnswersRef.current[activeQId]) {
            setAnswerState((prev) => ({ ...prev, [uid]: studyAnswersRef.current[activeQId] }));
          }
        } else if (state.mode === 'waiting') {
          selectionReqIdRef.current += 1;
          runIdRef.current = '';
          setRunId('');
          selectionRef.current = null;
          setSharedSelection(null);
          setRoomSelection(null);
          setRoomPage(new Map());
          setDraftAnswers({});
          draftAnswersRef.current = {};
          setLockedQuestions({});
          lockedQuestionsRef.current = {};
          lockedAnswersByQRef.current = {};
          setStudyAnswers({});
          studyAnswersRef.current = {};
          clearRoomRecovery('study', roomCodeRef.current);
        }
        hostIdRef.current = state.hostId;
        const amHost = state.hostId === uid;
        setIsHost(amHost);
        setIsCoHost(amHost);
        setHostOffline(false);
        setError((prev) => (prev.includes('Host sedang offline') || prev.includes('Host sedang terkendala') ? '' : prev));
        participantsRef.current = state.participants;
        setParticipants(state.participants);
        if (state.discussionFinished !== undefined) setDiscussionFinished(state.discussionFinished);
        if (state.topicFilter) setTopicFilter(state.topicFilter);
        if (state.subtopicFilter !== undefined) setSubtopicFilter(state.subtopicFilter);
        if (state.mixQuestionIds !== undefined) {
          mixQuestionIdsRef.current = state.mixQuestionIds;
          setMixQuestionIds(state.mixQuestionIds);
        }
        if (state.mixSelections) {
          mixSelectionsRef.current = state.mixSelections;
          setMixSelections(state.mixSelections);
          setMixMode(state.mixSelections.length > 0);
          if (state.mixSelections.length === 0) setMixActualCounts({});
        }
        setCurrentIndex(state.currentIndex ?? 0);
        setRevealed(Boolean(state.revealed));
        if (state.answerState) setAnswerState(state.answerState);
        if (state.mode === 'exam' || state.mode === 'waiting') {
          setMode(state.mode);
        }
        if (state.screenPresenter && state.hostId !== uid) {
          setRemoteScreenPresenter(state.screenPresenter);
          send('screen_request', { targetUserId: state.hostId, fromUserId: uid });
        }
      })
      .on('broadcast', { event: 'ready_toggle' }, ({ payload }) => {
        const { userId, isReady } = payload as { userId: string; isReady: boolean };
        const peerName =
          participantsRef.current.find((p) => p.userId === userId)?.nickname || 'Peserta';
        const prevReady = participantsRef.current.find((p) => p.userId === userId)?.isReady;
        setParticipants((prev) => {
          const next = prev.map((p) => (p.userId === userId ? { ...p, isReady: Boolean(isReady) } : p));
          participantsRef.current = next;
          return next;
        });
        if (userId === uid) setMyReady(Boolean(isReady));
        const activeCode = roomCodeRef.current;
        if (activeCode) {
          void fetchRoomDirectoryEntry('study', activeCode).then((entry) => {
            if (entry) applyStudyDirectoryEntryRef.current?.(entry);
          });
        }
        if (prevReady !== Boolean(isReady)) {
          setChat((prev) =>
            [
              ...prev,
              {
                id: `sys-ready-${++chatIdRef.current}`,
                userId: 'system',
                nickname: 'Sistem',
                text: isReady ? `✅ ${peerName} siap mulai diskusi!` : `⏳ ${peerName} belum siap.`,
                at: Date.now(),
              },
            ].slice(-100)
          );
        }
      })
      .on('broadcast', { event: 'transfer_host' }, ({ payload }) => {
        const { newHostId } = payload as { newHostId: string };
        hostIdRef.current = newHostId;
        const amHost = newHostId === uid;
        setIsHost(amHost);
        setIsCoHost(amHost);
        // Preserve EVERY participant's server isReady status across host transfer!
        setParticipants((prev) => {
          const next = prev.map((p) => ({
            ...p,
            isHost: p.userId === newHostId,
          }));
          participantsRef.current = next;
          return next;
        });
        const activeCode = roomCodeRef.current;
        if (activeCode) {
          void fetchRoomDirectoryEntry('study', activeCode).then((entry) => {
            if (entry) applyStudyDirectoryEntryRef.current?.(entry);
          });
        }
      })
      .on('broadcast', { event: 'topic_change' }, ({ payload }) => {
        const { topic } = payload as { topic: TopicFilter };
        setTopicFilter(topic);
        setMixMode(false);
        setMixSelections([]);
        setMixActualCounts({});
        mixSelectionsRef.current = [];
        mixQuestionIdsRef.current = null;
        setMixQuestionIds(null);
        setSubtopicFilter(null);
        setCurrentIndex(0);

        setRevealed(false);
        setAnswerState({});
      })
      .on('broadcast', { event: 'subtopic_change' }, ({ payload }) => {
        const { subtopic, runId: nextRunId, selection: nextSelection } = payload as {
          subtopic: string | null;
          runId?: string;
          selection?: StudyRecovery['selection'] | null;
        };
        if (nextRunId) {
          runIdRef.current = nextRunId;
          setRunId(nextRunId);
        }
        if (nextSelection) {
          selectionRef.current = nextSelection;
          setSharedSelection(nextSelection);
          setRoomSelection(nextSelection);
          setRoomPage(new Map());
        }
        setDiscussionFinished(false);
        setReviewIndex(null);
        if (subtopic !== null) {
          setDraftAnswers({});
          draftAnswersRef.current = {};
          setLockedQuestions({});
          lockedQuestionsRef.current = {};
          lockedAnswersByQRef.current = {};
          setStudyAnswers({});
          studyAnswersRef.current = {};
        }
        setSubtopicFilter(subtopic);
        setCurrentIndex(0);

        setRevealed(false);
        setAnswerState({});
        setParticipants((prev) => prev.map((p) => ({ ...p, answerState: 'waiting' })));
      })
      .on('broadcast', { event: 'mix_change' }, ({ payload }) => {
        const { selections = [], questionIds = null } = payload as { selections?: MixSelection[]; questionIds?: string[] | null };
        mixSelectionsRef.current = selections;
        mixQuestionIdsRef.current = questionIds;
        setMixQuestionIds(questionIds);
        setMixSelections(selections);
        if (selections.length === 0) setMixActualCounts({});
        setMixMode(selections.length > 0);
        setCurrentIndex(0);

        setRevealed(false);
        setAnswerState({});
      })
      .on('broadcast', { event: 'arena_team' }, ({ payload }) => {
        const { userId, team } = payload as { userId: string; team: 'A' | 'B' | null };
        setParticipants((prev) =>
          prev.map((p) => (p.userId === userId ? { ...p, team } : p))
        );
      })
      .on('broadcast', { event: 'participant_join' }, ({ payload }) => {
        const participant = payload as Participant;
        const alreadyIn = participantsRef.current.some((p) => p.userId === participant.userId);
        const nextParticipants = alreadyIn
          ? participantsRef.current.map((p) => (p.userId === participant.userId ? { ...p, ...participant } : p))
          : [...participantsRef.current, participant];
        participantsRef.current = nextParticipants;
        setParticipants(nextParticipants);
        if (participant.userId !== uid && uid === hostIdRef.current) {
          send('room_state', {
            ...buildRoomSnapshot(),
            participants: nextParticipants,
            answerState: answerStateRef.current,
            screenPresenter: isSharingRef.current ? nicknameRef.current : null,
          });
        }
        if (!alreadyIn && participant.userId !== uid) {
          setChat((prev) =>
            [
              ...prev,
              {
                id: `sys-join-${++chatIdRef.current}`,
                userId: 'system',
                nickname: 'Sistem',
                text: `👋 ${participant.nickname} masuk ke room.`,
                at: Date.now(),
              },
            ].slice(-100)
          );
        }
        // If I am currently speaking or sharing screen, push my stream to the newly joined listener!
        if (participant.userId !== uid) {
          if ((micEnabledRef.current && localStreamRef.current) || roomAudioStreamRef.current) {
            ensureVoicePeer(participant.userId, true);
          }
          if (isSharingRef.current && localScreenRef.current) {
            ensureScreenPeer(participant.userId, true);
          }
        }
      })
      .on('broadcast', { event: 'room_sync_request' }, ({ payload }) => {
        const request = payload as { userId?: string; micEnabled?: boolean; roomAudioSharing?: boolean };
        if (uid === hostIdRef.current && request.userId) {
          send('room_state', {
            ...buildRoomSnapshot(),
            participants: participantsRef.current,
            answerState: answerStateRef.current,
            screenPresenter: isSharingRef.current ? nicknameRef.current : null,
          });
          if ((micEnabledRef.current && localStreamRef.current) || roomAudioStreamRef.current) {
            ensureVoicePeer(request.userId, true);
          }
          if (isSharingRef.current && localScreenRef.current) {
            ensureScreenPeer(request.userId, true);
          }
        }
      })
      .on('broadcast', { event: 'participant_leave' }, ({ payload }) => {
        const { userId } = payload as { userId: string };
        const peerName = participantsRef.current.find((p) => p.userId === userId)?.nickname;
        setParticipants((prev) => {
          const next = prev.filter((p) => p.userId !== userId);
          participantsRef.current = next;
          return next;
        });
        setActiveSpeakers((prev) => prev.filter((id) => id !== userId));
        closeVoicePeer(userId);
        pendingScreenIceRef.current.delete(userId);
        const leavingScreenPc = screenPeersRef.current.get(userId);
        if (leavingScreenPc) {
          leavingScreenPc.close();
          screenPeersRef.current.delete(userId);
        }
        if (peerName) {
          setChat((prev) =>
            [
              ...prev,
              {
                id: `sys-leave-${++chatIdRef.current}`,
                userId: 'system',
                nickname: 'Sistem',
                text: `🚪 ${peerName} keluar dari room.`,
                at: Date.now(),
              },
            ].slice(-100)
          );
        }
      })
      .on('broadcast', { event: 'room_rejected' }, ({ payload }) => {
        const rejection = payload as { userId: string; reason: string };
        if (rejection.userId === uid) {
          setError(rejection.reason);
          setMode('choose');
          channel.unsubscribe();
        }
      })
      .on('broadcast', { event: 'study_answer' }, ({ payload }) => {
        const answer = payload as { userId: string; option: string; index: number; questionId?: string };
        const qId = answer.questionId ?? selectionRef.current?.ids[answer.index];
        if (qId) {
          const prevByQ = lockedAnswersByQRef.current[qId] ?? {};
          lockedAnswersByQRef.current[qId] = { ...prevByQ, [answer.userId]: answer.option };
        }
        const activeId = selectionRef.current?.ids[currentIndexRef.current];
        if (!qId || !activeId || qId === activeId) {
          setAnswerState((prev) => ({ ...prev, [answer.userId]: answer.option }));
          setParticipants((prev) =>
            prev.map((p) => (p.userId === answer.userId ? { ...p, answerState: 'answered' } : p))
          );
        }
      })
      .on('broadcast', { event: 'study_next' }, ({ payload }) => {
        const next = payload as { currentIndex: number; revealed: boolean; runId?: string };
        const needsCatchup =
          modeRef.current !== 'exam' ||
          !selectionRef.current?.ids?.length ||
          (next.runId && next.runId !== runIdRef.current);
        if (needsCatchup) {
          void syncFromServer();
        }
        const targetId = selectionRef.current?.ids[next.currentIndex];
        const targetLocked = Boolean(targetId && lockedQuestionsRef.current[targetId]);
        const targetAnswers = targetId ? lockedAnswersByQRef.current[targetId] ?? {} : {};
        currentIndexRef.current = next.currentIndex;
        setCurrentIndex(next.currentIndex);
        if (selectionRef.current?.ids?.length && modeRef.current !== 'exam') {
          modeRef.current = 'exam';
          setMode('exam');
        }
        revealedRef.current = next.revealed || targetLocked;
        setRevealed(next.revealed || targetLocked);
        setAnswerState(targetAnswers);
        setParticipants((prev) =>
          prev.map((p) => ({ ...p, answerState: targetAnswers[p.userId] ? 'answered' : 'waiting' }))
        );
      })
      .on('broadcast', { event: 'study_reveal' }, ({ payload }) => {
        const data = (payload ?? {}) as { currentIndex?: number; questionId?: string };
        const idx = data.currentIndex ?? currentIndexRef.current;
        const qId = data.questionId ?? selectionRef.current?.ids[idx];
        if (qId) {
          const nextLocked = { ...lockedQuestionsRef.current, [qId]: true };
          lockedQuestionsRef.current = nextLocked;
          setLockedQuestions(nextLocked);
          commitDraftAnswer(qId, idx);
        }
        revealedRef.current = true;
        setRevealed(true);
      })
      .on('broadcast', { event: 'study_finished' }, () => {
        const ids = selectionRef.current?.ids ?? [];
        for (const [qId, opt] of Object.entries(draftAnswersRef.current)) {
          if (opt && !studyAnswersRef.current[qId]) {
            const qIdx = ids.indexOf(qId);
            if (qIdx >= 0) commitDraftAnswer(qId, qIdx);
          }
        }
        void flushPendingAnswers({ broadcast: true }).then(() => syncFromServer());
        setDiscussionFinished(true);
        finishedRef.current = true;
        setReviewIndex(null);
      })
      .on('broadcast', { event: 'back_to_lobby' }, () => {
        clearRoomRecovery('study', roomCodeRef.current);
        resetStudyMixState();
        setMode('waiting');
      })
      .on('broadcast', { event: 'study_started' }, ({ payload }) => {
        const started = payload as { currentIndex?: number; runId?: string; selection?: StudyRecovery['selection'] };
        const isNewRun = Boolean(started.runId && started.runId !== runIdRef.current);
        if (started.runId) {
          runIdRef.current = started.runId;
          setRunId(started.runId);
        }
        if (started.selection?.ids?.length) {
          selectionRef.current = started.selection;
          setSharedSelection(started.selection);
          setRoomSelection(started.selection);
          if (isNewRun) setRoomPage(new Map());
        } else {
          // Large selections are fetched directly from server so broadcast frames never drop on mobile.
          void syncFromServer();
        }
        setDiscussionFinished(false);
        finishedRef.current = false;
        setReviewIndex(null);
        setDraftAnswers({});
        draftAnswersRef.current = {};
        setLockedQuestions({});
        lockedQuestionsRef.current = {};
        lockedAnswersByQRef.current = {};
        setStudyAnswers({});
        studyAnswersRef.current = {};
        const startIdx = Math.max(0, Number(started.currentIndex ?? 0));
        currentIndexRef.current = startIdx;
        setCurrentIndex(startIdx);
        revealedRef.current = false;
        setRevealed(false);
        setAnswerState({});
        setParticipants((prev) => prev.map((p) => ({ ...p, answerState: 'waiting' })));
        modeRef.current = 'exam';
        setMode('exam');
      })
      .on('broadcast', { event: 'chat_message' }, ({ payload }) => {
        setChat((prev) => [...prev, payload as ChatMessage].slice(-100));
      })
      .on('broadcast', { event: 'emote' }, ({ payload }) => {
        const data = payload as { nickname?: string; emote?: string };
        if (data?.emote) {
          triggerEmote(data.nickname || 'Pejuang', data.emote);
        }
      })
      // --- Voice WebRTC Signaling (listeners WITHOUT mic still receive offers & hear speakers!) ---
      .on('broadcast', { event: 'media_request' }, ({ payload }) => {
        const req = payload as { userId?: string };
        if (!req?.userId || req.userId === uid) return;
        if (localStreamRef.current || roomAudioStreamRef.current) {
          ensureVoicePeer(req.userId, true);
        }
        if (localScreenRef.current) {
          ensureScreenPeer(req.userId, true);
        }
      })
      .on('broadcast', { event: 'voice_join' }, ({ payload }) => {
        const peer = payload as { userId: string };
        setActiveSpeakers((prev) => (prev.includes(peer.userId) ? prev : [...prev, peer.userId]));
      })
      .on('broadcast', { event: 'voice_mute' }, ({ payload }) => {
        const peer = payload as { userId: string };
        setActiveSpeakers((prev) => prev.filter((id) => id !== peer.userId));
      })
      .on('broadcast', { event: 'voice_offer' }, ({ payload }) => {
        const offer = payload as {
          targetUserId: string;
          fromUserId: string;
          offer: RTCSessionDescriptionInit;
        };
        if (offer.targetUserId !== uid) return;
        const pc = ensureVoicePeer(offer.fromUserId, false);
        if (!pc) return;
        const offerCollision = makingVoiceOfferRef.current.has(offer.fromUserId) || pc.signalingState !== 'stable';
        const polite = isPolitePeer(uid, offer.fromUserId);
        if (offerCollision && !polite) return;

        const handle = async () => {
          await configureVoiceRelay(pc);
          if (offerCollision && polite) {
            await Promise.all([
              pc.setLocalDescription({ type: 'rollback' }).catch(() => {}),
              pc.setRemoteDescription(offer.offer),
            ]);
          } else {
            await pc.setRemoteDescription(offer.offer);
          }
          await flushVoiceIce(offer.fromUserId, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          send('voice_answer', { targetUserId: offer.fromUserId, fromUserId: uid, answer });
        };
        void handle().catch(async () => {
          closeVoicePeer(offer.fromUserId);
          const fresh = ensureVoicePeer(offer.fromUserId, false);
          if (!fresh) return;
          await configureVoiceRelay(fresh);
          await fresh.setRemoteDescription(offer.offer);
          await flushVoiceIce(offer.fromUserId, fresh);
          const answer = await fresh.createAnswer();
          await fresh.setLocalDescription(answer);
          send('voice_answer', { targetUserId: offer.fromUserId, fromUserId: uid, answer });
        }).catch(() => undefined);
      })
      .on('broadcast', { event: 'voice_answer' }, ({ payload }) => {
        const answer = payload as {
          targetUserId: string;
          fromUserId: string;
          answer: RTCSessionDescriptionInit;
        };
        if (answer.targetUserId !== uid) return;
        const pc = peerConnectionsRef.current.get(answer.fromUserId);
        if (pc && pc.signalingState === 'have-local-offer') {
          void pc.setRemoteDescription(answer.answer).then(() => flushVoiceIce(answer.fromUserId, pc)).catch(() => undefined);
        }
      })
      .on('broadcast', { event: 'voice_ice' }, ({ payload }) => {
        const ice = payload as {
          targetUserId: string;
          fromUserId: string;
          candidate: RTCIceCandidateInit;
        };
        if (ice.targetUserId !== uid) return;
        const pc = peerConnectionsRef.current.get(ice.fromUserId);
        void queueOrAddIceCandidate(pc, pendingVoiceIceRef.current, ice.fromUserId, ice.candidate);
      })
      .on('broadcast', { event: 'voice_left' }, ({ payload }) => {
        const peer = payload as { userId: string };
        setActiveSpeakers((prev) => prev.filter((id) => id !== peer.userId));
        closeVoicePeer(peer.userId);
      })
      .on('broadcast', { event: 'room_audio_join' }, ({ payload }) => {
        const p = payload as { userId?: string; nickname?: string };
        if (!p?.userId || p.userId === uid) return;
        setActiveSpeakers((prev) => (prev.includes(p.userId!) ? prev : [...prev, p.userId!]));
        if (!speakerMutedRef.current) {
          send('media_request', { userId: uid });
        }
        setChat((prev) =>
          [
            ...prev,
            {
              id: `sys-audio-${++chatIdRef.current}`,
              userId: 'system',
              nickname: 'Sistem',
              text: `🎵 ${p.nickname || 'Pejuang'} mulai membagikan audio/musik ke room.`,
              at: Date.now(),
            },
          ].slice(-100)
        );
      })
      .on('broadcast', { event: 'room_audio_leave' }, ({ payload }) => {
        const p = payload as { userId?: string };
        if (!p?.userId) return;
        setActiveSpeakers((prev) => prev.filter((id) => id !== p.userId));
      })
      // --- Screen Share WebRTC Signaling (TURN + ICE queue + late joiner!) ---
      .on('broadcast', { event: 'screen_start' }, ({ payload }) => {
        const p = payload as { userId: string; presenterName: string };
        if (p.userId !== uid) {
          setRemoteScreenPresenter(p.presenterName);
          // Avoid tearing down the presenter's in-flight PC: only request a fresh offer
          // after a short grace window if no track/connection has arrived yet.
          if (screenRequestTimerRef.current !== null) {
            window.clearTimeout(screenRequestTimerRef.current);
          }
          screenRequestTimerRef.current = window.setTimeout(() => {
            screenRequestTimerRef.current = null;
            const pc = screenPeersRef.current.get(p.userId);
            if (!remoteScreenStreamRef.current && pc?.connectionState !== 'connected') {
              send('screen_request', { targetUserId: p.userId, fromUserId: uid });
            }
          }, 1200);
        }
      })
      .on('broadcast', { event: 'screen_request' }, ({ payload }) => {
        const p = payload as { targetUserId?: string; fromUserId?: string };
        if (p.targetUserId === uid && p.fromUserId && localScreenRef.current) {
          ensureScreenPeer(p.fromUserId, true);
        }
      })
      .on('broadcast', { event: 'screen_offer' }, ({ payload }) => {
        const offer = payload as {
          targetUserId: string;
          fromUserId: string;
          presenterName: string;
          offer: RTCSessionDescriptionInit;
        };
        if (offer.targetUserId !== uid) return;
        setRemoteScreenPresenter(offer.presenterName);
        const pc = ensureScreenPeer(offer.fromUserId, false);
        if (!pc) return;
        void applyTurnRelayConfig(pc)
          .then(() => pc.setRemoteDescription(offer.offer))
          .then(() => flushIceCandidates(pc, pendingScreenIceRef.current, offer.fromUserId))
          .then(() => pc.createAnswer())
          .then((answer) => pc.setLocalDescription(answer).then(() => {
            send('screen_answer', {
              targetUserId: offer.fromUserId,
              fromUserId: uid,
              answer,
            });
          }))
          .catch(() => undefined);
      })
      .on('broadcast', { event: 'screen_answer' }, ({ payload }) => {
        const answer = payload as {
          targetUserId: string;
          fromUserId: string;
          answer: RTCSessionDescriptionInit;
        };
        if (answer.targetUserId !== uid) return;
        const pc = screenPeersRef.current.get(answer.fromUserId);
        if (pc && pc.signalingState === 'have-local-offer') {
          void pc.setRemoteDescription(answer.answer)
            .then(() => flushIceCandidates(pc, pendingScreenIceRef.current, answer.fromUserId))
            .catch(() => undefined);
        }
      })
      .on('broadcast', { event: 'screen_ice' }, ({ payload }) => {
        const ice = payload as {
          targetUserId: string;
          fromUserId: string;
          candidate: RTCIceCandidateInit;
        };
        if (ice.targetUserId !== uid) return;
        const pc = screenPeersRef.current.get(ice.fromUserId);
        void queueOrAddIceCandidate(pc, pendingScreenIceRef.current, ice.fromUserId, ice.candidate);
      })
      .on('broadcast', { event: 'screen_stop' }, ({ payload }) => {
        const p = payload as { userId: string };
        if (p.userId !== uid) {
          if (screenRequestTimerRef.current !== null) {
            window.clearTimeout(screenRequestTimerRef.current);
            screenRequestTimerRef.current = null;
          }
          remoteScreenStreamRef.current = null;
          setRemoteScreenStream(null);
          setRemoteScreenPresenter(null);
          pendingScreenIceRef.current.delete(p.userId);
          const pc = screenPeersRef.current.get(p.userId);
          pc?.close();
          screenPeersRef.current.delete(p.userId);
        }
      })
      .on('broadcast', { event: 'room_closed' }, () => {
        const closedCode = roomCodeRef.current;
        if (closedCode) {
          purgeClosedRoom('study', closedCode);
          clearRoomRecovery('study', closedCode);
        }
        resetStudyMixState();
        setError('Room ditutup oleh host.');
        cleanupMedia();
        leaveParty();
        if (channelRef.current === channel) channelRef.current = null;
        roomCodeRef.current = '';
        setRoomCode('');
        setIsHost(false);
        setIsCoHost(false);
        setMode('choose');
        void channel.unsubscribe();
      });
  };

  useEffect(() => {
    attachRoomEventsRef.current = attachRoomEvents;
  });

  const handleCreate = (recovery?: StudyRecovery) => {
    if (!supabase) {
      setError('Study Room memerlukan koneksi Supabase.');
      return;
    }
    if (!recovery && roomCount === 0) {
      setError('Belum ada soal yang bisa dimainkan pada paket ini.');
      return;
    }
    intentionalExitRef.current = false;
    reconnectAttemptRef.current = 0;
    const uid = userIdRef.current || getStableStudyUserId(getOrCreateUserId());
    userIdRef.current = uid;
    setMyStudyUserId(uid);
    const code = recovery?.roomCode ?? generateTryoutRoomCode();
    if (!hostResumeTokenRef.current) hostResumeTokenRef.current = crypto.randomUUID();
    const me: Participant = {
      userId: uid,
      nickname,
      isHost: true,
      isReady: true,
    };
    hostIdRef.current = uid;
    roomCodeRef.current = code;
    setRoomCode(code);
    setHostOffline(false);
    roomRealtimeStatusRef.current = 'connecting';
    setRoomRealtimeStatus('connecting');
    setIsHost(true);
    setIsCoHost(true);
    setParticipants([me]);
    if (recovery) {
      runIdRef.current = recovery.runId;
      setRunId(recovery.runId);
      setSharedSelection(recovery.selection);
      setRoomSelection(recovery.selection);
      const storedMine = getStoredRunAnswers(code, recovery.runId, uid);
      const mergedAnswers = mergeStudyAnswers(recovery.answers, storedMine);
      setStudyAnswers(mergedAnswers);
      studyAnswersRef.current = mergedAnswers;
      const restoredDrafts = readStudyDrafts(code, recovery.runId);
      draftAnswersRef.current = restoredDrafts;
      setDraftAnswers(restoredDrafts);
      const restoredLocked = Object.fromEntries(Object.keys(mergedAnswers).map((id) => [id, true]));
      lockedQuestionsRef.current = restoredLocked;
      setLockedQuestions(restoredLocked);
      const restoredAnswer = mergedAnswers[recovery.selection.ids[recovery.currentIndex]];
      if (restoredAnswer) setAnswerState({ [uid]: restoredAnswer });
      setCurrentIndex(Math.min(recovery.currentIndex, Math.max(0, recovery.selection.ids.length - 1)));
      setRevealed(recovery.revealed);
      setDiscussionFinished(recovery.finished);
      setTopicFilter(recovery.topicFilter as TopicFilter);
      setSubtopicFilter(recovery.subtopicFilter);
      setMixSelections(recovery.mixSelections);
      mixSelectionsRef.current = recovery.mixSelections;
      setMixMode(recovery.mixSelections.length > 0);
      setMode('exam');
    } else {
      setMode('waiting');
    }
    setError('');
    startPartyAsHost(code, nickname || 'Host', uid);

    const prevCh = channelRef.current;
    if (prevCh) {
      channelRef.current = null;
      void supabase.removeChannel(prevCh).catch(() => {});
    }
    const channel = supabase.channel(`study-room-${code}`, {
      config: { presence: { key: uid } },
    });
    channelRef.current = channel;
    attachRoomEvents(channel, uid);
    channel.subscribe((status) => {
      if (channelRef.current !== channel) return;
      if (status === 'SUBSCRIBED') {
        dispatchConnectionEvent({ type: 'CHANNEL_SUBSCRIBED' });
        void (async () => {
          try {
            const trackStatus = await channel.track(me);
            if (channelRef.current !== channel) return;
            if (trackStatus !== 'ok') {
              dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
              scheduleAutoReconnectRef.current?.();
              return;
            }
            await channel.send({
              type: 'broadcast',
              event: 'room_state',
              payload: {
                hostId: uid,
                participants: [me],
                mode: recovery ? 'exam' : 'waiting',
                runId: recovery?.runId,
                selection: recovery?.selection,
                currentIndex: recovery?.currentIndex ?? 0,
                revealed: recovery?.revealed ?? false,
                topicFilter: recovery?.topicFilter ?? topicFilter,
                subtopicFilter: recovery?.subtopicFilter ?? subtopicFilter,
                mixSelections: recovery?.mixSelections ?? mixSelections,
                discussionFinished: recovery?.finished ?? false,
                lockedQuestions: lockedQuestionsRef.current,
                lockedAnswersByQ: lockedAnswersByQRef.current,
              },
            });
            persistRoomSnapshot();
            await flushPendingAnswers({ broadcast: true });
            const syncOk = await syncFromServer(code);
            if (channelRef.current !== channel) return;
            if (!syncOk) {
              dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
              scheduleAutoReconnectRef.current?.();
              return;
            }
            heartbeatFailuresRef.current = 0;
            reconnectAttemptRef.current = 0;
            setReconnectAttempt(0);
            dispatchConnectionEvent({ type: 'HANDSHAKE_OK' });
          } catch {
            if (channelRef.current !== channel) return;
            dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
            scheduleAutoReconnectRef.current?.();
          }
        })();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        if (intentionalExitRef.current) return;
        dispatchConnectionEvent({ type: 'CHANNEL_LOST' });
        setError(`Koneksi realtime room terputus (${status}). Menyambungkan ulang atau tekan Refresh Jaringan.`);
        scheduleAutoReconnectRef.current?.();
      } else {
        dispatchConnectionEvent({ type: 'RECONNECT_START' });
      }
    });

    void syncRoomDirectoryAction({
      action: 'register_or_update',
      kind: 'study',
      roomCode: code,
      hostUserId: uid,
      hostNickname: nickname || 'Host',
      isPublic,
      status: 'waiting',
      maxPlayers: maxParticipants,
      modeLabel: 'Diskusi',
      participants: [{ userId: uid, nickname: nickname || 'Host', isHost: true, isReady: true }],
    });

    if (isPublic) {
      publisherRef.current = startOpenRoomPublisher({
        kind: 'study',
        roomCode: code,
        hostUserId: uid,
        hostName: nickname || 'Host',
        modeLabel: 'Diskusi',
        status: 'waiting',
        playerCount: 1,
        maxPlayers: maxParticipants,
      });
    }
  };

  const applyStudyDirectoryEntry = useCallback((entry: RoomDirectoryEntryClient) => {
    const uid = userIdRef.current;
    if (entry.status === 'dissolved') {
      purgeClosedRoom('study', entry.roomCode);
      if (intentionalExitRef.current) return;
      clearRoomRecovery('study', entry.roomCode);
      resetStudyMixState();
      setError('Room telah dibubarkan oleh host.');
      cleanupMedia();
      leaveParty();
      const ch = channelRef.current;
      channelRef.current = null;
      if (ch) void ch.unsubscribe();
      roomCodeRef.current = '';
      setRoomCode('');
      setIsHost(false);
      setIsCoHost(false);
      setMode('choose');
      return;
    }
    hostIdRef.current = entry.hostUserId;
    const amHost = Boolean(uid) && entry.hostUserId === uid;
    setIsHost(amHost);
    setIsCoHost(amHost);
    const prevById = new Map(participantsRef.current.map((p) => [p.userId, p]));
    const merged: Participant[] = entry.participants.map((p) => ({
      userId: p.userId,
      nickname: p.nickname,
      isHost: p.userId === entry.hostUserId,
      isReady: Boolean(p.isReady),
      answerState: prevById.get(p.userId)?.answerState,
    }));
    if (merged.length > 0) {
      participantsRef.current = merged;
      setParticipants(merged);
      const mine = merged.find((p) => p.userId === uid);
      if (mine) setMyReady(Boolean(mine.isReady));
    }
  }, [cleanupMedia, resetStudyMixState]);

  useEffect(() => {
    applyStudyDirectoryEntryRef.current = applyStudyDirectoryEntry;
  }, [applyStudyDirectoryEntry]);

  useEffect(() => {
    if (mode === 'choose' || !roomCode) return;
    const poll = () => {
      void fetchRoomDirectoryEntry('study', roomCode).then((entry) => {
        if (entry) applyStudyDirectoryEntry(entry);
      });
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') poll();
    }, 3500);
    const onWake = () => {
      if (document.visibilityState === 'visible') poll();
    };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    window.addEventListener('online', onWake);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('online', onWake);
    };
  }, [mode, roomCode, applyStudyDirectoryEntry]);

  const handleJoin = useCallback(
    (codeOverride?: string) => {
      if (!supabase) {
        setError('Study Room memerlukan koneksi Supabase.');
        return;
      }
      const code = (codeOverride ?? joinInput).trim().toUpperCase();
      if (!code) {
        setError('Masukkan kode room.');
        return;
      }
      intentionalExitRef.current = false;
      reconnectAttemptRef.current = 0;
      const uid = userIdRef.current || getStableStudyUserId(getOrCreateUserId());
      userIdRef.current = uid;
      setMyStudyUserId(uid);

      // Check persistent directory immediately so dissolved rooms are rejected cleanly.
      void fetchRoomDirectoryEntry('study', code).then((entry) => {
        if (entry?.status === 'dissolved') {
          purgeClosedRoom('study', code);
          intentionalExitRef.current = true;
          clearRoomRecovery('study', code);
          const ch = channelRef.current;
          channelRef.current = null;
          if (ch) void ch.unsubscribe();
          setMode('choose');
          setRoomCode('');
          roomCodeRef.current = '';
          setError('Room ini sudah ditutup oleh host.');
          return;
        }
        void syncRoomDirectoryAction({
          action: 'join_participant',
          kind: 'study',
          roomCode: code,
          userId: uid,
          nickname: nickname || 'Pejuang',
        }).then((res) => {
          if (!res.ok && res.code === 'ROOM_DISSOLVED') {
            purgeClosedRoom('study', code);
            intentionalExitRef.current = true;
            clearRoomRecovery('study', code);
            const ch = channelRef.current;
            channelRef.current = null;
            if (ch) void ch.unsubscribe();
            setMode('choose');
            setRoomCode('');
            roomCodeRef.current = '';
            setError('Room ini sudah ditutup oleh host.');
            return;
          }
          if (res.entry) applyStudyDirectoryEntry(res.entry);
        });
      });
      const me: Participant = {
        userId: uid,
        nickname,
        isReady: false,
      };
      roomCodeRef.current = code;
      setRoomCode(code);
      setHostOffline(false);
      roomRealtimeStatusRef.current = 'connecting';
      setRoomRealtimeStatus('connecting');
      setIsHost(false);
      setIsCoHost(false);
      setMyReady(false);
      setError('');
      setMode('waiting');
      joinPartyAsMember(code, nickname || 'Pejuang', uid);

      const prevCh = channelRef.current;
      if (prevCh) {
        channelRef.current = null;
        void supabase.removeChannel(prevCh).catch(() => {});
      }
      const channel = supabase.channel(`study-room-${code}`, {
        config: { presence: { key: uid } },
      });
      channelRef.current = channel;
      attachRoomEvents(channel, uid);
      channel.subscribe((status) => {
        if (channelRef.current !== channel) return;
        if (status === 'SUBSCRIBED') {
          dispatchConnectionEvent({ type: 'CHANNEL_SUBSCRIBED' });
          void (async () => {
            try {
              const trackStatus = await channel.track(me);
              if (channelRef.current !== channel) return;
              if (trackStatus !== 'ok') {
                dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
                scheduleAutoReconnectRef.current?.();
                return;
              }
              await channel.send({ type: 'broadcast', event: 'participant_join', payload: me });
              await channel.send({
                type: 'broadcast',
                event: 'room_sync_request',
                payload: {
                  userId: uid,
                  micEnabled: micEnabledRef.current,
                  roomAudioSharing: Boolean(roomAudioStreamRef.current),
                },
              });
              await flushPendingAnswers({ broadcast: true });
              const syncOk = await syncFromServer(code);
              if (channelRef.current !== channel) return;
              if (!syncOk) {
                dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
                scheduleAutoReconnectRef.current?.();
                return;
              }
              heartbeatFailuresRef.current = 0;
              reconnectAttemptRef.current = 0;
              setReconnectAttempt(0);
              dispatchConnectionEvent({ type: 'HANDSHAKE_OK' });
            } catch {
              if (channelRef.current !== channel) return;
              dispatchConnectionEvent({ type: 'HANDSHAKE_FAILED' });
              scheduleAutoReconnectRef.current?.();
            }
          })();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          if (intentionalExitRef.current) return;
          dispatchConnectionEvent({ type: 'CHANNEL_LOST' });
          setError(`Gagal tersambung ke room (${status}). Menyambungkan ulang atau tekan Refresh Jaringan.`);
          scheduleAutoReconnectRef.current?.();
        } else {
          dispatchConnectionEvent({ type: 'RECONNECT_START' });
        }
      });
    },
    [joinInput, nickname] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    const code = initialJoinCode.trim().toUpperCase();
    if (!code || autoJoinCodeRef.current === code) return;
    const timer = window.setTimeout(() => {
      autoJoinCodeRef.current = code;
      setJoinInput(code);
      const recovery = requestedRoomRecovery('study', code);
      if (recovery?.kind === 'study' && recovery.isHost) handleCreate(recovery);
      else handleJoin(code);
      if (new URLSearchParams(window.location.search).has('pulihkan')) window.history.replaceState({}, '', window.location.pathname);
      onInitialJoinCodeConsumed?.();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialJoinCode, handleJoin, onInitialJoinCodeConsumed]);

  const toggleMyReady = async () => {
    const uid = userIdRef.current;
    const prevReady = myReady;
    const next = !prevReady;
    setMyReady(next);
    setParticipants((prev) => {
      const updated = prev.map((p) => (p.userId === uid ? { ...p, isReady: next } : p));
      participantsRef.current = updated;
      return updated;
    });
    const code = roomCodeRef.current;
    if (code) {
      const res = await syncRoomDirectoryAction({
        action: 'set_ready',
        kind: 'study',
        roomCode: code,
        userId: uid,
        nickname: nickname || 'Pejuang',
        isReady: next,
      });
      if (!res.ok) {
        setMyReady(prevReady);
        setParticipants((prev) => {
          const reverted = prev.map((p) => (p.userId === uid ? { ...p, isReady: prevReady } : p));
          participantsRef.current = reverted;
          return reverted;
        });
        setError(res.error || 'Gagal menyimpan status Siap ke server.');
        return;
      }
      if (res.entry) applyStudyDirectoryEntry(res.entry);
    }
    send('ready_toggle', { userId: uid, isReady: next });
  };

  const handleTransferHost = async (newHostId: string, leaveAfter = false) => {
    const uid = userIdRef.current;
    if (!isHost || newHostId === uid) return;
    const code = roomCodeRef.current;
    if (code) {
      const res = await syncRoomDirectoryAction({
        action: 'transfer_host',
        kind: 'study',
        roomCode: code,
        requesterUserId: uid,
        newHostUserId: newHostId,
      });
      if (!res.ok) {
        setError(res.error || 'Gagal memindahkan host.');
        return;
      }
      if (res.entry) applyStudyDirectoryEntry(res.entry);
    }
    hostIdRef.current = newHostId;
    setIsHost(false);
    setIsCoHost(false);
    // Preserve EVERY participant's isReady status when transferring host!
    setParticipants((prev) => {
      const next = prev.map((p) => ({
        ...p,
        isHost: p.userId === newHostId,
      }));
      participantsRef.current = next;
      return next;
    });
    send('transfer_host', { newHostId });
    if (leaveAfter) {
      setShowHostLeaveModal(false);
      await performStudyLeaveAsNonHost();
    }
  };

  const handleChangeTopicInLobby = (nextTopic: TopicFilter) => {
    if (!canControlRoom) return;
    setMixMode(false);
    setMixSelections([]);
    setMixActualCounts({});
    mixSelectionsRef.current = [];
    mixQuestionIdsRef.current = null;
    setMixQuestionIds(null);
    setTopicFilter(nextTopic);
    setSubtopicFilter(null);
    setCurrentIndex(0);

    setRevealed(false);
    setAnswerState({});
    send('topic_change', { topic: nextTopic });
    send('mix_change', { selections: [] });
  };

  const addMixSelection = async () => {
    if (!canControlRoom) return;
    const targets = mixSubtopicDraft.length
      ? mixSubtopicDraft.map((key) => ({ key, kategori: key.split('::')[0] as Kategori, subtopic: key }))
      : mixCategoryDraft.length
        ? mixCategoryDraft.map((kategori) => ({ key: kategori, kategori, subtopic: '' }))
        : [{ key: 'ALL', kategori: 'ALL' as const, subtopic: '' }];
    const additions: MixSelection[] = targets.map((target) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      sourceId: mixSourceDraft.length === 1 ? mixSourceDraft[0] : '*',
      sourceIds: [...mixSourceDraft],
      kategori: target.kategori,
      subtopic: target.subtopic,
      count: mixDraftCounts[target.key] ?? 5,
    }));
    const invalidAddition = additions.find((item) => !Number.isInteger(item.count) || item.count < 5 || item.count > 10000);
    if (invalidAddition) {
      setError('Jumlah soal tiap pilihan harus bilangan bulat antara 5 sampai 10.000.');
      return;
    }
    const next = [...mixSelectionsRef.current, ...additions];
    const result = await selectRoomSkd(topicFilter, null, next).catch(() => null);
    if (!result) { setError('Gagal memeriksa racikan soal.'); return; }
    if (result.shortage) {
      setError(
        result.shortage.available === 0
          ? 'Tidak ada soal tersedia yang belum dipakai untuk pilihan ini.'
          : `Pilihan ini hanya punya ${result.shortage.available} soal yang belum dipakai. Jumlah tiap pilihan harus minimal 5.`
      );
      return;
    }
    setMixSelections(next);
    setMixActualCounts(result.actualCounts ?? {});
    mixSelectionsRef.current = next;
    mixQuestionIdsRef.current = null;
    setMixQuestionIds(null);
    setMixMode(true);
    setError('');
    setMixSubtopicDraft([]);
    setMixDraftCounts({});
  };

  const startMixedDiscussion = async () => {
    const activeSelections = [...mixSelectionsRef.current];
    if (!canControlRoom || !activeSelections.length || startingMix) return;
    setStartingMix(true);
    const reqId = ++selectionReqIdRef.current;
    try {
      const result = await selectRoomSkd(topicFilter, null, activeSelections).catch(() => null);
      if (reqId !== selectionReqIdRef.current) return;
      if (!result) { setError('Gagal menyiapkan racikan soal.'); return; }
      if (result.shortage || !result.ids.length) {
        setError(`Soal yang tersedia untuk salah satu pilihan tinggal ${result.shortage?.available ?? 0}. Hapus pilihan tersebut dan racik ulang.`);
        return;
      }
      const questionIds = result.ids;
      const nextRunId = crypto.randomUUID();
      const nextSelection: StudyRecovery['selection'] = { ids: questionIds, groups: result.groups };
      mixSelectionsRef.current = activeSelections;
      setMixSelections(activeSelections);
      mixQuestionIdsRef.current = questionIds;
      setMixQuestionIds(questionIds);
      if (result.actualCounts) setMixActualCounts(result.actualCounts);
      runIdRef.current = nextRunId;
      setRunId(nextRunId);
      selectionRef.current = nextSelection;
      setSharedSelection(nextSelection);
      setRoomSelection(nextSelection);
      setRoomPage(new Map());
      setError('');
      setDraftAnswers({});
      draftAnswersRef.current = {};
      setLockedQuestions({});
      lockedQuestionsRef.current = {};
      lockedAnswersByQRef.current = {};
      setStudyAnswers({});
      studyAnswersRef.current = {};
        setDiscussionFinished(false);
        finishedRef.current = false;
        setReviewIndex(null);
        setMixMode(true);
        subtopicFilterRef.current = 'ALL';
        setSubtopicFilter('ALL');
        currentIndexRef.current = 0;
        setCurrentIndex(0);
        revealedRef.current = false;
        setRevealed(false);
        setAnswerState({});
        setParticipants((prev) => prev.map((p) => ({ ...p, answerState: 'waiting' })));
        await pushStudyRoomSnapshot(buildRoomSnapshot(), hostResumeTokenRef.current || undefined).catch(() => {});
        send('mix_change', { selections: activeSelections, questionIds });
        send('subtopic_change', { subtopic: 'ALL', runId: nextRunId, selection: nextSelection });
    } finally {
      setStartingMix(false);
    }
  };

  const removeMixSelection = (id: string) => {
    const next = mixSelectionsRef.current.filter((item) => item.id !== id);
    setMixSelections(next);
    mixSelectionsRef.current = next;
    setMixMode(next.length > 0);
    mixQuestionIdsRef.current = null;
    setMixQuestionIds(null);
    if (next.length === 0) {
      setMixActualCounts({});
    } else {
      setMixActualCounts((prev) => {
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });
      void selectRoomSkd(topicFilter, null, next).then((result) => {
        if (mixSelectionsRef.current === next && !result.shortage && result.actualCounts) {
          setMixActualCounts(result.actualCounts);
        }
      }).catch(() => {});
    }
    if (canControlRoom) send('mix_change', { selections: next });
  };

  const handleSelectSubtopic = async (nextSubtopic: string | null) => {
    if (!canControlRoom) return;
    if (nextSubtopic === null) {
      setSubtopicFilter(null);
      setCurrentIndex(0);

      setRevealed(false);
      setAnswerState({});
      setParticipants((prev) => prev.map((p) => ({ ...p, answerState: 'waiting' })));
      send('subtopic_change', { subtopic: null });
      return;
    }
    const reqId = ++selectionReqIdRef.current;
    const result = await selectRoomSkd(topicFilter, nextSubtopic, []).catch(() => null);
    if (reqId !== selectionReqIdRef.current) return;
    if (!result || !result.ids.length) {
      setError('Gagal memuat soal untuk materi yang dipilih.');
      return;
    }
    const nextRunId = crypto.randomUUID();
    const nextSelection: StudyRecovery['selection'] = { ids: result.ids, groups: result.groups };
    setError('');
    setDraftAnswers({});
    draftAnswersRef.current = {};
    setLockedQuestions({});
    lockedQuestionsRef.current = {};
    lockedAnswersByQRef.current = {};
    setStudyAnswers({});
    studyAnswersRef.current = {};
    setDiscussionFinished(false);
    setReviewIndex(null);
    setMixMode(false);
    setMixSelections([]);
    setMixActualCounts({});
    mixSelectionsRef.current = [];
    mixQuestionIdsRef.current = null;
    setMixQuestionIds(null);
    runIdRef.current = nextRunId;
    setRunId(nextRunId);
    selectionRef.current = nextSelection;
    setSharedSelection(nextSelection);
    setRoomSelection(nextSelection);
    setRoomPage(new Map());
    setSubtopicFilter(nextSubtopic);
    setCurrentIndex(0);

    setRevealed(false);
    setAnswerState({});
    setParticipants((prev) => prev.map((p) => ({ ...p, answerState: 'waiting' })));
    send('mix_change', { selections: [], questionIds: null });
    send('subtopic_change', { subtopic: nextSubtopic, runId: nextRunId, selection: nextSelection });
    persistRoomSnapshot();
  };

  const handleAssignTeam = (userId: string, team: 'A' | 'B' | null) => {
    if (!canControlRoom) return;
    if (team) {
      const currentCount = participants.filter((p) => p.team === team && p.userId !== userId).length;
      if (currentCount >= 3) {
        setError(`Tim ${team} sudah penuh (maksimal 3 pemain untuk 3v3).`);
        return;
      }
    }
    setError('');
    setParticipants((prev) =>
      prev.map((p) => (p.userId === userId ? { ...p, team } : p))
    );
    send('arena_team', { userId, team });
  };

  const handleAnswer = (option: string) => {
    if (!currentQuestion) return;
    if (revealedRef.current || lockedQuestionsRef.current[currentQuestion.id]) return;
    const qId = currentQuestion.id;
    const nextDrafts = { ...draftAnswersRef.current, [qId]: option };
    draftAnswersRef.current = nextDrafts;
    setDraftAnswers(nextDrafts);
    if (roomCodeRef.current && runIdRef.current) {
      saveStudyDrafts(roomCodeRef.current, runIdRef.current, nextDrafts);
    }
  };

  const canControlRoom = isHost || isCoHost;

  const revealAnswer = () => {
    if (!canControlRoom || !currentQuestion) return;
    const qId = currentQuestion.id;
    if (lockedQuestionsRef.current[qId]) return;
    const nextLocked = { ...lockedQuestionsRef.current, [qId]: true };
    lockedQuestionsRef.current = nextLocked;
    setLockedQuestions(nextLocked);
    commitDraftAnswer(qId, currentIndex);
    revealedRef.current = true;
    setRevealed(true);
    persistRoomSnapshot();
    send('study_reveal', { currentIndex, questionId: qId });
  };

  const finishDiscussion = () => {
    if (!canControlRoom) return;
    const ids = selectionRef.current?.ids ?? [];
    for (const [qId, opt] of Object.entries(draftAnswersRef.current)) {
      if (opt && !studyAnswersRef.current[qId]) {
        const qIdx = ids.indexOf(qId);
        if (qIdx >= 0) commitDraftAnswer(qId, qIdx);
      }
    }
    setDiscussionFinished(true);
    finishedRef.current = true;
    setReviewIndex(null);
    persistRoomSnapshot();
    send('study_finished', {});
    void flushPendingAnswers({ broadcast: true }).then(() => syncFromServer());
  };

  const handleBackToLobby = () => {
    if (!canControlRoom) return;
    const code = roomCodeRef.current;
    const oldRun = runIdRef.current;
    clearRoomRecovery('study', code);
    resetStudyMixState();
    setError('');
    setMode('waiting');
    modeRef.current = 'waiting';
    if (code) void clearStudyRoomServerRun(code, oldRun || undefined, 'clear_run').catch(() => {});
    send('mix_change', { selections: [], questionIds: null });
    send('back_to_lobby', {});
  };

  const prevQuestion = () => {
    if (!canControlRoom || currentIndex <= 0) return;
    const prevIndex = Math.max(0, currentIndex - 1);
    const targetId = selectionRef.current?.ids[prevIndex];
    const targetLocked = Boolean(targetId && lockedQuestionsRef.current[targetId]);
    const targetAnswers = targetId ? lockedAnswersByQRef.current[targetId] ?? {} : {};
    currentIndexRef.current = prevIndex;
    setCurrentIndex(prevIndex);
    revealedRef.current = targetLocked;
    setRevealed(targetLocked);
    setAnswerState(targetAnswers);
    setParticipants((prev) =>
      prev.map((p) => ({ ...p, answerState: targetAnswers[p.userId] ? 'answered' : 'waiting' }))
    );
    persistRoomSnapshot();
    send('study_next', { currentIndex: prevIndex, revealed: targetLocked, runId: runIdRef.current });
  };

  const nextQuestion = () => {
    if (!canControlRoom) return;
    const nextIndex = Math.min(currentIndex + 1, roomCount - 1);
    const targetId = selectionRef.current?.ids[nextIndex];
    const targetLocked = Boolean(targetId && lockedQuestionsRef.current[targetId]);
    const targetAnswers = targetId ? lockedAnswersByQRef.current[targetId] ?? {} : {};
    currentIndexRef.current = nextIndex;
    setCurrentIndex(nextIndex);
    revealedRef.current = targetLocked;
    setRevealed(targetLocked);
    setAnswerState(targetAnswers);
    setParticipants((prev) =>
      prev.map((p) => ({ ...p, answerState: targetAnswers[p.userId] ? 'answered' : 'waiting' }))
    );
    persistRoomSnapshot();
    send('study_next', { currentIndex: nextIndex, revealed: targetLocked, runId: runIdRef.current });
  };

  const handleCloseRoom = useCallback(async () => {
    if (!isHost || closingRoomRef.current) return;
    closingRoomRef.current = true;
    intentionalExitRef.current = true;
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    const code = roomCodeRef.current;
    const token = hostResumeTokenRef.current;
    clearRoomRecovery('study', code);
    const activeChannel = channelRef.current;
    publisherRef.current?.dissolve();
    publisherRef.current = null;
    if (code) {
      // Persist dissolved status on server BEFORE broadcasting so refetches never see stale open state.
      await Promise.race([
        syncRoomDirectoryAction({
          action: 'dissolve_room',
          kind: 'study',
          roomCode: code,
          requesterUserId: userIdRef.current,
          confirm: true,
          hostResumeToken: token || undefined,
        }).catch(() => null),
        new Promise((resolve) => window.setTimeout(resolve, 3000)),
      ]);
      broadcastOpenRoomClosed('study', code);
    }
    try {
      await activeChannel?.send({
        type: 'broadcast',
        event: 'room_closed',
        payload: { hostId: userIdRef.current },
      });
    } catch {
      // Complete local cleanup even if the room connection has dropped.
    } finally {
      cleanupMedia();
      try {
        if (code) await clearStudyRoomServerRun(code, undefined, 'close_room', token || undefined).catch(() => {});
        await closePartyForEveryone();
      } finally {
        if (channelRef.current === activeChannel) channelRef.current = null;
        if (activeChannel && supabase) await supabase.removeChannel(activeChannel).catch(() => {});
        else await activeChannel?.unsubscribe();
        resetStudyMixState();
        roomCodeRef.current = '';
        setRoomCode('');
        setIsHost(false);
        setIsCoHost(false);
        setMode('choose');
        closingRoomRef.current = false;
      }
    }
  }, [isHost, cleanupMedia, resetStudyMixState]);

  useEffect(() => {
    if (!isHost || !roomCode || mode === 'choose') return;
    return registerHostedRoomCloser(handleCloseRoom);
  }, [isHost, roomCode, mode, handleCloseRoom]);

  const performStudyLeaveAsNonHost = async () => {
    intentionalExitRef.current = true;
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    const code = roomCodeRef.current || roomCode;
    clearRoomRecovery('study', code);
    if (code) {
      await syncRoomDirectoryAction({
        action: 'leave_participant',
        kind: 'study',
        roomCode: code,
        userId: userIdRef.current,
      }).catch(() => {});
    }
    const activeChannel = channelRef.current;
    if (activeChannel) {
      try {
        await Promise.all([
          activeChannel.send({ type: 'broadcast', event: 'voice_left', payload: { userId: userIdRef.current } }),
          activeChannel.send({ type: 'broadcast', event: 'participant_leave', payload: { userId: userIdRef.current } }),
        ]);
      } catch {
        // Presence leave still removes this participant when broadcasts fail.
      }
    }
    cleanupMedia();
    leaveParty(false);
    if (channelRef.current === activeChannel) channelRef.current = null;
    if (activeChannel && supabase) await supabase.removeChannel(activeChannel).catch(() => {});
    else await activeChannel?.unsubscribe();
    resetStudyMixState();
    roomCodeRef.current = '';
    setRoomCode('');
    setMode('choose');
  };

  const handleLeave = async () => {
    if (isHost && participantsRef.current.some((p) => p.userId !== userIdRef.current)) {
      setShowHostLeaveModal(true);
      return;
    }
    await performStudyLeaveAsNonHost();
  };

  const handleChat = () => {
    const text = chatDraft.trim();
    if (!text) return;
    const message: ChatMessage = {
      id: `chat-${++chatIdRef.current}`,
      userId: userIdRef.current,
      nickname,
      text,
      at: 0,
    };
    setChat((prev) => [...prev, message].slice(-100));
    send('chat_message', message);
    setChatDraft('');
  };

  const sendEmote = (emote: string) => {
    triggerEmote(nickname || 'Pejuang', emote);
    send('emote', { nickname: nickname || 'Pejuang', emote });
  };

  const copyCode = () => {
    navigator.clipboard?.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const hasActiveScreen = Boolean(localScreenStream || remoteScreenStream);

  // =========================================================
  // LOBBY MODE: TEMAN & RUANG (ZEST LIGHT MODE)
  // =========================================================
  if (mode === 'choose') {
    return (
      <div className="stitch-screen flex flex-col gap-5 sm:gap-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
              className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-[32px] font-bold text-ink leading-tight truncate">
                Teman &amp; Ruang
              </h1>
              <p className="text-xs sm:text-sm text-ink-2 mt-0.5 truncate">
                Belajar dan cari room bareng.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-soft text-on-success-soft text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
            {openRooms.length} room terbuka
          </span>
        </header>

        <section className="flex flex-col gap-3 rounded-[24px] border border-primary/20 bg-gradient-to-r from-primary-soft/80 via-surface to-violet-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-on-primary">
              <Users className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-ink">Mulai aktivitas bareng</p>
              <p className="mt-0.5 text-xs text-ink-2">Diskusi atau mulai simulasi CAT bersama.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRoomCreationStep('activity')}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm transition hover:brightness-105 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" /> Buat Room
          </button>
        </section>

        <AnimatePresence>
          {roomCreationStep === 'activity' && (
            <motion.div
              className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setRoomCreationStep('closed');
              }}
            >
              <motion.section
                role="dialog"
                aria-modal="true"
                aria-labelledby="room-activity-title"
                className="w-full max-w-3xl rounded-[28px] border border-line bg-surface p-5 shadow-2xl sm:p-7"
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.98 }}
              >
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Buat room</p>
                    <h2 id="room-activity-title" className="mt-1 font-display text-xl font-black text-ink sm:text-2xl">Pilih aktivitasnya</h2>
                    <p className="mt-1 text-sm text-ink-2">Pengaturan room akan menyesuaikan pilihanmu.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoomCreationStep('closed')}
                    aria-label="Tutup pilihan aktivitas"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-background text-ink-2 transition hover:bg-surface-2 hover:text-ink cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => { setLobbyTab('rooms'); setMixMode(false); setRoomCreationStep('study'); }}
                    className="group rounded-2xl border border-line bg-background p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary-soft/30 hover:shadow-md cursor-pointer"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-on-primary-soft"><BookOpen className="h-5 w-5" /></span>
                    <span className="mt-3 block font-display text-base font-bold text-ink">Ruang Belajar Bareng</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-2">Diskusi bebas atau racik paket soal bersama teman.</span>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-primary">Atur ruang <ArrowLeft className="h-3.5 w-3.5 rotate-180" /></span>
                  </button>
                  <button
                    type="button"
                    onClick={onStartTryoutRoom}
                    className="group rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-white p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md cursor-pointer"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700"><Users className="h-5 w-5" /></span>
                    <span className="mt-3 block font-display text-base font-bold text-ink">Simulasi CAT Bareng</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-2">110 soal, 100 menit, dan hasil bersama di akhir.</span>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sky-700">Lanjut ke Tryout CAT <ArrowLeft className="h-3.5 w-3.5 rotate-180" /></span>
                  </button>
                </div>
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Segmented Control Tabs */}
        <div
          role="tablist"
          aria-label="Pilih tampilan sosial"
          className="inline-grid grid-cols-2 gap-1.5 p-1.5 rounded-full bg-surface-2 border border-line w-full sm:max-w-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={lobbyTab === 'rooms'}
            onClick={() => setLobbyTab('rooms')}
            className={`flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
              lobbyTab === 'rooms' ? 'bg-primary text-on-primary' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Ruang Belajar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lobbyTab === 'friends'}
            onClick={() => setLobbyTab('friends')}
            className={`flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
              lobbyTab === 'friends' ? 'bg-primary text-on-primary' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Users className="w-4 h-4" />
            Daftar Teman
            {friendNetwork.requests.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-danger text-on-danger text-[10px] font-bold leading-none">
                {friendNetwork.requests.length}
              </span>
            )}
          </button>
        </div>

        {error && (
          <ConnectionAlertBanner
            sticky
            message={error}
            status={roomRealtimeStatus}
            onRefresh={() => {
              const targetCode = (roomCodeRef.current || joinInput || '').trim().toUpperCase();
              if (targetCode) {
                setError('');
                handleJoin(targetCode);
              } else {
                setError('');
                void fetchOpenRoomsFromServer('study');
              }
            }}
            onDismiss={() => setError('')}
          />
        )}

        {/* TAB 1: RUANG BELAJAR */}
        {lobbyTab === 'rooms' && (
          <>
            <div className={`grid grid-cols-1 gap-4 items-start ${roomCreationStep === 'study' || roomCreationStep === 'mix' ? 'lg:grid-cols-[1.25fr_0.9fr]' : ''}`}>
              {/* Create Room Card */}
              {roomCreationStep === 'study' || roomCreationStep === 'mix' ? (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[24px] border border-line bg-surface p-5 sm:p-6 flex flex-col gap-4"
              >
                <div>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${roomCreationStep === 'mix' ? 'bg-violet-100 text-violet-800' : 'bg-primary-soft text-on-primary-soft'}`}>
                    {roomCreationStep === 'mix' ? <Sparkles className="w-3 h-3" /> : <BookOpen className="w-3 h-3" />}
                    {roomCreationStep === 'mix' ? 'Racik Soal Bareng' : 'Ruang Belajar'}
                  </span>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-ink mt-2 leading-tight">
                    {roomCreationStep === 'mix' ? 'Siapkan room racik soal' : 'Siapkan ruang diskusi'}
                  </h2>
                  <p className="text-xs sm:text-sm text-ink-2 mt-0.5">
                    {roomCreationStep === 'mix'
                      ? 'Setelah room dibuat, host memilih sumber dan meracik soal bersama peserta.'
                      : 'Diskusi materi, soal, suara, dan layar bersama teman.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-1.5" aria-label="Mode ruang belajar">
                  <button
                    type="button"
                    aria-pressed={roomCreationStep === 'study'}
                    onClick={() => { setMixMode(false); setRoomCreationStep('study'); }}
                    className={`min-h-10 rounded-xl px-3 text-xs font-bold transition cursor-pointer ${roomCreationStep === 'study' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'}`}
                  >
                    Diskusi bebas
                  </button>
                  <button
                    type="button"
                    aria-pressed={roomCreationStep === 'mix'}
                    onClick={() => { setMixMode(true); setRoomCreationStep('mix'); }}
                    className={`min-h-10 rounded-xl px-3 text-xs font-bold transition cursor-pointer ${roomCreationStep === 'mix' ? 'bg-surface text-violet-800 shadow-sm' : 'text-ink-2 hover:text-ink'}`}
                  >
                    <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" /> Racik soal</span>
                  </button>
                </div>

                {/* Fokus Materi */}
                {roomCreationStep === 'study' ? (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-ink">Fokus Materi Soal</span>
                  <div className="flex flex-wrap gap-2">
                    {topicOptions.filter((opt) => opt.id === 'ALL' || opt.id === 'TWK' || opt.id === 'TIU' || opt.id === 'TKP').map((opt) => {
                      const active = topicFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => { setMixMode(false); setTopicFilter(opt.id); }}
                          className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-background border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
                          }`}
                        >
                          {opt.label}{' '}
                          <span className={`tabular-nums ${active ? 'opacity-85' : 'text-ink-2/75'}`}>
                            ({opt.count.toLocaleString('id-ID')})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {sourceTopicOptions.length > 0 && (
                    <div className="flex flex-col gap-2 pt-1">
                      <span className="text-[11px] font-semibold text-ink-2">Paket Sumber</span>
                      <div className="flex flex-wrap gap-2">
                        {sourceTopicOptions.map((opt) => {
                          const active = topicFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => { setMixMode(false); setTopicFilter(opt.id); }}
                              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${active ? 'bg-violet-600 text-white border-violet-600' : 'bg-violet-50 border-violet-200 text-violet-800 hover:bg-violet-100'}`}
                            >
                              {opt.label} <span className="tabular-nums opacity-80">({opt.count.toLocaleString('id-ID')})</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
                ) : (
                  <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
                    <p className="text-sm font-bold text-violet-950">Racik bareng setelah room terbentuk</p>
                    <p className="mt-1 text-xs leading-relaxed text-violet-800">Di dalam room, host bisa memilih beberapa sumber, materi, dan subtopik serta menentukan jumlah soal. Semua peserta melihat set soal yang sama.</p>
                  </div>
                )}

                {/* Maks Peserta */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <span className="block text-xs font-semibold text-ink">Maks. Peserta</span>
                    <span className="text-[11px] text-ink-2">Kapasitas anggota ruang</span>
                  </div>
                  <div className="flex gap-1.5">
                    {[10, 20, 50].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMaxParticipants(n)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          maxParticipants === n
                            ? 'border-primary bg-primary-soft text-on-primary-soft'
                            : 'border-line bg-background text-ink-2 hover:bg-surface-2 hover:text-ink'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Visibilitas */}
                <button
                  type="button"
                  onClick={() => setIsPublic((v) => !v)}
                  className="flex min-h-[48px] items-center justify-between rounded-[16px] border border-line bg-background hover:bg-surface-2 px-4 py-2.5 text-xs font-semibold text-ink transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {isPublic ? (
                      <span className="w-8 h-8 rounded-full bg-success-soft text-success flex items-center justify-center">
                        <Globe className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-surface-2 text-ink-2 flex items-center justify-center">
                        <Lock className="h-4 w-4" />
                      </span>
                    )}
                    <span className="text-left">
                      <span className="block text-sm font-semibold text-ink">
                        Room {isPublic ? 'Publik' : 'Privat'}
                      </span>
                      <span className="text-[11px] font-medium text-ink-2">
                        {isPublic ? 'Tampil di daftar room terbuka' : 'Hanya bisa masuk via kode'}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      isPublic ? 'bg-success-soft text-on-success-soft' : 'bg-surface-2 text-ink-2'
                    }`}
                  >
                    {isPublic ? 'Terlihat' : 'Kode saja'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCreate()}
                  disabled={roomCount === 0}
                  className="min-h-[48px] rounded-full bg-primary hover:bg-inverse px-5 font-semibold text-sm text-on-primary transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {roomCreationStep === 'mix' ? 'Buat Room Racik Soal' : 'Buat Room Belajar'}
                </button>
                <button type="button" onClick={() => setRoomCreationStep('activity')} className="min-h-9 text-xs font-semibold text-ink-2 hover:text-ink cursor-pointer">
                  ← Ganti aktivitas
                </button>
              </motion.section>
              ) : null}

              {/* Right Column: Join with Code + Stats */}
              <div className="flex flex-col gap-4">
                <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-ink">
                      Gabung dengan Kode
                    </h2>
                    <p className="text-xs text-ink-2 mt-0.5">
                      Masukkan kode room dari teman atau host.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={joinInput}
                      onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinInput.trim()) handleJoin();
                      }}
                      maxLength={8}
                      placeholder="KODE ROOM"
                      className="min-h-[46px] min-w-0 flex-1 rounded-full border border-line bg-background px-4 font-mono-tabular text-sm font-semibold uppercase tracking-[0.18em] text-ink placeholder:text-ink-2/60 outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => handleJoin()}
                      disabled={!joinInput.trim()}
                      className="min-h-[46px] rounded-full bg-inverse hover:bg-primary px-5 text-sm font-semibold text-on-inverse transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Masuk
                    </button>
                  </div>
                </section>

              </div>
            </div>

            {/* Open Rooms List */}
            <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Room Terbuka</h2>
                  <p className="text-xs text-ink-2">
                    Langsung masuk ke ruang belajar publik yang sedang aktif.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-surface-2 text-ink-2 text-xs font-semibold tabular-nums">
                  {openRooms.length}
                </span>
              </div>

              {openRooms.length === 0 ? (
                <div className="rounded-[18px] bg-background border border-dashed border-line py-6 px-4 text-center">
                  <Globe className="w-7 h-7 text-ink-2/60 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-ink">Belum ada room publik yang aktif</p>
                  <p className="text-xs text-ink-2 mt-1">
                    Jadilah yang pertama membuat room belajar publik &amp; ajak temanmu bergabung!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {openRooms.map((room) => (
                    <button
                      key={room.roomCode}
                      type="button"
                      onClick={() => handleJoin(room.roomCode)}
                      className="flex min-h-[68px] items-center justify-between gap-3 rounded-[18px] border border-line bg-background hover:bg-surface-2 hover:border-primary/40 px-4 py-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar nickname={room.hostName} size="sm" />
                        <div className="min-w-0">
                          <span className="block text-sm font-semibold text-ink truncate">
                            {room.hostName}
                          </span>
                          <span className="text-xs text-ink-2 tabular-nums">
                            {room.playerCount}/{room.maxPlayers} peserta ·{' '}
                            <span className="font-mono-tabular font-semibold text-ink">
                              {room.roomCode}
                            </span>
                          </span>
                        </div>
                      </div>
                      <span className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold shrink-0">
                        Masuk
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* TAB 2: DAFTAR TEMAN */}
        {lobbyTab === 'friends' && (
          <div className="flex flex-col gap-4">
            <section className="flex flex-col gap-3 rounded-[24px] border border-primary/20 bg-gradient-to-r from-primary-soft/70 via-surface to-violet-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Jaringan teman</p>
                <h2 className="mt-1 font-display text-lg font-bold text-ink">Kelola teman dan ajak belajar</h2>
                <p className="mt-0.5 text-xs text-ink-2">Bagikan ID, terima permintaan, lalu undang teman ke ruang belajar.</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <span className="rounded-xl border border-line bg-surface px-3 py-2 text-center">
                  <span className="block font-display text-lg font-bold leading-none text-ink">{friendNetwork.friends.length}</span>
                  <span className="mt-1 block text-[10px] font-semibold text-ink-2">Teman</span>
                </span>
                <span className="rounded-xl border border-line bg-surface px-3 py-2 text-center">
                  <span className="block font-display text-lg font-bold leading-none text-primary">{friendNetwork.requests.length}</span>
                  <span className="mt-1 block text-[10px] font-semibold text-ink-2">Permintaan</span>
                </span>
              </div>
            </section>

            <div className="grid items-start gap-4 xl:grid-cols-[0.9fr_1.1fr]">
            {/* OWN PROFILE / ID AKUN CARD (for sharing ID to add friends!) */}
            {isSignedIn && myAccountId ? (
              <section className="rounded-[24px] bg-inverse text-on-inverse p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <PlayerAvatar nickname={nickname} size="md" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                      Profil &amp; ID Teman Saya
                    </p>
                    <p className="font-display font-bold text-lg truncate">{nickname}</p>
                    <p className="text-xs text-white/80 mt-0.5">
                      ID Akun:{' '}
                      <span className="font-mono-tabular font-bold text-white bg-white/15 px-2 py-0.5 rounded-md">
                        {myAccountId}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={copyAccountId}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-white text-inverse hover:bg-primary-soft text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {copiedAccountId ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedAccountId ? 'ID Tersalin!' : 'Salin ID'}
                  </button>
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Profil
                    </button>
                  )}
                </div>
              </section>
            ) : (
              <section className="rounded-[24px] border border-primary/25 bg-primary-soft/50 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-11 h-11 rounded-2xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <UserCircle2 className="w-6 h-6" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-base text-ink">
                      Aktifkan ID Akun untuk Tambah Teman
                    </p>
                    <p className="text-xs text-ink-2 mt-0.5">
                      Masuk / daftar menggunakan ID Akun + PIN di menu Profil agar kamu punya ID unik untuk dibagikan ke teman.
                    </p>
                  </div>
                </div>
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="min-h-[42px] px-5 rounded-full bg-primary hover:bg-inverse text-on-primary text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    Buka Profil &amp; Masuk Akun
                  </button>
                )}
              </section>
            )}

            {/* Add Friend Card */}
            <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-primary" />
                    Tambah Teman
                  </h2>
                  <p className="text-xs text-ink-2 mt-0.5">
                    Masukkan ID Akun teman (3–20 karakter huruf/angka/_/-).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshFriends()}
                  aria-label="Muat ulang daftar teman"
                  className="w-9 h-9 rounded-full bg-surface-2 hover:bg-primary-soft text-ink flex items-center justify-center transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${friendsLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-ink-2 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && searchId.trim()) void handleLookupFriend();
                    }}
                    placeholder="Masukkan ID Akun teman..."
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-full border border-line bg-background text-sm text-ink placeholder:text-ink-2/60 outline-none focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  disabled={!searchId.trim() || searchingFriend || !isSignedIn}
                  onClick={() => void handleLookupFriend()}
                  className="min-h-[44px] px-5 rounded-full bg-primary hover:bg-inverse text-on-primary text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {searchingFriend ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Cari'}
                </button>
              </div>

              {lookupResult && (
                <div className="flex items-center justify-between gap-3 rounded-[16px] border border-primary/30 bg-primary-soft/50 p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar nickname={lookupResult.nickname} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{lookupResult.nickname}</p>
                      <p className="text-xs text-ink-2">Akun ditemukan</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sendingRequest}
                    onClick={() => void handleSendFriendRequest(lookupResult)}
                    className="px-4 py-2 rounded-full bg-primary hover:bg-inverse text-on-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {sendingRequest ? 'Mengirim…' : 'Tambah Teman'}
                  </button>
                </div>
              )}

              {lookupEmpty && (
                <p className="text-xs font-medium text-ink-2 bg-background border border-line rounded-xl px-3.5 py-2.5">
                  ID akun tidak ditemukan. Pastikan huruf dan angka sudah sesuai.
                </p>
              )}

              {friendNotice && (
                <div className="rounded-xl bg-success-soft border border-success/25 px-3.5 py-2.5 text-xs font-semibold text-on-success-soft">
                  {friendNotice}
                </div>
              )}

              {friendsError && (
                <div className="rounded-xl bg-warning-soft border border-warning/30 px-3.5 py-2.5 text-xs font-semibold text-on-warning-soft">
                  {friendsError}
                </div>
              )}
            </section>
            </div>

            {/* Pending Friend Requests */}
            {friendNetwork.requests.length > 0 && (
              <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-ink">Permintaan pertemanan</h2>
                    <p className="mt-0.5 text-xs text-ink-2">Terima atau lewati permintaan yang masuk.</p>
                  </div>
                  <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold tabular-nums text-on-primary-soft">{friendNetwork.requests.length}</span>
                </div>
                <div className="flex flex-col gap-2">
                  {friendNetwork.requests.map((req) => (
                    <div
                      key={req.requestId}
                      className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-background p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar nickname={req.peerNickname} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{req.peerNickname}</p>
                          <p className="text-xs text-ink-2">Ingin berteman denganmu</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyRequestId === req.requestId}
                          onClick={() => void handleRespondRequest(req.requestId, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-success text-on-success text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Terima
                        </button>
                        <button
                          type="button"
                          disabled={busyRequestId === req.requestId}
                          onClick={() => void handleRespondRequest(req.requestId, false)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-2 hover:bg-danger-soft text-ink-2 hover:text-on-danger-soft text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Tolak
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Friends List */}
            <section className="rounded-[24px] border border-line bg-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Teman Saya</h2>
                  <p className="mt-0.5 text-xs text-ink-2">Teman yang bisa kamu ajak belajar bersama.</p>
                </div>
                <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-bold tabular-nums text-ink-2">{friendNetwork.friends.length}</span>
              </div>

              {friendsLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  Memuat daftar teman…
                </div>
              ) : friendNetwork.friends.length === 0 ? (
                <div className="rounded-[18px] bg-background border border-dashed border-line py-8 px-4 text-center">
                  <Users className="w-7 h-7 text-ink-2/60 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-ink">Belum ada teman yang terhubung</p>
                  <p className="text-xs text-ink-2 mt-1">
                    {isSignedIn
                      ? 'Bagikan ID Akun kamu di atas atau cari ID temanmu untuk mulai berteman.'
                      : 'Masuk akun ID + PIN dulu untuk mengakses fitur tambah teman.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {friendNetwork.friends.map((friend) => (
                    <div
                      key={friend.userId}
                      className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-background p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar nickname={friend.nickname} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">{friend.nickname}</p>
                          <p className="text-[11px] text-ink-2">
                            Berteman sejak{' '}
                            {new Date(friend.friendedAt).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLobbyTab('rooms')}
                        className="px-3 py-1.5 rounded-full bg-primary-soft hover:bg-primary text-on-primary-soft hover:text-on-primary text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        Ajak Belajar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    );
  }

  // =========================================================
  // WAITING & EXAM ROOM (ZEST + OPEN MIC + LISTEN-ONLY + SCREEN SHARE)
  // =========================================================
  const allAnswered =
    participants.length > 0 && participants.every((p) => p.answerState === 'answered');

  return (
    <div className="relative flex min-h-[calc(100dvh-6.5rem)] flex-col gap-4 md:min-h-0">
      {/* Floating Emote Reactions Overlay (visible to sender AND all room participants) */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-24 right-6 z-50 flex flex-col items-end"
      >
        <AnimatePresence>
          {floatingEmotes.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20, x: item.offsetX, scale: 0.6 }}
              animate={{ opacity: 1, y: -120, x: item.offsetX, scale: 1.15 }}
              exit={{ opacity: 0, y: -170, scale: 0.85 }}
              transition={{ duration: 1.8, ease: 'easeOut' }}
              className="absolute bottom-0 right-0 flex items-center gap-1.5 rounded-full border border-line bg-surface/95 px-3 py-1.5 shadow-lg whitespace-nowrap"
            >
              <span className="text-xl leading-none">{item.emote}</span>
              <span className="text-[11px] font-bold text-ink">{item.nickname}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {/* Room Header + Zoom-like Media Toolbar */}
      <div className="flex flex-wrap min-h-[60px] items-center justify-between gap-3 rounded-[20px] border border-line bg-surface px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleLeave}
            aria-label="Keluar dari room"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-2 text-ink hover:bg-primary-soft transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-primary">ROOM {roomCode}</p>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${mixMode ? 'bg-violet-100 text-violet-800' : 'bg-primary-soft text-on-primary-soft'}`}>
                {mixMode ? 'Racik soal' : 'Diskusi bebas'}
              </span>
            </div>
            <p className="text-xs font-semibold text-ink-2 tabular-nums truncate">
              {participants.length}/{maxParticipants} peserta · Soal {currentIndex + 1}/
              {roomCount}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <p role="status" className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${
                roomRealtimeStatus === 'connected' && pendingAnswerCount === 0 && !(hostOffline && !isHost)
                  ? 'text-emerald-700'
                  : roomRealtimeStatus === 'disconnected' || roomRealtimeStatus === 'error' || (hostOffline && !isHost)
                    ? 'text-danger'
                    : 'text-amber-700'
              }`}>
                <span className={`inline-block h-1.5 w-1.5 rounded-full ${
                  roomRealtimeStatus === 'connected' && pendingAnswerCount === 0 && !(hostOffline && !isHost)
                    ? 'bg-emerald-500'
                    : roomRealtimeStatus === 'disconnected' || roomRealtimeStatus === 'error' || (hostOffline && !isHost)
                      ? 'bg-danger'
                      : 'bg-amber-500 animate-pulse'
                }`} />
                {getConnectionStatusLabel(roomRealtimeStatus, pendingAnswerCount, { attempt: reconnectAttempt, hostOffline, isHost })}
              </p>
              {diagHint && roomRealtimeStatus !== 'connected' && (
                <span className="text-[10px] text-ink-2 truncate max-w-[260px]" title={diagHint}>
                  {diagHint}
                </span>
              )}
              {(roomRealtimeStatus !== 'connected' || pendingAnswerCount > 0 || (hostOffline && !isHost)) && (
                <button
                  type="button"
                  onClick={() => void reconnectRoomChannel({ manual: true })}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-ink hover:bg-primary-soft cursor-pointer"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${roomRealtimeStatus === 'reconnecting' || roomRealtimeStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  Refresh Jaringan
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Speaker Mute/Unmute (khusus room ini, bisa dengar tanpa mic!) */}
          <button
            type="button"
            onClick={toggleRoomSpeaker}
            aria-pressed={speakerMuted}
            title="Dengarkan audio yang dibagikan khusus di room ini; mic tetap terpisah"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
              speakerMuted
                ? 'bg-danger-soft text-on-danger-soft'
                : 'bg-surface-2 text-ink hover:bg-primary-soft'
            }`}
          >
            {speakerMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{speakerMuted ? 'Sound Room' : 'Sound Room Aktif'}</span>
          </button>

          {/* Mic Toggle */}
          <button
            type="button"
            disabled={micLoading}
            onClick={() => void toggleMicrophone()}
            title="Mic Room hanya terdengar oleh peserta room ini"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-70 ${
              micEnabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-surface-2 text-ink hover:bg-primary-soft'
            }`}
          >
            {micLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : micEnabled ? (
              <Mic className="h-3.5 w-3.5" />
            ) : (
              <MicOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {micLoading ? 'Membuka Mic Room...' : micEnabled ? 'Mic Room Aktif' : 'Mic Room'}
            </span>
          </button>

          {/* In-app Tab Share Toggle */}
          <button
            type="button"
            onClick={() => void toggleScreenShare()}
            title="Bagikan tampilan tab aplikasi ini saja (tidak perlu seluruh layar desktop)"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
              isSharingScreen
                ? 'bg-primary text-on-primary'
                : 'bg-surface-2 text-ink hover:bg-primary-soft'
            }`}
          >
            {isSharingScreen ? (
              <MonitorOff className="h-3.5 w-3.5" />
            ) : (
              <MonitorUp className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{isSharingScreen ? 'Stop Tampilan' : 'Bagikan App'}</span>
          </button>

          {canControlRoom && isHost && (
            <button
              type="button"
              onClick={() => void requestCloseHostedParty()}
              className="rounded-full bg-danger-soft hover:bg-danger hover:text-on-danger px-3 py-1.5 text-xs font-semibold text-on-danger-soft transition-colors cursor-pointer"
            >
              Bubarkan Room
            </button>
          )}
        </div>
      </div>

      {/* Room-level Error Alert with sticky 44px Refresh Jaringan / Kembali ke Lobby button */}
      {error && (
        <ConnectionAlertBanner
          sticky
          message={error}
          status={hostOffline && !isHost ? 'disconnected' : roomRealtimeStatus}
          attempt={reconnectAttempt}
          busy={roomRealtimeStatus === 'reconnecting' || roomRealtimeStatus === 'syncing'}
          onRefresh={() => void reconnectRoomChannel({ manual: true })}
          onBackToLobby={() => {
            const code = roomCodeRef.current;
            if (code) clearRoomRecovery('study', code);
            resetStudyMixState();
            roomCodeRef.current = '';
            setRoomCode('');
            setError('');
            setMode('choose');
          }}
          onDismiss={() => setError('')}
        />
      )}

      {/* Shared View Stage — NO hall-of-mirrors self-preview for Host! */}
      {isSharingScreen ? (
        <div className="rounded-[20px] border border-primary/30 bg-inverse text-on-inverse px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse shrink-0" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold truncate">
                Layar aplikasi sedang dibagikan ke semua peserta
              </p>
              <p className="text-[11px] text-white/75">
                Pratinjau diri disembunyikan agar tidak berbayang. Peserta tetap bisa mengklik jawaban di soal yang tampil.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={stopScreenShare}
            className="px-4 py-1.5 rounded-full bg-danger hover:opacity-90 text-on-danger text-xs font-semibold cursor-pointer shrink-0"
          >
            Stop Bagikan
          </button>
        </div>
      ) : hasActiveScreen ? (
        <div className="rounded-[24px] overflow-hidden border border-inverse bg-inverse text-on-inverse">
          <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-white/10">
            <span className="inline-flex items-center gap-2 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
              Menampilkan layar {remoteScreenPresenter || 'Host'} (klik jawaban tetap aktif di bawah)
            </span>
            <button
              type="button"
              onClick={handleFullscreenScreen}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" /> Layar Penuh
            </button>
          </div>
          <div className="w-full max-h-[60vh] bg-black flex items-center justify-center">
            <video
              ref={screenVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-[60vh] object-contain"
            />
          </div>
        </div>
      ) : remoteScreenPresenter ? (
        <div className="rounded-[20px] border border-primary/30 bg-inverse text-on-inverse px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-warning animate-pulse shrink-0" />
            <p className="text-xs sm:text-sm font-semibold truncate">
              Menghubungkan tampilan layar dari {remoteScreenPresenter}…
            </p>
          </div>
          <button
            type="button"
            onClick={() => send('media_request', { userId: userIdRef.current })}
            className="min-h-[44px] sm:min-h-0 px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer shrink-0"
          >
            Minta Layar Ulang
          </button>
        </div>
      ) : null}

      <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
        {discussionFinished ? (
          <div className="flex flex-col gap-4 rounded-[24px] border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold text-ink">Hasil Diskusi</h2>
            <p className="text-sm text-ink-2">Nilai kamu dari {roomCount} soal.</p>
            <div className="rounded-2xl bg-primary-soft p-4 text-on-primary-soft">
              <p className="text-xs font-semibold">Skor akhir</p>
              <p className="text-3xl font-bold tabular-nums">{discussionScore.score} / {discussionScore.max}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Skor tertinggi', discussionScore.correct],
                ['Di bawah skor tertinggi', discussionScore.incorrect],
                ['Tidak dijawab', discussionScore.unanswered],
                ['Terjawab', discussionScore.answered],
              ].map(([label, value]) => <div key={label} className="rounded-xl border border-line bg-background p-3">
                <p className="text-xs text-ink-2">{label}</p><p className="text-lg font-bold text-ink">{value}</p>
              </div>)}
            </div>
            <div className="flex flex-wrap gap-2">
              {(['TWK', 'TIU', 'TKP'] as const).filter((category) => discussionScore.groups[category].max > 0).map((category) =>
                <span key={category} className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink">
                  {category} · {discussionScore.groups[category].score}/{discussionScore.groups[category].max}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setReviewIndex(reviewIndex === null ? 0 : null)} className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-on-primary">
                {reviewIndex === null ? 'Lihat Pembahasan' : 'Tutup Pembahasan'}
              </button>
              {canControlRoom && <>
                <button type="button" onClick={() => { setDiscussionFinished(false); setReviewIndex(null); handleSelectSubtopic(null); }} className="rounded-full bg-surface-2 px-4 py-2 text-xs font-bold text-ink">Racik Ulang</button>
                <button type="button" onClick={handleBackToLobby} className="rounded-full bg-surface-2 px-4 py-2 text-xs font-bold text-ink">Kembali ke Lobby</button>
              </>}
            </div>
            {reviewIndex !== null && reviewQuestion && (() => {
              const question = reviewQuestion;
              return <section className="flex flex-col gap-3 rounded-2xl border border-line bg-background p-4 text-sm text-ink">
                <h3 className="font-bold">Pembahasan soal {reviewIndex + 1} dari {roomCount}</h3>
                <RichMathText text={question.pertanyaan} />
                {question.imageSrc && <Image src={question.imageSrc} alt={question.imageAlt || 'Gambar soal'} width={960} height={432} className="h-auto w-full object-contain" />}
                <div className="flex flex-col gap-1">
                  {(['A', 'B', 'C', 'D', 'E'] as const).filter((key) => question.pilihan[key]).map((key) =>
                    <div key={key} className="rounded-lg border border-line px-3 py-2">
                      <span className="font-semibold">{key}. </span>{renderMathInline(question.pilihan[key], `review-${question.id}-${key}`)}
                      {question.kategori === 'TKP' && question.tkpScores && <span className="ml-2 text-xs text-ink-2">({question.tkpScores[key]} poin)</span>}
                    </div>
                  )}
                </div>
                <p className="text-xs text-ink-2">Jawaban kamu · {studyAnswers[question.id] ?? 'Tidak dijawab'}</p>
                {question.jawaban && <p className="text-xs font-semibold">Kunci jawaban · {question.jawaban}</p>}
                {question.pembahasan && <RichMathText text={question.pembahasan} />}
                <QuestionSourceStatus question={question} />
                <QuestionExplanationExtras sourceNote={question.sourceNote} langkahHitung={question.langkahHitung} legacyNote={question.legacyNote} />
                <div className="flex justify-between gap-2">
                  <button type="button" disabled={reviewIndex === 0} onClick={() => setReviewIndex(reviewIndex - 1)} className="rounded-full bg-surface-2 px-3 py-2 text-xs disabled:opacity-40">Sebelumnya</button>
                  <button type="button" disabled={reviewIndex >= roomCount - 1} onClick={() => setReviewIndex(reviewIndex + 1)} className="rounded-full bg-surface-2 px-3 py-2 text-xs disabled:opacity-40">Berikutnya</button>
                </div>
              </section>;
            })()}
          </div>
        ) : mode === 'waiting' ? (
          <div className="flex flex-col gap-4 rounded-[24px] border border-line bg-surface overflow-hidden">
            {/* Real Multiplayer Lobby Hero Banner */}
            <div className="bg-inverse text-on-inverse p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                    Lobby Room Aktif
                  </span>
                  <h2 className="font-display text-lg sm:text-xl font-bold mt-1.5 leading-tight">
                    {mixMode ? 'Siapkan racik soal bersama' : 'Siapkan ruang diskusi'}
                  </h2>
                  <p className="text-xs text-white/75 mt-0.5">
                    {mixMode ? 'Undang peserta, lalu pilih sumber dan susun soal bersama.' : 'Undang teman, atur audio, lalu mulai diskusi bersama.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyCode}
                  className="flex min-h-[42px] items-center gap-2 rounded-full bg-white text-inverse hover:bg-primary-soft px-4 text-xs font-mono-tabular font-bold transition-colors cursor-pointer shrink-0"
                >
                  {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Tersalin!' : roomCode}
                </button>
              </div>

              {/* 3 Live Status Counters */}
              {(() => {
                const readyCount = participants.filter((p) => p.isReady || p.isHost).length;
                const waitingCount = Math.max(0, participants.length - readyCount);
                const readyPct = participants.length > 0 ? Math.round((readyCount / participants.length) * 100) : 0;
                return (
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-2xl bg-white/10 px-3 py-2 text-center">
                        <p className="font-display text-lg font-bold tabular-nums leading-none">
                          {participants.length}/{maxParticipants}
                        </p>
                        <p className="text-[10px] text-white/75 mt-1 font-semibold">Masuk</p>
                      </div>
                      <div className="rounded-2xl bg-success/30 px-3 py-2 text-center">
                        <p className="font-display text-lg font-bold tabular-nums leading-none">
                          {readyCount}
                        </p>
                        <p className="text-[10px] text-white/90 mt-1 font-semibold">Siap</p>
                      </div>
                      <div className="rounded-2xl bg-warning/35 px-3 py-2 text-center">
                        <p className="font-display text-lg font-bold tabular-nums leading-none">
                          {waitingCount}
                        </p>
                        <p className="text-[10px] text-white/90 mt-1 font-semibold">Belum Siap</p>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-success rounded-full transition-all duration-300"
                        style={{ width: `${readyPct}%` }}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="px-5 pb-5 flex flex-col gap-4">
              {isHost && (
                <RoomInvitePicker
                  roomKind="study"
                  roomCode={roomCode}
                  isHost={isHost}
                  playerCount={participants.length}
                  maxPlayers={maxParticipants}
                />
              )}

              {/* Participant Grid with unmistakable Ready / Not Ready status */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {participants.map((p) => {
                  const isSpeaking = activeSpeakers.includes(p.userId);
                  const ready = Boolean(p.isReady || p.isHost);
                  return (
                    <div
                      key={p.userId}
                      className={`flex min-w-0 items-center justify-between gap-2 rounded-[16px] border p-3 transition-colors ${
                        isSpeaking
                          ? 'border-success bg-success-soft/50'
                          : ready
                            ? 'border-success/35 bg-background'
                            : 'border-warning/40 bg-warning-soft/25'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <PlayerAvatar nickname={p.nickname} size="sm" />
                          <span
                            title={ready ? 'Siap' : 'Belum Siap'}
                            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-surface ${
                              ready ? 'bg-success' : 'bg-warning'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-ink">{p.nickname}</p>
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                            {p.isHost ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-warning-soft text-on-warning-soft text-[10px] font-bold">
                                <Crown className="h-3 w-3" /> Host · Siap
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  ready
                                    ? 'bg-success text-on-success'
                                    : 'bg-warning-soft text-on-warning-soft'
                                }`}
                              >
                                {ready ? 'Siap' : 'Belum Siap'}
                              </span>
                            )}
                            {p.team && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  p.team === 'A'
                                    ? 'bg-primary-soft text-on-primary-soft'
                                    : 'bg-warning-soft text-on-warning-soft'
                                }`}
                              >
                                Tim {p.team}
                              </span>
                            )}
                            {isSpeaking && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-success">
                                <Mic className="h-3 w-3" /> Bicara
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isHost && !p.isHost && (
                        <button
                          type="button"
                          onClick={() => handleTransferHost(p.userId)}
                          title={`Jadikan ${p.nickname} sebagai Host`}
                          className="shrink-0 px-2.5 py-1 rounded-full border border-line bg-surface hover:bg-warning-soft text-[10px] font-semibold text-ink transition-colors cursor-pointer"
                        >
                          Jadikan Host
                        </button>
                      )}
                    </div>
                  );
                })}

                {participants.length < 2 && (
                  <div className="flex items-center gap-2.5 rounded-[16px] border border-dashed border-line bg-background/60 p-3 text-ink-2">
                    <span className="w-8 h-8 rounded-full bg-surface-2 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 text-ink-2/70" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink-2">Menunggu teman…</p>
                      <p className="text-[10px] text-ink-2/80 truncate">
                        Arahkan teman masuk dengan kode {roomCode}
                      </p>
                    </div>
                  </div>
                )}
              </div>

            {/* Member Ready / Not Ready Toggle */}
            {!isHost && (
              <button
                type="button"
                onClick={toggleMyReady}
                className={`min-h-[46px] rounded-full font-semibold text-sm transition-colors cursor-pointer ${
                  myReady
                    ? 'bg-surface-2 border border-line text-ink hover:bg-warning-soft'
                    : 'bg-success text-on-success hover:opacity-90'
                }`}
              >
                {myReady ? 'Batal Siap (Tunggu)' : 'Saya Siap! (Ready)'}
              </button>
            )}

            {/* Host Controls: Choose Belajar (Yudi / TWK / TIU / TKP) OR Arena 3v3 Squad */}
            {canControlRoom && (
              <div className="rounded-[20px] border border-line bg-background p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-ink">Pilih Aktivitas Room (Host)</span>
                  <div className="inline-flex gap-1 p-1 rounded-full bg-surface-2 border border-line">
                    <button
                      type="button"
                      onClick={() => setLobbySection('belajar')}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        lobbySection === 'belajar'
                          ? 'bg-primary text-on-primary'
                          : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      Belajar / Diskusi
                    </button>
                    <button
                      type="button"
                      onClick={() => setLobbySection('arena')}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        lobbySection === 'arena'
                          ? 'bg-primary text-on-primary'
                          : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      Pilih Tim 3v3
                    </button>
                  </div>
                </div>

                {lobbySection === 'belajar' ? (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {topicOptions.filter((opt) => opt.id === 'ALL' || opt.id === 'TWK' || opt.id === 'TIU' || opt.id === 'TKP').map((opt) => {
                        const active = topicFilter === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleChangeTopicInLobby(opt.id)}
                            className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                              active
                                ? 'bg-primary text-on-primary border-primary'
                                : 'bg-surface border-line text-ink-2 hover:bg-surface-2 hover:text-ink'
                            }`}
                          >
                            {opt.label} ({opt.count.toLocaleString('id-ID')})
                          </button>
                        );
                      })}
                    </div>
                    {sourceTopicOptions.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-2">Paket Sumber</span>
                        <div className="flex flex-wrap gap-1.5">
                          {sourceTopicOptions.map((opt) => {
                            const active = topicFilter === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleChangeTopicInLobby(opt.id)}
                                className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${active ? 'bg-violet-600 text-white border-violet-600' : 'bg-violet-50 border-violet-200 text-violet-800 hover:bg-violet-100'}`}
                              >
                                {opt.label} ({opt.count.toLocaleString('id-ID')})
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {(() => {
                      const notReadyPeers = participants.filter((p) => !p.isHost && !p.isReady);
                      const allReady = notReadyPeers.length === 0;
                      return (
                        <div className="flex flex-col gap-1.5">
                          <button
                            type="button"
                            disabled={!allReady || !roomSelection?.ids.length}
                            onClick={() => {
                              if (!allReady || !roomSelection?.ids.length) return;
                              const nextRunId = crypto.randomUUID();
                              currentIndexRef.current = 0;
                              revealedRef.current = false;
                              finishedRef.current = false;
                              runIdRef.current = nextRunId;
                              selectionRef.current = roomSelection;
                              modeRef.current = 'exam';
                              setCurrentIndex(0);
                              setRevealed(false);
                              setDiscussionFinished(false);
                              setAnswerState({});
                              setRunId(nextRunId);
                              setSharedSelection(roomSelection);
                              setMode('exam');
                              const inlineSelection = roomSelection.ids.length <= 200 ? roomSelection : undefined;
                              void (async () => {
                                await pushStudyRoomSnapshot(buildRoomSnapshot(), hostResumeTokenRef.current || undefined).catch(() => {});
                                send('study_started', { currentIndex: 0, runId: nextRunId, selection: inlineSelection });
                              })();
                            }}
                            className={`min-h-[46px] rounded-full font-semibold text-sm transition-colors ${
                              allReady
                                ? 'bg-primary hover:bg-inverse text-on-primary cursor-pointer'
                                : 'bg-surface-2 text-ink-2 border border-line cursor-not-allowed'
                            }`}
                          >
                            {allReady
                              ? `Mulai Diskusi · ${topicOptions.find((t) => t.id === topicFilter)?.label}`
                              : `Menunggu ${notReadyPeers.length} peserta siap...`}
                          </button>
                          {!allReady && (
                            <p className="text-[11px] font-medium text-warning text-center">
                              Belum siap: {notReadyPeers.map((p) => p.nickname).join(', ')}
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <p className="text-[11px] text-ink-2">
                      Pilih maksimal 3 pemain untuk <strong>Tim A</strong> dan 3 pemain untuk <strong>Tim B</strong> dari {participants.length} peserta di room ini.
                    </p>
                    <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                      {participants.map((p) => (
                        <div
                          key={`team-${p.userId}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2"
                        >
                          <span className="text-xs font-semibold text-ink truncate">{p.nickname}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleAssignTeam(p.userId, p.team === 'A' ? null : 'A')}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                                p.team === 'A'
                                  ? 'bg-primary text-on-primary'
                                  : 'bg-surface-2 text-ink-2 hover:text-ink'
                              }`}
                            >
                              Tim A
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAssignTeam(p.userId, p.team === 'B' ? null : 'B')}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                                p.team === 'B'
                                  ? 'bg-warning text-white'
                                  : 'bg-surface-2 text-ink-2 hover:text-ink'
                              }`}
                            >
                              Tim B
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] font-semibold text-ink-2 tabular-nums">
                      Tim A: {participants.filter((p) => p.team === 'A').length}/3 · Tim B: {participants.filter((p) => p.team === 'B').length}/3
                    </p>
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
        ) : subtopicFilter === null ? (
          <div className="flex flex-col gap-4 rounded-[24px] border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  {canControlRoom && (
                    <button
                      type="button"
                      onClick={handleBackToLobby}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-line bg-background hover:bg-surface-2 text-xs font-semibold text-ink transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Lobby
                    </button>
                  )}
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {topicOptions.find((t) => t.id === topicFilter)?.label ?? 'Paket Soal'}
                  </p>
                </div>
                <h2 className="font-display text-lg font-bold text-ink mt-1.5">
                  Pilih Materi &amp; Subtopik Diskusi
                </h2>
                <p className="text-xs text-ink-2 mt-0.5">
                  {canControlRoom
                    ? 'Racik beberapa materi atau pilih satu subtopik untuk menampilkan soal ke semua peserta.'
                    : 'Menunggu Host memilih materi & subtopik diskusi…'}
                </p>
              </div>
              {canControlRoom && (
                <button
                  type="button"
                  onClick={() => handleSelectSubtopic('ALL')}
                  className="px-4 py-2 rounded-full bg-primary-soft hover:bg-primary hover:text-on-primary text-xs font-semibold text-on-primary-soft transition-colors cursor-pointer"
                >
                  Campuran ({topicPool.reduce((n, t) => n + t.count, 0).toLocaleString('id-ID')})
                </button>
              )}
            </div>

            {canControlRoom ? (
              <div className="flex flex-col gap-3">
                <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4 flex flex-col gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-violet-950">Racik soal dari sumber &amp; materi</h3>
                    <p className="text-xs text-violet-800">Pilih beberapa sumber, materi, atau subtopik. Atur jumlah soal tiap pilihan, minimal 5.</p>
                  </div>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-xs font-semibold text-ink">Sumber soal</legend>
                    <div className="flex flex-wrap gap-2">
                      {mixSourceOptions.map((option) => {
                        const active = option.id === '*' ? mixSourceDraft.length === 0 : mixSourceDraft.includes(option.id);
                        return <button key={option.id} type="button" aria-pressed={active}
                          onClick={() => {
                            setMixSourceDraft((prev) => option.id === '*' ? [] : prev.includes(option.id) ? prev.filter((id) => id !== option.id) : [...prev, option.id]);
                            setMixSubtopicDraft([]);
                            setMixDraftCounts({});
                          }}
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${active ? 'border-violet-600 bg-violet-600 text-white' : 'border-violet-200 bg-white text-violet-800'}`}>
                          {option.label}
                        </button>;
                      })}
                    </div>
                  </fieldset>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-xs font-semibold text-ink">Materi</legend>
                    <div className="flex flex-wrap gap-2">
                      {(['ALL', 'TWK', 'TIU', 'TKP'] as const).map((category) => {
                        const active = category === 'ALL' ? mixCategoryDraft.length === 0 : mixCategoryDraft.includes(category);
                        return <button key={category} type="button" aria-pressed={active}
                          onClick={() => {
                            setMixCategoryDraft((prev) => category === 'ALL' ? [] : prev.includes(category) ? prev.filter((id) => id !== category) : [...prev, category]);
                            setMixSubtopicDraft([]);
                            setMixDraftCounts({});
                          }}
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${active ? 'border-violet-600 bg-violet-600 text-white' : 'border-violet-200 bg-white text-violet-800'}`}>
                          {category === 'ALL' ? 'Semua materi' : category}
                        </button>;
                      })}
                    </div>
                  </fieldset>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-xs font-semibold text-ink">Subtopik (opsional)</legend>
                    <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto">
                      {mixMaterialOptions.map((option) => {
                        const active = mixSubtopicDraft.includes(option.key);
                        return <button key={option.key} type="button" aria-pressed={active}
                          onClick={() => {
                            if (active) {
                              setMixSubtopicDraft((prev) => prev.filter((id) => id !== option.key));
                              setMixDraftCounts((prev) => {
                                if (!(option.key in prev)) return prev;
                                const nextCounts = { ...prev };
                                delete nextCounts[option.key];
                                return nextCounts;
                              });
                            } else {
                              setMixSubtopicDraft((prev) => [...prev, option.key]);
                            }
                          }}
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${active ? 'border-violet-600 bg-violet-600 text-white' : 'border-violet-200 bg-white text-violet-800'}`}>
                          {option.kategori} · {option.label}
                        </button>;
                      })}
                    </div>
                  </fieldset>
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold text-ink">Jumlah soal</span>
                    {(mixSubtopicDraft.length ? mixSubtopicDraft : mixCategoryDraft.length ? mixCategoryDraft : ['ALL']).map((key) => (
                      <label key={key} className="flex items-center justify-between gap-3 text-xs text-violet-950">
                        <span>{key === 'ALL' ? 'Semua materi' : key.replace('::', ' · ')}</span>
                        <input type="number" min={5} max={10000} step={1} aria-label={`Jumlah soal ${key}`}
                          value={mixDraftCounts[key] ?? 5}
                          onChange={(event) => setMixDraftCounts((prev) => ({ ...prev, [key]: Number(event.target.value) }))}
                          className="w-20 rounded-xl border border-violet-200 bg-white px-3 py-2 text-ink" />
                      </label>
                    ))}
                  </div>
                  <button type="button" onClick={addMixSelection} className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white">Tambah ke racikan</button>
                  {mixSelections.length > 0 && <div className="flex flex-col gap-1.5">
                    {mixSelections.map((selection) => {
                      const actual = mixActualCounts[selection.id];
                      const countText = actual !== undefined && actual < selection.count
                        ? `${actual} soal (diminta ${selection.count}, maks. tersedia)`
                        : `${selection.count} soal`;
                      return <div key={selection.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs text-violet-950">
                        <span>{(selection.sourceIds ?? (selection.sourceId === '*' ? [] : [selection.sourceId])).map((id) => mixSourceOptions.find((option) => option.id === id)?.label ?? id).join(', ') || 'Semua sumber'} · {selection.subtopic ? selection.subtopic.replace('::', ' · ') : selection.kategori === 'ALL' ? 'Semua materi' : selection.kategori} · {countText}</span>
                        <button type="button" aria-label="Hapus pilihan materi" onClick={() => removeMixSelection(selection.id)} className="rounded-full p-1 text-violet-700 hover:bg-violet-100"><X className="h-4 w-4" /></button>
                      </div>;
                    })}
                    <div className="rounded-xl border border-violet-200 bg-violet-100/70 px-3 py-2 text-xs text-violet-950">
                      <p className="font-bold">Akan memulai {totalMixCount} soal dari {mixSelections.length} racikan</p>
                      {hasClampedMix && <p className="mt-0.5 text-[11px] text-violet-800">Sebagian pilihan disesuaikan dengan jumlah soal unik yang tersedia.</p>}
                    </div>
                    <button type="button" disabled={startingMix || totalMixCount === 0} onClick={startMixedDiscussion} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50">
                      {startingMix ? 'Menyiapkan racikan…' : `Mulai Diskusi Campuran (${totalMixCount} soal)`}
                    </button>
                  </div>}
                </div>
                {subtopicGroups.map((group) => (
                  <div
                    key={group.kategori}
                    className="rounded-[18px] border border-line bg-background p-3.5 flex flex-col gap-2"
                  >
                    <span
                      className={`w-fit px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        group.kategori === 'TWK'
                          ? 'bg-primary-soft text-on-primary-soft'
                          : group.kategori === 'TIU'
                            ? 'bg-warning-soft text-on-warning-soft'
                            : 'bg-success-soft text-on-success-soft'
                      }`}
                    >
                      {group.kategori} ({group.items.reduce((s, i) => s + i.count, 0)})
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {group.items.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleSelectSubtopic(item.key)}
                          className="px-3.5 py-2 rounded-full border border-line bg-surface hover:bg-primary hover:text-on-primary hover:border-primary text-xs font-semibold text-ink transition-colors cursor-pointer"
                        >
                          {item.label}{' '}
                          <span className="tabular-nums opacity-75">({item.count})</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-[18px] border border-dashed border-line bg-background py-10 px-4 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
                <p className="text-sm font-semibold text-ink">Host sedang memilih subtopik…</p>
                <p className="text-xs text-ink-2 mt-1">
                  Soal akan otomatis tampil begitu Host selesai memilih.
                </p>
              </div>
            )}
          </div>
        ) : currentQuestion ? (
          <div className="flex flex-col gap-4 rounded-[24px] border border-line bg-surface p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-full bg-primary-soft text-on-primary-soft">
                  {currentQuestion.kategori} · {currentQuestion.subkategori}
                </span>
                {canControlRoom && (
                  <>
                    <button
                      type="button"
                      onClick={handleBackToLobby}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-line bg-background hover:bg-surface-2 text-[11px] font-semibold text-ink-2 hover:text-ink transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" /> Lobby
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectSubtopic(null)}
                      className="px-2.5 py-1 rounded-full border border-line bg-background hover:bg-surface-2 text-[11px] font-semibold text-ink-2 hover:text-ink transition-colors cursor-pointer"
                    >
                      Ganti Materi
                    </button>
                  </>
                )}
              </div>
              <span
                className={`tabular-nums ${allAnswered ? 'text-success' : 'text-warning'}`}
              >
                {Object.keys(answerState).length}/{participants.length} menjawab
              </span>
            </div>

            <div data-question-id={currentQuestion.id} className="text-sm sm:text-base font-medium leading-relaxed text-ink">
              <RichMathText text={currentQuestion.pertanyaan} />
            </div>
            {currentQuestion.imageSrc && (
              <div className="overflow-hidden rounded-xl border border-line bg-surface-2/40">
                <Image
                  src={currentQuestion.imageSrc}
                  alt={currentQuestion.imageAlt || `Gambar soal ${currentQuestion.id}`}
                  width={960}
                  height={432}
                  sizes="(max-width: 768px) 100vw, 960px"
                  className="block h-auto max-h-[480px] w-full object-contain"
                />
              </div>
            )}

            <div className="flex flex-col gap-2">
              {(['A', 'B', 'C', 'D', 'E'] as const).map((key) => {
                const text = currentQuestion.pilihan[key];
                if (!text) return null;
                const chosen = selectedOption === key;
                const scoredQuestion = currentQuestion.kategori === 'TKP' && currentQuestion.tkpScores;
                const correct = !scoredQuestion && isQuestionRevealed && currentQuestion.jawaban === key;
                const pickers = isQuestionRevealed
                  ? Object.entries(answerState)
                      .filter(([, opt]) => opt === key)
                      .map(([uid]) => participants.find((p) => p.userId === uid)?.nickname || 'Pejuang')
                  : [];
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isQuestionRevealed}
                    aria-pressed={chosen}
                    onClick={() => handleAnswer(key)}
                    className={`min-h-[48px] rounded-[16px] border px-4 py-2.5 text-left text-xs sm:text-sm transition-colors cursor-pointer disabled:cursor-default flex flex-col gap-1.5 ${
                      correct
                        ? 'border-success bg-success-soft text-on-success-soft font-semibold'
                        : !scoredQuestion && chosen && isQuestionRevealed && !correct
                          ? 'border-danger bg-danger-soft text-on-danger-soft font-semibold'
                          : chosen
                            ? 'border-2 border-primary bg-primary-soft/60 text-on-primary-soft font-semibold'
                            : 'border-line bg-background hover:bg-surface-2 text-ink font-medium'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="font-bold flex-shrink-0">{key}.</span>
                      <span className="flex-1 leading-relaxed">
                        {renderMathInline(text, `sr-opt-${currentQuestion.id}-${key}`)}
                      </span>
                      {scoredQuestion && <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-on-primary-soft">{currentQuestion.tkpScores?.[key]} poin</span>}
                      {!isQuestionRevealed && chosen && <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">Sementara</span>}
                    </div>
                    {isQuestionRevealed && pickers.length > 0 && (
                      <div className="flex flex-wrap gap-1 pl-6">
                        {pickers.map((name, i) => (
                          <span
                            key={`${key}-${name}-${i}`}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              scoredQuestion
                                ? 'bg-primary-soft text-on-primary-soft'
                                : correct
                                ? 'bg-success text-on-success'
                                : 'bg-danger text-on-danger'
                            }`}
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {isQuestionRevealed && (
              <div className="rounded-[18px] border border-line bg-background p-4 flex flex-col gap-3">
                <p className="text-xs font-bold text-ink">Rekap Jawaban Peserta</p>
                {currentQuestion.kategori === 'TKP' && currentQuestion.tkpScores ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[5, 4, 3, 2, 1].map((score) => {
                      const scoredParticipants = participants.filter((participant) => {
                        const option = answerState[participant.userId];
                        return option && currentQuestion.tkpScores?.[option as keyof NonNullable<typeof currentQuestion.tkpScores>] === score;
                      });
                      if (scoredParticipants.length === 0) return null;
                      return <div key={score} className="rounded-xl border border-primary/20 bg-primary-soft/60 p-3">
                        <p className="mb-1 text-[11px] font-bold text-on-primary-soft">Skor {score} ({scoredParticipants.length})</p>
                        <p className="text-xs text-on-primary-soft">{scoredParticipants.map((participant) => `${participant.nickname} (${answerState[participant.userId]})`).join(', ')}</p>
                      </div>;
                    })}
                    {participants.some((participant) => !answerState[participant.userId]) && <div className="rounded-xl border border-line bg-surface-2/60 p-3">
                      <p className="mb-1 text-[11px] font-bold text-ink-2">Belum menjawab ({participants.filter((participant) => !answerState[participant.userId]).length})</p>
                      <p className="text-xs text-ink-2">{participants.filter((participant) => !answerState[participant.userId]).map((participant) => participant.nickname).join(', ')}</p>
                    </div>}
                  </div>
                ) : <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-success-soft/70 border border-success/25 p-3">
                    <p className="text-[11px] font-bold text-on-success-soft mb-1">
                      Benar ({participants.filter((p) => answerState[p.userId] === currentQuestion.jawaban).length})
                    </p>
                    <p className="text-xs text-on-success-soft">
                      {participants
                        .filter((p) => answerState[p.userId] === currentQuestion.jawaban)
                        .map((p) => p.nickname)
                        .join(', ') || 'Belum ada'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-danger-soft/70 border border-danger/25 p-3">
                    <p className="text-[11px] font-bold text-on-danger-soft mb-1">
                      Salah ({participants.filter((p) => answerState[p.userId] && answerState[p.userId] !== currentQuestion.jawaban).length})
                    </p>
                    <p className="text-xs text-on-danger-soft">
                      {participants
                        .filter((p) => answerState[p.userId] && answerState[p.userId] !== currentQuestion.jawaban)
                        .map((p) => `${p.nickname} (${answerState[p.userId]})`)
                        .join(', ') || 'Tidak ada'}
                    </p>
                  </div>
                </div>}
              </div>
            )}

            {isQuestionRevealed && currentQuestion.pembahasan && (
              <div className="min-w-0 rounded-[16px] border border-success/30 bg-success-soft/60 p-3.5 sm:p-4 text-sm text-on-success-soft break-words [overflow-wrap:anywhere]">
                <span className="font-bold block mb-2">Pembahasan:</span>
                <div className="flex min-w-0 flex-col gap-2.5">
                  <QuestionSourceStatus question={currentQuestion} />
                  {currentExplanationSections.map((section, index) => (
                    <section key={`${section.title}-${index}`} className="min-w-0 rounded-xl border border-success/20 bg-background/45 px-3 py-2.5 sm:px-3.5">
                      <h3 className="mb-1 text-xs font-bold leading-5">{section.title}</h3>
                      <div className="min-w-0 text-[13px] leading-6 sm:text-sm sm:leading-7">
                        <RichMathText text={section.body} />
                      </div>
                    </section>
                  ))}
                  <QuestionExplanationExtras sourceNote={currentQuestion.sourceNote} langkahHitung={currentQuestion.langkahHitung} legacyNote={currentQuestion.legacyNote} />
                </div>
              </div>
            )}

            {canControlRoom && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={prevQuestion}
                  disabled={currentIndex <= 0}
                  className="inline-flex items-center justify-center gap-1 min-h-[44px] rounded-full bg-surface-2 hover:bg-primary-soft text-xs font-semibold text-ink disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={revealAnswer}
                  disabled={isQuestionRevealed}
                  className="min-h-[44px] rounded-full bg-warning-soft hover:opacity-90 text-xs font-semibold text-on-warning-soft disabled:opacity-40 cursor-pointer"
                >
                  Kunci Jawaban
                </button>
                <button
                  type="button"
                  onClick={currentIndex >= roomCount - 1 ? finishDiscussion : nextQuestion}
                  className="min-h-[44px] rounded-full bg-primary hover:bg-inverse text-xs font-semibold text-on-primary disabled:opacity-40 cursor-pointer"
                >
                  {currentIndex >= roomCount - 1 ? 'Selesai Diskusi' : 'Berikutnya'}
                </button>
              </div>
            )}
          </div>
        ) : null}

        {/* Discussion Sidebar */}
        <aside className="flex flex-col gap-3 rounded-[24px] border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-sm font-bold text-ink">Diskusi</p>
            <span className="text-[11px] font-medium text-ink-2 tabular-nums">
              {activeSpeakers.length > 0 ? `${activeSpeakers.length} mic aktif` : 'Mode dengar siap'}
            </span>
          </div>

          <div className="flex max-h-56 min-h-[140px] flex-col gap-1.5 overflow-y-auto rounded-[16px] bg-background border border-line p-3">
            {chat.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-2">Belum ada pesan diskusi</p>
            ) : (
              chat.map((m) => (
                <div key={m.id} className="text-xs text-ink leading-snug">
                  <span className="font-semibold text-primary">{m.nickname}: </span>
                  {m.text}
                </div>
              ))
            )}
          </div>

          <div className="flex gap-1.5">
            {['👍', '😂', '💡', '🔥', '👏'].map((emote) => (
              <button
                key={emote}
                type="button"
                onClick={() => sendEmote(emote)}
                className="flex-1 rounded-full border border-line bg-background hover:bg-surface-2 py-1.5 text-sm transition-colors cursor-pointer"
              >
                {emote}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleChat();
              }}
              placeholder="Tulis diskusi..."
              className="min-h-[42px] min-w-0 flex-1 rounded-full border border-line bg-background px-3.5 text-xs text-ink placeholder:text-ink-2/60 outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={handleChat}
              aria-label="Kirim pesan"
              className="w-10 h-10 rounded-full bg-primary hover:bg-inverse text-on-primary flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </aside>
      </div>
      {showHostLeaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 flex flex-col gap-3">
            <h3 className="font-display font-black text-base text-ink">Kamu adalah Host Room</h3>
            <p className="text-xs text-ink-2 leading-relaxed">
              Pilih apakah ingin memindahkan peran host ke peserta lain (room tetap hidup &amp; status Siap semua peserta utuh), atau membubarkan room secara permanen.
            </p>
            {participants.filter((p) => p.userId !== myStudyUserId).map((p) => (
              <button
                key={p.userId}
                type="button"
                onClick={() => void handleTransferHost(p.userId, true)}
                className="w-full min-h-[42px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black text-xs cursor-pointer"
              >
                Pindahkan Host ke {p.nickname} &amp; Keluar
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setShowHostLeaveModal(false);
                void handleCloseRoom();
              }}
              className="w-full min-h-[42px] rounded-xl border border-rose-500/50 bg-rose-500/15 text-rose-700 font-display font-black text-xs cursor-pointer"
            >
              Bubarkan Room untuk Semua Peserta
            </button>
            <button
              type="button"
              onClick={() => setShowHostLeaveModal(false)}
              className="w-full min-h-[40px] rounded-xl border border-line bg-surface-2 text-ink font-display font-bold text-xs cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
