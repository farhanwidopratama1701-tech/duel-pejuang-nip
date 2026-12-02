'use client';

import { useMemo } from 'react';
import type { TryoutResult } from '@/lib/tryoutTypes';
import { buildTryoutReviewEntries } from '@/lib/studyReview';
import QuestionReviewExplorer from '@/components/QuestionReviewExplorer';

interface TryoutReviewViewProps {
  result: TryoutResult;
  onBack: () => void;
  onPracticeQuestions?: (questionIds: string[]) => void;
}

export default function TryoutReviewView({ result, onBack, onPracticeQuestions }: TryoutReviewViewProps) {
  const entries = useMemo(() => buildTryoutReviewEntries(result), [result]);

  return (
    <QuestionReviewExplorer
      title="Bedah Soal Tryout"
      subtitle={`${result.nickname} · Skor ${result.skorTotal} (${result.totalBenar} benar · ${result.totalSalah} salah · ${result.totalKosong} kosong)`}
      entries={entries}
      onBack={onBack}
      backLabel="Kembali ke Hasil Tryout"
      showFlagFilter
      onPracticeQuestions={onPracticeQuestions}
      practiceLabel="Latih Soal Salah / Belum Maks di Arena Duel"
    />
  );
}
