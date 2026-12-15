import { Shogi, Color as ShogiColor } from 'shogi.js';
import type { Kind } from 'shogi.js';

/**
 * Shogi (17th game) — client-side rules wrapper around shogi.js v5.
 * Mirrors src/games/Chess/ChessLogic.ts in shape and naming.
 *
 * Coordinate system (matches shogi.js, 1-based):
 *   x = file 1..9 (USI file digit), y = rank 1..9 (y=1 -> 'a', y=9 -> 'i').
 *   USI square = `${x}${'abcdefghi'[y - 1]}`.
 *   Board index (flat 81, row-major from the top = gote's side):
 *   idx = (y - 1) * 9 + (9 - x). Sente sits at the bottom of the board.
 * shogi.js Color.Black = sente (first player), Color.White = gote.
 */

export const SHOGI_INITIAL_SFEN =
  'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1';

export type ShogiSide = 'sente' | 'gote';
/** SFEN turn token: 'b' = sente to move, 'w' = gote to move. */
export type ShogiTurn = 'b' | 'w';
export type ShogiDropKind = 'P' | 'L' | 'N' | 'S' | 'G' | 'B' | 'R';
export type ShogiRawKind = 'FU' | 'KY' | 'KE' | 'GI' | 'KI' | 'KA' | 'HI';

/** Wire payloads (fixed contract with the server — do not change). */
export type ShogiMovePayload =
  | { from: string; to: string; promote?: boolean }
  | { drop: ShogiDropKind; to: string };

export type ShogiHandCounts = Record<ShogiRawKind, number>;

const RANK_LETTERS = 'abcdefghi';
const DROP_KIND_TO_KIND: Record<ShogiDropKind, ShogiRawKind> = {
  P: 'FU',
  L: 'KY',
  N: 'KE',
  S: 'GI',
  G: 'KI',
  B: 'KA',
  R: 'HI',
};
const KIND_TO_DROP_KIND: Record<ShogiRawKind, ShogiDropKind> = {
  FU: 'P',
  KY: 'L',
  KE: 'N',
  GI: 'S',
  KI: 'G',
  KA: 'B',
  HI: 'R',
};

/** Board index -> shogi.js coords. */
export function shogiIndexToCoords(idx: number): { x: number; y: number } {
  return { x: 9 - (idx % 9), y: Math.floor(idx / 9) + 1 };
}

/** shogi.js coords -> board index. */
export function shogiCoordsToIndex(x: number, y: number): number {
  return (y - 1) * 9 + (9 - x);
}

export function shogiIndexToUsi(idx: number): string {
  const { x, y } = shogiIndexToCoords(idx);
  return `${x}${RANK_LETTERS[y - 1]}`;
}

export function shogiUsiToIndex(usi: string): number | null {
  if (!usi || usi.length < 2) return null;
  const x = parseInt(usi[0], 10);
  const y = RANK_LETTERS.indexOf(usi[1]) + 1;
  if (Number.isNaN(x) || x < 1 || x > 9 || y < 1 || y > 9) return null;
  return shogiCoordsToIndex(x, y);
}

function createShogiFromSfen(sfen: string): Shogi | null {
  try {
    const shogi = new Shogi();
    shogi.initializeFromSFENString(sfen);
    return shogi;
  } catch (e) {
    return null;
  }
}

function sideToColor(side: ShogiSide): ShogiColor {
  return side === 'sente' ? ShogiColor.Black : ShogiColor.White;
}

function colorToSide(color: ShogiColor): ShogiSide {
  return color === ShogiColor.Black ? 'sente' : 'gote';
}

function getSfenMoveCount(sfen: string): number {
  const n = parseInt(sfen.split(' ')[3] || '1', 10);
  return Number.isNaN(n) ? 1 : n;
}

/** Is `y` inside the promotion zone of `color` (the 3 ranks nearest the enemy)? */
function isInPromotionZone(y: number, color: ShogiColor): boolean {
  return color === ShogiColor.Black ? y <= 3 : y >= 7;
}

/**
 * Apply `fn` to a fresh copy of the position and report whether the mover's
 * own king is safe afterwards. shogi.js getMovesFrom/getDropsBy are
 * pseudo-legal (they do not check for leaving the king in check), so every
 * candidate move/drop is filtered through this before it is offered.
 */
