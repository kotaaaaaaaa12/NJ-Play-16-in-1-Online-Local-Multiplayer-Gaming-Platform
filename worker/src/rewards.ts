// Match rewards.
//
// Coins (v1.4.26, Kotaro's decision — winner-takes-all):
//   pool = entryFee x feePoolCount (fees collected for this match;
//          falls back to the joined player count on pre-v1.4.26 rooms).
//   The winner takes the whole pool. A tie for first (state.rankGroups
//   first group with 2+ colors, set by the score-ranked validators)
//   splits the pool evenly among the tied players; the remainder is
//   dealt +1 from the front so the shares sum to exactly the pool.
//   Everyone else gets 0 coins.
//   Draw (state.isDraw, or rankGroups is a single group covering every
//   joined player = all tied): entry fee refunded + 25 EXP.
//   (Before v1.4.26 this was rank-distributed: 3P 1.8/1.2/0,
//    4P 2.0/1.2/0.8/0 — replaced at Kotaro's request after he reported
//    the payouts felt wrong win or lose, ties included.)
//
// EXP (unchanged rank table):
//   draw: 25.  2 players: 75 / 25.  3 players: 100 / 50 / 25.
//   4 players: 125 / 75 / 50 / 25.
//   A tied group averages the EXP of the ranks it occupies (rounded).
//
// Rules kept from the original processMatchRewards port:
//   - entryFee defaults to 500 when state.entryFee is undefined (0 stays 0).
//   - rankings = state.winners if non-empty, else [state.winner]; every other
//     joined color is appended after them, so all players get a rank.
//     rankGroups, when present, define the ties on top of that order.
//   - first-group members (and only they) count as winners (wins+1)
//     unless the match is a draw; non-winners in a
//     non-draw match count a loss — including tied-first losers below
//     the top group.
//   - coins are clamped at >= 0; guest_/bot_ ids are skipped.
//   - level comes from getPlayerLevel (sqrt formula).
// Bot rooms pay EXP only (no coins, wins or losses).
//
// Rating (Kotaro, 2026-12-15): PER-GAME Elo ratings in user_ratings
// (one row per player per game, missing row = 1000), K=32. A ranked
// match moves only its own game's rating. RANKED rooms only
// (state.matchMode === 'ranked'; absent = casual, the normal
// entry-fee room, which never moves the rating). Ranked rooms have
// no entry fee and no bots; any bot in the room still means no
// rating change at all, as defence in depth. 2 players is the
// standard Elo update. 3-4 players: pairwise Elo averaged over the
// opponents, delta_i = K/(n-1) * sum_j (S_ij - E_ij) with S = 1 /
// 0.5 / 0 for placed above / tied with / below j (rankGroups decide
// the ties, a full draw scores 0.5 against everyone). Deltas are
// rounded to integers and nudged so they sum to exactly 0. Players
// who left mid-match (state.ratingDeparted) rank below everyone who
// stayed, earlier leaver lower, so quitting cannot dodge the loss.
// The outcome is stamped into state.ratingResults for the result
// screen; persistMove collects these statements BEFORE stringifying
// the state so the stamp is persisted in the same batch.

import type { Color, Env, GameState, GameType, Player, RatingResult } from './types';
import { GAME_TYPES } from './types';
import { getGameRatings, RATING_START } from './ratings';

export { RATING_START };

/** EXP for a rank index under the rank table (coins are pool-based). */
export function expForRank(totalPlayersCount: number, rankIndex: number): number {
  const pCount = Math.max(2, Math.min(4, totalPlayersCount));
  const rank = Math.max(0, rankIndex);
  if (pCount === 2) return rank === 0 ? 75 : 25;
  if (pCount === 3) return rank === 0 ? 100 : rank === 1 ? 50 : 25;
  return rank === 0 ? 125 : rank === 1 ? 75 : rank === 2 ? 50 : 25;
}

function joinedColorsOf(state: GameState): Color[] {
  return (['red', 'green', 'yellow', 'blue'] as Color[]).filter(
    (c) => state.players && state.players[c] !== null,
  );
}

