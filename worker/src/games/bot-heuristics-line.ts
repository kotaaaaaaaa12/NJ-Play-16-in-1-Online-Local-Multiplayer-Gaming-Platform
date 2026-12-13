// Line-game bot heuristics for NJ Play v1.4.2 ("bot, a little smarter").
//
// Pure functions only: each chooser takes a board snapshot plus the
// bot's colour (`me`) and the opponent's colour (`opp`) and returns
// one legal move payload (exactly the shape `/move` takes for that
// game), or `null` when it has no confident move — the caller then
// falls back to the existing random move in `bot.ts`.
//
// This file intentionally imports nothing from `bot.ts` (no circular
// import) and touches no game state, validation, rewards, or bot-room
// rules. Board layouts mirror the validators in this directory:
//
// - xox:      `(string | null)[9]`, row-major 3x3, cells hold a Color.
// - connect4: `(string | null)[42]`, row-major 6 rows x 7 cols,
//             row 0 = TOP row; a chip dropped in column c lands on
//             the lowest empty row. `board[c] === null` (c = 0..6)
//             means the column is not full.
// - gomoku:   `(string | null)[225]`, row-major 15x15, cells hold a Color.
// - sos:      `(string | null)[100]`, row-major 10x10, cells hold the
//             LETTER 'S' | 'O' (not a colour). `me` / `opp` are
//             unused here — any player writes either letter — but
//             they are kept so all choosers share one call shape.
// - dots:     `h: boolean[30]` (6 rows x 5 cols, index r*5+c) and
//             `v: boolean[30]` (6 cols x 5 rows, index c*5+r);
//             `true` = edge already drawn. Box (r, c) needs top
//             h[r*5+c], bottom h[(r+1)*5+c], left v[c*5+r] and right
//             v[(c+1)*5+r]. `me` / `opp` are unused — completing a
//             box does not depend on who drew which edge.
//
// Policy everywhere: take a winning move if there is one, block the
// opponent's win next, otherwise build / prefer the centre. No
// search to the end of the game — deliberately "a little" smarter,
// not strong. Ties are broken with crypto randomness, never
// `Math.random`.

// --- crypto RNG helpers (same rejection-sampling shape as bot.ts) ---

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

/** Pick one element uniformly at random, or undefined when empty. */
function pick<T>(arr: readonly T[]): T | undefined {
  return arr.length > 0 ? arr[randomInt(arr.length)] : undefined;
}

/**
 * Pick the index of a highest-scoring entry. `scores` is parallel to
 * the candidate list; all entries sharing the top score are equally
 * likely. Returns -1 when the list is empty.
 */
function pickBestIndex(scores: readonly number[]): number {
  if (scores.length === 0) return -1;
  let best = -Infinity;
  for (const s of scores) if (s > best) best = s;
  const tied: number[] = [];
  for (let i = 0; i < scores.length; i++) {
    if (scores[i] === best) tied.push(i);
  }
  return pick(tied) ?? 0;
}

/** Is `board` a well-formed board of the expected length? */
function validBoard(board: unknown, len: number): board is (string | null)[] {
  return Array.isArray(board) && board.length === len;
}

// =====================================================================
// XOX (Tic-Tac-Toe, 3x3)
// =====================================================================

const XOX_WIN_PATTERNS: number[][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

/** Would placing `color` on `idx` complete a line? */
function xoxWinsAt(board: (string | null)[], idx: number, color: string): boolean {
  return XOX_WIN_PATTERNS.some(([a, b, c]) =>
    [a, b, c].every((cell) => cell === idx || board[cell] === color),
  );
}

const XOX_NEIGHBOURS: number[][] = [
  [1, 4, 3], // 0: right, down-right, down
  [0, 2, 3, 4, 5],
  [1, 4, 5],
  [0, 1, 4, 6, 7],
  [0, 1, 2, 3, 5, 6, 7, 8],
  [1, 2, 4, 7, 8],
  [3, 4, 7],
  [3, 4, 5, 6, 8],
  [4, 5, 7],
];

export function chooseXoxMove(
  board: (string | null)[],
  me: string,
  opp: string,
): { idx: number } | null {
  if (!validBoard(board, 9)) return null;
  const empty: number[] = [];
  for (let i = 0; i < 9; i++) if (board[i] === null) empty.push(i);
  if (empty.length === 0) return null;

  const scores = empty.map((idx) => {
    // 1. Take the win.
    if (xoxWinsAt(board, idx, me)) return 100;
    // 2. Block the opponent's win.
    if (xoxWinsAt(board, idx, opp)) return 90;
    // 3. Centre > corner > edge, preferring cells adjacent to my
    // own stones so the bot builds lines instead of scattering.
    let s = idx === 4 ? 30 : idx % 2 === 0 ? 20 : 10;
    for (const n of XOX_NEIGHBOURS[idx]) {
      if (board[n] === me) s += 5;
    }
    return s;
  });
  const best = pickBestIndex(scores);
  return best < 0 ? null : { idx: empty[best] };
}

// =====================================================================
// Connect 4 (6 rows x 7 cols, row 0 = top)
// =====================================================================

const C4_ROWS = 6;
const C4_COLS = 7;
const C4_DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1]];

