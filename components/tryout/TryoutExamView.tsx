'use client';

import { useEffect, useRef, useReducer, useCallback, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid3x3, LogOut } from 'lucide-react';
import {
  TryoutQuestion,
  AnswerSlot,
  AnswerStatus,
  EXAM_DURATION_SECONDS,
} from '@/lib/tryoutTypes';
import {
  hitungHasilSesi,
  generateSessionId,
  saveTryoutAutosave,
  clearTryoutAutosave,
  type TryoutAutosave,
} from '@/lib/tryoutLogic';
import type { TryoutResult } from '@/lib/tryoutTypes';

import TryoutTimerBar from './TryoutTimerBar';
import TryoutQuestionCard from './TryoutQuestionCard';
import TryoutNavPanel from './TryoutNavPanel';
import TryoutSubmitModal from './TryoutSubmitModal';

interface TryoutExamViewProps {
  questions: TryoutQuestion[];
  nickname: string;
  initialAutosave?: TryoutAutosave | null;
  onFinish: (result: TryoutResult) => void;
  onExit: () => void;
}

// ── State & Reducer ──────────────────────────────────────────

interface LocalExamState {
  answers: AnswerSlot[];
  currentIndex: number;
  isSubmitted: boolean;
  startedAt: number;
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
  initialAutosave,
  onFinish,
  onExit,
}: TryoutExamViewProps) {
  const [state, dispatch] = useReducer(examReducer, {
    answers: initialAutosave?.answers ?? initAnswers(questions),
    currentIndex: initialAutosave?.currentIndex ?? 0,
    isSubmitted: false,
    startedAt: Date.now(),
  });

  // Timer via useRef — tidak menyebabkan re-render komponen besar
  const initialTime = initialAutosave?.timeLeftSeconds ?? EXAM_DURATION_SECONDS;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeLeftRef = useRef(initialTime);
  const [timeLeftDisplay, setTimeLeftDisplay] = useState(initialTime);
  const [showNavPanel, setShowNavPanel] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right');
  const sessionIdRef = useRef(generateSessionId());
  const finishedRef = useRef(false);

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

  // Start timer
  useEffect(() => {
    timerRef.current = setInterval(() => {
      timeLeftRef.current -= 1;
      setTimeLeftDisplay(timeLeftRef.current);
      if (timeLeftRef.current <= 0) {
        clearInterval(timerRef.current!);
        handleAutoSubmit();
      }
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []); // eslint-disable-line

  const handleAutoSubmit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    dispatch({ type: 'SUBMIT' });
  }, []);

  const handleManualSubmit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    dispatch({ type: 'SUBMIT' });
    setShowSubmitModal(false);
  }, []);

  // Auto-save progres setiap ada perubahan jawaban/halaman atau tiap 5 detik
  useEffect(() => {
    if (finishedRef.current || state.isSubmitted) return;
    saveTryoutAutosave({
      questions,
      answers: state.answers,
      currentIndex: state.currentIndex,
      timeLeftSeconds: timeLeftRef.current,
      savedAt: new Date().toISOString(),
    });
  }, [questions, state.answers, state.currentIndex, state.isSubmitted]);

  useEffect(() => {
    const autoSaveTimer = setInterval(() => {
      if (!finishedRef.current && !state.isSubmitted) {
        saveTryoutAutosave({
          questions,
          answers: state.answers,
          currentIndex: state.currentIndex,
          timeLeftSeconds: timeLeftRef.current,
          savedAt: new Date().toISOString(),
        });
      }
    }, 5000);
    return () => clearInterval(autoSaveTimer);
  }, [questions, state.answers, state.currentIndex, state.isSubmitted]);

  // Ketika submitted → hitung hasil & hapus autosave
  useEffect(() => {
    if (!state.isSubmitted) return;
    clearTryoutAutosave();
    const durasiDetik = EXAM_DURATION_SECONDS - timeLeftRef.current;
    const result = hitungHasilSesi(
      questions,
      state.answers,
      nickname,
      durasiDetik,
      sessionIdRef.current
    );
    setTimeout(() => onFinish(result), 300);
  }, [state.isSubmitted]); // eslint-disable-line

  const navigate = useCallback((newIndex: number) => {
    setSlideDirection(newIndex > state.currentIndex ? 'right' : 'left');
    dispatch({ type: 'NAVIGATE', index: newIndex });
  }, [state.currentIndex]);

  const answered = state.answers.filter((a) => a.answer !== null).length;
  const currentQ = questions[state.currentIndex];
  const currentSlot = state.answers[state.currentIndex];

  if (!currentQ) return null;

  return (
    <div className="min-h-screen w-full max-w-3xl mx-auto bg-slate-100 flex flex-col">

      {/* Timer bar */}
      <TryoutTimerBar
        timeLeftSeconds={timeLeftDisplay}
        answeredCount={answered}
        totalQuestions={questions.length}
      />

      {/* Top bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between">
        <button
          onClick={() => setShowExitModal(true)}
          className="flex items-center gap-1 text-slate-500 hover:text-red-500 font-bold text-sm transition-colors"
        >
          <LogOut className="w-4 h-4" /> Keluar
        </button>
        <span className="font-black text-slate-900 text-sm">
          Simulasi CAT SKD
        </span>
        <button
          onClick={() => setShowNavPanel(true)}
          className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-xs px-2.5 py-1.5 rounded-xl hover:bg-indigo-100 transition-colors"
        >
          <Grid3x3 className="w-3.5 h-3.5" /> Panel
        </button>
      </div>

      {/* Konten soal */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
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
      <div className="bg-white border-t-2 border-slate-900 shadow-[0_-3px_0px_0px_#0f172a] px-4 py-3 flex flex-col gap-2">
        {/* Prev / Next */}
        <div className="flex gap-2">
          <button
            onClick={() => navigate(Math.max(0, state.currentIndex - 1))}
            disabled={state.currentIndex === 0}
            className="flex items-center gap-1.5 flex-1 justify-center py-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold text-slate-700 rounded-xl border-2 border-slate-300 transition-all active:translate-y-0.5 text-sm"
          >
            <ChevronLeft className="w-4 h-4" /> Sebelumnya
          </button>
          <button
            onClick={() => navigate(Math.min(questions.length - 1, state.currentIndex + 1))}
            disabled={state.currentIndex === questions.length - 1}
            className="flex items-center gap-1.5 flex-1 justify-center py-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold text-slate-700 rounded-xl border-2 border-slate-300 transition-all active:translate-y-0.5 text-sm"
          >
            Selanjutnya <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Submit */}
        <button
          onClick={() => setShowSubmitModal(true)}
          className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-base rounded-2xl border-2 border-slate-900 shadow-[3px_3px_0px_0px_#0f172a] active:translate-y-1 active:shadow-none transition-all"
        >
          ✅ Selesai &amp; Kirim Jawaban
        </button>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm">
          <div className="w-full max-h-[calc(100dvh-2rem)] max-w-xs overflow-y-auto rounded-2xl border-2 border-slate-900 bg-white p-5 text-center shadow-[6px_6px_0px_0px_#0f172a]">
            <div className="text-4xl mb-2">⚠️</div>
            <h3 className="font-black text-slate-900 text-lg mb-1">Keluar dari Tryout?</h3>
            <p className="text-xs text-slate-600 mb-4">
              Semua jawaban yang sudah kamu isi ({answered}/{questions.length} soal) tidak akan disimpan.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowExitModal(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-sm rounded-xl border-2 border-slate-900"
              >
                Lanjut Ujian
              </button>
              <button
                onClick={() => {
                  finishedRef.current = true;
                  clearTryoutAutosave();
                  setShowExitModal(false);
                  onExit();
                }}
                className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white font-black text-sm rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a]"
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