/**
 * Tied-rank groups for a finished state, sanitised against the joined
 * colors: unknown/duplicate colors dropped, empty groups dropped, and
 * any joined color missing from rankGroups appended as its own group
 * at the end. Without rankGroups every player is their own group, in
 * winners order (winner first, then the remaining joined colors).
 */
export function rankGroupsOf(state: GameState): Color[][] {
  const joined = joinedColorsOf(state);
  const raw = state.rankGroups;
  if (Array.isArray(raw) && raw.length > 0) {
    const seen = new Set<Color>();
    const groups: Color[][] = [];
    for (const g of raw) {
      if (!Array.isArray(g)) continue;
      const group = g.filter(
        (c): c is Color => joined.includes(c) && !seen.has(c) && (seen.add(c), true),
      );
      if (group.length > 0) groups.push(group);
    }
    for (const c of joined) {
      if (!seen.has(c)) groups.push([c]);
    }
    if (groups.length > 0) return groups;
  }
  const order: Color[] =
    state.winners && state.winners.length > 0
      ? [...state.winners]
      : state.winner
        ? [state.winner]
        : [];
  const groups: Color[][] = [];
  for (const c of order) {
    if (joined.includes(c) && !groups.some((g) => g[0] === c)) groups.push([c]);
  }
  for (const c of joined) {
    if (!groups.some((g) => g[0] === c)) groups.push([c]);
  }
  return groups;
}

/**
 * True when the finished match is a draw for payout purposes: an
 * explicit draw, or everyone tied (one rank group covering all joined
 * players). Two or more rank groups always mean somebody placed above
 * somebody else, so a tied-first split is never a draw — even if a
 * stale isDraw flag rode along.
 */
export function matchIsDraw(state: GameState): boolean {
  const joined = joinedColorsOf(state);
  const groups = rankGroupsOf(state);
  const hasRankGroups = Array.isArray(state.rankGroups) && state.rankGroups.length > 0;
  // Explicit tied-rank groups with 2+ tiers: a split, never a draw.
  // (Without rankGroups the groups are just the winners order, which
  // says nothing about draws — chess/shogi draws have no rankGroups.)
  if (hasRankGroups && groups.length >= 2) return false;
  if (groups.length === 1 && joined.length > 0 && groups[0].length >= joined.length) {
    // All tied — but only a draw when the game actually produced a
    // result: rankGroups present, isDraw set, or finished with no
    // winner. A lone winner with no rankGroups is a win, not a tie.
    if (hasRankGroups || state.isDraw) return true;
    return Boolean(
      state.status === 'finished' &&
        !state.winner &&
        (!state.winners || state.winners.length === 0),
    );
  }
  return Boolean(
    state.isDraw ||
      (state.status === 'finished' &&
        !state.winner &&
        (!state.winners || state.winners.length === 0)),
  );
}

export function getPlayerLevel(exp: number): {
  level: number;
  currentExp: number;
  nextLevelExp: number;
  percent: number;
  levelTotalExp: number;
} {
  const totalExp = Math.max(0, exp || 0);
  const level = Math.floor((1 + Math.sqrt(1 + totalExp / 37.5)) / 2);
  const currentLevelBaseExp = 150 * (level - 1) * level;
  const nextLevelBaseExp = 150 * level * (level + 1);
  const currentExpInLevel = totalExp - currentLevelBaseExp;
  const expNeededForNextLevel = nextLevelBaseExp - currentLevelBaseExp;
  const percent = Math.min(100, Math.max(0, Math.round((currentExpInLevel / expNeededForNextLevel) * 100)));
  return { level, currentExp: currentExpInLevel, nextLevelExp: expNeededForNextLevel, percent, levelTotalExp: currentLevelBaseExp };
}

export interface RankedPlayer {
  color: Color;
  uid: string;
  rank: number;
  isWinner: boolean;
  coins: number;
  exp: number;
}