/** Lowest empty row of column `c`, or -1 when the column is full. */
function c4DropRow(board: (string | null)[], c: number): number {
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (board[r * C4_COLS + c] === null) return r;
  }
  return -1;
}

/**
 * Longest contiguous run of `color` through (r, c), in any of the 4
 * directions. Assumes board[r*C4_COLS+c] is already `color`.
 */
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

export function chooseConnect4Move(
  board: (string | null)[],
  me: string,
  opp: string,
): { col: number } | null {
  if (!validBoard(board, 42)) return null;
  const cols: number[] = [];
  for (let c = 0; c < C4_COLS; c++) {
    if (board[c] === null) cols.push(c); // top cell empty => not full
  }
  if (cols.length === 0) return null;

  // 1. A column where my drop wins.
  const winning: number[] = [];
  // 2. A column where the opponent's drop would win (must block).
  const blocking: number[] = [];
  for (const c of cols) {
    const r = c4DropRow(board, c);
    if (r < 0) continue;
    const idx = r * C4_COLS + c;
    const trial = board.slice();
    trial[idx] = me;
    if (c4RunAt(trial, r, c, me) >= 4) winning.push(c);
    const trialOpp = board.slice();
    trialOpp[idx] = opp;
    if (c4RunAt(trialOpp, r, c, opp) >= 4) blocking.push(c);
  }
  if (winning.length > 0) return { col: pick(winning)! };
  if (blocking.length > 0) return { col: pick(blocking)! };

  // 3. Build: prefer drops that make a 3-run (a live threat), then
  // 2-runs, then centre columns. Heavily penalise a drop that lets
  // the opponent win by dropping into the same column right above
  // (the classic "play under their winning slot" blunder).
  const scores = cols.map((c) => {
    const r = c4DropRow(board, c);
    const idx = r * C4_COLS + c;
    const trial = board.slice();
    trial[idx] = me;
    const run = c4RunAt(trial, r, c, me);
    let s = run >= 3 ? 100 : run === 2 ? 20 : 0;
    s += (3 - Math.abs(c - 3)) * 3; // centre columns first
    // Would the opponent win by dropping here on the next turn?
    if (r > 0) {
      const above = trial.slice();
      above[(r - 1) * C4_COLS + c] = opp;
      if (c4RunAt(above, r - 1, c, opp) >= 4) s -= 800;
    }
    return s;
  });
  const best = pickBestIndex(scores);
  return best < 0 ? null : { col: cols[best] };
}

// =====================================================================
// Gomoku (15x15)
// =====================================================================

const GO_SIZE = 15;
const GO_DIRS: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];

/**
 * For one direction through `idx`, the run length `color` would have
 * after playing there, and how many ends of that run are open (an
 * in-bounds empty cell). `board[idx]` must be null on entry.
 */
function goLineAt(
  board: (string | null)[],
  idx: number,
  color: string,
  dr: number,
  dc: number,
): { run: number; openEnds: number } {
  const r0 = Math.floor(idx / GO_SIZE);
  const c0 = idx % GO_SIZE;
  let run = 1;
  let openEnds = 0;
  for (const sign of [1, -1]) {
    let step = 1;
    for (;;) {
      const r = r0 + dr * sign * step;
      const c = c0 + dc * sign * step;
      if (r < 0 || r >= GO_SIZE || c < 0 || c >= GO_SIZE) break;
      if (board[r * GO_SIZE + c] !== color) {
        if (board[r * GO_SIZE + c] === null) openEnds++;
        break;
      }
      run++;
      step++;
    }
  }
  return { run, openEnds };
}

/**
 * Score of one line for the player who would play at `idx`:
 * five wins outright; an open four is nearly as good; open threes
 * are the real threats in Gomoku. Closed lines are worth much less.
 */
function goLineScore(run: number, openEnds: number): number {
  if (run >= 5) return 10000;
  if (run === 4) return openEnds === 2 ? 8000 : 5000;
  if (run === 3) return openEnds === 2 ? 800 : 150;
  if (run === 2) return openEnds === 2 ? 80 : 15;
  return 0;
}

