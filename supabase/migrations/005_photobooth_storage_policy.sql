-- ============================================================
-- Migration 005: Storage RLS Policy untuk bucket photobooth
-- Jalankan di Supabase → SQL Editor agar client anon bisa upload & baca foto
-- ============================================================

-- Izinkan siapa saja (anon & authenticated) melihat/download foto dari bucket photobooth
CREATE POLICY "Public read photobooth"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'photobooth');

-- Izinkan client (anon & authenticated) mengupload foto ke bucket photobooth
CREATE POLICY "Public upload photobooth"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'photobooth');

-- Izinkan client (anon & authenticated) menghapus foto di bucket photobooth
CREATE POLICY "Public delete photobooth"
ON storage.objects FOR DELETE
TO anon, authenticated
USING (bucket_id = 'photobooth');
