import {
  ensureSignedIn,
  getSessionUser,
  createRoom as d1CreateRoom,
  joinRoom as d1JoinRoom,
  startRoom as d1StartRoom,
  leaveRoom as d1LeaveRoom,
  syncRoom,
  sendMove as d1SendMove,
  sendRoomChatMessage as d1SendRoomChat,
  getRoomChatMessages as d1GetRoomChat,
  patchRoom as d1PatchRoom,
  rollDice as d1RollDice,
  fetchRoom,
  fetchRoomByCode,
} from './d1Client';
import { safeStorage } from './storage';
import { detectCountry } from '../utils/gameUtils';
import { Color, Player, GameState, ChatMessage } from '../types';
import { isSafeCell, playerPaths, getTokenCoordinate } from "../games/Ludo/LudoLogic";
import { getChessValidMoves, checkConnect4Win, getChessTurnColor, makeChessMoveFromIndices, isChessGameOver, getChessWinner, getChessEndReason } from "../games/Chess/ChessLogic";
import { getCheckersValidMoves } from "../games/Checkers/CheckersLogic";
import { hasAnyGoLegalMove, calculateGoWinnerAndScore } from '../games/Go/GoLogic';
import { generateWordGrid, generateRandomAnimalWords, calculateWordFinderWinner, isValidWordLine } from '../games/WordFinder/WordFinderLogic';

export { generateWordGrid };

const ROOMS_COLLECTION = 'rooms';

/** Polling interval for room sync (D1 v1 has no realtime subscription). */
export const POLL_INTERVAL_MS = 1500;

function logRoomError(error: unknown, context: string): void {
  console.error(`[network] ${context}:`, error);
}

// Load the current room state + version from the Worker.
async function loadRoomState(roomId: string): Promise<{ state: GameState; version: number }> {
  const { room, version } = await fetchRoom(roomId);
  if (!room || !room.state) throw new Error("Room not found");
  return { state: room.state as GameState, version };
}

// Apply a dotted-key partial update (including dotted keys like
// `players.red.adminPaused`) onto a loaded GameState object.
function applyRoomUpdates(target: any, updates: Record<string, any>): void {
  for (const [key, value] of Object.entries(updates)) {
    if (key.includes(".")) {
      const parts = key.split(".");
      let cur = target;
      for (let i = 0; i < parts.length - 1; i++) {
        if (cur[parts[i]] == null) cur[parts[i]] = {};
        cur = cur[parts[i]];
      }
      cur[parts[parts.length - 1]] = value;
    } else {
      target[key] = value;
    }
  }
}

// Merge a partial update into the already-loaded state and sync the whole
// state back via POST /api/rooms/:id/sync (generic sync, Phase 2).
async function commitRoomUpdate(
  roomId: string,
  state: GameState,
  version: number,
  updates: Record<string, any>
): Promise<void> {
  applyRoomUpdates(state, updates);
  await syncRoom(roomId, version, state);
}

// Meta-state patch (NOT a move): loads the state, diffs `updates` against
// it, and sends only the changed keys to POST /api/rooms/:id/patch, where
// the Worker enforces a strict allowlist (host transfer, bots, disconnect
// flags, pause, theme, draw offers, ...). Dotted keys (e.g.
// `players.red.isBusy`) pass through as-is. Whole-state callers (draw
// handlers) pass the full new state; only the diff is sent.
// Exported for useMainGameLogic's direct room patches (busy/pause/draw).
export async function patchRoom(roomId: string, updates: Record<string, any>): Promise<void> {
  const { state, version } = await loadRoomState(roomId);
  const diff: Record<string, any> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (key.includes('.')) { diff[key] = value; continue; }
    if (JSON.stringify((state as any)[key]) !== JSON.stringify(value)) diff[key] = value;
  }
  if (Object.keys(diff).length === 0) return;
  await d1PatchRoom(roomId, version, diff);
}


export const SNAKES_LADDERS: Record<number, number> = {
  // Ladders (bottom -> top)
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  51: 67,
  63: 81,
  71: 91,
  // Snakes (head -> tail)
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  99: 78
};

// D1 v1: coins / EXP / stats are updated server-side by the Worker when a
// match ends (see plan §3/§8). Kept as a no-op so callers don't change.
export async function updatePlatformUserStats(
  userId: string,
  gameType: string,
  isWinner: boolean,
  players: Record<string, any>
) {
  return;
}

// D1 v1: match rewards run server-side in the Worker (idempotent via
// rewards_processed + version optimistic locking). Kept as a no-op so
// callers (moveToken, leaveRoom, handleDisconnectTimeout, hooks) don't change.
export async function processMatchRewards(
  roomId: string,
  state: GameState
): Promise<void> {
  return;
}

// Helper to generate a random 4-digit room code
export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += Math.floor(Math.random() * 10).toString();
  }
  return code;
}

// Get next turn clockwise among connected players (skipping finished winners, left, and forfeited players)
export function getNextTurn(
  current: Color, 
  players: Record<Color, Player | null>,
  winners?: Color[]
): Color {
  const finishedList = winners || [];
  const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
  const idx = colorsOrder.indexOf(current);
  for (let i = 1; i <= 4; i++) {
    const nextColor = colorsOrder[(idx + i) % 4];
    const p = players[nextColor];
    if (p !== null && !p.isLeft && !p.forfeited && !p.isPaused && !p.adminPaused && !finishedList.includes(nextColor)) {
      return nextColor;
    }
  }
  return current;
}

// Create a new room
export async function createRoom(
  hostName: string, 
  hostColor: Color, 
  roomName: string, 
  entryFee: number,
  requireSixToOpen: boolean = false,
  doubleTokenSafeBlock: boolean = false,
  requireKillToEnterHome: boolean = false,
  oneCoinOutside: boolean = false,
  gameType: import('../types').GameType = 'ludo',
  snakeRollAfterSix: boolean = false
): Promise<string> {
  try {
    const hostId = await ensureSignedIn();
    
    if (!hostId) {
      throw new Error("Invalid player identifier");
    }
    
    // Check if host has sufficient coins in their player document
    const me = await getSessionUser();
    let myCoins = me?.coins ?? 5000;
    let hostGamesPlayed = me?.gamesPlayed ?? 0;
    // Fetch skins
    const defaultDiceSkin = safeStorage.getItem('diceSkinSelected') || 'classic';
    const defaultCoinSkin = safeStorage.getItem('coinSkinSelected') || 'classic';
    let pDiceSkin = defaultDiceSkin;
    let pCoinSkin = defaultCoinSkin;
    let pPhotoURL = '';
    let hostExp = me?.exp ?? 0;

    let pCountryFlag = '';
    let pCountryName = '';


    if (!pCountryFlag) {
      const detected = detectCountry();
      pCountryFlag = detected.flag;
      pCountryName = detected.name;
    }
    
    if (myCoins < entryFee) {
      throw new Error(`Insufficient NJ Money. You need ${entryFee} NJ Money to create this room, but you only have ${myCoins} NJ Money.`);
    }

    // D1 v1: the Worker deducts the entry fee server-side when the room is created.

    // The Worker creates the room (and its id) and deducts the entry fee.
    // The Worker creates the room (and its id), builds the initial
    // GameState server-side, and deducts the entry fee. The client never
    // builds or syncs its own initial state.
    const created = await d1CreateRoom(gameType, entryFee, {
      hostColor,
      roomName,
      diceSkin: pDiceSkin,
      coinSkin: pCoinSkin,
      photoURL: pPhotoURL,
      countryFlag: pCountryFlag,
      countryName: pCountryName,
      requireSixToOpen,
      doubleTokenSafeBlock,
      requireKillToEnterHome,
      oneCoinOutside,
      snakeRollAfterSix,
    });
    return created.id;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient')) {
      throw error;
    }
    logRoomError(error, `rooms/NEW`);
    return '';
  }
}

