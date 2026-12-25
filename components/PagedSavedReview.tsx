'use client';

import { useEffect, useState } from 'react';
import QuestionReviewExplorer from './QuestionReviewExplorer';
import { lookupQuestions } from '@/lib/skdClient';
import type { Question } from '@/lib/types';

const PAGE_SIZE = 20;

export default function PagedSavedReview({ title, ids, onBack, onPracticeQuestions }: {
  title: string;
  ids: string[];
  onBack: () => void;
  onPracticeQuestions: (ids: string[]) => void;
}) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ page: number; questions: Question[]; error: string } | null>(null);
  const questions = result?.page === page ? result.questions : [];
  const error = result?.page === page ? result.error : '';
  const pages = Math.max(1, Math.ceil(ids.length / PAGE_SIZE));
  useEffect(() => {
    let active = true;
    lookupQuestions(ids.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE))
      .then((items) => { if (active) setResult({ page, questions: items, error: '' }); })
      .catch(() => { if (active) setResult({ page, questions: [], error: 'Gagal memuat pembahasan.' }); });
    return () => { active = false; };
  }, [ids, page]);
  const entries = questions.map((question, i) => ({
    uid: question.id, number: (page - 1) * PAGE_SIZE + i + 1, question, chosen: null,
  }));
  return (
    <div>
      <div className="flex items-center justify-center gap-3 p-3">
        <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}>Sebelumnya</button>
        <span>{page} / {pages}</span>
        <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pages}>Berikutnya</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <QuestionReviewExplorer title={title} subtitle={`${ids.length} soal tersimpan`}
        entries={entries} onBack={onBack} onPracticeQuestions={onPracticeQuestions} />
    </div>
  );
}
