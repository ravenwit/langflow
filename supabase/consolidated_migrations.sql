-- ============================================================
-- LangFlow — Consolidated Supabase Migration Script
-- Run this script in your Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- CEFR level enum
DO $$ BEGIN
  CREATE TYPE cefr_level AS ENUM ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Word class enum
DO $$ BEGIN
  CREATE TYPE word_class AS ENUM (
    'NOUN', 'VERB', 'ADJECTIVE', 'ADVERB',
    'PREPOSITION', 'CONJUNCTION', 'ARTICLE', 'PRONOUN', 'PARTICLE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Helper Trigger Function for updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 1. USER PROFILES (Root entity referenced by sessions, vocab, logs)
-- ============================================================
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  current_month_phase INTEGER NOT NULL DEFAULT 1 CHECK (current_month_phase BETWEEN 1 AND 6),
  cognitive_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  interest_domains JSONB NOT NULL DEFAULT '[]'::jsonb,
  daily_contexts TEXT[] NOT NULL DEFAULT '{}',
  native_language TEXT NOT NULL DEFAULT 'English',
  code_switch_frequency DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  session_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_sessions INTEGER NOT NULL DEFAULT 0,
  total_minutes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_profile_updated_at ON user_profiles;
CREATE TRIGGER trg_profile_updated_at BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 2. VOCABULARY ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS vocabulary_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  lemma_de TEXT NOT NULL,
  translations_l1 JSONB NOT NULL DEFAULT '[]'::jsonb,
  word_class word_class NOT NULL,
  morph_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  domain_tags TEXT[] NOT NULL DEFAULT '{}',
  cefr_level cefr_level NOT NULL,
  mastery_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  last_reviewed TIMESTAMPTZ,
  next_review_due TIMESTAMPTZ,
  exposure_count INTEGER NOT NULL DEFAULT 0,
  correct_production_count INTEGER NOT NULL DEFAULT 0,
  error_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vocab_user_id ON vocabulary_items(user_id);
CREATE INDEX IF NOT EXISTS idx_vocab_cefr ON vocabulary_items(cefr_level);
CREATE INDEX IF NOT EXISTS idx_vocab_mastery ON vocabulary_items(mastery_score);
CREATE INDEX IF NOT EXISTS idx_vocab_next_review ON vocabulary_items(next_review_due);
CREATE INDEX IF NOT EXISTS idx_vocab_word_class ON vocabulary_items(word_class);

DROP TRIGGER IF EXISTS trg_vocab_updated_at ON vocabulary_items;
CREATE TRIGGER trg_vocab_updated_at BEFORE UPDATE ON vocabulary_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 3. GRAMMAR CONCEPTS
-- ============================================================
CREATE TABLE IF NOT EXISTS grammar_concepts (
  concept_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concept_label TEXT NOT NULL,
  cefr_level cefr_level NOT NULL,
  prerequisite_concepts UUID[] NOT NULL DEFAULT '{}',
  mastery_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  last_reviewed TIMESTAMPTZ,
  next_review_due TIMESTAMPTZ,
  analytic_breakdown TEXT NOT NULL DEFAULT '',
  synthetic_template TEXT NOT NULL DEFAULT '',
  example_sentences JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grammar_cefr ON grammar_concepts(cefr_level);
CREATE INDEX IF NOT EXISTS idx_grammar_mastery ON grammar_concepts(mastery_score);
CREATE INDEX IF NOT EXISTS idx_grammar_next_review ON grammar_concepts(next_review_due);

DROP TRIGGER IF EXISTS trg_grammar_updated_at ON grammar_concepts;
CREATE TRIGGER trg_grammar_updated_at BEFORE UPDATE ON grammar_concepts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 4. SCENARIOS
-- ============================================================
CREATE TABLE IF NOT EXISTS scenarios (
  scenario_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  domain_tag TEXT NOT NULL,
  context_tag TEXT NOT NULL,
  difficulty_level cefr_level NOT NULL,
  target_grammar_concepts TEXT[] NOT NULL DEFAULT '{}',
  target_vocabulary TEXT[] NOT NULL DEFAULT '{}',
  scenario_premise TEXT NOT NULL DEFAULT '',
  scenario_premise_l1 TEXT NOT NULL DEFAULT '',
  dialogue_turns JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_concepts_embedded TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_difficulty ON scenarios(difficulty_level);

DROP TRIGGER IF EXISTS trg_scenarios_updated_at ON scenarios;
CREATE TRIGGER trg_scenarios_updated_at BEFORE UPDATE ON scenarios
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 5. SESSION STATES
-- ============================================================
CREATE TABLE IF NOT EXISTS session_states (
  session_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  scenario_id UUID,
  start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_time TIMESTAMPTZ,
  current_turn_index INTEGER NOT NULL DEFAULT 0,
  modality_chain_state TEXT NOT NULL DEFAULT 'AUDITORY_VISUAL',
  code_switch_count INTEGER NOT NULL DEFAULT 0,
  anxiety_events INTEGER NOT NULL DEFAULT 0,
  replay_count INTEGER NOT NULL DEFAULT 0,
  skipped_turns INTEGER NOT NULL DEFAULT 0,
  cognitive_load_index DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  new_items_introduced_this_session INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_states_user_id ON session_states(user_id);

DROP TRIGGER IF EXISTS trg_session_updated_at ON session_states;
CREATE TRIGGER trg_session_updated_at BEFORE UPDATE ON session_states
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 6. SESSION SUMMARIES
-- ============================================================
CREATE TABLE IF NOT EXISTS session_summaries (
  session_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  summary_id UUID DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  total_turns INTEGER NOT NULL DEFAULT 0,
  mean_response_latency DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  mean_response_latency_ms NUMERIC NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  code_switch_count INTEGER NOT NULL DEFAULT 0,
  mastery_improvements INTEGER NOT NULL DEFAULT 0,
  new_items_introduced INTEGER NOT NULL DEFAULT 0,
  new_items_learned INTEGER NOT NULL DEFAULT 0,
  performance_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_summaries_user_id ON session_summaries(user_id);

DROP TRIGGER IF EXISTS trg_session_summaries_updated_at ON session_summaries;
CREATE TRIGGER trg_session_summaries_updated_at BEFORE UPDATE ON session_summaries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 7. TURN DELIVERIES
-- ============================================================
CREATE TABLE IF NOT EXISTS turn_deliveries (
  log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  turn_index INTEGER NOT NULL,
  scenario_id UUID NOT NULL REFERENCES scenarios(scenario_id) ON DELETE CASCADE,
  replay_count INTEGER NOT NULL DEFAULT 0,
  comprehension_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  cognitive_load_escalation BOOLEAN NOT NULL DEFAULT FALSE,
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_turn_deliveries_updated_at ON turn_deliveries;
CREATE TRIGGER trg_turn_deliveries_updated_at BEFORE UPDATE ON turn_deliveries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 8. KINESTHETIC TASK LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS kinesthetic_task_logs (
  log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_type TEXT NOT NULL CHECK (task_type IN ('WORD_CARD', 'CLASSIFICATION')),
  turn_index INTEGER NOT NULL,
  scenario_id UUID NOT NULL REFERENCES scenarios(scenario_id) ON DELETE CASCADE,
  completion_method TEXT NOT NULL CHECK (completion_method IN ('SUCCESS', 'ASSISTED_COMPLETION', 'ABANDONED')),
  attempts_used INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  total_words INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_kinesthetic_task_logs_updated_at ON kinesthetic_task_logs;
CREATE TRIGGER trg_kinesthetic_task_logs_updated_at BEFORE UPDATE ON kinesthetic_task_logs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 9. ORAL PERFORMANCES
-- ============================================================
CREATE TABLE IF NOT EXISTS oral_performances (
  performance_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  turn_id UUID,
  session_id UUID,
  response_latency_ms INTEGER NOT NULL DEFAULT 0,
  lexical_score NUMERIC NOT NULL DEFAULT 0,
  grammar_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  pronunciation_score JSONB NOT NULL DEFAULT '{"score": 0}'::jsonb,
  l1_insertions TEXT[] NOT NULL DEFAULT '{}',
  completion_method TEXT NOT NULL DEFAULT 'ORAL',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_oral_performances_updated_at ON oral_performances;
CREATE TRIGGER trg_oral_performances_updated_at BEFORE UPDATE ON oral_performances
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 10. COGNITIVE LOAD LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS cognitive_load_logs (
  log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL,
  turn_index INTEGER NOT NULL,
  load_index NUMERIC NOT NULL,
  load_level TEXT NOT NULL,
  latency_ratio NUMERIC NOT NULL,
  error_signal NUMERIC NOT NULL,
  replay_signal NUMERIC NOT NULL,
  skip_signal NUMERIC NOT NULL,
  codeswitching_signal NUMERIC NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_cognitive_load_logs_updated_at ON cognitive_load_logs;
CREATE TRIGGER trg_cognitive_load_logs_updated_at BEFORE UPDATE ON cognitive_load_logs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 11. PROGRESSION LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS progression_logs (
  log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL,
  user_id UUID NOT NULL,
  current_month_phase INTEGER NOT NULL,
  mastery_percentage NUMERIC NOT NULL,
  sessions_in_phase INTEGER NOT NULL,
  ready_to_advance BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_progression_logs_updated_at ON progression_logs;
CREATE TRIGGER trg_progression_logs_updated_at BEFORE UPDATE ON progression_logs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 12. FEEDBACK LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS feedback_logs (
  log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  turn_id UUID,
  session_id UUID,
  primary_message TEXT NOT NULL DEFAULT '',
  grammar_correction TEXT,
  rule_reminder TEXT,
  pronunciation_note TEXT,
  codeswitching_note TEXT[] NOT NULL DEFAULT '{}',
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_feedback_logs_updated_at ON feedback_logs;
CREATE TRIGGER trg_feedback_logs_updated_at BEFORE UPDATE ON feedback_logs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 13. PERMISSIONS & ROW LEVEL SECURITY (RLS) CONFIGURATION
-- ============================================================
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO postgres, anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO postgres, anon, authenticated, service_role;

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
