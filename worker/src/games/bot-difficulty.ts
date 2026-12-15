// Bot difficulty engine for NJ Play v1.4.7 (server-side).
//
// Difficulty shift (Kotaro: normal felt weak on device — shift every
// rung up one and make hard stronger still):
// - 'easy'   = the v1.4.5 'normal' search (shallow lookahead)
// - 'normal' = the v1.4.5 'hard' search (deep search)
// - 'hard'   = new in v1.4.7: deeper search / richer evaluation on top
//   of the v1.4.5 hard engine (see per-game notes below).
// `bot.ts` calls the difficulty choosers for ALL difficulties (easy
// included) and falls back to the easy heuristic, then to a random
// legal move. Every chooser returns a `/move` payload or `null`;
// `null` means "no stronger move" — the caller falls back.
//
// Contract (shared with the UI agent — do not change):
// - `randomBotMove(gameType, state, color?, difficulty?)` in bot.ts
//   keeps its call shape; difficulty defaults to
//   `state.botDifficulty ?? 'easy'` and is resolved inside
//   `randomBotMove`, NOT in rooms.ts `handleBotMove`.
// - All randomness is `crypto.getRandomValues` via `./bot-rng`
//   (never `Math.random`); ties inside a search are broken randomly.
// - Every search has an explicit depth AND a node budget, so one
//   bot-move call can never blow up: when the budget is spent the
//   search stops and the best move found so far is returned. Hard
//   moves are capped at ~2s wall-clock (see `Budget`).
// - No Stockfish: 'hard' chess is an iterative-deepening alpha-beta
//   minimax (depth 2→3→4) with capture quiescence, in plain
//   TypeScript; when depth 4 does not finish inside the wall-clock
//   cap the last completed depth (3 + quiescence) stands.
//
// Per-game design (depths are for easy / normal / hard):
// - xox:      minimax 3 / full (9) / full (9). Hard never loses;
//             easy and normal already played the full game, so the
//             top two rungs are identical here.
// - connect4: alpha-beta 3 / 5 / 8 + window evaluation, with
//             win > block > centre move ordering at every node.
//             Depth 8 is affordable (busy-board move ~6ms at depth
//             6; the 200000-node budget caps the worst case) and
//             depth 6 did not separate from depth 5 (13-12 in a
//             30-game randomized ladder), so hard goes two plies
//             deeper instead of one.
// - gomoku:   candidate-pruned alpha-beta 3 / 3 / 5 (top 10–12 cells
//             near stones; full 225-cell branching is infeasible).
//             Easy keeps the narrower reply search (rootK 10, deepK
//             4; normal 12 / 8). Hard searches two plies deeper at
//             deepK 6 AND uses a richer leaf evaluation (top-2
//             DISTINCT lines + double-open-three bonus) — the v1.4.5
//             hard-vs-normal gap was only 16-14 in 30 games, so hard
//             needs both the extra plies and the better evaluation to
//             separate. Depth 5 matters specifically: a double-three
//             win takes exactly 5 plies, so depth 5 sees it as a
//             forced win via the leaf five-check. (The bonus counts
//             distinct lines, not cells: counting cells credited one
//             open three as a double threat and made hard lose 13-17
//             in two ladders. And the leaf evaluation caps an unplayed
//             five at an open four — crediting 100000 there made
//             depth 5 score 101774, above WIN, and chase phantom
//             fives; see go15EvalLineScore.)
// - sos:      alpha-beta 2 / 3 / 4 over scoring/blocking cells, with
//             the "score keeps the turn" rule modelled.
// - dots:     alpha-beta 2 / 3 / 4 over taking + safe edges, with the
//             "box keeps the turn" rule modelled.
// - reversi:  alpha-beta 3 / 5 / 6 + positional weights + mobility.
//             Hard adds a corner-adjacency penalty (X/C-squares are
//             dangerous while the corner is empty) and orders moves
//             by positional weight.
// - go:       1-ply safety (easy) / + opponent-reply check (normal)
//             / 3-ply: best reply, then my best answer to it (hard),
//             plus a group-connection bonus in the move score.
// - chess:    alpha-beta 2 / 3 / iterative 2→3→4 with capture
//             quiescence (hard) + material + piece-square tables.
// - checkers: alpha-beta 3 / 5 / 6 + material + advancement, jumps
//             ordered first, back-rank guard bonus in the evaluation.
// - shogi:    easy score + recapture safety (easy) / + mate
//             detection on checking moves (normal) / + static
//             exchange evaluation (SEE) on captures (hard).
// - quoridor: 1-ply race evaluation (easy) / 2-ply with wall replies
//             (normal) / 3-ply: my action, leader reply, my best
//             answer (hard), all on BFS shortest-path distances.
// - ludo/snakes: easy-then-positional pick (easy) / positional pick
//             outright (normal) / positional pick + danger penalty
//             for ludo (hard): progress + capture + home + safe.
// - bingo:    easy (easy) / reach + potential scoring (normal) /
//             reach + potential + denying the opponent's lines (hard).
// - word/find/memory: no move-choice difference exists — word must
//   claim the current target (validator), find just claims the
//   current number, memory is unchanged by design — so the
//   difficulty choosers return null and the easy path runs.
//   (Any speed difference for find would be a handler delay, which
//   is out of scope for this engine.)

import { Chess } from 'chess.js';
import { Color as ShogiColor, Shogi } from 'shogi.js';
import type { BotDifficulty, Color, GameState } from '../types';
import { SNAKES_LADDERS } from '../state';
import { checkersValidMoves } from './checkers';
import { reversiFlips, reversiLegalMoves } from './reversi';
import { checkGoMove } from './go';
import {
  getValidMoves,
  isPathBlockedByWall,
  isWallSlotOccupied,
  wouldWallTrapAnyPlayer,
  type QuoridorWall,
} from './quoridor';
import { getTokenCoordinate, isSafeCell } from './ludo';
import { chooseBingoNumber, chooseTokenMove } from './bot-heuristics-misc';
import { pick, pickBest } from './bot-rng';

export type { BotDifficulty };

/** Resolve the effective difficulty: explicit arg wins, then the room state, then 'easy'. */
export function resolveBotDifficulty(
  state: GameState,
  difficulty?: BotDifficulty,
): BotDifficulty {
  return difficulty ?? state.botDifficulty ?? 'easy';
}

// --- search budget -------------------------------------------------------

/** Node counter: every search stops cleanly once `limit` is spent. */
class Budget {
  count = 0;
  private readonly deadline: number;
  constructor(
    public readonly limit: number,
    ms = 2000,
  ) {
    this.deadline = Date.now() + ms;
  }
  /** True while more nodes may be spent. */
  take(): boolean {
    if (this.count >= this.limit) return false;
    this.count++;
    // Wall-clock guard (checked every 256 nodes): a Worker call must
    // never run long even if the node budget is generous.
    if ((this.count & 255) === 0 && Date.now() > this.deadline) return false;
    return true;
  }
  get spent(): boolean {
    return this.count >= this.limit || Date.now() > this.deadline;
  }
}

const WIN = 100000;

// =====================================================================
// XOX — minimax (easy depth 3, normal/hard full)
// =====================================================================

const XOX_LINES: number[][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function xoxWinner(board: (string | null)[]): string | null {
  for (const [a, b, c] of XOX_LINES) {
    const v = board[a];
    if (v !== null && v !== undefined && v === board[b] && v === board[c]) return v;
  }
  return null;
}

/** Line-potential evaluation from `me`'s perspective (used at the depth limit). */
function xoxEval(board: (string | null)[], me: string, opp: string): number {
  let s = 0;
  for (const [a, b, c] of XOX_LINES) {
    const cells = [board[a], board[b], board[c]];
    const mine = cells.filter((v) => v === me).length;
    const theirs = cells.filter((v) => v === opp).length;
    if (mine > 0 && theirs === 0) s += mine === 2 ? 50 : 5;
    else if (theirs > 0 && mine === 0) s -= theirs === 2 ? 50 : 5;
  }
  return s;
}

function xoxSearch(
  board: (string | null)[],
  toMove: string,
  me: string,
  opp: string,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  budget: Budget,
): number {
  const w = xoxWinner(board);
  if (w === me) return WIN - ply;
  if (w === opp) return -(WIN - ply);
  if (!board.includes(null)) return 0;
  if (depth <= 0 || !budget.take()) return xoxEval(board, me, opp);
  const maximizing = toMove === me;
  let best = maximizing ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) continue;
    board[i] = toMove;
    const v = xoxSearch(board, toMove === me ? opp : me, me, opp, depth - 1, ply + 1, alpha, beta, budget);
    board[i] = null;
    if (maximizing) {
      if (v > best) best = v;
      if (v > alpha) alpha = v;
    } else {
      if (v < best) best = v;
      if (v < beta) beta = v;
    }
    if (beta <= alpha || budget.spent) break;
  }
  return best;
}

export function chooseXoxDifficulty(
  board: (string | null)[],
  me: string,
  opp: string,
  difficulty: BotDifficulty,
): { idx: number } | null {
  if (!Array.isArray(board) || board.length !== 9) return null;
  const empty: number[] = [];
  for (let i = 0; i < 9; i++) if (board[i] === null) empty.push(i);
  if (empty.length === 0) return null;
  const depth = difficulty === 'easy' ? 3 : 9;
  const budget = new Budget(20000);
  const scored = empty.map((idx) => {
    const trial = board.slice();
    trial[idx] = me;
    const v = xoxSearch(trial, opp, me, opp, depth - 1, 1, -Infinity, Infinity, budget);
    // Prefer the centre among equal values (xoxSearch already
    // prefers faster wins; the centre is the best drawing move).
    const centreBonus = idx === 4 ? 1 : idx % 2 === 0 ? 0.5 : 0;
    return { item: { idx }, score: v + centreBonus };
  });
  return pickBest(scored) ?? null;
}

// =====================================================================
// Connect 4 — alpha-beta + window evaluation (easy 3, normal 5, hard 6)
// =====================================================================

const C4_ROWS = 6;
const C4_COLS = 7;
const C4_DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1]];

function c4DropRow(board: (string | null)[], c: number): number {
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (board[r * C4_COLS + c] === null) return r;
  }
  return -1;
}

function c4RunAt(board: (string | null)[], r: number, c: number, color: string): number {
  let best = 1;
  for (const [dr, dc] of C4_DIRS) {
    let count = 1;
    for (const sign of [1, -1]) {
      let nr = r + dr * sign;
      let nc = c + dc * sign;
      while (
        nr >= 0 && nr < C4_ROWS && nc >= 0 && nc < C4_COLS &&
        board[nr * C4_COLS + nc] === color
      ) {
        count++;
        nr += dr * sign;
        nc += dc * sign;
      }
    }
    if (count > best) best = count;
  }
  return best;
}

/** Window (4-in-a-row) evaluation from `me`'s perspective. */
function c4Eval(board: (string | null)[], me: string, opp: string): number {
  let s = 0;
  const windowScore = (cells: (string | null)[]): number => {
    let mine = 0;
    let theirs = 0;
    for (const v of cells) {
      if (v === me) mine++;
      else if (v === opp) theirs++;
    }
    if (mine > 0 && theirs > 0) return 0;
    if (mine === 4) return 100000;
    if (theirs === 4) return -100000;
    if (mine === 3) return 200;
    if (theirs === 3) return -240;
    if (mine === 2) return 20;
    if (theirs === 2) return -24;
    if (mine === 1) return 2;
    if (theirs === 1) return -2;
    return 0;
  };
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      for (const [dr, dc] of C4_DIRS) {
        const er = r + dr * 3;
        const ec = c + dc * 3;
        if (er < 0 || er >= C4_ROWS || ec < 0 || ec >= C4_COLS) continue;
        const cells = [0, 1, 2, 3].map((k) => board[(r + dr * k) * C4_COLS + (c + dc * k)] ?? null);
        s += windowScore(cells);
      }
    }
  }
  // Centre-column control.
  for (let r = 0; r < C4_ROWS; r++) {
    if (board[r * C4_COLS + 3] === me) s += 3;
    else if (board[r * C4_COLS + 3] === opp) s -= 3;
  }
  return s;
}

