// NJ Play D1 — per-game server-side move validation registry.
//
// rooms.ts calls `validate(gameType, state, payload, color)` from the
// `/api/rooms/:id/move` handler AFTER its own common checks
// (participant? status === 'playing'? `state.turn === color`?
// version matches?). This module then applies the game-specific rules
// and returns the new GameState — or `{ error }`, in which case the
// caller must not write anything to D1. `validateMove` is the same
// function under the name the games contract specifies; `validate` is
// the alias rooms.ts imports.
//
// =============================================================================
// PAYLOAD CONVENTIONS (what the frontend sends as the move payload)
// =============================================================================
//   reversi  { idx: number }            place a disc on cell 0-63
//            { pass: true }             pass (only when no legal move)
//   xox      { idx: number }            claim cell 0-8
//   connect4 { col: number }            drop a chip in column 0-6
//   gomoku   { idx: number }            place a stone on cell 0-224 (15x15)
//   chess    { from: string, to: string, promotion?: string }
//                                       e.g. { from: 'e2', to: 'e4' };
//                                       promotion 'q'|'r'|'b'|'n', default 'q'
//   checkers { from: number, to: number } move piece 0-63 -> 0-63
//   go       { idx: number }            place a stone on 0-80 (9x9)
//            { pass: true }             pass
//   sos      { idx: number, letter: 'S' | 'O' }
//                                       write a letter on cell 0-99 (10x10)
//
// =============================================================================
// STATE CONVENTIONS (NJ Play `GameState` fields, as stored in D1 JSON)
// =============================================================================
// - `state.turn` is the Color whose turn it is. Validators advance it
//   to the next player (red -> green -> yellow -> blue order, skipping
//   absent/left/forfeited/paused players — mirroring NJ Play's
//   `getNextTurn`). Reversi/Go skip a player who has no legal move:
//   the turn stays with / returns to the player who can move; if
//   neither can move the game ends.
// - `state.status`: 'waiting' | 'playing' | 'finished'. Validators
//   only accept 'playing' states and set 'finished' when the game ends.
// - `state.winner`: the winning Color, or null on a draw / while the
//   game is running. `state.winners`: winner-first list ([winner] for
//   most games; score-ranked list for Go/SOS). `state.isDraw` is true
//   on a draw. `winReason` / `drawReason` are set where NJ Play has
//   them (Chess, Go, SOS).
// - `winnerUid` is returned ALONGSIDE the state (it is NOT stored in
//   GameState): the winning player's id/uid, or null on a draw. rooms.ts
//   derives the room's winner_uid from `state.winner` itself
//   (winnerUidOf), so `state.winner` is the authoritative carrier;
//   `winnerUid` here mirrors it for convenience and falls back to null
//   when the room state has no id/uid for the winner.
// - Colors: 'red' | 'green' | 'yellow' | 'blue'. Board cell values
//   are Colors, except Checkers which stores '<color>_p' / '<color>_k',
//   Chess which uses the FEN string, and SOS which stores 'S' / 'O'.
// - Chess/Checkers side mapping: bottomColor = first active color in
//   red/green/yellow/blue order = WHITE (chess) / moves upward
//   (checkers); topColor = second active color = BLACK / moves
//   downward. In a red/blue room: red = white/bottom, blue =
//   black/top. See chess.ts / checkers.ts.
// - Validators NEVER touch coins / entry_fee / players / rewards —
//   rooms.ts owns those.
//
// =============================================================================
// WHAT HAPPENS ON EACH OUTCOME
// =============================================================================
// - Legal, game continues: `{ state }` — new deep-cloned GameState,
//   turn advanced, `updatedAt`/`lastAction` refreshed.
// - Legal, game ends: `{ state, winnerUid, status: 'finished',
//   isDraw }` — `state.status` is 'finished', `state.winner` set
//   (null on draw), `isDraw` true on a draw.
// - Illegal: `{ error: '...' }` — caller must not write anything.
// - Game type with no validator: `{ error: '...' }` as well; rooms.ts
//   routes those games to the generic `/sync` endpoint instead
//   (see UNVALIDATED_GAMES below).

import { validateChess } from './chess';
import { validateCheckers } from './checkers';
import { validateConnect4 } from './connect4';
import { validateGo } from './go';
import { validateGomoku } from './gomoku';
import { validateReversi } from './reversi';
import { validateSos } from './sos';
import { validateXox } from './xox';
import { winnerUidOf } from './common';
import type { Color, GameState, GameType } from '../types';

export type { Color } from './common';

export type ValidateSuccess = {
  state: GameState;
  winnerUid?: string | null;
  status?: 'playing' | 'finished';
  isDraw?: boolean;
};

export type ValidateResult = ValidateSuccess | { error: string };

export interface GameValidator {
  validate(
    gameType: GameType,
    state: GameState,
    payload: unknown,
    color: Color,
  ): ValidateResult | Promise<ValidateResult>;
}

/** Game types with a server-side validator. */
export const VALIDATED_GAMES: Set<string> = new Set([
  'reversi',
  'xox',
  'connect4',
  'gomoku',
  'chess',
  'checkers',
  'go',
  'sos',
]);

