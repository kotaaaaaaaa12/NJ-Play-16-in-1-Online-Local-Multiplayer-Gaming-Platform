// Quoridor validator — pure functions ported almost verbatim from
// NJ Play's src/games/Quoridor/QuoridorBoard.tsx (isPathBlockedByWall,
// getValidMoves, hasPathToGoal, wouldWallTrapAnyPlayer, and the wall
// overlap check in handleWallClick), plus the win / ranking rules from
// makeQuoridorMove in src/services/network.ts.
//
// State (9x9, position 0-80, row = floor(pos/9), col = pos%9):
// - `quoridorPawns`: `Record<Color, number>` (inactive colors are -1
//   in 2P rooms — buildStartState, worker/src/state.ts).
// - `quoridorWalls`: `{ x, y, dir, color }[]`, x/y 0..7.
// - `quoridorWallsLeft`: `Record<Color, number>`, 10 each at start.
//
// Payloads:
// - move `{ type: 'move', position: number }` — pawn moves one
//   orthogonal step (with the jump / diagonal-jump rules).
// - wall `{ type: 'wall', wallDir: 'h' | 'v', wallX: number,
//   wallY: number }` — place a wall (client also sends
//   `position: -1`, which is ignored here).
//
// Rules (mirroring the NJ Play client):
// - Pawn moves one orthogonal step; a wall-blocked step is illegal.
//   Stepping onto an adjacent opponent pawn jumps straight over it
//   when the landing tile is on the board, unblocked and empty;
//   otherwise the two diagonal tiles beside the opponent are tried.
// - Wall placement: wallX/wallY 0..7, wallsLeft > 0, no overlap
//   (same spot, same-direction |d|<2, or a perpendicular crossing
//   at the same x,y), and after placement EVERY player must still
//   have a BFS path to their goal ("No Trapping" rule).
// - Win: the mover's pawn reaches its goal (2P: activeColors[0]
//   row 0, activeColors[1] row 8; 4P: red row 0, yellow row 8,
//   green col 8, blue col 0). `winners` = [winner, the rest sorted
//   by getQuoridorDistance ascending] — the plain row/column
//   distance from makeQuoridorMove, NOT a BFS distance.
// - Every action (move or wall) advances the turn; there are no
//   extra turns.

