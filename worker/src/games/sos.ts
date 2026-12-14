// SOS validator — adapted from NJ Play's SOSLogic.ts, which is pure
// (it only imports the `Color` type) and is copied here in adapted
// form so the Worker has no dependency on frontend files.
//
// State (10x10 — SOSBoard.tsx / SOSLogic.ts use a 100-cell board):
// - `sosBoard`: `('S' | 'O' | null)[100]`.
// - `sosScores`: `Record<Color, number>` of completed SOS lines.
// - `sosLines`: `{ startIdx, midIdx, endIdx, color }[]` of lines
//   already credited (so a line is never scored twice).
//
// Payload: `{ idx: number, letter: 'S' | 'O' }` — write `letter` into
// empty cell `idx` (0-99).
//
// Rules (mirroring the NJ Play client, handleSOSMove):
// - Empty cell only; the letter must be 'S' or 'O'.
// - Any newly completed S-O-S triplet (horizontal, vertical, or either
//   diagonal) scores 1 point per line for the mover, and scoring
//   KEEPS the turn (the mover plays again).
// - No new line: the turn passes to the next player.
// - Board full: the game ends; the highest score wins. A tie (or all
//   scores 0) is a draw; a tie for first splits the prize pool
//   (v1.4.26 rankGroups).

import {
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

export interface SOSLine {
  startIdx: number;
  midIdx: number;
  endIdx: number;
  color: Color;
}

const SOS_SIZE = 10;

/**
 * Find S-O-S triplets on the board that are not already credited in
 * `existingLines` (SOSLogic.checkNewSOSLines).
 */
export function checkNewSOSLines(
  board: ('S' | 'O' | null)[],
  existingLines: SOSLine[],
  activeColor: Color,
): { newLines: SOSLine[]; allLines: SOSLine[] } {
  const size = SOS_SIZE;
  const currentLines: { startIdx: number; midIdx: number; endIdx: number }[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx1 = r * size + c;
      if (c <= size - 3) {
        const idx2 = r * size + (c + 1);
        const idx3 = r * size + (c + 2);
        if (board[idx1] === 'S' && board[idx2] === 'O' && board[idx3] === 'S') {
          currentLines.push({ startIdx: idx1, midIdx: idx2, endIdx: idx3 });
        }
      }
      if (r <= size - 3) {
        const idx2 = (r + 1) * size + c;
        const idx3 = (r + 2) * size + c;
        if (board[idx1] === 'S' && board[idx2] === 'O' && board[idx3] === 'S') {
          currentLines.push({ startIdx: idx1, midIdx: idx2, endIdx: idx3 });
        }
      }
      if (r <= size - 3 && c <= size - 3) {
        const idx2 = (r + 1) * size + (c + 1);
        const idx3 = (r + 2) * size + (c + 2);
        if (board[idx1] === 'S' && board[idx2] === 'O' && board[idx3] === 'S') {
          currentLines.push({ startIdx: idx1, midIdx: idx2, endIdx: idx3 });
        }
      }
      if (r <= size - 3 && c >= 2) {
        const idx2 = (r + 1) * size + (c - 1);
        const idx3 = (r + 2) * size + (c - 2);
        if (board[idx1] === 'S' && board[idx2] === 'O' && board[idx3] === 'S') {
          currentLines.push({ startIdx: idx1, midIdx: idx2, endIdx: idx3 });
        }
      }
    }
  }
  const existingSet = new Set(existingLines.map((l) => `${l.startIdx}-${l.midIdx}-${l.endIdx}`));
  const newLines: SOSLine[] = [];
  const allLines = [...existingLines];
  for (const line of currentLines) {
    const key = `${line.startIdx}-${line.midIdx}-${line.endIdx}`;
    if (!existingSet.has(key)) {
      newLines.push({ ...line, color: activeColor });
      allLines.push({ ...line, color: activeColor });
    }
  }
  return { newLines, allLines };
}

export function validateSos(state: any, payload: any, color: Color): ValidateResult {
  const board = state?.sosBoard;
  if (!Array.isArray(board) || board.length !== 100) {
    return { error: 'SOS board is missing or malformed (expected sosBoard[100], 10x10).' };
  }
  if (!payload || !isIntegerIndex(payload.idx, 0, 99) || (payload.letter !== 'S' && payload.letter !== 'O')) {
    return { error: "SOS move needs { idx: 0-99, letter: 'S' | 'O' }." };
  }
  const idx = payload.idx as number;
  const letter = payload.letter as 'S' | 'O';
  if (board[idx] !== null) return { error: 'SOS cell is already filled.' };

  const next = cloneState(state);
  const nb: ('S' | 'O' | null)[] = next.sosBoard;
  nb[idx] = letter;

  const existingLines: SOSLine[] = state.sosLines || [];
  const { newLines, allLines } = checkNewSOSLines(nb, existingLines, color);
  next.sosLines = allLines;

  const scores: Record<Color, number> = {
    ...(state.sosScores || { red: 0, green: 0, yellow: 0, blue: 0 }),
  };
  if (newLines.length > 0) {
    scores[color] = (scores[color] || 0) + newLines.length;
  }
  next.sosScores = scores;

  if (nb.every((c) => c !== null)) {
    const actives = activeColors(next);
    const ranked = [...actives].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
    const maxScore = scores[ranked[0]] || 0;
    const topPlayers = ranked.filter((c) => (scores[c] || 0) === maxScore);
    const detail = actives.map((c) => `${c.toUpperCase()}: ${scores[c] || 0}`).join(', ');
    // v1.4.26: tied-first players split the pool via rankGroups;
    // only everyone tied (incl. all-zero) is a draw.
    const groups = rankGroupsFromScores(actives, scores);
    if (groups.length > 1 && maxScore > 0) {
      const winner = ranked[0];
      finishGame(next, winner, ranked, {
        lastAction: topPlayers.length === 1
          ? `SOS over! ${winner.toUpperCase()} wins with ${scores[winner]} SOS! Scores: ${detail}`
          : `SOS over! Tie for first! Scores: ${detail}`,
        rankGroups: groups,
      });
      touch(next, next.lastAction);
      return { state: next, winnerUid: winnerUidOf(next, winner), status: 'finished' };
    }
    finishGame(next, null, ranked, {
      drawReason: 'Tied score',
      lastAction: `SOS over! It's a tie! Scores: ${detail}`,
      rankGroups: groups,
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: null, status: 'finished' };
  }

  // Scoring keeps the turn (classic SOS rule, as in the client).
  next.turn = newLines.length > 0 ? color : nextTurn(next, color);
  touch(
    next,
    `${color.toUpperCase()} placed "${letter}" at ${idx + 1}${newLines.length > 0 ? ` — SOS! +${newLines.length} pt${newLines.length > 1 ? 's' : ''}, keeps turn.` : '.'}`,
  );
  return { state: next };
}
