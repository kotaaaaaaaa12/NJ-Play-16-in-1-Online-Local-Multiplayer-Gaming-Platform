// Bingo validator — mirrors NJ Play's makeBingoMove
// (src/services/network.ts:1779) + BingoBoard.tsx.
//
// State (5x5 — buildStartState deals each player a shuffled 1..25 card):
// - `bingoCards`: `Record<string, number[]>` (one 25-number card per player).
// - `bingoDrawn`: `number[]` of numbers called so far.
// - `bingoScores`: `Record<string, number>` of completed lines per player.
//
// Payload: `{ num: number }` — call a number from your own card (1..25).
//
// Rules (mirroring the client):
// - It must be the caller's turn; `num` must be an integer 1..25, on the
//   caller's own card, and not already in `bingoDrawn`.
// - The number is appended to `bingoDrawn` and lines are recomputed for
//   ALL players' cards (rows + columns + 2 diagonals, 5x5 —
//   `checkBingoLines`, ported verbatim from makeBingoMove).
// - 5 lines wins. Simultaneous bingos on the same draw tie for first
//   and split the pool (v1.4.26); everyone at once is a draw.
// - The turn advances every move (even on a win, mirroring the client's
//   `getNextTurn` call with the winners list — with every player in the
//   winners list it falls back to the mover, so the stored turn on a
//   finished game is cosmetic).
//
// Simultaneous 5 lines (the subtle case — network.ts:1822-1845): the
// client crowns the FIRST player in `bingoCards` iteration order whose
// card reaches >= 5 lines. v1.4.26 keeps that player as the display
// `winner`, but every card reaching 5 lines on the same draw ties for
// first in `rankGroups` and splits the prize pool; the rest follow in
// line-count order for EXP.
//
// No server-side draw: the player calling a number from their own card
// IS the game (BingoBoard.handlePickNumber -> makeBingoMove), so the
// validator checks the pick instead of drawing (validation-design.md
// §0-3). Any undrawn number on the caller's card is a legal call —
// choosing which number to call is the game, not something to validate.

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

export const BINGO_SIZE = 5;
export const BINGO_WIN_LINES = 5;

/**
 * Count completed lines on a 5x5 card given the drawn numbers
 * (makeBingoMove's `checkBingoLines`, verbatim): 5 rows + 5 columns +
 * the 2 diagonals. `card` is row-major, `card[r * 5 + c]`.
 */
export function checkBingoLines(drawn: number[], card: number[]): number {
  let lines = 0;
  for (let r = 0; r < 5; r++) {
    let rowComplete = true;
    for (let c = 0; c < 5; c++) {
      if (!drawn.includes(card[r * 5 + c])) {
        rowComplete = false;
        break;
      }
    }
    if (rowComplete) lines++;
  }
  for (let c = 0; c < 5; c++) {
    let colComplete = true;
    for (let r = 0; r < 5; r++) {
      if (!drawn.includes(card[r * 5 + c])) {
        colComplete = false;
        break;
      }
    }
    if (colComplete) lines++;
  }

  // diags
  let d1 = true;
  let d2 = true;
  for (let i = 0; i < 5; i++) {
    if (!drawn.includes(card[i * 5 + i])) d1 = false;
    if (!drawn.includes(card[i * 5 + (4 - i)])) d2 = false;
  }
  if (d1) lines++;
  if (d2) lines++;

  return lines;
}

