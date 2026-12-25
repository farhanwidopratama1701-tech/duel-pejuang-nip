'use client';

import { useEffect, useRef, useReducer, useCallback, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid3x3, Loader2, LogOut } from 'lucide-react';
import {
  TryoutQuestion,
  TryoutMode,
  AnswerSlot,
  AnswerStatus,
  TRYOUT_MODE_INFO,
  type TryoutResult,
} from '@/lib/tryoutTypes';
import type { Formasi } from '@/lib/types';
import {
  hitungHasilSesi,
  inferTryoutModeFromCounts,
  generateSessionId,
  saveTryoutAutosave,
  getTryoutAutosaveDeadline,
  clearTryoutAutosave,
  type TryoutAutosave,
} from '@/lib/tryoutLogic';

import TryoutTimerBar from './TryoutTimerBar';
import TryoutQuestionCard from './TryoutQuestionCard';
import TryoutNavPanel, { TryoutNavPanelGrid } from './TryoutNavPanel';
import TryoutSubmitModal from './TryoutSubmitModal';

interface TryoutExamViewProps {
  questions: TryoutQuestion[];
  nickname: string;
  mode?: TryoutMode;
  formasi?: Formasi;
  durationSeconds?: number;
  initialAutosave?: TryoutAutosave | null;
  onFinish: (result: TryoutResult) => void;
  onExit: () => void;
}

// ── State & Reducer ──────────────────────────────────────────

interface LocalExamState {
  answers: AnswerSlot[];
  currentIndex: number;
  isSubmitted: boolean;
}

type ExamAction =
  | { type: 'ANSWER'; index: number; option: string }
  | { type: 'TOGGLE_FLAG'; index: number }
  | { type: 'NAVIGATE'; index: number }
  | { type: 'SUBMIT' };

function initAnswers(questions: TryoutQuestion[]): AnswerSlot[] {
  return questions.map((_, i) => ({
    questionIndex: i,
    answer: null,
    status: 'unanswered' as AnswerStatus,
  }));
}

function examReducer(state: LocalExamState, action: ExamAction): LocalExamState {
  switch (action.type) {
    case 'ANSWER': {
      const updated = [...state.answers];
      updated[action.index] = {
        ...updated[action.index],
        answer: action.option,
        status: updated[action.index].status === 'flagged' ? 'flagged' : 'answered',
        timeAnswered: Date.now(),
      };
      return { ...state, answers: updated };
    }
    case 'TOGGLE_FLAG': {
      const updated = [...state.answers];
      const slot = updated[action.index];
      updated[action.index] = {
        ...slot,
        status: slot.status === 'flagged' ? (slot.answer ? 'answered' : 'unanswered') : 'flagged',
      };
      return { ...state, answers: updated };
    }
    case 'NAVIGATE':
      return { ...state, currentIndex: action.index };
    case 'SUBMIT':
      return { ...state, isSubmitted: true };
    default:
      return state;
  }
}

// ── Komponen Utama ───────────────────────────────────────────

