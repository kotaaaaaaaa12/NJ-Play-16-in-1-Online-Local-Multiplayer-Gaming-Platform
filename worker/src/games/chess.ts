// Chess validator — uses the `chess.js` package (already a dependency
// of the NJ Play frontend; the Worker agent must add `chess.js` to
// worker/package.json — chess.js is pure JS with no DOM/Node deps, so
// it bundles fine for Cloudflare Workers).
//
// State: `state.chessFen` is the full FEN string. Initial FEN used by
// NJ Play (services/network.ts):
//   'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
//
// COLOR MAPPING (verified in ChessBoard.tsx):
//   bottomColor = first active color in red/green/yellow/blue order
//               = WHITE (moves first, sits at the bottom of the board)
//   topColor    = second active color = BLACK
// In a red/blue room: red = white, blue = black.
//
// Payload: `{ from: string, to: string, promotion?: string }`, e.g.
// `{ from: 'e2', to: 'e4' }`. `promotion` is one of 'q' | 'r' | 'b' |
// 'n' and defaults to 'q' when a pawn reaches the last rank (mirrors
// ChessLogic.makeChessMoveFromIndices, which defaults to queen).
//
// Rules: the move must be legal per chess.js (including castling,
// en passant, check rules). After the move:
// - checkmate -> mover wins (winReason 'Checkmate'),
// - stalemate / 50-move / threefold repetition / insufficient
//   material -> draw (drawReason set accordingly),
// - otherwise the turn alternates white <-> black, mapped back to the
//   NJ Play colors. The FEN's own turn field is authoritative for the
//   chess side; the validator cross-checks it against `state.turn`
//   via the color mapping and rejects a mismatch.
//
// `state.chessBoard` (the derived 64-cell display array) is NOT
// maintained here — the client derives it from the FEN with
// `getChessBoardFromFen`, so keeping it would only risk drift.

import { Chess } from 'chess.js';
import {
  bottomColor,
  cloneState,
  finishGame,
  nextTurn,
  topColor,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';

export const CHESS_START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Position key for threefold repetition: FEN fields 1-4 (board,
    turn, castling, en passant). Halfmove/fullmove clocks are
    excluded — they do not define the position. */
export function chessPositionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

const SQUARE_RE = /^[a-h][1-8]$/;
const PROMOTIONS = new Set(['q', 'r', 'b', 'n']);

/** NJ Play Color -> chess.js side, per the mapping above. */
export function chessSideOf(state: any, color: Color): 'w' | 'b' {
  return color === bottomColor(state) ? 'w' : 'b';
}

/** chess.js side -> NJ Play Color. */
export function colorOfChessSide(state: any, side: 'w' | 'b'): Color {
  return side === 'w' ? bottomColor(state) : topColor(state);
}

export function validateChess(state: any, payload: any, color: Color): ValidateResult {
  const fen = state?.chessFen;
  if (typeof fen !== 'string' || fen.length === 0) {
    return { error: 'Chess FEN is missing (expected chessFen).' };
  }
  if (
    !payload ||
    typeof payload.from !== 'string' ||
    typeof payload.to !== 'string' ||
    !SQUARE_RE.test(payload.from) ||
    !SQUARE_RE.test(payload.to)
  ) {
    return { error: "Chess move needs { from: 'e2', to: 'e4', promotion?: 'q'|'r'|'b'|'n' }." };
  }
  if (payload.promotion !== undefined && !PROMOTIONS.has(payload.promotion)) {
    return { error: "Chess promotion must be one of 'q', 'r', 'b', 'n'." };
  }

  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return { error: 'Chess FEN is invalid.' };
  }

  // The FEN turn must agree with the NJ Play color mapping.
  const expectedSide = chessSideOf(state, color);
  if (chess.turn() !== expectedSide) {
    return { error: `Chess turn mismatch: FEN says ${chess.turn() === 'w' ? 'white' : 'black'} to move.` };
  }

  // Default to queen promotion when a pawn reaches the last rank,
  // exactly like ChessLogic.makeChessMoveFromIndices.
  let promotion: 'q' | 'r' | 'b' | 'n' | undefined;
  try {
    const piece = chess.get(payload.from as any);
    const toRank = payload.to[1];
    if (piece?.type === 'p' && ((piece.color === 'w' && toRank === '8') || (piece.color === 'b' && toRank === '1'))) {
      promotion = (payload.promotion as 'q' | 'r' | 'b' | 'n') || 'q';
    } else if (payload.promotion) {
      promotion = payload.promotion as 'q' | 'r' | 'b' | 'n';
    }
  } catch {
    return { error: 'Invalid chess square.' };
  }

  let move;
  try {
    move = chess.move({ from: payload.from, to: payload.to, promotion });
  } catch {
    return { error: `Illegal chess move ${payload.from}-${payload.to}.` };
  }
  if (!move) return { error: `Illegal chess move ${payload.from}-${payload.to}.` };

  const next = cloneState(state);
  next.chessFen = chess.fen();

  // Threefold repetition: chess.js tracks repetitions in its own
  // move history, which is empty when constructed from a bare FEN,
  // so `chess.isThreefoldRepetition()` can never fire here. Count
  // from the server-side history instead (seeded at start; rooms
  // created before v1.4.13 backfill with the pre-move position).
  const history: string[] = Array.isArray(state.chessPositionHistory)
    ? [...state.chessPositionHistory]
    : [chessPositionKey(fen)];
  const newKey = chessPositionKey(chess.fen());
  history.push(newKey);
  next.chessPositionHistory = history;
  const threefold =
    history.filter((k) => k === newKey).length >= 3 ||
    chess.isThreefoldRepetition();

  const endReason = chess.isCheckmate()
    ? 'Checkmate'
    : chess.isStalemate()
      ? 'Stalemate'
      : threefold
        ? 'Threefold Repetition'
        : chess.isInsufficientMaterial()
          ? 'Insufficient Material'
          : chess.isDraw()
            ? '50-Move Rule'
            : null;

  if (chess.isCheckmate()) {
    // The side to move after the mate lost; the mover won.
    finishGame(next, color, [color], {
      winReason: 'Checkmate',
      lastAction: `${color.toUpperCase()} checkmated the opponent and won Chess!`,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, color), status: 'finished' };
  }
  if (endReason) {
    finishGame(next, null, [], {
      drawReason: endReason,
      lastAction: `Chess ended in a draw (${endReason}).`,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }

  // Sanity: the FEN's next side must be the other NJ Play color.
  const nextColor = colorOfChessSide(next, chess.turn());
  next.turn = nextColor === color ? nextTurn(next, color) : nextColor;
  const suffix = chess.inCheck() ? ' (CHECK!)' : '';
  touch(next, `${color.toUpperCase()} played ${move.san} in Chess${suffix}.`);
  return { state: next };
}
