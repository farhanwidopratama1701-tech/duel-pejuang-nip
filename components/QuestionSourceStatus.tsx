import type { Question } from '@/lib/types';

export default function QuestionSourceStatus({ question }: { question: Question }) {
  return question.source ? null : (
    <span className="inline-flex w-fit rounded-full border border-amber-300/70 bg-amber-100/70 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
      Sumber PDF belum diverifikasi
    </span>
  );
}