/** Pure ranking computation (no DB) — shared by the batch builder + tests. */
export function computeRankings(state: GameState): RankedPlayer[] {
  // Ranked rooms never charge an entry fee (server forces 0 at
  // creation); treat any stamped fee as 0 so no pool can form.
  const entryFee = state.matchMode === 'ranked'
    ? 0
    : state.entryFee !== undefined ? state.entryFee : 500;
  const joinedColors = joinedColorsOf(state);
  const totalPlayersCount = joinedColors.length;
  const groups = rankGroupsOf(state);
  const isDraw = matchIsDraw(state);
  // Winner-takes-all pool. feePoolCount counts the fees actually
  // collected for this match (create/join/rematch-start), so the pool
  // stays whole even if a payer left mid-game; pre-v1.4.26 rooms fall
  // back to the joined count.
  const poolCount =
    typeof state.feePoolCount === 'number' && state.feePoolCount >= 0
      ? state.feePoolCount
      : totalPlayersCount;
  const pool = entryFee * poolCount;
  const out: RankedPlayer[] = [];
  let rankIdx = 0;
  for (let gi = 0; gi < groups.length; gi++) {
    const group = groups[gi];
    // EXP: average of the ranks this group occupies, rounded.
    let expSum = 0;
    for (let i = 0; i < group.length; i++) {
      expSum += expForRank(totalPlayersCount, rankIdx + i);
    }
    const groupExp = isDraw ? 25 : Math.round(expSum / group.length);
    // Coins: top group splits the pool (remainder +1 from the front);
    // a draw refunds the entry fee to everyone; the rest get 0.
    const share = group.length > 0 ? Math.floor(pool / group.length) : 0;
    const remainder = pool - share * group.length;
    for (let i = 0; i < group.length; i++) {
      const color = group[i];
      const player = state.players ? state.players[color] : null;
      if (!player) continue;
      const userId = player.id || player.uid;
      if (!userId || userId.startsWith('guest_') || userId.startsWith('bot_')) continue;
      out.push({
        color,
        uid: userId,
        rank: rankIdx,
        isWinner: gi === 0 && !isDraw,
        coins: isDraw ? entryFee : gi === 0 ? share + (i < remainder ? 1 : 0) : 0,
        exp: groupExp,
      });
    }
    rankIdx += group.length;
  }
  return out;
}

/**
 * True when at least one seat in the room is a bot. Same criterion as
 * computeRankings' skip rule: the `isBot` flag or a `bot_` id/uid prefix.
 * Bot rooms pay EXP only (see collectRewardStatements) — the bot-move fix
 * and this guard must ship in the same version (plan §2.2/§3.2), or a human
 * beating a bot in a fee room would mint coins from an empty pool.
 */
export function roomHasBot(state: GameState): boolean {
  if (!state.players) return false;
  return (Object.values(state.players) as (Player | null)[]).some(
    (p) =>
      p !== null &&
      (p.isBot === true ||
        (p.id || '').startsWith('bot_') ||
        (p.uid || '').startsWith('bot_')),
  );
}


export const RATING_K = 32;

export interface RatingEntry {
  uid: string;
  rating: number;
  /** Rank group index: lower placed higher, equal = tied. */
  group: number;
}

/**
 * Pure Elo delta computation (no DB) — shared by the batch builder +
 * tests. Pairwise-averaged (see header): for 2 players this is the
 * standard K=32 Elo update. Returns uid -> integer delta, summing
 * to exactly 0.
 */
