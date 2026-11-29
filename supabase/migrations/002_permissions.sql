-- Grant full access ke anon role untuk semua tabel
GRANT ALL ON TABLE public.questions TO anon;
GRANT ALL ON TABLE public.user_question_history TO anon;
GRANT ALL ON TABLE public.tryout_sessions TO anon;
GRANT ALL ON TABLE public.tryout_rooms TO anon;
GRANT ALL ON TABLE public.tryout_room_participants TO anon;

-- Grant usage pada sequences (untuk BIGSERIAL)
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;

-- Grant untuk authenticated role juga
GRANT ALL ON TABLE public.questions TO authenticated;
GRANT ALL ON TABLE public.user_question_history TO authenticated;
GRANT ALL ON TABLE public.tryout_sessions TO authenticated;
GRANT ALL ON TABLE public.tryout_rooms TO authenticated;
GRANT ALL ON TABLE public.tryout_room_participants TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
