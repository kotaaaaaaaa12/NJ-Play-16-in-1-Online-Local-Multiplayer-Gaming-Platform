// Smarter-bot heuristics for the misc games (NJ Play v1.4.2).
//
// Pure functions only: each chooser takes the minimal slice of state it
// needs and returns one move payload (or null). The caller (bot.ts,
// wired up separately) falls back to the old random move on null, so
// returning null whenever a choice is not clearly good is always safe.
//
// Nothing here touches game state, validation, rewards, or bot-room
// rules. Legality is guarded conservatively: every returned move is
// one the corresponding validator accepts for the inputs given
// (movable tokens / undrawn numbers / getValidMoves / a found word
// line). `bot.ts` is deliberately NOT imported (no import cycle);
// the word search and the crypto RNG helpers are re-implemented here.
//
// Sources (read before writing; do not re-derive from memory):
// - Ludo geometry / safe cells: `./ludo` (`getTokenCoordinate`,
//   `isSafeCell`, `playerPaths`). Steps are per-color: -1 yard,
//   0-50 outer track, 51-55 home stretch, 56 home. Safe cells are
//   the 4 start tiles + the 4 star tiles (ludo.ts `safeCoordinates`).
// - Snakes & ladders table: `../state` `SNAKES_LADDERS` (single source
//   of truth; ladders 4->14, 9->31, 20->38, 28->84, 40->59, 51->67,
//   63->81, 71->91; snakes 17->7, 54->34, 62->19, 64->60, 87->24,
//   93->73, 95->75, 99->78). From the yard (-1) a token lands on
//   `dice`, not 0.
// - Bingo: 5x5 row-major card, NO free centre — `checkBingoLines`
//   (bingo.ts) counts a line only when all 5 cells are drawn.
// - Quoridor goals (quoridor.ts `hasPathToGoal` / `getQuoridorDistance`):
//   2P: active[0] -> row 0, active[1] -> row 8. 4P: red -> row 0,
//   yellow -> row 8, green -> col 8, blue -> col 0. Start pawns:
//   2P active[0]=76 (row 8), active[1]=4 (row 0); 4P red=76,
//   yellow=4, green=36, blue=44.
// - Word: 10x10 grid, straight contiguous line in any of 8 directions
//   (same rule as bot.ts `findWordCells` / word.ts `isValidWordLine`).

import { getTokenCoordinate, isSafeCell } from './ludo';
import { SNAKES_LADDERS } from '../state';
import {
  getQuoridorDistance,
  getValidMoves,
  isPathBlockedByWall,
  isWallSlotOccupied,
  wouldWallTrapAnyPlayer,
  type QuoridorWall,
} from './quoridor';
import type { Color } from './common';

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

function pickRandom<T>(arr: readonly T[]): T | undefined {
  return arr.length > 0 ? arr[randomInt(arr.length)] : undefined;
}

// =====================================================================
// Ludo / Snakes — chooseTokenMove
// =====================================================================

export interface TokenMoveFlags {
  requireSixToOpen: boolean;
  requireKillToEnterHome: boolean;
  hasKilled: boolean;
}

function ludoNewStep(old: number, dice: number, looping: boolean): number | null {
  if (old === 56) return null;
  if (old === -1) return 0;
  const next = old + dice;
  if (!looping && next > 56) return null; // overshoot: not movable
  return next;
}

/**
 * Ludo pick, best first:
 *   3 capture — land on an opponent token on the outer track (steps
 *     0-50, or >50 while looping), on a non-safe cell. Extra turn +
 *     sends the opponent home. The move itself stays legal even if
 *     the capture is blocked by a `doubleTokenSafeBlock` blockade
 *     (that flag is not passed in here), so the worst case is a
 *     plain move, never an illegal one.
 *   2 home — land exactly on 56. Extra turn.
 *   1 safe cell — land on a start/star tile where nobody can
 *     capture this token.
 *   0 plain non-stacking move — do not pile onto a tile one of my
 *     own tokens already occupies.
 * A move that only stacks (and is none of the above) scores -1, so
 * when every movable token would only stack, this returns null and
 * the caller falls back to random.
 *
 * Opponent looping is not known here (`flags.hasKilled` is mine
 * only), so an opponent token's coordinate is tested both as a
 * looping and a non-looping token; a match on either counts as a
 * capture candidate.
 */