import {
  activeColors,
  cloneState,
  finishGame,
  isIntegerIndex,
  nextTurn,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';

export interface QuoridorWall {
  x: number;
  y: number;
  dir: 'h' | 'v';
  color: Color;
}

const BOARD = 9;

/**
 * Check if a specific wall blocks movement between tile A and tile B
 * (adjacent indices). Ported from QuoridorBoard.tsx
 * `isPathBlockedByWall`.
 */
export function isPathBlockedByWall(
  idxA: number,
  idxB: number,
  walls: QuoridorWall[],
): boolean {
  const rA = Math.floor(idxA / BOARD);
  const cA = idxA % BOARD;
  const rB = Math.floor(idxB / BOARD);
  const cB = idxB % BOARD;

  const minR = Math.min(rA, rB);
  const minC = Math.min(cA, cB);

  // If movement is horizontal (same row, adjacent columns)
  if (rA === rB && Math.abs(cA - cB) === 1) {
    // Check for vertical walls blocking this column boundary
    // A vertical wall at column gap C and row gap R blocks transition between (R, C) and (R, C+1)
    // and (R+1, C) and (R+1, C+1).
    return walls.some((w) => w.dir === 'v' && w.x === minC && (w.y === rA || w.y === rA - 1));
  }

  // If movement is vertical (same column, adjacent rows)
  if (cA === cB && Math.abs(rA - rB) === 1) {
    // Check for horizontal walls blocking this row boundary
    // A horizontal wall at row gap R and column gap C blocks transition between (R, C) and (R+1, C)
    // and (R, C+1) and (R+1, C+1).
    return walls.some((w) => w.dir === 'h' && w.y === minR && (w.x === cA || w.x === cA - 1));
  }

  return false;
}

/**
 * BFS pathfinder to ensure the "No Trapping" rule is respected.
 * Ported from QuoridorBoard.tsx `hasPathToGoal`. `active` is the
 * room's active colors in canonical order; 2P goals are the first /
 * second active color's rows, 4P goals are fixed per color.
 */
export function hasPathToGoal(
  startPos: number,
  color: Color,
  walls: QuoridorWall[],
  active: Color[],
): boolean {
  const isTwoPlayer = active.length === 2;
  const visited = new Set<number>();
  const queue: number[] = [startPos];
  visited.add(startPos);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const r = Math.floor(curr / BOARD);
    const c = curr % BOARD;

    // Check if goal row/column is reached
    if (isTwoPlayer) {
      if (color === active[0] && r === 0) return true;
      if (color === active[1] && r === 8) return true;
    } else {
      if (color === 'red' && r === 0) return true;
      if (color === 'yellow' && r === 8) return true;
      if (color === 'green' && c === 8) return true;
      if (color === 'blue' && c === 0) return true;
    }

    // Neighbors
    const neighbors = [
      { r: r - 1, c, idx: (r - 1) * BOARD + c }, // Up
      { r: r + 1, c, idx: (r + 1) * BOARD + c }, // Down
      { r, c: c - 1, idx: r * BOARD + (c - 1) }, // Left
      { r, c: c + 1, idx: r * BOARD + (c + 1) }, // Right
    ];

    for (const n of neighbors) {
      if (n.r >= 0 && n.r < BOARD && n.c >= 0 && n.c < BOARD) {
        if (!visited.has(n.idx)) {
          if (!isPathBlockedByWall(curr, n.idx, walls)) {
            visited.add(n.idx);
            queue.push(n.idx);
          }
        }
      }
    }
  }

  return false;
}

/**
 * True when placing a wall at (x, y, dir) would leave any player
 * with no path to their goal. Ported from QuoridorBoard.tsx
 * `wouldWallTrapAnyPlayer`.
 */
export function wouldWallTrapAnyPlayer(
  x: number,
  y: number,
  dir: 'h' | 'v',
  walls: QuoridorWall[],
  pawns: Record<string, number>,
  active: Color[],
): boolean {
  // Construct candidate walls list including the temporary new wall
  const candidateWalls = [...walls, { x, y, dir, color: 'red' as Color }];

  for (const col of active) {
    const startPos = pawns[col] ?? -1;
    if (startPos !== -1) {
      if (!hasPathToGoal(startPos, col, candidateWalls, active)) {
        return true; // Someone is trapped!
      }
    }
  }
  return false;
}

/**
 * Wall-slot overlap check. Ported from QuoridorBoard.tsx
 * `handleWallClick` (`isOccupied`): an exact match, a same-direction
 * wall within 1 of the coordinate, or a perpendicular wall crossing
 * at the same x,y all forbid the placement.
 */
export function isWallSlotOccupied(
  walls: QuoridorWall[],
  x: number,
  y: number,
  dir: 'h' | 'v',
): boolean {
  return walls.some((w) => {
    if (w.x === x && w.y === y) return true; // Exact match
    if (dir === 'h') {
      if (w.dir === 'h' && Math.abs(w.x - x) < 2 && w.y === y) return true; // Overlap horizontal
      if (w.dir === 'v' && w.x === x && w.y === y) return true; // Cross overlap
    } else {
      if (w.dir === 'v' && Math.abs(w.y - y) < 2 && w.x === x) return true; // Overlap vertical
      if (w.dir === 'h' && w.y === y && w.x === x) return true; // Cross overlap
    }
    return false;
  });
}

/**
 * Get valid pawn moves for the pawn at `pos`. Ported from
 * QuoridorBoard.tsx `getValidMoves` (jump / diagonal-jump rules).
 * `pawns` maps every active color to its tile; `active` is the
 * room's active colors in canonical order.
 */
