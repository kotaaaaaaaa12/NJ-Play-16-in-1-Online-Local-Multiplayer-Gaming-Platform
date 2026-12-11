// Ludo validator — port of the Ludo branch of `moveToken`
// (src/services/network.ts:595-761) plus the board geometry in
// src/games/Ludo/LudoLogic.ts (`playerPaths`, `getTokenCoordinate`,
// `isSafeCell`, `startIndexMap`, `safeCoordinates`), which are copied
// here verbatim (adapted types only) so the Worker has no dependency on
// frontend files.
//
// Payload: `{ tokenId: number }` (0-3) or `{ pass: true }` (shared pass
// handling lives in tokenDice.ts).
//
// Rules (client is the spec):
// - A move needs `hasRolled === true`; the dice is the server /dice value.
// - Open from the yard (-1) on a 6, or on a 1 when `requireSixToOpen`
//   is false. Opening lands on step 0.
// - Step 56 is home; overshoot is rejected — UNLESS looping
//   (`requireKillToEnterHome && !hasKilled`), in which case steps run
//   past 50 around the outer track again (a looping token landing
//   exactly on 56 still counts as home per the client's
//   `every(step => step === 56)` finish check — mirrored as-is).
// - Capture: landing on an opponent token on the outer track (steps
//   0-50, or > 50 while looping) sends it back to -1 — except on safe
//   cells, and except when `doubleTokenSafeBlock` and the opponent has
//   2+ tokens on that cell (blockade).
// - Extra turn on a 6, on a capture, or on reaching home (step 56).
// - All 4 tokens home finishes that color; the game ends when
//   `winners.length >= max(1, totalPlayers - 1)`, `winner = winners[0]`.
// - `consecutiveSixes` is NEVER incremented here (see tokenDice.ts
//   header): an extra turn keeps it, a turn pass resets it to 0.
// - `hasRolled` is false after every move, including extra turns.
//
// `hasKilled` storage: the validator NEVER writes `players` (index.ts
// contract — no existing validator writes it). A capture sets the
// top-level `ludoHasKilled[color] = true` instead; reads use
// `effectiveHasKilled` (tokenDice.ts), which falls back to the legacy
// `players[color].hasKilled` for pre-existing rooms. The client read
// sites must switch to the same effective value — see the patch spec.

import {
  cloneState,
  finishGame,
  isIntegerIndex,
  nextTurn,
  touch,
  winnerUidOf,
  type Color,
  type ValidateResult,
} from './common';
import {
  applyTokenPass,
  checkTokenMoveReady,
  checkTokens,
  effectiveHasKilled,
  finishThreshold,
  ludoHasKilledRecord,
} from './tokenDice';

// --- Board geometry, verbatim from src/games/Ludo/LudoLogic.ts ---

// Outer circular loop path coordinates (52 tiles, starting clockwise from top-left arm)
export const outerPath: { x: number; y: number }[] = [
  { x: 0, y: 6 }, // 0
  { x: 1, y: 6 }, // 1
  { x: 2, y: 6 }, // 2 (Safe star)
  { x: 3, y: 6 }, // 3
  { x: 4, y: 6 }, // 4
  { x: 5, y: 6 }, // 5
  { x: 6, y: 5 }, // 6
  { x: 6, y: 4 }, // 7
  { x: 6, y: 3 }, // 8
  { x: 6, y: 2 }, // 9
  { x: 6, y: 1 }, // 10 (Green start)
  { x: 6, y: 0 }, // 11
  { x: 7, y: 0 }, // 12
  { x: 8, y: 0 }, // 13
  { x: 8, y: 1 }, // 14 (Yellow start)
  { x: 8, y: 2 }, // 15 (Safe star)
  { x: 8, y: 3 }, // 16
  { x: 8, y: 4 }, // 17
  { x: 8, y: 5 }, // 18
  { x: 9, y: 6 }, // 19
  { x: 10, y: 6 }, // 20
  { x: 11, y: 6 }, // 21
  { x: 12, y: 6 }, // 22
  { x: 13, y: 6 }, // 23
  { x: 14, y: 6 }, // 24
  { x: 14, y: 7 }, // 25
  { x: 14, y: 8 }, // 26
  { x: 13, y: 8 }, // 27 (Blue start)
  { x: 12, y: 8 }, // 28 (Safe star)
  { x: 11, y: 8 }, // 29
  { x: 10, y: 8 }, // 30
  { x: 9, y: 8 }, // 31
  { x: 8, y: 9 }, // 32
  { x: 8, y: 10 }, // 33
  { x: 8, y: 11 }, // 34
  { x: 8, y: 12 }, // 35
  { x: 8, y: 13 }, // 36
  { x: 8, y: 14 }, // 37
  { x: 7, y: 14 }, // 38
  { x: 6, y: 14 }, // 39
  { x: 6, y: 13 }, // 40 (Red start)
  { x: 6, y: 12 }, // 41 (Safe star)
  { x: 6, y: 11 }, // 42
  { x: 6, y: 10 }, // 43
  { x: 6, y: 9 }, // 44
  { x: 5, y: 8 }, // 45
  { x: 4, y: 8 }, // 46
  { x: 3, y: 8 }, // 47
  { x: 2, y: 8 }, // 48
  { x: 1, y: 8 }, // 49
  { x: 0, y: 8 }, // 50
  { x: 0, y: 7 }, // 51
];