/** Columns ordered best-first: immediate win, then block, then centre-out. */
function c4OrderedCols(board: (string | null)[], toMove: string, opp: string): number[] {
  const scored: { c: number; rank: number }[] = [];
  for (let c = 0; c < C4_COLS; c++) {
    const r = c4DropRow(board, c);
    if (r < 0) continue;
    const idx = r * C4_COLS + c;
    board[idx] = toMove;
    const wins = c4RunAt(board, r, c, toMove) >= 4;
    board[idx] = opp;
    const blocks = c4RunAt(board, r, c, opp) >= 4;
    board[idx] = null;
    const centre = 3 - Math.abs(c - 3);
    scored.push({ c, rank: (wins ? 100 : 0) + (blocks ? 50 : 0) + centre });
  }
  scored.sort((a, b) => b.rank - a.rank);
  return scored.map((s) => s.c);
}

function c4Search(
  board: (string | null)[],
  toMove: string,
  me: string,
  opp: string,
  depth: number,
  alpha: number,
  beta: number,
  budget: Budget,
): number {
  if (depth <= 0 || !budget.take()) return c4Eval(board, me, opp);
  const maximizing = toMove === me;
  let best = maximizing ? -Infinity : Infinity;
  // Win > block > centre move order improves alpha-beta pruning
  // (the minimax value is unchanged — ordering only prunes).
  for (const c of c4OrderedCols(board, toMove, toMove === me ? opp : me)) {
    const r = c4DropRow(board, c);
    if (r < 0) continue;
    const idx = r * C4_COLS + c;
    board[idx] = toMove;
    let v: number;
    if (c4RunAt(board, r, c, toMove) >= 4) {
      v = toMove === me ? WIN - (5 - depth) : -(WIN - (5 - depth));
    } else {
      v = c4Search(board, toMove === me ? opp : me, me, opp, depth - 1, alpha, beta, budget);
    }
    board[idx] = null;
    if (maximizing) {
      if (v > best) best = v;
      if (v > alpha) alpha = v;
    } else {
      if (v < best) best = v;
      if (v < beta) beta = v;
    }
    if (beta <= alpha || budget.spent) break;
  }
  return best === -Infinity || best === Infinity ? c4Eval(board, me, opp) : best;
}

export function chooseConnect4Difficulty(
  board: (string | null)[],
  me: string,
  opp: string,
  difficulty: BotDifficulty,
): { col: number } | null {
  if (!Array.isArray(board) || board.length !== 42) return null;
  const cols = c4OrderedCols(board, me, opp);
  if (cols.length === 0) return null;
  const depth = difficulty === 'easy' ? 3 : difficulty === 'normal' ? 5 : 8;
  const budget = new Budget(200000);
  const scored = cols.map((c) => {
    if (budget.spent) return { item: { col: c }, score: -Infinity };
    const r = c4DropRow(board, c);
    const trial = board.slice();
    trial[r * C4_COLS + c] = me;
    let v: number;
    if (c4RunAt(trial, r, c, me) >= 4) v = WIN;
    else v = c4Search(trial, opp, me, opp, depth - 1, -Infinity, Infinity, budget);
    return { item: { col: c }, score: v };
  });
  return pickBest(scored) ?? null;
}

// =====================================================================
// Gomoku — candidate-pruned alpha-beta (easy 3, normal 3, hard 4;
// easy was depth 2 in v1.4.5 but its leaf evaluation cannot tell an
// open four from a closed four, so it tied blocking an open three
// with ignoring it and lost to easy 5-25 in a 30-game ladder. Easy
// keeps the narrower search (rootK 10 vs normal's 12, deepK 4 vs
// normal's 8), so normal still out-searches it. Hard searches one
// ply deeper (depth 5, deepK 6) AND uses a richer leaf evaluation
// (top-2 DISTINCT lines + double-open-three bonus, `richEval`): the v1.4.5
// hard-vs-normal gap was only 16-14 in 30 games, so depth alone
// was not separating them. Depth 5 matters specifically: a
// double-three win takes exactly 5 plies, so depth 5 sees it as a
// forced win via the leaf five-check. Distinct lines only — the first
// version counted cells, credited one open three as a double threat, and
// hard LOST 13-17 in two ladders. And the leaf evaluation caps an
// unplayed five at an open four (go15EvalLineScore): crediting 100000
// there made depth 5 score 101774, above WIN, and chase phantom fives.)
//
// Full branching (up to 225) is infeasible, so each ply only
// considers empty cells near stones, ranked by their line score,
// top K (easy 10 / normal 12 / hard 12 at the root, 8 deeper).
// =====================================================================

const GO15 = 15;
const GO15_DIRS: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];

function go15LineAt(
  board: (string | null)[],
  idx: number,
  color: string,
  dr: number,
  dc: number,
): { run: number; openEnds: number } {
  const r0 = Math.floor(idx / GO15);
  const c0 = idx % GO15;
  let run = 1;
  let openEnds = 0;
  for (const sign of [1, -1]) {
    let step = 1;
    for (;;) {
      const r = r0 + dr * sign * step;
      const c = c0 + dc * sign * step;
      if (r < 0 || r >= GO15 || c < 0 || c >= GO15) break;
      if (board[r * GO15 + c] !== color) {
        if (board[r * GO15 + c] === null) openEnds++;
        break;
      }
      run++;
      step++;
    }
  }
  return { run, openEnds };
}

function go15LineScore(run: number, openEnds: number): number {
  if (run >= 5) return 100000;
  if (run === 4) return openEnds === 2 ? 8000 : 5000;
  if (run === 3) return openEnds === 2 ? 800 : 150;
  if (run === 2) return openEnds === 2 ? 80 : 15;
  return 0;
}

/** Best line score `color` could make by playing at `idx`. */
function go15CellScore(board: (string | null)[], idx: number, color: string): number {
  let best = 0;
  for (const [dr, dc] of GO15_DIRS) {
    const { run, openEnds } = go15LineAt(board, idx, color, dr, dc);
    best = Math.max(best, go15LineScore(run, openEnds));
  }
  return best;
}

/** Line score for evaluation only: an unplayed five is a threat the
 * side to move will block, not a win — cap it at an open four.
 * (go15CellScore's 100000 is correct for win checks and candidate
 * ranking, where the stone IS placed or the move IS made. But the
 * leaf evaluation runs on a board where nobody has played the five
 * yet, so crediting 100000 there made deeper search chase phantom
 * fives — depth 5 scored 101774, above WIN — and play worse.) */
function go15EvalLineScore(run: number, openEnds: number): number {
  if (run >= 5) return 8000;
  return go15LineScore(run, openEnds);
}

/** Best line score `color` could make by playing at `idx`, for the
 * leaf evaluation (five capped — see go15EvalLineScore). */
function go15EvalCellScore(board: (string | null)[], idx: number, color: string): number {
  let best = 0;
  for (const [dr, dc] of GO15_DIRS) {
    const { run, openEnds } = go15LineAt(board, idx, color, dr, dc);
    best = Math.max(best, go15EvalLineScore(run, openEnds));
  }
  return best;
}

function go15HasStoneNear(board: (string | null)[], idx: number): boolean {
  const r0 = Math.floor(idx / GO15);
  const c0 = idx % GO15;
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || r >= GO15 || c < 0 || c >= GO15) continue;
      if (board[r * GO15 + c] !== null) return true;
    }
  }
  return false;
}

/** Top-K candidate cells, ranked by max(my line score, opp line score). */
function go15Candidates(
  board: (string | null)[],
  me: string,
  opp: string,
  k: number,
): number[] {
  let anyStone = false;
  for (let i = 0; i < 225; i++) {
    if (board[i] !== null) { anyStone = true; break; }
  }
  if (!anyStone) return [112];
  const scored: { idx: number; score: number }[] = [];
  for (let i = 0; i < 225; i++) {
    if (board[i] !== null || !go15HasStoneNear(board, i)) continue;
    scored.push({
      idx: i,
      score: Math.max(go15CellScore(board, i, me), go15CellScore(board, i, opp)),
    });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k).map((s) => s.idx);
}

/**
 * Best line score per distinct line, per side (hard's rich eval).
 * A "line" is identified by direction + the extent of the existing
 * run adjacent to the candidate cell — so the two ends of ONE open
 * three share a key (one threat), while two separate threes get two
 * keys. Counting cells instead (the first version of this eval)
 * credited a single open three as a double threat (+1500) and made
 * hard LOSE to normal 13-17 in two ladders; distinct lines fix it.
 */
function go15ThreatScores(
  board: (string | null)[],
  me: string,
  opp: string,
): { my: number[]; opp: number[] } {
  const myByKey = new Map<string, number>();
  const oppByKey = new Map<string, number>();
  for (const idx of go15Candidates(board, me, opp, 40)) {
    const r0 = Math.floor(idx / GO15);
    const c0 = idx % GO15;
    for (const color of [me, opp] as const) {
      const map = color === me ? myByKey : oppByKey;
      for (let d = 0; d < GO15_DIRS.length; d++) {
        const [dr, dc] = GO15_DIRS[d];
        const { run, openEnds } = go15LineAt(board, idx, color, dr, dc);
        const s = go15EvalLineScore(run, openEnds);
        if (s <= 0) continue;
        // Extent of the existing run adjacent to idx in this
        // direction (idx itself is empty): both ends of one open
        // three see the same run, so they share one key.
        let sr = r0;
        let sc = c0;
        for (;;) {
          const nr = sr - dr;
          const nc = sc - dc;
          if (nr < 0 || nr >= GO15 || nc < 0 || nc >= GO15 || board[nr * GO15 + nc] !== color) break;
          sr = nr;
          sc = nc;
        }
        let er = r0;
        let ec = c0;
        for (;;) {
          const nr = er + dr;
          const nc = ec + dc;
          if (nr < 0 || nr >= GO15 || nc < 0 || nc >= GO15 || board[nr * GO15 + nc] !== color) break;
          er = nr;
          ec = nc;
        }
        const key = `${d}:${(sr + dr) * GO15 + (sc + dc)}-${(er - dr) * GO15 + (ec - dc)}`;
        const prev = map.get(key) ?? 0;
        if (s > prev) map.set(key, s);
      }
    }
  }
  return {
    my: [...myByKey.values()].sort((a, b) => b - a),
    opp: [...oppByKey.values()].sort((a, b) => b - a),
  };
}

