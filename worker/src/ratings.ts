// Per-game Elo ratings (Kotaro, 2026-12-15): every game type has its
// own rating, stored in user_ratings (user_id, game_type, rating).
// A missing row means the player has never finished a ranked match in
// that game and reads as RATING_START. Only ranked rooms move a
// rating, and only the room's own game (see rewards.ts). The legacy
// single users.rating column is kept but no longer read or written:
// it cannot be attributed to one game, so per-game ratings start
// fresh instead of inheriting it. Ratings start at 0pt (Bronze);
// the representative rating is the TOTAL across all games.

import type { Env, GameType } from './types';
import { GAME_TYPES } from './types';

export const RATING_START = 0;

export interface BestRating {
  gameType: GameType;
  rating: number;
}

/** Highest per-game rating (ties break by GAME_TYPES order), or null
    when the player has no rated game yet. */
export function bestRatingOf(ratings: Record<string, number>): BestRating | null {
  let best: BestRating | null = null;
  for (const gameType of GAME_TYPES) {
    const rating = ratings[gameType];
    if (typeof rating !== 'number') continue;
    if (!best || rating > best.rating) best = { gameType, rating };
  }
  return best;
}

/** One player's rating in one game (RATING_START when unrated). */
export async function getGameRating(
  env: Env,
  uid: string,
  gameType: GameType,
): Promise<number> {
  const row = await env.DB.prepare(
    'SELECT rating FROM user_ratings WHERE user_id = ? AND game_type = ?',
  )
    .bind(uid, gameType)
    .first<{ rating: number | null }>();
  return typeof row?.rating === 'number' ? row.rating : RATING_START;
}

/** Ratings of several players in one game; unrated players are absent
    from the map (callers default to RATING_START). */
export async function getGameRatings(
  env: Env,
  uids: string[],
  gameType: GameType,
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const unique = [...new Set(uids.filter(Boolean))];
  if (unique.length === 0) return out;
  const { results } = await env.DB.prepare(
    `SELECT user_id, rating FROM user_ratings WHERE game_type = ? AND user_id IN (${unique.map(() => '?').join(',')})`,
  )
    .bind(gameType, ...unique)
    .all<{ user_id: string; rating: number | null }>();
  for (const r of results ?? []) {
    if (typeof r.rating === 'number') out.set(r.user_id, r.rating);
  }
  return out;
}

/** All rated games of several players: uid -> { gameType: rating }.
    Only games with a stored row appear (played ranked at least once). */
export async function getRatingsByUser(
  env: Env,
  uids: string[],
): Promise<Map<string, Record<string, number>>> {
  const out = new Map<string, Record<string, number>>();
  const unique = [...new Set(uids.filter(Boolean))];
  if (unique.length === 0) return out;
  const { results } = await env.DB.prepare(
    `SELECT user_id, game_type, rating FROM user_ratings WHERE user_id IN (${unique.map(() => '?').join(',')})`,
  )
    .bind(...unique)
    .all<{ user_id: string; game_type: string; rating: number | null }>();
  for (const r of results ?? []) {
    if (typeof r.rating !== 'number') continue;
    if (!(GAME_TYPES as string[]).includes(r.game_type)) continue;
    const map = out.get(r.user_id) ?? {};
    map[r.game_type] = r.rating;
    out.set(r.user_id, map);
  }
  return out;
}

/** Total rating: sum over all games (unplayed games count as
    RATING_START = 0, so this is just the sum of stored rows). */
export function totalRatingOf(ratings: Record<string, number>): number {
  let total = 0;
  for (const gameType of GAME_TYPES) {
    const rating = ratings[gameType];
    if (typeof rating === 'number') total += rating;
  }
  return total;
}

/** Representative rating fields for profile-shaped payloads: `rating`
    (and `totalRating`) is the sum across all games, `ratings` the
    per-game map, `bestRating` the highest single game (kept for
    display detail). */
export function ratingFields(ratings: Record<string, number>): {
  rating: number;
  totalRating: number;
  ratings: Record<string, number>;
  bestRating: BestRating | null;
} {
  const total = totalRatingOf(ratings);
  return {
    rating: total,
    totalRating: total,
    ratings,
    bestRating: bestRatingOf(ratings),
  };
}
