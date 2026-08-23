-- 0011: Add user_id column and index to vocabulary_items for multi-tenant isolation

ALTER TABLE vocabulary_items
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES user_profiles(user_id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_vocab_user_id ON vocabulary_items(user_id);
