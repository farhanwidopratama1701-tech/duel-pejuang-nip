import { connection, NextResponse } from 'next/server';
import {
  getExtraTrackCountsByModule,
  getExtraTrackQuestions,
  getQuestionBankManifest,
} from '@/lib/server/questionBank';

export async function GET() {
  await connection();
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
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
      },
    }
  );
}
