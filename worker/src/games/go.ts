// Go validator — adapted from NJ Play's GoLogic.ts, which is pure
// (it only imports the `Color` type) and is copied here in adapted
// form so the Worker has no dependency on frontend files.
//
// State (9x9 — GoLogic works on a 9x9 grid, `goBoard` is
// `(Color | null)[81]`):
// - `goBoard`: stones, `null` for empty intersections.
// - `goCaptures`: `Record<string, number>` of prisoners taken per
//   color (defaults to all zeros when absent).
// - `goPassCount`: consecutive passes so far (defaults to 0).
//
// Payloads:
// - `{ idx: number }` — place a stone on empty intersection `idx`
//   (0-80).
// - `{ pass: true }` — pass.
//
// Rules (mirroring the NJ Play client, handleGoMove / handleGoPass):
// - Empty point only. Suicide is forbidden UNLESS the move captures
//   at least one opponent group (captures are removed first, then the
//   mover's own group is checked for liberties).
// - Captured opponent groups are removed and counted in `goCaptures`.
// - A placement resets `goPassCount` to 0. A pass increments it; when
//   it reaches the number of active players (i.e. everyone passed
//   consecutively — two passes in a 2-player game) the game ends and
//   is scored.
// - The game also ends when the board is full or the next player has
//   no legal move after a placement.
// - Scoring is GoLogic's area scoring: stones on board + territory
//   (empty regions bordered by exactly one active color) + prisoners.
//   No komi. Highest score wins; a tie is a draw.
//
// LIMITATION — no ko rule: GoLogic has no ko tracking, and neither
// does this validator. The immediate recapture of a single stone
// (simple ko) is therefore allowed, so in principle the players could
// loop forever; the game still terminates via passes / board-full /
// no-legal-move. Adding ko would need a previous-board hash kept in
// GameState, which the NJ Play schema does not have.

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

export const GO_SIZE = 9;

type GoBoard = (Color | null)[];

function goNeighbors(idx: number): number[] {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const n: number[] = [];
  if (r > 0) n.push((r - 1) * 9 + c);
  if (r < 8) n.push((r + 1) * 9 + c);
  if (c > 0) n.push(r * 9 + (c - 1));
  if (c < 8) n.push(r * 9 + (c + 1));
  return n;
}

function findGroup(board: GoBoard, startIdx: number): { stones: Set<number>; liberties: Set<number> } {
  const color = board[startIdx];
  if (!color) return { stones: new Set(), liberties: new Set() };
  const stones = new Set<number>([startIdx]);
  const liberties = new Set<number>();
  const queue = [startIdx];
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    for (const n of goNeighbors(curr)) {
      if (board[n] === null) liberties.add(n);
      else if (board[n] === color && !stones.has(n)) {
        stones.add(n);
        queue.push(n);
      }
    }
  }
  return { stones, liberties };
}

/** Captures and suicide check for placing `color` at `idx` (GoLogic.checkGoMove). */
export function checkGoMove(board: GoBoard, idx: number, color: Color): { captures: Set<number>; isSuicide: boolean } {
  const tempBoard = [...board];
  tempBoard[idx] = color;
  const opponentCaptures = new Set<number>();
  for (const n of goNeighbors(idx)) {
    const opColor = tempBoard[n];
    if (opColor && opColor !== color) {
      const group = findGroup(tempBoard, n);
      if (group.liberties.size === 0) {
        for (const s of group.stones) opponentCaptures.add(s);
      }
    }
  }
  for (const s of opponentCaptures) tempBoard[s] = null;
  const ownGroup = findGroup(tempBoard, idx);
  return { captures: opponentCaptures, isSuicide: ownGroup.liberties.size === 0 };
}

export function hasAnyGoLegalMove(board: GoBoard, color: Color): boolean {
  for (let i = 0; i < 81; i++) {
    if (board[i] === null && !checkGoMove(board, i, color).isSuicide) return true;
  }
  return false;
}

/**
 * Area scoring (GoLogic.calculateGoWinnerAndScore): stones + territory
 * + prisoners per active color. Returns the winning color, 'draw' on a
 * tie, and per-color scores.
 */
