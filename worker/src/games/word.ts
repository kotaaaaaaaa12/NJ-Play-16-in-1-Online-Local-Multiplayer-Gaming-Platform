// Word Finder validator — adapted from NJ Play's
// src/games/WordFinder/WordFinderLogic.ts and src/services/network.ts
// `makeWordFindMove` (network.ts:2093-2185), which are the spec.
//
// State (10x10 — buildStartState in worker/src/state.ts):
// - `wordGrid`: `string[100]`.
// - `wordList`: `string[10]` (animal names, longest first).
// - `wordFound`: `Record<string, Color>` of words already claimed.
// - `wordScores`: `Record<Color, number>`.
// - `wordCurrentWord`: `string | null` — the word currently hunted.
// - `wordClaimedCells`: `Record<string, Color>` (cell index -> claimer).
//
// Payload: `{ word: string, cells: number[] }` — claim `word` on the
// given cells.
//
// Rules (mirroring the NJ Play client, makeWordFindMove):
// - `word` must equal `wordCurrentWord` (case-insensitive, as the
//   client compares uppercased).
// - `isValidWordLine(cells, grid, word)` must hold: the cells form a
//   straight contiguous line spelling the word (WordFinderLogic.ts,
//   ported verbatim below).
// - `word` must not already be in `wordFound`.
// - Success: score +1, `wordFound[word] = color`, the cells are
//   recorded in `wordClaimedCells`, and the next target is the next
//   unfound word in `wordList` order.
// - When the list is exhausted (no unfound word left) and the game
//   has not finished, the grid + word list are regenerated server-side
//   with `generateRandomAnimalWords()` / `generateWordGrid()` from
//   worker/src/state.ts; `wordFound` / `wordClaimedCells` reset, scores
//   kept (client's regeneration block, network.ts:2163-2173).
// - Score target by player count: 2P=15, 3P=10, 4P=5 (fewer than 2
//   players: 15, as in the client). Reaching the target finishes the
//   game; the winner is computed by `calculateWordFinderWinner`
//   (ported verbatim): highest scorer wins, a tie is a draw
//   (`winner = null`, `isDraw = true`, `winners` score-ranked).
//
// TURNLESS: Word Finder is a race game — the turn NEVER advances.
// validateMove / handleMove must skip the turn check for this game
// (see TURNLESS_GAMES in games/index.ts). This validator neither
// reads nor writes `state.turn`.
//
// Timing / reflex speed is NOT adjudicated: simultaneous claims
// serialise via the version conflict in rooms.ts; first committed
// wins.

import {
  activeColors,
  cloneState,
  finishGame,
  isIntegerIndex,
  rankGroupsFromScores,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';
import { generateRandomAnimalWords, generateWordGrid } from '../state';

const WORD_GRID_SIZE = 10;

/**
 * Check if a list of indices forms a straight contiguous line prefix
 * on a 10x10 grid (WordFinderLogic.ts `isValidLinePrefix`, verbatim).
 */
export function isValidLinePrefix(indices: number[]): boolean {
  if (indices.length <= 1) return true;
  const size = WORD_GRID_SIZE;
  const x0 = indices[0] % size;
  const y0 = Math.floor(indices[0] / size);

  const x1 = indices[1] % size;
  const y1 = Math.floor(indices[1] / size);

  const dx = x1 - x0;
  const dy = y1 - y0;

  // Step must be adjacent (1 cell away in any direction, and not both 0)
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) {
    return false;
  }

  for (let i = 1; i < indices.length; i++) {
    const xi = indices[i] % size;
    const yi = Math.floor(indices[i] / size);

    const expectedX = x0 + i * dx;
    const expectedY = y0 + i * dy;

    if (xi !== expectedX || yi !== expectedY) {
      return false;
    }
  }
  return true;
}

/**
 * Check if a list of indices forms a valid straight contiguous line
 * spelling the target word (WordFinderLogic.ts `isValidWordLine`,
 * verbatim).
 */
export function isValidWordLine(indices: number[], grid: string[], targetWord: string): boolean {
  if (!indices || !Array.isArray(indices) || indices.length !== targetWord.length) {
    return false;
  }

  // Check if spelled word matches the target word
  const spelled = indices.map((idx) => grid[idx]).join('').toUpperCase();
  if (spelled !== targetWord.toUpperCase()) {
    return false;
  }

  return isValidLinePrefix(indices);
}

/**
 * Score and winner calculation handling draws and score details
 * (WordFinderLogic.ts `calculateWordFinderWinner`, verbatim except
 * that the client returns `winner: 'draw'`; here the caller maps
 * 'draw' to a null winner + isDraw, per the validator contract).
 */