function isKingSafeAfter(sfen: string, side: ShogiSide, apply: (s: Shogi) => void): boolean {
  const shogi = createShogiFromSfen(sfen);
  if (!shogi) return false;
  try {
    apply(shogi);
    return !shogi.isCheck(sideToColor(side));
  } catch (e) {
    return false;
  }
}

/** Legal board-move target indices for the piece on `fromIndex` (side to move only). */
export function getShogiValidMoves(fromIndex: number, sfen: string): number[] {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return [];
    const { x, y } = shogiIndexToCoords(fromIndex);
    const piece = shogi.get(x, y);
    if (!piece || piece.color !== shogi.turn) return [];
    const side = colorToSide(piece.color);
    return shogi
      .getMovesFrom(x, y)
      // Capturing the opposing king is never a legal move.
      .filter((m) => shogi.get(m.to.x, m.to.y)?.kind !== 'OU')
      .filter((m) =>
        isKingSafeAfter(sfen, side, (s) => s.move(m.from!.x, m.from!.y, m.to.x, m.to.y, false))
      )
      .map((m) => shogiCoordsToIndex(m.to.x, m.to.y));
  } catch (e) {
    return [];
  }
}

/** Legal drop target indices for a hand piece of kind `dropKind` (side to move only). */
export function getShogiValidDrops(dropKind: ShogiDropKind, sfen: string): number[] {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return [];
    const kind = DROP_KIND_TO_KIND[dropKind];
    const side = colorToSide(shogi.turn);
    return shogi
      .getDropsBy(shogi.turn)
      .filter((m) => m.kind === kind)
      .filter((m) => isKingSafeAfter(sfen, side, (s) => s.drop(m.to.x, m.to.y, kind)))
      .map((m) => shogiCoordsToIndex(m.to.x, m.to.y));
  } catch (e) {
    return [];
  }
}

/** Can this board move promote (promotion is available, not counting forced promotion)? */
export function canShogiPromote(sfen: string, fromIndex: number, toIndex: number): boolean {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return false;
    const from = shogiIndexToCoords(fromIndex);
    const to = shogiIndexToCoords(toIndex);
    const piece = shogi.get(from.x, from.y);
    if (!piece || piece.color !== shogi.turn) return false;
    // Piece.canPromote is a static on the Piece class; replicate via kind set.
    const promotable: Kind[] = ['FU', 'KY', 'KE', 'GI', 'KA', 'HI'];
    if (!promotable.includes(piece.kind)) return false;
    return isInPromotionZone(from.y, piece.color) || isInPromotionZone(to.y, piece.color);
  } catch (e) {
    return false;
  }
}

/** Must this board move promote (dead-end piece: FU/KY to the last rank, KE to the last two)? */
export function mustShogiPromote(sfen: string, fromIndex: number, toIndex: number): boolean {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return false;
    const from = shogiIndexToCoords(fromIndex);
    const to = shogiIndexToCoords(toIndex);
    const piece = shogi.get(from.x, from.y);
    if (!piece || piece.color !== shogi.turn) return false;
    const lastRank = piece.color === ShogiColor.Black ? 1 : 9;
    const lastTwo = piece.color === ShogiColor.Black ? 2 : 8;
    if ((piece.kind === 'FU' || piece.kind === 'KY') && to.y === lastRank) return true;
    if (piece.kind === 'KE' && (to.y === lastRank || to.y === lastTwo)) return true;
    return false;
  } catch (e) {
    return false;
  }
}

export interface ShogiMoveResult {
  newSfen: string;
  isCapture: boolean;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  capturedKind?: ShogiRawKind;
}

function buildMoveResult(
  shogi: Shogi,
  sfen: string,
  moverColor: ShogiColor,
  isCapture: boolean,
  capturedKind?: ShogiRawKind
): ShogiMoveResult {
  const newSfen = shogi.toSFENString(getSfenMoveCount(sfen) + 1);
  const opponent = moverColor === ShogiColor.Black ? ShogiColor.White : ShogiColor.Black;
  const isCheck = shogi.isCheck(opponent);
  const opponentHasMoves = hasAnyShogiLegalMove(newSfen);
  return {
    newSfen,
    isCapture,
    isCheck,
    isCheckmate: isCheck && !opponentHasMoves,
    isStalemate: !isCheck && !opponentHasMoves,
    capturedKind,
  };
}