// Update board theme for a room
export async function setBoardThemeInDb(roomId: string, theme: string): Promise<void> {
  try {
    await patchRoom(roomId, {
      boardTheme: theme,
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/boardTheme`);
  }
}

// Join an existing room
export async function joinRoom(
  roomIdOrInvite: string, 
  playerName: string, 
  preferredColor?: Color
): Promise<{ color: Color | null; error?: string; roomId?: string }> {
  const upperRoomId = (roomIdOrInvite || '').toUpperCase().trim();
  let resolvedRoomId = upperRoomId;
  
  try {
    const userId = await ensureSignedIn();
    // Resolve the room by id, falling back to invite-code lookup.
    let fetched: { room: any; version: number } | null = await fetchRoom(upperRoomId).catch(() => null);
    let state: GameState | null = (fetched?.room?.state as GameState | undefined) ?? null;
    let roomVersion = fetched?.version ?? 0;
    if (!state) {
      const byCode = await fetchRoomByCode(upperRoomId);
      if (!byCode || !byCode.state) {
        return { color: null, error: 'Room does not exist' };
      }
      resolvedRoomId = byCode.id;
      state = byCode.state as GameState;
      roomVersion = byCode.version;
    }

    if (state.bannedUsers?.includes(userId)) {
      return { color: null, error: 'You cannot rejoin a game you have left.' };
    }

    // Check if player is already in this room
    let existingColor: Color | null = null;
    Object.keys(state.players).forEach((key) => {
      const p = state.players[key as Color];
      if (p && p.id === userId) {
        existingColor = key as Color;
      }
    });

    if (existingColor) {
      if (state.status === 'finished') {
        return { color: null, error: 'This game has already finished.' };
      }
      // If player was marked left, clear isLeft and leftAt on rejoin
      if (state.players[existingColor]?.isLeft) {
        const updatedPlayers = { ...state.players };
        updatedPlayers[existingColor] = {
          ...updatedPlayers[existingColor]!,
          isLeft: false
        };
        // Safely remove leftAt if present
        if ('leftAt' in updatedPlayers[existingColor]!) {
          delete updatedPlayers[existingColor]!.leftAt;
        }
        // The Worker clears isLeft on rejoin (POST /api/rooms/:id/join).
        await d1JoinRoom(resolvedRoomId);
      }
      return { color: existingColor, roomId: resolvedRoomId };
    }

    if (state.status !== 'waiting') {
      return { color: null, error: 'Game has already started' };
    }

    // Verify coins for new joining player
    const entryFee = state.entryFee || 0;
    const me = await getSessionUser();
    let joinerGamesPlayed = me?.gamesPlayed ?? 0;
    let myCoins = me?.coins ?? 5000;
    
    const defaultDiceSkin = safeStorage.getItem('diceSkinSelected') || 'classic';
    const defaultCoinSkin = safeStorage.getItem('coinSkinSelected') || 'classic';
    let pDiceSkin = defaultDiceSkin;
    let pCoinSkin = defaultCoinSkin;
    let pPhotoURL = '';
    let joinerExp = me?.exp ?? 0;
    let pCountryFlag = '';
    let pCountryName = '';


    if (!pCountryFlag) {
      const detected = detectCountry();
      pCountryFlag = detected.flag;
      pCountryName = detected.name;
    }
    
    if (entryFee > 0) {
      if (myCoins < entryFee) {
        return { color: null, error: `Insufficient NJ Money. Entry requires ${entryFee} NJ Money, but you only have ${myCoins} NJ Money.` };
      }

      // D1 v1: the Worker deducts the entry fee server-side on join.
    }

    // The Worker assigns a free color and deducts the entry fee server-side.
    // (preferredColor cannot be honoured: POST /api/rooms/:id/join takes no body.)
    const joined = await d1JoinRoom(resolvedRoomId, {
      preferredColor,
      playerName,
      diceSkin: pDiceSkin,
      coinSkin: pCoinSkin,
      photoURL: pPhotoURL,
      countryFlag: pCountryFlag,
      countryName: pCountryName,
    });
    let joinedState = joined?.state as GameState | undefined;
    let joinedVersion = joined?.version ?? 0;
    if (!joinedState) {
      const refetched = await fetchRoom(resolvedRoomId);
      joinedState = refetched.room?.state as GameState | undefined;
      joinedVersion = refetched.version;
    }
    if (!joinedState) {
      return { color: null, error: 'Failed to join room' };
    }
    let serverColor: Color | null = null;
    (Object.keys(joinedState.players) as Color[]).forEach((key) => {
      if (joinedState!.players[key]?.id === userId) serverColor = key;
    });
    if (!serverColor) {
      return { color: null, error: 'Failed to join room' };
    }
    // The Worker already seated the player with the profile fields above;
    // no client-side enrichment sync is needed (and /sync would reject a
    // waiting-room state that does not advance the turn).

    return { color: serverColor, roomId: resolvedRoomId };
  } catch (error) {
    logRoomError(error, `rooms/${resolvedRoomId}`);
    return { color: null, error: 'Failed to join room' };
  }
}

// Start game (can only be triggered by host)
export async function startGame(roomId: string): Promise<void> {
  try {
    // The Worker flips the room to playing and picks the starting turn.
    // The Worker flips the room to playing, picks the starting turn, and
    // (re)builds every per-game board server-side (buildStartState). The
    // client must not rebuild or sync its own start state.
    await d1StartRoom(roomId);
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Check if a color has any moves they can actually execute with the current diceValue
export function hasPossibleMoves(tokens: number[], diceValue: number, state?: GameState, color?: Color): boolean {
  if (state?.gameType === 'snakes') {
    const pos = tokens[0] ?? -1;
    if (pos === -1) {
      return true;
    }
    return pos + diceValue <= 100;
  }
  return tokens.some((stepIndex) => {
    // 1. Token in yard (-1) logic
    if (stepIndex === -1) {
      const canOpen = state?.requireSixToOpen ? (diceValue === 6) : (diceValue === 6 || diceValue === 1);
      return canOpen;
    }
    // 2. Token reached final spot (56) cannot move anymore
    if (stepIndex === 56) {
      return false;
    }
    
    // Evaluate looping rule
    const hasKilled = color && state?.players?.[color]?.hasKilled;
    const isLooping = !!(state?.requireKillToEnterHome && !hasKilled);

    // 3. Token movement inside the home run path must make EXACT land on 56
    if (!isLooping && stepIndex + diceValue > 56) {
      return false; // exceeds final home
    }
    return true;
  });
}

export async function setAdminForcedValue(roomId: string, value: number | null): Promise<void> {
  try {
    await patchRoom(roomId, {
      adminForcedValue: value,
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Roll dice — the Worker rolls server-side (clients must not choose the value).
// forcedVal / adminForcedValue are ignored in D1 v1 unless the Worker
// honours them; the new dice value arrives via the room poller.
export async function rollDice(roomId: string, color: Color, forcedVal?: number): Promise<void> {
  try {
    const { state } = await loadRoomState(roomId);
    if (state.turn !== color || state.hasRolled || !state.players[color]) return;
    if (state.players[color]?.isPaused || state.players[color]?.adminPaused || state.adminPaused) return;
    await d1RollDice(roomId);
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Pass turn manually on no move or consecutive sixes (after visual rolling is over)
export async function passTurn(roomId: string, color: Color): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    
    if (state.turn !== color || !state.hasRolled) return;
    if (state.players[color]?.isPaused || state.players[color]?.adminPaused || state.adminPaused) return;

    const consec = state.consecutiveSixes || 0;
    
    // If consec is 3, reset to 0 and pass turn. Else, pass normally.
    const mustPassThreeSixes = consec >= 3;
    const nextT = getNextTurn(color, state.players, state.winners || []);
    
    let actionLabel = '';
    if (mustPassThreeSixes) {
      actionLabel = `${color.toUpperCase()} rolled 6 three times! Turn passed to ${nextT.toUpperCase()}.`;
    } else {
      actionLabel = `${color.toUpperCase()} rolled a ${state.diceValue} (no possible moves). Turn passed to ${nextT.toUpperCase()}.`;
    }

    await commitRoomUpdate(roomId, state, roomVersion, {
      hasRolled: false,
      turn: nextT,
      consecutiveSixes: mustPassThreeSixes ? 0 : consec,
      lastAction: actionLabel,
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/pass-turn`);
  }
}

// Move token
  export async function moveToken(
  roomId: string, 
  color: Color, 
  tokenId: number
): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.turn !== color || !state.hasRolled) return;
    if (state.players[color]?.isPaused || state.players[color]?.adminPaused || state.adminPaused) return;

    const tokens = { ...state.tokens };
    const currentTokens = tokens[color];
    const dice = state.diceValue;

    if (state.gameType === 'snakes') {
      const oldStep = currentTokens[tokenId] ?? -1;
      let newStep = oldStep === -1 ? dice : oldStep + dice;
      if (newStep > 100) return; // cannot move beyond 100

      let extraActionMsg = '';
      if (SNAKES_LADDERS[newStep]) {
        const stepped = SNAKES_LADDERS[newStep];
        if (stepped > newStep) {
          extraActionMsg = ` and climbed a ladder to ${stepped}!`;
        } else {
          extraActionMsg = ` and was swallowed by a snake down to ${stepped}!`;
        }
        newStep = stepped;
      }

      tokens[color] = [...currentTokens];
      tokens[color][tokenId] = newStep;

      // Check if finished (reached 100)
      const activeColorFinished = newStep === 100;
      const updatedWinners = [...(state.winners || [])];
      if (activeColorFinished && !updatedWinners.includes(color)) {
        updatedWinners.push(color);
      }

      const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
      const totalPlayersCount = joinedColors.length;

      let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
      let finalWinner = state.winner;

      const finishThreshold = Math.max(1, totalPlayersCount - 1);
      if (updatedWinners.length >= finishThreshold) {
        gameStatus = 'finished';
        finalWinner = updatedWinners[0] || color;
      }

      const isSnakeSixExtra = oldStep === -1 || !!state.snakeRollAfterSix;
      const extraTurnAwarded = (dice === 6 ? isSnakeSixExtra : false) || activeColorFinished;
      let nextTurnColor: Color;
      if (activeColorFinished) {
        nextTurnColor = getNextTurn(color, state.players, updatedWinners);
      } else {
        nextTurnColor = extraTurnAwarded ? color : getNextTurn(color, state.players, updatedWinners);
      }

      const extraTurnText = (extraTurnAwarded && !activeColorFinished) ? " (Gained extra turn!)" : "";

      if (gameStatus === 'finished' && state.status !== 'finished') {
        const participantColors = Object.keys(state.players) as Color[];
        for (const pColor of participantColors) {
          const p = state.players[pColor];
          if (p && p.id) {
            try {
              const isWinner = updatedWinners[0] === pColor;
              await updatePlatformUserStats(p.id, 'snakes', isWinner, state.players);
            } catch (err) {
              console.error(err);
            }
          }
        }

        const entryFee = state.entryFee || 0;
        if (entryFee > 0) {
          const totalPool = totalPlayersCount * entryFee;
          const firstReward = Math.floor(totalPool * 0.60);
          const secondReward = Math.floor(totalPool * 0.25);
          const thirdReward = Math.floor(totalPool * 0.15);

          if (updatedWinners[0]) {
            const firstP = state.players[updatedWinners[0]];
            if (firstP && firstP.id) {
              try {
                // D1 v1: coin rewards/refunds are applied server-side by the Worker.
              } catch (e) {}
            }
          }
        }
      }

      await commitRoomUpdate(roomId, state, roomVersion, {
        tokens,
        turn: nextTurnColor,
        hasRolled: false,
        winner: finalWinner,
        winners: updatedWinners,
        status: gameStatus,
        consecutiveSixes: extraTurnAwarded && !activeColorFinished ? (state.consecutiveSixes || 0) + 1 : 0,
        lastAction: `${color.toUpperCase()} rolled a ${dice} and moved to ${newStep}${extraActionMsg}${extraTurnText}`,
        updatedAt: Date.now()
      });
      return;
    }

    const oldStep = currentTokens[tokenId];

    const hasKilled = state.players[color]?.hasKilled;
    const isLooping = !!(state.requireKillToEnterHome && !hasKilled);

    // Validation
    const canOpen = state.requireSixToOpen ? (dice === 6) : (dice === 6 || dice === 1);
    if (oldStep === -1 && !canOpen) return; // Cannot move out without meeting opening rule
    if (oldStep === 56) return; // Already reached the final spot
    if (!isLooping && oldStep + dice > 56) return; // Cannot exceed final center

    // Calculate new step index
    let newStep = oldStep === -1 ? 0 : oldStep + dice;
    tokens[color] = [...currentTokens];
    tokens[color][tokenId] = newStep;

    const getCoord = (col: Color, tId: number, st: number) => {
      const pLooping = !!(state.requireKillToEnterHome && !state.players[col]?.hasKilled);
      return getTokenCoordinate(col, tId, st, pLooping);
    };

    // Helper to evaluate blockade
    const isOpponentDoubleBlock = (oppCol: Color, coord: { x: number, y: number }, tObj: any) => {
      if (!state.doubleTokenSafeBlock) return false;
      const oppTs = tObj[oppCol] || [];
      let countOnSpot = 0;
      for (let i = 0; i < 4; i++) {
        const st = oppTs[i];
        const oppLooping = !!(state.requireKillToEnterHome && !state.players[oppCol]?.hasKilled);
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
        const opposingColors: Color[] = ['red', 'green', 'yellow', 'blue'].filter(c => c !== color) as Color[];
        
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
            const oppLooping = !!(state.requireKillToEnterHome && !state.players[oppColor]?.hasKilled);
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

    // Check if player finished of this color (all 4 tokens are 56)
    const activeColorFinished = tokens[color].every(step => step === 56);
    const updatedWinners = [...(state.winners || [])];
    if (activeColorFinished && !updatedWinners.includes(color)) {
      updatedWinners.push(color);
    }

    const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
    const totalPlayersCount = joinedColors.length;

    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;

    const finishThreshold = Math.max(1, totalPlayersCount - 1);
    if (updatedWinners.length >= finishThreshold) {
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

    const players = { ...state.players };
    if (captureOccurred && players[color]) {
      players[color] = { ...players[color]!, hasKilled: true };
    }

    if (activeColorFinished) {
      nextTurnColor = getNextTurn(color, state.players, updatedWinners);
    } else {
      nextTurnColor = extraTurnAwarded ? color : getNextTurn(color, state.players, updatedWinners);
    }

    const extraTurnText = (extraTurnAwarded && !activeColorFinished) ? " (Gained extra turn!)" : "";
    const keepStreak = nextTurnColor === color;

    // Distribute rewards if game status changes to finished
    if (gameStatus === 'finished' && state.status !== 'finished') {
      await processMatchRewards(roomId, {
        ...state,
        status: gameStatus,
        winners: updatedWinners,
        winner: finalWinner,
        players
      });
    }

    await commitRoomUpdate(roomId, state, roomVersion, {
      tokens,
      players,
      turn: nextTurnColor,
      hasRolled: false,
      winner: finalWinner,
      winners: updatedWinners,
      status: gameStatus,
      consecutiveSixes: keepStreak ? (state.consecutiveSixes || 0) : 0,
      lastAction: `${color.toUpperCase()} moved token ${tokenId + 1} to position ${newStep}${captureMsg}${extraTurnText}.`,
      updatedAt: Date.now()
    });

    if (gameStatus === 'finished') {
      // Keep the room alive after finishing so players can review scores and host can initiate a rematch
    }
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Reset / play again action
export async function resetGame(roomId: string): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.status === 'waiting') return;

    // Remove any players who left the game
    const players = { ...state.players };
    Object.keys(players).forEach((key) => {
      const p = players[key as Color];
      if (p && p.isLeft) {
        players[key as Color] = null;
      }
    });

    // Room reset: /patch (host only). The invite code stays the room id.
    await patchRoom(roomId, {
      status: 'waiting',
      players,
      lastAction: 'Waiting for host to start the next match.',
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Automatically skip player's turn if they haven't rolled on timeout
export async function skipTurn(roomId: string, currentColor: Color): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.turn !== currentColor || state.status !== 'playing' || state.winner) return;

    // Safety check: if color has no connected player, fast-forward turn
    if (!state.players[currentColor] || state.players[currentColor]?.isLeft) {
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await commitRoomUpdate(roomId, state, roomVersion, {
        turn: nextT,
        hasRolled: false,
        updatedAt: Date.now()
      });
      return;
    }

    if (state.hasRolled) return;

    const nextT = getNextTurn(currentColor, state.players, state.winners || []);

    await commitRoomUpdate(roomId, state, roomVersion, {
      turn: nextT,
      hasRolled: false,
      lastAction: `${currentColor.toUpperCase()} ran out of time! Turn auto-skipped.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Automatically choose a movable token and move it on timeout (prioritizing outside coins)
export async function autoMoveToken(roomId: string, currentColor: Color): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.turn !== currentColor || state.status !== 'playing' || state.winner) return;

    // Safety check: if color has no connected player, fast-forward turn
    if (!state.players[currentColor] || state.players[currentColor]?.isLeft || state.players[currentColor]?.isPaused || state.players[currentColor]?.adminPaused || state.adminPaused) {
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await commitRoomUpdate(roomId, state, roomVersion, {
        turn: nextT,
        hasRolled: false,
        updatedAt: Date.now()
      });
      return;
    }

    if (!state.hasRolled) return;

    if (state.gameType === 'snakes') {
      const tokens = state.tokens[currentColor];
      const dice = state.diceValue;
      const pos = tokens[0] ?? -1;
      const canMove = pos === -1 ? true : (pos + dice <= 100);
      if (canMove) {
        await moveToken(roomId, currentColor, 0);
      } else {
        const nextT = getNextTurn(currentColor, state.players, state.winners || []);
        await commitRoomUpdate(roomId, state, roomVersion, {
          turn: nextT,
          hasRolled: false,
          lastAction: `${currentColor.toUpperCase()} had no playable moves in Snakes & Ladders (Rolled ${dice}). Turn passed.`,
          updatedAt: Date.now()
        });
      }
      return;
    }

    const tokens = state.tokens[currentColor];
    const dice = state.diceValue;
    let tokenIdToMove: number | null = null;

    // 1. SCAN FOR OUTSIDE COINS FIRST (position >= 0)
    const hasKilled = state.players[currentColor]?.hasKilled;
    const isLooping = !!(state.requireKillToEnterHome && !hasKilled);

    for (let i = 0; i < 4; i++) {
      const step = tokens[i];
      if (step >= 0 && step < 56) {
        if (isLooping || step + dice <= 56) {
          tokenIdToMove = i;
          break;
        }
      }
    }

    // 2. FALLBACK TO COINS IN BASE (position === -1)
    const canOpen = state.requireSixToOpen ? (dice === 6) : (dice === 6 || dice === 1);
    if (tokenIdToMove === null) {
      for (let i = 0; i < 4; i++) {
        const step = tokens[i];
        if (step === -1 && canOpen) {
          tokenIdToMove = i;
          break;
        }
      }
    }

    if (tokenIdToMove !== null) {
      await moveToken(roomId, currentColor, tokenIdToMove);
    } else {
      // If none can move, pass the turn
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await commitRoomUpdate(roomId, state, roomVersion, {
        turn: nextT,
        hasRolled: false,
        lastAction: `${currentColor.toUpperCase()} had no playable moves. Turn auto-skipped.`,
        updatedAt: Date.now()
      });
    }
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Transfer host to another player
export async function transferHost(roomId: string, newHostColor: Color): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    const players = { ...state.players };

    let currentHostColor: Color | null = null;
    for (const col of ['red', 'green', 'yellow', 'blue'] as Color[]) {
      if (players[col]?.isHost) {
        currentHostColor = col;
        break;
      }
    }

    if (currentHostColor) {
      players[currentHostColor] = { ...players[currentHostColor]!, isHost: false };
    }

    if (players[newHostColor]) {
      players[newHostColor] = { ...players[newHostColor]!, isHost: true };
      await patchRoom(roomId, {
        players,
        lastAction: `Host transferred to ${players[newHostColor]!.name}`,
        updatedAt: Date.now()
      });
    }
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Kick a player from the room
export async function kickPlayer(roomId: string, color: Color): Promise<void> {
  return leaveRoom(roomId, color, true); // Pass true to ban them
}
export async function autoRollAndMove(roomId: string, currentColor: Color): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.turn !== currentColor || state.status !== 'playing' || state.winner) return;

    // Safety check: if color has no connected player, fast-forward turn
    if (!state.players[currentColor] || state.players[currentColor]?.isLeft || state.players[currentColor]?.isPaused || state.players[currentColor]?.adminPaused || state.adminPaused) {
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await commitRoomUpdate(roomId, state, roomVersion, {
        turn: nextT,
        hasRolled: false,
        updatedAt: Date.now()
      });
      return;
    }

    if (state.hasRolled) return;

    const diceVal = state.adminForcedValue || Math.floor(Math.random() * 6) + 1;
    const is6 = diceVal === 6;
    const nextConsecSixes = is6 ? (state.consecutiveSixes || 0) + 1 : 0;

    if (is6 && nextConsecSixes === 3) {
      // 3 consecutive 6s! Skip move and fast forward turn
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await commitRoomUpdate(roomId, state, roomVersion, {
        diceValue: diceVal,
        hasRolled: false,
        turn: nextT,
        consecutiveSixes: 0,
        lastAction: `${currentColor.toUpperCase()} auto-rolled 6 three times! Turn passed.`,
        updatedAt: Date.now(),
        adminForcedValue: null
      });
      return;
    }

    const tokens = state.tokens[currentColor];
    const canMove = hasPossibleMoves(tokens, diceVal, state, currentColor);

    if (!canMove) {
      // No possible moves, pass turn immediately using winners-aware getNextTurn
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await commitRoomUpdate(roomId, state, roomVersion, {
        diceValue: diceVal,
        hasRolled: false,
        turn: nextT,
        consecutiveSixes: nextConsecSixes,
        lastAction: `${currentColor.toUpperCase()} auto-rolled ${diceVal} (no playable moves, turn passed).`,
        updatedAt: Date.now(),
        adminForcedValue: null
      });
    } else {
      // Find a token to move, prioritizing outside coins (>= 0)
      let tokenIdToMove: number | null = null;
      const hasKilled = state.players[currentColor]?.hasKilled;
      const isLooping = !!(state.requireKillToEnterHome && !hasKilled);

      for (let i = 0; i < 4; i++) {
        const step = tokens[i];
        if (step >= 0 && step < 56) {
          if (isLooping || step + diceVal <= 56) {
            tokenIdToMove = i;
            break;
          }
        }
      }

      if (tokenIdToMove === null) {
        const canOpen = state.requireSixToOpen ? (diceVal === 6) : (diceVal === 6 || diceVal === 1);
        for (let i = 0; i < 4; i++) {
          const step = tokens[i];
          if (step === -1 && canOpen) {
            tokenIdToMove = i;
            break;
          }
        }
      }

      if (tokenIdToMove !== null) {
        // Roll dice first so others see the number
        await commitRoomUpdate(roomId, state, roomVersion, {
          diceValue: diceVal,
          hasRolled: true,
          consecutiveSixes: nextConsecSixes,
          lastAction: `${currentColor.toUpperCase()} auto-rolled a ${diceVal}!`,
          updatedAt: Date.now(),
          adminForcedValue: null
        });

        // Small timeout to allow roll to broadcast before executing the move
        setTimeout(async () => {
          try {
            await moveToken(roomId, currentColor, tokenIdToMove!);
          } catch (e) {
            console.error("Timeout auto move failed:", e);
          }
        }, 300);
      } else {
        // Safety turn skip
        const nextT = getNextTurn(currentColor, state.players, state.winners || []);
        await commitRoomUpdate(roomId, state, roomVersion, {
          diceValue: diceVal,
          hasRolled: false,
          turn: nextT,
          lastAction: `${currentColor.toUpperCase()} had no playable moves. Turn passed.`,
          updatedAt: Date.now()
        });
      }
    }
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

// Let a player leave/exit the room
export async function leaveRoom(roomId: string, color: Color, isKicked: boolean = false): Promise<void> {
  // The Worker owns leave: host transfer (or room delete when empty) in the
  // lobby, forfeit + rewards while playing, entry-fee refund while waiting.
  // Kicking (ban) is not supported in D1 v1 — a kick just removes the player.
  void color;
  void isKicked;
  try {
    await d1LeaveRoom(roomId);
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}

const BOT_NAMES = [
  "AlphaBot 🤖",
  "NexusAI ⚡",
  "NovaBot 🌟",
  "VortexAI 🌀",
  "CyberBot 🦾",
  "PixelBot 👾",
  "EchoAI 🎯",
  "ShadowBot 🥷",
  "QuantumAI 🔮",
  "TitanBot 🛡️",
];

export async function addBotToRoom(roomId: string, targetColor?: Color): Promise<{ error?: string; success?: boolean }> {
  if (!roomId) return { error: "Room ID is required." };
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    if (state.status !== 'waiting') return { error: "Cannot add bot once game has started." };

    const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
    const maxPlayers = state.maxPlayers || 4;
    const allowedColors = maxPlayers === 2 ? (['red', 'yellow'] as Color[]) : colorsOrder;

    const availableColors = allowedColors.filter(c => state.players?.[c] === null || state.players?.[c] === undefined);
    if (availableColors.length === 0) return { error: "Room is already full." };

    const chosenColor = (targetColor && availableColors.includes(targetColor)) ? targetColor : availableColors[0];
    const botName = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
    const botSeed = Math.random().toString(36).substring(2, 8);

    const botPlayer: Player = {
      id: `bot_${botSeed}`,
      name: botName,
      color: chosenColor,
      isHost: false,
      ready: true,
      diceSkin: 'laser',
      coinSkin: 'golden',
      exp: Math.floor(Math.random() * 2000) + 500,
      gamesPlayed: Math.floor(Math.random() * 50) + 10,
      wins: Math.floor(Math.random() * 25) + 5,
      photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${botSeed}`,
      isBot: true,
    };

    const players = { ...state.players, [chosenColor]: botPlayer };
    await patchRoom(roomId, {
      players,
      updatedAt: Date.now(),
      lastAction: `${botName} joined the room!`,
    });
    return { success: true };
  } catch (error) {
    console.error("addBotToRoom error:", error);
    return { error: "Failed to add bot." };
  }
}

export async function removeBotFromRoom(roomId: string, color: Color): Promise<void> {
  if (!roomId || !color) return;
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    if (state.status !== 'waiting') return;

    const players = { ...state.players };
    const p = players[color];
    if (p && p.id?.startsWith('bot_')) {
      players[color] = null;
      await patchRoom(roomId, {
        players,
        updatedAt: Date.now(),
        lastAction: `${p.name} was removed from the room.`,
      });
    }
  } catch (error) {
    console.error("removeBotFromRoom error:", error);
  }
}

export async function sendQuickChatMessage(roomId: string, color: Color, text: string, targetColor?: Color | null): Promise<void> {
  if (!roomId || !color || !text) return;
  const upperId = roomId.toUpperCase().trim();
  const chatObj = {
    text,
    senderColor: color,
    targetColor: targetColor || null,
    timestamp: Date.now(),
  };

  try {
} catch (e) {}

  try {
    await patchRoom(roomId, {
      quickChat: chatObj,
      updatedAt: Date.now(),
    });
  } catch (error) {
    console.error("sendQuickChatMessage error:", error);
  }
}

// Mark player as disconnected (offline)
export async function markPlayerDisconnected(roomId: string, color: Color): Promise<void> {
  if (!roomId || !color) return;
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.status !== 'playing' && state.status !== 'waiting') return;

    const players = { ...state.players };
    const player = players[color];
    if (!player || player.isLeft) return; // Already marked

    const now = Date.now();
    players[color] = {
      ...player,
      isLeft: true,
      leftAt: now,
      disconnectedAt: now,
    };

    const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => players[c] !== null);
    const totalJoined = joinedColors.length;
    const activeConnected = joinedColors.filter(c => players[c] !== null && !players[c]?.isLeft && !players[c]?.forfeited);

    const updates: any = {
      players,
      updatedAt: now,
    };

    // Reassign host if disconnected player was host
    if (player.isHost && activeConnected.length > 0) {
      const newHostColor = activeConnected[0];
      if (players[newHostColor]) {
        players[newHostColor] = { ...players[newHostColor]!, isHost: true };
        players[color] = { ...players[color]!, isHost: false };
      }
    }

    if (state.status === 'playing') {
      if (totalJoined === 2) {
        // 2-player game: pause immediately for reconnect countdown
        updates.isPausedForReconnect = true;
        updates.reconnectTimeoutColor = color;
        updates.lastAction = `${player.name} (${color.toUpperCase()}) disconnected! Waiting 60s to reconnect...`;
      } else {
        // 3 or 4 player game: do NOT pause match. If it was their turn, advance turn immediately.
        if (state.turn === color) {
          updates.turn = getNextTurn(color, players, state.winners);
          updates.hasRolled = false;
        }
        updates.lastAction = `${player.name} (${color.toUpperCase()}) went offline! Reconnect timer started (60s).`;
      }
    }

    await patchRoom(roomId, updates);
  } catch (error) {
    console.error("markPlayerDisconnected error:", error);
  }
}

