// Shared token/dice flow for Ludo + Snakes & Ladders validators.
//
// Mirrors NJ Play's client `moveToken` / `hasPossibleMoves` / `passTurn`
// (src/services/network.ts) — the client is the spec. The two games share
// one token flow: server dice only (from /dice), `hasRolled` gating,
// `consecutiveSixes` streak handling, `{ pass: true }`, and the
// winners/finish-threshold bookkeeping.
//
// DELIBERATE DEVIATIONS from the client (see validation-design.md §0-4):
// - The validator NEVER increments `consecutiveSixes`. The ONLY writer is
//   the /dice endpoint (rooms.ts handleDice: +1 on a 6, reset to 0
//   otherwise). The client double-counts: /dice +1s on a 6 AND
//   moveToken's snakes commit +1s again on an extra turn (network.ts:590),
//   so a real 2-six streak already hits the >= 3 forfeit line. Here an
//   extra turn KEEPS the counter and a turn pass RESETS it to 0.
// - `passTurn` in the client KEEPS the counter on a non-forfeit pass
//   (network.ts:477: `mustPassThreeSixes ? 0 : consec`); the validator
//   resets it to 0 on every pass, per design note §4.3 — a pass breaks
//   the streak, matching what /dice does on the next non-6 roll.
// - `hasKilled` is NOT stored in `players[color]` here. index.ts forbids
//   validators from touching `players`, and no existing validator writes
//   it (they only read presence/flags via common.ts). Kills are recorded
//   in the top-level `ludoHasKilled: Record<Color, boolean>` field
//   instead (see ludo.ts). Reads fall back to the legacy
//   `players[color].hasKilled` so rooms created before the field existed
//   keep working.

import {
  activeColors,
  cloneState,
  nextTurn,
  touch,
  type Color,
  type ValidateResult,
} from './common';

export const THREE_SIXES_FORFEIT = 'three sixes — turn forfeited, pass';

/**
 * Effective "has this color killed a token" flag.
 * Prefers the validator-owned `ludoHasKilled` record; falls back to the
 * legacy `players[color].hasKilled` for rooms created before it existed.
 */
export function effectiveHasKilled(state: any, color: Color): boolean {
  const rec = state?.ludoHasKilled;
  if (rec && typeof rec === 'object' && typeof rec[color] === 'boolean') {
    return rec[color];
  }
  return state?.players?.[color]?.hasKilled === true;
}

/** Full `ludoHasKilled` record for a cloned state, from the effective flags. */
export function ludoHasKilledRecord(state: any): Record<Color, boolean> {
  return {
    red: effectiveHasKilled(state, 'red'),
    green: effectiveHasKilled(state, 'green'),
    yellow: effectiveHasKilled(state, 'yellow'),
    blue: effectiveHasKilled(state, 'blue'),
  };
}

/** Number of joined players (colors with a non-null player entry). */
export function totalPlayers(state: any): number {
  return activeColors(state).length;
}

/**
 * Finish threshold, mirroring moveToken (network.ts):
 * `Math.max(1, totalPlayers - 1)`. In a 2P game the first finisher ends
 * the game; in 4P the game ends when 3 have finished.
 */
export function finishThreshold(state: any): number {
  return Math.max(1, totalPlayers(state) - 1);
}

/**
 * Port of `hasPossibleMoves` (network.ts:397-427), verbatim apart from
 * reading `hasKilled` via `effectiveHasKilled`.
 *
 * Snakes quirk, mirrored as-is: only `tokens[0]` is consulted, so a
 * snakes pass can be legal even when a yard token (1..3) could move —
 * the client auto-pass effect uses the same function, so server and
 * client agree.
 */