/** Apply a legal board move locally and return the resulting position (null if illegal). */
export function makeShogiMoveFromSquares(
  sfen: string,
  fromIndex: number,
  toIndex: number,
  promote = false
): ShogiMoveResult | null {
  try {
    const valid = getShogiValidMoves(fromIndex, sfen);
    if (!valid.includes(toIndex)) return null;
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return null;
    const from = shogiIndexToCoords(fromIndex);
    const to = shogiIndexToCoords(toIndex);
    const piece = shogi.get(from.x, from.y);
    if (!piece) return null;
    const target = shogi.get(to.x, to.y);
    const isCapture = target !== null;
    const capturedKind = target ? (target.kind as ShogiRawKind) : undefined;
    const moverColor = piece.color;
    shogi.move(from.x, from.y, to.x, to.y, promote);
    return buildMoveResult(shogi, sfen, moverColor, isCapture, capturedKind);
  } catch (e) {
    return null;
  }
}

/** Apply a legal drop locally and return the resulting position (null if illegal). */
export function makeShogiDropFromSquare(
  sfen: string,
  dropKind: ShogiDropKind,
  toIndex: number
): ShogiMoveResult | null {
  try {
    const valid = getShogiValidDrops(dropKind, sfen);
    if (!valid.includes(toIndex)) return null;
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return null;
    const to = shogiIndexToCoords(toIndex);
    const kind = DROP_KIND_TO_KIND[dropKind];
    const moverColor = shogi.turn;
    shogi.drop(to.x, to.y, kind);
    return buildMoveResult(shogi, sfen, moverColor, false);
  } catch (e) {
    return null;
  }
}

/** Apply a wire payload locally (board move or drop) and return the resulting position. */
export function makeShogiMoveFromPayload(sfen: string, move: ShogiMovePayload): ShogiMoveResult | null {
  if ('drop' in move) {
    const toIndex = shogiUsiToIndex(move.to);
    if (toIndex === null) return null;
    return makeShogiDropFromSquare(sfen, move.drop, toIndex);
  }
  const fromIndex = shogiUsiToIndex(move.from);
  const toIndex = shogiUsiToIndex(move.to);
  if (fromIndex === null || toIndex === null) return null;
  return makeShogiMoveFromSquares(sfen, fromIndex, toIndex, move.promote ?? false);
}

/**
 * Derived board: 81 cells, row-major from the top (gote's side).
 * Each cell is `${side}_${kind}` ('sente_FU', 'gote_RY', ...) or null.
 */
export function getShogiBoardFromSfen(sfen: string): (string | null)[] {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return Array(81).fill(null);
    const board: (string | null)[] = Array(81).fill(null);
    for (let y = 1; y <= 9; y++) {
      for (let x = 1; x <= 9; x++) {
        const piece = shogi.get(x, y);
        if (piece) {
          board[shogiCoordsToIndex(x, y)] = `${colorToSide(piece.color)}_${piece.kind}`;
        }
      }
    }
    return board;
  } catch (e) {
    return Array(81).fill(null);
  }
}

/** Hands (captured pieces) for both sides, as per-kind counts. */
export function getShogiHandsFromSfen(sfen: string): { sente: ShogiHandCounts; gote: ShogiHandCounts } {
  const empty: ShogiHandCounts = { FU: 0, KY: 0, KE: 0, GI: 0, KI: 0, KA: 0, HI: 0 };
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return { sente: { ...empty }, gote: { ...empty } };
    return {
      sente: { ...shogi.getHandsSummary(ShogiColor.Black) },
      gote: { ...shogi.getHandsSummary(ShogiColor.White) },
    };
  } catch (e) {
    return { sente: { ...empty }, gote: { ...empty } };
  }
}

/** 'b' = sente to move, 'w' = gote to move (SFEN turn convention). */
export function getShogiTurnColor(sfen: string): ShogiTurn {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return 'b';
    return shogi.turn === ShogiColor.Black ? 'b' : 'w';
  } catch (e) {
    return 'b';
  }
}

export function getShogiTurnSide(sfen: string): ShogiSide {
  return getShogiTurnColor(sfen) === 'b' ? 'sente' : 'gote';
}