// Reconnect player back to active match
export async function reconnectPlayer(roomId: string, userId: string, preferredColor?: Color): Promise<GameState | null> {
  if (!roomId) return null;
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    const players = { ...state.players };
    let targetColor: Color | null = null;

    // 1. Try matching by userId
    if (userId) {
      Object.keys(players).forEach(c => {
        const p = players[c as Color];
        if (p && p.id === userId) {
          targetColor = c as Color;
        }
      });
    }

    // 2. If not matched by userId, check preferredColor (e.g. after a reload)
    if (!targetColor && preferredColor && players[preferredColor]) {
      const p = players[preferredColor]!;
      if (p.isLeft || !p.id || (userId && p.id === userId)) {
        targetColor = preferredColor;
      }
    }

    if (!targetColor || !players[targetColor]) return state;

    const p = players[targetColor]!;
    const now = Date.now();
    const offlineDuration = p.leftAt ? Math.floor((now - p.leftAt) / 1000) : 0;

    // Update player to connected state
    players[targetColor] = {
      ...p,
      id: userId || p.id,
      isLeft: false,
      leftAt: undefined,
      reconnectedAt: now,
      offlineDuration: (p.offlineDuration || 0) + offlineDuration,
      forfeited: false,
    };

    const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => players[c] !== null);
    const activeConnected = joinedColors.filter(c => players[c] !== null && !players[c]?.isLeft && !players[c]?.forfeited);

    const updates: any = {
      players,
      updatedAt: now,
      lastAction: `${p.name} reconnected to the match!`,
    };

    // Unpause if match was waiting for this reconnect
    if (state.isPausedForReconnect && activeConnected.length === joinedColors.length) {
      updates.isPausedForReconnect = false;
      updates.reconnectTimeoutColor = null;
    }

    await patchRoom(roomId, updates);
    return { ...state, ...updates };
  } catch (error) {
    console.error("reconnectPlayer error:", error);
    return null;
  }
}

