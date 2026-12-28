import type { AnswerSlot, TryoutQuestion, TryoutParticipant } from './tryoutTypes';
import type { Kategori } from './types';
import type { MixSelection } from './studyQuestionMix';
import type { StudyAnswers } from './studyDiscussionScore';

export type StudyRecovery = {
  kind: 'study';
  roomCode: string;
  runId: string;
  isHost: boolean;
  currentIndex: number;
  revealed: boolean;
  finished: boolean;
  topicFilter: string;
  subtopicFilter: string | null;
  mixSelections: MixSelection[];
  selection: { ids: string[]; groups: Record<Kategori, number> };
  answers: StudyAnswers;
  updatedAt: number;
};

export type TryoutRoomRecovery = {
  kind: 'tryout-room';
  roomCode: string;
  userId?: string;
  isHost: boolean;
  questions: TryoutQuestion[];
  answers: AnswerSlot[];
  currentIndex: number;
  startedAtMs: number;
  durationSeconds: number;
  sessionId: string;
  submitted?: boolean;
  participants?: TryoutParticipant[];
  updatedAt: number;
};

export type RoomRecovery = StudyRecovery | TryoutRoomRecovery;
const PREFIX = 'dpn_room_recovery_v1_';
export const RECOVERY_EVENT = 'dpn-room-recovery';
const STUDY_MAX_AGE = 24 * 60 * 60 * 1000;

export function readRoomRecovery(kind: RoomRecovery['kind'], now = Date.now()): RoomRecovery | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PREFIX + kind);
    if (!raw) return null;
    const value = JSON.parse(raw) as RoomRecovery;
    if (!value || value.kind !== kind || typeof value.roomCode !== 'string' || !value.roomCode ||
      typeof value.updatedAt !== 'number' || !Number.isFinite(value.updatedAt)) return null;
    if (value.kind === 'study') {
      if (!value.runId || !Array.isArray(value.selection?.ids) || !value.answers ||
        now - value.updatedAt > STUDY_MAX_AGE) return null;
    } else {
      if (!Array.isArray(value.questions) || !value.questions.length ||
        !Array.isArray(value.answers) || value.answers.length !== value.questions.length ||
        !Number.isFinite(value.startedAtMs) || !Number.isFinite(value.durationSeconds)) return null;
      const deadline = value.startedAtMs + value.durationSeconds * 1000;
      // Keep finished-but-not-yet-viewed tryout rooms recoverable for 24h so a
      // participant who finished early and returned later can still see results.
      if (value.submitted) {
        if (now - value.updatedAt > STUDY_MAX_AGE && now >= deadline + STUDY_MAX_AGE) return null;
      } else if (now >= deadline) {
        return null;
      }
    }
    return value;
  } catch { return null; }
}

export function saveRoomRecovery(value: RoomRecovery): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREFIX + value.kind, JSON.stringify(value));
    window.dispatchEvent(new Event(RECOVERY_EVENT));
  } catch { /* Storage may be unavailable. */ }
}

export function clearRoomRecovery(kind: RoomRecovery['kind'], roomCode?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (roomCode) {
      const raw = localStorage.getItem(PREFIX + kind);
      if (!raw || (JSON.parse(raw) as RoomRecovery).roomCode !== roomCode) return;
    }
    localStorage.removeItem(PREFIX + kind);
    window.dispatchEvent(new Event(RECOVERY_EVENT));
  } catch { /* Storage may be unavailable. */ }
}
export function requestedRoomRecovery(kind: RoomRecovery['kind'], code: string): RoomRecovery | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('pulihkan') !== kind) return null;
  const saved = readRoomRecovery(kind);
  return saved?.roomCode === code ? saved : null;
}
