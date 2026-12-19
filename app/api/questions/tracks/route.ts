import { connection, NextResponse } from 'next/server';
import {
  getExtraTrackCountsByModule,
  getExtraTrackQuestions,
  getQuestionBankManifest,
} from '@/lib/server/questionBank';

export async function GET(request: Request) {
  await connection();
  const questions = getExtraTrackQuestions();
  const countsByModule = getExtraTrackCountsByModule();
  const manifest = getQuestionBankManifest();
  const requestedVersion = new URL(request.url).searchParams.get('v');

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
        'Cache-Control': requestedVersion === manifest.version
          ? 'public, max-age=31536000, s-maxage=31536000, immutable'
          : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
      },
    }
  );
}
