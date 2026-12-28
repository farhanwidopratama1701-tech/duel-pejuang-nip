-- Persistent, idempotent storage for locked answers in Study Rooms.
-- Keyed by (room_code, run_id, user_id, question_id) so retries after
-- disconnect never create duplicates or overwrite a locked choice.
CREATE TABLE IF NOT EXISTS public.study_room_answers (
  room_code TEXT NOT NULL CHECK (room_code ~ '^[A-Z0-9-]{4,8}$'),
  run_id TEXT NOT NULL CHECK (length(btrim(run_id)) BETWEEN 1 AND 128),
  user_id TEXT NOT NULL CHECK (length(btrim(user_id)) BETWEEN 1 AND 128),
  nickname TEXT NOT NULL DEFAULT 'Pejuang' CHECK (length(btrim(nickname)) BETWEEN 1 AND 64),
  question_id TEXT NOT NULL CHECK (length(btrim(question_id)) BETWEEN 1 AND 160),
  question_index INTEGER NOT NULL DEFAULT 0 CHECK (question_index >= 0),
  option TEXT NOT NULL CHECK (option IN ('A', 'B', 'C', 'D', 'E')),
  locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (room_code, run_id, user_id, question_id)
);

CREATE INDEX IF NOT EXISTS study_room_answers_room_run_idx
  ON public.study_room_answers (room_code, run_id);

ALTER TABLE public.study_room_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_room_answers FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_study_room_answers_batch(p_answers JSONB)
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

  INSERT INTO public.study_room_answers (
    room_code, run_id, user_id, nickname, question_id, question_index, option, locked_at
  )
  SELECT
    upper(btrim(item->>'room_code')),
    btrim(item->>'run_id'),
    btrim(item->>'user_id'),
    COALESCE(NULLIF(btrim(item->>'nickname'), ''), 'Pejuang'),
    btrim(item->>'question_id'),
    GREATEST(0, COALESCE((item->>'question_index')::INTEGER, 0)),
    upper(btrim(item->>'option')),
    COALESCE((item->>'locked_at')::TIMESTAMPTZ, now())
  FROM jsonb_array_elements(p_answers) AS item
  WHERE upper(btrim(COALESCE(item->>'room_code', ''))) ~ '^[A-Z0-9-]{4,8}$'
    AND length(btrim(COALESCE(item->>'run_id', ''))) BETWEEN 1 AND 128
    AND length(btrim(COALESCE(item->>'user_id', ''))) BETWEEN 1 AND 128
    AND length(btrim(COALESCE(item->>'question_id', ''))) BETWEEN 1 AND 160
    AND upper(btrim(COALESCE(item->>'option', ''))) IN ('A', 'B', 'C', 'D', 'E')
  ON CONFLICT (room_code, run_id, user_id, question_id) DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_study_room_answers(
  p_room_code TEXT,
  p_run_id TEXT
)
RETURNS TABLE (
  question_id TEXT,
  user_id TEXT,
  nickname TEXT,
  option TEXT,
  question_index INTEGER,
  locked_at TIMESTAMPTZ
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT a.question_id, a.user_id, a.nickname, a.option, a.question_index, a.locked_at
  FROM public.study_room_answers AS a
  WHERE a.room_code = upper(btrim(COALESCE(p_room_code, '')))
    AND a.run_id = btrim(COALESCE(p_run_id, ''));
$$;

REVOKE ALL ON FUNCTION public.save_study_room_answers_batch(JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_study_room_answers(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_study_room_answers_batch(JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_study_room_answers(TEXT, TEXT) TO anon, authenticated;