/** Leaf evaluation: best lines either side can make next. */
function go15Eval(board: (string | null)[], me: string, opp: string, rich = false): number {
  if (!rich) {
    let myBest = 0;
    let oppBest = 0;
    for (const idx of go15Candidates(board, me, opp, 40)) {
      myBest = Math.max(myBest, go15EvalCellScore(board, idx, me));
      oppBest = Math.max(oppBest, go15EvalCellScore(board, idx, opp));
    }
    return myBest - oppBest * 1.05;
  }
  // Rich (hard only): the second-best DISTINCT line matters too — a
  // position with two open threes is nearly a forced win, while the
  // plain max-only evaluation cannot see it at all.
  const { my: myLines, opp: oppLines } = go15ThreatScores(board, me, opp);
  const myVal = (myLines[0] ?? 0) + 0.5 * (myLines[1] ?? 0);
  const oppVal = (oppLines[0] ?? 0) + 0.5 * (oppLines[1] ?? 0);
  let s = myVal - oppVal * 1.05;
  if ((myLines[0] ?? 0) >= 800 && (myLines[1] ?? 0) >= 800) s += 1500;
  if ((oppLines[0] ?? 0) >= 800 && (oppLines[1] ?? 0) >= 800) s -= 1500;
  return s;
}

/**
 * Candidate-pruned alpha-beta. `deepK` is how many candidate cells
 * each ply below the root considers (the root uses its own K):
 * hard 8, normal 8, easy 4 — the narrower reply search is what keeps
 * easy below normal now that both search depth 3 (rootK alone barely
 * mattered: 12 vs 6 still played even at 14-15 in 30 games).
 */
function go15Search(
  board: (string | null)[],
  toMove: string,
  me: string,
  opp: string,
  depth: number,
  alpha: number,
  beta: number,
  budget: Budget,
  deepK = 8,
  richEval = false,
): number {
  if (depth <= 0 || !budget.take()) {
    // At the leaf it is `toMove`'s turn: if that side can complete
    // five right now, the game is over in its favour — the plain
    // line evaluation below would credit the same threat to the
    // side that moves second, which is wrong.
    for (const idx of go15Candidates(board, me, opp, 40)) {
      if (go15CellScore(board, idx, toMove) >= 100000) {
        return toMove === me ? WIN : -WIN;
      }
    }
    return go15Eval(board, me, opp, richEval);
  }
  const maximizing = toMove === me;
  let best = maximizing ? -Infinity : Infinity;
  for (const idx of go15Candidates(board, me, opp, deepK)) {
    board[idx] = toMove;
    let v: number;
    if (go15CellScore(board, idx, toMove) >= 100000) {
      // The placed stone completes five (the cell score is measured
      // with the stone on the board — run>=5 scores 100000).
      v = toMove === me ? WIN : -WIN;
    } else {
      v = go15Search(board, toMove === me ? opp : me, me, opp, depth - 1, alpha, beta, budget, deepK, richEval);
    }
    board[idx] = null;
    if (maximizing) {
      if (v > best) best = v;
      if (v > alpha) alpha = v;
    } else {
      if (v < best) best = v;
      if (v < beta) beta = v;
    }
    if (beta <= alpha || budget.spent) break;
  }
  return best === -Infinity || best === Infinity ? go15Eval(board, me, opp, richEval) : best;
}

export function chooseGomokuDifficulty(
  board: (string | null)[],
  me: string,
  opp: string,
  difficulty: BotDifficulty,
): { idx: number } | null {
  if (!Array.isArray(board) || board.length !== 225) return null;
  const empty: number[] = [];
  for (let i = 0; i < 225; i++) if (board[i] === null) empty.push(i);
  if (empty.length === 0) return null;
  if (empty.length === 1) return { idx: empty[0] };
  const depth = difficulty === 'hard' ? 5 : 3;
  const budget = new Budget(difficulty === 'hard' ? 60000 : 20000);
  const rootK = difficulty === 'easy' ? 10 : 12;
  // Hard needs a wide-enough reply set at depth 5 to see the
  // opponent's blocks; deepK 6 keeps the node count (~12×6^4 ≈
  // 16k leaves) inside the budget. A double-three win takes exactly
  // 5 plies, so depth 5 sees it as a forced win via the leaf
  // five-check instead of relying on the eval heuristic.
  const deepK = difficulty === 'hard' ? 6 : difficulty === 'easy' ? 4 : 8;
  const richEval = difficulty === 'hard';
  const scored = go15Candidates(board, me, opp, rootK).map((idx) => {
    // Once the budget is spent, later root moves get no search at
    // all (score -Infinity) instead of a misleading shallow value.
    if (budget.spent) return { item: { idx }, score: -Infinity };
    const trial = board.slice();
    trial[idx] = me;
    let v: number;
    if (go15CellScore(trial, idx, me) >= 100000) v = WIN;
    else v = go15Search(trial, opp, me, opp, depth - 1, -Infinity, Infinity, budget, deepK, richEval);
    return { item: { idx }, score: v };
  });
  return pickBest(scored) ?? null;
}

// =====================================================================
// SOS — alpha-beta with "score keeps the turn" (easy 2, normal 3, hard 4)
// =====================================================================

const SOS_SIZE = 10;
const SOS_DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1]];

function sosTripletsThrough(idx: number): number[][] {
  const r0 = Math.floor(idx / SOS_SIZE);
  const c0 = idx % SOS_SIZE;
  const out: number[][] = [];
  for (const [dr, dc] of SOS_DIRS) {
    for (let k = 0; k < 3; k++) {
      const sr = r0 - dr * k;
      const sc = c0 - dc * k;
      const er = sr + dr * 2;
      const ec = sc + dc * 2;
      if (sr < 0 || sr >= SOS_SIZE || sc < 0 || sc >= SOS_SIZE) continue;
      if (er < 0 || er >= SOS_SIZE || ec < 0 || ec >= SOS_SIZE) continue;
      out.push([sr * SOS_SIZE + sc, (sr + dr) * SOS_SIZE + (sc + dc), er * SOS_SIZE + ec]);
    }
  }
  return out;
}

function sosCompletionsAt(board: (string | null)[], idx: number, letter: 'S' | 'O'): number {
  let n = 0;
  for (const [a, b, c] of sosTripletsThrough(idx)) {
    const cells: (string | null)[] = [board[a], board[b], board[c]];
    const pos = [a, b, c].indexOf(idx);
    cells[pos] = letter;
    if (cells[0] === 'S' && cells[1] === 'O' && cells[2] === 'S') n++;
  }
  return n;
}

/** Would placing `letter` at `idx` set up a completion nearby?
 *  Only cells within Chebyshev distance 2 of `idx` can be affected
 *  (a triplet spans at most 2 cells), so the scan stays local. */
function sosSetupAt(board: (string | null)[], idx: number, letter: 'S' | 'O'): number {
  const trial = board.slice();
  trial[idx] = letter;
  const r0 = Math.floor(idx / 10);
  const c0 = idx % 10;
  let n = 0;
  for (let r = Math.max(0, r0 - 2); r <= Math.min(9, r0 + 2); r++) {
    for (let c = Math.max(0, c0 - 2); c <= Math.min(9, c0 + 2); c++) {
      const i = r * 10 + c;
      if (trial[i] !== null) continue;
      n += sosCompletionsAt(trial, i, 'S') + sosCompletionsAt(trial, i, 'O');
    }
  }
  return n;
}

function sosCandidates(
  board: (string | null)[],
  k: number,
): { idx: number; letter: 'S' | 'O' }[] {
  const scored: { idx: number; letter: 'S' | 'O'; score: number }[] = [];
  for (let i = 0; i < 100; i++) {
    if (board[i] !== null) continue;
    for (const letter of ['S', 'O'] as const) {
      const completions = sosCompletionsAt(board, i, letter);
      if (completions > 0) {
        scored.push({ idx: i, letter, score: 1000 + completions * 100 });
        continue;
      }
      // Only consider cells adjacent to an existing letter — a lone
      // move in empty space cannot matter within 2–3 plies.
      let adjacent = false;
      const r0 = Math.floor(i / 10);
      const c0 = i % 10;
      for (let dr = -1; dr <= 1 && !adjacent; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= 10 || c < 0 || c >= 10) continue;
          if (board[r * 10 + c] !== null) { adjacent = true; break; }
        }
      }
      if (!adjacent) continue;
      // Setting up a completion the opponent can take is bad; doing
      // it for myself next turn is good only if the opponent cannot
      // take it first — approximate with a small penalty.
      const setup = sosSetupAt(board, i, letter);
      scored.push({ idx: i, letter, score: -setup * 5 });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k).map(({ idx, letter }) => ({ idx, letter }));
}

/**
 * Score difference (me − opp) achievable from here on, from `me`'s
 * perspective. Scoring moves keep the turn, so the next player
 * depends on the completions of the move just played.
 */
function sosSearch(
  board: (string | null)[],
  toMove: string,
  me: string,
  opp: string,
  depth: number,
  alpha: number,
  beta: number,
  budget: Budget,
): number {
  if (depth <= 0 || !budget.take()) return 0;
  const maximizing = toMove === me;
  let best = maximizing ? -Infinity : Infinity;
  let any = false;
  for (const { idx, letter } of sosCandidates(board, 12)) {
    any = true;
    const completions = sosCompletionsAt(board, idx, letter);
    board[idx] = letter;
    const reward = toMove === me ? completions : -completions;
    const nextToMove = completions > 0 ? toMove : toMove === me ? opp : me;
    const v = reward + sosSearch(board, nextToMove, me, opp, depth - 1, alpha, beta, budget);
    board[idx] = null;
    if (maximizing) {
      if (v > best) best = v;
      if (v > alpha) alpha = v;
    } else {
      if (v < best) best = v;
      if (v < beta) beta = v;
    }
    if (beta <= alpha || budget.spent) break;
  }
  return any ? best : 0;
}

export function chooseSosDifficulty(
  board: (string | null)[],
  difficulty: BotDifficulty,
): { idx: number; letter: 'S' | 'O' } | null {
  if (!Array.isArray(board) || board.length !== 100) return null;
  const empty: number[] = [];
  for (let i = 0; i < 100; i++) if (board[i] === null) empty.push(i);
  if (empty.length === 0) return null;
  const depth = difficulty === 'easy' ? 2 : difficulty === 'normal' ? 3 : 4;
  const budget = new Budget(difficulty === 'hard' ? 40000 : 20000);
  const scored = sosCandidates(board, 16).map(({ idx, letter }) => {
    // Once the budget is spent, later root moves get no search at
    // all (score -Infinity) instead of a misleading shallow value.
    if (budget.spent) return { item: { idx, letter }, score: -Infinity };
    const completions = sosCompletionsAt(board, idx, letter);
    const trial = board.slice();
    trial[idx] = letter;
    const nextToMove = completions > 0 ? 'me' : 'opp';
    const v = completions + sosSearch(trial, nextToMove, 'me', 'opp', depth - 1, -Infinity, Infinity, budget);
    return { item: { idx, letter }, score: v };
  });
  return pickBest(scored) ?? null;
}

// =====================================================================
// Dots & Boxes — alpha-beta with "box keeps the turn" (easy 2, normal 3, hard 4)
// =====================================================================

function dotsBoxEdges(r: number, c: number): [number, number, number, number] {
  return [r * 5 + c, (r + 1) * 5 + c, c * 5 + r, (c + 1) * 5 + r];
}

function dotsBoxSides(h: readonly boolean[], v: readonly boolean[], r: number, c: number): number {
  const [ht, hb, vl, vr] = dotsBoxEdges(r, c);
  return (h[ht] ? 1 : 0) + (h[hb] ? 1 : 0) + (v[vl] ? 1 : 0) + (v[vr] ? 1 : 0);
}

function dotsEdgeBoxes(isHorizontal: boolean, idx: number): [number, number][] {
  const out: [number, number][] = [];
  if (isHorizontal) {
    const r = Math.floor(idx / 5);
    const c = idx % 5;
    if (r > 0) out.push([r - 1, c]);
    if (r < 5) out.push([r, c]);
  } else {
    const c = Math.floor(idx / 5);
    const r = idx % 5;
    if (c > 0) out.push([r, c - 1]);
    if (c < 5) out.push([r, c]);
  }
  return out;
}

