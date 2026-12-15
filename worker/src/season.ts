// Rating seasons (Kotaro, 2026-12-15): a season is one JST calendar
// month. When the month turns, every per-game rating resets to 0 and
// each player is paid a coin reward per game based on the PEAK tier
// reached that season (user_ratings.peak, maintained by rewards.ts):
// Bronze 0 / Silver 500 / Gold 1,500 / Platinum 3,000 / Diamond
// 6,000 / Master 12,000.
//
// There is no cron: the rollover runs lazily on the first API access
// of the new month (ensureSeason, called from index.ts). The stored
// season lives in app_meta ('rating_season'); the archive + reward
// rows + reset + season bump run as ONE D1 batch whose statements
// are all guarded on app_meta still holding the old season, so two
// isolates racing the first access cannot archive or reset twice —
// the loser's batch is a no-op. Rewards are not paid by the
// rollover itself: it writes season_claims rows and the player
// claims them (POST /api/season/claim flips claimed 0 -> 1 per row
// atomically, so a double claim can never pay twice).
//
// Ratings that already existed when seasons shipped belong to the
// 2026-12 season (SEASON_EPOCH): the first ensureSeason seeds
// app_meta with it, so a deploy in December is a no-op and a later
// deploy still archives December correctly.

import { err, getSessionUser, json } from './auth';
import { JST_OFFSET_MS } from './loginBonus';
import type { Env } from './types';
import { GAME_TYPES } from './types';

/** First season; pre-season ratings count as this month's. */
export const SEASON_EPOCH = '2026-12';

/** Coins per game by peak tier index (Bronze..Master). Keep in sync
    with the CASE expression in the rollover SQL below. */
export const SEASON_TIER_REWARDS = [0, 500, 1500, 3000, 6000, 12000];

/** Tier thresholds (Bronze 0, then 200pt steps to Master 1000). */
const TIER_MINS = [0, 200, 400, 600, 800, 1000];

/** Season key (YYYY-MM, JST calendar month) for an epoch-ms time. */
export function seasonKeyOf(nowMs: number): string {
  const d = new Date(nowMs + JST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/** Tier index 0 (Bronze) .. 5 (Master) for a rating/peak value. */
export function seasonTierIndex(rating: number): number {
  let idx = 0;
  for (let i = 0; i < TIER_MINS.length; i++) {
    if (rating >= TIER_MINS[i]) idx = i;
  }
  return idx;
}

/** Season reward for one game whose peak rating was `peak`. */
export function seasonRewardForPeak(peak: number): number {
  return SEASON_TIER_REWARDS[seasonTierIndex(peak)];
}

/** Whole JST days until the reset, counting today (Dec 31 -> 1). */
export function seasonDaysLeft(nowMs: number): number {
  const d = new Date(nowMs + JST_OFFSET_MS);
  const nextMonthStartJstAsUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  const msLeft = nextMonthStartJstAsUtc - (nowMs + JST_OFFSET_MS);
  return Math.max(1, Math.ceil(msLeft / (24 * 3600 * 1000)));
}

// Per-isolate cache: once this isolate has confirmed the stored
// season matches the current JST month, skip the DB check until the
// month changes (room polling hits the API every second).
let checkedSeason: string | null = null;

/**
 * Lazy season rollover. Called on every API request (index.ts);
 * normally returns immediately from the isolate cache. On the first
 * access of a new month it archives the stored season's results,
 * writes unclaimed reward rows, resets all ratings/peaks/games to
 * 0 and bumps app_meta — atomically, guarded on the old season.
 */
export async function ensureSeason(env: Env): Promise<void> {
  const current = seasonKeyOf(Date.now());
  if (checkedSeason === current) return;

  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  ).run();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO app_meta (key, value) VALUES ('rating_season', ?)",
  ).bind(SEASON_EPOCH).run();
  const row = await env.DB.prepare(
    "SELECT value FROM app_meta WHERE key = 'rating_season'",
  ).first<{ value: string }>();
  const stored = row?.value ?? SEASON_EPOCH;
  if (stored >= current) {
    // Same month (normal), or stored is ahead (clock skew) — nothing
    // to roll over. Cache against the current month so a later month
    // change re-checks.
    checkedSeason = current;
    return;
  }

  const now = Date.now();
  const guard =
    "EXISTS (SELECT 1 FROM app_meta WHERE key = 'rating_season' AND value = ?)";
  await env.DB.batch([
    // Archive the finished season (only games actually played).
    env.DB.prepare(
      `INSERT OR IGNORE INTO season_results (season, user_id, game_type, rating, peak, reward)
       SELECT ?, user_id, game_type, rating, peak,
         CASE WHEN peak >= 1000 THEN 12000
              WHEN peak >= 800 THEN 6000
              WHEN peak >= 600 THEN 3000
              WHEN peak >= 400 THEN 1500
              WHEN peak >= 200 THEN 500
              ELSE 0 END
       FROM user_ratings
       WHERE games > 0 AND ${guard}`,
    ).bind(stored, stored),
    // One unclaimed reward row per player with a positive total.
    env.DB.prepare(
      `INSERT OR IGNORE INTO season_claims (season, user_id, total_reward, claimed, created_at)
       SELECT season, user_id, SUM(reward), 0, ?
       FROM season_results
       WHERE season = ? AND ${guard}
       GROUP BY season, user_id
       HAVING SUM(reward) > 0`,
    ).bind(now, stored, stored),
    // Reset every rating for the new season.
    env.DB.prepare(
      `UPDATE user_ratings SET rating = 0, peak = 0, games = 0, updated_at = ?
       WHERE ${guard}`,
    ).bind(now, stored),
    // Bump the stored season (only if nobody beat us to it).
    env.DB.prepare(
      "UPDATE app_meta SET value = ? WHERE key = 'rating_season' AND value = ?",
    ).bind(current, stored),
  ]);
  checkedSeason = current;
}