export default function TryoutExamView({
  questions,
  nickname,
  mode,
  formasi = 'umum',
  durationSeconds,
  initialAutosave,
  onFinish,
  onExit,
}: TryoutExamViewProps) {
  const inferredMode: TryoutMode =
    mode ??
    initialAutosave?.mode ??
    inferTryoutModeFromCounts(
      questions.filter((q) => q.kategori === 'TWK').length,
      questions.filter((q) => q.kategori === 'TIU').length,
      questions.filter((q) => q.kategori === 'TKP').length,
      questions
    );
  const effectiveFormasi: Formasi = formasi ?? initialAutosave?.formasi ?? 'umum';
  const effectiveDuration =
    durationSeconds ??
    initialAutosave?.durationSeconds ??
    TRYOUT_MODE_INFO[inferredMode].durationSeconds;

  const [state, dispatch] = useReducer(examReducer, {
    answers: initialAutosave?.answers ?? initAnswers(questions),
    currentIndex: initialAutosave?.currentIndex ?? 0,
    isSubmitted: false,
  });

  // Wall-clock deadline timer — tahan throttling tab di HP / browser background
  const restoredDeadline = initialAutosave
    ? getTryoutAutosaveDeadline(initialAutosave)
    : 0;
  const [initialTime] = useState(() => initialAutosave && Number.isFinite(restoredDeadline)
    ? Math.max(0, Math.ceil((restoredDeadline - Date.now()) / 1000))
    : effectiveDuration);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deadlineMsRef = useRef<number>(Number.isFinite(restoredDeadline) ? restoredDeadline : 0);
  const timeLeftRef = useRef<number>(initialTime);
  const [timeLeftDisplay, setTimeLeftDisplay] = useState(initialTime);
  const [showNavPanel, setShowNavPanel] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right');
  const sessionIdRef = useRef<string>(initialAutosave?.sessionId ?? '');
  const finishedRef = useRef(false);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const answersRef = useRef(state.answers);
  const onFinishRef = useRef(onFinish);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    answersRef.current = state.answers;
    onFinishRef.current = onFinish;
  }, [state.answers, onFinish]);

  useEffect(() => {
    if (!sessionIdRef.current) {
      sessionIdRef.current = generateSessionId();
    }
  }, []);

  const handleAutoSubmit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    dispatch({ type: 'SUBMIT' });
  }, []);

  const handleManualSubmit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    dispatch({ type: 'SUBMIT' });
    setShowSubmitModal(false);
  }, []);

  // Warn before accidental browser close/refresh during tryout
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!finishedRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Start wall-clock countdown & resync on visibilitychange
  useEffect(() => {
    if (finishedRef.current) return;
    if (deadlineMsRef.current === 0) {
      deadlineMsRef.current = Date.now() + timeLeftRef.current * 1000;
    }

    const syncClock = () => {
      if (finishedRef.current) return;
      const remaining = Math.max(0, Math.ceil((deadlineMsRef.current - Date.now()) / 1000));
      timeLeftRef.current = remaining;
      setTimeLeftDisplay(remaining);
      if (remaining <= 0) {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        handleAutoSubmit();
      }
    };

    const initTimer = setTimeout(syncClock, 0);
    timerRef.current = setInterval(syncClock, 1000);
    document.addEventListener('visibilitychange', syncClock);

    return () => {
      clearTimeout(initTimer);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, [handleAutoSubmit]);

  // Auto-save progres setiap ada perubahan jawaban/halaman atau tiap 5 detik
  useEffect(() => {
    if (finishedRef.current || state.isSubmitted) return;
    saveTryoutAutosave({
      sessionId: sessionIdRef.current || undefined,
      questions,
      answers: state.answers,
      currentIndex: state.currentIndex,
      timeLeftSeconds: timeLeftRef.current,
      savedAt: new Date().toISOString(),
      mode: inferredMode,
      formasi: effectiveFormasi,
      durationSeconds: effectiveDuration,
      deadlineMs: deadlineMsRef.current || Date.now() + timeLeftRef.current * 1000,
    });
  }, [questions, state.answers, state.currentIndex, state.isSubmitted, inferredMode, effectiveFormasi, effectiveDuration]);

  useEffect(() => {
    const autoSaveTimer = setInterval(() => {
      if (!finishedRef.current && !state.isSubmitted) {
        saveTryoutAutosave({
          sessionId: sessionIdRef.current || undefined,
          questions,
          answers: state.answers,
          currentIndex: state.currentIndex,
          timeLeftSeconds: timeLeftRef.current,
          savedAt: new Date().toISOString(),
          mode: inferredMode,
          formasi: effectiveFormasi,
          durationSeconds: effectiveDuration,
          deadlineMs: deadlineMsRef.current || Date.now() + timeLeftRef.current * 1000,
        });
      }
    }, 5000);
    return () => clearInterval(autoSaveTimer);
  }, [questions, state.answers, state.currentIndex, state.isSubmitted, inferredMode, effectiveFormasi, effectiveDuration]);

  // Ketika submitted → hitung hasil & hapus autosave
  useEffect(() => {
    if (!state.isSubmitted) return;
    clearTryoutAutosave();
    const durasiDetik = Math.max(0, effectiveDuration - timeLeftRef.current);
    const sid = sessionIdRef.current || generateSessionId();
    sessionIdRef.current = sid;
    const result = hitungHasilSesi(
      questions,
      answersRef.current,
      nickname,
      durasiDetik,
      sid,
      { mode: inferredMode, formasi: effectiveFormasi }
    );
    finishTimerRef.current = setTimeout(() => onFinishRef.current(result), 300);
    return () => {
      if (finishTimerRef.current) {
        clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
    };
  }, [state.isSubmitted, questions, nickname, effectiveDuration, inferredMode, effectiveFormasi]);

  const navigate = useCallback((newIndex: number) => {
    setSlideDirection(newIndex > state.currentIndex ? 'right' : 'left');
    dispatch({ type: 'NAVIGATE', index: newIndex });
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [state.currentIndex]);

  const answered = state.answers.filter((a) => a.answer !== null).length;
  const currentQ = questions[state.currentIndex];
  const currentSlot = state.answers[state.currentIndex];

  if (!currentQ) return null;

  return (
    <div className="h-[100dvh] md:h-[calc(100dvh-3rem)] w-full max-w-6xl mx-auto bg-background md:bg-surface md:rounded-[24px] md:border md:border-line md:overflow-hidden flex flex-col">

      {/* Timer bar */}
      <TryoutTimerBar
        timeLeftSeconds={timeLeftDisplay}
        totalSeconds={effectiveDuration}
        answeredCount={answered}
        totalQuestions={questions.length}
        modeLabel={TRYOUT_MODE_INFO[inferredMode].shortLabel}
      />

      {/* Top bar */}
      <div className="bg-surface-2/60 border-b border-line px-4 sm:px-6 py-2 flex items-center justify-between gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => setShowExitModal(true)}
          className="flex items-center gap-1.5 min-h-[40px] px-2 -ml-1 text-ink-2 hover:text-danger font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Keluar
        </button>
        <span className="font-display font-bold text-ink text-xs sm:text-sm truncate">
          {TRYOUT_MODE_INFO[inferredMode].label}
        </span>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setShowNavPanel(true)}
            className="lg:hidden flex items-center gap-1.5 min-h-[38px] bg-primary-soft text-on-primary-soft font-semibold text-xs px-3 py-1.5 rounded-full hover:bg-surface-2 transition-colors cursor-pointer"
          >
            <Grid3x3 className="w-3.5 h-3.5" /> Panel
          </button>
          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            className="lg:hidden flex items-center gap-1 min-h-[38px] bg-primary hover:bg-inverse text-on-primary font-semibold text-xs px-3.5 py-1.5 rounded-full transition-colors cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>

      {/* Body 2-kolom di Desktop (CAT BKN layout), 1-kolom di Mobile */}
      <div className="stitch-exam-layout flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1fr_320px]">
        <div className="flex-1 min-h-0 flex flex-col bg-background">
          {/* Konten soal */}
          <div ref={scrollContainerRef} className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
            <TryoutQuestionCard
              question={currentQ}
              questionNumber={state.currentIndex + 1}
              slot={currentSlot}
              onAnswer={(opt) => dispatch({ type: 'ANSWER', index: state.currentIndex, option: opt })}
              onToggleFlag={() => dispatch({ type: 'TOGGLE_FLAG', index: state.currentIndex })}
              direction={slideDirection}
            />
          </div>

          {/* Footer navigasi */}
          <div className="flex-shrink-0 bg-surface border-t border-line px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex gap-3">
            <button
              type="button"
              onClick={() => navigate(Math.max(0, state.currentIndex - 1))}
              disabled={state.currentIndex === 0}
              className="flex items-center gap-1.5 flex-1 min-h-[44px] justify-center py-2.5 bg-surface-2 hover:bg-primary-soft disabled:opacity-40 font-semibold text-ink rounded-full transition-colors text-sm cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" /> Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => navigate(Math.min(questions.length - 1, state.currentIndex + 1))}
              disabled={state.currentIndex === questions.length - 1}
              className="flex items-center gap-1.5 flex-1 min-h-[44px] justify-center py-2.5 bg-primary hover:bg-inverse disabled:opacity-40 font-semibold text-on-primary rounded-full transition-colors text-sm cursor-pointer disabled:cursor-not-allowed"
            >
              Selanjutnya <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop Permanent Right CAT Panel */}
        <aside className="stitch-exam-nav hidden lg:flex flex-col border-l border-line bg-surface min-h-0">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between flex-shrink-0">
            <span className="font-display font-bold text-ink text-xs uppercase tracking-wider">
              Panel Nomor Soal
            </span>
            <span className="text-xs font-semibold text-primary tabular-nums">
              {answered}/{questions.length} terjawab
            </span>
          </div>
          <TryoutNavPanelGrid
            answers={state.answers}
            questions={questions}
            currentIndex={state.currentIndex}
            onSelect={navigate}
            columnsClass="grid-cols-6"
          />
          <div className="p-4 border-t border-line bg-surface flex-shrink-0">
            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="w-full min-h-[46px] py-2.5 bg-primary hover:bg-inverse text-on-primary font-semibold text-sm rounded-full transition-colors cursor-pointer"
            >
              Selesai &amp; Kirim Jawaban
            </button>
          </div>
        </aside>
      </div>

      {/* Nav panel */}
      <TryoutNavPanel
        isOpen={showNavPanel}
        onClose={() => setShowNavPanel(false)}
        answers={state.answers}
        questions={questions}
        currentIndex={state.currentIndex}
        onNavigate={navigate}
      />

      {/* Submit in-progress overlay while server grades & hydrates pembahasan */}
      {state.isSubmitted && (
        <div className="fixed inset-0 z-tooltip flex items-center justify-center bg-inverse/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-[24px] border border-line bg-surface p-6 text-center shadow-xl">
            <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-primary" />
            <p className="font-display font-bold text-ink text-base">Menilai Jawaban Tryout…</p>
            <p className="mt-1 text-xs text-ink-2">
              Menghitung skor &amp; menyiapkan pembahasan resmi.
            </p>
          </div>
        </div>
      )}

      {/* Submit modal */}
      {showSubmitModal && (
        <TryoutSubmitModal
          answers={state.answers}
          timeLeftSeconds={timeLeftDisplay}
          onConfirm={handleManualSubmit}
          onCancel={() => setShowSubmitModal(false)}
        />
      )}

      {/* Exit confirmation modal */}
      {showExitModal && (
        <div className="fixed inset-0 z-tooltip flex items-center justify-center overflow-y-auto bg-inverse/50 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tryout-exit-title"
            className="w-full max-h-[calc(100dvh-2rem)] max-w-sm overflow-y-auto rounded-[24px] border border-line bg-surface p-6 text-center shadow-xl"
          >
            <h3 id="tryout-exit-title" className="font-display font-bold text-ink text-xl mb-1.5">
              Keluar dari Tryout?
            </h3>
            <p className="text-sm text-ink-2 mb-5">
              Semua jawaban yang sudah kamu isi ({answered}/{questions.length} soal) tidak akan disimpan.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="flex-1 min-h-[44px] py-2.5 bg-surface-2 hover:bg-primary-soft text-ink font-semibold text-sm rounded-full transition-colors cursor-pointer"
              >
                Lanjut Ujian
              </button>
              <button
                type="button"
                onClick={() => {
                  finishedRef.current = true;
                  clearTryoutAutosave();
                  setShowExitModal(false);
                  onExit();
                }}
                className="flex-1 min-h-[44px] py-2.5 bg-danger hover:opacity-90 text-on-danger font-semibold text-sm rounded-full transition-opacity cursor-pointer"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
