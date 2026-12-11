// Tic-Tac-Toe (XOX) validator.
//
// State: `state.xoxBoard` is `(string | null)[9]`, row-major 3x3. Cells
// hold the NJ Play Color of the player who claimed them (the client
// writes `gameState.turn` into the cell); `state.xoxXPlayer` records
// which color plays X (the starting player) but the board itself only
// carries colors, so the validator does not need it.
//
// Payload: `{ idx: number }` — claim empty cell `idx` (0-8).
//
// Rules: empty cell only; win = 3 of the mover's color in a row
// (rows, columns, diagonals); full board with no win = draw.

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

export const XOX_WIN_PATTERNS: number[][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function xoxWinner(board: (string | null)[], color: Color): boolean {
  return XOX_WIN_PATTERNS.some(([a, b, c]) =>
    board[a] === color && board[b] === color && board[c] === color,
  );
}

export function validateXox(state: any, payload: any, color: Color): ValidateResult {
  const board = state?.xoxBoard;
  if (!Array.isArray(board) || board.length !== 9) {
    return { error: 'XOX board is missing or malformed (expected xoxBoard[9]).' };
  }
  if (!payload || !isIntegerIndex(payload.idx, 0, 8)) {
    return { error: 'XOX move needs { idx: 0-8 }.' };
  }
  const idx = payload.idx as number;
  if (board[idx] !== null) return { error: 'XOX cell is already taken.' };

  const next = cloneState(state);
  const nb: (string | null)[] = next.xoxBoard;
  nb[idx] = color;

  if (xoxWinner(nb, color)) {
    finishGame(next, color, [color], {
      lastAction: `${color.toUpperCase()} won Tic-Tac-Toe!`,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, color), status: 'finished' };
  }
  if (nb.every((c) => c !== null)) {
    finishGame(next, null, [], {
      drawReason: 'Board full',
      lastAction: 'Tic-Tac-Toe ended in a draw.',
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }

  next.turn = nextTurn(next, color);
  touch(next, `${color.toUpperCase()} claimed cell ${idx} in Tic-Tac-Toe.`);
  return { state: next };
}