// Map of start indices on the outer path
export const startIndexMap: Partial<Record<Color, number>> = {
  green: 1,
  yellow: 14,
  blue: 27,
  red: 40,
};

// Safe squares on the board (cannot be captured here)
export const safeCoordinates: { x: number; y: number }[] = [
  { x: 6, y: 13 }, // Red start
  { x: 1, y: 6 }, // Green start
  { x: 8, y: 1 }, // Yellow start
  { x: 13, y: 8 }, // Blue start
  { x: 2, y: 8 }, // Star Left (Bottom of green left arm)
  { x: 6, y: 2 }, // Star Top (Left of yellow top arm)
  { x: 12, y: 6 }, // Star Right (Top of blue right arm)
  { x: 8, y: 12 }, // Star Bottom (Right of red bottom arm)
];

export function isSafeCell(x: number, y: number): boolean {
  return safeCoordinates.some((cell) => cell.x === x && cell.y === y);
}

// Token base yard coordinates (spots where tokens sit when at index -1)
export const baseYardSpots: Partial<Record<Color, { x: number; y: number }[]>> = {
  green: [
    { x: 1.5, y: 1.5 },
    { x: 3.5, y: 1.5 },
    { x: 1.5, y: 3.5 },
    { x: 3.5, y: 3.5 },
  ],
  yellow: [
    { x: 10.5, y: 1.5 },
    { x: 12.5, y: 1.5 },
    { x: 10.5, y: 3.5 },
    { x: 12.5, y: 3.5 },
  ],
  blue: [
    { x: 10.5, y: 10.5 },
    { x: 12.5, y: 10.5 },
    { x: 10.5, y: 12.5 },
    { x: 12.5, y: 12.5 },
  ],
  red: [
    { x: 1.5, y: 10.5 },
    { x: 3.5, y: 10.5 },
    { x: 1.5, y: 12.5 },
    { x: 3.5, y: 12.5 },
  ],
};

// Returns the full 57-step coordinates path for a given player color.
// Index 0 is starting path tile, 50 is final round, 51-55 are home stretch, 56 is the final triangle.
export function getPlayerPath(color: Color): { x: number; y: number }[] {
  const path: { x: number; y: number }[] = [];
  let startIndex = 0;
  let homeRun: { x: number; y: number }[] = [];
  let finalHome = { x: 7, y: 7 };

  if (color === 'green') {
    startIndex = 1; // green starting tile on outer loop is index 1
    homeRun = [
      { x: 1, y: 7 },
      { x: 2, y: 7 },
      { x: 3, y: 7 },
      { x: 4, y: 7 },
      { x: 5, y: 7 },
    ];
    finalHome = { x: 6, y: 7 };
  } else if (color === 'yellow') {
    startIndex = 14; // yellow starting tile is index 14
    homeRun = [
      { x: 7, y: 1 },
      { x: 7, y: 2 },
      { x: 7, y: 3 },
      { x: 7, y: 4 },
      { x: 7, y: 5 },
    ];
    finalHome = { x: 7, y: 6 };
  } else if (color === 'blue') {
    startIndex = 27; // blue starting tile is index 27
    homeRun = [
      { x: 13, y: 7 },
      { x: 12, y: 7 },
      { x: 11, y: 7 },
      { x: 10, y: 7 },
      { x: 9, y: 7 },
    ];
    finalHome = { x: 8, y: 7 };
  } else if (color === 'red') {
    startIndex = 40; // red starting tile is index 40
    homeRun = [
      { x: 7, y: 13 },
      { x: 7, y: 12 },
      { x: 7, y: 11 },
      { x: 7, y: 10 },
      { x: 7, y: 9 },
    ];
    finalHome = { x: 7, y: 8 };
  }

  // Circle around exactly 51 outer track tiles
  for (let i = 0; i < 51; i++) {
    const idx = (startIndex + i) % 52;
    path.push(outerPath[idx]);
  }

  // Home run stretch (5 tiles)
  path.push(...homeRun);

  // Final center slot
  path.push(finalHome);

  return path;
}

