import { NextResponse } from 'next/server';
import {
  getTryoutRoomSyncServer,
  isValidTryoutRoomCode,
  normalizeTryoutRoomCode,
  saveTryoutAnswersBatchServer,
  saveTryoutSessionServer,
  saveTryoutSubmissionServer,
} from '@/lib/server/tryoutRoomStore';
import type { TryoutAnswerEntry, TryoutRoomSessionRecord } from '@/lib/tryoutRoomSync';
import type { AnswerSlot, TryoutResult } from '@/lib/tryoutTypes';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const roomCode = normalizeTryoutRoomCode(params.get('roomCode') || '');
  if (!isValidTryoutRoomCode(roomCode)) {
    return NextResponse.json({ ok: false, error: 'Kode room tidak valid.' }, { status: 400 });
  }
  const data = await getTryoutRoomSyncServer(roomCode);
  return NextResponse.json(
    { ok: true, ...data },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== 'string') {
    return NextResponse.json({ ok: false, error: 'Permintaan tidak valid.' }, { status: 400 });
  }

  if (body.action === 'save_session') {
    const session = body.session as Omit<TryoutRoomSessionRecord, 'updatedAtMs'> | undefined;
    const code = normalizeTryoutRoomCode(session?.roomCode || '');
    if (!session || !isValidTryoutRoomCode(code) || !Array.isArray(session.questionIds)) {
      return NextResponse.json({ ok: false, error: 'Sesi tryout tidak valid.' }, { status: 400 });
    }
    const res = await saveTryoutSessionServer({ ...session, roomCode: code });
    return NextResponse.json({ ok: true, ...res }, { headers: { 'Cache-Control': 'no-store' } });
  }

  if (body.action === 'save_answers_batch') {
    const rawAnswers = body.answers;
    if (!Array.isArray(rawAnswers) || rawAnswers.length > 200) {
      return NextResponse.json({ ok: false, error: 'Daftar jawaban tidak valid.' }, { status: 400 });
    }
    const valid = rawAnswers.filter(
      (item): item is TryoutAnswerEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.key === 'string' &&
        isValidTryoutRoomCode(normalizeTryoutRoomCode(String(item.roomCode || ''))) &&
        typeof item.sessionEpoch === 'string' &&
        item.sessionEpoch.length > 0 &&
        typeof item.userId === 'string' &&
        item.userId.length > 0 &&
        typeof item.questionIndex === 'number' &&
        typeof item.questionId === 'string' &&
        item.questionId.length > 0 &&
        (item.answer === null || ['A', 'B', 'C', 'D', 'E'].includes(String(item.answer)))
    );
    const res = await saveTryoutAnswersBatchServer(valid);
    return NextResponse.json(
      { ok: true, ackKeys: res.ackKeys, result: res.recomputedResult, persistence: res.persistence },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (body.action === 'submit_participant') {
    const code = normalizeTryoutRoomCode(String(body.roomCode || ''));
    const sessionEpoch = String(body.sessionEpoch || '');
    const userId = String(body.userId || '');
    if (!isValidTryoutRoomCode(code) || !sessionEpoch || !userId) {
      return NextResponse.json({ ok: false, error: 'Data submit tidak valid.' }, { status: 400 });
    }
    const res = await saveTryoutSubmissionServer({
      roomCode: code,
      sessionEpoch,
      userId,
      nickname: String(body.nickname || 'Pejuang'),
      durationSeconds: Number(body.durationSeconds) || 1,
      sessionId: String(body.sessionId || `to-${code}-${userId}`),
      result: (body.result as TryoutResult | null | undefined) ?? null,
      answers: Array.isArray(body.answers) ? (body.answers as AnswerSlot[]) : undefined,
      questionIds: Array.isArray(body.questionIds) ? (body.questionIds as string[]) : undefined,
    });
    return NextResponse.json({ ok: true, ...res }, { headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal.' }, { status: 400 });
}
