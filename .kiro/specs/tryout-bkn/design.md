# Design: Fitur Tryout BKN — Duel Pejuang NIP

## 1. Arsitektur Komponen UI

```
app/
├── page.tsx                        ← tambah view 'tryout' | 'tryout-room' | 'tryout-result'
│
components/
├── tryout/
│   ├── TryoutMenuView.tsx          ← halaman pilih Tryout Sendiri / Bareng + riwayat sesi
│   ├── TryoutExamView.tsx          ← arena ujian utama (soal + timer + navigasi)
│   ├── TryoutQuestionCard.tsx      ← kartu soal (berbeda dari QuestionCard duel)
│   ├── TryoutTimerBar.tsx          ← countdown 100 menit + progress bar
│   ├── TryoutNavPanel.tsx          ← grid nomor 1–110 + warna status
│   ├── TryoutSubmitModal.tsx       ← modal konfirmasi sebelum submit
│   ├── TryoutResultView.tsx        ← hasil skor + passing grade + grafik
│   ├── TryoutReviewView.tsx        ← pembahasan soal per soal
│   ├── TryoutRoomLobby.tsx         ← ruang tunggu bareng (daftar peserta + ready)
│   └── TryoutRoomResult.tsx        ← leaderboard sesi bareng
│
lib/
├── tryoutLogic.ts                  ← kalkulasi skor BKN, passing grade, seleksi soal
├── tryoutTypes.ts                  ← semua tipe data tryout
└── supabase.ts                     ← (existing, sudah ada)
```

---

## 2. Tipe Data (`lib/tryoutTypes.ts`)

```typescript
// Status tiap slot soal dalam sesi ujian
export type AnswerStatus = 'unanswered' | 'answered' | 'flagged';

// Satu slot jawaban dalam sesi
export interface AnswerSlot {
  questionIndex: number;   // index ke array questions sesi ini
  answer: string | null;   // 'A'|'B'|'C'|'D'|'E' atau null
  status: AnswerStatus;
  timeAnswered?: number;   // timestamp
}

// State lokal sesi ujian (disimpan di useReducer)
export interface TryoutSessionState {
  sessionId: string;
  questions: TryoutQuestion[];        // 110 soal yang diambil untuk sesi ini
  answers: AnswerSlot[];              // 110 slot jawaban
  currentIndex: number;               // soal yang sedang ditampilkan (0–109)
  timeLeftSeconds: number;            // countdown dari 6000
  isStarted: boolean;
  isSubmitted: boolean;
  startedAt: number | null;           // timestamp
}

// Soal format untuk tryout (bisa dari Supabase atau lokal)
export interface TryoutQuestion {
  id: string;
  kategori: 'TWK' | 'TIU' | 'TKP';
  subkategori: string;
  pertanyaan: string;
  pilihan: { A: string; B: string; C: string; D: string; E: string };
  jawaban: string | null;             // null untuk TKP
  pembahasan: string;
  tkpScores: { A: number; B: number; C: number; D: number; E: number } | null;
}

// Hasil sesi
export interface TryoutResult {
  sessionId: string;
  nickname: string;
  tanggal: string;
  skorTWK: number;
  skorTIU: number;
  skorTKP: number;
  skorTotal: number;
  lulusTWK: boolean;
  lulusTIU: boolean;
  lulusTKP: boolean;
  lulusSemua: boolean;
  totalBenar: number;
  totalSalah: number;
  totalKosong: number;
  durasiDetik: number;
}

// Peserta room tryout bareng
export interface TryoutParticipant {
  userId: string;
  nickname: string;
  isReady: boolean;
  isSubmitted: boolean;
  answeredCount: number;   // progress (bukan jawaban)
  result?: TryoutResult;
}

// State room tryout bareng
export interface TryoutRoomState {
  roomCode: string;
  hostId: string;
  maxParticipants: number;
  participants: TryoutParticipant[];
  status: 'waiting' | 'started' | 'finished';
  startedAt: number | null;
  questionIds: string[];   // soal yang sama untuk semua peserta
}

// Passing grade resmi BKN
export const PASSING_GRADE = {
  TWK: 65,
  TIU: 80,
  TKP: 166,
} as const;

// Komposisi soal
export const SOAL_COMPOSITION = {
  TWK: 35,
  TIU: 35,
  TKP: 40,
  TOTAL: 110,
} as const;

// Durasi ujian
export const EXAM_DURATION_SECONDS = 100 * 60; // 6000 detik
```

