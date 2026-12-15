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
//     same position (board + turn + hands) ends the game. Which side
//     gave check on each move is tracked in parallel via
//     state.shogiCheckHistory (entry i = the move into position i
//     gave check; the initial position's entry is false), so a cycle
//     in which exactly one side checked on every one of its moves is
//     a loss for that side (連続王手の千日手, 'Perpetual Check');
//     otherwise it is the usual sennichite draw.
//   * entering king (持将棋): after mate and repetition are ruled out,
//     if both kings have entered the enemy camp (sente king on ranks
//     a-c, gote king on ranks g-i) the game ends at once on the
//     standard jishogi point count (大駒 rook/bishop incl. promoted
//     = 5 points, every other piece = 1, king = 0, hands included):
//     sente at 24 points or fewer loses, gote at 27 points or fewer
//     loses, otherwise it is a draw ('Jishogi (Impasse)' /
//     'Entering King'). No declaration button and no 500-move rule:
//     the game ends the moment both kings are in, so the 500-move
//     rule never applies.
//   * capturing the king: shogi.js happily lets a piece take the
//     opposing king (getMovesFrom includes it), and a drop does not
//     resolve check by itself — so king captures are rejected
//     explicitly, and a drop that leaves the mover's own king in
//     check is rejected like a board move that does. The king can
//     therefore never leave the board.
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

/**
 * Parse the SFEN board field (field 1) into rows from rank a (y=1,
 * gote's back rank) to rank i (y=9, sente's back rank). Each cell is a
 * 1-2 character token — '+R', '+B' etc. for promoted pieces — or null
 * for an empty square. Uppercase = sente (Black), lowercase = gote.
 */
function parseSfenBoard(sfen: string): (string | null)[][] {
  const boardField = sfen.split(' ')[0] ?? '';
  const rows: (string | null)[][] = [];
  for (const rank of boardField.split('/')) {
    const row: (string | null)[] = [];
    for (let i = 0; i < rank.length; i++) {
      const ch = rank[i];
      if (ch >= '1' && ch <= '9') {
        for (let k = 0; k < Number(ch); k++) row.push(null);
      } else if (ch === '+') {
        // Promoted piece: the '+' and the following letter are one token.
        row.push('+' + rank[++i]);
      } else {
        row.push(ch);
      }
    }
    rows.push(row);
  }
  return rows;
}

/** Side of a board/hands token: uppercase = sente, lowercase = gote. */
function tokenSide(token: string): ShogiColor {
  const letter = token[token.length - 1];
  return letter === letter.toUpperCase() ? ShogiColor.Black : ShogiColor.White;
}

/**
 * Has `side`'s king entered the enemy camp (入玉)? Sente's king on
 * ranks a-c (y <= 3, rows 0-2 of the SFEN board field), gote's on
 * ranks g-i (y >= 7, rows 6-8).
 */
export function kingEntered(sfen: string, side: ShogiColor): boolean {
  const king = side === ShogiColor.Black ? 'K' : 'k';
  const rows = parseSfenBoard(sfen);
  for (let r = 0; r < rows.length; r++) {
    if (!rows[r].includes(king)) continue;
    return side === ShogiColor.Black ? r <= 2 : r >= 6;
  }
  return false;
}

/**
 * `side`'s jishogi points: board pieces except the king plus pieces
 * in hand. Rook/bishop (including promoted +R/+B) = 5 points,
 * everything else (including promoted small pieces) = 1, king = 0. The hands field (SFEN field 3) lists
 * a count digit before a piece letter when the count is above 1
 * (e.g. '2P'), in shogi.js's serialisation order R B G S N L P.
 */