interface SeasonResultRow {
  game_type: string;
  rating: number;
  peak: number;
  reward: number;
}

/** GET /api/season — current season + my latest finished season. */
export async function handleGetSeason(env: Env, req: Request): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  const now = Date.now();
  const current = seasonKeyOf(now);

  const unclaimed = await env.DB.prepare(
    'SELECT COALESCE(SUM(total_reward), 0) AS total FROM season_claims WHERE user_id = ? AND claimed = 0',
  ).bind(me.uid).first<{ total: number }>();

  const latest = await env.DB.prepare(
    'SELECT MAX(season) AS season FROM season_results WHERE user_id = ? AND season < ?',
  ).bind(me.uid, current).first<{ season: string | null }>();

  let lastSeason: Record<string, unknown> | null = null;
  if (latest?.season) {
    const { results } = await env.DB.prepare(
      'SELECT game_type, rating, peak, reward FROM season_results WHERE user_id = ? AND season = ? ORDER BY reward DESC, peak DESC',
    ).bind(me.uid, latest.season).all<SeasonResultRow>();
    const rows = (results ?? []).filter((r) =>
      (GAME_TYPES as string[]).includes(r.game_type),
    );
    const claim = await env.DB.prepare(
      'SELECT total_reward, claimed FROM season_claims WHERE season = ? AND user_id = ?',
    ).bind(latest.season, me.uid).first<{ total_reward: number; claimed: number }>();
    lastSeason = {
      season: latest.season,
      totalReward: rows.reduce((a, r) => a + (r.reward ?? 0), 0),
      unclaimed: claim && claim.claimed === 0 ? claim.total_reward : 0,
      results: rows.map((r) => ({
        gameType: r.game_type,
        rating: r.rating,
        peak: r.peak,
        reward: r.reward,
      })),
    };
  }

  return json({
    season: current,
    daysLeft: seasonDaysLeft(now),
    rewards: SEASON_TIER_REWARDS,
    unclaimedTotal: unclaimed?.total ?? 0,
    lastSeason,
  });
}

/**
 * POST /api/season/claim — pay out every unclaimed season reward.
 * Each claim row is flipped 0 -> 1 atomically and only flipped rows
 * are paid, so concurrent/double claims pay exactly once.
 */
export async function handleClaimSeasonReward(env: Env, req: Request): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  const { results } = await env.DB.prepare(
    'SELECT season, total_reward FROM season_claims WHERE user_id = ? AND claimed = 0 ORDER BY season',
  ).bind(me.uid).all<{ season: string; total_reward: number }>();
  let coins = 0;
  const now = Date.now();
  for (const r of results ?? []) {
    const res = await env.DB.prepare(
      'UPDATE season_claims SET claimed = 1, claimed_at = ? WHERE season = ? AND user_id = ? AND claimed = 0',
    ).bind(now, r.season, me.uid).run();
    if (((res.meta as { changes?: number } | undefined)?.changes ?? 0) === 1) {
      coins += r.total_reward ?? 0;
    }
  }
  if (coins > 0) {
    await env.DB.prepare('UPDATE users SET coins = coins + ? WHERE uid = ?')
      .bind(coins, me.uid).run();
  }
  const user = await env.DB.prepare('SELECT coins FROM users WHERE uid = ?')
    .bind(me.uid).first<{ coins: number }>();
  return json({ ok: true, coins, balance: user?.coins ?? 0 });
}
