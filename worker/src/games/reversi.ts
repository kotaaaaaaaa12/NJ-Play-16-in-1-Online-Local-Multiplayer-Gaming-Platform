// Reversi (Othello) validator.
//
// State: `state.reversiBoard` is `(Color | null)[64]`, row-major, 8x8.
// Initial layout (NJ Play, plan §6): b[27] = bottom/first color,
// b[28] = top/second color, b[35] = top, b[36] = bottom. In a red/blue
// room bottom = red, top = blue, i.e. b[27]='red', b[28]='blue',
// b[35]='blue', b[36]='red'. Red (bottom) moves first.
//
// Payloads:
// - `{ idx: number }` — place a disc on empty cell `idx` (0-63).
// - `{ pass: true }` — pass. Only legal when the player has zero legal
//   moves; passing while a legal move exists is an error.
//
// Rules (as specified for the D1 port):
// - A move is legal iff the cell is empty and flips >= 1 opponent disc
//   in any of the 8 directions (a run of >= 1 opponent discs terminated
//   by one of the mover's own discs).
// - After a move, if the opponent has no legal move the turn stays with
//   (or returns to) the mover; if neither player has a legal move the
//   game ends. The game also ends when the board is full or when one
//   side has zero discs left.
// - Winner = more discs. Equal counts = draw (winner null).
//
// DEVIATION from the NJ Play client: the client's offline Reversi
// handler has no pass at all and ends the game only when the board is
// full or one side has zero discs — it never checks "no legal moves".
// The validator implements the pass / no-move end rules above (per the
// D1 task spec), so the frontend needs a Pass button for Reversi rooms
// or a player with no moves would be stuck. A pass is only ever legal
// when no move exists, so a client that never offers a pass can still
// never produce an illegal state — it just cannot finish such a game
// without the server-side pass.

import {
  activeColors,
  cloneState,
  finishGame,
  isIntegerIndex,
  opponentColor,
  rankGroupsFromScores,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';

export type ReversiBoard = (Color | null)[];

const DIRS: [number, number][] = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

/** All discs that placing `color` at `idx` would flip (empty if illegal). */
export function reversiFlips(board: ReversiBoard, idx: number, color: Color, opponent: Color): number[] {
  const flips: number[] = [];
  if (board[idx] !== null) return flips;
  const r = Math.floor(idx / 8);
  const c = idx % 8;
  for (const [dr, dc] of DIRS) {
    const line: number[] = [];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const nidx = nr * 8 + nc;
      if (board[nidx] === opponent) {
        line.push(nidx);
      } else if (board[nidx] === color) {
        if (line.length > 0) flips.push(...line);
        break;
      } else {
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return flips;
}

/** All legal move indices for `color` on this board. */
export function reversiLegalMoves(board: ReversiBoard, color: Color, opponent: Color): number[] {
  const moves: number[] = [];
  for (let i = 0; i < 64; i++) {
    if (board[i] === null && reversiFlips(board, i, color, opponent).length > 0) {
      moves.push(i);
    }
  }
  return moves;
}

function countDiscs(board: ReversiBoard, color: Color): number {
  let n = 0;
  for (const cell of board) if (cell === color) n++;
  return n;
}

/** Decide the end of game after a board change; mutates the cloned state. */
function maybeEndGame(
  state: any,
  board: ReversiBoard,
  mover: Color,
  opponent: Color,
): { ended: boolean; winner: Color | null } {
  const empty = board.filter((c) => c === null).length;
  const myCount = countDiscs(board, mover);
  const opCount = countDiscs(board, opponent);
  const moverMoves = reversiLegalMoves(board, mover, opponent);
  const oppMoves = reversiLegalMoves(board, opponent, mover);

  const ended =
    empty === 0 || myCount === 0 || opCount === 0 ||
    (moverMoves.length === 0 && oppMoves.length === 0);
  if (!ended) return { ended: false, winner: null };

  let winner: Color | null = null;
  if (myCount > opCount) winner = mover;
  else if (opCount > myCount) winner = opponent;

  const actives = activeColors(state);
  const winners: Color[] = winner ? [winner, ...actives.filter((c) => c !== winner)] : [...actives];
  // v1.4.26: disc-count groups (a tie is all-tied in 2P = draw refund,
  // same as before; rankGroups just makes it explicit for rewards).
  const discScores: Record<string, number> = {};
  for (const c of actives) discScores[c] = countDiscs(board, c);
  finishGame(state, winner, winners, {
    rankGroups: rankGroupsFromScores(actives, discScores),
    lastAction:
      winner === null
        ? `Reversi ended in a draw (${myCount}-${opCount}).`
        : `Reversi over! ${winner.toUpperCase()} wins ${Math.max(myCount, opCount)}-${Math.min(myCount, opCount)}.`,
  });
  return { ended: true, winner };
}

export function validateReversi(state: any, payload: any, color: Color): ValidateResult {
  const board = state?.reversiBoard;
  if (!Array.isArray(board) || board.length !== 64) {
    return { error: 'Reversi board is missing or malformed (expected reversiBoard[64]).' };
  }
  const opponent = opponentColor(state, color);
  if (!opponent) return { error: 'Reversi needs two players.' };

  const next = cloneState(state);
  const nb: ReversiBoard = next.reversiBoard;

  // ---- Pass ----
  if (payload && payload.pass === true) {
    if (reversiLegalMoves(board, color, opponent).length > 0) {
      return { error: 'Cannot pass while a legal Reversi move exists.' };
    }
    if (reversiLegalMoves(board, opponent, color).length === 0) {
      // Neither player can move: the game ends on the pass.
      const end = maybeEndGame(next, nb, color, opponent);
      touch(next, next.lastAction ?? 'Reversi: both players have no moves — game over.');
      return { state: next, winnerUid: winnerUidOf(next, end.winner), status: 'finished' };
    }
    next.turn = opponent;
    touch(next, `${color.toUpperCase()} passed in Reversi.`);
    return { state: next };
  }

  // ---- Placement ----
  if (!payload || !isIntegerIndex(payload.idx, 0, 63)) {
    return { error: 'Reversi move needs { idx: 0-63 } or { pass: true }.' };
  }
  const idx = payload.idx as number;
  if (board[idx] !== null) return { error: 'Reversi cell is already occupied.' };
  const flips = reversiFlips(board, idx, color, opponent);
  if (flips.length === 0) {
    return { error: 'Illegal Reversi move: it flips no discs.' };
  }

  nb[idx] = color;
  for (const f of flips) nb[f] = color;

  const end = maybeEndGame(next, nb, color, opponent);
  if (end.ended) {
    touch(next, next.lastAction ?? 'Reversi over.');
    return { state: next, winnerUid: winnerUidOf(next, end.winner), status: 'finished' };
  }

  // Opponent has no move: the turn stays with the mover (they play
  // again). Otherwise it passes to the opponent.
  next.turn = reversiLegalMoves(nb, opponent, color).length > 0 ? opponent : color;
  touch(next, `${color.toUpperCase()} placed a disc at ${idx} in Reversi (flipped ${flips.length}).`);
  return { state: next };
}
