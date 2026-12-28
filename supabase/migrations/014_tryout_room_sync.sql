-- Durable persistence for Tryout Bareng (room session, per-question answers, submissions).
-- Prevents losing exams, waiting screens, or post-reconnect answers on disconnect/refresh/sleep.

CREATE TABLE IF NOT EXISTS public.tryout_room_sessions (
  room_code TEXT PRIMARY KEY CHECK (room_code ~ '^[A-Z0-9-]{4,8}$'),
  session_epoch TEXT NOT NULL,
  host_user_id TEXT NOT NULL CHECK (length(btrim(host_user_id)) BETWEEN 1 AND 128),
  question_ids JSONB NOT NULL CHECK (jsonb_typeof(question_ids) = 'array'),
  started_at_ms BIGINT NOT NULL,
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds > 0),
  participants JSONB NOT NULL DEFAULT '[]'::JSONB CHECK (jsonb_typeof(participants) = 'array'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revealed')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tryout_room_answers (
  room_code TEXT NOT NULL CHECK (room_code ~ '^[A-Z0-9-]{4,8}$'),
  session_epoch TEXT NOT NULL,
  user_id TEXT NOT NULL CHECK (length(btrim(user_id)) BETWEEN 1 AND 128),
  question_index INTEGER NOT NULL CHECK (question_index >= 0),
  question_id TEXT NOT NULL CHECK (length(btrim(question_id)) BETWEEN 1 AND 160),
  answer TEXT CHECK (answer IS NULL OR answer IN ('A', 'B', 'C', 'D', 'E')),
  status TEXT NOT NULL DEFAULT 'unanswered' CHECK (status IN ('unanswered', 'answered', 'flagged')),
  updated_at_ms BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (room_code, session_epoch, user_id, question_index)
);

CREATE INDEX IF NOT EXISTS tryout_room_answers_room_epoch_idx
  ON public.tryout_room_answers (room_code, session_epoch);

CREATE TABLE IF NOT EXISTS public.tryout_room_submissions (
  room_code TEXT NOT NULL CHECK (room_code ~ '^[A-Z0-9-]{4,8}$'),
  session_epoch TEXT NOT NULL,
  user_id TEXT NOT NULL CHECK (length(btrim(user_id)) BETWEEN 1 AND 128),
  nickname TEXT NOT NULL DEFAULT 'Pejuang' CHECK (length(btrim(nickname)) BETWEEN 1 AND 64),
  duration_seconds INTEGER NOT NULL DEFAULT 1 CHECK (duration_seconds >= 1),
  result_json JSONB,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (room_code, session_epoch, user_id)
);