export function calculateWordFinderWinner(
  wordScores: Record<Color, number>,
  players: any,
): { winner: Color | 'draw'; winners: Color[]; lastAction: string } {
  const activeColors = Object.keys(players).filter((c) => players[c as Color]) as Color[];
  if (activeColors.length === 0) {
    return { winner: 'draw', winners: [], lastAction: 'No active players.' };
  }

  // Sort ALL active players by score descending to get absolute rankings
  const rankedWinners = [...activeColors].sort((a, b) => {
    const scoreA = wordScores[a] || 0;
    const scoreB = wordScores[b] || 0;
    return scoreB - scoreA;
  });

  const maxScore = wordScores[rankedWinners[0]] || 0;
  const tiesForFirst = rankedWinners.filter((c) => (wordScores[c] || 0) === maxScore);

  const scoreDetails = activeColors
    .map((c) => {
      const name = players[c]?.name || c.toUpperCase();
      return `${name}: ${wordScores[c] || 0} pts`;
    })
    .join(', ');

  if (tiesForFirst.length === 1) {
    const w = tiesForFirst[0];
    const name = players[w]?.name || w.toUpperCase();
    return {
      winner: w,
      winners: rankedWinners,
      lastAction: `Game Over! ${name} wins with ${maxScore} points! Scores: ${scoreDetails}`,
    };
  } else if (tiesForFirst.length > 1) {
    return {
      winner: 'draw',
      winners: rankedWinners,
      lastAction: `Game Over! It's a TIE between ${tiesForFirst.map((c) => players[c]?.name || c.toUpperCase()).join(' & ')} with ${maxScore} points! Scores: ${scoreDetails}`,
    };
  } else {
    return {
      winner: 'draw',
      winners: rankedWinners,
      lastAction: `Game Over! Draw game. Scores: ${scoreDetails}`,
    };
  }
}

/** Score target by player count (network.ts makeWordFindMove). */
export function wordTargetScore(playerCount: number): number {
  if (playerCount === 2) return 15;
  if (playerCount === 3) return 10;
  if (playerCount === 4) return 5;
  if (playerCount < 2) return 15;
  return 5;
}

export function validateWord(state: any, payload: any, color: Color): ValidateResult {
  const grid: unknown = state?.wordGrid;
  if (!Array.isArray(grid) || grid.length !== 100) {
    return { error: 'Word grid is missing or malformed (expected wordGrid[100], 10x10).' };
  }
  const wordList: unknown = state?.wordList;
  if (!Array.isArray(wordList) || wordList.length === 0) {
    return { error: 'Word list is missing or malformed (expected wordList).' };
  }
  const currentTarget: unknown = state?.wordCurrentWord;
  if (typeof currentTarget !== 'string' || currentTarget.length === 0) {
    return { error: 'There is no current word to find.' };
  }
  if (
    !payload ||
    typeof payload.word !== 'string' ||
    !Array.isArray(payload.cells) ||
    payload.cells.some((c: unknown) => !isIntegerIndex(c, 0, 99))
  ) {
    return { error: 'Word move needs { word: string, cells: number[0-99] }.' };
  }
  const word = payload.word as string;
  const cells = payload.cells as number[];

  // The claimed word must be the current target (client compares
  // uppercased — network.ts:2100).
  if (word.toUpperCase() !== currentTarget.toUpperCase()) {
    return { error: `The current word is "${currentTarget}", not "${word}".` };
  }
  // The cells must form a straight contiguous line spelling the word.
  if (!isValidWordLine(cells, grid as string[], currentTarget)) {
    return { error: 'Those cells do not form a valid line spelling the current word.' };
  }

  const wordFound: Record<string, Color> = { ...(state.wordFound || {}) };
  if (wordFound[currentTarget]) {
    return { error: `The word "${currentTarget}" has already been found.` };
  }

  const next = cloneState(state);

  wordFound[currentTarget] = color;
  const scores: Record<Color, number> = {
    ...(state.wordScores || { red: 0, green: 0, yellow: 0, blue: 0 }),
  };
  scores[color] = (scores[color] || 0) + 1;
  next.wordFound = wordFound;
  next.wordScores = scores;

  const wordClaimedCells: Record<string, Color> = { ...(state.wordClaimedCells || {}) };
  for (const idx of cells) {
    wordClaimedCells[String(idx)] = color;
  }
  next.wordClaimedCells = wordClaimedCells;

  const targetScore = wordTargetScore(activeColors(state).length);
  const hasPlayerReachedTarget = Object.values(scores).some((s) => s >= targetScore);

  const nextUnfound: string | undefined = (wordList as string[]).find((w) => !wordFound[w]);

  if (hasPlayerReachedTarget) {
    const { winner, winners, lastAction: gameOverMsg } = calculateWordFinderWinner(
      scores,
      state.players,
    );
    // v1.4.26: a tie for first splits the pool via rankGroups;
    // calculateWordFinderWinner calls any tie a 'draw', but only
    // everyone tied is a real draw (refund). `winner` for display is
    // the first tied player in ranked order.
    const groups = rankGroupsFromScores(activeColors(state), scores);
    const finalWinner: Color | null =
      winner !== 'draw' ? winner : groups.length > 1 ? winners[0] : null;
    // Mirror the client: on finish the client leaves wordCurrentWord
    // at the next unfound word (or null); the game is over either way.
    next.wordCurrentWord = nextUnfound || null;
    next.winners = winners;
    finishGame(next, finalWinner, winners, {
      lastAction: gameOverMsg,
      rankGroups: groups,
      ...(finalWinner === null ? { drawReason: 'Tied score' } : {}),
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, finalWinner), status: 'finished' };
  }

  if (!nextUnfound) {
    // All words found: regenerate the grid + word list server-side
    // (network.ts:2163-2173). Scores are kept; found/claimed reset.
    const newWordList = generateRandomAnimalWords();
    next.wordList = newWordList;
    next.wordGrid = generateWordGrid(newWordList);
    next.wordFound = {};
    next.wordClaimedCells = {};
    next.wordCurrentWord = newWordList[0] ?? null;
    touch(
      next,
      `${color.toUpperCase()} found the last word! A new word grid has been generated! Keep playing to reach ${targetScore} points!`,
    );
    return { state: next };
  }

  next.wordCurrentWord = nextUnfound;
  touch(next, `${color.toUpperCase()} found the word "${currentTarget}" (+1 pt)!`);
  return { state: next };
}