export function hasPossibleMoves(state: any, color: Color): boolean {
  const tokens: number[] = state?.tokens?.[color] ?? [];
  const diceValue: number = state?.diceValue;
  if (state?.gameType === 'snakes') {
    const pos = tokens[0] ?? -1;
    if (pos === -1) {
      return true;
    }
    return pos + diceValue <= 100;
  }
  return tokens.some((stepIndex) => {
    // 1. Token in yard (-1) logic
    if (stepIndex === -1) {
      const canOpen = state?.requireSixToOpen
        ? diceValue === 6
        : diceValue === 6 || diceValue === 1;
      return canOpen;
    }
    // 2. Token reached final spot (56) cannot move anymore
    if (stepIndex === 56) {
      return false;
    }

    // Evaluate looping rule
    const hasKilled = effectiveHasKilled(state, color);
    const isLooping = !!(state?.requireKillToEnterHome && !hasKilled);

    // 3. Token movement inside the home run path must make EXACT land on 56
    if (!isLooping && stepIndex + diceValue > 56) {
      return false; // exceeds final home
    }
    return true;
  });
}

/**
 * Shared `{ pass: true }` handling for both games.
 * Legal only when `hasRolled` is true AND (`consecutiveSixes >= 3` OR no
 * token can move with the stored dice). Mirrors `passTurn`
 * (network.ts:454-486) including its two `lastAction` wordings, except
 * the counter is always reset to 0 (see header note).
 * Returns null when the payload is not a pass payload.
 */
export function applyTokenPass(
  state: any,
  payload: any,
  color: Color,
): ValidateResult | null {
  if (!payload || typeof payload !== 'object' || payload.pass !== true) {
    return null;
  }
  if (payload.tokenId !== undefined) {
    return { error: 'pass and tokenId cannot be combined — send { pass: true } or { tokenId: 0-3 }.' };
  }
  if (state?.hasRolled !== true) {
    return { error: 'roll the dice first — nothing to pass yet.' };
  }
  if ((state?.winners ?? []).includes(color)) {
    return { error: 'you have already finished.' };
  }
  const consec = state?.consecutiveSixes || 0;
  const mustPassThreeSixes = consec >= 3;
  if (!mustPassThreeSixes && hasPossibleMoves(state, color)) {
    return { error: 'you have a possible move — pass is not allowed.' };
  }
  const next = cloneState(state);
  const nextT = nextTurn(next, color, next.winners || []);
  let actionLabel: string;
  if (mustPassThreeSixes) {
    actionLabel = `${color.toUpperCase()} rolled 6 three times! Turn passed to ${nextT.toUpperCase()}.`;
  } else {
    actionLabel = `${color.toUpperCase()} rolled a ${state.diceValue} (no possible moves). Turn passed to ${nextT.toUpperCase()}.`;
  }
  next.hasRolled = false;
  next.turn = nextT;
  next.consecutiveSixes = 0;
  touch(next, actionLabel);
  return { state: next };
}

/**
 * Common pre-checks for a token move. Returns the stored dice (1-6) or
 * an `{ error }` result. `hasRolled` is required and the dice value
 * comes ONLY from the server /dice endpoint — never from the payload.
 * A `consecutiveSixes >= 3` state forfeits the turn: token moves are
 * rejected and only `{ pass: true }` is legal (design note §4.3).
 */
export function checkTokenMoveReady(
  state: any,
  color: Color,
): { dice: number } | { error: string } {
  if (state?.hasRolled !== true) {
    return { error: 'roll the dice first.' };
  }
  if ((state?.winners ?? []).includes(color)) {
    return { error: 'you have already finished.' };
  }
  const dice = state?.diceValue;
  if (typeof dice !== 'number' || !Number.isInteger(dice) || dice < 1 || dice > 6) {
    return { error: 'no valid dice roll — roll the dice first.' };
  }
  if ((state?.consecutiveSixes || 0) >= 3) {
    return { error: THREE_SIXES_FORFEIT };
  }
  return { dice };
}

/** Validate the tokens array for `color`: 4 integer steps, each >= -1. */
export function checkTokens(state: any, color: Color): { error: string } | null {
  const tokens = state?.tokens?.[color];
  if (!Array.isArray(tokens) || tokens.length !== 4) {
    return { error: 'tokens are missing or malformed (expected 4 tokens).' };
  }
  for (const s of tokens) {
    if (typeof s !== 'number' || !Number.isInteger(s) || s < -1) {
      return { error: 'tokens are missing or malformed (expected 4 tokens).' };
    }
  }
  return null;
}
