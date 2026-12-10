import { NextResponse } from 'next/server';
import {
  getExtraTrackCountsByModule,
  getExtraTrackQuestions,
  getQuestionBankManifest,
} from '@/lib/server/questionBank';

export function GET() {
  const questions = getExtraTrackQuestions();
  const countsByModule = getExtraTrackCountsByModule();
  const manifest = getQuestionBankManifest();

  return NextResponse.json(
    {
      ok: true,
      version: manifest.version,
      total: questions.length,
      countsByModule,
      questions,
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
      },
    }
  );
}
