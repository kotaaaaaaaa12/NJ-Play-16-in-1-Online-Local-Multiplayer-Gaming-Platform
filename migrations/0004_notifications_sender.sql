-- NJ Play D1 v1.2 — social features: notifications gain a sender + message.
-- Also applied automatically by the Worker's self-init (worker/src/schema.ts).

ALTER TABLE notifications ADD COLUMN from_uid TEXT NOT NULL DEFAULT '';
ALTER TABLE notifications ADD COLUMN message TEXT NOT NULL DEFAULT '';
