// Capture-first heuristics for the server-side bot (NJ Play v1.4.2).
//
// Pure functions only: each chooser takes a board/position (and, for
// shogi, the pre-enumerated legal move list) and returns one move in
// exactly the payload shape the corresponding `/move` validator takes,
// or `null` when no heuristic applies (the caller then falls back to
// the existing random move in bot.ts). A move is only ever returned
// when it was enumerated/trial-applied through the same legality
// logic the validators use, so a returned move validates.
//
// This module never imports bot.ts (that would be a cycle once bot.ts
// imports this file); the crypto RNG helpers are duplicated here
// deliberately, in the same form as bot.ts.

import { Chess } from 'chess.js';
import { Color as ShogiColor, Shogi } from 'shogi.js';
import { checkersValidMoves } from './checkers';
import type { Color } from './common';
import { checkGoMove } from './go';
import { reversiFlips, reversiLegalMoves } from './reversi';

// --- small random helpers (crypto RNG, no Math.random) ---

/** Uniform integer in [0, n). Rejection sampling avoids modulo bias. */
function randomInt(n: number): number {
  if (n <= 0) return 0;
  const range = 0x100000000; // 2^32
  const limit = Math.floor(range / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const v = buf[0] as number;
    if (v < limit) return v % n;
  }
}

/** One random element of `arr`, or undefined when empty. */
function pick<T>(arr: readonly T[]): T | undefined {
  return arr.length > 0 ? arr[randomInt(arr.length)] : undefined;
}

/** The best-scoring entries of `scored` (ties kept), one picked at random. */
function pickBest<T>(scored: { item: T; score: number }[]): T | undefined {
  if (scored.length === 0) return undefined;
  let best = -Infinity;
  for (const s of scored) if (s.score > best) best = s.score;
  const tied = scored.filter((s) => s.score === best).map((s) => s.item);
  return pick(tied);
}

// --- reversi ---

const REVERSI_CORNERS = new Set([0, 7, 56, 63]);
/** Corner bonus, deliberately larger than any possible flip count (max 19). */
const REVERSI_CORNER_BONUS = 100;

export function chooseReversiMove(
  board: (string | null)[],
  me: string,
  opp: string,
): { idx: number } | { pass: true } | null {
  if (!Array.isArray(board) || board.length !== 64) return null;
  const b = board as (Color | null)[];
  const mine = me as Color;
  const theirs = opp as Color;
  const moves = reversiLegalMoves(b, mine, theirs);
  if (moves.length === 0) return { pass: true };
  const scored = moves.map((idx) => ({
    item: { idx },
    score:
      reversiFlips(b, idx, mine, theirs).length +
      (REVERSI_CORNERS.has(idx) ? REVERSI_CORNER_BONUS : 0),
  }));
  const best = pickBest(scored);
  return best ?? null;
}

// --- go ---

function goNeighbors(idx: number, size: number): number[] {
  const r = Math.floor(idx / size);
  const c = idx % size;
  const n: number[] = [];
  if (r > 0) n.push((r - 1) * size + c);
  if (r < size - 1) n.push((r + 1) * size + c);
  if (c > 0) n.push(r * size + (c - 1));
  if (c < size - 1) n.push(r * size + (c + 1));
  return n;
}

/** Stones + liberties of the connected group containing `start` on `board`. */
function goGroup(
  board: (string | null)[],
  start: number,
): { stones: Set<number>; liberties: Set<number> } {
  const color = board[start];
  const stones = new Set<number>([start]);
  const liberties = new Set<number>();
  if (!color) return { stones: new Set(), liberties };
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    for (const n of goNeighbors(curr, Math.round(Math.sqrt(board.length)) || 9)) {
      if (board[n] === null) liberties.add(n);
      else if (board[n] === color && !stones.has(n)) {
        stones.add(n);
        queue.push(n);
      }
    }
  }
  return { stones, liberties };
}