// Handle 60s reconnect timeout expiration
export async function handleDisconnectTimeout(roomId: string, color: Color): Promise<void> {
  if (!roomId || !color) return;
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.status !== 'playing') return;

    const players = { ...state.players };
    const p = players[color];
    if (!p || !p.isLeft || p.forfeited) return; // Player already reconnected or handled

    const now = Date.now();
    players[color] = {
      ...p,
      isLeft: true,
      forfeited: true,
    };

    const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => players[c] !== null);
    const totalJoined = joinedColors.length;
    const winners = [...(state.winners || [])];
    const activeConnected = joinedColors.filter(c => players[c] !== null && !players[c]?.isLeft && !players[c]?.forfeited && !winners.includes(c));

    const updates: any = {
      players,
      updatedAt: now,
      isPausedForReconnect: false,
      reconnectTimeoutColor: null,
    };

    // If 2-player game OR only 1 connected active player remains: match ends by forfeit!
    if (totalJoined === 2 || activeConnected.length <= 1) {
      let finalWinner: Color | null = state.winner;
      if (activeConnected.length === 1) {
        finalWinner = activeConnected[0];
        if (!winners.includes(finalWinner)) {
          winners.push(finalWinner);
        }
      } else {
        const remainingJoined = joinedColors.filter(c => c !== color);
        if (remainingJoined.length > 0) {
          finalWinner = remainingJoined[0];
          if (!winners.includes(finalWinner)) winners.push(finalWinner);
        }
      }

      updates.status = 'finished';
      updates.winner = finalWinner;
      updates.winners = winners;
      updates.winReason = 'opponent_forfeit';
      updates.lastAction = `${p.name} failed to reconnect in 60s and lost by forfeit!`;

      await patchRoom(roomId, updates);

      // Process match rewards permanently
      await processMatchRewards(roomId, {
        ...state,
        status: 'finished',
        winner: finalWinner,
        winners,
        winReason: 'opponent_forfeit',
        players,
      });
    } else {
      // 3 or 4 player game: player is removed from match, remaining players continue playing!
      if (state.turn === color) {
        updates.turn = getNextTurn(color, players, winners);
        updates.hasRolled = false;
      }
      updates.lastAction = `${p.name} timed out after 60s and was removed from the match.`;
      
      // Update loss for the forfeited player in database
      if (p.id && !p.id.startsWith('bot_')) {
        updatePlatformUserStats(p.id, state.gameType || 'ludo', false, players).catch(() => {});
      }

      await patchRoom(roomId, updates);
    }
  } catch (error) {
    console.error("handleDisconnectTimeout error:", error);
  }
}