/** Boxes this edge would complete on the current edges. */
function dotsCompletionsAt(h: boolean[], v: boolean[], isHorizontal: boolean, idx: number): number {
  let n = 0;
  for (const [r, c] of dotsEdgeBoxes(isHorizontal, idx)) {
    if (dotsBoxSides(h, v, r, c) === 3) n++;
  }
  return n;
}

/** Boxes left with exactly 3 sides after this edge is drawn (gifts for the next player). */
function dotsGiftsAfter(h: boolean[], v: boolean[], isHorizontal: boolean, idx: number): number {
  const nh = h.slice();
  const nv = v.slice();
  if (isHorizontal) nh[idx] = true;
  else nv[idx] = true;
  let n = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (dotsBoxSides(nh, nv, r, c) === 3) n++;
    }
  }
  return n;
}

function dotsCandidates(
  h: boolean[],
  v: boolean[],
  k: number,
): { isHorizontal: boolean; idx: number }[] {
  const scored: { isHorizontal: boolean; idx: number; score: number }[] = [];
  for (let i = 0; i < 30; i++) {
    for (const isHorizontal of [true, false]) {
      if (isHorizontal ? h[i] : v[i]) continue;
      const completions = dotsCompletionsAt(h, v, isHorizontal, i);
      const gifts = dotsGiftsAfter(h, v, isHorizontal, i);
      scored.push({
        isHorizontal,
        idx: i,
        score: completions * 100 - gifts * 10,
      });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k).map(({ isHorizontal, idx }) => ({ isHorizontal, idx }));
}

/** Score difference (me − opp) achievable from here on, `me` perspective. */
function dotsSearch(
  h: boolean[],
  v: boolean[],
  toMove: string,
  me: string,
  opp: string,
  depth: number,
  alpha: number,
  beta: number,
  budget: Budget,
): number {
  if (depth <= 0 || !budget.take()) return 0;
  const maximizing = toMove === me;
  let best = maximizing ? -Infinity : Infinity;
  let any = false;
  for (const { isHorizontal, idx } of dotsCandidates(h, v, 12)) {
    any = true;
    const completions = dotsCompletionsAt(h, v, isHorizontal, idx);
    if (isHorizontal) h[idx] = true;
    else v[idx] = true;
    const reward = toMove === me ? completions : -completions;
    const nextToMove = completions > 0 ? toMove : toMove === me ? opp : me;
    const val = reward + dotsSearch(h, v, nextToMove, me, opp, depth - 1, alpha, beta, budget);
    if (isHorizontal) h[idx] = false;
    else v[idx] = false;
    if (maximizing) {
      if (val > best) best = val;
      if (val > alpha) alpha = val;
    } else {
      if (val < best) best = val;
      if (val < beta) beta = val;
    }
    if (beta <= alpha || budget.spent) break;
  }
  return any ? best : 0;
}

export function chooseDotsDifficulty(
  h: boolean[],
  v: boolean[],
  difficulty: BotDifficulty,
): { isHorizontal: boolean; idx: number } | null {
  if (!Array.isArray(h) || h.length !== 30 || !Array.isArray(v) || v.length !== 30) return null;
  const depth = difficulty === 'easy' ? 2 : difficulty === 'normal' ? 3 : 4;
  const budget = new Budget(difficulty === 'hard' ? 40000 : 20000);
  const scored = dotsCandidates(h, v, 16).map(({ isHorizontal, idx }) => {
    // Once the budget is spent, later root moves get no search at
    // all (score -Infinity) instead of a misleading shallow value.
    if (budget.spent) return { item: { isHorizontal, idx }, score: -Infinity };
    const completions = dotsCompletionsAt(h, v, isHorizontal, idx);
    const nh = h.slice();
    const nv = v.slice();
    if (isHorizontal) nh[idx] = true;
    else nv[idx] = true;
    const nextToMove = completions > 0 ? 'me' : 'opp';
    const val = completions + dotsSearch(nh, nv, nextToMove, 'me', 'opp', depth - 1, -Infinity, Infinity, budget);
    return { item: { isHorizontal, idx }, score: val };
  });
  return pickBest(scored) ?? null;
}

// =====================================================================
// Reversi — alpha-beta + positional weights + mobility (easy 3, normal 5, hard 6)
// =====================================================================

const REVERSI_WEIGHTS: number[] = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
];

function reversiApply(
  board: (Color | null)[],
  idx: number,
  color: Color,
  opp: Color,
): (Color | null)[] {
  // Flips must be computed on the board BEFORE the disc is placed
  // (reversiFlips returns [] for an occupied cell).
  const flips = reversiFlips(board, idx, color, opp);
  const next = board.slice();
  next[idx] = color;
  for (const f of flips) next[f] = color;
  return next;
}

function reversiEval(board: (Color | null)[], me: Color, opp: Color, rich = false): number {
  let s = 0;
  let myDiscs = 0;
  let oppDiscs = 0;
  let empty = 0;
  for (let i = 0; i < 64; i++) {
    const c = board[i];
    if (c === me) { s += REVERSI_WEIGHTS[i]; myDiscs++; }
    else if (c === opp) { s -= REVERSI_WEIGHTS[i]; oppDiscs++; }
    else empty++;
  }
  if (rich) {
    // Corner-adjacency danger (hard only): an X-square (diagonal to
    // a corner) or C-square (edge-adjacent) is a liability while its
    // corner is empty — occupying it hands the opponent the corner.
    // [corner, [square, penalty]...]
    const cornerAdj: [number, [number, number][]][] = [
      [0, [[1, -12], [8, -12], [9, -25]]],
      [7, [[6, -12], [15, -12], [14, -25]]],
      [56, [[48, -12], [57, -12], [49, -25]]],
      [63, [[55, -12], [62, -12], [54, -25]]],
    ];
    for (const [corner, adj] of cornerAdj) {
      if (board[corner] !== null) continue;
      for (const [sq, w] of adj) {
        if (board[sq] === me) s += w;
        else if (board[sq] === opp) s -= w;
      }
    }
  }
  const myMob = reversiLegalMoves(board, me, opp).length;
  const oppMob = reversiLegalMoves(board, opp, me).length;
  s += (myMob - oppMob) * 8;
  // Disc count only matters in the endgame.
  if (empty <= 12) s += (myDiscs - oppDiscs) * 10;
  return s;
}

function reversiSearch(
  board: (Color | null)[],
  toMove: Color,
  me: Color,
  opp: Color,
  depth: number,
  alpha: number,
  beta: number,
  budget: Budget,
  rich = false,
): number {
  const moves = reversiLegalMoves(board, toMove, toMove === me ? opp : me);
  if (moves.length === 0) {
    const other: Color = toMove === me ? opp : me;
    const otherMoves = reversiLegalMoves(board, other, toMove);
    if (otherMoves.length === 0) {
      // Game over: disc difference decides.
      let d = 0;
      for (const c of board) {
        if (c === me) d++;
        else if (c === opp) d--;
      }
      return d * 100;
    }
    if (depth <= 0 || !budget.take()) return reversiEval(board, me, opp, rich);
    return reversiSearch(board, other, me, opp, depth - 1, alpha, beta, budget, rich);
  }
  if (depth <= 0 || !budget.take()) return reversiEval(board, me, opp, rich);
  const maximizing = toMove === me;
  let best = maximizing ? -Infinity : Infinity;
  // Best squares first (corners, then edges): sharper pruning.
  const ordered = [...moves].sort((a, b) => REVERSI_WEIGHTS[b] - REVERSI_WEIGHTS[a]);
  for (const idx of ordered) {
    const next = reversiApply(board, idx, toMove, toMove === me ? opp : me);
    const v = reversiSearch(next, toMove === me ? opp : me, me, opp, depth - 1, alpha, beta, budget, rich);
    if (maximizing) {
      if (v > best) best = v;
      if (v > alpha) alpha = v;
    } else {
      if (v < best) best = v;
      if (v < beta) beta = v;
    }
    if (beta <= alpha || budget.spent) break;
  }
  return best;
}

export function chooseReversiDifficulty(
  board: (string | null)[],
  me: string,
  opp: string,
  difficulty: BotDifficulty,
): { idx: number } | { pass: true } | null {
  if (!Array.isArray(board) || board.length !== 64) return null;
  const b = board as (Color | null)[];
  const mine = me as Color;
  const theirs = opp as Color;
  const moves = reversiLegalMoves(b, mine, theirs);
  if (moves.length === 0) return { pass: true };
  const depth = difficulty === 'easy' ? 3 : difficulty === 'normal' ? 5 : 6;
  const budget = new Budget(difficulty === 'hard' ? 150000 : 80000);
  const rich = difficulty === 'hard';
  // Best squares first, so the good moves are searched before the
  // node budget can run out.
  const ordered = [...moves].sort((a, b) => REVERSI_WEIGHTS[b] - REVERSI_WEIGHTS[a]);
  const scored = ordered.map((idx) => {
    if (budget.spent) return { item: { idx }, score: -Infinity };
    const next = reversiApply(b, idx, mine, theirs);
    const v = reversiSearch(next, theirs, mine, theirs, depth - 1, -Infinity, Infinity, budget, rich);
    return { item: { idx }, score: v };
  });
  return pickBest(scored) ?? null;
}

// =====================================================================
// Go — 1-ply safety (easy) / + opponent-reply check (normal) /
// 3-ply: best reply, then my best answer to it (hard)
// =====================================================================

// v1.4.25: size derived from board.length (81 -> 9, 361 -> 19); the
// helper names keep their historical "9" suffix.
function goNeighbors9(idx: number, size: number): number[] {
  const r = Math.floor(idx / size);
  const c = idx % size;
  const n: number[] = [];
  if (r > 0) n.push((r - 1) * size + c);
  if (r < size - 1) n.push((r + 1) * size + c);
  if (c > 0) n.push(r * size + (c - 1));
  if (c < size - 1) n.push(r * size + (c + 1));
  return n;
}

function goBoardSize(board: unknown[]): number {
  return Math.round(Math.sqrt(board.length)) || 9;
}

function goGroup9(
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
    for (const n of goNeighbors9(curr, goBoardSize(board))) {
      if (board[n] === null) liberties.add(n);
      else if (board[n] === color && !stones.has(n)) {
        stones.add(n);
        queue.push(n);
      }
    }
  }
  return { stones, liberties };
}

/**
 * Score one Go move for `me` on `board` (the move itself is legal —
 * `checkGoMove` said so). Captures and atari dominate; a move that
 * leaves my own group with exactly one liberty is self-atari and is
 * penalised unless it captures; rescuing one of my groups from atari
 * is a bonus. `rich` (hard only) adds a bonus for connecting two or
 * more of my own groups. Returns the score plus the simulated board.
 */