export function chooseGoMove(
  board: (string | null)[],
  me: string,
): { idx: number } | { pass: true } | null {
  if (!Array.isArray(board) || (board.length !== 81 && board.length !== 361)) return null;
  const b = board as (Color | null)[];
  const mine = me as Color;
  const scored: { item: { idx: number }; score: number; captures: number; atari: number }[] = [];
  for (let i = 0; i < board.length; i++) {
    if (b[i] !== null) continue;
    // checkGoMove returns the captured stones (empty set when none)
    // and whether the move is suicide (captures are removed first, so
    // a capturing move into an apparent eye is legal). Suicide moves
    // are never candidates.
    const { captures, isSuicide } = checkGoMove(b, i, mine);
    if (isSuicide) continue;
    // Simulate the move (captures removed) to judge liberties.
    const sim: (string | null)[] = [...b];
    sim[i] = mine;
    for (const s of captures) sim[s] = null;
    const own = goGroup(sim, i);
    // Opponent groups left with exactly one liberty are in atari
    // (dedupe: one group can touch the new stone twice).
    const atariGroups = new Set<number>();
    for (const n of goNeighbors(i, Math.round(Math.sqrt(board.length)) || 9)) {
      const p = sim[n];
      if (p && p !== mine) {
        const g = goGroup(sim, n);
        if (g.liberties.size === 1) {
          let min = Infinity;
          for (const s of g.stones) if (s < min) min = s;
          atariGroups.add(min);
        }
      }
    }
    const atari = atariGroups.size;
    // Captures dominate; atari is next; more own liberties is a small
    // tiebreak (a 1-liberty group is self-atari, worth nothing).
    const score =
      captures.size * 10 + atari * 3 + Math.max(0, own.liberties.size - 1) * 0.5;
    scored.push({ item: { idx: i }, score, captures: captures.size, atari });
  }
  if (scored.length === 0) return { pass: true };
  // Only act on a real reason (a capture, an atari, or a roomy move);
  // otherwise return null and let the caller pick a random legal move.
  const best = scored.reduce((a, c) => (c.score > a.score ? c : a));
  if (best.captures === 0 && best.atari === 0 && best.score < 0.5) return null;
  const picked = pickBest(scored.map(({ item, score }) => ({ item, score })));
  return picked ?? null;
}

// --- chess ---

const CHESS_VALUES: Record<string, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };
const CHESS_PROMOTION_BONUS: Record<string, number> = { q: 8, r: 4, b: 3, n: 3 };

export function chooseChessMove(
  fen: string,
): { from: string; to: string; promotion?: string } | null {
  if (typeof fen !== 'string' || fen.length === 0) return null;
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  let moves;
  try {
    moves = chess.moves({ verbose: true });
  } catch {
    return null;
  }
  if (moves.length === 0) return null;
  const scored: { item: { from: string; to: string; promotion?: string }; score: number }[] = [];
  for (const m of moves) {
    let score = 0;
    if (m.captured) score += (CHESS_VALUES[m.captured] ?? 0) * 10;
    if (m.promotion) score += CHESS_PROMOTION_BONUS[m.promotion] ?? 0;
    // Trial-apply: check / mate, and whether the piece just moved can
    // be recaptured for free on the destination square.
    const trial = new Chess(fen);
    try {
      trial.move({ from: m.from, to: m.to, promotion: m.promotion });
    } catch {
      continue;
    }
    if (trial.isCheckmate()) {
      score += 1000;
    } else if (trial.inCheck()) {
      score += 3;
    }
    if (m.captured || m.promotion) {
      const myPieceValue = CHESS_VALUES[m.piece] ?? 0;
      let recaptured = false;
      try {
        for (const reply of trial.moves({ verbose: true })) {
          if (reply.to === m.to && reply.captured) {
            recaptured = true;
            break;
          }
        }
      } catch {
        recaptured = false;
      }
      if (recaptured) score -= myPieceValue * 10;
    }
    scored.push({
      item: {
        from: m.from,
        to: m.to,
        ...(m.promotion ? { promotion: m.promotion } : {}),
      },
      score,
    });
  }
  if (scored.length === 0) return null;
  const best = scored.reduce((a, c) => (c.score > a.score ? c : a));
  // No capture, no check, no promotion (and no mate): no heuristic
  // applies, so let the caller fall back to a random move.
  if (best.score <= 0) return null;
  return pickBest(scored) ?? null;
}

// --- checkers ---

/** True when `from -> to` is a jump (2 rows), per the validator's test. */
function checkersIsJump(from: number, to: number): boolean {
  return Math.abs(from - to) > 13;
}

export function chooseCheckersMove(
  board: (string | null)[],
  me: string,
  bottom: string,
): { from: number; to: number } | null {
  if (!Array.isArray(board) || board.length !== 64) return null;
  const b = board as (string | null)[];
  const bottomColor = bottom as Color;
  const scored: { item: { from: number; to: number }; score: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const piece = b[i];
    if (!piece || piece.split('_')[0] !== me) continue;
    // checkersValidMoves is the validator's own destination list: one
    // diagonal step onto an empty square, or a jump over an adjacent
    // opponent piece onto the empty square beyond. `bottom` decides
    // which way a man moves (bottom = first active color, moves
    // toward row 0; the other side moves toward row 7); kings move
    // both ways. A jump's midpoint (from + (to - from) / 2) is the
    // captured piece — the same midpoint the validator clears.
    for (const to of checkersValidMoves(i, b, bottomColor)) {
      if (!checkersIsJump(i, to)) continue; // steps score nothing
      const midIdx = i + Math.floor((to - i) / 2);
      const midPiece = b[midIdx];
      const takesKing = !!midPiece && midPiece.split('_')[1] === 'k';
      // Reaching the far rank promotes to king; worth a small bonus.
      const toRow = Math.floor(to / 8);
      const promotes =
        (me === bottom && toRow === 0) || (me !== bottom && toRow === 7);
      const score = 10 + (takesKing ? 5 : 0) + (promotes ? 3 : 0);
      scored.push({ item: { from: i, to }, score });
    }
  }
  // No capture available: null, the caller falls back to a random
  // (possibly stepping) move.
  if (scored.length === 0) return null;
  return pickBest(scored) ?? null;
}

