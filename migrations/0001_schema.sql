-- NJ Play D1 v1 schema — EXACTLY plan §4 (~/workspace/nj-play-d1-plan.md).
-- No email column anywhere. Users log in with username + password only.
-- Apply with: wrangler d1 migrations apply nj-play-d1 --local  (or --remote)

CREATE TABLE users (
  uid TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  coins INTEGER NOT NULL DEFAULT 5000,
  exp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  games_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  skins_json TEXT NOT NULL DEFAULT '{}',
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  streak INTEGER NOT NULL DEFAULT 0,
  streak_last_win_day TEXT NOT NULL DEFAULT '',
  streak_milestone_day INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  game_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  host_uid TEXT NOT NULL,
  state_json TEXT NOT NULL,
  turn TEXT,
  entry_fee INTEGER NOT NULL DEFAULT 0,
  winner_uid TEXT,
  rewards_processed INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_rooms_status ON rooms(status, updated_at);
CREATE INDEX idx_rooms_game ON rooms(game_type, status);

CREATE TABLE moves (
  room_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  uid TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  state_after_json TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (room_id, seq)
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE chats (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  uid TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE friends (
  uid1 TEXT NOT NULL,
  uid2 TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (uid1, uid2)
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  to_uid TEXT NOT NULL,
  type TEXT NOT NULL,
  room_id TEXT,
  amount INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL
);

CREATE TABLE gifts (
  id TEXT PRIMARY KEY,
  from_uid TEXT NOT NULL,
  to_uid TEXT NOT NULL,
  amount INTEGER NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