function goScoreMove(
  board: (Color | null)[],
  idx: number,
  me: Color,
  rich = false,
): { score: number; sim: (Color | null)[]; captures: number } {
  const { captures, isSuicide } = checkGoMove(board, idx, me);
  if (isSuicide) return { score: -Infinity, sim: board, captures: 0 };
  const sim: (Color | null)[] = [...board];
  sim[idx] = me;
  for (const s of captures) sim[s] = null;
  const own = goGroup9(sim as (string | null)[], idx);
  // Was any of my neighbouring groups in atari before this move?
  let rescued = 0;
  const seenAtari = new Set<number>();
  for (const n of goNeighbors9(idx, goBoardSize(board))) {
    if (board[n] !== me) continue;
    const g = goGroup9(board as (string | null)[], n);
    if (g.liberties.size === 1) {
      let min = Infinity;
      for (const s of g.stones) if (s < min) min = s;
      if (!seenAtari.has(min)) {
        seenAtari.add(min);
        if (own.liberties.size > 1) rescued++;
      }
    }
  }
  const atariGroups = new Set<number>();
  for (const n of goNeighbors9(idx, goBoardSize(board))) {
    const p = sim[n];
    if (p && p !== me) {
      const g = goGroup9(sim as (string | null)[], n);
      if (g.liberties.size === 1) {
        let min = Infinity;
        for (const s of g.stones) if (s < min) min = s;
        atariGroups.add(min);
      }
    }
  }
  let score = captures.size * 10 + atariGroups.size * 3 + rescued * 4;
  score += Math.max(0, own.liberties.size - 1) * 0.5;
  if (rich) {
    // Connecting two or more of my own groups: the merged group is
    // harder to attack than the separate ones.
    const seenGroups = new Set<number>();
    for (const n of goNeighbors9(idx, goBoardSize(board))) {
      if (board[n] !== me) continue;
      const g = goGroup9(board as (string | null)[], n);
      let min = Infinity;
      for (const s of g.stones) if (s < min) min = s;
      seenGroups.add(min);
    }
    if (seenGroups.size >= 2) score += (seenGroups.size - 1) * 4;
  }
  if (own.liberties.size === 1 && captures.size === 0) {
    // Self-atari: the opponent takes the last liberty next move and
    // captures this whole group. Penalise by group size.
    score -= 6 + own.stones.size * 2;
  }
  return { score, sim, captures: captures.size };
}

/** Best 1-ply move for `color` on `board`: its score and the board after it. */
function goBestReply(board: (Color | null)[], color: Color, rich = false): { score: number; sim: (Color | null)[] | null } {
  let best = -Infinity;
  let bestSim: (Color | null)[] | null = null;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== null) continue;
    const { score, sim } = goScoreMove(board, i, color, rich);
    if (score > best) {
      best = score;
      bestSim = sim;
    }
  }
  return { score: best === -Infinity ? 0 : best, sim: bestSim };
}

/** Best 1-ply score the opponent could get on `board` (for normal's reply check). */
function goBestReplyScore(board: (Color | null)[], opp: Color, rich = false): number {
  return goBestReply(board, opp, rich).score;
}

export function chooseGoDifficulty(
  board: (string | null)[],
  me: string,
  opp: string,
  difficulty: BotDifficulty,
): { idx: number } | { pass: true } | null {
  if (!Array.isArray(board) || (board.length !== 81 && board.length !== 361)) return null;
  const b = board as (Color | null)[];
  const mine = me as Color;
  const theirs = opp as Color;
  const rich = difficulty === 'hard';
  const scored: { item: { idx: number }; score: number; sim: (Color | null)[] }[] = [];
  for (let i = 0; i < board.length; i++) {
    if (b[i] !== null) continue;
    const { score, sim } = goScoreMove(b, i, mine, rich);
    if (score === -Infinity) continue;
    scored.push({ item: { idx: i }, score, sim });
  }
  if (scored.length === 0) return { pass: true };
  if (difficulty === 'easy') {
    return pickBest(scored.map(({ item, score }) => ({ item, score }))) ?? null;
  }
  // Normal: for the 6 best 1-ply moves, subtract the opponent's best
  // reply score — a "strong-looking" capture that lets the opponent
  // capture more next move is not played.
  const top = [...scored].sort((a, b) => b.score - a.score).slice(0, 6);
  if (difficulty === 'normal') {
    const normal = top.map(({ item, score, sim }) => ({
      item,
      score: score - 0.7 * goBestReplyScore(sim, theirs),
    }));
    return pickBest(normal) ?? null;
  }
  // Hard: 3-ply. After the opponent's best reply, my best answer to
  // it counts too — a move whose reply the opponent cannot punish
  // is worth more than one that only looks good for one ply.
  const hard = top.map(({ item, score, sim }) => {
    const reply = goBestReply(sim, theirs, rich);
    let v = score - 0.7 * reply.score;
    if (reply.sim) {
      v += 0.5 * goBestReplyScore(reply.sim, mine, rich);
    }
    return { item, score: v };
  });
  return pickBest(hard) ?? null;
}

// =====================================================================
// Chess — alpha-beta + material + piece-square tables (easy 2,
// normal 3, hard iterative 2→3→4 with capture quiescence)
// No Stockfish: plain TypeScript search, deliberately depth-capped.
// =====================================================================

const CHESS_VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Piece-square tables, white perspective, row 0 = rank 8.
const PST: Record<string, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

/** Static evaluation from White's perspective (centipawns). */
function chessEval(chess: Chess): number {
  let s = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r]?.[c];
      if (!piece) continue;
      const v = (CHESS_VALUES[piece.type] ?? 0) + (PST[piece.type]?.[piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c] ?? 0);
      s += piece.color === 'w' ? v : -v;
    }
  }
  return s;
}

function chessSearch(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  budget: Budget,
  useQuiescence = false,
): number {
  if (chess.isCheckmate()) return -(WIN - (3 - depth) * 10);
  if (chess.isStalemate() || chess.isDraw()) return 0;
  if (depth <= 0 || !budget.take()) {
    if (useQuiescence) return chessQuiescence(chess, alpha, beta, budget, 6);
    const v = chessEval(chess);
    return chess.turn() === 'w' ? v : -v;
  }
  const moves = chess.moves({ verbose: true });
  // Captures first (MVV-LVA-ish): most valuable victim first.
  moves.sort((a, b) => (CHESS_VALUES[b.captured ?? ''] ?? 0) - (CHESS_VALUES[a.captured ?? ''] ?? 0));
  let best = -Infinity;
  for (const m of moves) {
    chess.move(m);
    const v = -chessSearch(chess, depth - 1, -beta, -alpha, budget, useQuiescence);
    chess.undo();
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta || budget.spent) break;
  }
  return best === -Infinity ? 0 : best;
}

/**
 * Capture-only quiescence search: at a depth limit the static
 * evaluation is meaningless while captures are still hanging, so
 * keep searching captures (at most 6 more plies, sharing the same
 * node budget) until the position is quiet. This is what stops hard
 * from grabbing a "free" piece that is really a poisoned capture
 * one exchange past the horizon.
 */
function chessQuiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  budget: Budget,
  qdepth: number,
): number {
  if (chess.isCheckmate()) return -WIN;
  if (chess.isStalemate() || chess.isDraw()) return 0;
  const standPat = chess.turn() === 'w' ? chessEval(chess) : -chessEval(chess);
  if (qdepth <= 0) return standPat;
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;
  const captures = chess.moves({ verbose: true }).filter((m) => m.captured);
  captures.sort((a, b) => (CHESS_VALUES[b.captured ?? ''] ?? 0) - (CHESS_VALUES[a.captured ?? ''] ?? 0));
  for (const m of captures) {
    if (!budget.take()) break;
    chess.move(m);
    const v = -chessQuiescence(chess, -beta, -alpha, budget, qdepth - 1);
    chess.undo();
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
    if (budget.spent) break;
  }
  return alpha;
}

function chessRootMoveKey(m: { from: string; to: string; promotion?: string }): string {
  return `${m.from}${m.to}${m.promotion ?? ''}`;
}

export function chooseChessDifficulty(
  fen: string,
  difficulty: BotDifficulty,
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
  // chess.js move generation + board() evaluation is the slowest
  // search in this module (~0.14ms/node in Node): the node budget
  // AND the wall-clock cap below keep one bot-move call near ~1s.
  const ordered = [...moves].sort(
    (a, b) => (CHESS_VALUES[b.captured ?? ''] ?? 0) - (CHESS_VALUES[a.captured ?? ''] ?? 0),
  );
  if (difficulty !== 'hard') {
    // Easy 2 / normal 3: exactly the v1.4.5 normal / hard searches
    // (no quiescence) — the shift, nothing more.
    const depth = difficulty === 'normal' ? 3 : 2;
    const budget = new Budget(
      difficulty === 'normal' ? 12000 : 8000,
      difficulty === 'normal' ? 1000 : 800,
    );
    const scored: { item: { from: string; to: string; promotion?: string }; score: number }[] = [];
    for (const m of ordered) {
      // Once the budget is spent, stop: later root moves get no search
      // instead of a misleading shallow value.
      if (budget.spent) break;
      chess.move(m);
      let v: number;
      if (chess.isCheckmate()) v = WIN;
      else v = -chessSearch(chess, depth - 1, -Infinity, Infinity, budget);
      chess.undo();
      scored.push({
        item: {
          from: m.from,
          to: m.to,
          ...(m.promotion ? { promotion: m.promotion } : {}),
        },
        score: v,
      });
    }
    return pickBest(scored) ?? null;
  }
  // Hard: iterative deepening 2 → 3 → 4 with capture quiescence,
  // one shared 1800ms / 60000-node budget (the deadline is checked
  // every 256 nodes, so the call lands just over 1800ms and stays
  // under ~2s wall-clock). A depth only counts when every root move
  // was searched at that depth; when the budget runs out mid-iteration
  // the partial iteration is discarded and the last completed depth
  // stands (so a slow middlegame position falls back to depth 3 +
  // quiescence instead of timing out).
  const budget = new Budget(60000, 1800);
  let best: { item: { from: string; to: string; promotion?: string }; score: number }[] | null = null;
  let prevScore = new Map<string, number>();
  for (const depth of [2, 3, 4]) {
    if (budget.spent) break;
    // Best move from the previous iteration first (iterative
    // deepening move ordering).
    const rootMoves = [...ordered].sort(
      (a, b) => (prevScore.get(chessRootMoveKey(b)) ?? 0) - (prevScore.get(chessRootMoveKey(a)) ?? 0),
    );
    const scored: { item: { from: string; to: string; promotion?: string }; score: number }[] = [];
    let completed = true;
    for (const m of rootMoves) {
      if (budget.spent) { completed = false; break; }
      chess.move(m);
      let v: number;
      if (chess.isCheckmate()) v = WIN;
      else v = -chessSearch(chess, depth - 1, -Infinity, Infinity, budget, true);
      chess.undo();
      scored.push({
        item: {
          from: m.from,
          to: m.to,
          ...(m.promotion ? { promotion: m.promotion } : {}),
        },
        score: v,
      });
    }
    if (!completed || scored.length !== rootMoves.length) break;
    best = scored;
    prevScore = new Map(scored.map((s) => [chessRootMoveKey(s.item), s.score]));
  }
  return (best ? pickBest(best) : null) ?? null;
}

// =====================================================================
// Checkers — alpha-beta + material + advancement (easy 3, normal 5, hard 6)
// =====================================================================

function checkersPieceColor(piece: string): string {
  return piece.split('_')[0];
}

function checkersIsKing(piece: string): boolean {
  return piece.split('_')[1] === 'k';
}

function checkersIsJump(from: number, to: number): boolean {
  return Math.abs(from - to) > 13;
}

function checkersApply(
  board: (string | null)[],
  from: number,
  to: number,
  bottom: Color,
): (string | null)[] {
  const next = board.slice();
  const piece = next[from] as string;
  next[to] = piece;
  next[from] = null;
  if (checkersIsJump(from, to)) {
    next[from + Math.floor((to - from) / 2)] = null;
  }
  const toRow = Math.floor(to / 8);
  const color = checkersPieceColor(piece);
  if (!checkersIsKing(piece)) {
    if ((color === bottom && toRow === 0) || (color !== bottom && toRow === 7)) {
      next[to] = `${color}_k`;
    }
  }
  return next;
}

