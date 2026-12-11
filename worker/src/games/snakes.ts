// Snakes & Ladders validator — port of the snakes branch of `moveToken`
// (src/services/network.ts:504-595). The snakes/ladders table is the
// Worker's own `SNAKES_LADDERS` (worker/src/state.ts, identical values).
//
// Payload: `{ tokenId: number }` (0-3) or `{ pass: true }` (shared pass
// handling lives in tokenDice.ts).
//
// Rules (client is the spec):
// - A move needs `hasRolled === true`; the dice is the server /dice value.
// - From the yard (-1) the token lands on `dice` (NOT 0); otherwise it
//   advances `dice` squares. Landing past 100 is rejected — exactly 100
//   finishes that color.
// - Landing on a ladder/snake mouth jumps immediately (ladders 4→14,
//   9→31, 20→38, 28→84, 40→59, 51→67, 63→81, 71→91; snakes 17→7,
//   54→34, 62→19, 64→60, 87→24, 93→73, 95→75, 99→78).
// - Extra turn on a 6 ONLY when the moved token was in the yard
//   (`oldStep === -1`) or `snakeRollAfterSix` is true — plus an extra
//   turn on finishing (though a finished color's turn then passes to the
//   next player). No capture, no home-run, no looping.
// - Reaching 100 puts the color in `winners`; the game ends when
//   `winners.length >= max(1, totalPlayers - 1)`, `winner = winners[0]`.
// - `consecutiveSixes` is NEVER incremented here (see tokenDice.ts
//   header): an extra turn keeps it, a turn pass resets it to 0. The
//   client snakes commit +1s on an extra turn (network.ts:590) —
//   combined with /dice's own +1 that double-counts, so it is NOT copied.
// - `hasRolled` is false after every move, including extra turns.
//
// Notes on mirrored client behaviour:
// - Any `tokenId` 0-3 may move (the client puts no token restriction on
//   the snakes branch); only token 0 starts on the board (square 1 for
//   the host, yard for joiners — see state.ts `initialTokens`).
// - `hasPossibleMoves` (used for pass legality) consults ONLY
//   `tokens[0]` — a pass can therefore be legal while a yard token
//   1-3 could still move. Mirrored as-is; server and the client's
//   auto-pass effect agree because they use the same function.

import {
  cloneState,
  finishGame,
  isIntegerIndex,
  nextTurn,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';
import { SNAKES_LADDERS } from '../state';
import {
  applyTokenPass,
  checkTokenMoveReady,
  checkTokens,
  finishThreshold,
} from './tokenDice';

export { SNAKES_LADDERS };

export function validateSnakes(state: any, payload: any, color: Color): ValidateResult {
  // Pass payloads are handled by the shared token flow.
  const passResult = applyTokenPass(state, payload, color);
  if (passResult !== null) return passResult;

  if (!payload || typeof payload !== 'object' || !isIntegerIndex(payload.tokenId, 0, 3)) {
    return { error: 'Snakes move needs { tokenId: 0-3 } or { pass: true }.' };
  }
  const tokenId = payload.tokenId as number;

  const tokensErr = checkTokens(state, color);
  if (tokensErr) return tokensErr;

  const ready = checkTokenMoveReady(state, color);
  if ('error' in ready) return ready;
  const dice = ready.dice;

  const currentTokens: number[] = state.tokens[color];
  const oldStep = currentTokens[tokenId] ?? -1;
  let newStep = oldStep === -1 ? dice : oldStep + dice;
  if (newStep > 100) {
    return { error: 'move would go past 100 — exact roll needed.' };
  }

  let extraActionMsg = '';
  if (SNAKES_LADDERS[newStep]) {
    const stepped = SNAKES_LADDERS[newStep];
    if (stepped > newStep) {
      extraActionMsg = ` and climbed a ladder to ${stepped}!`;
    } else {
      extraActionMsg = ` and was swallowed by a snake down to ${stepped}!`;
    }
    newStep = stepped;
  }

  const next = cloneState(state);
  const tokens: Record<Color, number[]> = next.tokens;
  tokens[color] = [...currentTokens];
  tokens[color][tokenId] = newStep;

  // Check if finished (reached 100)
  const activeColorFinished = newStep === 100;
  const updatedWinners: Color[] = [...(state.winners || [])];
  if (activeColorFinished && !updatedWinners.includes(color)) {
    updatedWinners.push(color);
  }

  let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
  let finalWinner: Color | null = state.winner ?? null;

  if (updatedWinners.length >= finishThreshold(state)) {
    gameStatus = 'finished';
    finalWinner = updatedWinners[0] || color;
  }

  const isSnakeSixExtra = oldStep === -1 || !!state.snakeRollAfterSix;
  const extraTurnAwarded = (dice === 6 ? isSnakeSixExtra : false) || activeColorFinished;
  let nextTurnColor: Color;
  if (activeColorFinished) {
    nextTurnColor = nextTurn(next, color, updatedWinners);
  } else {
    nextTurnColor = extraTurnAwarded ? color : nextTurn(next, color, updatedWinners);
  }

  const extraTurnText = extraTurnAwarded && !activeColorFinished ? ' (Gained extra turn!)' : '';

  next.tokens = tokens;
  next.turn = nextTurnColor;
  next.hasRolled = false;
  next.winner = finalWinner;
  next.winners = updatedWinners;
  next.status = gameStatus;
  // NEVER +1: keep the streak on an extra turn, reset it on a pass.
  // (The client +1s here — network.ts:590 — which double-counts with
  // /dice; see tokenDice.ts header.)
  next.consecutiveSixes = extraTurnAwarded && !activeColorFinished ? state.consecutiveSixes || 0 : 0;

  const lastAction = `${color.toUpperCase()} rolled a ${dice} and moved to ${newStep}${extraActionMsg}${extraTurnText}`;
  if (gameStatus === 'finished') {
    finishGame(next, finalWinner, updatedWinners, { lastAction });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, finalWinner), status: 'finished' };
  }
  touch(next, lastAction);
  return { state: next };
}
