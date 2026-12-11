// Shogi validator — uses the `shogi.js` package (na2hiro/Kifu-for-JS
// monorepo, MIT, v5.4.1), the shogi equivalent of chess.js: pure JS with
// no DOM/Node deps, so it bundles fine for Cloudflare Workers.
//
// State: `state.shogiSfen` is the full SFEN string. Initial SFEN:
//   'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1'
// `state.shogiHistory` is the list of position keys seen so far (SFEN
// fields 1-3: board + turn + hands, move count excluded), used for the
// sennichite (repetition) rule. Both are set by buildInitialState /
// buildStartState in worker/src/state.ts.
//
// COLOR MAPPING (same as chess — bottomColor moves first):
//   bottomColor = first active color in red/green/yellow/blue order
//               = SENTE (Black, SFEN 'b', moves first)
//   topColor    = second active color = GOTE (White, SFEN 'w')
// In a red/blue room: red = sente, blue = gote.
//
// Payloads:
//   board move: `{ from: '7g', to: '7f', promote?: true }` — from/to are
//     USI squares (file digit 1-9 + rank letter a-i; 'a' is gote's back
//     rank, 'i' is sente's back rank). `promote` is a boolean, only
//     move can promote.
//   drop: `{ drop: 'P', to: '5e' }` — drop is one of 'P','L','N','S','G',
//     'B','R' (unpromoted piece type), to is the target square.
//
// Rules (what shogi.js does and does NOT do — verified against the
// installed 5.4.1 source, cjs/shogi.js + cjs/Serialization.js):
// - shogi.js DOES enforce: turn, piece movement (getMovesFrom),
//   captures, hands, nifu (二歩) and dead-end drops (getDropsBy),
//   forced promotion when a piece would otherwise have no moves.
//   move()/drop() throw on violations.
// - shogi.js does NOT enforce, so this validator adds them:
//   * promotion zone: move() promotes whenever promote=true, even
//     outside the zone — rejected here unless the piece can promote
//     and from/to is in the promotion zone (3 ranks nearest the enemy).
//   * leaving your own king in check (王手放置): move() allows it —
//     rejected here by re-checking isCheck(mover) after the move.
//   * checkmate: no API — detected here by enumerating the side to
//     move's pseudo-legal moves (getMovesFrom + getDropsBy, both
//     promotion variants) and testing each on a trial position for
//     own-king safety. No king-safe move + in check = checkmate;
//     no king-safe move + NOT in check = also a loss for the side to
//     move (shogi has no stalemate draw), reported as 'No Legal Moves'.
//   * pawn-drop checkmate (打ち歩詰め): getDropsBy allows it — rejected
//     here when a pawn drop leaves the opponent checkmated.
//   * repetition (千日手): no API and no history in the library —
//     tracked here via state.shogiHistory; the 4th occurrence of the
//     same position (board + turn + hands) is a draw.
// - Deliberately NOT covered: perpetual check (連続王手の千日手) is a
//   loss for the checking side under real rules, but distinguishing it
//   requires tracking which side gave check on each occurrence; the
//   4-fold repetition here is always a draw. See report.
//
// USI -> shogi.js coordinates: shogi.js board[x-1][y-1] with x = file
// (1-9) and y = rank number ('a' = 1, 'i' = 9). Rank 'a' is gote's
// back rank, rank 'i' is sente's back rank. Sente moves toward
// decreasing y, gote toward increasing y.
// (Verified by probe on the installed 5.4.1: get(5,1) is the gote
// king, get(5,9) the sente king, get(7,7) a sente pawn, in the
// initial position.)
//
// `state.shogiSfen` is the only board state kept — no derived board
// array is maintained here; the client derives its display from the
// SFEN, as with chess.

import { Color as ShogiColor, Piece, Shogi } from 'shogi.js';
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

export const SHOGI_START_SFEN =
  'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1';

/** Position key for repetition: SFEN fields 1-3 (board, turn, hands). */
export function shogiPositionKey(sfen: string): string {
  return sfen.split(' ').slice(0, 3).join(' ');
}

const SQUARE_RE = /^[1-9][a-i]$/;