/** Backwards-compatible alias for the stub's `VALIDATED` export. */
export const VALIDATED: ReadonlySet<GameType> = new Set(
  [...VALIDATED_GAMES] as GameType[],
);

/**
 * Games WITHOUT a validator (rooms.ts falls back to the generic /sync
 * endpoint for these — Phase 2 behaviour — until a validator is
 * written). One line per game, stating why.
 */
export const UNVALIDATED_GAMES: Record<string, string> = {
  // Dice must be rolled server-side or the client can choose any roll;
  // needs a Worker-side dice endpoint + full token-movement/kill/home
  // rules before validation is meaningful.
  ludo: 'needs Worker-side dice + token rules — dice endpoint exists, full validation deferred',
  // Dice-driven movement on the snakes/ladders board; same server-side
  // dice requirement as Ludo.
  snakes: 'needs Worker-side dice + snake/ladder movement rules — dice endpoint exists, full validation deferred',
  // Number draws must come from the server (client-chosen draws could
  // be cherry-picked); needs a Worker-side draw + card check.
  bingo: 'needs Worker-side number draws + card validation — draws must not be client-chosen',
  // Pawn moves + wall placement need wall-crossing / path-existence
  // checks (a wall must never fully block a pawn); full validation deferred.
  quoridor: 'needs wall-placement validation incl. path-existence check — full validation deferred',
  // Reflex-based number claiming; server validation needs timing /
  // claim-order rules that are not settled yet.
  find: 'needs claim-order/timing rules for speed-based claiming — full validation deferred',
  // Word search on a server-shuffled grid with a target-word
  // progression; needs grid validation + word-list checks.
  word: 'needs server-side grid + target-word validation — full validation deferred',
  // Card layout must be shuffled server-side and flips matched
  // server-side; needs Worker-side shuffle + flip validation.
  memory: 'needs Worker-side shuffle + flip/match validation — full validation deferred',
  // Edge claiming + box completion + extra-turn chain; rules are
  // simple but the validator is not written yet.
  dots: 'validator not written yet — edge/box rules are simple, deferred to a later pass',
};

/** Backwards-compatible alias for the stub's `VALIDATORS` export. */
export const VALIDATORS: Record<string, GameValidator> = Object.fromEntries(
  [...VALIDATED_GAMES].map((g) => [
    g,
    {
      validate: (gameType: GameType, state: GameState, payload: unknown, color: Color) =>
        validateMove(gameType, state, payload, color),
    } satisfies GameValidator,
  ]),
);

export function hasValidator(gameType: string): boolean {
  return VALIDATED_GAMES.has(gameType);
}

function dispatch(
  gameType: string,
  state: GameState,
  payload: unknown,
  color: Color,
): ValidateResult {
  switch (gameType) {
    case 'reversi':
      return validateReversi(state, payload, color);
    case 'xox':
      return validateXox(state, payload, color);
    case 'connect4':
      return validateConnect4(state, payload, color);
    case 'gomoku':
      return validateGomoku(state, payload, color);
    case 'chess':
      return validateChess(state, payload, color);
    case 'checkers':
      return validateCheckers(state, payload, color);
    case 'go':
      return validateGo(state, payload, color);
    case 'sos':
      return validateSos(state, payload, color);
    default: {
      const reason = UNVALIDATED_GAMES[gameType];
      return {
        error: reason
          ? `No validator for '${gameType}' yet: ${reason}. Use /sync.`
          : `Unknown game type '${gameType}'.`,
      };
    }
  }
}

/**
 * Validate one move and return the new GameState, or `{ error }`.
 *
 * @param gameType NJ Play game_type string, e.g. 'reversi'.
 * @param state    Current GameState (not mutated; a clone is returned).
 * @param payload  Per-game move payload (see conventions above).
 * @param color    The moving player's Color.
 */
export function validateMove(
  gameType: string,
  state: GameState,
  payload: unknown,
  color: Color,
): ValidateResult {
  if (typeof gameType !== 'string' || gameType.length === 0) {
    return { error: 'Missing game type.' };
  }
  if (!state || typeof state !== 'object') {
    return { error: 'Missing room state.' };
  }
  if (state.status !== 'playing') {
    return { error: `Room is not in play (status: ${String(state.status)}).` };
  }
  if (state.turn !== color) {
    return { error: `Not ${color}'s turn.` };
  }

  const result = dispatch(gameType, state, payload, color);
  if ('error' in result) return result;
  // Normalise the finished-game shape for rooms.ts: explicit status,
  // isDraw, and a winnerUid derived the same way rooms.ts does it
  // (players[winner].id || players[winner].uid).
  if (result.state.status === 'finished') {
    return {
      ...result,
      status: 'finished',
      isDraw: result.state.isDraw === true,
      winnerUid: winnerUidOf(result.state, result.state.winner),
    };
  }
  return result;
}

/**
 * Alias of `validateMove` under the name rooms.ts imports. Awaiting a
 * sync result is fine.
 */
export function validate(
  gameType: GameType,
  state: GameState,
  payload: unknown,
  color: Color,
): ValidateResult {
  return validateMove(gameType, state, payload, color);
}