export function getValidMoves(
  pos: number,
  walls: QuoridorWall[],
  pawns: Record<string, number>,
  active: Color[],
): number[] {
  const r = Math.floor(pos / BOARD);
  const c = pos % BOARD;
  const candidates: number[] = [];

  const isOccupied = (idx: number): boolean =>
    active.some((col) => (pawns[col] ?? -1) === idx);

  // Neighbors
  const neighbors = [
    { r: r - 1, c, idx: (r - 1) * BOARD + c }, // Up
    { r: r + 1, c, idx: (r + 1) * BOARD + c }, // Down
    { r, c: c - 1, idx: r * BOARD + (c - 1) }, // Left
    { r, c: c + 1, idx: r * BOARD + (c + 1) }, // Right
  ];

  for (const n of neighbors) {
    if (n.r >= 0 && n.r < BOARD && n.c >= 0 && n.c < BOARD) {
      // Check wall block
      if (!isPathBlockedByWall(pos, n.idx, walls)) {
        // Check if occupied by another pawn (Quoridor jump rule)
        if (isOccupied(n.idx)) {
          // Calculate jump position in same direction
          const dr = n.r - r;
          const dc = n.c - c;
          const jr = n.r + dr;
          const jc = n.c + dc;
          const jIdx = jr * BOARD + jc;

          // Check straight jump blockages
          const isStraightBlocked =
            jr < 0 || jr >= BOARD || jc < 0 || jc >= BOARD || isPathBlockedByWall(n.idx, jIdx, walls);
          const isStraightOccupied = isOccupied(jIdx);

          if (!isStraightBlocked && !isStraightOccupied) {
            candidates.push(jIdx);
          } else {
            // Diagonal jump options: left/right of the opponent's tile relative to movement direction
            if (dr === 0) {
              // Moving horizontally, side moves are vertical
              const upR = n.r - 1;
              const upIdx = upR * BOARD + n.c;
              if (upR >= 0 && !isPathBlockedByWall(n.idx, upIdx, walls) && !isOccupied(upIdx)) {
                candidates.push(upIdx);
              }
              const downR = n.r + 1;
              const downIdx = downR * BOARD + n.c;
              if (downR < BOARD && !isPathBlockedByWall(n.idx, downIdx, walls) && !isOccupied(downIdx)) {
                candidates.push(downIdx);
              }
            } else {
              // Moving vertically, side moves are horizontal
              const leftC = n.c - 1;
              const leftIdx = n.r * BOARD + leftC;
              if (leftC >= 0 && !isPathBlockedByWall(n.idx, leftIdx, walls) && !isOccupied(leftIdx)) {
                candidates.push(leftIdx);
              }
              const rightC = n.c + 1;
              const rightIdx = n.r * BOARD + rightC;
              if (rightC < BOARD && !isPathBlockedByWall(n.idx, rightIdx, walls) && !isOccupied(rightIdx)) {
                candidates.push(rightIdx);
              }
            }
          }
        } else {
          candidates.push(n.idx);
        }
      }
    }
  }

  return candidates;
}

/**
 * Plain row/column distance of a pawn from its goal, IGNORING walls.
 * Ported from `getQuoridorDistance` inside makeQuoridorMove
 * (src/services/network.ts) — this is the ranking the client uses
 * for `winners` after a win, not a BFS shortest-path distance.
 */
export function getQuoridorDistance(
  pColor: Color,
  pIdx: number,
  active: Color[],
): number {
  const isTwoPlayer = active.length === 2;
  const pr = Math.floor(pIdx / BOARD);
  const pc = pIdx % BOARD;
  if (isTwoPlayer) {
    if (pColor === active[0]) return pr;
    if (pColor === active[1]) return 8 - pr;
  } else {
    if (pColor === 'red') return pr;
    if (pColor === 'yellow') return 8 - pr;
    if (pColor === 'green') return 8 - pc;
    if (pColor === 'blue') return pc;
  }
  return 9;
}

/** True when the pawn at `pos` has reached `color`'s goal. */
export function isGoalReached(pos: number, color: Color, active: Color[]): boolean {
  const isTwoPlayer = active.length === 2;
  const r = Math.floor(pos / BOARD);
  const c = pos % BOARD;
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
}