// Full pre-cached color paths
export const playerPaths: Partial<Record<Color, { x: number; y: number }[]>> = {
  green: getPlayerPath('green'),
  yellow: getPlayerPath('yellow'),
  blue: getPlayerPath('blue'),
  red: getPlayerPath('red'),
};

export function getStartIndex(color: Color): number {
  if (color === 'green') return 1;
  if (color === 'yellow') return 14;
  if (color === 'blue') return 27;
  if (color === 'red') return 40;
  return 0;
}

// Utility to get coordinate for a token
export function getTokenCoordinate(
  color: Color,
  tokenId: number,
  stepIndex: number,
  isLoopingFallback: boolean = false,
): { x: number; y: number } {
  if (stepIndex === undefined || stepIndex === null || isNaN(stepIndex)) {
    return baseYardSpots[color]?.[tokenId] || { x: 0, y: 0 };
  }
  if (stepIndex === -1) {
    return baseYardSpots[color]?.[tokenId] || { x: 0, y: 0 };
  }

  if (isLoopingFallback && stepIndex > 50) {
    const sIndex = getStartIndex(color);
    // stepIndex 51 should be tracking to the next tile in outerPath, not home stretch
    const outerIdx = (sIndex + stepIndex) % 52;
    return outerPath[outerIdx] || { x: 0, y: 0 };
  }

  // Clamp boundaries just in case
  const path = playerPaths[color];
  if (!path || path.length === 0) {
    return { x: 0, y: 0 };
  }
  const index = Math.min(Math.max(stepIndex, 0), path.length - 1);
  return path[index] || { x: 0, y: 0 };
}

// --- Validator ---

const OPPOSING_COLORS: Color[] = ['red', 'green', 'yellow', 'blue'];

