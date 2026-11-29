-- ============================================================
-- Migration 004: Photobooth Gallery & User Presence Tables
-- Jalankan di Supabase → SQL Editor
-- ============================================================

-- ── Tabel photobooth_gallery ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.photobooth_gallery (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     TEXT        NOT NULL,
  nickname    TEXT        NOT NULL,
  image_url   TEXT        NOT NULL,
  reactions   JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_photobooth_created ON public.photobooth_gallery (created_at DESC);

GRANT ALL ON public.photobooth_gallery TO anon, authenticated;

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.photobooth_gallery;

-- ── Tabel user_presence ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_presence (
  user_id      TEXT        PRIMARY KEY,
  nickname     TEXT        NOT NULL,
  device_type  TEXT        NOT NULL DEFAULT 'unknown',
  current_view TEXT        NOT NULL DEFAULT 'menu',
  last_seen    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_presence_last_seen ON public.user_presence (last_seen DESC);

GRANT ALL ON public.user_presence TO anon, authenticated;

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_presence;

-- ── Storage bucket photobooth (public read) ──────────────────
-- Jika bucket belum ada, buat manual di Supabase → Storage → New Bucket
-- Name: photobooth | Public bucket: ✓
-- Atau jalankan via SQL (membutuhkan service role):
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('photobooth', 'photobooth', true)
-- ON CONFLICT (id) DO NOTHING;
