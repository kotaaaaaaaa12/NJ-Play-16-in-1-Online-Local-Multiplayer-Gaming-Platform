// Dots & Boxes validator — adapted from NJ Play's client rules
// (src/services/network.ts `makeDotsMove`, 1873-1957) and the board
// geometry in src/games/DotsAndBoxes/DotsAndBoxesBoard.tsx.
//
// State:
// - `dotsHorizontal`: `(Color | null)[30]` — 6 rows x 5 cols,
//   index `r * 5 + c`.
// - `dotsVertical`: `(Color | null)[30]` — 6 cols x 5 rows,
//   index `c * 5 + r`.
// - `dotsBoxes`: `(Color | null)[25]` — 5x5, index `r * 5 + c`.
// - `dotsScores`: `Record<Color, number>` of completed boxes.
//
// Payload: `{ isHorizontal: boolean, idx: number }` — draw the
// mover's colour on edge `idx` (0-29) of the chosen orientation.
//
// Rules (mirroring the NJ Play client, makeDotsMove):
// - Empty edge only; an occupied edge (or an out-of-range idx) is
//   rejected. A single edge can complete up to two boxes (the two
//   boxes sharing it); each completed box scores +1 for the mover.
// - Completing at least one box KEEPS the turn (the mover plays
//   again, so chains are possible). Otherwise the turn advances.
// - All 25 boxes filled: the game ends. `winners` is ranked by
//   score descending, ties broken by colour order
//   (red -> green -> yellow -> blue) for display; tied-first players
//   split the prize pool via rankGroups (v1.4.26) and everyone tied
//   is a draw (entry fee refunded).

import {
  COLOR_ORDER,
  activeColors,
  cloneState,
  finishGame,
  isIntegerIndex,
  nextTurn,
  rankGroupsFromScores,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';

/**
 * Check every box against the (cloned) edge arrays and credit any
 * newly completed box to `color`, mirroring makeDotsMove's box loop:
 * box (r, c) needs top h[r*5+c], bottom h[(r+1)*5+c],
 * left v[c*5+r] and right v[(c+1)*5+r].
 * Returns the number of boxes completed by this move.
 */
export function checkCompletedBoxes(
  h: (Color | null)[],
  v: (Color | null)[],
  boxes: (Color | null)[],
  color: Color,
): number {
  let completed = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const boxIdx = r * 5 + c;
      if (!boxes[boxIdx]) {
        const topIdx = r * 5 + c;
        const botIdx = (r + 1) * 5 + c;
        const leftIdx = c * 5 + r;
        const rightIdx = (c + 1) * 5 + r;
        if (h[topIdx] && h[botIdx] && v[leftIdx] && v[rightIdx]) {
          boxes[boxIdx] = color;
          completed++;
        }
      }
    }
  }
  return completed;
}

export function validateDots(state: any, payload: any, color: Color): ValidateResult {
  const h = state?.dotsHorizontal;
  const v = state?.dotsVertical;
  const boxes = state?.dotsBoxes;
  if (
    !Array.isArray(h) || h.length !== 30 ||
    !Array.isArray(v) || v.length !== 30 ||
    !Array.isArray(boxes) || boxes.length !== 25
  ) {
    return { error: 'Dots board is missing or malformed (expected dotsHorizontal[30], dotsVertical[30], dotsBoxes[25]).' };
  }
  if (
    !payload ||
    typeof payload.isHorizontal !== 'boolean' ||
    !isIntegerIndex(payload.idx, 0, 29)
  ) {
    return { error: 'Dots move needs { isHorizontal: boolean, idx: 0-29 }.' };
  }
  const isHorizontal = payload.isHorizontal as boolean;
  const idx = payload.idx as number;
  const edge = isHorizontal ? h : v;
  if (edge[idx]) return { error: 'Dots edge is already drawn.' };

  const next = cloneState(state);
  const nh: (Color | null)[] = next.dotsHorizontal;
  const nv: (Color | null)[] = next.dotsVertical;
  const nboxes: (Color | null)[] = next.dotsBoxes;
  if (isHorizontal) {
    nh[idx] = color;
  } else {
    nv[idx] = color;
  }

  const scores: Record<Color, number> = {
    ...(state.dotsScores || { red: 0, green: 0, yellow: 0, blue: 0 }),
  };
  const completed = checkCompletedBoxes(nh, nv, nboxes, color);
  if (completed > 0) {
    scores[color] = (scores[color] || 0) + completed;
  }
  next.dotsScores = scores;

  const lastAction = `${color.toUpperCase()} drew a line.`;

  if (nboxes.every((b) => b !== null)) {
    const actives = activeColors(next);
    // Score desc; ties by colour order (red -> green -> yellow -> blue).
    // The client relies on a stable sort over the colour-ordered players
    // object for the same result; the explicit tiebreak makes it exact.
    const ranked = [...actives].sort((a, b) => {
      const byScore = (scores[b] || 0) - (scores[a] || 0);
      if (byScore !== 0) return byScore;
      return COLOR_ORDER.indexOf(a) - COLOR_ORDER.indexOf(b);
    });
    const groups = rankGroupsFromScores(actives, scores);
    const winner = groups.length > 1 ? ranked[0] : null;
    finishGame(next, winner, ranked, {
      lastAction,
      rankGroups: groups,
      ...(winner === null ? { drawReason: 'Tied score' } : {}),
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, winner), status: 'finished' };
  }

  // Completing a box keeps the turn (classic Dots & Boxes rule, as in
  // the client); otherwise the turn advances.
  next.turn = completed > 0 ? color : nextTurn(next, color);
  touch(next, lastAction);
  return { state: next };
}
