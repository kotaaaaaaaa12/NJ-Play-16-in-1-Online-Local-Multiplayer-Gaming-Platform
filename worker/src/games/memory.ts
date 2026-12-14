// Memory Match validator.
//
// State (6x6 — 36 cards, 18 pairs; MemoryBoard.tsx / makeMemoryMove in
// src/services/network.ts are the spec):
// - `memoryCards`: `number[36]` (18 pairs, shuffled server-side at start).
// - `memoryRevealed`: `boolean[36]`.
// - `memoryFlipped`: `number[]` (0-2 cards currently face-up, unmatched).
// - `memoryScores`: `Record<Color, number>` of matched pairs per player.
//
// Payloads:
// - Flip a card: `{ idx: number }` (0-35).
// - Resolve a mismatched pair: `{ resolve: true }`.
//
// Rules (mirroring makeMemoryMove):
// - Flip: mover's turn, idx in range, card not revealed, card not already
//   flipped, and fewer than 2 cards already flipped. Flipping while a
//   mismatched pair is pending is REJECTED — the board UI only allows
//   clicks while `flipped.length < 2` (MemoryBoard.tsx), so the client's
//   "reset flipped to [idx]" branch for that case is unreachable and is
//   deliberately NOT copied (see BUILD_NOTES deviation).
// - 2nd card matches (`memoryCards[a] === memoryCards[b]`): both cards
//   revealed, mover scores +1, turn STAYS with the mover (flip again).
// - 2nd card mismatches: both cards stay flipped and the turn STAYS with
//   the mover for a 1.2s reveal window; the mover (or rather, whoever
//   sends it while the turn is still theirs) then sends
//   `{ resolve: true }`, which clears the flipped cards and advances
//   the turn. `resolve` is legal ONLY when exactly 2 flipped cards form
//   a mismatch.
// - All 36 revealed: game ends. Highest `memoryScores` wins; a tie
//   for first splits the prize pool (v1.4.26 rankGroups — `winner`
//   stays the first tied player in color order for display), and
//   everyone tied is a draw (entry fee refunded).
//
// The 10-second start-of-game preview is anchored server-side in
// `memoryPreviewEndsAt` (v1.4.24): flips before it are rejected here, and
// the client only displays the remaining time, so reloading mid-game
// cannot restart the preview.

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

const MEMORY_SIZE = 36;

function isValidFlipped(flipped: unknown): flipped is number[] {
  return (
    Array.isArray(flipped) &&
    flipped.length <= 2 &&
    flipped.every((i) => isIntegerIndex(i, 0, MEMORY_SIZE - 1)) &&
    new Set(flipped).size === flipped.length
  );
}

export function validateMemory(state: any, payload: any, color: Color): ValidateResult {
  const cards = state?.memoryCards;
  if (!Array.isArray(cards) || cards.length !== MEMORY_SIZE) {
    return { error: 'Memory cards are missing or malformed (expected memoryCards[36]).' };
  }
  const revealed: boolean[] = Array.isArray(state?.memoryRevealed)
    ? state.memoryRevealed
    : Array(MEMORY_SIZE).fill(false);
  if (revealed.length !== MEMORY_SIZE) {
    return { error: 'Memory revealed state is malformed (expected memoryRevealed[36]).' };
  }
  const flipped: number[] = state?.memoryFlipped ?? [];
  if (!isValidFlipped(flipped)) {
    return { error: 'Memory flipped state is malformed (expected 0-2 distinct card indices).' };
  }

  // --- Resolve a mismatched pair: { resolve: true } ---
  if (payload && payload.resolve === true) {
    if (flipped.length !== 2) {
      return { error: 'No mismatched pair to resolve (expected exactly 2 flipped cards).' };
    }
    if (cards[flipped[0]] === cards[flipped[1]]) {
      return { error: 'Flipped pair matches — nothing to resolve.' };
    }
    const next = cloneState(state);
    next.memoryFlipped = [];
    const nextColor = nextTurn(next, color);
    next.turn = nextColor;
    touch(next, `${color.toUpperCase()}'s turn ended. Passed to ${nextColor.toUpperCase()}.`);
    return { state: next };
  }

  // --- Flip a card: { idx: number } ---
  if (!payload || !isIntegerIndex(payload.idx, 0, MEMORY_SIZE - 1)) {
    return { error: 'Memory move needs { idx: 0-35 } or { resolve: true }.' };
  }
  const idx = payload.idx as number;
  if (typeof state?.memoryPreviewEndsAt === 'number' && Date.now() < state.memoryPreviewEndsAt) {
    return { error: 'Memorize preview is still running.' };
  }
  if (revealed[idx]) return { error: 'Memory card is already revealed.' };
  if (flipped.includes(idx)) return { error: 'Memory card is already flipped.' };
  if (flipped.length >= 2) {
    return { error: 'A mismatched pair is still showing — resolve it first.' };
  }

  const next = cloneState(state);
  // Normalise optional arrays onto the clone (the stored state normally
  // has them from buildStartState, but never index into undefined).
  next.memoryRevealed = [...revealed];
  const nextRevealed: boolean[] = next.memoryRevealed;
  const scores: Record<Color, number> = {
    ...(state.memoryScores || { red: 0, green: 0, yellow: 0, blue: 0 }),
  };
  const newFlipped = [...flipped, idx];

  if (newFlipped.length === 2) {
    if (cards[newFlipped[0]] === cards[newFlipped[1]]) {
      // MATCH! Reveal the pair, score a point, turn stays with the mover.
      nextRevealed[newFlipped[0]] = true;
      nextRevealed[newFlipped[1]] = true;
      scores[color] = (scores[color] || 0) + 1;
      next.memoryFlipped = [];
      next.memoryScores = scores;
      next.turn = color;
    } else {
      // MISMATCH! Both cards stay flipped and the turn stays with the
      // mover until { resolve: true } clears them (1.2s reveal window).
      next.memoryFlipped = newFlipped;
      next.memoryScores = scores;
      next.turn = color;
    }
  } else {
    next.memoryFlipped = newFlipped;
    next.memoryScores = scores;
    next.turn = color;
  }

  if (nextRevealed.every((r) => r)) {
    // All 36 revealed: rank the active players by score. Tied-first
    // players split the pool via rankGroups (v1.4.26); everyone tied
    // is a draw. `winner` is the first tied player in color order.
    const actives = activeColors(next);
    const ranked = [...actives].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
    const groups = rankGroupsFromScores(actives, scores);
    const winner = groups.length > 1 ? ranked[0] : null;
    finishGame(next, winner, ranked, {
      lastAction: `${color.toUpperCase()} flipped a card.`,
      rankGroups: groups,
      ...(winner === null ? { drawReason: 'Tied score' } : {}),
    });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, winner), status: 'finished' };
  }

  touch(next, `${color.toUpperCase()} flipped a card.`);
  return { state: next };
}
