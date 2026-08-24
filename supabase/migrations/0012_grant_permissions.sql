-- 0012: Grant permissions and configure RLS for anon and authenticated roles

-- Grant usage on public schema
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

-- Grant permissions on all tables, sequences, and routines
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO postgres, anon, authenticated, service_role;

-- Ensure future tables inherit privileges
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO postgres, anon, authenticated, service_role;

-- Disable Row Level Security (RLS) so the app anon/authenticated keys can read/write without policy restrictions
ALTER TABLE IF EXISTS user_profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS vocabulary_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS grammar_concepts DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS scenarios DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS session_states DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS session_summaries DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS turn_deliveries DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS kinesthetic_task_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS oral_performances DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS cognitive_load_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS progression_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS feedback_logs DISABLE ROW LEVEL SECURITY;