export function scoreGo(
  board: GoBoard,
  captures: Record<string, number>,
  players: any,
): { winner: Color | 'draw'; scores: Record<Color, number> } {
  const active = (Object.keys(players ?? {}).filter((c) => players[c]) as Color[]);
  const stoneCounts: Record<Color, number> = { red: 0, green: 0, yellow: 0, blue: 0 };
  for (let i = 0; i < 81; i++) {
    const color = board[i];
    if (color) stoneCounts[color] = (stoneCounts[color] || 0) + 1;
  }
  const territory: Record<Color, number> = { red: 0, green: 0, yellow: 0, blue: 0 };
  const visited = new Set<number>();
  for (let i = 0; i < 81; i++) {
    if (board[i] === null && !visited.has(i)) {
      const region: number[] = [];
      const queue = [i];
      visited.add(i);
      let head = 0;
      const bordering = new Set<Color>();
      while (head < queue.length) {
        const curr = queue[head++];
        region.push(curr);
        for (const n of goNeighbors(curr)) {
          if (board[n] === null) {
            if (!visited.has(n)) {
              visited.add(n);
              queue.push(n);
            }
          } else if (board[n]) {
            bordering.add(board[n] as Color);
          }
        }
      }
      const activeBordering = [...bordering].filter((c) => active.includes(c));
      if (activeBordering.length === 1) {
        territory[activeBordering[0]] = (territory[activeBordering[0]] || 0) + region.length;
      }
    }
  }
  const scores: Record<Color, number> = { red: 0, green: 0, yellow: 0, blue: 0 };
  for (const c of active) {
    scores[c] = (stoneCounts[c] || 0) + (territory[c] || 0) + (captures[c] || 0);
  }
  let maxScore = -1;
  let winner: Color | 'draw' = 'draw';
  let isTie = false;
  for (const c of active) {
    if (scores[c] > maxScore) {
      maxScore = scores[c];
      winner = c;
      isTie = false;
    } else if (scores[c] === maxScore) {
      isTie = true;
    }
  }
  if (isTie) winner = 'draw';
  return { winner, scores };
}

function endGoByScore(next: any, board: GoBoard, captures: Record<string, number>): ValidateResult {
  const { winner, scores } = scoreGo(board, captures, next.players);
  const actives = activeColors(next);
  const ranked = [...actives].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
  const detail = actives.map((c) => `${c.toUpperCase()}: ${scores[c] || 0}`).join(', ');
  if (winner === 'draw') {
    finishGame(next, null, ranked, {
      drawReason: 'Equal score',
      lastAction: `Go over! It's a DRAW. Scores: ${detail}`,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }
  finishGame(next, winner, ranked, {
    lastAction: `Go over! ${winner.toUpperCase()} wins! Scores: ${detail}`,
  });
  touch(next, next.lastAction);
  return { state: next, winnerUid: winnerUidOf(next, winner), status: 'finished' };
}

export function validateGo(state: any, payload: any, color: Color): ValidateResult {
  const board = state?.goBoard;
  if (!Array.isArray(board) || board.length !== 81) {
    return { error: 'Go board is missing or malformed (expected goBoard[81], 9x9).' };
  }
  const actives = activeColors(state);

  // ---- Pass ----
  if (payload && payload.pass === true) {
    const next = cloneState(state);
    const newPassCount = (state.goPassCount || 0) + 1;
    next.goPassCount = newPassCount;
    if (newPassCount >= actives.length) {
      const captures = { ...(state.goCaptures || { red: 0, green: 0, yellow: 0, blue: 0 }) };
      next.goCaptures = captures;
      return endGoByScore(next, board, captures);
    }
    next.turn = nextTurn(next, color);
    touch(next, `${color.toUpperCase()} passed in Go.`);
    return { state: next };
  }

  // ---- Placement ----
  if (!payload || !isIntegerIndex(payload.idx, 0, 80)) {
    return { error: 'Go move needs { idx: 0-80 } or { pass: true }.' };
  }
  const idx = payload.idx as number;
  if (board[idx] !== null) return { error: 'Go intersection is already occupied.' };
  const { captures, isSuicide } = checkGoMove(board, idx, color);
  if (isSuicide) return { error: 'Illegal Go move: suicide is not allowed.' };

  const next = cloneState(state);
  const nb: GoBoard = next.goBoard;
  nb[idx] = color;
  const currentCaptures: Record<string, number> = {
    ...(state.goCaptures || { red: 0, green: 0, yellow: 0, blue: 0 }),
  };
  for (const s of captures) nb[s] = null;
  currentCaptures[color] = (currentCaptures[color] || 0) + captures.size;
  next.goCaptures = currentCaptures;
  next.goPassCount = 0;

  const nextT = nextTurn(next, color);
  if (nb.every((c) => c !== null) || !hasAnyGoLegalMove(nb, nextT)) {
    return endGoByScore(next, nb, currentCaptures);
  }

  next.turn = nextT;
  touch(next, `${color.toUpperCase()} placed a Go stone at ${idx}${captures.size > 0 ? ` (captured ${captures.size})` : ''}.`);
  return { state: next };
}