// Heartbeat ping (throttled to at most once per 3 minutes to conserve write quota)
const lastPingMap = new Map<string, number>();

export async function pingPlayerHeartbeat(_roomId: string, _color: Color): Promise<void> {
  return;
}

// Subscribe to room updates via 1.5s polling (D1 v1 has no realtime
// subscription). Fetches with ?since=<lastVersion>; a 304 means unchanged
// and is skipped. Returns an unsubscribe that stops the interval.
export function subscribeToRoom(
  roomId: string,
  callback: (state: GameState | null) => void,
  errorCallback?: (error: any) => void
) {
  let lastVersion: number | undefined = undefined;
  let stopped = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  const poll = async () => {
    if (stopped) return;
    try {
      const { room, version, unchanged } = await fetchRoom(roomId, lastVersion);
      if (stopped) return;
      if (unchanged || !room || !room.state) return;
      lastVersion = version;
      callback(room.state as GameState);
    } catch (error) {
      if (errorCallback) {
        errorCallback(error);
      } else {
        console.error(`[network] room poll ${roomId}:`, error);
      }
    }
  };
  void poll();
  timer = setInterval(poll, POLL_INTERVAL_MS);
  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
  };
}

// ---------------- COLOR SWAPPING FEATURE ----------------

// Request to swap colors with another player
export async function requestColorSwap(
  roomId: string,
  fromColor: Color,
  toColor: Color,
  fromName: string,
  toName: string
) {
  try {
    await patchRoom(roomId, {
      colorSwapRequest: {
        fromColor,
        toColor,
        fromName,
        toName,
        status: 'pending'
      },
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/swap-request`);
  }
}

// Reject color swap appeal
export async function rejectColorSwap(roomId: string) {
  try {
    await patchRoom(roomId, {
      colorSwapRequest: null,
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/swap-reject`);
  }
}

// Accept color swap appeal - interchange players
export async function acceptColorSwap(roomId: string) {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    const req = state.colorSwapRequest;
    if (!req || !state.players) return;

    const players = { ...state.players };
    const pFrom = players[req.fromColor];
    const pTo = players[req.toColor];

    // Interchange the properties and update their assigned colors
    const newPFrom = pFrom ? { ...pFrom, color: req.toColor } : null;
    const newPTo = pTo ? { ...pTo, color: req.fromColor } : null;

    players[req.fromColor] = newPTo;
    players[req.toColor] = newPFrom;

    // Find host's new color
    let hostColor: Color = req.fromColor;
    Object.keys(players).forEach((key) => {
      const col = key as Color;
      if (players[col]?.isHost) {
        hostColor = col;
      }
    });

    await patchRoom(roomId, {
      players,
      turn: hostColor,
      colorSwapRequest: null,
      lastAction: `${req.fromName} and ${req.toName} swapped colors!`,
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/swap-accept`);
  }
}

// Send funny reaction sticker
export async function sendReaction(roomId: string, color: Color, senderColor: Color, stickerId: string, emoji: string) {
  try {
    await patchRoom(roomId, {
      [`reactions.${color}`]: {
        stickerId,
        emoji,
        senderColor,
        timestamp: Date.now()
      }
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/send-reaction`);
  }
}

// Room chat (v1.2): POST/GET /api/rooms/:id/chat. Messages are stored in
// the chats D1 table; only room participants may send.
export async function sendChatMessage(
  roomId: string,
  senderName: string,
  senderColor: Color,
  text: string
): Promise<void> {
  if (!roomId || !text?.trim()) return;
  try {
    await d1SendRoomChat(roomId, text.trim());
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/chat-send`);
  }
}

// Polls the room chat every 3s and calls back with the latest messages
// (senderColor is not stored server-side; it renders as 'red').
export function subscribeToChat(
  roomId: string,
  limitCount: number,
  callback: (messages: ChatMessage[]) => void
) {
  let stopped = false;
  let since = 0;
  const poll = async () => {
    try {
      const messages0 = await d1GetRoomChat(roomId, since);
      const data = { messages: messages0 };
      if (stopped) return;
      const messages = (data?.messages ?? []).map((m: any) => ({
        id: m.id,
        senderName: m.senderName ?? "",
        senderColor: "red" as Color,
        text: m.text ?? "",
        timestamp: m.createdAt ?? 0,
      }));
      if (messages.length > 0) {
        since = Math.max(since, ...messages.map((m: ChatMessage) => m.timestamp));
        callback(messages.slice(-limitCount));
      }
    } catch {
      // keep polling
    }
  };
  void poll();
  const timer = setInterval(() => { void poll(); }, 3000);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

// Play a move on the Tic-Tac-Toe board
export async function makeXoxMove(roomId: string, color: Color, cellIndex: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/xox.ts): /move only.
    await d1SendMove(roomId, version, { idx: cellIndex });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/xox-move`);
  }
}
export async function makeChessMove(roomId: string, color: Color, fromIndex: number, toIndex: number, promotionPiece?: 'q' | 'r' | 'b' | 'n'): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    if (!state.chessFen) return;
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const toSquare = (idx: number) => `${files[idx % 8]}${8 - Math.floor(idx / 8)}`;
    // Validated server-side with chess.js (worker/src/games/chess.ts).
    await d1SendMove(roomId, version, { from: toSquare(fromIndex), to: toSquare(toIndex), promotion: promotionPiece || 'q' });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/chess-move`);
  }
}



export async function makeConnect4Move(roomId: string, color: Color, colIndex: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/connect4.ts): /move only.
    await d1SendMove(roomId, version, { col: colIndex });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/connect4-move`);
  }
}


