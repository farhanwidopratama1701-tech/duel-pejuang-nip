-- ============================================================
-- 003: Global Arena Leaderboard + Realtime
-- Jalankan di Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS public.arena_leaderboard (
  user_id          TEXT PRIMARY KEY,
  nickname         TEXT NOT NULL,
  rank_points      INT NOT NULL DEFAULT 0,
  win_streak       INT NOT NULL DEFAULT 0,
  selected_formasi TEXT NOT NULL DEFAULT 'umum',
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_arena_lb_points ON public.arena_leaderboard(rank_points DESC);

GRANT ALL ON TABLE public.arena_leaderboard TO anon;
GRANT ALL ON TABLE public.arena_leaderboard TO authenticated;

-- Enable Realtime untuk leaderboard arena & top skor tryout
ALTER PUBLICATION supabase_realtime ADD TABLE public.arena_leaderboard;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tryout_sessions;
