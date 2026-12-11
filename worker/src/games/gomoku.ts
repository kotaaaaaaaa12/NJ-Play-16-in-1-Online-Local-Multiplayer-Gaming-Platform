// Gomoku validator.
//
// State: `state.gomokuBoard` is `(Color | null)[225]`, row-major,
// 15x15. Board size verified in GomokuBoard.tsx: it falls back to
// `Array(225).fill(null)` and computes rows/cols on a 15 grid — NOT
// the 19x19 of tournament Gomoku.
//
// Payload: `{ idx: number }` — place a stone on empty cell `idx`
// (0-224).
//
// Rules: empty cell only; win = 5 or more of the mover's color in a
// row in any of the 4 directions (horizontal, vertical, both
// diagonals); full board with no win = draw.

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

export const GOMOKU_SIZE = 15;

export function gomokuWinner(board: (Color | null)[], idx: number, color: Color): boolean {
  const size = GOMOKU_SIZE;
  const r = Math.floor(idx / size);
  const c = idx % size;
  const dirs: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (let step = 1; step < 5; step++) {
      const nr = r + dr * step;
      const nc = c + dc * step;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === color) count++;
      else break;
    }
    for (let step = 1; step < 5; step++) {
      const nr = r - dr * step;
      const nc = c - dc * step;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === color) count++;
      else break;
    }
    if (count >= 5) return true;
  }
  return false;
}

export function validateGomoku(state: any, payload: any, color: Color): ValidateResult {
  const board = state?.gomokuBoard;
  if (!Array.isArray(board) || board.length !== 225) {
    return { error: 'Gomoku board is missing or malformed (expected gomokuBoard[225], 15x15).' };
  }
  if (!payload || !isIntegerIndex(payload.idx, 0, 224)) {
    return { error: 'Gomoku move needs { idx: 0-224 }.' };
  }
  const idx = payload.idx as number;
  if (board[idx] !== null) return { error: 'Gomoku cell is already occupied.' };

  const next = cloneState(state);
  const nb: (Color | null)[] = next.gomokuBoard;
  nb[idx] = color;

  if (gomokuWinner(nb, idx, color)) {
    finishGame(next, color, [color], {
      lastAction: `${color.toUpperCase()} got 5-in-a-row and won Gomoku!`,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, color), status: 'finished' };
  }
  if (nb.every((c) => c !== null)) {
    finishGame(next, null, [], {
      drawReason: 'Board full',
      lastAction: 'Gomoku ended in a draw.',
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }

  next.turn = nextTurn(next, color);
  touch(next, `${color.toUpperCase()} placed a stone at ${idx} in Gomoku.`);
  return { state: next };
}