const REVERSI_DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const;

/** Legal Reversi cells for `color` on `board` (shared with the Pass button). */
export function getReversiLegalMoves(board: (Color | null)[], color: Color): number[] {
  const moves: number[] = [];
  for (let idx = 0; idx < 64; idx++) {
    if (board[idx] !== null) continue;
    const r = Math.floor(idx / 8);
    const c = idx % 8;
    for (const [dr, dc] of REVERSI_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      let seenOpponent = false;
      let legal = false;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const cell = board[nr * 8 + nc];
        if (cell !== null && cell !== color) { seenOpponent = true; }
        else if (cell === color && seenOpponent) { legal = true; break; }
        else break;
        nr += dr;
        nc += dc;
      }
      if (legal) { moves.push(idx); break; }
    }
  }
  return moves;
}

export async function makeReversiMove(roomId: string, color: Color, idx: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/reversi.ts): /move only.
    await d1SendMove(roomId, version, { idx });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/reversi-move`);
  }
}

/** Pass when the player has no legal moves (the server enforces this). */
export async function makeReversiPass(roomId: string, color: Color): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    await d1SendMove(roomId, version, { pass: true });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/reversi-pass`);
  }
}

export async function makeGomokuMove(roomId: string, color: Color, idx: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/gomoku.ts): /move only.
    await d1SendMove(roomId, version, { idx });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/gomoku-move`);
  }
}

export async function makeMemoryMove(roomId: string, color: Color, idx: number): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const flipped = [...(state.memoryFlipped || [])];
    let revealed = [...(state.memoryRevealed || Array(36).fill(false))];
    const scores = { ...(state.memoryScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
    const cards = state.memoryCards || [];
    
    if (revealed[idx] || flipped.includes(idx)) return;
    
    let newFlipped = [...flipped];
    let nextTurn = state.turn;
    let hasWon = false;
    let isMismatch = false;
    
    if (newFlipped.length >= 2) {
      newFlipped = [idx];
    } else {
      newFlipped.push(idx);
      if (newFlipped.length === 2) {
        if (cards[newFlipped[0]] === cards[newFlipped[1]]) {
          // MATCH! Score point, reveal pair, player gets another turn!
          revealed[newFlipped[0]] = true;
          revealed[newFlipped[1]] = true;
          scores[color] = (scores[color] || 0) + 1;
          newFlipped = [];
          nextTurn = color;
        } else {
          // MISMATCH! Keep both cards visible temporarily, then pass turn
          isMismatch = true;
          const updatedWinners = [...(state.winners || [])];
          nextTurn = getNextTurn(color, state.players, updatedWinners);
        }
      }
    }
    
    if (revealed.every(r => r)) {
      hasWon = true;
    }
    
    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    const updatedWinners = [...(state.winners || [])];
    
    if (hasWon) {
      gameStatus = 'finished';
      let sortedPlayers = (Object.keys(state.players) as Color[]).filter(c => state.players[c] !== null);
      sortedPlayers.sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
      finalWinner = sortedPlayers[0];
      updatedWinners.splice(0, updatedWinners.length, ...sortedPlayers);

      // Update statistics
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === finalWinner;
            await updatePlatformUserStats(p.id, 'memory', isWinner, state.players);
          } catch (e) {}
        }
      }
    }
    
    await commitRoomUpdate(roomId, state, roomVersion, {
      memoryFlipped: newFlipped,
      memoryRevealed: revealed,
      memoryScores: scores,
      turn: isMismatch ? color : nextTurn, // Keep current turn during 1.2s reveal window
      status: gameStatus,
      winner: finalWinner,
      winners: updatedWinners,
      lastAction: `${color.toUpperCase()} flipped a card.`,
      updatedAt: Date.now()
    });

    // If mismatch, give players 1.2 seconds to view both cards, then flip back and pass turn!
    if (isMismatch && !hasWon) {
      setTimeout(async () => {
        try {
          const { state: freshState, version: freshVersion } = await loadRoomState(roomId);
          if (freshState.status !== 'playing' || freshState.winner) return;
          const freshWinners = [...(freshState.winners || [])];
          const freshNextTurn = getNextTurn(color, freshState.players, freshWinners);
          await commitRoomUpdate(roomId, freshState, freshVersion, {
            memoryFlipped: [],
            turn: freshNextTurn,
            lastAction: `${color.toUpperCase()}'s turn ended. Passed to ${freshNextTurn.toUpperCase()}.`,
            updatedAt: Date.now()
          });
        } catch (e) {}
      }, 1200);
    }
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/memory-move`);
  }
}


export async function makeBingoMove(roomId: string, color: Color, numberPicked: number): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    if (state.players[color]?.isPaused || state.players[color]?.adminPaused || state.adminPaused) return;
    
    if (!state.bingoDrawn) state.bingoDrawn = [];
    if (state.bingoDrawn.includes(numberPicked)) return; // Already picked
    const newDrawn = [...state.bingoDrawn, numberPicked];
    
    let isWin = false;
    let newWinner = null;
    let newScores = { ...(state.bingoScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
    
    const checkBingoLines = (drawn: number[], card: number[]) => {
       let lines = 0;
       for (let r = 0; r < 5; r++) {
         let rowComplete = true;
         for (let c = 0; c < 5; c++) {
           if (!drawn.includes(card[r * 5 + c])) { rowComplete = false; break; }
         }
         if (rowComplete) lines++;
       }
       for (let c = 0; c < 5; c++) {
         let colComplete = true;
         for (let r = 0; r < 5; r++) {
           if (!drawn.includes(card[r * 5 + c])) { colComplete = false; break; }
         }
         if (colComplete) lines++;
       }
       
       // diags
       let d1 = true, d2 = true;
       for (let i = 0; i < 5; i++) {
         if (!drawn.includes(card[i * 5 + i])) d1 = false;
         if (!drawn.includes(card[i * 5 + (4 - i)])) d2 = false;
       }
       if (d1) lines++;
       if (d2) lines++;
       
       return lines;
    };
    
    if (state.bingoCards) {
       for (const c of Object.keys(state.bingoCards)) {
          if (state.bingoCards[c]) {
             const lines = checkBingoLines(newDrawn, state.bingoCards[c]);
             newScores[c] = lines;
             if (lines >= 5 && !isWin) {
                isWin = true;
                newWinner = c as Color;
             }
          }
       }
    }

    const updatedWinners: Color[] = [];
    if (isWin) {
      const activeColors = Object.keys(state.players).filter(c => state.players[c as Color] !== null) as Color[];
      const rankedWinners = [...activeColors].sort((a, b) => (newScores[b] || 0) - (newScores[a] || 0));
      const finalWinner = newWinner || color;
      const otherRanked = rankedWinners.filter(c => c !== finalWinner);
      updatedWinners.push(finalWinner, ...otherRanked);
    }

    const nextT = getNextTurn(color, state.players, isWin ? updatedWinners : (state.winners || []));
    await commitRoomUpdate(roomId, state, roomVersion, {
      bingoDrawn: newDrawn,
      bingoScores: newScores,
      turn: nextT,
      status: isWin ? 'finished' : 'playing',
      winner: newWinner,
      winners: isWin ? updatedWinners : (state.winners || []),
      updatedAt: Date.now()
    });

    if (isWin) {
      // Update statistics
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === newWinner;
            await updatePlatformUserStats(p.id, 'bingo', isWinner, state.players);
          } catch (e) {}
        }
      }
    }
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/bingo-move`);
  }
}

