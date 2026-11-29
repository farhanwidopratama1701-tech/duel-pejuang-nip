-- ============================================================
-- Duel Pejuang NIP — Database Schema
-- Jalankan di Supabase SQL Editor
-- ============================================================

-- 1. Pool soal utama
CREATE TABLE IF NOT EXISTS questions (
  id            TEXT PRIMARY KEY,
  kategori      TEXT NOT NULL CHECK (kategori IN ('TWK','TIU','TKP')),
  subkategori   TEXT,
  pertanyaan    TEXT NOT NULL,
  pilihan_a     TEXT NOT NULL,
  pilihan_b     TEXT NOT NULL,
  pilihan_c     TEXT NOT NULL,
  pilihan_d     TEXT NOT NULL,
  pilihan_e     TEXT NOT NULL,
  jawaban       TEXT,
  pembahasan    TEXT,
  tkp_a         INT,
  tkp_b         INT,
  tkp_c         INT,
  tkp_d         INT,
  tkp_e         INT,
  sumber        TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Histori soal per user (agar soal tidak terulang)
CREATE TABLE IF NOT EXISTS user_question_history (
  id            BIGSERIAL PRIMARY KEY,
  user_id       TEXT NOT NULL,
  question_id   TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  appeared_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, question_id)
);
CREATE INDEX IF NOT EXISTS idx_uqh_user ON user_question_history(user_id);

-- 3. Riwayat sesi tryout
CREATE TABLE IF NOT EXISTS tryout_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       TEXT NOT NULL,
  nickname      TEXT NOT NULL,
  tanggal       TIMESTAMPTZ DEFAULT NOW(),
  skor_twk      INT DEFAULT 0,
  skor_tiu      INT DEFAULT 0,
  skor_tkp      INT DEFAULT 0,
  skor_total    INT DEFAULT 0,
  lulus_semua   BOOLEAN DEFAULT FALSE,
  durasi_detik  INT DEFAULT 0,
  question_ids  TEXT[],
  answers       JSONB
);
CREATE INDEX IF NOT EXISTS idx_ts_user ON tryout_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_ts_skor ON tryout_sessions(skor_total DESC);

-- 4. Room tryout bareng
CREATE TABLE IF NOT EXISTS tryout_rooms (
  id               TEXT PRIMARY KEY,
  host_user_id     TEXT NOT NULL,
  max_participants INT DEFAULT 10,
  status           TEXT DEFAULT 'waiting' CHECK (status IN ('waiting','started','finished')),
  question_ids     TEXT[],
  started_at       TIMESTAMPTZ,
  finished_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Peserta room
CREATE TABLE IF NOT EXISTS tryout_room_participants (
  id            BIGSERIAL PRIMARY KEY,
  room_id       TEXT NOT NULL REFERENCES tryout_rooms(id) ON DELETE CASCADE,
  user_id       TEXT NOT NULL,
  nickname      TEXT NOT NULL,
  is_ready      BOOLEAN DEFAULT FALSE,
  is_submitted  BOOLEAN DEFAULT FALSE,
  skor_total    INT,
  result        JSONB,
  joined_at     TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(room_id, user_id)
);

-- ============================================================
-- Enable Realtime untuk channel broadcast (tidak butuh RLS)
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE tryout_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE tryout_room_participants;
