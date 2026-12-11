// Checkers validator — adapted from NJ Play's CheckersLogic.ts,
// which is pure (it only imports the `Color` type) and is copied here
// in adapted form so the Worker has no dependency on frontend files.
//
// State: `state.checkersBoard` is `(string | null)[64]`, row-major 8x8.
// Cells hold '<color>_p' (man) or '<color>_k' (king), e.g. 'red_p'.
// Initial layout (useMainGameLogic.tsx / network.ts): on dark squares
// ((r+c) % 2 === 1), rows 0-2 hold the TOP color's men and rows 5-7
// hold the BOTTOM color's men. Bottom = first active color in
// red/green/yellow/blue order, top = second (same convention as
// Chess). Bottom pieces move "up" (row decreases), top pieces move
// "down" (row increases). A man reaching the far rank promotes:
// bottom promotes on row 0, top on row 7.
//
// Payload: `{ from: number, to: number }` — board indices 0-63.
//
// Rules (matching the NJ Play client exactly):
// - The piece at `from` must belong to the mover; `to` must be one of
//   the valid moves from CheckersLogic (one diagonal step onto an
//   empty square, or a jump over an adjacent opponent piece onto the
//   empty square beyond it).
// - One jump per move; the turn then passes. NO mandatory capture and
//   NO multi-jump chains: the client offers plain steps even when a
//   jump exists and never continues a jump chain within one move.
//   This deliberately differs from tournament checkers rules —
//   changing it would reject moves the client itself produces.
// - Win: the opponent has zero pieces left. Additionally (not in the
//   client, which only counts pieces) the opponent having no legal
//   moves also loses — otherwise a blocked player could stall the
//   game forever, since the client has no pass for Checkers.

import {
  activeColors,
  bottomColor,
  cloneState,
  finishGame,
  isIntegerIndex,
  nextTurn,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';

type CheckersBoard = (string | null)[];

function pieceColor(piece: string): Color {
  return piece.split('_')[0] as Color;
}

function isKing(piece: string): boolean {
  return piece.split('_')[1] === 'k';
}

/**
 * Valid destinations for the piece at `fromIndex`, verbatim logic from
 * CheckersLogic.getCheckersValidMoves.
 */
export function checkersValidMoves(fromIndex: number, board: CheckersBoard, bottom: Color): number[] {
  const pieceStr = board[fromIndex];
  if (!pieceStr) return [];

  const color = pieceColor(pieceStr);
  const king = isKing(pieceStr);
  const fromRow = Math.floor(fromIndex / 8);
  const fromCol = fromIndex % 8;

  const directions: [number, number][] = [];
  if (color === bottom || king) directions.push([-1, -1], [-1, 1]);
  if (color !== bottom || king) directions.push([1, -1], [1, 1]);

  const validMoves: number[] = [];
  for (const [dr, dc] of directions) {
    const nextRow = fromRow + dr;
    const nextCol = fromCol + dc;
    if (nextRow >= 0 && nextRow < 8 && nextCol >= 0 && nextCol < 8) {
      const targetIdx = nextRow * 8 + nextCol;
      if (board[targetIdx] === null) validMoves.push(targetIdx);
    }
    const jumpRow = fromRow + 2 * dr;
    const jumpCol = fromCol + 2 * dc;
    if (jumpRow >= 0 && jumpRow < 8 && jumpCol >= 0 && jumpCol < 8) {
      const targetIdx = jumpRow * 8 + jumpCol;
      const midIdx = (fromRow + dr) * 8 + (fromCol + dc);
      const midPiece = board[midIdx];
      if (midPiece !== null && board[targetIdx] === null && pieceColor(midPiece) !== color) {
        validMoves.push(targetIdx);
      }
    }
  }
  return validMoves;
}

/** All legal moves for `color` across the whole board. */
export function checkersAnyLegalMove(board: CheckersBoard, color: Color, bottom: Color): boolean {
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (piece && pieceColor(piece) === color && checkersValidMoves(i, board, bottom).length > 0) {
      return true;
    }
  }
  return false;
}

export function validateCheckers(state: any, payload: any, color: Color): ValidateResult {
  const board = state?.checkersBoard;
  if (!Array.isArray(board) || board.length !== 64) {
    return { error: 'Checkers board is missing or malformed (expected checkersBoard[64]).' };
  }
  if (!payload || !isIntegerIndex(payload.from, 0, 63) || !isIntegerIndex(payload.to, 0, 63)) {
    return { error: 'Checkers move needs { from: 0-63, to: 0-63 }.' };
  }
  const { from, to } = payload as { from: number; to: number };
  const piece = board[from] as string | null;
  if (!piece) return { error: 'Checkers: no piece on the from-square.' };
  if (pieceColor(piece) !== color) return { error: 'Checkers: that piece is not yours.' };

  const bottom = bottomColor(state);
  const validMoves = checkersValidMoves(from, board, bottom);
  if (!validMoves.includes(to)) {
    return { error: 'Illegal Checkers move.' };
  }

  const next = cloneState(state);
  const nb: CheckersBoard = next.checkersBoard;

  const isJump = Math.abs(from - to) > 13;
  nb[to] = piece;
  nb[from] = null;

  // King promotion on reaching the far rank.
  const toRow = Math.floor(to / 8);
  const actives = activeColors(state);
  const isTopPlayer = color === (actives[1] ?? 'blue');
  if ((isTopPlayer && toRow === 7) || (!isTopPlayer && toRow === 0)) {
    if (!isKing(nb[to] as string)) nb[to] = `${color}_k`;
  }

  // Capture: remove the jumped piece (midpoint index).
  if (isJump) {
    const captureIdx = from + Math.floor((to - from) / 2);
    nb[captureIdx] = null;
  }

  const opponent = actives.find((c) => c !== color);
  if (opponent) {
    let opPieces = 0;
    for (const cell of nb) {
      if (cell && pieceColor(cell) === opponent) opPieces++;
    }
    const opHasMoves = opPieces > 0 && checkersAnyLegalMove(nb, opponent, bottom);
    if (opPieces === 0 || !opHasMoves) {
      const reason = opPieces === 0 ? 'captured all opponent pieces' : 'opponent has no legal moves';
      finishGame(next, color, [color], {
        lastAction: `${color.toUpperCase()} won Checkers (${reason})!`,
      });
      touch(next, next.lastAction);
      return { state: next, winnerUid: winnerUidOf(next, color), status: 'finished' };
    }
  }

  next.turn = nextTurn(next, color);
  touch(next, `${color.toUpperCase()} moved a checker ${from} -> ${to}${isJump ? ' (capture)' : ''}.`);
  return { state: next };
}