---

## 3. Logika Penilaian (`lib/tryoutLogic.ts`)

```typescript
// Hitung skor per soal
function hitungSkorSoal(question: TryoutQuestion, jawaban: string | null): number {
  if (!jawaban) return 0;
  if (question.kategori === 'TKP' && question.tkpScores) {
    return question.tkpScores[jawaban] ?? 1;
  }
  return jawaban === question.jawaban ? 5 : 0;
}

// Hitung total hasil sesi
function hitungHasilSesi(questions, answers): TryoutResult { ... }

// Seleksi 110 soal dari pool (lokal atau Supabase)
// - 35 TWK dari pool TWK yang belum pernah keluar untuk user ini
// - 35 TIU dari pool TIU
// - 40 TKP dari pool TKP
// - Jika pool habis, reset histori pilar tersebut
async function selectQuestions(
  userId: string,
  allQuestions: TryoutQuestion[]
): Promise<TryoutQuestion[]> { ... }
```

---

## 4. Struktur Tabel Supabase (untuk nanti)

```sql
-- Pool soal utama
CREATE TABLE questions (
  id          TEXT PRIMARY KEY,
  kategori    TEXT NOT NULL,         -- 'TWK' | 'TIU' | 'TKP'
  subkategori TEXT,
  pertanyaan  TEXT NOT NULL,
  pilihan_a   TEXT NOT NULL,
  pilihan_b   TEXT NOT NULL,
  pilihan_c   TEXT NOT NULL,
  pilihan_d   TEXT NOT NULL,
  pilihan_e   TEXT NOT NULL,
  jawaban     TEXT,                  -- NULL untuk TKP
  pembahasan  TEXT,
  tkp_a       INT, tkp_b INT, tkp_c INT, tkp_d INT, tkp_e INT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Histori soal yang sudah pernah keluar per user
CREATE TABLE user_question_history (
  id          BIGSERIAL PRIMARY KEY,
  user_id     TEXT NOT NULL,         -- nickname+fingerprint
  question_id TEXT NOT NULL,
  appeared_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, question_id)
);

-- Riwayat sesi tryout
CREATE TABLE tryout_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         TEXT NOT NULL,
  nickname        TEXT NOT NULL,
  tanggal         TIMESTAMPTZ DEFAULT NOW(),
  skor_twk        INT,
  skor_tiu        INT,
  skor_tkp        INT,
  skor_total      INT,
  lulus_semua     BOOLEAN,
  durasi_detik    INT,
  question_ids    TEXT[],           -- soal yang keluar di sesi ini
  answers         JSONB             -- {questionId: jawaban}
);

-- Room tryout bareng
CREATE TABLE tryout_rooms (
  id               TEXT PRIMARY KEY,  -- kode room 'TRY-X7K'
  host_user_id     TEXT NOT NULL,
  max_participants INT DEFAULT 10,
  status           TEXT DEFAULT 'waiting',
  question_ids     TEXT[],
  started_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- Peserta room
CREATE TABLE tryout_room_participants (
  id          BIGSERIAL PRIMARY KEY,
  room_id     TEXT REFERENCES tryout_rooms(id),
  user_id     TEXT NOT NULL,
  nickname    TEXT NOT NULL,
  is_ready    BOOLEAN DEFAULT FALSE,
  is_submitted BOOLEAN DEFAULT FALSE,
  result      JSONB,
  joined_at   TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 5. Layout Halaman Ujian

```
┌─────────────────────────────────────┐
│  [⬅ Keluar]  Tryout SKD   [⏱ 87:34] │  ← TryoutTimerBar
│  ████████████████░░░░  110 soal     │
├─────────────────────────────────────┤
│                                     │
│  TWK · Nasionalisme                 │
│  Soal 23 dari 110                   │
│                                     │
│  "Semboyan Bhinneka Tunggal Ika..." │  ← TryoutQuestionCard
│                                     │
│  ○ A. Negarakertagama               │
│  ● B. Sutasoma                      │
│  ○ C. Arjunawiwaha                  │
│  ○ D. Bharatayudha                  │
│  ○ E. Pararaton                     │
│                                     │
│  [🚩 Ragu-ragu]                     │
├─────────────────────────────────────┤
│  [◀ Prev]  [📋 Panel]  [Next ▶]    │  ← TryoutNavPanel toggle
│  [         SELESAI & KIRIM        ] │
└─────────────────────────────────────┘

