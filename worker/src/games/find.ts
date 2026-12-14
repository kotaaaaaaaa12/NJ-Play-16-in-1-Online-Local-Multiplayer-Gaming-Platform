// Find Number validator — adapted from NJ Play's
// src/services/network.ts `makeFindMove` (network.ts:2301-2369),
// which is the spec.
//
// State (1..100 shuffled board — buildStartState in worker/src/state.ts):
// - `findBoard`: `number[100]` (1..100 shuffled; display order only).
// - `findCurrentNumber`: `number | null` — the number currently hunted.
// - `findClaimed`: `Record<string, Color>` of numbers already claimed.
// - `findScores`: `Record<Color, number>`.
//
// Payload: `{ num: number }` — claim `num`.
//
// Rules (mirroring the NJ Play client, makeFindMove):
// - `num` must equal `findCurrentNumber` and be unclaimed.
// - Success: score +1, `findClaimed[num] = color`. The NEXT number is
//   drawn SERVER-side from the unclaimed 1..100 with
//   `crypto.getRandomValues` (replacing the client's `Math.random`
//   choice — the client must never choose the next number).
// - Score target by player count: 2P=20, 3P=15, 4P=10 (fewer than 2
//   players: 20, as in the client). Reaching the target finishes the
//   game. The highest scorer wins; a tie for first splits the prize
//   pool (v1.4.26 rankGroups) and everyone tied is a draw
//   (`winner = null`, `isDraw = true`, `winners` score-ranked).
// - When no numbers remain unclaimed, the game also finishes
//   (same winner rule). Note: in practice the score target is always
//   reached first (2P: at most 39 claims before someone hits 20),
//   so this branch is unreachable in normal play — it is kept to
//   mirror the client exactly.
//
// TURNLESS: Find Number is a race game — the turn NEVER advances.
// validateMove / handleMove must skip the turn check for this game
// (see TURNLESS_GAMES in games/index.ts). This validator neither
// reads nor writes `state.turn`.
//
// Timing / reflex speed is NOT adjudicated: simultaneous claims
// serialise via the version conflict in rooms.ts; first committed
// wins.
//
// DEVIATION from the client: `makeFindMove` sets no `lastAction`
// (its commit only writes findScores / findClaimed /
// findCurrentNumber / status / winner / winners). This validator
// sets one anyway (`"<COLOR> found <num> (+1 pt)!"`, and a game-over
// line on finish), because the validator contract refreshes
// `updatedAt`/`lastAction` on every accepted move and other clients
// display `lastAction` verbatim.

import {
  activeColors,
  cloneState,
  finishGame,
  isIntegerIndex,
  rankGroupsFromScores,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';

/** Score target by player count (network.ts makeFindMove). */
export function findTargetScore(playerCount: number): number {
  if (playerCount === 2) return 20;
  if (playerCount === 3) return 15;
  if (playerCount === 4) return 10;
  if (playerCount < 2) return 20;
  return 20;
}

/**
 * Draw one number uniformly from `available` using the Worker's
 * crypto RNG (crypto.getRandomValues). Rejection sampling avoids
 * modulo bias.
 */
export function drawNextNumber(available: number[]): number | null {
  if (available.length === 0) return null;
  const range = 0x100000000; // 2^32
  const limit = Math.floor(range / available.length) * available.length;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const v = buf[0] as number;
    if (v < limit) return available[v % available.length];
  }
}

export function validateFind(state: any, payload: any, color: Color): ValidateResult {
  const current: unknown = state?.findCurrentNumber;
  if (current !== null && !isIntegerIndex(current, 1, 100)) {
    return { error: 'Find Number state is malformed (expected findCurrentNumber 1-100 or null).' };
  }
  if (!payload || !isIntegerIndex(payload.num, 1, 100)) {
    return { error: 'Find move needs { num: 1-100 }.' };
  }
  const num = payload.num as number;

  // Must be the current number (client compares String() — network.ts:2307).
  if (current === null || num !== current) {
    return { error: `The current number is ${current === null ? 'none (game over)' : current}, not ${num}.` };
  }
  const claimed: Record<string, Color> = { ...(state.findClaimed || {}) };
  if (claimed[num] || claimed[String(num)]) {
    return { error: `Number ${num} has already been claimed.` };
  }

  const next = cloneState(state);

  const scores: Record<Color, number> = {
    ...(state.findScores || { red: 0, green: 0, yellow: 0, blue: 0 }),
  };
  scores[color] = (scores[color] || 0) + 1;
  next.findScores = scores;

  const newClaimed: Record<string, Color> = { ...(state.findClaimed || {}) };
  newClaimed[String(num)] = color;
  next.findClaimed = newClaimed;

  const targetScore = findTargetScore(activeColors(state).length);
  let isWin = (scores[color] || 0) >= targetScore;
  let nextCurrentNumber: number | null = null;

  if (!isWin) {
    const available: number[] = [];
    for (let n = 1; n <= 100; n++) {
      if (!newClaimed[String(n)]) available.push(n);
    }
    if (available.length > 0) {
      nextCurrentNumber = drawNextNumber(available);
    } else {
      // Numbers exhausted: game ends (client sets isWin = true).
      isWin = true;
    }
  }
  next.findCurrentNumber = nextCurrentNumber;

  if (isWin) {
    const actives = activeColors(next);
    const ranked = [...actives].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
    const maxScore = ranked.length > 0 ? scores[ranked[0]] || 0 : 0;
    const topPlayers = ranked.filter((c) => (scores[c] || 0) === maxScore);
    const detail = actives.map((c) => `${c.toUpperCase()}: ${scores[c] || 0}`).join(', ');
    next.winners = ranked;
    // v1.4.26: tied-first players split the pool via rankGroups;
    // only everyone tied is a draw.
    const groups = rankGroupsFromScores(actives, scores);
    if (groups.length > 1) {
      const winner = ranked[0];
      finishGame(next, winner, ranked, {
        lastAction: topPlayers.length === 1
          ? `Find Number over! ${winner.toUpperCase()} wins with ${scores[winner]} points! Scores: ${detail}`
          : `Find Number over! Tie for first! Scores: ${detail}`,
        rankGroups: groups,
      });
      touch(next, next.lastAction);
      return { state: next, winnerUid: winnerUidOf(next, winner), status: 'finished' };
    }
    finishGame(next, null, ranked, {
      drawReason: 'Tied score',
      lastAction: `Find Number over! It's a tie! Scores: ${detail}`,
      rankGroups: groups,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }

  touch(next, `${color.toUpperCase()} found ${num} (+1 pt)!`);
  return { state: next };
}
