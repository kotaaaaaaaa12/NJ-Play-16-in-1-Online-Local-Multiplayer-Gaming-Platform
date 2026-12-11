-- NJ Play D1 v1.2 — social features: presence + daily spin state on users.
-- Also applied automatically by the Worker's self-init (worker/src/schema.ts),
-- so this file is the record for manual migration runs.

ALTER TABLE users ADD COLUMN last_active INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN is_playing INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN playing_game TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN last_spin_at INTEGER NOT NULL DEFAULT 0;
