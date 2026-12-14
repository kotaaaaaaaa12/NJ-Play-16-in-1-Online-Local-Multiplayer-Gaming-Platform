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
//   - first-group members (and only they) count as winners (wins+1,
//     streak extends) unless the match is a draw; non-winners in a
//     non-draw match count a loss — including tied-first losers below
//     the top group.
//   - coins are clamped at >= 0; guest_/bot_ ids are skipped.
//   - level comes from getPlayerLevel (sqrt formula).
// Win streaks (v1.4.1, see streak.ts): PvP wins extend the JST-day
// streak, pay milestone coins and boost match EXP by 1 + 0.15 * streak.
// Bot rooms never touch the streak and pay EXP only.

import type { Color, Env, GameState, Player } from './types';
import { bonusExp, effectiveStreak, jstDayString, milestoneCoins, nextStreak } from './streak';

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
  const entryFee = state.entryFee !== undefined ? state.entryFee : 500;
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
 * and losses are still untouched, and the streak is never touched either.
 * PvP rooms: a rank-0 win extends the JST-day streak (streak.ts), pays
 * milestone coins for newly reached days (9,400 total for days 1-7), and
 * match EXP is boosted by 1 + 0.15 * streak — the winner's new streak,
 * everyone else's live streak.
 */
export async function collectRewardStatements(
  env: Env,
  state: GameState,
): Promise<D1PreparedStatement[]> {
  const rankings = computeRankings(state);
  const hasBot = roomHasBot(state);
  const isDraw = matchIsDraw(state);
  const statements: D1PreparedStatement[] = [];
  // One clock read per match: the JST day all streak updates in this
  // batch share. Winners and non-winners use the same `today`.
  const nowMs = Date.now();
  const todayDay = jstDayString(nowMs);
  for (const r of rankings) {
    const row = await env.DB.prepare(
      'SELECT coins, exp, games_played, wins, losses, streak, streak_last_win_day, streak_milestone_day FROM users WHERE uid = ?',
    )
      .bind(r.uid)
      .first<{
        coins: number;
        exp: number;
        games_played: number;
        wins: number;
        losses: number;
        streak: number;
        streak_last_win_day: string;
        streak_milestone_day: number;
      }>();
    if (!row) continue;
    if (hasBot) {
      // Bot room: EXP at the PvP amount + games_played +1 (v1.4.9); coins,
      // wins and losses untouched. The streak is never touched here
      // (v1.4.0): bot wins must not farm streaks, milestones or EXP bonuses.
      const newExp = (row.exp ?? 0) + r.exp;
      const newLevel = getPlayerLevel(newExp).level;
      statements.push(
        env.DB.prepare(
          'UPDATE users SET exp = ?, level = ?, games_played = ? WHERE uid = ?',
        ).bind(newExp, newLevel, (row.games_played ?? 0) + 1, r.uid),
      );
      continue;
    }
    // PvP only from here: streak, milestone coins, EXP bonus.
    const curStreak = row.streak ?? 0;
    const curLastWinDay = row.streak_last_win_day ?? '';
    const curMilestoneDay = row.streak_milestone_day ?? 0;
    let newStreak = curStreak;
    let newLastWinDay = curLastWinDay;
    let newMilestoneDay = curMilestoneDay;
    let milestoneGain = 0;
    let expGain: number;
    if (r.isWinner) {
      // Only a win (top group, ties included) extends the streak. Same-day repeat wins are
      // a no-op (nextStreak returns the unchanged streak).
      const next = nextStreak(curStreak, curLastWinDay, todayDay);
      newStreak = next.streak;
      newLastWinDay = todayDay;
      // A reset starts a fresh milestone period.
      const paidFrom = next.reset ? 0 : curMilestoneDay;
      if (newStreak > paidFrom) {
        milestoneGain = milestoneCoins(paidFrom, newStreak);
        newMilestoneDay = Math.max(paidFrom, Math.min(newStreak, 7));
      }
      expGain = bonusExp(r.exp, newStreak);
    } else {
      // Loss / draw: streak untouched; EXP bonus uses the live streak.
      expGain = bonusExp(r.exp, effectiveStreak(curStreak, curLastWinDay, nowMs));
    }
    const newCoins = Math.max(0, (row.coins ?? 5000) + r.coins + milestoneGain);
    const newExp = (row.exp ?? 0) + expGain;
    const newLevel = getPlayerLevel(newExp).level;
    statements.push(
      env.DB.prepare(
        'UPDATE users SET coins = ?, exp = ?, level = ?, games_played = ?, wins = ?, losses = ?, streak = ?, streak_last_win_day = ?, streak_milestone_day = ? WHERE uid = ?',
      ).bind(
        newCoins,
        newExp,
        newLevel,
        (row.games_played ?? 0) + 1,
        (row.wins ?? 0) + (r.isWinner ? 1 : 0),
        (row.losses ?? 0) + (!r.isWinner && !isDraw ? 1 : 0),
        newStreak,
        newLastWinDay,
        newMilestoneDay,
        r.uid,
      ),
    );
  }
  return statements;
}
