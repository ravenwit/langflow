-- ============================================================
-- Migration 0013: Restore Secure RLS & Multi-Tenant Isolation
-- ============================================================

-- 1. Re-enable Row Level Security (RLS) on all user tables
ALTER TABLE IF EXISTS scenarios ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES user_profiles(user_id) ON DELETE CASCADE;

ALTER TABLE IF EXISTS user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS vocabulary_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS grammar_concepts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS session_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS session_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS turn_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS kinesthetic_task_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS oral_performances ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS cognitive_load_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS progression_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS feedback_logs ENABLE ROW LEVEL SECURITY;

-- 2. Revoke blanket public anon access on sensitive tenant data
REVOKE ALL PRIVILEGES ON TABLE user_profiles FROM anon;
REVOKE ALL PRIVILEGES ON TABLE vocabulary_items FROM anon;
REVOKE ALL PRIVILEGES ON TABLE session_states FROM anon;
REVOKE ALL PRIVILEGES ON TABLE session_summaries FROM anon;
REVOKE ALL PRIVILEGES ON TABLE turn_deliveries FROM anon;
REVOKE ALL PRIVILEGES ON TABLE kinesthetic_task_logs FROM anon;
REVOKE ALL PRIVILEGES ON TABLE oral_performances FROM anon;
REVOKE ALL PRIVILEGES ON TABLE cognitive_load_logs FROM anon;
REVOKE ALL PRIVILEGES ON TABLE progression_logs FROM anon;
REVOKE ALL PRIVILEGES ON TABLE feedback_logs FROM anon;
REVOKE ALL PRIVILEGES ON TABLE scenarios FROM anon;

-- Allow read-only access to global reference catalogs
GRANT SELECT ON TABLE grammar_concepts TO anon, authenticated;

-- 3. Grant scoped access to authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE user_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE vocabulary_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE session_states TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE session_summaries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE turn_deliveries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE kinesthetic_task_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE oral_performances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE cognitive_load_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE progression_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE feedback_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE scenarios TO authenticated;

-- 4. Full administrative permissions for service_role and postgres
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO postgres, service_role;

-- 5. Drop any insecure policies
DROP POLICY IF EXISTS "User profiles self access" ON user_profiles;
DROP POLICY IF EXISTS "Vocabulary self access" ON vocabulary_items;
DROP POLICY IF EXISTS "Sessions self access" ON session_states;
DROP POLICY IF EXISTS "Summaries self access" ON session_summaries;
DROP POLICY IF EXISTS "user_profiles_isolation" ON user_profiles;
DROP POLICY IF EXISTS "vocabulary_items_isolation" ON vocabulary_items;
DROP POLICY IF EXISTS "session_states_isolation" ON session_states;
DROP POLICY IF EXISTS "session_summaries_isolation" ON session_summaries;
DROP POLICY IF EXISTS "oral_performances_isolation" ON oral_performances;
DROP POLICY IF EXISTS "scenarios_isolation" ON scenarios;

-- 6. Re-create strict tenant-isolated RLS policies
CREATE POLICY "user_profiles_isolation" ON user_profiles
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "vocabulary_items_isolation" ON vocabulary_items
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "session_states_isolation" ON session_states
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "session_summaries_isolation" ON session_summaries
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "oral_performances_isolation" ON oral_performances
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "scenarios_isolation" ON scenarios
  FOR ALL TO authenticated
  USING (user_id IS NULL OR auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
