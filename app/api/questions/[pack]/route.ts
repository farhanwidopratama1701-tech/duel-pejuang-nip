import { connection, NextResponse } from 'next/server';
import { getPlayableQuestionsByPack, getQuestionBankManifest } from '@/lib/server/questionBank';
import type { QuestionPackSlug } from '@/lib/types';

const VALID_SHARDS = new Set<string>(['twk', 'tiu', 'tkp']);

export async function GET(
  _request: Request,
  context: { params: Promise<{ pack: string }> }
) {
  await connection();
  const { pack } = await context.params;
  const manifest = getQuestionBankManifest();

  if (pack === 'meta') {
    return NextResponse.json(manifest, {
      headers: {
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
      },
    });
  }

  if (!VALID_SHARDS.has(pack)) {
    return NextResponse.json(
      { ok: false, error: `Pack soal '${pack}' tidak dikenal.` },
      { status: 404 }
    );
  }

  const questions = getPlayableQuestionsByPack(pack as QuestionPackSlug);
  return NextResponse.json(
    {
      ok: true,
      pack,
      version: manifest.version,
      total: questions.length,
      questions,
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
      },
    }
  );
}
