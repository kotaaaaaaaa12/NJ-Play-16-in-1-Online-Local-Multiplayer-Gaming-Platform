// Shared helpers for the NJ Play D1 move validators.
//
// These validators are pure TypeScript: no React, no DOM, no window,
// no localStorage, no frontend imports. They must run inside a
// Cloudflare Worker, so they only depend on each other (and, for
// chess.ts, on the `chess.js` package).
//
// Conventions shared by every validator in this directory:
// - `state` is the NJ Play `GameState` object (as stored in D1 as JSON).
// - `color` is the moving player's NJ Play Color ('red' | 'green' |
//   'yellow' | 'blue'). The caller (rooms.ts) has already verified that
//   this player is a participant and that it is their turn; validators
//   re-check `state.turn === color` defensively.
// - `payload` is the per-game move payload documented in index.ts.
// - On success a validator returns a NEW, deep-cloned GameState with the
//   move applied, `turn` advanced to the next player, `updatedAt` and
//   `lastAction` refreshed. It never mutates the input state.
// - On a finished game it additionally sets `state.status = 'finished'`,
//   `state.winner = <winning Color | null>`, `state.winners` (winner
//   first; ranked list for Go/SOS), `state.isDraw = true` on a draw, and
//   the dispatcher returns `winnerUid` (the winning player's
//   `players[color].uid`, or `null` on a draw / when no uid is stored)
//   and `status: 'finished'` alongside the state.
// - On an illegal move a validator returns `{ error: string }` and the
//   caller must not write anything to D1.

export type Color = 'red' | 'green' | 'yellow' | 'blue';

export const COLOR_ORDER: Color[] = ['red', 'green', 'yellow', 'blue'];

export type ValidateResult =
  | { state: any; winnerUid?: string | null; status?: 'playing' | 'finished' }
  | { error: string };

export function isError(r: ValidateResult): r is { error: string } {
  return (r as { error: string }).error !== undefined;
}

/** Deep-clone a JSON-shaped GameState. */
export function cloneState(state: any): any {
  return JSON.parse(JSON.stringify(state));
}

/**
 * Active player colors in canonical NJ Play order
 * (red, green, yellow, blue), filtered to players present in the room.
 * Falls back to ['red', 'blue'] when `players` is absent (e.g. in tests
 * that only build a partial state).
 */
export function activeColors(state: any): Color[] {
  const players = state?.players;
  if (!players || typeof players !== 'object') return ['red', 'blue'];
  return COLOR_ORDER.filter((c) => players[c] !== null && players[c] !== undefined);
}

/**
 * The other active player in a 2-player game (the opponent of `color`).
 * Returns null when there is no other active player.
 */
export function opponentColor(state: any, color: Color): Color | null {
  const others = activeColors(state).filter((c) => c !== color);
  return others.length > 0 ? others[0] : null;
}

/**
 * Next turn, mirroring NJ Play's `getNextTurn` (services/network.ts):
 * the next color in red -> green -> yellow -> blue order whose player is
 * present, not left/forfeited/paused, and not already in `finished`.
 * Returns `current` when no other player qualifies.
 */
export function nextTurn(state: any, current: Color, finished: Color[] = []): Color {
  const players = state?.players ?? {};
  const idx = COLOR_ORDER.indexOf(current);
  for (let i = 1; i <= 4; i++) {
    const next = COLOR_ORDER[(idx + i) % 4];
    const p = players[next];
    if (
      p !== null &&
      p !== undefined &&
      !p.isLeft &&
      !p.forfeited &&
      !p.isPaused &&
      !p.adminPaused &&
      !finished.includes(next)
    ) {
      return next;
    }
  }
  return current;
}

/**
 * First active color in canonical order. NJ Play uses this as the
 * "bottom" side for Chess and Checkers (white / moves upward), and the
 * second active color as the "top" side (black / moves downward).
 * See ChessBoard.tsx / CheckersBoard.tsx in the NJ Play source.
 */
export function bottomColor(state: any): Color {
  return activeColors(state)[0] ?? 'red';
}

export function topColor(state: any): Color {
  return activeColors(state)[1] ?? 'blue';
}

export function isIntegerIndex(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

/**
 * Winning player's id/uid for a finished game, derived exactly the way
 * rooms.ts `winnerUidOf` does it: `players[color].id || players[color].uid`.
 * Null when there is no winner (draw) or the state has no id/uid.
 * `state.winner` remains the authoritative carrier — rooms.ts reads the
 * winner from there, so a null here never loses the result.
 */
export function winnerUidOf(state: any, color: Color | null): string | null {
  if (!color) return null;
  const p = state?.players?.[color];
  if (!p) return null;
  return p.id || p.uid || null;
}

/** Mark a cloned state finished. `winner` is null on a draw. */
export function finishGame(
  state: any,
  winner: Color | null,
  winners: Color[],
  opts: {
    winReason?: string;
    drawReason?: string;
    lastAction?: string;
    /** v1.4.26 tied-rank groups (see rankGroupsFromScores). */
    rankGroups?: Color[][];
  } = {},
): void {
  state.status = 'finished';
  state.winner = winner;
  state.winners = winners;
  state.isDraw = winner === null;
  if (opts.rankGroups) state.rankGroups = opts.rankGroups;
  if (opts.winReason) state.winReason = opts.winReason;
  if (opts.drawReason) state.drawReason = opts.drawReason;
  if (opts.lastAction) state.lastAction = opts.lastAction;
}

/**
 * Tied-rank groups from final scores (v1.4.26): colors sorted by score
 * descending, equal scores grouped together, groups in rank order.
 * Within a group the input order is kept (callers pass canonical color
 * order, so ties break red -> green -> yellow -> blue for display and
 * for the pool-split remainder). rewards.ts splits the prize pool
 * across the first group; a single group covering everyone is a draw.
 */
export function rankGroupsFromScores(
  colors: Color[],
  scores: Record<string, number>,
): Color[][] {
  const sorted = [...colors].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
  const groups: Color[][] = [];
  for (const c of sorted) {
    const last = groups[groups.length - 1];
    if (last && (scores[last[0]] || 0) === (scores[c] || 0)) last.push(c);
    else groups.push([c]);
  }
  return groups;
}

export function touch(state: any, lastAction: string): void {
  state.updatedAt = Date.now();
  state.lastAction = lastAction;
}
