// Connect 4 validator.
//
// State: `state.connect4Board` is `(string | null)[42]`, row-major,
// 6 rows x 7 columns, row 0 = TOP row (matches Connect4Board.tsx and
// the `checkConnect4Win` helper in ChessLogic.ts). Cells hold the NJ
// Play Color of the player who owns the chip.
//
// Payload: `{ col: number }` — drop a chip into column `col` (0-6).
// The chip lands on the lowest empty row of that column.
//
// Rules: column must not be full; win = 4 of the mover's color in a
// row horizontally, vertically, or diagonally; full board = draw.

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

export const CONNECT4_ROWS = 6;
export const CONNECT4_COLS = 7;

export function connect4Winner(board: (string | null)[], color: Color): boolean {
  const at = (r: number, c: number) => board[r * CONNECT4_COLS + c];
  // Horizontal
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      if (at(r, c) === color && at(r, c + 1) === color && at(r, c + 2) === color && at(r, c + 3) === color) return true;
    }
  }
  // Vertical
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 7; c++) {
      if (at(r, c) === color && at(r + 1, c) === color && at(r + 2, c) === color && at(r + 3, c) === color) return true;
    }
  }
  // Diagonal down-right
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      if (at(r, c) === color && at(r + 1, c + 1) === color && at(r + 2, c + 2) === color && at(r + 3, c + 3) === color) return true;
    }
  }
  // Diagonal up-right
  for (let r = 3; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      if (at(r, c) === color && at(r - 1, c + 1) === color && at(r - 2, c + 2) === color && at(r - 3, c + 3) === color) return true;
    }
  }
  return false;
}

export function validateConnect4(state: any, payload: any, color: Color): ValidateResult {
  const board = state?.connect4Board;
  if (!Array.isArray(board) || board.length !== 42) {
    return { error: 'Connect 4 board is missing or malformed (expected connect4Board[42]).' };
  }
  if (!payload || !isIntegerIndex(payload.col, 0, 6)) {
    return { error: 'Connect 4 move needs { col: 0-6 }.' };
  }
  const col = payload.col as number;

  let targetRow = -1;
  for (let r = 5; r >= 0; r--) {
    if (board[r * 7 + col] === null) {
      targetRow = r;
      break;
    }
  }
  if (targetRow === -1) return { error: 'Connect 4 column is full.' };

  const next = cloneState(state);
  const nb: (string | null)[] = next.connect4Board;
  const targetIndex = targetRow * 7 + col;
  nb[targetIndex] = color;

  if (connect4Winner(nb, color)) {
    finishGame(next, color, [color], {
      lastAction: `${color.toUpperCase()} got 4-in-a-row and won Connect 4!`,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, color), status: 'finished' };
  }
  if (nb.every((c) => c !== null)) {
    finishGame(next, null, [], {
      drawReason: 'Board full',
      lastAction: 'Connect 4 ended in a draw.',
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }

  next.turn = nextTurn(next, color);
  touch(next, `${color.toUpperCase()} dropped a chip in column ${col + 1}.`);
  return { state: next };
}