export function validateBingo(state: any, payload: any, color: Color): ValidateResult {
  const cards = state?.bingoCards;
  if (!cards || typeof cards !== 'object' || Array.isArray(cards)) {
    return { error: 'Bingo cards are missing or malformed (expected bingoCards).' };
  }
  const myCard = cards[color];
  if (!Array.isArray(myCard) || myCard.length !== 25) {
    return { error: 'Bingo card is missing or malformed (expected a 25-number card).' };
  }
  // Every card must be a 25-number card to recompute all players' lines.
  for (const c of Object.keys(cards)) {
    if (!cards[c] || !Array.isArray(cards[c]) || cards[c].length !== 25) {
      return { error: 'Bingo cards are missing or malformed (expected 25-number cards).' };
    }
  }
  const drawn: number[] = state?.bingoDrawn || [];
  if (!Array.isArray(drawn)) {
    return { error: 'Bingo drawn numbers are malformed (expected bingoDrawn).' };
  }
  if (!payload || !isIntegerIndex(payload.num, 1, 25)) {
    return { error: 'Bingo move needs { num: 1-25 }.' };
  }
  const num = payload.num as number;
  if (!myCard.includes(num)) {
    return { error: 'That number is not on your bingo card.' };
  }
  if (drawn.includes(num)) {
    return { error: 'That number has already been drawn.' };
  }

  const next = cloneState(state);
  const newDrawn = [...drawn, num];
  next.bingoDrawn = newDrawn;

  // Recompute lines for ALL players' cards, in bingoCards iteration
  // order (canonical color order as built by buildStartState).
  const newScores: Record<string, number> = {
    ...(state.bingoScores || { red: 0, green: 0, yellow: 0, blue: 0 }),
  };
  let isWin = false;
  let newWinner: Color | null = null;
  // v1.4.26: everyone whose card reaches the win line count on this
  // same draw bingoed simultaneously — they tie for first and split
  // the pool (rankGroups), instead of the first in iteration order
  // taking all.
  const simultaneous: Color[] = [];
  for (const c of Object.keys(cards)) {
    const lines = checkBingoLines(newDrawn, cards[c]);
    newScores[c] = lines;
    if (lines >= BINGO_WIN_LINES) {
      simultaneous.push(c as Color);
      if (!isWin) {
        isWin = true;
        newWinner = c as Color;
      }
    }
  }
  next.bingoScores = newScores;

  if (isWin) {
    // Client (network.ts:1837-1845): rank all active players by score
    // desc, then force the first-to-5 player to the front — the winners
    // list is NOT a pure score ranking. v1.4.26: simultaneous bingos
    // tie for first and split the pool via rankGroups (first group);
    // the rest are grouped by line count for EXP. If everyone bingoed
    // on the same draw that is all-tied = draw (refund).
    const winner = newWinner as Color;
    const actives = activeColors(next);
    const topGroup = actives.filter((c) => simultaneous.includes(c));
    const rest = actives.filter((c) => !simultaneous.includes(c));
    const groups: Color[][] = [topGroup, ...rankGroupsFromScores(rest, newScores)];
    const rankedRest = groups.slice(1).flat();
    const updatedWinners: Color[] = [
      winner,
      ...topGroup.filter((c) => c !== winner),
      ...rankedRest,
    ];
    const allTied = rest.length === 0;
    next.winners = updatedWinners;
    next.winner = allTied ? null : winner;
    next.turn = nextTurn(next, color, updatedWinners);
    finishGame(next, allTied ? null : winner, updatedWinners, {
      lastAction: allTied
        ? `Bingo! Everyone bingoed at once — it's a tie!`
        : topGroup.length > 1
          ? `Bingo! ${topGroup.map((c) => c.toUpperCase()).join(' & ')} bingoed at once!`
          : `Bingo! ${winner.toUpperCase()} wins with ${newScores[winner]} lines!`,
      rankGroups: groups,
      ...(allTied ? { drawReason: 'Simultaneous bingo' } : {}),
    });
    touch(next, next.lastAction);
    return {
      state: next,
      winnerUid: allTied ? null : winnerUidOf(next, winner),
      status: 'finished',
    };
  }

  // No win: the client commit writes winner: null and keeps the
  // previous winners list (empty mid-game); mirror that exactly.
  next.winner = null;
  next.winners = state.winners || [];
  next.turn = nextTurn(next, color, next.winners);
  touch(
    next,
    `${color.toUpperCase()} called ${num} — ${newScores[color]} line${newScores[color] === 1 ? '' : 's'}.`,
  );
  return { state: next };
}