function checkersEval(board: (string | null)[], me: string, opp: string, bottom: Color, rich = false): number {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (!piece) continue;
    const color = checkersPieceColor(piece);
    const king = checkersIsKing(piece);
    const row = Math.floor(i / 8);
    let v = king ? 175 : 100;
    if (!king) {
      // Advancement toward promotion (bottom moves toward row 0).
      v += color === bottom ? (7 - row) * 5 : row * 5;
      if (rich) {
        // Back-rank guard (hard only): a piece on its own back rank
        // blocks the opponent's promotion path.
        if ((color === bottom && row === 7) || (color !== bottom && row === 0)) v += 6;
      }
    }
    s += color === me ? v : -v;
  }
  void opp;
  return s;
}

function checkersHasMoves(board: (string | null)[], color: string, bottom: Color): boolean {
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (piece && checkersPieceColor(piece) === color && checkersValidMoves(i, board, bottom).length > 0) {
      return true;
    }
  }
  return false;
}

function checkersSearch(
  board: (string | null)[],
  toMove: string,
  me: string,
  opp: string,
  bottom: Color,
  depth: number,
  alpha: number,
  beta: number,
  budget: Budget,
  rich = false,
): number {
  if (depth <= 0 || !budget.take()) return checkersEval(board, me, opp, bottom, rich);
  const maximizing = toMove === me;
  let best = maximizing ? -Infinity : Infinity;
  let any = false;
  // Jumps first: captures dominate checkers, so they prune best.
  const moves: { from: number; to: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (!piece || checkersPieceColor(piece) !== toMove) continue;
    for (const to of checkersValidMoves(i, board, bottom)) moves.push({ from: i, to });
  }
  moves.sort((a, b) => Number(checkersIsJump(b.from, b.to)) - Number(checkersIsJump(a.from, a.to)));
  for (const { from, to } of moves) {
    any = true;
    const next = checkersApply(board, from, to, bottom);
    const other = toMove === me ? opp : me;
    let v: number;
    // Opponent wiped out or blocked: terminal win for the mover.
    let oppPieces = 0;
    for (const cell of next) {
      if (cell && checkersPieceColor(cell) === other) oppPieces++;
    }
    if (oppPieces === 0 || !checkersHasMoves(next, other, bottom)) {
      v = toMove === me ? WIN : -WIN;
    } else {
      v = checkersSearch(next, other, me, opp, bottom, depth - 1, alpha, beta, budget, rich);
    }
    if (maximizing) {
      if (v > best) best = v;
      if (v > alpha) alpha = v;
    } else {
      if (v < best) best = v;
      if (v < beta) beta = v;
    }
    if (beta <= alpha || budget.spent) break;
  }
  return any ? best : (maximizing ? -WIN : WIN);
}

export function chooseCheckersDifficulty(
  board: (string | null)[],
  me: string,
  opp: string,
  bottom: string,
  difficulty: BotDifficulty,
): { from: number; to: number } | null {
  if (!Array.isArray(board) || board.length !== 64) return null;
  const b = board as (string | null)[];
  const bottomColor = bottom as Color;
  const depth = difficulty === 'easy' ? 3 : difficulty === 'normal' ? 5 : 6;
  const budget = new Budget(difficulty === 'hard' ? 120000 : 80000);
  const rich = difficulty === 'hard';
  const scored: { item: { from: number; to: number }; score: number }[] = [];
  // Jumps first at the root too, so the best moves are searched
  // before the node budget can run out.
  const rootMoves: { from: number; to: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const piece = b[i];
    if (!piece || checkersPieceColor(piece) !== me) continue;
    for (const to of checkersValidMoves(i, b, bottomColor)) rootMoves.push({ from: i, to });
  }
  rootMoves.sort((a, b) => Number(checkersIsJump(b.from, b.to)) - Number(checkersIsJump(a.from, a.to)));
  for (const { from: i, to } of rootMoves) {
    if (budget.spent) break;
    const next = checkersApply(b, i, to, bottomColor);
    let v: number;
    let oppPieces = 0;
    for (const cell of next) {
      if (cell && checkersPieceColor(cell) === opp) oppPieces++;
    }
    if (oppPieces === 0 || !checkersHasMoves(next, opp, bottomColor)) v = WIN;
    else v = checkersSearch(next, opp, me, opp, bottomColor, depth - 1, -Infinity, Infinity, budget, rich);
    scored.push({ item: { from: i, to }, score: v });
  }
  return pickBest(scored) ?? null;
}

// =====================================================================
// Shogi — easy score + recapture safety (easy) / + mate check (normal)
// / + static exchange evaluation on captures (hard)
// =====================================================================

const SHOGI_VALUES: Record<string, number> = {
  HI: 10, KA: 10, RY: 10, UM: 10,
  KI: 6, GI: 6, TO: 6, NY: 6, NK: 6, NG: 6,
  KE: 4, KY: 4,
  FU: 1,
  OU: 100,
};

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

function parseShogiCandidate(m: unknown): ShogiCandidate | null {
  if (typeof m !== 'object' || m === null) return null;
  const o = m as Record<string, unknown>;
  if (typeof o.to !== 'string' || !USI_SQUARE_RE.test(o.to)) return null;
  if (typeof o.drop === 'string') {
    if (!SHOGI_DROP_KINDS[o.drop]) return null;
    return { kind: 'drop', drop: o.drop, to: o.to, raw: m };
  }
  if (typeof o.from !== 'string' || !USI_SQUARE_RE.test(o.from)) return null;
  return { kind: 'move', from: o.from, to: o.to, promote: o.promote === true, raw: m };
}

/**
 * Cheapest opponent piece that could recapture the piece now on
 * `dest` (trial position, opponent to move). Returns its value, or
 * 0 when no recapture exists. Approximate: a recapture that leaves
 * the opponent's own king in check is still counted — the penalty
 * only ever makes the bot more cautious, never illegal.
 */
function shogiCheapestRecapture(
  trial: Shogi,
  opponent: ShogiColor,
  dest: { x: number; y: number },
): number {
  let cheapest = 0;
  for (let x = 1; x <= 9; x++) {
    for (let y = 1; y <= 9; y++) {
      const piece = trial.get(x, y);
      if (!piece || piece.color !== opponent) continue;
      for (const mv of trial.getMovesFrom(x, y)) {
        if (mv.to.x === dest.x && mv.to.y === dest.y) {
          const v = SHOGI_VALUES[piece.kind as unknown as string] ?? 0;
          if (cheapest === 0 || v < cheapest) cheapest = v;
        }
      }
    }
  }
  for (const d of trial.getDropsBy(opponent)) {
    if (d.to.x === dest.x && d.to.y === dest.y) {
      const v = SHOGI_VALUES[d.kind as unknown as string] ?? 0;
      if (cheapest === 0 || v < cheapest) cheapest = v;
    }
  }
  return cheapest;
}

/** Least valuable `color` piece that can move onto `dest` on `trial`. */
function shogiLeastAttacker(
  trial: Shogi,
  color: ShogiColor,
  dest: { x: number; y: number },
): { value: number; from: { x: number; y: number } } | null {
  let best: { value: number; from: { x: number; y: number } } | null = null;
  for (let x = 1; x <= 9; x++) {
    for (let y = 1; y <= 9; y++) {
      const piece = trial.get(x, y);
      if (!piece || piece.color !== color) continue;
      const v = SHOGI_VALUES[piece.kind as unknown as string] ?? 0;
      if (best && v >= best.value) continue;
      for (const mv of trial.getMovesFrom(x, y)) {
        if (mv.to.x === dest.x && mv.to.y === dest.y) {
          best = { value: v, from: { x, y } };
          break;
        }
      }
    }
  }
  return best;
}

/**
 * Static exchange evaluation on `dest` in `trial` (opponent to move
 * after my capture): net material gain for the side to move from the
 * alternating capture sequence on that square. The caller negates it
 * for my net gain. King safety is ignored (standard SEE
 * approximation: a recapture that leaves the recapturer's king in
 * check is still counted — it only ever makes the bot more
 * cautious), drops cannot land on the occupied square, and
 * promotion values are unpromoted.
 */
function shogiSee(
  trial: Shogi,
  dest: { x: number; y: number },
  sideToMove: ShogiColor,
): number {
  const victim = trial.get(dest.x, dest.y) as unknown as { kind?: unknown } | null;
  if (!victim || typeof victim.kind !== 'string') return 0;
  // nets[k]: net for the side to move if the exchange stops after k
  // captures (nets[0] = 0: decline to capture).
  const nets: number[] = [0];
  // Value of the piece currently on `dest` (the next capture's prize).
  let prize = SHOGI_VALUES[victim.kind] ?? 0;
  let shogi = trial;
  let side = sideToMove;
  for (let ply = 0; ply < 12; ply++) {
    const att = shogiLeastAttacker(shogi, side, dest);
    if (!att) break;
    nets.push(nets[nets.length - 1] + (ply % 2 === 0 ? prize : -prize));
    const next = new Shogi();
    try {
      next.initializeFromSFENString(shogi.toSFENString(1));
      next.move(att.from.x, att.from.y, dest.x, dest.y, false);
    } catch {
      break;
    }
    prize = att.value;
    shogi = next;
    side = side === ShogiColor.Black ? ShogiColor.White : ShogiColor.Black;
  }
  // Backward induction: after k captures, the side to move is
  // sideToMove when k is even (it made the captures at even plies)
  // and maximises its own net; the opponent minimises it.
  let result = nets[nets.length - 1];
  for (let k = nets.length - 2; k >= 0; k--) {
    result = k % 2 === 0 ? Math.max(nets[k], result) : Math.min(nets[k], result);
  }
  return result;
}