ALTER TABLE public.tryout_room_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tryout_room_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tryout_room_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tryout_room_sessions, public.tryout_room_answers, public.tryout_room_submissions
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_tryout_room_session(
  p_room_code TEXT,
  p_session_epoch TEXT,
  p_host_user_id TEXT,
  p_question_ids JSONB,
  p_started_at_ms BIGINT,
  p_duration_seconds INTEGER,
  p_participants JSONB,
  p_status TEXT DEFAULT 'active'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(btrim(COALESCE(p_room_code, '')));
BEGIN
  IF v_code !~ '^[A-Z0-9-]{4,8}$'
     OR jsonb_typeof(p_question_ids) <> 'array'
     OR jsonb_typeof(p_participants) <> 'array' THEN
    RAISE EXCEPTION 'Invalid tryout room session' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.tryout_room_sessions (
    room_code, session_epoch, host_user_id, question_ids, started_at_ms, duration_seconds, participants, status, updated_at
  ) VALUES (
    v_code, p_session_epoch, btrim(p_host_user_id), p_question_ids, p_started_at_ms,
    GREATEST(1, p_duration_seconds), p_participants,
    CASE WHEN p_status = 'revealed' THEN 'revealed' ELSE 'active' END,
    now()
  )
  ON CONFLICT (room_code) DO UPDATE
    SET session_epoch = EXCLUDED.session_epoch,
        question_ids = EXCLUDED.question_ids,
        started_at_ms = EXCLUDED.started_at_ms,
        duration_seconds = EXCLUDED.duration_seconds,
        participants = EXCLUDED.participants,
        status = CASE WHEN public.tryout_room_sessions.status = 'revealed' THEN 'revealed' ELSE EXCLUDED.status END,
        updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_tryout_room_answers_batch(p_answers JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  IF jsonb_typeof(p_answers) <> 'array' THEN
    RAISE EXCEPTION 'p_answers must be a JSON array' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.tryout_room_answers (
    room_code, session_epoch, user_id, question_index, question_id, answer, status, updated_at_ms, updated_at
  )
  SELECT
    upper(btrim(item->>'room_code')),
    btrim(item->>'session_epoch'),
    btrim(item->>'user_id'),
    GREATEST(0, COALESCE((item->>'question_index')::INTEGER, 0)),
    btrim(item->>'question_id'),
    NULLIF(upper(btrim(COALESCE(item->>'answer', ''))), ''),
    CASE WHEN item->>'status' IN ('unanswered', 'answered', 'flagged') THEN item->>'status' ELSE 'unanswered' END,
    COALESCE((item->>'updated_at_ms')::BIGINT, 0),
    now()
  FROM jsonb_array_elements(p_answers) AS item
  WHERE upper(btrim(COALESCE(item->>'room_code', ''))) ~ '^[A-Z0-9-]{4,8}$'
    AND length(btrim(COALESCE(item->>'session_epoch', ''))) > 0
    AND length(btrim(COALESCE(item->>'user_id', ''))) BETWEEN 1 AND 128
    AND length(btrim(COALESCE(item->>'question_id', ''))) BETWEEN 1 AND 160
  ON CONFLICT (room_code, session_epoch, user_id, question_index) DO UPDATE
    SET answer = EXCLUDED.answer,
        status = EXCLUDED.status,
        question_id = EXCLUDED.question_id,
        updated_at_ms = EXCLUDED.updated_at_ms,
        updated_at = now()
    WHERE EXCLUDED.updated_at_ms >= public.tryout_room_answers.updated_at_ms;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_tryout_room_submission(
  p_room_code TEXT,
  p_session_epoch TEXT,
  p_user_id TEXT,
  p_nickname TEXT,
  p_duration_seconds INTEGER,
  p_result_json JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.tryout_room_submissions (
    room_code, session_epoch, user_id, nickname, duration_seconds, result_json, submitted_at, updated_at
  ) VALUES (
    upper(btrim(p_room_code)), btrim(p_session_epoch), btrim(p_user_id),
    COALESCE(NULLIF(btrim(p_nickname), ''), 'Pejuang'),
    GREATEST(1, COALESCE(p_duration_seconds, 1)),
    p_result_json, now(), now()
  )
  ON CONFLICT (room_code, session_epoch, user_id) DO UPDATE
    SET nickname = EXCLUDED.nickname,
        duration_seconds = EXCLUDED.duration_seconds,
        result_json = COALESCE(EXCLUDED.result_json, public.tryout_room_submissions.result_json),
        updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_tryout_room_sync(p_room_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(btrim(COALESCE(p_room_code, '')));
  v_session JSONB;
  v_epoch TEXT;
  v_answers JSONB;
  v_subs JSONB;
BEGIN
  SELECT to_jsonb(s) INTO v_session
  FROM public.tryout_room_sessions AS s
  WHERE s.room_code = v_code;

  IF v_session IS NULL THEN
    RETURN jsonb_build_object('session', NULL, 'answers', '[]'::JSONB, 'submissions', '[]'::JSONB);
  END IF;

  v_epoch := v_session->>'session_epoch';

  SELECT COALESCE(jsonb_agg(to_jsonb(a)), '[]'::JSONB) INTO v_answers
  FROM public.tryout_room_answers AS a
  WHERE a.room_code = v_code AND a.session_epoch = v_epoch;

  SELECT COALESCE(jsonb_agg(to_jsonb(sub)), '[]'::JSONB) INTO v_subs
  FROM public.tryout_room_submissions AS sub
  WHERE sub.room_code = v_code AND sub.session_epoch = v_epoch;

  RETURN jsonb_build_object('session', v_session, 'answers', v_answers, 'submissions', v_subs);
END;
$$;

REVOKE ALL ON FUNCTION public.save_tryout_room_session(TEXT, TEXT, TEXT, JSONB, BIGINT, INTEGER, JSONB, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_tryout_room_answers_batch(JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_tryout_room_submission(TEXT, TEXT, TEXT, TEXT, INTEGER, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_tryout_room_sync(TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.save_tryout_room_session(TEXT, TEXT, TEXT, JSONB, BIGINT, INTEGER, JSONB, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_tryout_room_answers_batch(JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_tryout_room_submission(TEXT, TEXT, TEXT, TEXT, INTEGER, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_tryout_room_sync(TEXT) TO anon, authenticated;
