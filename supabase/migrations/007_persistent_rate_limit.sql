-- ============================================================
-- Migration 007: Persistent Serverless API Rate Limiter
-- Jalankan di Supabase → SQL Editor setelah migration 006
-- ============================================================

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  rate_key     TEXT        PRIMARY KEY,
  hit_count    INT         NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.api_rate_limits FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_api_rate_limit(
  p_key            TEXT,
  p_max_requests   INT,
  p_window_seconds INT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_key     TEXT := left(trim(COALESCE(p_key, '')), 180);
  v_hits    INT;
BEGIN
  IF char_length(v_key) < 3 THEN
    RETURN FALSE;
  END IF;
  IF p_max_requests IS NULL OR p_max_requests < 1 OR p_max_requests > 1000 THEN
    RETURN FALSE;
  END IF;
  IF p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 3600 THEN
    RETURN FALSE;
  END IF;

  -- Bersihkan entri kedaluwarsa sesekali agar ukuran tabel tetap ringan
  IF random() < 0.05 THEN
    DELETE FROM public.api_rate_limits
    WHERE window_start < NOW() - INTERVAL '1 hour'
      AND rate_key <> v_key;
  END IF;

  INSERT INTO public.api_rate_limits (rate_key, hit_count, window_start)
  VALUES (v_key, 1, NOW())
  ON CONFLICT (rate_key) DO UPDATE SET
    hit_count = CASE
      WHEN api_rate_limits.window_start <= NOW() - make_interval(secs => p_window_seconds) THEN 1
      ELSE LEAST(api_rate_limits.hit_count + 1, p_max_requests + 1)
    END,
    window_start = CASE
      WHEN api_rate_limits.window_start <= NOW() - make_interval(secs => p_window_seconds) THEN NOW()
      ELSE api_rate_limits.window_start
    END
  RETURNING hit_count INTO v_hits;

  RETURN v_hits <= p_max_requests;
END;
$$;

REVOKE ALL ON FUNCTION public.check_api_rate_limit(TEXT, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_api_rate_limit(TEXT, INT, INT) TO anon, authenticated, service_role;