// --- shogi ---

/** Piece values for capture preference: rook/bishop > gold/silver > knight/lance > pawn. */
const SHOGI_VALUES: Record<string, number> = {
  HI: 10, KA: 10, RY: 10, UM: 10,
  KI: 6, GI: 6, TO: 6, NY: 6, NK: 6, NG: 6,
  KE: 4, KY: 4,
  FU: 1,
  OU: 100,
};

/** USI drop letter -> shogi.js Kind (same mapping as shogiLegalMoves in bot.ts). */
const SHOGI_DROP_KINDS: Record<string, string> = {
  P: 'FU', L: 'KY', N: 'KE', S: 'GI', G: 'KI', B: 'KA', R: 'HI',
};

const USI_SQUARE_RE = /^[1-9][a-i]$/;

function usiToXY(square: string): { x: number; y: number } {
  return { x: Number(square[0]), y: square.charCodeAt(1) - 96 };
}

type ShogiCandidate =
  | { kind: 'move'; from: string; to: string; promote: boolean; raw: unknown }
  | { kind: 'drop'; drop: string; to: string; raw: unknown };

/** Read only the fields the heuristic needs; anything else is skipped. */
function parseShogiCandidate(m: unknown): ShogiCandidate | null {
  if (typeof m !== 'object' || m === null) return null;
  const o = m as Record<string, unknown>;
  if (typeof o.to !== 'string' || !USI_SQUARE_RE.test(o.to)) return null;
  if (typeof o.drop === 'string') {
    if (!SHOGI_DROP_KINDS[o.drop]) return null;
    return { kind: 'drop', drop: o.drop, to: o.to, raw: m };
  }
  if (typeof o.from !== 'string' || !USI_SQUARE_RE.test(o.from)) return null;
  return {
    kind: 'move',
    from: o.from,
    to: o.to,
    promote: o.promote === true,
    raw: m,
  };
}

export function chooseShogiMove(
  sfen: string,
  moves: unknown[],
  side: 'black' | 'white',
): unknown | null {
  if (typeof sfen !== 'string' || sfen.length === 0) return null;
  if (!Array.isArray(moves) || moves.length === 0) return null;
  const me = side === 'black' ? ShogiColor.Black : ShogiColor.White;
  const opponent = side === 'black' ? ShogiColor.White : ShogiColor.Black;
  let shogi: Shogi;
  try {
    shogi = new Shogi();
    shogi.initializeFromSFENString(sfen);
  } catch {
    return null;
  }
  // The move list was enumerated for the side to move; if the SFEN
  // disagrees, trust nothing and bail out.
  if (shogi.turn !== me) return null;

  const scored: { item: unknown; score: number }[] = [];
  for (const raw of moves) {
    const cand = parseShogiCandidate(raw);
    if (!cand) continue;
    const to = usiToXY(cand.to);
    // Value of the piece that would be captured (drops capture nothing).
    let captureValue = 0;
    if (cand.kind === 'move') {
      const target = shogi.get(to.x, to.y) as unknown as
        | { color?: unknown; kind?: unknown }
        | null
        | undefined;
      if (target && target.color === opponent && typeof target.kind === 'string') {
        captureValue = SHOGI_VALUES[target.kind] ?? 0;
      }
    }
    // Trial-apply on a fresh position; anything shogi.js rejects is
    // skipped rather than returned.
    const trial = new Shogi();
    try {
      trial.initializeFromSFENString(sfen);
      if (cand.kind === 'move') {
        const from = usiToXY(cand.from);
        trial.move(from.x, from.y, to.x, to.y, cand.promote);
      } else {
        trial.drop(to.x, to.y, SHOGI_DROP_KINDS[cand.drop] as never);
      }
    } catch {
      continue;
    }
    // Own king must not be left in check (the input list should
    // already exclude this, but verify — a returned move must be legal).
    if (trial.isCheck(me)) continue;
    const givesCheck = trial.isCheck(opponent);
    const score =
      captureValue * 10 + (givesCheck ? 5 : 0) + (cand.kind === 'move' && cand.promote ? 2 : 0);
    scored.push({ item: cand.raw, score });
  }
  if (scored.length === 0) return null;
  // The list is pre-validated by shogiLegalMoves, so returning the
  // best entry is always safe even when nothing captures, checks, or
  // promotes (score 0); ties are random.
  return pickBest(scored) ?? null;
}
