-- =====================================================
-- BoxR Storage Policies voor Supabase
-- Voer deze SQL uit in de Supabase SQL Editor
-- =====================================================
-- 
-- BELANGRIJK: Zorg eerst dat de 'videos' bucket bestaat:
-- 1. Ga naar Storage in Supabase Dashboard
-- 2. Klik "New bucket"
-- 3. Naam: videos
-- 4. Public bucket: AAN (voor TwelveLabs toegang)
-- 5. Create bucket
--
-- Daarna voer je dit SQL script uit
-- =====================================================

-- Policy: Authenticated users kunnen bestanden uploaden in hun eigen folder
-- De folder structuur is: {user_id}/{timestamp}.mp4
CREATE POLICY "Users can upload own videos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'videos' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Users kunnen hun eigen bestanden lezen
CREATE POLICY "Users can view own videos"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'videos' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Public read access (voor TwelveLabs API)
-- Dit is nodig omdat TwelveLabs de video URL moet kunnen lezen
-- De bucket moet "Public" zijn ingesteld voor deze policy
CREATE POLICY "Public can read videos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'videos');

-- =====================================================
-- Verificatie: Check of policies zijn aangemaakt
-- =====================================================
-- SELECT * FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects';