function chooseLudoMove(
  allTokens: Record<string, number[]>,
  me: string,
  dice: number,
  movable: number[],
  flags: TokenMoveFlags,
): { tokenId: number } | null {
  const myTokens = allTokens[me];
  if (!Array.isArray(myTokens)) return null;
  const looping = !!(flags.requireKillToEnterHome && !flags.hasKilled);
  const myColor = me as Color;

  let bestScore = -1;
  let best: number[] = [];
  for (const tokenId of movable) {
    if (!Number.isInteger(tokenId) || tokenId < 0 || tokenId > 3) continue;
    const old = myTokens[tokenId];
    if (typeof old !== 'number') continue;
    const next = ludoNewStep(old, dice, looping);
    if (next === null) continue;
    const coord = getTokenCoordinate(myColor, tokenId, next, looping);
    const onOuter = (next >= 0 && next <= 50) || (looping && next > 50);

    let score = -1;
    if (onOuter && !isSafeCell(coord.x, coord.y)) {
      // Capture? Any opponent token on this exact board coordinate.
      let captures = false;
      for (const oppColor of Object.keys(allTokens)) {
        if (oppColor === me) continue;
        const oppTokens = allTokens[oppColor];
        if (!Array.isArray(oppTokens)) continue;
        for (let t = 0; t < 4; t++) {
          const oppStep = oppTokens[t];
          if (typeof oppStep !== 'number') continue;
          const oppOnOuter =
            (oppStep >= 0 && oppStep <= 50) || oppStep > 50; // looping unknown: test both
          if (!oppOnOuter) continue;
          const opp = oppColor as Color;
          for (const oppLooping of [false, true]) {
            const c = getTokenCoordinate(opp, t, oppStep, oppLooping);
            if (c.x === coord.x && c.y === coord.y) {
              captures = true;
              break;
            }
          }
          if (captures) break;
        }
        if (captures) break;
      }
      if (captures) score = 3;
    }
    if (score < 0 && next === 56) score = 2;
    if (score < 0 && isSafeCell(coord.x, coord.y)) score = 1;
    if (score < 0) {
      // Stacking? Another of my tokens already on this coordinate.
      // (Yard spots differ per tokenId and home tokens are excluded
      // above, so an equal coordinate is a real pile-up.)
      let stacks = false;
      for (let t = 0; t < 4; t++) {
        if (t === tokenId) continue;
        const other = myTokens[t];
        if (typeof other !== 'number' || other === -1) continue;
        const c = getTokenCoordinate(myColor, t, other, looping);
        if (c.x === coord.x && c.y === coord.y) {
          stacks = true;
          break;
        }
      }
      if (!stacks) score = 0;
    }
    if (score < 0) continue;
    if (score > bestScore) {
      bestScore = score;
      best = [tokenId];
    } else if (score === bestScore) {
      best.push(tokenId);
    }
  }
  if (bestScore < 0) return null;
  const tokenId = pickRandom(best);
  return tokenId === undefined ? null : { tokenId };
}

/**
 * Snakes pick, best first:
 *   3 reach exactly 100 (win the game).
 *   2 climb a ladder (land on a ladder foot: destination > landing
 *     square).
 *   1 plain move that does NOT land on a snake head.
 * A move landing on a snake head (destination < landing square)
 * scores -1, so when every movable token would land on a snake head
 * this returns null and the caller falls back to random.
 */
function chooseSnakesMove(
  allTokens: Record<string, number[]>,
  me: string,
  dice: number,
  movable: number[],
): { tokenId: number } | null {
  const myTokens = allTokens[me];
  if (!Array.isArray(myTokens)) return null;

  let bestScore = -1;
  let best: number[] = [];
  for (const tokenId of movable) {
    if (!Number.isInteger(tokenId) || tokenId < 0 || tokenId > 3) continue;
    const old = myTokens[tokenId];
    if (typeof old !== 'number') continue;
    const next = old === -1 ? dice : old + dice;
    if (next > 100) continue; // overshoot: not movable
    let score: number;
    if (next === 100) score = 3;
    else {
      const dest = SNAKES_LADDERS[next];
      if (dest !== undefined && dest > next) score = 2; // ladder foot
      else if (dest !== undefined && dest < next) score = -1; // snake head
      else score = 1;
    }
    if (score < 0) continue;
    if (score > bestScore) {
      bestScore = score;
      best = [tokenId];
    } else if (score === bestScore) {
      best.push(tokenId);
    }
  }
  if (bestScore < 0) return null;
  const tokenId = pickRandom(best);
  return tokenId === undefined ? null : { tokenId };
}