Panel Nomor (slide up dari bawah):
┌─────────────────────────────────────┐
│  TWK (35)  TIU (35)  TKP (40)       │
│  [1][2][3][4]...[35]                │  abu=belum, hijau=jawab, kuning=ragu
│  [36]...[70]                        │
│  [71]...[110]                       │
└─────────────────────────────────────┘
```

---

## 6. Alur State Management

```
TryoutExamView menggunakan useReducer dengan actions:

ANSWER_QUESTION   → set jawaban soal ke-N, status = 'answered'
FLAG_QUESTION     → toggle status soal ke-N antara 'answered' | 'flagged'
NAVIGATE_TO       → pindah ke soal ke-N
TICK              → kurangi timeLeftSeconds 1 detik (via useRef interval)
SUBMIT            → kunci semua, hitung hasil
TIME_UP           → auto submit
```

**Prinsip render optimization:**
- Timer (`TICK`) dikelola via `useRef` + `setInterval` yang langsung update DOM,
  **tidak** lewat `useState` atau `useReducer` agar tidak re-render seluruh komponen
- `TryoutNavPanel` menerima `answers` sebagai prop dan hanya re-render ketika
  array berubah (memo)
- `TryoutQuestionCard` hanya re-render ketika `currentIndex` berubah

---

## 7. Supabase Realtime — Room Tryout Bareng

```
Channel: tryout-room-[KODE]

Event dari Host → Semua:
  exam_start      { questionIds: string[], startTimestamp: number }

Event dari Peserta → Semua:
  participant_ready     { userId, nickname }
  participant_progress  { userId, answeredCount }
  participant_submitted { userId, result: TryoutResult }

Event dari Host → Semua (setelah semua submit):
  result_reveal   { participants: TryoutParticipant[] }
```

---

## 8. Fallback Offline

```
Prioritas sumber soal:
1. Supabase questions table (jika configured + online)
2. data/questions.json lokal (30 soal — jika Supabase belum ada)
3. soal-gabungan.json (1145 soal — via import statis)

Histori soal tanpa Supabase:
- Simpan di localStorage sebagai fallback
- Key: dpn_q_history_[nickname]
- Nilai: array question ids yang sudah pernah keluar
```

---

## 9. Navigasi View Baru di page.tsx

```
View tambahan:
'tryout-menu'    → TryoutMenuView
'tryout-exam'    → TryoutExamView (solo)
'tryout-result'  → TryoutResultView
'tryout-review'  → TryoutReviewView
'tryout-room'    → TryoutRoomLobby
'tryout-room-exam' → TryoutExamView (bareng, dengan panel progress peserta)
'tryout-room-result' → TryoutRoomResult
```

Tombol **"Tryout BKN"** ditambahkan di `MainMenu.tsx` sebagai tombol keempat.