export function chooseGomokuMove(
  board: (string | null)[],
  me: string,
  opp: string,
): { idx: number } | null {
  if (!validBoard(board, 225)) return null;
  const empty: number[] = [];
  for (let i = 0; i < 225; i++) if (board[i] === null) empty.push(i);
  if (empty.length === 0) return null;
  // One empty cell left: it is the only legal move.
  if (empty.length === 1) return { idx: empty[0] };

  const scores = empty.map((idx) => {
    let myBest = 0;
    let oppBest = 0;
    for (const [dr, dc] of GO_DIRS) {
      const mine = goLineAt(board, idx, me, dr, dc);
      const theirs = goLineAt(board, idx, opp, dr, dc);
      myBest = Math.max(myBest, goLineScore(mine.run, mine.openEnds));
      // Blocking the opponent's five / four is worth almost as much
      // as making my own, but never more — my win always wins ties.
      oppBest = Math.max(oppBest, goLineScore(theirs.run, theirs.openEnds) * 0.9);
    }
    let s = Math.max(myBest, oppBest);
    // Prefer playing next to my own stones (builds lines) and near
    // the centre when nothing tactical is on the board.
    const r0 = Math.floor(idx / GO_SIZE);
    const c0 = idx % GO_SIZE;
    let adjacentMine = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= GO_SIZE || c < 0 || c >= GO_SIZE) continue;
        if (board[r * GO_SIZE + c] === me) adjacentMine++;
      }
    }
    s += adjacentMine * 3;
    s += (14 - (Math.abs(r0 - 7) + Math.abs(c0 - 7))) * 0.5;
    return s;
  });
  const best = pickBestIndex(scores);
  return best < 0 ? null : { idx: empty[best] };
}

// =====================================================================
// SOS (10x10, cells hold 'S' | 'O')
// =====================================================================

const SOS_SIZE = 10;
const SOS_DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1]];

/**
 * All S-O-S triplets (as [start, mid, end] indices) that pass
 * through `idx`. A triplet is counted once per direction/offset.
 */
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
      out.push([
        sr * SOS_SIZE + sc,
        (sr + dr) * SOS_SIZE + (sc + dc),
        er * SOS_SIZE + ec,
      ]);
    }
  }
  return out;
}

/**
 * How many SOS lines placing `letter` on `idx` would complete.
 * `board[idx]` must be null on entry.
 */
function sosCompletionsAt(
  board: (string | null)[],
  idx: number,
  letter: 'S' | 'O',
): number {
  let n = 0;
  for (const [a, b, c] of sosTripletsThrough(idx)) {
    const cells: (string | null)[] = [board[a], board[b], board[c]];
    const pos = [a, b, c].indexOf(idx);
    cells[pos] = letter;
    if (cells[0] === 'S' && cells[1] === 'O' && cells[2] === 'S') n++;
  }
  return n;
}

/**
 * Would the opponent complete at least one SOS on their next move?
 * (Checks every empty cell with both letters.)
 */
function sosOpponentCanScore(board: (string | null)[]): boolean {
  for (let i = 0; i < 100; i++) {
    if (board[i] !== null) continue;
    if (sosCompletionsAt(board, i, 'S') > 0) return true;
    if (sosCompletionsAt(board, i, 'O') > 0) return true;
  }
  return false;
}

export function chooseSosMove(
  board: (string | null)[],
  _me: string,
  _opp: string,
): { idx: number; letter: 'S' | 'O' } | null {
  void _me;
  void _opp;
  if (!validBoard(board, 100)) return null;
  const empty: number[] = [];
  for (let i = 0; i < 100; i++) if (board[i] === null) empty.push(i);
  if (empty.length === 0) return null;

  // 1. Complete an SOS (most lines first). Every immediate threat
  // the opponent has is also a scoring move for us — the completing
  // letter and cell are the same whoever plays it — so this step is
  // the block as well.
  let bestLines = 0;
  const scoring: { idx: number; letter: 'S' | 'O' }[] = [];
  for (const idx of empty) {
    for (const letter of ['S', 'O'] as const) {
      const n = sosCompletionsAt(board, idx, letter);
      if (n > bestLines) {
        bestLines = n;
        scoring.length = 0;
        scoring.push({ idx, letter });
      } else if (n === bestLines && n > 0) {
        scoring.push({ idx, letter });
      }
    }
  }
  if (scoring.length > 0) return pick(scoring)!;

  // 2. If the opponent could score next turn from some cell, occupy
  // that cell. (Unreachable in practice — see step 1 — but kept as
  // a safety net: a threat cell is always also our scoring cell.)
  const threatCells: number[] = [];
  for (const idx of empty) {
    if (sosCompletionsAt(board, idx, 'S') > 0 || sosCompletionsAt(board, idx, 'O') > 0) {
      threatCells.push(idx);
    }
  }
  if (threatCells.length > 0) {
    const idx = pick(threatCells)!;
    // Either letter blocks the cell; prefer the one that does not
    // hand the opponent a fresh immediate SOS.
    for (const letter of ['S', 'O'] as const) {
      const trial = board.slice();
      trial[idx] = letter;
      if (!sosOpponentCanScore(trial)) return { idx, letter };
    }
    return { idx, letter: 'S' };
  }

  // 3. No immediate SOS on either side: play a "safe" move — one
  // that does not hand the opponent an SOS on their next turn
  // (e.g. don't put an S next to a lone O with the far cell open).
  // If every move gifts the opponent, return null and let the
  // caller pick at random.
  const safe: { idx: number; letter: 'S' | 'O' }[] = [];
  for (const idx of empty) {
    for (const letter of ['S', 'O'] as const) {
      const trial = board.slice();
      trial[idx] = letter;
      if (!sosOpponentCanScore(trial)) safe.push({ idx, letter });
    }
  }
  return pick(safe) ?? null;
}

