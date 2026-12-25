import { Suspense } from 'react';
import QuestionStudio from '@/components/workspace/QuestionStudio';

export const metadata = { title: 'Studio Soal Lokal | Duel Pejuang NIP' };

type PageProps = { searchParams: Promise<{ bagian?: string }> };

async function QuestionStudioContent({ searchParams }: PageProps) {
  const params = await searchParams;
  return <QuestionStudio key={params.bagian ?? 'ringkasan'} initialSection={params.bagian} />;
}

export default function QuestionStudioPage(props: PageProps) {
  return <Suspense fallback={<main className="p-6" role="status">Memuat Studio Soal…</main>}>
    <QuestionStudioContent {...props} />
  </Suspense>;
}