export function shogiPoints(sfen: string, side: ShogiColor): number {
  let points = 0;
  for (const row of parseSfenBoard(sfen)) {
    for (const token of row) {
      if (!token || tokenSide(token) !== side) continue;
      const letter = token[token.length - 1].toUpperCase();
      if (letter === 'K') continue;
      points += letter === 'R' || letter === 'B' ? 5 : 1;
    }
  }
  const hands = sfen.split(' ')[2] ?? '-';
  let count = 0;
  for (const ch of hands) {
    if (ch >= '1' && ch <= '9') {
      count = count * 10 + Number(ch);
    } else if (/[A-Za-z]/.test(ch)) {
      if (tokenSide(ch) === side) {
        const letter = ch.toUpperCase();
        points += (letter === 'R' || letter === 'B' ? 5 : 1) * (count || 1);
      }
      count = 0;
    }
  }
  return points;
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
        // Capturing the opposing king is never a legal move.
        if (shogi.get(mv.to.x, mv.to.y)?.kind === 'OU') continue;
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
        // Capturing the opposing king is never a legal move.
        if (shogi.get(mv.to.x, mv.to.y)?.kind === 'OU') continue;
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
      // A drop does not move the king, but it must still resolve check
      // (block or capture the attacker). shogi.js does not check this,
      // and without it the king could be captured on the next move.
      if (shogi.isCheck(moverSide)) {
        return { error: `Illegal shogi drop ${payload.drop}@${payload.to}: your king would be left in check.` };
      }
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
      if (shogi.get(to.x, to.y)?.kind === 'OU') {
        return { error: `Illegal shogi move ${payload.from}-${payload.to}: the king cannot be captured.` };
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

  // Did this move give check? Computed once here and reused below for
  // the check history, the mate verdict and the lastAction suffix.
  const givesCheck = shogi.isCheck(opponentSide);

  const next = cloneState(state);
  next.shogiSfen = shogi.toSFENString(parseMoveCount(sfen) + 1);

  // Repetition (sennichite): the 4th occurrence of the same position
  // (board + turn + hands) ends the game. shogiCheckHistory runs in
  // parallel with shogiHistory: entry i says whether the move into
  // position i gave check (the initial position's entry is false).
  // Older games without it fall back to all-false, i.e. a check can
  // never be proven, so a repetition then falls through to a draw.
  const history: string[] = Array.isArray(state.shogiHistory)
    ? [...state.shogiHistory]
    : [shogiPositionKey(sfen)];
  const key = shogiPositionKey(next.shogiSfen);
  history.push(key);
  next.shogiHistory = history;
  const checkHistory: boolean[] = Array.isArray(state.shogiCheckHistory)
    ? [...state.shogiCheckHistory]
    : [];
  while (checkHistory.length < history.length - 1) checkHistory.push(false);
  checkHistory.push(givesCheck);
  next.shogiCheckHistory = checkHistory;
  const occurrences = history.filter((k) => k === key).length;

  // Mate takes precedence over repetition: the move just played ends the
  // game before any repetition claim. Winners rank both players
  // (quoridor/dots convention), not just the winner as in chess.
  if (!hasLegalMove(shogi, opponentSide)) {
    const inCheck = givesCheck;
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
    // Perpetual check (連続王手の千日手): look at the cycle from the
    // 1st to the 4th occurrence (entries i1+1..i4). Entry k's mover is
    // the opposite of the side to move in that position (SFEN field 2
    // of the position key). If exactly one side gave check on every
    // one of its moves in the cycle, that side loses; otherwise the
    // usual sennichite draw.
    const occurrenceIdx: number[] = [];
    for (let i = 0; i < history.length; i++) if (history[i] === key) occurrenceIdx.push(i);
    const i1 = occurrenceIdx[0];
    const i4 = occurrenceIdx[occurrenceIdx.length - 1];
    let senteAllCheck = true;
    let goteAllCheck = true;
    let senteMoved = false;
    let goteMoved = false;
    for (let k = i1 + 1; k <= i4; k++) {
      // Turn 'w' in the position means sente just moved, and vice versa.
      const moverIsSente = history[k].split(' ')[1] === 'w';
      if (moverIsSente) senteMoved = true;
      else goteMoved = true;
      if (checkHistory[k] === true) continue;
      if (moverIsSente) senteAllCheck = false;
      else goteAllCheck = false;
    }
    // A side with no move in the cycle cannot have "checked on every
    // move" — that only holds vacuously, and a loss must be provable.
    // (In real play both sides always move in a cycle; this only bites
    // on degenerate histories, where the draw-leaning fallback applies.)
    senteAllCheck = senteMoved && senteAllCheck;
    goteAllCheck = goteMoved && goteAllCheck;
    if (senteAllCheck !== goteAllCheck) {
      const loserSide = senteAllCheck ? ShogiColor.Black : ShogiColor.White;
      const winnerSide = loserSide === ShogiColor.Black ? ShogiColor.White : ShogiColor.Black;
      const winnerColor = colorOfShogiSide(state, winnerSide);
      const loserColor = colorOfShogiSide(state, loserSide);
      finishGame(next, winnerColor, [winnerColor, loserColor], {
        winReason: 'Perpetual Check',
        lastAction: `${winnerColor.toUpperCase()} won Shogi by perpetual check (the opponent kept giving check in a repeated position)!`,
      });
      touch(next, next.lastAction);
      return { state: next, winnerUid: winnerUidOf(next, winnerColor), status: 'finished' };
    }
    finishGame(next, null, [], {
      drawReason: 'Sennichite (Fourfold Repetition)',
      lastAction: 'Shogi ended in a draw (sennichite — the same position occurred four times).',
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }

  // Entering king (持将棋, jishogi): once both kings have entered the
  // enemy camp, the game ends at once on the standard point count —
  // sente at 24 points or fewer loses, gote at 27 points or fewer
  // loses, otherwise it is a draw. (All 54 non-king points are always
  // on the board or in hand, so both sides cannot be under their
  // threshold at once.) Checked after mate and repetition, so those
  // take precedence. A single entered king alone changes nothing.
  if (kingEntered(next.shogiSfen, ShogiColor.Black) && kingEntered(next.shogiSfen, ShogiColor.White)) {
    const sentePoints = shogiPoints(next.shogiSfen, ShogiColor.Black);
    const gotePoints = shogiPoints(next.shogiSfen, ShogiColor.White);
    if (sentePoints > 24 && gotePoints > 27) {
      finishGame(next, null, [], {
        drawReason: 'Jishogi (Impasse)',
        lastAction: `Shogi ended in a draw (jishogi — both kings entered; sente ${sentePoints} points, gote ${gotePoints} points).`,
      });
      touch(next, next.lastAction);
      return { state: next, winnerUid: null, status: 'finished' };
    }
    const loserSide = sentePoints <= 24 ? ShogiColor.Black : ShogiColor.White;
    const winnerSide = loserSide === ShogiColor.Black ? ShogiColor.White : ShogiColor.Black;
    const winnerColor = colorOfShogiSide(state, winnerSide);
    const loserColor = colorOfShogiSide(state, loserSide);
    finishGame(next, winnerColor, [winnerColor, loserColor], {
      winReason: 'Entering King',
      lastAction: `${winnerColor.toUpperCase()} won Shogi by entering king (jishogi — sente ${sentePoints} points, gote ${gotePoints} points)!`,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, winnerColor), status: 'finished' };
  }

  // Sanity: the SFEN's next side must be the other NJ Play color.
  const nextColor = colorOfShogiSide(next, shogi.turn);
  next.turn = nextColor === color ? nextTurn(next, color) : nextColor;
  const suffix = givesCheck ? ' (CHECK!)' : '';
  touch(next, `${color.toUpperCase()} played ${moveLabel} in Shogi${suffix}.`);
  return { state: next };
}
