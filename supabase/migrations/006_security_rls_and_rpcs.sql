-- ============================================================
-- Migration 006: Row-Level Security (RLS), Hardened Storage,
-- and Server/RPC Guardrails untuk Duel Pejuang NIP
-- Jalankan di Supabase → SQL Editor
-- ============================================================

-- ── 1. Tabel baru untuk mencegah replay klaim misi harian ──
CREATE TABLE IF NOT EXISTS public.daily_mission_claims (
  user_id     TEXT        NOT NULL,
  claim_date  DATE        NOT NULL DEFAULT CURRENT_DATE,
  claim_key   TEXT        NOT NULL,
  claimed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, claim_date, claim_key)
);

-- ── 2. Aktifkan RLS di semua tabel publik ─────────────────
ALTER TABLE public.questions                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_question_history    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tryout_sessions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tryout_rooms             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tryout_room_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arena_leaderboard        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photobooth_gallery       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_presence            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_mission_claims     ENABLE ROW LEVEL SECURITY;

-- ── 3. Cabut hak tulis langsung dari anon & authenticated ────
-- Semua mutasi data berjalan melalui API route server / SECURITY DEFINER RPC.
REVOKE ALL ON TABLE public.questions                FROM anon, authenticated;
REVOKE ALL ON TABLE public.user_question_history    FROM anon, authenticated;
REVOKE ALL ON TABLE public.tryout_sessions          FROM anon, authenticated;
REVOKE ALL ON TABLE public.tryout_rooms             FROM anon, authenticated;
REVOKE ALL ON TABLE public.tryout_room_participants FROM anon, authenticated;
REVOKE ALL ON TABLE public.arena_leaderboard        FROM anon, authenticated;
REVOKE ALL ON TABLE public.photobooth_gallery       FROM anon, authenticated;
REVOKE ALL ON TABLE public.user_presence            FROM anon, authenticated;
REVOKE ALL ON TABLE public.daily_mission_claims     FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public        FROM anon, authenticated;

-- Berikan hak SELECT read-only hanya untuk tabel publik & Realtime feed
GRANT SELECT ON TABLE public.questions                TO anon, authenticated;
GRANT SELECT ON TABLE public.tryout_sessions          TO anon, authenticated;
GRANT SELECT ON TABLE public.tryout_rooms             TO anon, authenticated;
GRANT SELECT ON TABLE public.tryout_room_participants TO anon, authenticated;
GRANT SELECT ON TABLE public.arena_leaderboard        TO anon, authenticated;
GRANT SELECT ON TABLE public.photobooth_gallery       TO anon, authenticated;
GRANT SELECT ON TABLE public.user_presence            TO anon, authenticated;

-- ── 4. Kebijakan RLS SELECT read-only (wajib untuk Realtime) ─
DROP POLICY IF EXISTS "Public read questions" ON public.questions;
CREATE POLICY "Public read questions"
  ON public.questions FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read tryout_sessions" ON public.tryout_sessions;
CREATE POLICY "Public read tryout_sessions"
  ON public.tryout_sessions FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read tryout_rooms" ON public.tryout_rooms;
CREATE POLICY "Public read tryout_rooms"
  ON public.tryout_rooms FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read tryout_room_participants" ON public.tryout_room_participants;
CREATE POLICY "Public read tryout_room_participants"
  ON public.tryout_room_participants FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read arena_leaderboard" ON public.arena_leaderboard;
CREATE POLICY "Public read arena_leaderboard"
  ON public.arena_leaderboard FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read photobooth_gallery" ON public.photobooth_gallery;
CREATE POLICY "Public read photobooth_gallery"
  ON public.photobooth_gallery FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read user_presence" ON public.user_presence;
CREATE POLICY "Public read user_presence"
  ON public.user_presence FOR SELECT
  TO anon, authenticated
  USING (true);

-- ── 5. Perketat Storage Bucket "photobooth" ─────────────────
-- Pastikan hanya gambar ekstensi aman yang bisa diupload dan tutup DELETE bebas oleh anon
DROP POLICY IF EXISTS "Public read photobooth" ON storage.objects;
CREATE POLICY "Public read photobooth"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'photobooth');

DROP POLICY IF EXISTS "Public upload photobooth" ON storage.objects;
CREATE POLICY "Public upload photobooth"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'photobooth'
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
    AND char_length(name) BETWEEN 8 AND 160
  );

-- Hapus policy DELETE terbuka (IDOR: siapa saja dulu bisa hapus file orang lain)
DROP POLICY IF EXISTS "Public delete photobooth" ON storage.objects;