export function computeRatingDeltas(entries: RatingEntry[]): Map<string, number> {
  const out = new Map<string, number>();
  const n = entries.length;
  if (n < 2) {
    for (const e of entries) out.set(e.uid, 0);
    return out;
  }
  const raw = entries.map((e) => {
    let sum = 0;
    for (const o of entries) {
      if (o.uid === e.uid) continue;
      const expected = 1 / (1 + Math.pow(10, (o.rating - e.rating) / 400));
      const score = e.group < o.group ? 1 : e.group > o.group ? 0 : 0.5;
      sum += score - expected;
    }
    return (RATING_K / (n - 1)) * sum;
  });
  const rounded = raw.map((d) => Math.round(d));
  // Rounding can break the zero-sum by a point or two; absorb the
  // residue into one player so the pool stays exactly even. Prefer
  // a player whose (rating, group) is unique — tied players on the
  // same rating must never see different deltas — and among those
  // the one distorted least by the extra point.
  const residue = -rounded.reduce((a, b) => a + b, 0);
  if (residue !== 0) {
    const keyOf = (e: RatingEntry) => `${e.rating}:${e.group}`;
    const counts = new Map<string, number>();
    for (const e of entries) counts.set(keyOf(e), (counts.get(keyOf(e)) ?? 0) + 1);
    let idx = -1;
    let bestDistortion = Infinity;
    for (let i = 0; i < raw.length; i++) {
      if ((counts.get(keyOf(entries[i])) ?? 0) > 1) continue;
      const distortion = Math.abs(rounded[i] + residue - raw[i]);
      if (distortion < bestDistortion) {
        bestDistortion = distortion;
        idx = i;
      }
    }
    if (idx === -1) {
      // Everyone is tied with someone identical; fall back to the
      // largest mover (a ±1 split between tied players is then
      // unavoidable under an exact zero-sum).
      idx = 0;
      for (let i = 1; i < raw.length; i++) {
        if (Math.abs(raw[i]) > Math.abs(raw[idx])) idx = i;
      }
    }
    rounded[idx] += residue;
  }
  entries.forEach((e, i) => out.set(e.uid, rounded[i]));
  return out;
}

/**
 * Build the per-user UPDATE statements for a finished match. Reads current
 * user rows first (coins/exp/games/wins/losses), then returns statements the
 * caller must execute in the SAME D1 batch() as the room UPDATE + moves
 * INSERT, so rewards can never be paid without the room update (and the
 * caller gates on rewards_processed=1 for idempotency).
 * Returns [] when there is nothing to pay (e.g. no ranked users).
 * Bot rooms (roomHasBot): human rows get EXP at the same PvP amounts
 * from computeRankings, plus games_played +1 per finished match (v1.4.9:
 * Kotaro wants the play count to grow even in AI matches). Coins, wins
 * and losses are still untouched.
 * PvP rooms: pool coins to the winner(s) and rank-table EXP to everyone.
 */
