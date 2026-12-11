-- NJ Play D1 v1.1 — admin console global settings.
-- Also created automatically by the Worker's self-init (worker/src/schema.ts),
-- so this file is the record for manual migration runs.

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL DEFAULT '{}'
);