/** Does the side to move have any legal move (board move or drop)? */
export function hasAnyShogiLegalMove(sfen: string): boolean {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return false;
    const side = colorToSide(shogi.turn);
    for (let y = 1; y <= 9; y++) {
      for (let x = 1; x <= 9; x++) {
        const piece = shogi.get(x, y);
        if (!piece || piece.color !== shogi.turn) continue;
        const legal = shogi
          .getMovesFrom(x, y)
          .filter((m) => shogi.get(m.to.x, m.to.y)?.kind !== 'OU')
          .some((m) =>
            isKingSafeAfter(sfen, side, (s) => s.move(m.from!.x, m.from!.y, m.to.x, m.to.y, false))
          );
        if (legal) return true;
      }
    }
    const drops = shogi.getDropsBy(shogi.turn);
    for (const m of drops) {
      if (m.kind && isKingSafeAfter(sfen, side, (s) => s.drop(m.to.x, m.to.y, m.kind!))) return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}

/** Is the side to move in check, and where is their king? */
export function isShogiKingInCheck(sfen: string): {
  inCheck: boolean;
  kingIndex: number | null;
  turnColor: ShogiTurn;
} {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return { inCheck: false, kingIndex: null, turnColor: 'b' };
    const turnColor: ShogiTurn = shogi.turn === ShogiColor.Black ? 'b' : 'w';
    const inCheck = shogi.isCheck(shogi.turn);
    if (!inCheck) return { inCheck: false, kingIndex: null, turnColor };
    const board = getShogiBoardFromSfen(sfen);
    const kingKey = `${colorToSide(shogi.turn)}_OU`;
    const kingIndex = board.indexOf(kingKey);
    return { inCheck: true, kingIndex: kingIndex >= 0 ? kingIndex : null, turnColor };
  } catch (e) {
    return { inCheck: false, kingIndex: null, turnColor: 'b' };
  }
}

/** Game over = the side to move has no legal move (checkmate or stalemate; shogi has no draws). */
export function isShogiGameOver(sfen: string): boolean {
  try {
    return !hasAnyShogiLegalMove(sfen);
  } catch (e) {
    return false;
  }
}

/** Winner when the game is over: the side NOT to move. Null while the game is live. */
export function getShogiWinner(sfen: string): ShogiTurn | null {
  try {
    if (!isShogiGameOver(sfen)) return null;
    return getShogiTurnColor(sfen) === 'b' ? 'w' : 'b';
  } catch (e) {
    return null;
  }
}

/** 'Checkmate' | 'Stalemate' when the game is over, else null. */
export function getShogiEndReason(sfen: string): string | null {
  try {
    if (!isShogiGameOver(sfen)) return null;
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return null;
    return shogi.isCheck(shogi.turn) ? 'Checkmate' : 'Stalemate';
  } catch (e) {
    return null;
  }
}

/** A random legal move (board move or drop) for the side to move, as a wire payload. */
export function getRandomShogiMove(sfen: string): ShogiMovePayload | null {
  try {
    const shogi = createShogiFromSfen(sfen);
    if (!shogi) return null;
    const side = colorToSide(shogi.turn);
    const candidates: ShogiMovePayload[] = [];
    for (let y = 1; y <= 9; y++) {
      for (let x = 1; x <= 9; x++) {
        const piece = shogi.get(x, y);
        if (!piece || piece.color !== shogi.turn) continue;
        const fromIndex = shogiCoordsToIndex(x, y);
        for (const toIndex of getShogiValidMoves(fromIndex, sfen)) {
          if (canShogiPromote(sfen, fromIndex, toIndex)) {
            if (mustShogiPromote(sfen, fromIndex, toIndex)) {
              candidates.push({ from: shogiIndexToUsi(fromIndex), to: shogiIndexToUsi(toIndex), promote: true });
            } else {
              candidates.push({ from: shogiIndexToUsi(fromIndex), to: shogiIndexToUsi(toIndex), promote: true });
              candidates.push({ from: shogiIndexToUsi(fromIndex), to: shogiIndexToUsi(toIndex) });
            }
          } else {
            candidates.push({ from: shogiIndexToUsi(fromIndex), to: shogiIndexToUsi(toIndex) });
          }
        }
      }
    }
    const handKinds: ShogiDropKind[] = ['P', 'L', 'N', 'S', 'G', 'B', 'R'];
    for (const dk of handKinds) {
      for (const toIndex of getShogiValidDrops(dk, sfen)) {
        candidates.push({ drop: dk, to: shogiIndexToUsi(toIndex) });
      }
    }
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  } catch (e) {
    return null;
  }
}

export { KIND_TO_DROP_KIND };
