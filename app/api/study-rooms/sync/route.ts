import { NextResponse } from 'next/server';
import {
  clearStudyRoomServer,
  getStudyRoomSyncServer,
  isValidRoomCode,
  normalizeRoomCode,
  saveStudyAnswersBatchServer,
  saveStudyRoomSnapshotServer,
} from '@/lib/server/studyRoomStore';
import type { PendingStudyAnswer, StudyRoomSnapshot } from '@/lib/studyRoomSync';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const roomCode = normalizeRoomCode(params.get('roomCode') || '');
  const runId = params.get('runId') || undefined;
  if (!isValidRoomCode(roomCode)) {
    return NextResponse.json({ ok: false, error: 'Kode room tidak valid.' }, { status: 400 });
  }
  const data = await getStudyRoomSyncServer(roomCode, runId);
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

  if (body.action === 'save_state') {
    const snapshot = body.snapshot as StudyRoomSnapshot | undefined;
    const code = normalizeRoomCode(snapshot?.roomCode || '');
    if (!snapshot || !isValidRoomCode(code)) {
      return NextResponse.json({ ok: false, error: 'Snapshot room tidak valid.' }, { status: 400 });
    }
    const token = typeof body.hostResumeToken === 'string' ? body.hostResumeToken : undefined;
    const result = await saveStudyRoomSnapshotServer(snapshot, token);
    return NextResponse.json(
      { ok: true, persistence: result.persistence },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (body.action === 'save_answers_batch') {
    const rawAnswers = body.answers;
    if (!Array.isArray(rawAnswers) || rawAnswers.length > 200) {
      return NextResponse.json({ ok: false, error: 'Daftar jawaban tidak valid.' }, { status: 400 });
    }
    const valid = rawAnswers.filter(
      (item): item is PendingStudyAnswer =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.key === 'string' &&
        isValidRoomCode(normalizeRoomCode(String(item.roomCode || ''))) &&
        typeof item.runId === 'string' &&
        item.runId.length > 0 &&
        typeof item.userId === 'string' &&
        item.userId.length > 0 &&
        typeof item.questionId === 'string' &&
        item.questionId.length > 0 &&
        ['A', 'B', 'C', 'D', 'E'].includes(String(item.option || ''))
    );
    const result = await saveStudyAnswersBatchServer(valid);
    return NextResponse.json(
      { ok: true, ackKeys: result.ackKeys, persistence: result.persistence },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (body.action === 'clear_run' || body.action === 'close_room') {
    const code = normalizeRoomCode(String(body.roomCode || ''));
    if (!isValidRoomCode(code)) {
      return NextResponse.json({ ok: false, error: 'Kode room tidak valid.' }, { status: 400 });
    }
    const runId = typeof body.runId === 'string' ? body.runId : undefined;
    const token = typeof body.hostResumeToken === 'string' ? body.hostResumeToken : undefined;
    await clearStudyRoomServer(code, runId, body.action === 'close_room', token);
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal.' }, { status: 400 });
}