/** USI drop letter -> shogi.js Kind (unpromoted piece type). */
const DROP_KINDS: Record<string, 'FU' | 'KY' | 'KE' | 'GI' | 'KI' | 'KA' | 'HI'> = {
  P: 'FU',
  L: 'KY',
  N: 'KE',
  S: 'GI',
  G: 'KI',
  B: 'KA',
  R: 'HI',
};
const DROP_PIECES = new Set(Object.keys(DROP_KINDS));

/** USI square ('7g') -> shogi.js coordinates (x = file, y = rank number, 'a' = 1). */
function usiToXY(square: string): { x: number; y: number } {
  return { x: Number(square[0]), y: square.charCodeAt(1) - 96 };
}

/** Is rank y (shogi.js coords) inside `color`'s promotion zone? */
function inPromotionZone(color: ShogiColor, y: number): boolean {
  // Sente's zone is the 3 ranks nearest gote (y 1-3); gote's is y 7-9.
  return color === ShogiColor.Black ? y <= 3 : y >= 7;
}

/** NJ Play Color -> shogi.js side, per the mapping above. */
export function shogiSideOf(state: any, color: Color): ShogiColor {
  return color === bottomColor(state) ? ShogiColor.Black : ShogiColor.White;
}

/** shogi.js side -> NJ Play Color. */
export function colorOfShogiSide(state: any, side: ShogiColor): Color {
  return side === ShogiColor.Black ? bottomColor(state) : topColor(state);
}

function shogiFromSfen(sfen: string): Shogi {
  const shogi = new Shogi();
  shogi.initializeFromSFENString(sfen);
  return shogi;
}

type TrialMove =
  | { kind: 'move'; fromX: number; fromY: number; toX: number; toY: number; promote: boolean }
  | { kind: 'drop'; toX: number; toY: number; dropKind: 'FU' | 'KY' | 'KE' | 'GI' | 'KI' | 'KA' | 'HI' };

function applyTrialMove(shogi: Shogi, mv: TrialMove): void {
  if (mv.kind === 'move') {
    shogi.move(mv.fromX, mv.fromY, mv.toX, mv.toY, mv.promote);
  } else {
    shogi.drop(mv.toX, mv.toY, mv.dropKind);
  }
}

/**
 * Does `color` have any pseudo-legal move that leaves its own king safe?
 * Pseudo-legal = in getMovesFrom / getDropsBy (movement, nifu, dead-end
 * drops); king safety is tested by applying the move on a trial position.
 * Promotion variants are tried where the move can promote. This is the
 * shared core for checkmate detection; it does NOT apply the
 * pawn-drop-mate (uchifuzume) exclusion — see hasLegalMove.
 */
function hasKingSafeMove(shogi: Shogi, color: ShogiColor): boolean {
  const baseSfen = shogi.toSFENString(1);
  for (let x = 1; x <= 9; x++) {
    for (let y = 1; y <= 9; y++) {
      const piece = shogi.get(x, y);
      if (!piece || piece.color !== color) continue;
      const canPromote = Piece.canPromote(piece.kind);
      for (const mv of shogi.getMovesFrom(x, y)) {
        const inZone = canPromote && (inPromotionZone(color, y) || inPromotionZone(color, mv.to.y));
        const variants = inZone ? [false, true] : [false];
        for (const promote of variants) {
          const trial = shogiFromSfen(baseSfen);
          try {
            trial.move(x, y, mv.to.x, mv.to.y, promote);
          } catch {
            continue;
          }
          if (!trial.isCheck(color)) return true;
        }
      }
    }
  }
  for (const d of shogi.getDropsBy(color)) {
    const trial = shogiFromSfen(baseSfen);
    try {
      trial.drop(d.to.x, d.to.y, d.kind!);
    } catch {
      continue;
    }
    if (!trial.isCheck(color)) return true;
  }
  return false;
}

/**
 * Is `color` checkmated in this position: in check with no king-safe move.
 */
function isCheckmatePosition(shogi: Shogi, color: ShogiColor): boolean {
  return shogi.isCheck(color) && !hasKingSafeMove(shogi, color);
}