/**
 * Pick a token move for Ludo / Snakes from `movable` (the token ids
 * the caller already verified can move with this dice roll — see
 * bot.ts `botTokenMove`). Returns null when no movable token offers
 * any heuristic advantage (caller falls back to random / pass).
 */
export function chooseTokenMove(
  gameType: 'ludo' | 'snakes',
  allTokens: Record<string, number[]>,
  me: string,
  dice: number,
  movable: number[],
  flags: { requireSixToOpen: boolean; requireKillToEnterHome: boolean; hasKilled: boolean },
): { tokenId: number } | null {
  if (!Array.isArray(movable) || movable.length === 0) return null;
  if (typeof dice !== 'number' || !Number.isInteger(dice) || dice < 1 || dice > 6) return null;
  if (gameType === 'snakes') return chooseSnakesMove(allTokens, me, dice, movable);
  return chooseLudoMove(allTokens, me, dice, movable, flags);
}

// =====================================================================
// Bingo — chooseBingoNumber
// =====================================================================

/** The 12 lines of a 5x5 row-major card: 5 rows, 5 cols, 2 diags. */
const BINGO_LINES: number[][] = (() => {
  const lines: number[][] = [];
  for (let r = 0; r < 5; r++) lines.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
  for (let c = 0; c < 5; c++) lines.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
  lines.push([0, 6, 12, 18, 24]);
  lines.push([4, 8, 12, 16, 20]);
  return lines;
})();

/**
 * Pick a number to call from my own card (undrawn only):
 *   1st completing a line (bingo — the call finishes a row, column
 *       or diagonal; ties broken randomly),
 *   2nd maximising "reach" — the number of lines left exactly one
 *       number short after this call (ties broken randomly).
 * Returns null when no undrawn number completes a line or creates a
 * reach (caller falls back to random). No free centre: every line
 * needs all 5 cells drawn.
 */
export function chooseBingoNumber(
  myCard: number[],
  drawn: number[],
): { num: number } | null {
  if (!Array.isArray(myCard) || myCard.length !== 25) return null;
  if (!Array.isArray(drawn)) return null;
  const drawnSet = new Set(drawn);
  const undrawn = myCard.filter(
    (n) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 25 && !drawnSet.has(n),
  );
  if (undrawn.length === 0) return null;

  const completers: number[] = [];
  let bestReach = 0;
  let bestReachNums: number[] = [];
  for (const num of undrawn) {
    const after = new Set(drawnSet);
    after.add(num);
    let completes = false;
    let reach = 0;
    for (const line of BINGO_LINES) {
      let hit = 0;
      for (const idx of line) if (after.has(myCard[idx])) hit++;
      if (hit === 5) completes = true;
      else if (hit === 4) reach++;
    }
    if (completes) {
      completers.push(num);
    } else if (reach > 0) {
      if (reach > bestReach) {
        bestReach = reach;
        bestReachNums = [num];
      } else if (reach === bestReach) {
        bestReachNums.push(num);
      }
    }
  }
  if (completers.length > 0) {
    const num = pickRandom(completers);
    return num === undefined ? null : { num };
  }
  if (bestReachNums.length > 0) {
    const num = pickRandom(bestReachNums);
    return num === undefined ? null : { num };
  }
  return null;
}

// =====================================================================
// Quoridor — chooseQuoridorAction
// =====================================================================

/**
 * BFS shortest-path length from `pos` to `color`'s goal, walls
 * considered, pawns ignored (same goal test as `hasPathToGoal`).
 * Infinity when unreachable (cannot happen for a legal wall, since
 * `wouldWallTrapAnyPlayer` forbids trapping anyone).
 */