// =====================================================================
// Dots & Boxes (h/v edges, 5x5 boxes)
// =====================================================================

/** Box (r, c) needs these four edges. Returns [hTop, hBottom, vLeft, vRight]. */
function dotsBoxEdges(r: number, c: number): [number, number, number, number] {
  return [r * 5 + c, (r + 1) * 5 + c, c * 5 + r, (c + 1) * 5 + r];
}

/** How many sides of box (r, c) are already drawn? */
function dotsBoxSides(
  h: readonly boolean[],
  v: readonly boolean[],
  r: number,
  c: number,
): number {
  const [ht, hb, vl, vr] = dotsBoxEdges(r, c);
  return (h[ht] ? 1 : 0) + (h[hb] ? 1 : 0) + (v[vl] ? 1 : 0) + (v[vr] ? 1 : 0);
}

/** Which boxes touch this edge? Each entry is [r, c]. */
function dotsEdgeBoxes(isHorizontal: boolean, idx: number): [number, number][] {
  const out: [number, number][] = [];
  if (isHorizontal) {
    const r = Math.floor(idx / 5);
    const c = idx % 5;
    if (r > 0) out.push([r - 1, c]); // box above: this edge is its bottom
    if (r < 5) out.push([r, c]); // box below: this edge is its top
  } else {
    const c = Math.floor(idx / 5);
    const r = idx % 5;
    if (c > 0) out.push([r, c - 1]); // box left: this edge is its right
    if (c < 5) out.push([r, c]); // box right: this edge is its left
  }
  return out;
}

export function chooseDotsMove(
  h: boolean[],
  v: boolean[],
  _me: string,
  _opp: string,
): { isHorizontal: boolean; idx: number } | null {
  void _me;
  void _opp;
  if (!Array.isArray(h) || h.length !== 30 || !Array.isArray(v) || v.length !== 30) {
    return null;
  }
  const undrawn: { isHorizontal: boolean; idx: number }[] = [];
  for (let i = 0; i < 30; i++) {
    if (!h[i]) undrawn.push({ isHorizontal: true, idx: i });
    if (!v[i]) undrawn.push({ isHorizontal: false, idx: i });
  }
  if (undrawn.length === 0) return null;

  // 1. Take a box (prefer an edge completing two boxes at once).
  let bestBoxes = 0;
  const taking: { isHorizontal: boolean; idx: number }[] = [];
  for (const e of undrawn) {
    let n = 0;
    for (const [r, c] of dotsEdgeBoxes(e.isHorizontal, e.idx)) {
      if (dotsBoxSides(h, v, r, c) === 3) n++;
    }
    if (n > bestBoxes) {
      bestBoxes = n;
      taking.length = 0;
      taking.push(e);
    } else if (n === bestBoxes && n > 0) {
      taking.push(e);
    }
  }
  if (taking.length > 0) return pick(taking)!;

  // 2. Otherwise avoid handing the opponent a box: skip edges that
  // would leave a box with 3 sides (the opponent takes it next).
  // If every remaining edge does that, return null — the caller's
  // random move is no worse than any choice here.
  const safe = undrawn.filter((e) => {
    for (const [r, c] of dotsEdgeBoxes(e.isHorizontal, e.idx)) {
      if (dotsBoxSides(h, v, r, c) === 2) return false;
    }
    return true;
  });
  return pick(safe) ?? null;
}
