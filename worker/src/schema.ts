// Schema self-init — GitHub-side fix for "internal error" on login/register.
// `wrangler deploy` (plain, via Workers Builds) provisions the D1 database
// and binds it, but it does NOT apply the SQL in migrations/ by itself.
// If the tables were never created, every auth/rooms query throws
// "no such table" and index.ts turns it into { error: "internal error" }.
// So the Worker creates its own schema on first API use, idempotently:
// CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS, same SQL as
// migrations/0001_schema.sql. Re-running it is a no-op, and it never
// touches existing rows. Keep this in sync with migrations/0001_schema.sql.

import type { Env } from './types';

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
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
    avatar_updated_at INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    streak_last_win_day TEXT NOT NULL DEFAULT '',
    streak_milestone_day INTEGER NOT NULL DEFAULT 0,
    login_streak INTEGER NOT NULL DEFAULT 0,
    login_bonus_last_day TEXT NOT NULL DEFAULT '',
    rating INTEGER NOT NULL DEFAULT 1000
  )`,
  `CREATE TABLE IF NOT EXISTS rooms (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_rooms_game ON rooms(game_type, status)`,
  `CREATE TABLE IF NOT EXISTS moves (
    room_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    uid TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    state_after_json TEXT,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (room_id, seq)
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    uid TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL,
    uid TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS friends (
    uid1 TEXT NOT NULL,
    uid2 TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (uid1, uid2)
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    to_uid TEXT NOT NULL,
    from_uid TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL,
    room_id TEXT,
    amount INTEGER,
    message TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS gifts (
    id TEXT PRIMARY KEY,
    from_uid TEXT NOT NULL,
    to_uid TEXT NOT NULL,
    amount INTEGER NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  )`,
  // Admin console (v1.1): key/value store for global settings
  // (e.g. key 'global' -> { findNumberAdminHelper: true }).
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL DEFAULT '{}'
  )`,
  // Custom stickers: one row per uploaded image; the bytes live in R2 at
  // stickers/<uid>/<id>.<ext> (see stickers.ts).
  `CREATE TABLE IF NOT EXISTS stickers (
    id TEXT PRIMARY KEY,
    uid TEXT NOT NULL,
    ext TEXT NOT NULL,
    content_type TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_stickers_uid ON stickers(uid)`,
  // Per-game Elo ratings (Kotaro, 2026-12-15): one row per player per
  // game they have finished a ranked match in; a missing row reads as
  // 0pt. The legacy single users.rating column is kept, unused.
  // peak = highest rating reached this season (season reward basis,
  // see season.ts); rating/peak/games reset at each month turn.
  `CREATE TABLE IF NOT EXISTS user_ratings (
    user_id TEXT NOT NULL,
    game_type TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 0,
    peak INTEGER NOT NULL DEFAULT 0,
    games INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, game_type)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_user_ratings_game ON user_ratings(game_type, rating DESC)`,
  // Rating seasons (Kotaro, 2026-12-15): archived per-game results of
  // finished seasons + one reward claim row per player per season.
  // Written by the lazy rollover in season.ts; claims pay out via
  // POST /api/season/claim exactly once (claimed 0 -> 1 flip).
  `CREATE TABLE IF NOT EXISTS season_results (
    season TEXT NOT NULL,
    user_id TEXT NOT NULL,
    game_type TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 0,
    peak INTEGER NOT NULL DEFAULT 0,
    reward INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (season, user_id, game_type)
  )`,
  `CREATE TABLE IF NOT EXISTS season_claims (
    season TEXT NOT NULL,
    user_id TEXT NOT NULL,
    total_reward INTEGER NOT NULL DEFAULT 0,
    claimed INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT 0,
    claimed_at INTEGER,
    PRIMARY KEY (season, user_id)
  )`,
  // Quick match queue (Kotaro, 2026-12-15): one row per searching
  // user (uid PK = no double queueing). status 'waiting' until a
  // group forms, then 'matched' with the created room as a pickup
  // receipt until the client acks. Heartbeat sweeps closed tabs.
  `CREATE TABLE IF NOT EXISTS match_queue (
    uid TEXT PRIMARY KEY,
    game_type TEXT NOT NULL,
    match_mode TEXT NOT NULL DEFAULT 'casual',
    status TEXT NOT NULL DEFAULT 'waiting',
    room_id TEXT,
    color TEXT,
    profile_json TEXT NOT NULL DEFAULT '{}',
    enqueued_at INTEGER NOT NULL,
    heartbeat_at INTEGER NOT NULL,
    matched_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS idx_match_queue_search ON match_queue(game_type, match_mode, status, enqueued_at)`,
];

// Per-isolate flag: once this isolate has ensured the schema, skip the
// check on later requests. A fresh isolate re-checks (cheap SELECT).
let schemaEnsured = false;

async function ensureUserColumns(env: Env): Promise<void> {
  const cols = await env.DB.prepare('PRAGMA table_info(users)').all<{ name: string }>();
  const have = new Set((cols.results ?? []).map((c) => c.name));
  for (const [col, def] of [
    ['last_active', 'INTEGER NOT NULL DEFAULT 0'],
    ['is_playing', 'INTEGER NOT NULL DEFAULT 0'],
    ['playing_game', "TEXT NOT NULL DEFAULT ''"],
    ['last_spin_at', 'INTEGER NOT NULL DEFAULT 0'],
    ['avatar_updated_at', 'INTEGER NOT NULL DEFAULT 0'],
    // v1.4.1: daily victory streak columns (feature removed; kept, ignored).
    ['streak', 'INTEGER NOT NULL DEFAULT 0'],
    ['streak_last_win_day', "TEXT NOT NULL DEFAULT ''"],
    ['streak_milestone_day', 'INTEGER NOT NULL DEFAULT 0'],
    // Consecutive login bonus (JST calendar days, 7-day cycle).
    ['login_streak', 'INTEGER NOT NULL DEFAULT 0'],
    ['login_bonus_last_day', "TEXT NOT NULL DEFAULT ''"],
    // Elo rating (Kotaro, 2026-12-15): legacy single rating, superseded
    // by per-game user_ratings; kept so old DBs keep their shape.
    ['rating', 'INTEGER NOT NULL DEFAULT 1000'],
  ] as const) {
    if (!have.has(col)) {
      await env.DB.prepare(`ALTER TABLE users ADD COLUMN ${col} ${def}`).run();
    }
  }
  // v1.2: notifications need a sender + message (friend requests, invites, gifts).
  const ncols = await env.DB.prepare('PRAGMA table_info(notifications)').all<{ name: string }>();
  const nhave = new Set((ncols.results ?? []).map((c) => c.name));
  for (const [col, def] of [
    ['from_uid', "TEXT NOT NULL DEFAULT ''"],
    ['message', "TEXT NOT NULL DEFAULT ''"],
  ] as const) {
    if (!nhave.has(col)) {
      await env.DB.prepare(`ALTER TABLE notifications ADD COLUMN ${col} ${def}`).run();
    }
  }
}

// Season peak column on pre-season DBs: add it and backfill from the
// current rating (the peak so far is at least where the player sits).
async function ensureRatingColumns(env: Env): Promise<void> {
  const cols = await env.DB.prepare('PRAGMA table_info(user_ratings)').all<{ name: string }>();
  const have = new Set((cols.results ?? []).map((c) => c.name));
  if (have.size > 0 && !have.has('peak')) {
    await env.DB.prepare(
      'ALTER TABLE user_ratings ADD COLUMN peak INTEGER NOT NULL DEFAULT 0',
    ).run();
    await env.DB.prepare('UPDATE user_ratings SET peak = rating').run();
  }
}

// One-time migration (2026-12-15): ratings used to start at 1000,
// now they start at 0pt. Existing rows shift down by 1000, clamped
// at 0, exactly once (guarded by an app_meta marker).
async function ensureRatingZeroStart(env: Env): Promise<void> {
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  ).run();
  const marker = await env.DB.prepare(
    "SELECT value FROM app_meta WHERE key = 'rating_zero_start'",
  ).first<{ value: string }>();
  if (marker) return;
  await env.DB.batch([
    env.DB.prepare(
      'UPDATE user_ratings SET rating = MAX(0, rating - 1000), peak = MAX(0, peak - 1000)',
    ),
    env.DB.prepare(
      "INSERT OR IGNORE INTO app_meta (key, value) VALUES ('rating_zero_start', '1')",
    ),
  ]);
}

export async function ensureSchema(env: Env): Promise<void> {
  if (schemaEnsured) return;
  try {
    // Run the full batch whenever ANY expected table is missing, so a
    // database created by an older self-init (e.g. without `settings`)
    // gains the new tables without a manual migration.
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('users', 'rooms', 'moves', 'sessions', 'chats', 'friends', 'notifications', 'gifts', 'settings', 'stickers', 'user_ratings', 'match_queue', 'season_results', 'season_claims')",
    ).first<{ n: number }>();
    if (row && row.n === 14) {
      await ensureUserColumns(env);
      await ensureRatingColumns(env);
      await ensureRatingZeroStart(env);
      schemaEnsured = true;
      return;
    }
    await env.DB.batch(SCHEMA_STATEMENTS.map((sql) => env.DB.prepare(sql)));
    await ensureUserColumns(env);
    await ensureRatingColumns(env);
    await ensureRatingZeroStart(env);
    schemaEnsured = true;
  } catch (e) {
    // Never turn a schema-init failure into a new error here: the real
    // handler will surface its own error, and the log keeps the cause.
    console.error('[schema] ensureSchema failed:', e instanceof Error ? e.message : String(e));
  }
}