function bfsGoalDistance(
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

function isWellFormedWall(w: unknown): w is QuoridorWall {
  if (!w || typeof w !== 'object') return false;
  const wall = w as { x?: unknown; y?: unknown; dir?: unknown };
  return (
    typeof wall.x === 'number' &&
    Number.isInteger(wall.x) &&
    wall.x >= 0 &&
    wall.x <= 7 &&
    typeof wall.y === 'number' &&
    Number.isInteger(wall.y) &&
    wall.y >= 0 &&
    wall.y <= 7 &&
    (wall.dir === 'h' || wall.dir === 'v')
  );
}

/**
 * Walk toward my goal (the `getValidMoves` destination with the
 * smallest `getQuoridorDistance` — plain row/column distance to my
 * goal; ties broken randomly). Walls are used sparingly: a wall is
 * placed only when it lengthens the closest opponent's BFS shortest
 * path without lengthening mine, and only when that delay is worth a
 * tempo — a delay of 2+ steps, or any delay when my best walk gains
 * nothing (e.g. I am walled in and can only sidestep). Every wall
 * candidate is checked with `isWallSlotOccupied` and
 * `wouldWallTrapAnyPlayer`, so a returned wall always validates.
 * Returns null when there is no legal walk and no useful wall.
 */
export function chooseQuoridorAction(
  pawns: Record<string, number>,
  walls: unknown[],
  wallsLeft: Record<string, number>,
  active: string[],
  me: string,
): { type: 'move'; position: number } | { type: 'wall'; wallDir: 'h' | 'v'; wallX: number; wallY: number } | null {
  if (!pawns || typeof pawns !== 'object') return null;
  const myPos = pawns[me];
  if (typeof myPos !== 'number' || !Number.isInteger(myPos) || myPos < 0 || myPos > 80) return null;
  const activeColors = (Array.isArray(active) ? active : []).filter(
    (c): c is Color => typeof c === 'string' && ['red', 'green', 'yellow', 'blue'].includes(c),
  );
  if (!activeColors.includes(me as Color)) return null;
  const cleanWalls: QuoridorWall[] = (Array.isArray(walls) ? walls : []).filter(isWellFormedWall);
  const pawnsRecord = pawns as Record<string, number>;

  const moves = getValidMoves(myPos, cleanWalls, pawnsRecord, activeColors);
  const myColor = me as Color;
  const myDist = getQuoridorDistance(myColor, myPos, activeColors);
  let bestMoveDist = Infinity;
  let bestMoves: number[] = [];
  for (const m of moves) {
    const d = getQuoridorDistance(myColor, m, activeColors);
    if (d < bestMoveDist) {
      bestMoveDist = d;
      bestMoves = [m];
    } else if (d === bestMoveDist) {
      bestMoves.push(m);
    }
  }
  const moveGain = Number.isFinite(bestMoveDist) ? myDist - bestMoveDist : 0;

  // --- wall search: delay the closest opponent ---
  let bestWall: { type: 'wall'; wallDir: 'h' | 'v'; wallX: number; wallY: number } | null = null;
  let bestWallGain = 0;
  if ((wallsLeft?.[me] ?? 0) > 0) {
    const opponents = activeColors.filter((c) => c !== me);
    let leader: Color | null = null;
    let leaderDist = Infinity;
    for (const opp of opponents) {
      const oppPos = pawns[opp];
      if (typeof oppPos !== 'number' || oppPos < 0 || oppPos > 80) continue;
      const d = bfsGoalDistance(oppPos, opp, cleanWalls, activeColors);
      if (d < leaderDist) {
        leaderDist = d;
        leader = opp;
      }
    }
    if (leader !== null && Number.isFinite(leaderDist)) {
      const leaderPos = pawns[leader] as number;
      const myBfs = bfsGoalDistance(myPos, me, cleanWalls, activeColors);
      const bestWalls: { wallDir: 'h' | 'v'; wallX: number; wallY: number }[] = [];
      for (let wallY = 0; wallY < 8; wallY++) {
        for (let wallX = 0; wallX < 8; wallX++) {
          for (const wallDir of ['h', 'v'] as const) {
            if (isWallSlotOccupied(cleanWalls, wallX, wallY, wallDir)) continue;
            if (wouldWallTrapAnyPlayer(wallX, wallY, wallDir, cleanWalls, pawnsRecord, activeColors)) continue;
            const trialWalls: QuoridorWall[] = [...cleanWalls, { x: wallX, y: wallY, dir: wallDir, color: myColor }];
            const newLeaderDist = bfsGoalDistance(leaderPos, leader, trialWalls, activeColors);
            if (!(newLeaderDist > leaderDist)) continue;
            const newMyDist = bfsGoalDistance(myPos, me, trialWalls, activeColors);
            if (newMyDist > myBfs) continue; // must not slow me down
            const gain = newLeaderDist - leaderDist;
            if (gain > bestWallGain) {
              bestWallGain = gain;
              bestWalls.length = 0;
              bestWalls.push({ wallDir, wallX, wallY });
            } else if (gain === bestWallGain) {
              bestWalls.push({ wallDir, wallX, wallY });
            }
          }
        }
      }
      if (bestWalls.length > 0) {
        const w = pickRandom(bestWalls);
        if (w) bestWall = { type: 'wall', ...w };
      }
    }
  }

  // A goal-reaching walk always wins; otherwise a wall is worth it
  // only for a 2+ step delay, or any delay when walking gains nothing.
  if (bestWall && bestWallGain >= 1 && (bestMoves.length === 0 || bestWallGain >= 2 || moveGain <= 0)) {
    return bestWall;
  }
  if (bestMoves.length > 0) {
    const position = pickRandom(bestMoves);
    return position === undefined ? null : { type: 'move', position };
  }
  if (bestWall) return bestWall; // no walk at all: a delaying wall beats nothing
  return null;
}

// =====================================================================
// Word — chooseWordMove
// =====================================================================

const WORD_DIRS: [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

/**
 * Find cells spelling `word` as a straight contiguous line on the
 * 10x10 grid, in any of the 8 directions. Same rule as bot.ts
 * `findWordCells`, re-implemented here so this module never imports
 * bot.ts (no import cycle). Returns null when the word is not on
 * the grid.
 */
function findWordCellsLocal(grid: string[], word: string): number[] | null {
  const w = word.toUpperCase();
  if (w.length === 0) return null;
  for (let s = 0; s < 100; s++) {
    if ((grid[s] ?? '').toUpperCase() !== w[0]) continue;
    const x0 = s % 10;
    const y0 = Math.floor(s / 10);
    for (const [dx, dy] of WORD_DIRS) {
      const cells = [s];
      let ok = true;
      for (let i = 1; i < w.length; i++) {
        const x = x0 + i * dx;
        const y = y0 + i * dy;
        if (x < 0 || x >= 10 || y < 0 || y >= 10) { ok = false; break; }
        const idx = y * 10 + x;
        if ((grid[idx] ?? '').toUpperCase() !== w[i]) { ok = false; break; }
        cells.push(idx);
      }
      if (ok) return cells;
    }
  }
  return null;
}

/**
 * Of `candidates`, pick the longest word that is actually found on
 * the grid (ties broken randomly) and return it with its cells.
 * With a single candidate (e.g. the caller passing only
 * `state.wordCurrentWord`) this reduces to the old behaviour: that
 * word, when found. Returns null when no candidate is on the grid.
 * Note: the caller must still only pass words that are legal claims
 * (the current target); this function only searches the grid.
 */
export function chooseWordMove(
  grid: string[],
  candidates: string[],
): { word: string; cells: number[] } | null {
  if (!Array.isArray(grid) || grid.length !== 100) return null;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  let bestLen = 0;
  let best: { word: string; cells: number[] }[] = [];
  for (const word of candidates) {
    if (typeof word !== 'string' || word.length === 0) continue;
    const cells = findWordCellsLocal(grid, word);
    if (!cells) continue;
    if (cells.length > bestLen) {
      bestLen = cells.length;
      best = [{ word, cells }];
    } else if (cells.length === bestLen) {
      best.push({ word, cells });
    }
  }
  if (best.length === 0) return null;
  return pickRandom(best) ?? null;
}