/**
 * Does `color` have any fully legal move? Same as hasKingSafeMove, plus
 * the pawn-drop-mate rule: a pawn drop that immediately checkmates the
 * opponent (uchifuzume) is illegal, so it does not count as a legal move.
 */
function hasLegalMove(shogi: Shogi, color: ShogiColor): boolean {
  const baseSfen = shogi.toSFENString(1);
  const opponent = color === ShogiColor.Black ? ShogiColor.White : ShogiColor.Black;
  for (let x = 1; x <= 9; x++) {
    for (let y = 1; y <= 9; y++) {
      const piece = shogi.get(x, y);
      if (!piece || piece.color !== color) continue;
      const canPromote = Piece.canPromote(piece.kind);
      for (const mv of shogi.getMovesFrom(x, y)) {
        const inZone = canPromote && (inPromotionZone(color, y) || inPromotionZone(color, mv.to.y));
        const variants = inZone ? [false, true] : [false];
        for (const promote of variants) {
          const trial = shogiFromSfen(baseSfen);
          try {
            trial.move(x, y, mv.to.x, mv.to.y, promote);
          } catch {
            continue;
          }
          if (!trial.isCheck(color)) return true;
        }
      }
    }
  }
  for (const d of shogi.getDropsBy(color)) {
    const trial = shogiFromSfen(baseSfen);
    try {
      trial.drop(d.to.x, d.to.y, d.kind!);
    } catch {
      continue;
    }
    if (trial.isCheck(color)) continue;
    // Pawn drop that immediately mates the opponent is illegal.
    if (d.kind === 'FU' && isCheckmatePosition(trial, opponent)) continue;
    return true;
  }
  return false;
}