export async function makeDotsMove(roomId: string, color: Color, isHorizontal: boolean, idx: number): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const h = [...(state.dotsHorizontal || Array(30).fill(null))];
    const v = [...(state.dotsVertical || Array(30).fill(null))];
    const boxes = [...(state.dotsBoxes || Array(25).fill(null))];
    const scores = { ...(state.dotsScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
    
    if (isHorizontal) {
      if (h[idx]) return;
      h[idx] = color;
    } else {
      if (v[idx]) return;
      v[idx] = color;
    }
    
    let boxCompleted = false;
    
    // Check all boxes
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
            scores[color]++;
            boxCompleted = true;
          }
        }
      }
    }
    
    let nextTurn = state.turn;
    const updatedWinners = [...(state.winners || [])];
    
    if (!boxCompleted) {
      nextTurn = getNextTurn(color, state.players, updatedWinners);
    }
    
    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    
    if (boxes.every(b => b !== null)) {
      gameStatus = 'finished';
      let sortedPlayers = (Object.keys(state.players) as Color[]).filter(c => state.players[c] !== null);
      sortedPlayers.sort((a, b) => scores[b] - scores[a]);
      finalWinner = sortedPlayers[0];
      updatedWinners.splice(0, updatedWinners.length, ...sortedPlayers);

      // Update statistics
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === finalWinner;
            await updatePlatformUserStats(p.id, 'dots', isWinner, state.players);
          } catch (e) {}
        }
      }
    }
    
    await commitRoomUpdate(roomId, state, roomVersion, {
      dotsHorizontal: h,
      dotsVertical: v,
      dotsBoxes: boxes,
      dotsScores: scores,
      turn: nextTurn,
      status: gameStatus,
      winner: finalWinner,
      winners: updatedWinners,
      lastAction: `${color.toUpperCase()} drew a line.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/dots-move`);
  }
}
export async function makeCheckersMove(roomId: string, color: Color, fromIndex: number, toIndex: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/checkers.ts): /move only.
    await d1SendMove(roomId, version, { from: fromIndex, to: toIndex });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/checkers-move`);
  }
}

export async function autoPassTurnNonDice(roomId: string, currentColor: Color): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    if (state.turn !== currentColor || state.status !== 'playing' || state.winner) return;

    let nextT = getNextTurn(currentColor, state.players, state.winners || []);
    if (state.gameType === 'chess' || state.gameType === 'checkers') {
      const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
      const bottomC = activeColors[0] || 'red';
      const topC = activeColors[1] || 'blue';
      nextT = currentColor === bottomC ? topC : bottomC;
    }
    await commitRoomUpdate(roomId, state, roomVersion, {
      turn: nextT,
      lastAction: `${currentColor.toUpperCase()} ran out of time. Turn passed.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}


export async function toggleAdminPause(roomId: string, color: Color | null, isPaused: boolean): Promise<void> {
  if (color) {
    await patchRoom(roomId, {
      [`players.${color}.adminPaused`]: isPaused
    });
  } else {
    await patchRoom(roomId, {
      adminPaused: isPaused
    });
  }
}

// Go Game Liberty Rules for network moves
export function getGoNeighbors(idx: number): number[] {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const neighbors: number[] = [];
  if (r > 0) neighbors.push((r - 1) * 9 + c);
  if (r < 8) neighbors.push((r + 1) * 9 + c);
  if (c > 0) neighbors.push(r * 9 + (c - 1));
  if (c < 8) neighbors.push(r * 9 + (c + 1));
  return neighbors;
}

export function findGoGroup(board: (Color | null)[], startIdx: number): { stones: Set<number>; liberties: Set<number> } {
  const color = board[startIdx];
  if (!color) return { stones: new Set(), liberties: new Set() };

  const stones = new Set<number>([startIdx]);
  const liberties = new Set<number>();
  const queue = [startIdx];

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const neighbors = getGoNeighbors(curr);
    for (const n of neighbors) {
      if (board[n] === null) {
        liberties.add(n);
      } else if (board[n] === color && !stones.has(n)) {
        stones.add(n);
        queue.push(n);
      }
    }
  }

  return { stones, liberties };
}

export function checkGoMove(board: (Color | null)[], idx: number, color: Color): { captures: Set<number>; isSuicide: boolean } {
  const tempBoard = [...board];
  tempBoard[idx] = color;

  const opponentCaptures = new Set<number>();
  
  const neighbors = getGoNeighbors(idx);
  for (const n of neighbors) {
    const opColor = tempBoard[n];
    if (opColor && opColor !== color) {
      const group = findGoGroup(tempBoard, n);
      if (group.liberties.size === 0) {
        for (const s of group.stones) {
          opponentCaptures.add(s);
        }
      }
    }
  }

  for (const s of opponentCaptures) {
    tempBoard[s] = null;
  }

  const ownGroup = findGoGroup(tempBoard, idx);
  const isSuicide = ownGroup.liberties.size === 0;

  return { captures: opponentCaptures, isSuicide };
}

export async function makeGoMove(roomId: string, color: Color, idx: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/go.ts): /move only.
    await d1SendMove(roomId, version, { idx });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/go-move`);
  }
}

export async function makeGoPass(roomId: string, color: Color): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/go.ts): /move only.
    await d1SendMove(roomId, version, { pass: true });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/go-pass`);
  }
}