/** True when `color` has any king-safe reply on `shogi` (trial-apply port of bot.ts). */
function shogiHasKingSafeMoveLocal(shogi: Shogi, color: ShogiColor): boolean {
  const baseSfen = shogi.toSFENString(1);
  for (let x = 1; x <= 9; x++) {
    for (let y = 1; y <= 9; y++) {
      const piece = shogi.get(x, y);
      if (!piece || piece.color !== color) continue;
      for (const mv of shogi.getMovesFrom(x, y)) {
        // Capturing the opposing king is never a legal move.
        if (shogi.get(mv.to.x, mv.to.y)?.kind === 'OU') continue;
        // Both promotion variants: shogi.js rejects the illegal one.
        for (const promote of [false, true]) {
          const trial = new Shogi();
          trial.initializeFromSFENString(baseSfen);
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
    const trial = new Shogi();
    trial.initializeFromSFENString(baseSfen);
    try {
      trial.drop(d.to.x, d.to.y, d.kind!);
    } catch {
      continue;
    }
    if (!trial.isCheck(color)) return true;
  }
  return false;
}

export function chooseShogiDifficulty(
  sfen: string,
  moves: unknown[],
  side: 'black' | 'white',
  difficulty: BotDifficulty,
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
  if (shogi.turn !== me) return null;

  const scored: { item: unknown; score: number }[] = [];
  for (const raw of moves) {
    const cand = parseShogiCandidate(raw);
    if (!cand) continue;
    const to = usiToXY(cand.to);
    // Value of the piece moved / dropped, and of any capture.
    let myPieceValue = 0;
    let captureValue = 0;
    if (cand.kind === 'move') {
      const from = usiToXY(cand.from);
      const mover = shogi.get(from.x, from.y) as unknown as { kind?: unknown } | null;
      myPieceValue = typeof mover?.kind === 'string' ? SHOGI_VALUES[mover.kind] ?? 0 : 0;
      const target = shogi.get(to.x, to.y) as unknown as
        | { color?: unknown; kind?: unknown }
        | null
        | undefined;
      // Capturing the opposing king is never a legal move; skip any
      // such candidate outright (defense in depth — shogiLegalMoves
      // already excludes them).
      if (target && target.kind === 'OU') continue;
      if (target && target.color === opponent && typeof target.kind === 'string') {
        captureValue = SHOGI_VALUES[target.kind] ?? 0;
      }
    } else {
      myPieceValue = SHOGI_VALUES[SHOGI_DROP_KINDS[cand.drop] as string] ?? 0;
    }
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
    if (trial.isCheck(me)) continue;
    const givesCheck = trial.isCheck(opponent);
    let score: number;
    if (difficulty === 'hard' && captureValue > 0) {
      // Static exchange evaluation: net material from the whole
      // capture sequence on the destination square (opponent to
      // move). This replaces both the raw capture value and the
      // 1-ply recapture penalty below — SEE already prices the full
      // exchange, including a second and third recapture.
      const myNet = -shogiSee(trial, to, opponent);
      score = myNet * 10 + (givesCheck ? 5 : 0) + (cand.kind === 'move' && cand.promote ? 2 : 0);
    } else {
      // Easy score (same weights as the v1.4.2 heuristic).
      score = captureValue * 10 + (givesCheck ? 5 : 0) + (cand.kind === 'move' && cand.promote ? 2 : 0);
      // 1-ply safety: don't hang a piece for a cheaper recapture.
      const recapture = shogiCheapestRecapture(trial, opponent, to);
      if (recapture > 0 && recapture < myPieceValue) {
        score -= (myPieceValue - recapture) * 10;
      } else if (recapture > 0 && recapture === myPieceValue) {
        score -= 2;
      }
      // Winning an exchange outright is good; losing one is bad.
      if (captureValue > 0) score += (captureValue - myPieceValue) * 2;
    }
    if (difficulty !== 'easy' && givesCheck) {
      // Is it mate? Only checking moves pay this enumeration cost.
      if (!shogiHasKingSafeMoveLocal(trial, opponent)) score += 1000;
      else score += 3;
    }
    scored.push({ item: cand.raw, score });
  }
  if (scored.length === 0) return null;
  return pickBest(scored) ?? null;
}

// =====================================================================
// Quoridor — race evaluation (easy 1-ply, normal 2-ply with wall
// replies, hard 3-ply with a second answer of my own)
// =====================================================================

function quoridorBfs(
  pos: number,
  color: string,
  walls: QuoridorWall[],
  active: Color[],
): number {
  const isTwoPlayer = active.length === 2;
  const isGoal = (p: number): boolean => {
    const r = Math.floor(p / 9);
    const c = p % 9;
    if (isTwoPlayer) {
      if (color === active[0] && r === 0) return true;
      if (color === active[1] && r === 8) return true;
    } else {
      if (color === 'red' && r === 0) return true;
      if (color === 'yellow' && r === 8) return true;
      if (color === 'green' && c === 8) return true;
      if (color === 'blue' && c === 0) return true;
    }
    return false;
  };
  if (isGoal(pos)) return 0;
  const seen = new Set<number>([pos]);
  const queue: { pos: number; dist: number }[] = [{ pos, dist: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const r = Math.floor(cur.pos / 9);
    const c = cur.pos % 9;
    const neighbours = [
      r > 0 ? cur.pos - 9 : -1,
      r < 8 ? cur.pos + 9 : -1,
      c > 0 ? cur.pos - 1 : -1,
      c < 8 ? cur.pos + 1 : -1,
    ];
    for (const n of neighbours) {
      if (n < 0 || seen.has(n)) continue;
      if (isPathBlockedByWall(cur.pos, n, walls)) continue;
      if (isGoal(n)) return cur.dist + 1;
      seen.add(n);
      queue.push({ pos: n, dist: cur.dist + 1 });
    }
  }
  return Infinity;
}

type QuoridorAction =
  | { type: 'move'; position: number }
  | { type: 'wall'; wallDir: 'h' | 'v'; wallX: number; wallY: number };

/** All delaying walls vs `target`: walls that lengthen the target's BFS path without slowing `me`. */
function quoridorDelayingWalls(
  pawns: Record<string, number>,
  walls: QuoridorWall[],
  active: Color[],
  me: string,
  target: string,
  limit: number,
): { wall: { type: 'wall'; wallDir: 'h' | 'v'; wallX: number; wallY: number }; gain: number }[] {
  const out: { wall: { type: 'wall'; wallDir: 'h' | 'v'; wallX: number; wallY: number }; gain: number }[] = [];
  const targetPos = pawns[target];
  const myPos = pawns[me];
  if (typeof targetPos !== 'number' || typeof myPos !== 'number') return out;
  const targetDist = quoridorBfs(targetPos, target, walls, active);
  const myDist = quoridorBfs(myPos, me, walls, active);
  if (!Number.isFinite(targetDist)) return out;
  for (let wallY = 0; wallY < 8; wallY++) {
    for (let wallX = 0; wallX < 8; wallX++) {
      for (const wallDir of ['h', 'v'] as const) {
        if (isWallSlotOccupied(walls, wallX, wallY, wallDir)) continue;
        if (wouldWallTrapAnyPlayer(wallX, wallY, wallDir, walls, pawns, active)) continue;
        const trialWalls: QuoridorWall[] = [
          ...walls,
          { x: wallX, y: wallY, dir: wallDir, color: me as Color },
        ];
        const newTarget = quoridorBfs(targetPos, target, trialWalls, active);
        if (!(newTarget > targetDist)) continue;
        const newMine = quoridorBfs(myPos, me, trialWalls, active);
        if (newMine > myDist) continue;
        out.push({
          wall: { type: 'wall', wallDir, wallX, wallY },
          gain: newTarget - targetDist,
        });
      }
    }
  }
  out.sort((a, b) => b.gain - a.gain);
  return out.slice(0, limit);
}

export function chooseQuoridorDifficulty(
  pawns: Record<string, number>,
  walls: unknown[],
  wallsLeft: Record<string, number>,
  active: string[],
  me: string,
  difficulty: BotDifficulty,
): QuoridorAction | null {
  if (!pawns || typeof pawns !== 'object') return null;
  const myPos = pawns[me];
  if (typeof myPos !== 'number' || !Number.isInteger(myPos) || myPos < 0 || myPos > 80) return null;
  const activeColors = (Array.isArray(active) ? active : []).filter(
    (c): c is Color => typeof c === 'string' && ['red', 'green', 'yellow', 'blue'].includes(c),
  );
  if (!activeColors.includes(me as Color)) return null;
  const cleanWalls: QuoridorWall[] = (Array.isArray(walls) ? walls : []).filter(
    (w): w is QuoridorWall =>
      !!w && typeof w === 'object' &&
      typeof (w as { x?: unknown }).x === 'number' &&
      typeof (w as { y?: unknown }).y === 'number' &&
      ((w as { dir?: unknown }).dir === 'h' || (w as { dir?: unknown }).dir === 'v'),
  );
  const pawnsRecord = pawns as Record<string, number>;
  const opponents = activeColors.filter((c) => c !== me);
  if (opponents.length === 0) return null;

  const myDist = quoridorBfs(myPos, me, cleanWalls, activeColors);
  // Closest opponent (the race leader).
  let leader: Color | null = null;
  let leaderDist = Infinity;
  for (const opp of opponents) {
    const oppPos = pawns[opp];
    if (typeof oppPos !== 'number' || oppPos < 0 || oppPos > 80) continue;
    const d = quoridorBfs(oppPos, opp, cleanWalls, activeColors);
    if (d < leaderDist) {
      leaderDist = d;
      leader = opp;
    }
  }
  if (leader === null) return null;
  const leaderPos = pawns[leader] as number;

  const moves = getValidMoves(myPos, cleanWalls, pawnsRecord, activeColors);
  // Reaching the goal wins outright.
  for (const m of moves) {
    if (quoridorBfs(m, me, cleanWalls, activeColors) === 0) return { type: 'move', position: m };
  }

  const valueAfter = (myP: number, oppP: number, w: QuoridorWall[]): number =>
    quoridorBfs(oppP, leader, w, activeColors) - quoridorBfs(myP, me, w, activeColors);

  if (difficulty === 'easy') {
    // 1-ply race: my walk, then the leader's best walk from the new
    // position (jumps can change). Score = leader distance minus mine.
    const scored = moves.map((m) => {
      const nextPawns = { ...pawnsRecord, [me]: m };
      const oppMoves = getValidMoves(leaderPos, cleanWalls, nextPawns, activeColors);
      let oppBest = leaderDist;
      for (const om of oppMoves) {
        oppBest = Math.min(oppBest, quoridorBfs(om, leader, cleanWalls, activeColors));
      }
      const myAfter = quoridorBfs(m, me, cleanWalls, activeColors);
      return { item: { type: 'move', position: m } as QuoridorAction, score: oppBest - myAfter };
    });
    if ((wallsLeft?.[me] ?? 0) > 0) {
      const delaying = quoridorDelayingWalls(pawnsRecord, cleanWalls, activeColors, me, leader, 4);
      for (const { wall, gain } of delaying) {
        // A wall is worth it when it delays the leader a lot, or at
        // all when no walk shortens my own path.
        const bestWalkGain = scored.length > 0
          ? Math.max(...scored.map((s) => myDist - quoridorBfs((s.item as { position: number }).position, me, cleanWalls, activeColors)))
          : 0;
        if (gain >= 2 || (gain >= 1 && bestWalkGain <= 0)) {
          scored.push({ item: wall, score: leaderDist + gain - myDist + 0.5 });
        }
      }
    }
    return pickBest(scored) ?? null;
  }

  // The leader's reply states after my action: best walks, plus (when
  // the leader still has walls) delaying walls vs me. The leader
  // minimises the race value (oppDist - myDist).
  const leaderReplies = (myP: number, w: QuoridorWall[]): { oppP: number; w: QuoridorWall[] }[] => {
    const replyPawns = { ...pawnsRecord, [me]: myP };
    const out: { oppP: number; w: QuoridorWall[] }[] = [];
    for (const om of getValidMoves(leaderPos, w, replyPawns, activeColors)) {
      out.push({ oppP: om, w });
    }
    if ((wallsLeft?.[leader] ?? 0) > 0) {
      for (const { wall } of quoridorDelayingWalls(replyPawns, w, activeColors, leader, me, 3)) {
        out.push({
          oppP: leaderPos,
          w: [...w, { x: wall.wallX, y: wall.wallY, dir: wall.wallDir, color: leader as Color }],
        });
      }
    }
    if (out.length === 0) out.push({ oppP: leaderPos, w });
    return out;
  };

  const candidates: QuoridorAction[] = moves.map((m) => ({ type: 'move', position: m }));
  if ((wallsLeft?.[me] ?? 0) > 0) {
    for (const { wall } of quoridorDelayingWalls(pawnsRecord, cleanWalls, activeColors, me, leader, 8)) {
      candidates.push(wall);
    }
  }

  if (difficulty === 'normal') {
    // 2-ply. For each of my actions, the leader replies with their
    // best walk (or a delaying wall vs me) and I keep the action
    // whose post-reply race value is best.
    const scored: { item: QuoridorAction; score: number }[] = [];
    for (const action of candidates) {
      let myP = myPos;
      let w = cleanWalls;
      if (action.type === 'move') {
        myP = action.position;
      } else {
        w = [...cleanWalls, { x: action.wallX, y: action.wallY, dir: action.wallDir, color: me as Color }];
      }
      let worst = Infinity; // leader minimises (oppDist - myDist)
      for (const reply of leaderReplies(myP, w)) {
        worst = Math.min(worst, valueAfter(myP, reply.oppP, reply.w));
        if (worst === -Infinity) break;
      }
      scored.push({ item: action, score: Number.isFinite(worst) ? worst : -100 });
    }
    return pickBest(scored) ?? null;
  }

  // Hard: 3-ply. After the leader's reply I get one more answer
  // (best walk from the new position), so a wall that only looks
  // good until the leader steps around it is no longer played.
  // My second answer is walks only — walls there add little and
  // would multiply the wall-enumeration cost.
  const scored: { item: QuoridorAction; score: number }[] = [];
  for (const action of candidates) {
    let myP = myPos;
    let w = cleanWalls;
    if (action.type === 'move') {
      myP = action.position;
    } else {
      w = [...cleanWalls, { x: action.wallX, y: action.wallY, dir: action.wallDir, color: me as Color }];
    }
    let worst = Infinity;
    for (const reply of leaderReplies(myP, w)) {
      const answerPawns = { ...pawnsRecord, [me]: myP, [leader]: reply.oppP };
      let bestAnswer = valueAfter(myP, reply.oppP, reply.w);
      for (const myNext of getValidMoves(myP, reply.w, answerPawns, activeColors)) {
        bestAnswer = Math.max(bestAnswer, valueAfter(myNext, reply.oppP, reply.w));
      }
      worst = Math.min(worst, bestAnswer);
      if (worst === -Infinity) break;
    }
    scored.push({ item: action, score: Number.isFinite(worst) ? worst : -100 });
  }
  // Prefer a walk over a wall on ties (tempo).
  const best = pickBest(scored);
  return best ?? null;
}

// =====================================================================
// Ludo / Snakes — positional token pick
// =====================================================================

export interface TokenMoveFlags {
  requireSixToOpen: boolean;
  requireKillToEnterHome: boolean;
  hasKilled: boolean;
}

function ludoNextStep(old: number, dice: number, looping: boolean): number | null {
  if (old === 56) return null;
  if (old === -1) return 0;
  const next = old + dice;
  if (!looping && next > 56) return null;
  return next;
}

/** Whole-position score for my Ludo tokens (progress + safe + home). */
function ludoPositionScore(
  myTokens: number[],
  me: Color,
  looping: boolean,
): number {
  let s = 0;
  for (let t = 0; t < 4; t++) {
    const step = myTokens[t];
    if (typeof step !== 'number') continue;
    if (step === 56) s += 60;
    else if (step === -1) s += 0;
    else {
      s += step;
      const coord = getTokenCoordinate(me, t, step, looping);
      if (isSafeCell(coord.x, coord.y)) s += 8;
    }
  }
  return s;
}

function snakesResolved(next: number): number {
  return SNAKES_LADDERS[next] ?? next;
}

function chooseTokenPositional(
  gameType: 'ludo' | 'snakes',
  allTokens: Record<string, number[]>,
  me: string,
  dice: number,
  movable: number[],
  flags: TokenMoveFlags,
  hard = false,
): { tokenId: number } | null {
  const myTokens = allTokens[me];
  if (!Array.isArray(myTokens)) return null;
  const scored: { item: { tokenId: number }; score: number }[] = [];
  if (gameType === 'snakes') {
    for (const tokenId of movable) {
      const old = myTokens[tokenId];
      if (typeof old !== 'number') continue;
      const next = old === -1 ? dice : old + dice;
      if (next > 100) continue;
      const dest = snakesResolved(next);
      let s = dest;
      if (next === 100) s += 500;
      else if (dest > next) s += 40; // ladder
      else if (dest < next) s -= 40; // snake
      // Furthest-token bonus: keep the pack moving, prefer the leader.
      s += (dest - old) * 0.5;
      scored.push({ item: { tokenId }, score: s });
    }
  } else {
    const looping = !!(flags.requireKillToEnterHome && !flags.hasKilled);
    const myColor = me as Color;
    const before = ludoPositionScore(myTokens, myColor, looping);
    for (const tokenId of movable) {
      const old = myTokens[tokenId];
      if (typeof old !== 'number') continue;
      const next = ludoNextStep(old, dice, looping);
      if (next === null) continue;
      const after = myTokens.slice();
      after[tokenId] = next;
      let s = ludoPositionScore(after, myColor, looping) - before;
      if (next === 56) s += 40; // home: extra turn
      const coord = getTokenCoordinate(myColor, tokenId, next, looping);
      const onOuter = (next >= 0 && next <= 50) || (looping && next > 50);
      if (onOuter && !isSafeCell(coord.x, coord.y)) {
        // Capture? Any opponent token on this exact coordinate.
        let captures = false;
        for (const oppColor of Object.keys(allTokens)) {
          if (oppColor === me) continue;
          const oppTokens = allTokens[oppColor];
          if (!Array.isArray(oppTokens)) continue;
          for (let t = 0; t < 4; t++) {
            const oppStep = oppTokens[t];
            if (typeof oppStep !== 'number') continue;
            for (const oppLooping of [false, true]) {
              const c = getTokenCoordinate(oppColor as Color, t, oppStep, oppLooping);
              if (c.x === coord.x && c.y === coord.y) { captures = true; break; }
            }
            if (captures) break;
          }
          if (captures) break;
        }
        if (captures) s += 40;
        else if (hard) {
          // Danger (hard only): can an opponent token reach this
          // coordinate with some dice roll (1–6) next turn and
          // capture the token I just moved there? Safe cells are
          // already excluded above.
          let danger = false;
          outer: for (const oppColor of Object.keys(allTokens)) {
            if (oppColor === me) continue;
            const oppTokens = allTokens[oppColor];
            if (!Array.isArray(oppTokens)) continue;
            for (let t = 0; t < 4; t++) {
              const oppStep = oppTokens[t];
              if (typeof oppStep !== 'number' || oppStep < 0 || oppStep > 50) continue;
              for (let d = 1; d <= 6; d++) {
                const land = oppStep + d;
                if (land > 50) continue;
                for (const oppLooping of [false, true]) {
                  const c = getTokenCoordinate(oppColor as Color, t, land, oppLooping);
                  if (c.x === coord.x && c.y === coord.y) { danger = true; break outer; }
                }
              }
            }
          }
          if (danger) s -= 15;
        }
      }
      scored.push({ item: { tokenId }, score: s });
    }
  }
  return pickBest(scored) ?? null;
}

export function chooseTokenDifficulty(
  gameType: 'ludo' | 'snakes',
  allTokens: Record<string, number[]>,
  me: string,
  dice: number,
  movable: number[],
  flags: TokenMoveFlags,
  difficulty: BotDifficulty,
): { tokenId: number } | null {
  if (!Array.isArray(movable) || movable.length === 0) return null;
  if (difficulty === 'hard') return chooseTokenPositional(gameType, allTokens, me, dice, movable, flags, true);
  if (difficulty === 'normal') return chooseTokenPositional(gameType, allTokens, me, dice, movable, flags);
  // Easy: the easy chooser first; only when it has no preference
  // does the positional pick replace the caller's random fallback.
  const easy = chooseTokenMove(gameType, allTokens, me, dice, movable, flags);
  if (easy) return easy;
  return chooseTokenPositional(gameType, allTokens, me, dice, movable, flags);
}

// =====================================================================
// Bingo — easy (easy) / reach + potential scoring (normal) /
// reach + potential + denying the opponent's lines (hard)
// =====================================================================

const BINGO_LINES: number[][] = (() => {
  const lines: number[][] = [];
  for (let r = 0; r < 5; r++) lines.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
  for (let c = 0; c < 5; c++) lines.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
  lines.push([0, 6, 12, 18, 24]);
  lines.push([4, 8, 12, 16, 20]);
  return lines;
})();

/** Completed lines on `card` given the drawn numbers. */
function bingoLineCount(card: number[], drawnSet: Set<number>): number {
  let n = 0;
  for (const line of BINGO_LINES) {
    if (line.every((idx) => drawnSet.has(card[idx]))) n++;
  }
  return n;
}

export function chooseBingoDifficulty(
  myCard: number[],
  drawn: number[],
  difficulty: BotDifficulty,
  oppCards?: number[][],
): { num: number } | null {
  if (!Array.isArray(myCard) || myCard.length !== 25) return null;
  if (!Array.isArray(drawn)) return null;
  if (difficulty === 'easy') {
    // Same as easy: completing a line, else maximising reach.
    return chooseBingoNumber(myCard, drawn);
  }
  const drawnSet = new Set(drawn);
  const undrawn = myCard.filter(
    (n) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 25 && !drawnSet.has(n),
  );
  if (undrawn.length === 0) return null;
  const scored = undrawn.map((num) => {
    const after = new Set(drawnSet);
    after.add(num);
    let completes = 0;
    let reach = 0;
    let threeHit = 0;
    let linesThrough = 0;
    for (const line of BINGO_LINES) {
      let hit = 0;
      let hitBefore = 0;
      let hasNum = false;
      for (const idx of line) {
        if (after.has(myCard[idx])) hit++;
        if (drawnSet.has(myCard[idx])) hitBefore++;
        if (myCard[idx] === num) hasNum = true;
      }
      if (hasNum) linesThrough++;
      // Only lines this pick completes count: a line already
      // complete before the pick scores for every candidate, so
      // counting it would both inflate the score and (worse) make
      // the hard denial below think every pick completes a line.
      if (hit === 5 && hitBefore < 5) completes++;
      else if (hit === 4) reach++;
      else if (hit === 3) threeHit++;
    }
    // Centre (12) sits on 4 lines; linesThrough rewards it.
    let score = completes * 100 + reach * 10 + threeHit * 2 + linesThrough * 0.5;
    if (difficulty === 'hard' && Array.isArray(oppCards)) {
      // Denial (hard only): drawn numbers are shared, so a number I
      // pick also counts for the opponents' cards. Penalise numbers
      // that would help an opponent — but completing one of my own
      // lines always outranks denial (lines are the score, and my
      // 5th line wins outright), unless the pick also hands an
      // opponent their 5th line.
      const myAfterLines = bingoLineCount(myCard, after);
      if (myAfterLines < 5) {
        for (const oppCard of oppCards) {
          if (!Array.isArray(oppCard) || oppCard.length !== 25) continue;
          const oppBefore = bingoLineCount(oppCard, drawnSet);
          const oppAfter = bingoLineCount(oppCard, after);
          if (oppAfter >= 5) { score -= 1000; continue; }
          if (completes > 0) continue;
          if (oppAfter > oppBefore) score -= 100;
          else {
            for (const line of BINGO_LINES) {
              let hit = 0;
              let hasNum = false;
              for (const idx of line) {
                if (after.has(oppCard[idx])) hit++;
                if (oppCard[idx] === num) hasNum = true;
              }
              if (hasNum && hit === 4) score -= 10;
            }
          }
        }
      }
    }
    return { item: { num }, score };
  });
  return pickBest(scored) ?? null;
}

// Word / Find / Memory — no move-choice difference (see header).
// These return null so bot.ts falls through to the existing path.
// (Kept as explicit documentation of the decision, not used.)
