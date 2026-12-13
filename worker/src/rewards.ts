// Match rewards, ported faithfully from NJ Play:
//   getVictoryChaseRewards + getPlayerLevel — src/services/firebase.ts:216-256
//   processMatchRewards                  — src/services/network.ts
//
// Amounts (firebase.ts getVictoryChaseRewards):
//   draw:            { coins: entryFee, exp: 25 }            (refund + 25 EXP)
//   2 players: rank0 { coins: 2.0x fee, exp: 75 }, else { 0, 25 }
//   3 players: rank0 { 1.8x fee, exp: 100 }, rank1 { 1.2x fee, exp: 50 },
//              else { 0, 25 }
//   4 players: rank0 { 2.0x fee, exp: 125 }, rank1 { 1.2x fee, exp: 75 },
//              rank2 { 0.8x fee, exp: 50 }, else { 0, 25 }
// The rank payouts sum to exactly entryFee * playerCount, i.e. the pool is
// distributed across ranks — it is NOT winner-takes-all (see report).
//
// processMatchRewards rules kept:
//   - entryFee defaults to 500 when state.entryFee is undefined (0 stays 0).
//   - rankings = state.winners if non-empty, else [state.winner]; every other
//     joined color is appended after them, so all players get a rank.
//   - isDraw = state.isDraw OR (status finished && no winner && no winners).
//   - rank 0 && !draw counts as the win (wins+1); !win && !draw counts as a
//     loss; draws count as neither.
//   - coins are clamped at >= 0; guest_/bot_ ids are skipped.
//   - level comes from getPlayerLevel (sqrt formula), per the task spec —
//     NOTE: processMatchRewards itself used floor(exp/100)+1, which disagrees
//     with getPlayerLevel for most exp values (see report).
// Dropped (no columns for them in the D1 schema, plan §4): Victory Chase
//   counters (vcGamesPlayed/vcWins/...), daily-quest fields, win streaks,
//   totalMatches/totalWins, and the rooms_histories match log.

import type { Color, Env, GameState, Player } from './types';

export function getVictoryChaseRewards(
  totalPlayersCount: number,
  rankIndex: number,
  entryFee = 500,
  isDraw = false,
): { coins: number; exp: number } {
  if (isDraw) {
    return { coins: entryFee, exp: 25 };
  }
  const pCount = Math.max(2, Math.min(4, totalPlayersCount));
  const rank = Math.max(0, rankIndex);
  if (pCount === 2) {
    if (rank === 0) return { coins: Math.round(entryFee * 2), exp: 75 };
    return { coins: 0, exp: 25 };
  }
  if (pCount === 3) {
    if (rank === 0) return { coins: Math.round(entryFee * 1.8), exp: 100 };
    if (rank === 1) return { coins: Math.round(entryFee * 1.2), exp: 50 };
    return { coins: 0, exp: 25 };
  }
  // 4 players
  if (rank === 0) return { coins: Math.round(entryFee * 2.0), exp: 125 };
  if (rank === 1) return { coins: Math.round(entryFee * 1.2), exp: 75 };
  if (rank === 2) return { coins: Math.round(entryFee * 0.8), exp: 50 };
  return { coins: 0, exp: 25 };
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
  const entryFee = state.entryFee !== undefined ? state.entryFee : 500;
  const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(
    (c) => state.players && state.players[c] !== null,
  );
  const totalPlayersCount = joinedColors.length;
  const matchWinners: Color[] =
    state.winners && state.winners.length > 0
      ? [...state.winners]
      : state.winner
        ? [state.winner]
        : [];
  for (const c of joinedColors) {
    if (!matchWinners.includes(c)) matchWinners.push(c);
  }
  const isDraw = Boolean(
    state.isDraw ||
      (state.status === 'finished' &&
        !state.winner &&
        (!state.winners || state.winners.length === 0)),
  );
  const out: RankedPlayer[] = [];
  for (let rankIdx = 0; rankIdx < matchWinners.length; rankIdx++) {
    const color = matchWinners[rankIdx];
    const player = state.players ? state.players[color] : null;
    if (!player) continue;
    const userId = player.id || player.uid;
    if (!userId || userId.startsWith('guest_') || userId.startsWith('bot_')) continue;
    const rewards = getVictoryChaseRewards(totalPlayersCount, rankIdx, entryFee, isDraw);
    out.push({
      color,
      uid: userId,
      rank: rankIdx,
      isWinner: rankIdx === 0 && !isDraw,
      coins: rewards.coins,
      exp: rewards.exp,
    });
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

/**
 * Build the per-user UPDATE statements for a finished match. Reads current
 * user rows first (coins/exp/games/wins/losses), then returns statements the
 * caller must execute in the SAME D1 batch() as the room UPDATE + moves
 * INSERT, so rewards can never be paid without the room update (and the
 * caller gates on rewards_processed=1 for idempotency).
 * Returns [] when there is nothing to pay (e.g. no ranked users).
 * Bot rooms (roomHasBot): human rows get EXP only, at the same PvP amounts
 * from computeRankings — coins, games_played, wins and losses are untouched.
 */
export async function collectRewardStatements(
  env: Env,
  state: GameState,
): Promise<D1PreparedStatement[]> {
  const rankings = computeRankings(state);
  const hasBot = roomHasBot(state);
  const statements: D1PreparedStatement[] = [];
  for (const r of rankings) {
    const row = await env.DB.prepare(
      'SELECT coins, exp, games_played, wins, losses FROM users WHERE uid = ?',
    )
      .bind(r.uid)
      .first<{ coins: number; exp: number; games_played: number; wins: number; losses: number }>();
    if (!row) continue;
    const isDraw =
      state.isDraw === true ||
      (state.status === 'finished' && !state.winner && (!state.winners || state.winners.length === 0));
    const newCoins = Math.max(0, (row.coins ?? 5000) + r.coins);
    const newExp = (row.exp ?? 0) + r.exp;
    const newLevel = getPlayerLevel(newExp).level;
    if (hasBot) {
      // Bot room: EXP only, same PvP amount; coins and record untouched.
      statements.push(
        env.DB.prepare('UPDATE users SET exp = ?, level = ? WHERE uid = ?').bind(
          newExp,
          newLevel,
          r.uid,
        ),
      );
      continue;
    }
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
  return statements;
}
