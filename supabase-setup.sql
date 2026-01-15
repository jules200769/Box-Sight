-- =====================================================
-- BoxR Database Setup voor Supabase
-- Voer deze SQL uit in de Supabase SQL Editor
-- =====================================================

-- 1. Sessions tabel aanmaken
CREATE TABLE IF NOT EXISTS sessions (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('training', 'sparring', 'shadow')),
    duration INTEGER NOT NULL DEFAULT 0,
    score INTEGER CHECK (score >= 0 AND score <= 100),
    video_uri TEXT,
    feedback TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 2. Index voor snelle queries op user_id
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

-- 3. Index voor sortering op created_at
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions(created_at DESC);

-- =====================================================
-- Row Level Security (RLS) - BELANGRIJK!
-- Dit zorgt ervoor dat users alleen hun eigen data zien
-- =====================================================

-- Enable RLS op sessions tabel
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- Policy: Users kunnen alleen hun eigen sessions zien
CREATE POLICY "Users can view own sessions"
    ON sessions
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy: Users kunnen alleen sessions aanmaken voor zichzelf
CREATE POLICY "Users can insert own sessions"
    ON sessions
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Policy: Users kunnen alleen hun eigen sessions updaten
CREATE POLICY "Users can update own sessions"
    ON sessions
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Policy: Users kunnen alleen hun eigen sessions verwijderen
CREATE POLICY "Users can delete own sessions"
    ON sessions
    FOR DELETE
    USING (auth.uid() = user_id);

-- =====================================================
-- Optioneel: Service role bypass voor server-side access
-- De server gebruikt DATABASE_URL met service role key
-- =====================================================

-- Als je server rechtstreeks verbindt (niet via PostgREST),
-- dan bypassed de service role key automatisch RLS.
-- Dit is al correct geconfigureerd in je server/db/index.ts

-- =====================================================
-- Verificatie: Check of alles goed is aangemaakt
-- =====================================================
-- SELECT * FROM information_schema.tables WHERE table_name = 'sessions';
-- SELECT * FROM pg_policies WHERE tablename = 'sessions';
