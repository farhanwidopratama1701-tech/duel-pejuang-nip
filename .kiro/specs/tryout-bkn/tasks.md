# Tasks: Fitur Tryout BKN — Duel Pejuang NIP

## Phase 1 — Fondasi (Tipe + Logika)

- [ ] 1. Buat `lib/tryoutTypes.ts` — semua tipe data, konstanta PASSING_GRADE, SOAL_COMPOSITION, EXAM_DURATION_SECONDS
- [ ] 2. Buat `lib/tryoutLogic.ts` — hitungSkorSoal, hitungHasilSesi, selectQuestions (dengan fallback lokal)
- [ ] 3. Update `app/page.tsx` — tambah view baru: tryout-menu, tryout-exam, tryout-result, tryout-review, tryout-room, tryout-room-exam, tryout-room-result
- [ ] 4. Update `components/MainMenu.tsx` — tambah tombol "Tryout BKN" sebagai item keempat

## Phase 2 — UI Ujian Solo

- [ ] 5. Buat `components/tryout/TryoutMenuView.tsx` — pilih solo/bareng, tampil riwayat 5 sesi terakhir, statistik
- [ ] 6. Buat `components/tryout/TryoutTimerBar.tsx` — countdown digital + progress bar, animasi merah < 10 menit
- [ ] 7. Buat `components/tryout/TryoutQuestionCard.tsx` — kartu soal dengan pilihan radio, tombol ragu-ragu, animasi slide horizontal
- [ ] 8. Buat `components/tryout/TryoutNavPanel.tsx` — grid 110 nomor, 3 warna status, filter per pilar (TWK/TIU/TKP), slide up dari bawah
- [ ] 9. Buat `components/tryout/TryoutSubmitModal.tsx` — modal konfirmasi dengan ringkasan (dijawab/belum/ragu-ragu)
- [ ] 10. Buat `components/tryout/TryoutExamView.tsx` — orchestrator ujian: useReducer state, timer via useRef, integrasi semua sub-komponen

## Phase 3 — Hasil & Pembahasan

- [ ] 11. Buat `components/tryout/TryoutResultView.tsx` — skor per pilar + total, indikator lulus/tidak, grafik bar CSS, animasi count-up, konfeti jika lulus semua
- [ ] 12. Buat `components/tryout/TryoutReviewView.tsx` — daftar soal dengan jawaban user vs jawaban benar, filter salah/ragu, pembahasan expandable

## Phase 4 — Room Bareng (Supabase Realtime)

- [ ] 13. Buat `components/tryout/TryoutRoomLobby.tsx` — buat/gabung room, daftar peserta, tombol Siap, host mulai paksa
- [ ] 14. Update `TryoutExamView.tsx` — mode bareng: panel progress peserta real-time (berapa soal dijawab)
- [ ] 15. Buat `components/tryout/TryoutRoomResult.tsx` — leaderboard sesi bareng, ranking, skor semua peserta
- [ ] 16. Integrasi Supabase Broadcast di room tryout — semua events (exam_start, progress, submitted, result_reveal)

## Phase 5 — Supabase Data (setelah Supabase dikonfigurasi)

- [ ] 17. Buat migration SQL tabel: questions, user_question_history, tryout_sessions, tryout_rooms, tryout_room_participants
- [ ] 18. Buat script migrate soal dari soal-gabungan.json ke Supabase questions table
- [ ] 19. Update tryoutLogic.ts — selectQuestions dari Supabase dengan histori real per user
- [ ] 20. Simpan hasil sesi ke tryout_sessions di Supabase
- [ ] 21. Update Leaderboard — tambah tab "Tryout" dengan data dari tryout_sessions