export function validateQuoridor(state: any, payload: any, color: Color): ValidateResult {
  const pawns = state?.quoridorPawns;
  if (!pawns || typeof pawns !== 'object') {
    return { error: 'Quoridor pawns are missing or malformed.' };
  }
  const walls: QuoridorWall[] = Array.isArray(state?.quoridorWalls) ? state.quoridorWalls : [];
  const wallsLeft: Record<string, number> = {
    red: 10,
    green: 10,
    yellow: 10,
    blue: 10,
    ...(state?.quoridorWallsLeft || {}),
  };
  const active = activeColors(state);
  const myPos = pawns[color] ?? -1;

  if (!payload || typeof payload !== 'object') {
    return { error: "Quoridor move needs { type: 'move', position } or { type: 'wall', wallDir, wallX, wallY }." };
  }

  if (payload.type === 'move') {
    if (!isIntegerIndex(payload.position, 0, 80)) {
      return { error: 'Quoridor move needs a position 0-80.' };
    }
    if (myPos < 0 || myPos > 80) {
      return { error: 'Quoridor pawn is missing.' };
    }
    const valid = getValidMoves(myPos, walls, pawns, active);
    if (!valid.includes(payload.position)) {
      return { error: 'Illegal Quoridor move.' };
    }

    const next = cloneState(state);
    next.quoridorPawns = { ...pawns, [color]: payload.position };
    next.quoridorWalls = walls;
    next.quoridorWallsLeft = wallsLeft;

    const lastAction = `${color.toUpperCase()} moved their pawn to tile ${payload.position}.`;

    if (isGoalReached(payload.position, color, active)) {
      const others = active
        .filter((c) => c !== color)
        .sort(
          (a, b) =>
            getQuoridorDistance(a, next.quoridorPawns[a], active) -
            getQuoridorDistance(b, next.quoridorPawns[b], active),
        );
      const winners: Color[] = [color, ...others];
      next.turn = nextTurn(next, color, [color]);
      finishGame(next, color, winners, { lastAction });
      touch(next, next.lastAction);
      return { state: next, winnerUid: winnerUidOf(next, color), status: 'finished' };
    }

    next.turn = nextTurn(next, color);
    touch(next, lastAction);
    return { state: next };
  }

  if (payload.type === 'wall') {
    if (payload.wallDir !== 'h' && payload.wallDir !== 'v') {
      return { error: "Quoridor wall needs wallDir 'h' or 'v'." };
    }
    if (!isIntegerIndex(payload.wallX, 0, 7) || !isIntegerIndex(payload.wallY, 0, 7)) {
      return { error: 'Quoridor wall needs wallX/wallY 0-7.' };
    }
    if ((wallsLeft[color] ?? 0) <= 0) {
      return { error: 'No walls left.' };
    }
    if (isWallSlotOccupied(walls, payload.wallX, payload.wallY, payload.wallDir)) {
      return { error: 'Quoridor wall slot is occupied.' };
    }
    if (wouldWallTrapAnyPlayer(payload.wallX, payload.wallY, payload.wallDir, walls, pawns, active)) {
      return { error: 'Quoridor wall would trap a player (no path to goal).' };
    }

    const next = cloneState(state);
    next.quoridorWalls = [
      ...walls,
      { x: payload.wallX, y: payload.wallY, dir: payload.wallDir, color },
    ];
    next.quoridorWallsLeft = { ...wallsLeft, [color]: (wallsLeft[color] ?? 0) - 1 };
    next.quoridorPawns = { ...pawns };
    next.turn = nextTurn(next, color);
    touch(
      next,
      `${color.toUpperCase()} placed a ${payload.wallDir === 'h' ? 'horizontal' : 'vertical'} wall at (${payload.wallX}, ${payload.wallY}).`,
    );
    return { state: next };
  }

  return { error: "Quoridor move needs type 'move' or 'wall'." };
}