-- ── 6. SECURITY DEFINER RPCs (Validasi + Atomik) ────────────

-- 6a. Histori soal per userId (tanpa expose SELECT/DELETE global)
CREATE OR REPLACE FUNCTION public.get_user_question_history(p_user_id TEXT)
RETURNS SETOF TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT question_id
    FROM public.user_question_history
    WHERE user_id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_user_question_history(
  p_user_id TEXT,
  p_question_ids TEXT[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RAISE EXCEPTION 'Invalid user_id';
  END IF;
  IF p_question_ids IS NULL OR COALESCE(array_length(p_question_ids, 1), 0) = 0 THEN
    RETURN;
  END IF;
  IF array_length(p_question_ids, 1) > 150 THEN
    RAISE EXCEPTION 'Too many question_ids in single batch';
  END IF;

  INSERT INTO public.user_question_history (user_id, question_id)
  SELECT p_user_id, qid
  FROM unnest(p_question_ids) AS qid
  WHERE EXISTS (SELECT 1 FROM public.questions q WHERE q.id = qid)
  ON CONFLICT (user_id, question_id) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_user_question_history(
  p_user_id TEXT,
  p_kategori TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RAISE EXCEPTION 'Invalid user_id';
  END IF;
  IF p_kategori NOT IN ('TWK', 'TIU', 'TKP') THEN
    RAISE EXCEPTION 'Invalid kategori';
  END IF;

  DELETE FROM public.user_question_history uqh
  USING public.questions q
  WHERE uqh.user_id = p_user_id
    AND uqh.question_id = q.id
    AND q.kategori = p_kategori;
END;
$$;

-- 6b. Submit sesi tryout dengan validasi rentang SKD BKN
CREATE OR REPLACE FUNCTION public.submit_tryout_session(
  p_user_id TEXT,
  p_nickname TEXT,
  p_skor_twk INT,
  p_skor_tiu INT,
  p_skor_tkp INT,
  p_skor_total INT,
  p_lulus_semua BOOLEAN,
  p_durasi_detik INT,
  p_question_ids TEXT[],
  p_answers JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nick TEXT := left(trim(COALESCE(p_nickname, '')), 24);
  v_id UUID;
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RAISE EXCEPTION 'Invalid user_id';
  END IF;
  IF char_length(v_nick) < 1 THEN
    v_nick := 'Pejuang';
  END IF;
  IF p_skor_twk < 0 OR p_skor_twk > 150 THEN
    RAISE EXCEPTION 'Invalid TWK score';
  END IF;
  IF p_skor_tiu < 0 OR p_skor_tiu > 175 THEN
    RAISE EXCEPTION 'Invalid TIU score';
  END IF;
  IF p_skor_tkp < 0 OR p_skor_tkp > 225 THEN
    RAISE EXCEPTION 'Invalid TKP score';
  END IF;
  IF p_skor_total <> (p_skor_twk + p_skor_tiu + p_skor_tkp) THEN
    RAISE EXCEPTION 'Score total mismatch';
  END IF;
  IF p_durasi_detik < 0 OR p_durasi_detik > 7200 THEN
    RAISE EXCEPTION 'Invalid duration';
  END IF;
  IF p_question_ids IS NOT NULL AND array_length(p_question_ids, 1) > 150 THEN
    RAISE EXCEPTION 'Too many questions';
  END IF;

  INSERT INTO public.tryout_sessions (
    user_id, nickname, skor_twk, skor_tiu, skor_tkp,
    skor_total, lulus_semua, durasi_detik, question_ids, answers
  )
  VALUES (
    p_user_id, v_nick, p_skor_twk, p_skor_tiu, p_skor_tkp,
    p_skor_total, COALESCE(p_lulus_semua, FALSE), p_durasi_detik, p_question_ids, p_answers
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- 6c. Record duel / bot / mission progress secara atomik (delta bounded)
CREATE OR REPLACE FUNCTION public.record_arena_match(
  p_user_id TEXT,
  p_nickname TEXT,
  p_selected_formasi TEXT,
  p_points_delta INT,
  p_streak_mode TEXT,
  p_is_claim BOOLEAN DEFAULT FALSE,
  p_claim_key TEXT DEFAULT NULL
)
RETURNS TABLE(rank_points INT, win_streak INT, applied BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nick TEXT := left(trim(COALESCE(p_nickname, '')), 24);
  v_curr_rp INT := 0;
  v_curr_streak INT := 0;
  v_last_upd TIMESTAMPTZ;
  v_inserted_claim INT := 0;
  v_next_rp INT;
  v_next_streak INT;
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RAISE EXCEPTION 'Invalid user_id';
  END IF;
  IF char_length(v_nick) < 1 THEN
    RAISE EXCEPTION 'Nickname is required';
  END IF;
  IF p_selected_formasi NOT IN ('cumlaude', 'umum', 'daerah') THEN
    RAISE EXCEPTION 'Invalid formasi';
  END IF;
  IF p_points_delta < -15 OR p_points_delta > 50 THEN
    RAISE EXCEPTION 'Points delta out of allowed bounds';
  END IF;
  IF p_streak_mode NOT IN ('increment', 'reset', 'keep') THEN
    RAISE EXCEPTION 'Invalid streak mode';
  END IF;

  SELECT al.rank_points, al.win_streak, al.updated_at
  INTO v_curr_rp, v_curr_streak, v_last_upd
  FROM public.arena_leaderboard al
  WHERE al.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    v_curr_rp := 0;
    v_curr_streak := 0;
    v_last_upd := NULL;
  END IF;

  -- Pencegahan replay untuk klaim misi harian
  IF COALESCE(p_is_claim, FALSE) THEN
    IF p_claim_key IS NULL OR char_length(trim(p_claim_key)) < 1 THEN
      RAISE EXCEPTION 'Missing claim_key';
    END IF;
    INSERT INTO public.daily_mission_claims (user_id, claim_date, claim_key)
    VALUES (p_user_id, CURRENT_DATE, left(trim(p_claim_key), 64))
    ON CONFLICT (user_id, claim_date, claim_key) DO NOTHING;
    GET DIAGNOSTICS v_inserted_claim = ROW_COUNT;

    IF v_inserted_claim = 0 THEN
      RETURN QUERY SELECT v_curr_rp, v_curr_streak, FALSE;
      RETURN;
    END IF;
  ELSIF p_points_delta > 0 AND v_last_upd IS NOT NULL AND v_last_upd > NOW() - INTERVAL '3 seconds' THEN
    -- Anti-burst spam duel API
    RETURN QUERY SELECT v_curr_rp, v_curr_streak, FALSE;
    RETURN;
  END IF;

  v_next_rp := GREATEST(0, v_curr_rp + p_points_delta);
  v_next_streak := CASE
    WHEN p_streak_mode = 'increment' THEN v_curr_streak + 1
    WHEN p_streak_mode = 'reset' THEN 0
    ELSE v_curr_streak
  END;

  INSERT INTO public.arena_leaderboard (user_id, nickname, rank_points, win_streak, selected_formasi, updated_at)
  VALUES (p_user_id, v_nick, v_next_rp, v_next_streak, p_selected_formasi, NOW())
  ON CONFLICT (user_id) DO UPDATE SET
    nickname = EXCLUDED.nickname,
    rank_points = EXCLUDED.rank_points,
    win_streak = EXCLUDED.win_streak,
    selected_formasi = EXCLUDED.selected_formasi,
    updated_at = NOW();

  RETURN QUERY SELECT v_next_rp, v_next_streak, TRUE;
END;
$$;

-- 6d. Sinkronisasi profil ringan (hanya nickname & formasi, tidak bisa ubah RP/streak)
CREATE OR REPLACE FUNCTION public.sync_arena_profile(
  p_user_id TEXT,
  p_nickname TEXT,
  p_selected_formasi TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nick TEXT := left(trim(COALESCE(p_nickname, '')), 24);
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RETURN;
  END IF;
  IF char_length(v_nick) < 1 OR p_selected_formasi NOT IN ('cumlaude', 'umum', 'daerah') THEN
    RETURN;
  END IF;

  INSERT INTO public.arena_leaderboard (user_id, nickname, rank_points, win_streak, selected_formasi, updated_at)
  VALUES (p_user_id, v_nick, 0, 0, p_selected_formasi, NOW())
  ON CONFLICT (user_id) DO UPDATE SET
    nickname = EXCLUDED.nickname,
    selected_formasi = EXCLUDED.selected_formasi,
    updated_at = NOW();
END;
$$;

-- 6e. Photobooth: buat entry (validasi URL Storage + rate limit), reaksi atomik, & hapus milik sendiri
CREATE OR REPLACE FUNCTION public.create_photobooth_entry(
  p_user_id TEXT,
  p_nickname TEXT,
  p_image_url TEXT
)
RETURNS SETOF public.photobooth_gallery
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nick TEXT := left(trim(COALESCE(p_nickname, '')), 24);
  v_recent TIMESTAMPTZ;
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RAISE EXCEPTION 'Invalid user_id';
  END IF;
  IF char_length(v_nick) < 1 THEN
    v_nick := 'Pejuang';
  END IF;
  IF p_image_url IS NULL OR p_image_url !~ '^https://[a-zA-Z0-9.-]+/storage/v1/object/public/photobooth/[^/]+$' THEN
    RAISE EXCEPTION 'Invalid photobooth storage URL';
  END IF;

  SELECT MAX(created_at) INTO v_recent
  FROM public.photobooth_gallery
  WHERE user_id = p_user_id;

  IF v_recent IS NOT NULL AND v_recent > NOW() - INTERVAL '10 seconds' THEN
    RAISE EXCEPTION 'Rate limit: tunggu 10 detik sebelum upload foto berikutnya';
  END IF;

  RETURN QUERY
    INSERT INTO public.photobooth_gallery (user_id, nickname, image_url, reactions)
    VALUES (p_user_id, v_nick, p_image_url, '{}'::jsonb)
    RETURNING *;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_photobooth_reaction(
  p_photo_id UUID,
  p_emoji TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_reactions JSONB;
BEGIN
  IF p_emoji NOT IN ('🔥', '💪', '⭐', '🏆', '❤️') THEN
    RAISE EXCEPTION 'Emoji reaksi tidak diizinkan';
  END IF;

  UPDATE public.photobooth_gallery
  SET reactions = jsonb_set(
    COALESCE(reactions, '{}'::jsonb),
    ARRAY[p_emoji],
    to_jsonb(COALESCE((reactions ->> p_emoji)::INT, 0) + 1),
    TRUE
  )
  WHERE id = p_photo_id
  RETURNING reactions INTO v_reactions;

  RETURN COALESCE(v_reactions, '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_photobooth_entry(
  p_photo_id UUID,
  p_user_id TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_image_url TEXT;
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 THEN
    RETURN NULL;
  END IF;

  DELETE FROM public.photobooth_gallery
  WHERE id = p_photo_id AND user_id = p_user_id
  RETURNING image_url INTO v_image_url;

  RETURN v_image_url;
END;
$$;

-- 6f. User Presence aman per user_id
CREATE OR REPLACE FUNCTION public.upsert_user_presence(
  p_user_id TEXT,
  p_nickname TEXT,
  p_device_type TEXT,
  p_current_view TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_nick TEXT := left(trim(COALESCE(p_nickname, '')), 24);
  v_device TEXT := CASE WHEN p_device_type IN ('mobile', 'desktop', 'unknown') THEN p_device_type ELSE 'unknown' END;
  v_view TEXT := left(trim(COALESCE(p_current_view, 'menu')), 32);
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RETURN;
  END IF;
  IF char_length(v_nick) < 1 THEN
    RETURN;
  END IF;

  INSERT INTO public.user_presence (user_id, nickname, device_type, current_view, last_seen)
  VALUES (p_user_id, v_nick, v_device, v_view, NOW())
  ON CONFLICT (user_id) DO UPDATE SET
    nickname = EXCLUDED.nickname,
    device_type = EXCLUDED.device_type,
    current_view = EXCLUDED.current_view,
    last_seen = NOW();
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_user_presence(p_user_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_user_id IS NULL OR char_length(trim(p_user_id)) < 6 OR char_length(p_user_id) > 128 THEN
    RETURN;
  END IF;

  DELETE FROM public.user_presence
  WHERE user_id = p_user_id;
END;
$$;

-- ── 7. Grant EXECUTE secara eksplisit hanya pada RPC yang sah ─
REVOKE ALL ON FUNCTION public.get_user_question_history(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_user_question_history(TEXT, TEXT[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reset_user_question_history(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_tryout_session(TEXT, TEXT, INT, INT, INT, INT, BOOLEAN, INT, TEXT[], JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_arena_match(TEXT, TEXT, TEXT, INT, TEXT, BOOLEAN, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_arena_profile(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_photobooth_entry(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.increment_photobooth_reaction(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_photobooth_entry(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_user_presence(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.remove_user_presence(TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_user_question_history(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_user_question_history(TEXT, TEXT[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reset_user_question_history(TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_tryout_session(TEXT, TEXT, INT, INT, INT, INT, BOOLEAN, INT, TEXT[], JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_arena_match(TEXT, TEXT, TEXT, INT, TEXT, BOOLEAN, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_arena_profile(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_photobooth_entry(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.increment_photobooth_reaction(UUID, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_photobooth_entry(UUID, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.upsert_user_presence(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.remove_user_presence(TEXT) TO anon, authenticated, service_role;