export async function collectRewardStatements(
  env: Env,
  state: GameState,
): Promise<D1PreparedStatement[]> {
  const rankings = computeRankings(state);
  const hasBot = roomHasBot(state);
  const isRanked = state.matchMode === 'ranked';
  const isDraw = matchIsDraw(state);
  const statements: D1PreparedStatement[] = [];

  // Humans who left mid-match: not in `rankings` (their seat was
  // nulled) but still rated, below everyone who stayed. Departed
  // order is leave order; reversed below so the earliest leaver
  // ranks lowest. Bots/guests and anyone somehow still ranked are
  // dropped.
  const rankedUids = new Set(rankings.map((r) => r.uid));
  const departed = (Array.isArray(state.ratingDeparted) ? state.ratingDeparted : [])
    .filter(
      (d) =>
        d && typeof d.uid === 'string' && d.uid &&
        !d.uid.startsWith('guest_') && !d.uid.startsWith('bot_') &&
        !rankedUids.has(d.uid),
    )
    .filter((d, i, arr) => arr.findIndex((x) => x.uid === d.uid) === i);

  interface UserRewardRow {
    coins: number;
    exp: number;
    games_played: number;
    wins: number;
    losses: number;
  }
  const rows = new Map<string, UserRewardRow>();
  for (const uid of [...rankings.map((r) => r.uid), ...departed.map((d) => d.uid)]) {
    if (rows.has(uid)) continue;
    const row = await env.DB.prepare(
      'SELECT coins, exp, games_played, wins, losses FROM users WHERE uid = ?',
    )
      .bind(uid)
      .first<UserRewardRow>();
    if (row) rows.set(uid, row);
  }

  // Per-game rating: only this room's game moves. An unknown/absent
  // gameType (corrupt legacy state) means no rating change at all.
  const gameType: GameType | null =
    state.gameType && (GAME_TYPES as string[]).includes(state.gameType)
      ? state.gameType
      : null;
  const gameRatings = gameType
    ? await getGameRatings(
        env,
        [...rankings.map((r) => r.uid), ...departed.map((d) => d.uid)],
        gameType,
      )
    : new Map<string, number>();
  const ratingOf = (uid: string) => gameRatings.get(uid) ?? RATING_START;

  // Elo rating: ranked rooms only (casual rooms never move it; any
  // bot in the room = no change either), at least two rated humans. Ranked players keep their rank-group
  // order; departed players slot in below, earliest leaver lowest.
  const ratingAfter = new Map<string, number>();
  if (isRanked && !hasBot && gameType) {
    const maxRank = rankings.reduce((m, r) => Math.max(m, r.rank), -1);
    const entries: RatingEntry[] = [];
    const meta = new Map<string, { color: Color; name: string }>();
    for (const r of rankings) {
      const row = rows.get(r.uid);
      if (!row) continue;
      entries.push({
        uid: r.uid,
        rating: ratingOf(r.uid),
        // A draw without rankGroups (chess/shogi) still ranks the
        // players 0,1,... in computeRankings — for rating everyone
        // who stayed is tied. Departed players stay below the draw.
        group: isDraw ? 0 : r.rank,
      });
      meta.set(r.uid, {
        color: r.color,
        name: state.players?.[r.color]?.name ?? '',
      });
    }
    [...departed].reverse().forEach((d, i) => {
      const row = rows.get(d.uid);
      if (!row) return;
      entries.push({
        uid: d.uid,
        rating: ratingOf(d.uid),
        group: maxRank + 1 + i,
      });
      meta.set(d.uid, { color: d.color, name: d.name ?? '' });
    });
    if (entries.length >= 2) {
      const deltas = computeRatingDeltas(entries);
      const results: RatingResult[] = entries.map((e) => {
        const after = Math.max(0, e.rating + (deltas.get(e.uid) ?? 0));
        ratingAfter.set(e.uid, after);
        const m = meta.get(e.uid);
        return {
          gameType,
          uid: e.uid,
          color: m?.color ?? 'red',
          name: m?.name ?? '',
          before: e.rating,
          delta: after - e.rating,
          after,
        };
      });
      // Stamped for the result screen; persistMove stringifies the
      // state after collecting, so this lands in the same batch.
      state.ratingResults = results;
    } else {
      state.ratingResults = undefined;
    }
  } else {
    state.ratingResults = undefined;
  }

  for (const r of rankings) {
    const row = rows.get(r.uid);
    if (!row) continue;
    if (hasBot) {
      // Bot room: EXP at the PvP amount + games_played +1 (v1.4.9); coins,
      // wins and losses untouched.
      const newExp = (row.exp ?? 0) + r.exp;
      const newLevel = getPlayerLevel(newExp).level;
      statements.push(
        env.DB.prepare(
          'UPDATE users SET exp = ?, level = ?, games_played = ? WHERE uid = ?',
        ).bind(newExp, newLevel, (row.games_played ?? 0) + 1, r.uid),
      );
      continue;
    }
    const newCoins = Math.max(0, (row.coins ?? 5000) + r.coins);
    const newExp = (row.exp ?? 0) + r.exp;
    const newLevel = getPlayerLevel(newExp).level;
    statements.push(
      env.DB.prepare(
        'UPDATE users SET coins = ?, exp = ?, level = ?, games_played = ?, wins = ?, losses = ? WHERE uid = ?',
      ).bind(
        newCoins,
        newExp,
        newLevel,
        (row.games_played ?? 0) + 1,
        (row.wins ?? 0) + (r.isWinner ? 1 : 0),
        (row.losses ?? 0) + (!r.isWinner && !isDraw ? 1 : 0),
        r.uid,
      ),
    );
  }
  // Per-game rating writes ride the same batch (ranked only).
  // Departed players get no coins/EXP/games — rating only.
  if (isRanked && !hasBot && gameType) {
    const now = Date.now();
    for (const [uid, after] of ratingAfter) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO user_ratings (user_id, game_type, rating, peak, games, updated_at)
           VALUES (?, ?, ?, ?, 1, ?)
           ON CONFLICT(user_id, game_type) DO UPDATE SET
             rating = excluded.rating,
             peak = MAX(user_ratings.peak, excluded.peak),
             games = user_ratings.games + 1,
             updated_at = excluded.updated_at`,
        ).bind(uid, gameType, after, after, now),
      );
    }
  }
  return statements;
}