export async function makeWordFindMove(roomId: string, color: Color, word: string, cellIndices: number[]): Promise<void> {
  try {
      const { state, version: roomVersion } = await loadRoomState(roomId);

        if (state.status !== 'playing' || state.winner) return;

      const currentTarget = state.wordCurrentWord;
      if (!currentTarget || word.toUpperCase() !== currentTarget.toUpperCase()) return;

      const grid = state.wordGrid || [];
      if (!isValidWordLine(cellIndices, grid, currentTarget)) return;

      const wordList = state.wordList || [];
      const wordFound = { ...(state.wordFound || {}) };
      const wordScores = { ...(state.wordScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };

      if (wordFound[currentTarget]) return;

      wordFound[currentTarget] = color;
      wordScores[color] = (wordScores[color] || 0) + 1;

      const wordClaimedCells = { ...(state.wordClaimedCells || {}) };
      if (cellIndices && Array.isArray(cellIndices)) {
        cellIndices.forEach(idx => {
          wordClaimedCells[String(idx)] = color;
        });
      }

      const activeColors = Object.keys(state.players).filter(c => state.players[c as Color] !== null) as Color[];
      let targetScore = 5;
      if (activeColors.length === 2) targetScore = 15;
      else if (activeColors.length === 3) targetScore = 10;
      else if (activeColors.length === 4) targetScore = 5;
      else if (activeColors.length < 2) targetScore = 15;

      const hasPlayerReachedTarget = Object.values(wordScores).some(score => score >= targetScore);

      const nextUnfound = wordList.find(w => !wordFound[w]);

      let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
      let finalWinner = state.winner;
      const updatedWinners: Color[] = [];
      let actionMessage = `${color.toUpperCase()} found the word "${currentTarget}" (+1 pt)!`;

      const shouldFinish = hasPlayerReachedTarget;

      let nextUnfoundWord = nextUnfound;
      let currentGrid = state.wordGrid;
      let currentWordList = wordList;
      let currentWordFound = wordFound;
      let currentWordClaimedCells = wordClaimedCells;

      if (shouldFinish) {
        gameStatus = 'finished';
        const { winner, winners, lastAction: gameOverMsg } = calculateWordFinderWinner(wordScores as Record<Color, number>, state.players);
        finalWinner = winner === 'draw' ? null : winner;
        actionMessage = gameOverMsg;
        winners.forEach(w => {
          if (!updatedWinners.includes(w)) {
            updatedWinners.push(w);
          }
        });

        const participantColors = Object.keys(state.players) as Color[];
        for (const pColor of participantColors) {
          const p = state.players[pColor];
          if (p && p.id) {
            try {
              const isWinner = pColor === finalWinner;
              await updatePlatformUserStats(p.id, 'word', isWinner, state.players);
            } catch (e) {}
          }
        }
      } else if (!nextUnfound) {
        // Regenerate!
        const newWordList = generateRandomAnimalWords();
        currentWordList = newWordList;
        currentGrid = generateWordGrid(newWordList);
        currentWordFound = {};
        currentWordClaimedCells = {};
        nextUnfoundWord = newWordList[0];
        actionMessage = `${color.toUpperCase()} found the last word! A new word grid has been generated! Keep playing to reach ${targetScore} points!`;
      }

      await commitRoomUpdate(roomId, state, roomVersion, {
        wordFound: currentWordFound,
        wordScores,
        wordGrid: currentGrid,
        wordList: currentWordList,
        wordCurrentWord: nextUnfoundWord || null,
        wordClaimedCells: currentWordClaimedCells,
        status: gameStatus,
        winner: finalWinner,
        winners: updatedWinners,
        lastAction: actionMessage,
        updatedAt: Date.now()
      });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/word-move`);
  }
}

export async function makeQuoridorMove(
  roomId: string,
  color: Color,
  action: { type: 'move' | 'wall'; position: number; wallDir?: 'h' | 'v'; wallX?: number; wallY?: number }
): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);

    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const pawns = { ...(state.quoridorPawns || { red: 76, blue: 4, green: 36, yellow: 44 }) };
    const walls = [...(state.quoridorWalls || [])];
    const wallsLeft = { ...(state.quoridorWallsLeft || { red: 10, green: 10, yellow: 10, blue: 10 }) };

    let lastActionMsg = '';

    if (action.type === 'move') {
      pawns[color] = action.position;
      lastActionMsg = `${color.toUpperCase()} moved their pawn to tile ${action.position}.`;
    } else if (action.type === 'wall') {
      if ((wallsLeft[color] || 0) <= 0) return;
      walls.push({
        x: action.wallX!,
        y: action.wallY!,
        dir: action.wallDir!,
        color: color
      });
      wallsLeft[color] = (wallsLeft[color] || 0) - 1;
      lastActionMsg = `${color.toUpperCase()} placed a ${action.wallDir === 'h' ? 'horizontal' : 'vertical'} wall at (${action.wallX}, ${action.wallY}).`;
    }

    const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c as Color] !== null);
    const isTwoPlayer = activeColors.length === 2;

    let hasWon = false;
    const myPawn = pawns[color];
    const r = Math.floor(myPawn / 9);
    const c = myPawn % 9;

    if (isTwoPlayer) {
      if (color === activeColors[0] && r === 0) hasWon = true;
      if (color === activeColors[1] && r === 8) hasWon = true;
    } else {
      if (color === 'red' && r === 0) hasWon = true;
      if (color === 'yellow' && r === 8) hasWon = true;
      if (color === 'green' && c === 8) hasWon = true;
      if (color === 'blue' && c === 0) hasWon = true;
    }

    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    const updatedWinners: Color[] = [];

    const getQuoridorDistance = (pColor: Color, pIdx: number) => {
      const pr = Math.floor(pIdx / 9);
      const pc = pIdx % 9;
      if (isTwoPlayer) {
        if (pColor === activeColors[0]) return pr;
        if (pColor === activeColors[1]) return 8 - pr;
      } else {
        if (pColor === 'red') return pr;
        if (pColor === 'yellow') return 8 - pr;
        if (pColor === 'green') return 8 - pc;
        if (pColor === 'blue') return pc;
      }
      return 9;
    };

    if (hasWon) {
      gameStatus = 'finished';
      finalWinner = color;
      
      const activeColors = Object.keys(state.players).filter(c => state.players[c as Color] !== null) as Color[];
      const otherColors = activeColors.filter(c => c !== color);
      otherColors.sort((a, b) => getQuoridorDistance(a, pawns[a]) - getQuoridorDistance(b, pawns[b]));
      updatedWinners.push(color, ...otherColors);

      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            await updatePlatformUserStats(p.id, 'quoridor', pColor === finalWinner, state.players);
          } catch (e) {}
         }
       }
     }

     const nextT = getNextTurn(color, state.players, updatedWinners);

     await commitRoomUpdate(roomId, state, roomVersion, {
       quoridorPawns: pawns,
       quoridorWalls: walls,
       quoridorWallsLeft: wallsLeft,
       turn: nextT,
       status: gameStatus,
       winner: finalWinner,
       winners: updatedWinners,
       lastAction: lastActionMsg,
       updatedAt: Date.now()
     });
   } catch (error) {
     logRoomError(error, `rooms/${roomId}/quoridor-move`);
   }
}

export async function makeFindMove(roomId: string, color: Color, numberPicked: number): Promise<void> {
  try {
      const { state, version: roomVersion } = await loadRoomState(roomId);
        if (state.status !== 'playing' || state.winner) return;
      
      if (String(state.findCurrentNumber) !== String(numberPicked)) return; 
      if (state.findClaimed && (state.findClaimed[numberPicked] || state.findClaimed[String(numberPicked)])) return; 

      const newScores = { ...(state.findScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
      newScores[color] = (newScores[color] || 0) + 1;

      const newClaimed = { ...(state.findClaimed || {}) };
      newClaimed[String(numberPicked)] = color;

      const activeColors = Object.keys(state.players).filter(c => state.players[c as Color]) as Color[];
      let targetScore = 20;
      if (activeColors.length === 2) targetScore = 20;
      else if (activeColors.length === 3) targetScore = 15;
      else if (activeColors.length === 4) targetScore = 10;

      let isWin = newScores[color] >= targetScore;
      let nextCurrentNumber = null;

      if (!isWin) {
        const available = Array.from({ length: 100 }, (_, i) => i + 1).filter(n => !newClaimed[String(n)]);
        if (available.length > 0) {
          nextCurrentNumber = available[Math.floor(Math.random() * available.length)];
        } else {
          isWin = true;
        }
      }

      const rankedWinners = [...activeColors].sort((a, b) => (newScores[b] || 0) - (newScores[a] || 0));

      let finalWinner = null;
      if (rankedWinners.length > 0) {
        const highestScore = newScores[rankedWinners[0]] || 0;
        const tiesForFirst = rankedWinners.filter(c => (newScores[c] || 0) === highestScore);
        if (tiesForFirst.length === 1) {
          finalWinner = tiesForFirst[0];
        }
      }

      await commitRoomUpdate(roomId, state, roomVersion, {
        findScores: newScores,
        findClaimed: newClaimed,
        findCurrentNumber: nextCurrentNumber,
        status: isWin ? 'finished' : 'playing',
        winner: isWin ? finalWinner : null,
        winners: isWin ? rankedWinners : [],
        updatedAt: Date.now()
      });

      if (isWin) {
        // Update stats for all participants
        const participantColors = Object.keys(state.players) as Color[];
        for (const pColor of participantColors) {
          const p = state.players[pColor];
          if (p && p.id) {
            try {
              const isWinner = pColor === finalWinner;
              await updatePlatformUserStats(p.id, 'find', isWinner, state.players);
            } catch (e) {}
          }
        }
      }
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/find-move`);
  }
}

// Change the game type of an active room
export async function changeRoomGameType(roomId: string, newGameType: import('../types').GameType): Promise<void> {
  // Not available in D1 v1: the room's game type is fixed at creation
  // (Worker-owned state + D1 game_type column).
  void roomId;
  void newGameType;
  throw new Error('Changing the game type of a room is not available in v1');
}

// Make a move in SOS
export async function makeSOSMove(roomId: string, color: Color, idx: number, letter: 'S' | 'O'): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/sos.ts): /move only.
    await d1SendMove(roomId, version, { idx, letter });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/sos-move`);
  }
}
