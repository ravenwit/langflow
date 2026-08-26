-- ============================================================
-- Migration 0003: User Scaffolding & Multi-Tenant RLS Policies
-- ============================================================

-- 1. Add scaffolding_config, email, and display_name to user_profiles
ALTER TABLE IF EXISTS user_profiles
  ADD COLUMN IF NOT EXISTS scaffolding_config JSONB NOT NULL DEFAULT '{
    "show_l1_translation": true,
    "show_grammar_labels": true,
    "word_cards_presorted": false,
    "oral_prep_time_seconds": 20,
    "codeswitching_invite_shown": true,
    "tts_speed": 0.85
  }'::jsonb;

ALTER TABLE IF EXISTS user_profiles
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS display_name TEXT;

-- 2. Add cefr_sub_level column to user_profiles
ALTER TABLE IF EXISTS user_profiles
  ADD COLUMN IF NOT EXISTS cefr_sub_level TEXT NOT NULL DEFAULT 'A2.2';

-- 3. Enable RLS on core user data tables
ALTER TABLE IF EXISTS user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS vocabulary_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS session_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS session_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS oral_performances ENABLE ROW LEVEL SECURITY;

-- 4. Multi-Tenant Access Policies (Permit user-specific access or service role)
DO $$ BEGIN
  CREATE POLICY "User profiles self access" ON user_profiles
    FOR ALL USING (auth.uid() = user_id OR user_id = '00000000-0000-0000-0000-000000000001'::uuid);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Vocabulary self access" ON vocabulary_items
    FOR ALL USING (auth.uid() = user_id OR user_id = '00000000-0000-0000-0000-000000000001'::uuid);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Sessions self access" ON session_states
    FOR ALL USING (auth.uid() = user_id OR user_id = '00000000-0000-0000-0000-000000000001'::uuid);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY "Summaries self access" ON session_summaries
    FOR ALL USING (auth.uid() = user_id OR user_id = '00000000-0000-0000-0000-000000000001'::uuid);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
