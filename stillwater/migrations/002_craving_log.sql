BEGIN;
ALTER TABLE practice_tokens
  ADD COLUMN IF NOT EXISTS logged_at timestamptz,
  DROP CONSTRAINT IF EXISTS practice_tokens_practice_check,
  ADD CONSTRAINT practice_tokens_practice_check
    CHECK (practice IN ('count', 'water', 'chess', 'craving'));
COMMIT;