function parseMoveCount(sfen: string): number {
  const n = Number(sfen.split(' ')[3]);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export function validateShogi(state: any, payload: any, color: Color): ValidateResult {
  const sfen = state?.shogiSfen;
  if (typeof sfen !== 'string' || sfen.length === 0) {
    return { error: 'Shogi SFEN is missing (expected shogiSfen).' };
  }

  const isDrop = !!payload && typeof payload === 'object' && 'drop' in payload;
  if (isDrop) {
    if (
      typeof payload.drop !== 'string' ||
      !DROP_PIECES.has(payload.drop) ||
      typeof payload.to !== 'string' ||
      !SQUARE_RE.test(payload.to)
    ) {
      return { error: "Shogi drop needs { drop: 'P'|'L'|'N'|'S'|'G'|'B'|'R', to: '5e' }." };
    }
  } else {
    if (
      !payload ||
      typeof payload.from !== 'string' ||
      typeof payload.to !== 'string' ||
      !SQUARE_RE.test(payload.from) ||
      !SQUARE_RE.test(payload.to)
    ) {
      return { error: "Shogi move needs { from: '7g', to: '7f', promote?: true } or { drop: 'P', to: '5e' }." };
    }
    if (payload.promote !== undefined && typeof payload.promote !== 'boolean') {
      return { error: 'Shogi promote must be a boolean.' };
    }
  }

  let shogi: Shogi;
  try {
    shogi = shogiFromSfen(sfen);
  } catch {
    return { error: 'Shogi SFEN is invalid.' };
  }

  // The SFEN turn must agree with the NJ Play color mapping.
  const expectedSide = shogiSideOf(state, color);
  if (shogi.turn !== expectedSide) {
    return {
      error: `Shogi turn mismatch: SFEN says ${shogi.turn === ShogiColor.Black ? 'sente' : 'gote'} to move.`,
    };
  }
  const moverSide = expectedSide;
  const opponentSide = moverSide === ShogiColor.Black ? ShogiColor.White : ShogiColor.Black;

  // Apply the move on the shogi.js object. It is built fresh from the
  // stored SFEN on every call and only written back on success, so a
  // rejected move mutates nothing durable.
  let moveLabel: string;
  try {
    if (isDrop) {
      const { x, y } = usiToXY(payload.to);
      const kind = DROP_KINDS[payload.drop];
      shogi.drop(x, y, kind, moverSide);
      // shogi.js allows a pawn drop that immediately checkmates
      // (uchifuzume) — forbidden under real rules.
      if (kind === 'FU' && isCheckmatePosition(shogi, opponentSide)) {
        return { error: 'Illegal pawn drop: dropping a pawn to give immediate checkmate (uchifuzume) is forbidden.' };
      }
      moveLabel = `${payload.drop}@${payload.to}`;
    } else {
      const from = usiToXY(payload.from);
      const to = usiToXY(payload.to);
      const piece = shogi.get(from.x, from.y);
      if (!piece) {
        return { error: `No piece on ${payload.from}.` };
      }
      if (piece.color !== moverSide) {
        return { error: `The piece on ${payload.from} is not yours.` };
      }
      if (!shogi.getMovesFrom(from.x, from.y).some((m) => m.to.x === to.x && m.to.y === to.y)) {
        return { error: `Illegal shogi move ${payload.from}-${payload.to}.` };
      }
      // shogi.js promotes whenever promote=true, even outside the
      // promotion zone — so the zone is checked here.
      const canPromote = Piece.canPromote(piece.kind);
      const inZone = inPromotionZone(moverSide, from.y) || inPromotionZone(moverSide, to.y);
      const promote = payload.promote === true;
      if (promote && (!canPromote || !inZone)) {
        return { error: `Cannot promote on ${payload.from}-${payload.to}.` };
      }
      const kindBefore = piece.kind;
      shogi.move(from.x, from.y, to.x, to.y, promote);
      // shogi.js does not check 王手放置 (leaving your own king in check).
      if (shogi.isCheck(moverSide)) {
        return { error: `Illegal shogi move ${payload.from}-${payload.to}: your king would be left in check.` };
      }
      const promoted = shogi.get(to.x, to.y)?.kind !== kindBefore;
      moveLabel = `${payload.from}-${payload.to}${promoted ? '+' : ''}`;
    }
  } catch {
    return isDrop
      ? { error: `Illegal shogi drop ${payload.drop}@${payload.to}.` }
      : { error: `Illegal shogi move ${payload.from}-${payload.to}.` };
  }

  const next = cloneState(state);
  next.shogiSfen = shogi.toSFENString(parseMoveCount(sfen) + 1);

  // Repetition (sennichite): the 4th occurrence of the same position
  // (board + turn + hands) is a draw.
  const history: string[] = Array.isArray(state.shogiHistory)
    ? [...state.shogiHistory]
    : [shogiPositionKey(sfen)];
  const key = shogiPositionKey(next.shogiSfen);
  history.push(key);
  next.shogiHistory = history;
  const occurrences = history.filter((k) => k === key).length;

  // Mate takes precedence over repetition: the move just played ends the
  // game before any repetition claim. Winners rank both players
  // (quoridor/dots convention), not just the winner as in chess.
  if (!hasLegalMove(shogi, opponentSide)) {
    const inCheck = shogi.isCheck(opponentSide);
    const winReason = inCheck ? 'Checkmate' : 'No Legal Moves';
    const lastAction = inCheck
      ? `${color.toUpperCase()} checkmated the opponent and won Shogi!`
      : `${color.toUpperCase()} left the opponent with no legal moves and won Shogi!`;
    const loserColor = colorOfShogiSide(state, opponentSide);
    finishGame(next, color, [color, loserColor], { winReason, lastAction });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, color), status: 'finished' };
  }
  if (occurrences >= 4) {
    finishGame(next, null, [], {
      drawReason: 'Sennichite (Fourfold Repetition)',
      lastAction: 'Shogi ended in a draw (sennichite — the same position occurred four times).',
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }

  // Sanity: the SFEN's next side must be the other NJ Play color.
  const nextColor = colorOfShogiSide(next, shogi.turn);
  next.turn = nextColor === color ? nextTurn(next, color) : nextColor;
  const suffix = shogi.isCheck(opponentSide) ? ' (CHECK!)' : '';
  touch(next, `${color.toUpperCase()} played ${moveLabel} in Shogi${suffix}.`);
  return { state: next };
}
