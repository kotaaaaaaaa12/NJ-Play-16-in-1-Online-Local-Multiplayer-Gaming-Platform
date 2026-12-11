-- v1.2.7: avatar timestamp (R2 key is avatars/<uid>.webp).
ALTER TABLE users ADD COLUMN avatar_updated_at INTEGER NOT NULL DEFAULT 0;
