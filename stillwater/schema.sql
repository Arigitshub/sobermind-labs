CREATE TABLE IF NOT EXISTS practice_tokens (
  owner_hash text NOT NULL,
  event_id uuid NOT NULL,
  practice text NOT NULL CHECK (practice IN ('count','water','chess','craving')),
  day date NOT NULL,
  logged_at timestamptz,
  started_at timestamptz,
  PRIMARY KEY (owner_hash,event_id)
);
CREATE TABLE IF NOT EXISTS practice_rewards (
  owner_hash text PRIMARY KEY,
  label text NOT NULL CHECK (length(label) <= 100),
  goal integer NOT NULL CHECK (goal BETWEEN 1 AND 999),
  updated bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS practice_collections (owner_hash text PRIMARY KEY);