export function validateLudo(state: any, payload: any, color: Color): ValidateResult {
  // Pass payloads are handled by the shared token flow.
  const passResult = applyTokenPass(state, payload, color);
  if (passResult !== null) return passResult;

  if (!payload || typeof payload !== 'object' || !isIntegerIndex(payload.tokenId, 0, 3)) {
    return { error: 'Ludo move needs { tokenId: 0-3 } or { pass: true }.' };
  }
  const tokenId = payload.tokenId as number;

  const tokensErr = checkTokens(state, color);
  if (tokensErr) return tokensErr;

  const ready = checkTokenMoveReady(state, color);
  if ('error' in ready) return ready;
  const dice = ready.dice;

  const currentTokens: number[] = state.tokens[color];
  const oldStep = currentTokens[tokenId];

  // Looping flag uses the PRE-move kill flag, exactly as the client does
  // (it reads state.players / effectiveHasKilled before the move).
  const hasKilled = effectiveHasKilled(state, color);
  const isLooping = !!(state.requireKillToEnterHome && !hasKilled);

  // Validation (network.ts moveToken, Ludo branch)
  const canOpen = state.requireSixToOpen ? dice === 6 : dice === 6 || dice === 1;
  if (oldStep === -1 && !canOpen) {
    return { error: 'cannot open from the yard without a 6 (or a 1 when opening on 1 is allowed).' };
  }
  if (oldStep === 56) return { error: 'token is already home.' };
  if (!isLooping && oldStep + dice > 56) {
    return { error: 'move would overshoot home — exact roll needed.' };
  }

  // Calculate new step index
  const newStep = oldStep === -1 ? 0 : oldStep + dice;

  const next = cloneState(state);
  const tokens: Record<Color, number[]> = next.tokens;
  tokens[color] = [...currentTokens];
  tokens[color][tokenId] = newStep;

  const getCoord = (col: Color, tId: number, st: number) => {
    const pLooping = !!(state.requireKillToEnterHome && !effectiveHasKilled(state, col));
    return getTokenCoordinate(col, tId, st, pLooping);
  };

  // Helper to evaluate blockade
  const isOpponentDoubleBlock = (
    oppCol: Color,
    coord: { x: number; y: number },
    tObj: Record<Color, number[]>,
  ): boolean => {
    if (!state.doubleTokenSafeBlock) return false;
    const oppTs = tObj[oppCol] || [];
    let countOnSpot = 0;
    for (let i = 0; i < 4; i++) {
      const st = oppTs[i];
      const oppLooping = !!(state.requireKillToEnterHome && !effectiveHasKilled(state, oppCol));
      const isOnOuter = (st >= 0 && st <= 50) || (oppLooping && st > 50);
      if (isOnOuter) {
        const c = getCoord(oppCol, i, st);
        if (c && c.x === coord.x && c.y === coord.y) {
          countOnSpot++;
        }
      }
    }
    return countOnSpot >= 2;
  };

  // Check collisions / capturing opponent tokens
  let captureOccurred = false;
  let captureMsg = '';

  // Only outer circular track is candidate for captures
  const amIOnOuter = (newStep >= 0 && newStep <= 50) || (isLooping && newStep > 50);

  if (amIOnOuter) {
    const myCoord = getCoord(color, tokenId, newStep);
    const checkSafe = isSafeCell(myCoord.x, myCoord.y);

    if (!checkSafe) {
      // Look for opponent tokens occupying this exact coordinate
      const opposingColors: Color[] = OPPOSING_COLORS.filter((c) => c !== color);

      for (const oppColor of opposingColors) {
        if (!state.players[oppColor]) continue;

        // Check if this spot is blocked by 2+ tokens of the opponent
        if (isOpponentDoubleBlock(oppColor, myCoord, tokens)) {
          // It's barricaded! Cannot capture, skip opposing color capture checks
          continue;
        }

        const oppTokens = [...tokens[oppColor]];
        let oppModified = false;

        for (let oppTokenId = 0; oppTokenId < 4; oppTokenId++) {
          const oppStep = oppTokens[oppTokenId];
          const oppLooping = !!(
            state.requireKillToEnterHome && !effectiveHasKilled(state, oppColor)
          );
          const oppOnOuter = (oppStep >= 0 && oppStep <= 50) || (oppLooping && oppStep > 50);

          if (oppOnOuter) {
            const oppCoord = getCoord(oppColor, oppTokenId, oppStep);
            if (oppCoord.x === myCoord.x && oppCoord.y === myCoord.y) {
              // CAPTURED! Reset this token back to base yard (-1)
              oppTokens[oppTokenId] = -1;
              oppModified = true;
              captureOccurred = true;
              captureMsg = `, capturing ${oppColor.toUpperCase()}'s token!`;
            }
          }
        }
        if (oppModified) {
          tokens[oppColor] = oppTokens;
        }
      }
    }
  }

  // Record the kill in the validator-owned top-level field — NEVER in
  // players (index.ts contract). Initialise the record from the
  // effective flags on every successful Ludo move so old rooms gain the
  // field the first time a validated move lands.
  const killedRecord = ludoHasKilledRecord(state);
  if (captureOccurred) killedRecord[color] = true;
  next.ludoHasKilled = killedRecord;

  // Check if player finished of this color (all 4 tokens are 56)
  const activeColorFinished = tokens[color].every((step) => step === 56);
  const updatedWinners: Color[] = [...(state.winners || [])];
  if (activeColorFinished && !updatedWinners.includes(color)) {
    updatedWinners.push(color);
  }

  let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
  let finalWinner: Color | null = state.winner ?? null;

  if (updatedWinners.length >= finishThreshold(state)) {
    gameStatus = 'finished';
    finalWinner = updatedWinners[0] || color;
  }

  // Determine next turn
  // Rules:
  // - Rolling a 6 gives an extra turn
  // - Capturing an opponent gives an extra turn
  // - Reaching home provides an extra turn
  // Note: If the currently active player has finished, they cannot run again.
  const gotHomeOnThisTurn = oldStep < 56 && newStep === 56;
  const extraTurnAwarded = dice === 6 || captureOccurred || gotHomeOnThisTurn;

  let nextTurnColor: Color;
  if (activeColorFinished) {
    nextTurnColor = nextTurn(next, color, updatedWinners);
  } else {
    nextTurnColor = extraTurnAwarded ? color : nextTurn(next, color, updatedWinners);
  }

  const extraTurnText = extraTurnAwarded && !activeColorFinished ? ' (Gained extra turn!)' : '';
  const keepStreak = nextTurnColor === color;

  next.tokens = tokens;
  next.turn = nextTurnColor;
  next.hasRolled = false;
  next.winner = finalWinner;
  next.winners = updatedWinners;
  next.status = gameStatus;
  // NEVER +1: keep the streak on an extra turn, reset it on a pass.
  // (The client keeps it too for Ludo — network.ts:750 — but the snakes
  // branch +1s; see tokenDice.ts header.)
  next.consecutiveSixes = keepStreak ? state.consecutiveSixes || 0 : 0;

  const lastAction = `${color.toUpperCase()} moved token ${tokenId + 1} to position ${newStep}${captureMsg}${extraTurnText}.`;
  if (gameStatus === 'finished') {
    finishGame(next, finalWinner, updatedWinners, { lastAction });
    touch(next, next.lastAction);
    return { state: next, winnerUid: winnerUidOf(next, finalWinner), status: 'finished' };
  }
  touch(next, lastAction);
  return { state: next };
}
