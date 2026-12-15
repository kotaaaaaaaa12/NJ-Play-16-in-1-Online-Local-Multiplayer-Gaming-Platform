import {
  ensureSignedIn,
  getSessionUser,
  getUserProfile,
  createRoom as d1CreateRoom,
  joinRoom as d1JoinRoom,
  startRoom as d1StartRoom,
  changeRoomGameType as d1ChangeRoomGameType,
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
import { getChessValidMoves, checkConnect4Win, getChessTurnColor, makeChessMoveFromIndices, isChessGameOver, getChessWinner, getChessEndReason } from "../games/Chess/ChessLogic";
import type { ShogiMovePayload } from "../games/Shogi/ShogiLogic";
import { getCheckersValidMoves } from "../games/Checkers/CheckersLogic";
import { hasAnyGoLegalMove, calculateGoWinnerAndScore } from '../games/Go/GoLogic';
import { generateWordGrid } from '../games/WordFinder/WordFinderLogic';

export { generateWordGrid };

const ROOMS_COLLECTION = 'rooms';

/** Polling interval for room sync (D1 v1 has no realtime subscription). */
// v1.4.23: 1500 -> 1000 so opponent moves land sooner; own moves
// apply instantly via the nj-room-state event (d1Client api()).
export const POLL_INTERVAL_MS = 1000;

function logRoomError(error: unknown, context: string): void {
  console.error(`[network] ${context}:`, error);
}

// Load the current room state + version from the Worker.
async function loadRoomState(roomId: string): Promise<{ state: GameState; version: number }> {
  const { room, version } = await fetchRoom(roomId);
  if (!room || !room.state) throw new Error("room not found");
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
  snakeRollAfterSix: boolean = false,
  // v1.4.5: bot difficulty for a solo/bot room. Optional trailing arg so
  // existing callers are untouched; omitted means the server default.
  botDifficulty?: import('../types').BotDifficulty,
  // v1.4.25: Go board size (9 or 19); omitted means the server default (9).
  goBoardSize?: 9 | 19,
  // Ranked vs casual; omitted means casual. Ranked forces fee 0.
  matchMode?: import('../types').MatchMode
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
    let hostExp = me?.exp ?? 0;

    // Saved profile country + photo first: the session user is cached
    // from login and may lack them, so rooms fell back to detectCountry()
    // (navigator.language — en-US on Kotaro's iPad, hence America even
    // after he picked Japan, 2026-12-11) and to an empty photoURL, so
    // game-screen avatars showed initials instead of the photo (v1.3.12).
    // If the session has either missing, read the fresh public profile.
    let pCountryFlag = me?.countryFlag ?? '';
    let pCountryName = me?.countryName ?? '';
    let pPhotoURL = me?.photoURL ?? '';
    if ((!pCountryFlag || !pPhotoURL) && me?.uid) {
      const full = await getUserProfile(me.uid).catch(() => null);
      if (!pCountryFlag) {
        pCountryFlag = full?.countryFlag ?? '';
        pCountryName = full?.countryName ?? '';
      }
      if (!pPhotoURL) pPhotoURL = full?.photoURL ?? '';
    }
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
    const created = await d1CreateRoom(gameType, matchMode === 'ranked' ? 0 : entryFee, {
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
      ...(botDifficulty ? { botDifficulty } : {}),
      ...(goBoardSize ? { goBoardSize } : {}),
      ...(matchMode ? { matchMode } : {}),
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
    let joinerExp = me?.exp ?? 0;
    // Saved profile country + photo first (same as createRoom — see there).
    let pCountryFlag = me?.countryFlag ?? '';
    let pCountryName = me?.countryName ?? '';
    let pPhotoURL = me?.photoURL ?? '';
    if ((!pCountryFlag || !pPhotoURL) && me?.uid) {
      const full = await getUserProfile(me.uid).catch(() => null);
      if (!pCountryFlag) {
        pCountryFlag = full?.countryFlag ?? '';
        pCountryName = full?.countryName ?? '';
      }
      if (!pPhotoURL) pPhotoURL = full?.photoURL ?? '';
    }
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
    // v1.4.26: rethrow so the caller can show WHY the start failed
    // (e.g. a player cannot pay the rematch entry fee — the server
    // 402 names them). Swallowing it left the host staring at a
    // waiting room with no explanation.
    throw error;
  }
}

// Effective Ludo kill flag: validator-owned `ludoHasKilled[c]` wins when
// present; pre-v1.2.25 rooms (and the legacy client field) fall back to
// `players[c].hasKilled`.
export function getLudoHasKilled(state: GameState, color: Color): boolean {
  return state.ludoHasKilled?.[color] ?? state.players?.[color]?.hasKilled ?? false;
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
    const hasKilled = color ? getLudoHasKilled(state!, color) : false;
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
// Pass turn manually on no move or consecutive sixes (after visual rolling is over)
export async function passTurn(roomId: string, color: Color): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/tokenDice.ts): the Worker
    // rejects the pass unless the player has no possible move or has
    // rolled three consecutive sixes.
    await d1SendMove(roomId, roomVersion, { pass: true });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
  }
}
// Move token
  // Move token
  export async function moveToken(
    roomId: string,
    color: Color,
    tokenId: number
  ): Promise<void> {
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/ludo.ts, snakes.ts):
    // token movement, kills, snakes/ladders, extra turns, 3-sixes
    // forfeit and win detection all run on the Worker against the
    // server-rolled dice. The client only names the token.
    await d1SendMove(roomId, roomVersion, { tokenId });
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
    // The Worker may reject the reset (e.g. a version race); the error
    // must reach the caller (handleRestart -> setError) instead of
    // being swallowed here, or PLAY AGAIN silently does nothing.
    await patchRoom(roomId, {
      status: 'waiting',
      players,
      lastAction: 'Waiting for host to start the next match.',
      updatedAt: Date.now()
    });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}`);
    throw error;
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
        // No possible moves: pass via /move (validated server-side).
        await passTurn(roomId, currentColor);
      }
      return;
    }

    const tokens = state.tokens[currentColor];
    const dice = state.diceValue;
    let tokenIdToMove: number | null = null;

    // 1. SCAN FOR OUTSIDE COINS FIRST (position >= 0)
    const hasKilled = getLudoHasKilled(state, currentColor);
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
      // If none can move, pass the turn via /move (validated server-side).
      await passTurn(roomId, currentColor);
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

    // Roll server-side: POST /api/rooms/:id/dice (Worker, crypto dice).
    // The Worker tracks consecutiveSixes; a third consecutive 6
    // forfeits the turn (see games/tokenDice.ts) — the client must not
    // decide that itself.
    await rollDice(roomId, currentColor);

    const { state: afterRoll, version: rollVersion } = await loadRoomState(roomId);
    if (afterRoll.turn !== currentColor || afterRoll.status !== 'playing' || afterRoll.winner) return;

    // Three consecutive sixes: the server-rolled dice left
    // consecutiveSixes >= 3, so token moves are rejected and only a
    // pass is legal (see games/tokenDice.ts). Pass via /move.
    if ((afterRoll.consecutiveSixes || 0) >= 3) {
      await passTurn(roomId, currentColor);
      return;
    }

    const tokens = afterRoll.tokens[currentColor];
    const diceVal = afterRoll.diceValue;
    const canMove = hasPossibleMoves(tokens, diceVal, afterRoll, currentColor);

    if (!canMove) {
      // No possible moves: pass via /move (validated server-side).
      await passTurn(roomId, currentColor);
      return;
    }

    // Find a token to move, prioritizing outside coins (>= 0)
    let tokenIdToMove: number | null = null;
    const hasKilled = getLudoHasKilled(afterRoll, currentColor);
    const isLooping = !!(afterRoll.requireKillToEnterHome && !hasKilled);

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
      const canOpen = afterRoll.requireSixToOpen ? (diceVal === 6) : (diceVal === 6 || diceVal === 1);
      for (let i = 0; i < 4; i++) {
        const step = tokens[i];
        if (step === -1 && canOpen) {
          tokenIdToMove = i;
          break;
        }
      }
    }

    if (tokenIdToMove !== null) {
      // The dice is already visible (rolled above); move via /move.
      await moveToken(roomId, currentColor, tokenIdToMove);
    } else {
      // Safety turn skip: no token matched (should not happen when
      // hasPossibleMoves returned true) — pass via /move.
      await passTurn(roomId, currentColor);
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
  "AlphaBot",
  "NexusAI",
  "NovaBot",
  "VortexAI",
  "CyberBot",
  "PixelBot",
  "EchoAI",
  "ShadowBot",
  "QuantumAI",
  "TitanBot",
];

export async function addBotToRoom(roomId: string, targetColor?: Color): Promise<{ error?: string; success?: boolean }> {
  if (!roomId) return { error: "Room ID is required." };
  try {
    const { state, version: roomVersion } = await loadRoomState(roomId);
    if (state.status !== 'waiting') return { error: "Cannot add bot once game has started." };
    if ((state.entryFee || 0) > 0) return { error: "Cannot add bot to a room with an entry fee." };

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
  callback: (state: GameState | null, version?: number) => void,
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
      callback(room.state as GameState, version);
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
export async function sendReaction(roomId: string, color: Color, senderColor: Color, stickerId: string, emoji: string, imageUrl?: string, timestamp?: number) {
  try {
    await patchRoom(roomId, {
      [`reactions.${color}`]: {
        stickerId,
        emoji,
        senderColor,
        // Caller-supplied so the sender's optimistic display and the
        // polled echo carry the same timestamp (the dedup key).
        timestamp: timestamp ?? Date.now(),
        ...(imageUrl ? { imageUrl } : {}),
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
        photoURL: m.senderPhotoURL ?? "",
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

export async function makeShogiMove(roomId: string, color: Color, move: ShogiMovePayload): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    const shogiSfen = state.shogiSfen;
    if (!shogiSfen) return;
    // Validated server-side with shogi.js (worker/src/games/shogi.ts).
    // Board move: { from: '7g', to: '7f', promote?: true } (USI squares).
    // Drop: { drop: 'P' | 'L' | 'N' | 'S' | 'G' | 'B' | 'R', to: '5e' }.
    await d1SendMove(roomId, version, { ...move });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/shogi-move`);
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

    // Validated server-side (worker/src/games/memory.ts): /move only.
    // A flip while a mismatched pair is pending is rejected server-side;
    // the board UI already prevents it (MemoryBoard.tsx isClickable).
    const { room } = await d1SendMove(roomId, roomVersion, { idx });
    const newState = room.state as GameState | undefined;
    const flipped = newState?.memoryFlipped || [];

    // Mismatch: the server leaves both cards flipped and keeps the turn
    // for a 1.2s reveal window — resolve it after the window, exactly as
    // the old delayed commit did (now via /move as { resolve: true }).
    if (newState?.status === 'playing' && !newState.winner && flipped.length === 2) {
      setTimeout(async () => {
        try {
          const { state: freshState, version: freshVersion } = await loadRoomState(roomId);
          if (freshState.status !== 'playing' || freshState.winner) return;
          if ((freshState.memoryFlipped || []).length !== 2) return;
          await d1SendMove(roomId, freshVersion, { resolve: true });
        } catch (e) {}
      }, 1200);
    }
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/memory-move`);
  }
}
export async function makeBingoMove(roomId: string, color: Color, numberPicked: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/bingo.ts): /move only.
    await d1SendMove(roomId, version, { num: numberPicked });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/bingo-move`);
  }
}
export async function makeDotsMove(roomId: string, color: Color, isHorizontal: boolean, idx: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/dots.ts): /move only.
    await d1SendMove(roomId, version, { isHorizontal, idx });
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

    // Word Finder / Find Number are turnless race games: there is no
    // turn to pass. (Validated server-side, worker/src/games/word.ts
    // and worker/src/games/find.ts.)
    if (state.gameType === 'word' || state.gameType === 'find') return;

    let nextT = getNextTurn(currentColor, state.players, state.winners || []);
    // Shogi is a 2-player game like chess/checkers: the turn just alternates
    // between the two seated colors (bottom = sente, top = gote).
    if (state.gameType === 'chess' || state.gameType === 'checkers' || state.gameType === 'shogi') {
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
export function getGoNeighbors(idx: number, size: number = 9): number[] {
  const r = Math.floor(idx / size);
  const c = idx % size;
  const neighbors: number[] = [];
  if (r > 0) neighbors.push((r - 1) * size + c);
  if (r < size - 1) neighbors.push((r + 1) * size + c);
  if (c > 0) neighbors.push(r * size + (c - 1));
  if (c < size - 1) neighbors.push(r * size + (c + 1));
  return neighbors;
}

/** v1.4.25: board size derived from the board array (81 -> 9, 361 -> 19). */
export function goBoardSizeOf(board: (Color | null)[]): number {
  return Math.round(Math.sqrt(board.length)) || 9;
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
    const neighbors = getGoNeighbors(curr, goBoardSizeOf(board));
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
  
  const neighbors = getGoNeighbors(idx, goBoardSizeOf(board));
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
    const { state, version } = await loadRoomState(roomId);
    if (state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/word.ts): /move only.
    await d1SendMove(roomId, version, { word, cells: cellIndices });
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
    const { state, version } = await loadRoomState(roomId);
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/quoridor.ts): /move only.
    const payload = action.type === 'wall'
      ? { type: 'wall' as const, wallDir: action.wallDir, wallX: action.wallX, wallY: action.wallY }
      : { type: 'move' as const, position: action.position };
    await d1SendMove(roomId, version, payload);
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/quoridor-move`);
  }
}
export async function makeFindMove(roomId: string, color: Color, numberPicked: number): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.status !== 'playing' || state.winner) return;
    // Validated server-side (worker/src/games/find.ts): /move only.
    // The next number is drawn server-side (crypto.getRandomValues);
    // the client must never choose it.
    await d1SendMove(roomId, version, { num: numberPicked });
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/find-move`);
  }
}

// Change the game type of a waiting room (host only; Worker rebuilds the
// waiting state, roster preserved). Throws on failure so the caller can
// show the error toast.
export async function changeRoomGameType(roomId: string, newGameType: import('../types').GameType): Promise<void> {
  await d1ChangeRoomGameType(roomId, newGameType);
}

// Make a move in SOS
// Mahjong hanchan move (discard/tsumo/kan/kyuushu/claim/nextRound).
// Validated server-side (worker/src/games/mahjong.ts): /move only.
// Unlike turn-based games, claim and nextRound moves come from seats
// other than state.turn, so no client-side turn guard here — the
// server checks phase/seat against myOptions.
export async function makeMahjongMove(
  roomId: string,
  move: import('../games/Mahjong/MahjongLogic').MahjongMovePayload,
): Promise<void> {
  try {
    const { state, version } = await loadRoomState(roomId);
    if (state.status !== 'playing') return;
    await d1SendMove(roomId, version, move);
  } catch (error) {
    logRoomError(error, `rooms/${roomId}/mahjong-move`);
  }
}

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
