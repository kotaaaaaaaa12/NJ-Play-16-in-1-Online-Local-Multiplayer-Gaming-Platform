import { 
  runTransaction, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  onSnapshot,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  where,
  deleteDoc,
  getDocs
} from './localClient';
import { db, ensureSignedIn, OperationType, handleFirestoreError, getVictoryChaseRewards } from './firebase';
import { safeStorage } from './storage';
import { trackFirestoreRead, trackFirestoreWrite, trackFirestoreDelete, trackQuotaError } from './quotaTracker';
import { detectCountry } from '../utils/gameUtils';
import { Color, Player, GameState, ChatMessage } from '../types';
import { isSafeCell, playerPaths, getTokenCoordinate } from "../games/Ludo/LudoLogic";
import { getChessValidMoves, checkConnect4Win, getChessTurnColor, makeChessMoveFromIndices, isChessGameOver, getChessWinner, getChessEndReason } from "../games/Chess/ChessLogic";
import { getCheckersValidMoves } from "../games/Checkers/CheckersLogic";
import { hasAnyGoLegalMove, calculateGoWinnerAndScore } from '../games/Go/GoLogic';
import { generateWordGrid, generateRandomAnimalWords, calculateWordFinderWinner, isValidWordLine } from '../games/WordFinder/WordFinderLogic';

const ROOMS_COLLECTION = 'rooms';

export { generateWordGrid };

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

// Helper to update player statistics and daily quests progress on match end
export async function updatePlatformUserStats(
  userId: string, 
  gameType: string, 
  isWinner: boolean, 
  players: Record<string, any>
) {
  try {
    const uRef = doc(db, 'users', userId);
    const uSnap = await getDoc(uRef);
    if (uSnap.exists()) {
      const uData = uSnap.data();
      const curGames = uData.gamesPlayed ?? 0;
      const curWins = uData.wins ?? 0;
      const curExp = uData.exp ?? 0;
      
      const expGain = isWinner ? 80 : 30;

      // Check if it's a friend match
      let isFriendMatch = false;
      const participantKeys = Object.keys(players);
      for (const key of participantKeys) {
        const otherP = players[key];
        if (otherP && otherP.id && otherP.id !== userId) {
          const friendSnap = await getDoc(doc(db, 'users', userId, 'friends', otherP.id));
          if (friendSnap.exists()) {
            isFriendMatch = true;
            break;
          }
        }
      }

      // Daily Reset Check
      const d = new Date();
      const getTodayStr = () => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const todayStr = getTodayStr();
      const needsDailyReset = (uData.lastQuestResetDay ?? '') !== todayStr;

      let gamesPlayedToday = needsDailyReset ? 0 : (uData.gamesPlayedToday ?? 0);
      let winsToday = needsDailyReset ? 0 : (uData.winsToday ?? 0);
      let friendGamesToday = needsDailyReset ? 0 : (uData.friendGamesToday ?? 0);
      let gamesPlayedTodayGames = needsDailyReset ? [] : (uData.gamesPlayedTodayGames ?? []);
      let specialActionToday = needsDailyReset ? false : (uData.specialActionToday ?? false);
      let unlockedAchievements = needsDailyReset 
        ? (uData.unlockedAchievements || uData.claimedAchievements || []).filter((id: string) => !id.startsWith('daily_'))
        : (uData.unlockedAchievements || uData.claimedAchievements || []);

      // Increment values
      gamesPlayedToday += 1;
      if (!gamesPlayedTodayGames.includes(gameType)) {
        gamesPlayedTodayGames.push(gameType);
      }
      if (isWinner) {
        winsToday += 1;
      }
      if (isFriendMatch) {
        friendGamesToday += 1;
      }
      // Any game completion is a special action / skill master today
      specialActionToday = true;

      // Streaks
      let currentWinStreak = uData.currentWinStreak ?? 0;
      let maxWinStreak = uData.maxWinStreak ?? 0;
      if (isWinner) {
        currentWinStreak += 1;
        if (currentWinStreak > maxWinStreak) {
          maxWinStreak = currentWinStreak;
        }
      } else {
        currentWinStreak = 0;
      }

      // Lifetime counters
      const totalMatches = (uData.totalMatches ?? curGames) + 1;
      const totalWins = (uData.totalWins ?? curWins) + (isWinner ? 1 : 0);
      const friendGamesPlayed = (uData.friendGamesPlayed ?? 0) + (isFriendMatch ? 1 : 0);

      const updatePayload = {
        gamesPlayed: curGames + 1,
        wins: isWinner ? curWins + 1 : curWins,
        losses: !isWinner ? (uData.losses ?? 0) + 1 : (uData.losses ?? 0),
        exp: curExp + expGain,

        // Quests and stats fields
        gamesPlayedToday,
        winsToday,
        friendGamesToday,
        gamesPlayedTodayGames,
        specialActionToday,
        lastQuestResetDay: todayStr,
        unlockedAchievements,

        currentWinStreak,
        maxWinStreak,
        totalMatches,
        totalWins,
        friendGamesPlayed
      };

      await setDoc(uRef, updatePayload, { merge: true });
    }
  } catch (err) {
    console.error(`Error updating platform user stats for ${userId}:`, err);
  }
}

// Authoritative Victory Chase & Match Rewards Processor
export async function processMatchRewards(
  roomId: string,
  state: GameState
): Promise<void> {
  if (!roomId || !state) return;
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);

  try {
    let shouldProcess = false;
    await runTransaction(db, async (transaction) => {
      const roomSnap = await transaction.get(roomRef);
      if (!roomSnap.exists()) return;
      const roomData = roomSnap.data();
      if (roomData.rewardsProcessed) {
        return;
      }
      shouldProcess = true;
      transaction.update(roomRef, {
        rewardsProcessed: true,
        updatedAt: Date.now()
      });
    });

    if (!shouldProcess) {
      return;
    }
  } catch (e) {
    console.warn("processMatchRewards transaction check:", e);
  }

  const entryFee = state.entryFee !== undefined ? state.entryFee : 500;
  const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(
    (c) => state.players && state.players[c] !== null
  );
  const totalPlayersCount = joinedColors.length;

  const matchWinners =
    state.winners && state.winners.length > 0
      ? [...state.winners]
      : state.winner
      ? [state.winner]
      : [];

  joinedColors.forEach((c) => {
    if (!matchWinners.includes(c)) {
      matchWinners.push(c);
    }
  });

  const isDraw = Boolean(
    state.isDraw ||
      (state.status === 'finished' &&
        !state.winner &&
        (!state.winners || state.winners.length === 0))
  );

  for (let rankIdx = 0; rankIdx < matchWinners.length; rankIdx++) {
    const color = matchWinners[rankIdx];
    const player = state.players ? state.players[color] : null;
    if (!player) continue;

    const userId = player.id || player.uid;
    if (!userId || userId.startsWith('guest_') || userId.startsWith('bot_')) {
      continue;
    }

    const rewards = getVictoryChaseRewards(
      totalPlayersCount,
      rankIdx,
      entryFee,
      isDraw
    );
    const isWinner = rankIdx === 0 && !isDraw;

    try {
      const userRef = doc(db, 'users', userId);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const uData = userSnap.data();

        const curCoins = uData.coins ?? 500;
        const curExp = uData.exp ?? 0;
        const curGames = uData.gamesPlayed ?? 0;
        const curWins = uData.wins ?? 0;
        const curLosses = uData.losses ?? 0;

        const newCoins = Math.max(0, curCoins + rewards.coins);
        const newExp = curExp + rewards.exp;
        const newLevel = Math.floor(newExp / 100) + 1;

        const newGamesPlayed = curGames + 1;
        const newWins = curWins + (isWinner ? 1 : 0);
        const newLosses = curLosses + (!isWinner && !isDraw ? 1 : 0);

        // Victory Chase statistics
        const vcGamesPlayed = (uData.vcGamesPlayed || 0) + 1;
        const vcWins = (uData.vcWins || 0) + (isWinner ? 1 : 0);
        const vcFirstPlace = (uData.vcFirstPlace || 0) + (rankIdx === 0 && !isDraw ? 1 : 0);
        const vcSecondPlace = (uData.vcSecondPlace || 0) + (rankIdx === 1 && !isDraw ? 1 : 0);
        const vcThirdPlace = (uData.vcThirdPlace || 0) + (rankIdx === 2 && !isDraw ? 1 : 0);

        // Daily Quest resets check
        const d = new Date();
        const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const needsDailyReset = (uData.lastQuestResetDay ?? '') !== todayStr;

        let gamesPlayedToday = needsDailyReset ? 0 : (uData.gamesPlayedToday ?? 0);
        let winsToday = needsDailyReset ? 0 : (uData.winsToday ?? 0);
        let gamesPlayedTodayGames = needsDailyReset ? [] : (uData.gamesPlayedTodayGames ?? []);

        gamesPlayedToday += 1;
        const gameType = state.gameType || 'ludo';
        if (!gamesPlayedTodayGames.includes(gameType)) {
          gamesPlayedTodayGames.push(gameType);
        }
        if (isWinner) winsToday += 1;

        // Streaks
        let currentWinStreak = uData.currentWinStreak ?? 0;
        let maxWinStreak = uData.maxWinStreak ?? 0;
        if (isWinner) {
          currentWinStreak += 1;
          if (currentWinStreak > maxWinStreak) maxWinStreak = currentWinStreak;
        } else if (!isDraw) {
          currentWinStreak = 0;
        }

        await setDoc(
          userRef,
          {
            coins: newCoins,
            exp: newExp,
            level: newLevel,
            gamesPlayed: newGamesPlayed,
            wins: newWins,
            losses: newLosses,
            totalMatches: (uData.totalMatches ?? curGames) + 1,
            totalWins: (uData.totalWins ?? curWins) + (isWinner ? 1 : 0),
            vcGamesPlayed,
            vcWins,
            vcFirstPlace,
            vcSecondPlace,
            vcThirdPlace,
            gamesPlayedToday,
            winsToday,
            gamesPlayedTodayGames,
            lastQuestResetDay: todayStr,
            currentWinStreak,
            maxWinStreak,
            updatedAt: Date.now()
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.error(`Failed updating rewards for user ${userId}:`, err);
    }
  }

  // Save completed match history record
  try {
    const matchId = 'match_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    const winnerPlayer = matchWinners[0] ? state.players[matchWinners[0]] : null;
    const winnerName = isDraw ? 'Draw' : (winnerPlayer?.name || 'Winner');

    await setDoc(doc(db, 'rooms_histories', matchId), {
      roomId,
      winnerName,
      entryFee,
      totalPlayersCount,
      isDraw,
      rankings: matchWinners.map((c) => state.players[c]?.name || c),
      timestamp: Date.now()
    });
  } catch (err) {
    console.error('Log match history error:', err);
  }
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
    const userRef = doc(db, 'users', hostId);
    let myCoins = 500;
    let hostGamesPlayed = 0;
    // Fetch skins
    const defaultDiceSkin = safeStorage.getItem('diceSkinSelected') || 'classic';
    const defaultCoinSkin = safeStorage.getItem('coinSkinSelected') || 'classic';
    let pDiceSkin = defaultDiceSkin;
    let pCoinSkin = defaultCoinSkin;
    let pPhotoURL = '';
    let hostExp = 0;

    let pCountryFlag = '';
    let pCountryName = '';

    try {
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        myCoins = userSnap.data().coins ?? 500;
        hostGamesPlayed = userSnap.data().gamesPlayed ?? 0;
        hostExp = userSnap.data().exp ?? 0;
        if (userSnap.data().diceSkin) pDiceSkin = userSnap.data().diceSkin;
        if (userSnap.data().coinSkin) pCoinSkin = userSnap.data().coinSkin;
        if (userSnap.data().photoURL) pPhotoURL = userSnap.data().photoURL;
        pCountryFlag = userSnap.data().countryFlag || '';
        pCountryName = userSnap.data().countryName || '';
      }
    } catch (e) {
      console.warn("Could not fetch host user record, proceeding with default stats:", e);
    }

    if (!pCountryFlag) {
      const detected = detectCountry();
      pCountryFlag = detected.flag;
      pCountryName = detected.name;
    }
    
    if (myCoins < entryFee) {
      throw new Error(`Insufficient NJ Money. You need ${entryFee} NJ Money to create this room, but you only have ${myCoins} NJ Money.`);
    }

    // Deduct entry fee immediately (unrefundable)
    try {
      await setDoc(userRef, { coins: Math.max(0, myCoins - entryFee) }, { merge: true });
    } catch (e) {
      console.warn("Could not update host coins in user record:", e);
    }

    const roomId = generateRoomCode();
    
    const initialPlayers: Record<Color, Player | null> = {
      red: null,
      green: null,
      yellow: null,
      blue: null,
      };
    initialPlayers[hostColor] = { 
      id: hostId, 
      name: hostName, 
      color: hostColor, 
      isHost: true, 
      gamesPlayed: hostGamesPlayed, 
      diceSkin: pDiceSkin, 
      coinSkin: pCoinSkin,
      hasKilled: false,
      photoURL: pPhotoURL,
      exp: hostExp,
      countryFlag: pCountryFlag,
      countryName: pCountryName
    };

    const initialTokenState = gameType === 'snakes' ? [1, -1, -1, -1] : (oneCoinOutside ? [0, -1, -1, -1] : [-1, -1, -1, -1]);
    const initialTokens: Record<Color, number[]> = {
      red: hostColor === 'red' ? [...initialTokenState] : [-1, -1, -1, -1],
      green: hostColor === 'green' ? [...initialTokenState] : [-1, -1, -1, -1],
      yellow: hostColor === 'yellow' ? [...initialTokenState] : [-1, -1, -1, -1],
      blue: hostColor === 'blue' ? [...initialTokenState] : [-1, -1, -1, -1],
    };

    const state: GameState = {
      roomId,
      inviteCode: roomId,
      status: 'waiting',
      players: initialPlayers,
      turn: hostColor,
      diceValue: 1,
      hasRolled: false,
      tokens: initialTokens,
      winner: null,
      lastAction: `${hostName} created room "${roomName}" with entry fee of ${entryFee} NJ Money!`,
      updatedAt: Date.now(),
      roomName,
      entryFee,
      requireSixToOpen,
      doubleTokenSafeBlock,
      requireKillToEnterHome,
      oneCoinOutside,
      gameType,
      snakeRollAfterSix,
    };

    if (gameType === 'xox') {
      state.xoxBoard = Array(9).fill(null);
      state.xoxScores = { x: 0, o: 0, draws: 0 };
    } else if (gameType === 'connect4') {
      state.connect4Board = Array(42).fill(null);
    } else if (gameType === 'chess') {
      state.chessBoard = Array(64).fill(null);
    } else if (gameType === 'checkers') {
      const bottomColor = hostColor;
      const topColor = hostColor === 'blue' ? 'red' : 'blue';
      const initialCheckersBoard = Array(64).fill(null);
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 === 1) {
            if (r < 3) {
              initialCheckersBoard[r * 8 + c] = topColor + '_p';
            } else if (r > 4) {
              initialCheckersBoard[r * 8 + c] = bottomColor + '_p';
            }
          }
        }
      }
      state.checkersBoard = initialCheckersBoard;
    } else if (gameType === 'reversi') {
      const b = Array(64).fill(null);
      b[27] = 'red'; b[28] = 'blue'; b[35] = 'blue'; b[36] = 'red';
      state.reversiBoard = b;
    } else if (gameType === 'gomoku') {
      state.gomokuBoard = Array(225).fill(null);
    } else if (gameType === 'memory') {
      const cards = [];
      for (let i = 0; i < 18; i++) { cards.push(i, i); }
      // Fisher-Yates shuffle
      for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      state.memoryCards = cards;
      state.memoryRevealed = Array(36).fill(false);
      state.memoryFlipped = [];
      state.memoryScores = { red: 0, green: 0, yellow: 0, blue: 0 };
    } else if (gameType === 'dots') {
      state.dotsHorizontal = Array(30).fill(null);
      state.dotsVertical = Array(30).fill(null);
      state.dotsBoxes = Array(25).fill(null);
      state.dotsScores = { red: 0, green: 0, yellow: 0, blue: 0 };
    } else if (gameType === 'bingo') {
      const generateBingoCard = () => {
        const nums = Array.from({ length: 100 }, (_, i) => i + 1);
        for (let i = nums.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [nums[i], nums[j]] = [nums[j], nums[i]];
        }
        return nums;
      };
      state.bingoCards = {
        [hostColor]: generateBingoCard()
      };
      state.bingoDrawn = [];
      state.hasRolled = false;
    } else if (gameType === 'sos') {
      state.sosBoard = Array(100).fill(null);
      state.sosScores = { red: 0, green: 0, yellow: 0, blue: 0 };
      state.sosLines = [];
    }
    await setDoc(doc(db, ROOMS_COLLECTION, roomId), state);
    return roomId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient Coins')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `rooms/NEW`);
    return '';
  }
}

// Update board theme for a room
export async function setBoardThemeInDb(roomId: string, theme: string): Promise<void> {
  try {
    await updateDoc(doc(db, ROOMS_COLLECTION, roomId), {
      boardTheme: theme,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/boardTheme`);
  }
}

// Join an existing room
export async function joinRoom(
  roomIdOrInvite: string, 
  playerName: string, 
  preferredColor?: Color
): Promise<{ color: Color | null; error?: string; roomId?: string }> {
  const upperRoomId = (roomIdOrInvite || '').toUpperCase().trim();
  let roomRef = doc(db, ROOMS_COLLECTION, upperRoomId);
  let resolvedRoomId = upperRoomId;
  
  try {
    const userId = await ensureSignedIn();
    let docSnap = await getDoc(roomRef);
    
    if (!docSnap.exists()) {
      // Query by inviteCode
      const q = query(collection(db, ROOMS_COLLECTION), where("inviteCode", "==", upperRoomId));
      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
        return { color: null, error: 'Room does not exist' };
      }
      docSnap = querySnapshot.docs[0];
      roomRef = docSnap.ref;
      resolvedRoomId = docSnap.id;
    }

    const state = docSnap.data() as GameState;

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
        await updateDoc(roomRef, {
          players: updatedPlayers,
          lastAction: `${playerName} returned to the game!`,
          updatedAt: Date.now()
        });
      }
      return { color: existingColor, roomId: resolvedRoomId };
    }

    if (state.status !== 'waiting') {
      return { color: null, error: 'Game has already started' };
    }

    // Verify coins for new joining player
    const entryFee = state.entryFee || 0;
    let joinerGamesPlayed = 0;
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);
    let myCoins = 500;
    
    const defaultDiceSkin = safeStorage.getItem('diceSkinSelected') || 'classic';
    const defaultCoinSkin = safeStorage.getItem('coinSkinSelected') || 'classic';
    let pDiceSkin = defaultDiceSkin;
    let pCoinSkin = defaultCoinSkin;
    let pPhotoURL = '';
    let joinerExp = 0;
    let pCountryFlag = '';
    let pCountryName = '';

    if (userSnap.exists()) {
      myCoins = userSnap.data().coins ?? 500;
      joinerGamesPlayed = userSnap.data().gamesPlayed ?? 0;
      joinerExp = userSnap.data().exp ?? 0;
      if (userSnap.data().diceSkin) pDiceSkin = userSnap.data().diceSkin;
      if (userSnap.data().coinSkin) pCoinSkin = userSnap.data().coinSkin;
      if (userSnap.data().photoURL) pPhotoURL = userSnap.data().photoURL;
      pCountryFlag = userSnap.data().countryFlag || '';
      pCountryName = userSnap.data().countryName || '';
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

      // Deduct entry fee immediately (unrefundable)
      await setDoc(userRef, { coins: myCoins - entryFee }, { merge: true });
    }

    // Assign color
    let assignedColor: Color | null = null;
    
    if (preferredColor && !state.players[preferredColor]) {
      assignedColor = preferredColor;
    } else {
      // Find first empty slot
      const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
      for (const col of colorsOrder) {
        if (!state.players[col]) {
          assignedColor = col;
          break;
        }
      }
    }

    if (!assignedColor) {
      return { color: null, error: 'Room is full (4 players maximum)' };
    }

    // Add player to state
    const updatedPlayers = { ...state.players };
    updatedPlayers[assignedColor] = {
      id: userId,
      name: playerName,
      color: assignedColor,
      isHost: false,
      gamesPlayed: joinerGamesPlayed,
      diceSkin: pDiceSkin,
      coinSkin: pCoinSkin,
      hasKilled: false,
      photoURL: pPhotoURL,
      exp: joinerExp,
      countryFlag: pCountryFlag,
      countryName: pCountryName
    };

    const updatedTokens = { ...state.tokens };
    if (state.gameType === 'snakes') {
      updatedTokens[assignedColor] = [-1, -1, -1, -1];
    } else if (state.oneCoinOutside) {
      updatedTokens[assignedColor] = [0, -1, -1, -1];
    } else {
      updatedTokens[assignedColor] = [-1, -1, -1, -1];
    }

    await updateDoc(roomRef, {
      players: updatedPlayers,
      tokens: updatedTokens,
      lastAction: `${playerName} joined as ${assignedColor.toUpperCase()}!`,
      updatedAt: Date.now()
    });

    return { color: assignedColor, roomId: resolvedRoomId };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${resolvedRoomId}`);
    return { color: null, error: 'Failed to join room' };
  }
}

// Start game (can only be triggered by host)
export async function startGame(roomId: string): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    const state = docSnap.data() as GameState;

    const gameType = state.gameType || 'ludo';
    const initialTokenState = gameType === 'snakes' ? [1, -1, -1, -1] : (state.oneCoinOutside ? [0, -1, -1, -1] : [-1, -1, -1, -1]);
    const initialTokens: Record<Color, number[]> = {
      red: state.players.red ? [...initialTokenState] : [-1, -1, -1, -1],
      green: state.players.green ? [...initialTokenState] : [-1, -1, -1, -1],
      yellow: state.players.yellow ? [...initialTokenState] : [-1, -1, -1, -1],
      blue: state.players.blue ? [...initialTokenState] : [-1, -1, -1, -1],
    };

    let startingTurn: Color = 'red';
    const players = { ...state.players };

    Object.keys(players).forEach((key) => {
      const p = players[key as Color];
      if (p) {
        players[key as Color] = {
          ...p,
          isLeft: false, // reset left state so they remain active participants on restart
          hasKilled: false
        };
        if (p.isHost) {
          startingTurn = key as Color;
        }
      }
    });

    const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => players[c] !== null);
    const bottomColor = activeColors[0] || 'red';
    const topColor = activeColors[1] || 'blue';

    // Randomize first turn for all games to ensure fair play
    if (activeColors.length > 0) {
      const randomIndex = Math.floor(Math.random() * activeColors.length);
      startingTurn = activeColors[randomIndex];
      if (gameType === 'chess' || gameType === 'checkers') {
        startingTurn = bottomColor; // Bottom Color always goes first
      }
    }


    const isXox = gameType === 'xox';
    const isChess = gameType === 'chess';
    const isConnect4 = gameType === 'connect4';
    const isCheckers = gameType === 'checkers';
    const isReversi = gameType === 'reversi';
    const isGomoku = gameType === 'gomoku';
    const isMemory = gameType === 'memory';
    const isDots = gameType === 'dots';
    const isGo = gameType === 'go';
    const isWord = gameType === 'word';
    const isQuoridor = gameType === 'quoridor';


    let lastAction = '';
    if (isXox) lastAction = 'The Tic-Tac-Toe game has started!';
    else if (isChess) lastAction = 'The Chess game has started!';
    else if (isConnect4) lastAction = 'The Connect 4 game has started!';
    else if (isCheckers) lastAction = 'The Checkers game has started!';
    else if (isReversi) lastAction = 'The Reversi game has started!';
    else if (isGomoku) lastAction = 'The Gomoku game has started!';
    else if (isMemory) lastAction = 'The Memory Match game has started!';
    else if (isDots) lastAction = 'The Dots & Boxes game has started!';
    else if (isGo) lastAction = 'The Go game has started!';
    else if (isWord) lastAction = 'The Word Finder game has started!';
    else if (isQuoridor) lastAction = 'The Quoridor game has started!';
    else if (gameType === 'snakes') lastAction = 'The Snakes & Ladders game has started!';
    else if (gameType === 'find') lastAction = 'The Find Number game has started!';
    else lastAction = 'The Ludo game has started!';

    let initialChessFen: string | undefined = undefined;
    if (isChess) {
      initialChessFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }


    const initialCheckersBoard = Array(64).fill(null);
    if (isCheckers) {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 === 1) {
            if (r < 3) {
              initialCheckersBoard[r * 8 + c] = topColor + '_p';
            } else if (r > 4) {
              initialCheckersBoard[r * 8 + c] = bottomColor + '_p';
            }
          }
        }
      }
    }
    
    let reversiBoard = undefined;
    if (isReversi) {
      reversiBoard = Array(64).fill(null);
      reversiBoard[27] = bottomColor; reversiBoard[28] = topColor; reversiBoard[35] = topColor; reversiBoard[36] = bottomColor;
    }
    
    const memoryCards = [];
    if (isMemory) {
      for (let i = 0; i < 18; i++) { memoryCards.push(i, i); }
      for (let i = memoryCards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [memoryCards[i], memoryCards[j]] = [memoryCards[j], memoryCards[i]];
      }
    }

    const initialWordList = isWord ? generateRandomAnimalWords() : [];


    await updateDoc(roomRef, {
      status: 'playing',
      turn: startingTurn,
      diceValue: 1,
      hasRolled: false,
      adminForcedValue: null,
      tokens: initialTokens,
      players,
      winners: [],
      winner: null,
      lastAction,
      updatedAt: Date.now(),
      xoxBoard: isXox ? Array(9).fill(null) : null,
      xoxXPlayer: isXox ? startingTurn : null,
      chessFen: initialChessFen || null,
      connect4Board: isConnect4 ? Array(42).fill(null) : null,
      checkersBoard: isCheckers ? initialCheckersBoard : null,
      reversiBoard: isReversi ? reversiBoard : null,
      gomokuBoard: isGomoku ? Array(225).fill(null) : null,
      memoryCards: isMemory ? memoryCards : null,
      memoryRevealed: isMemory ? Array(36).fill(false) : null,
      memoryFlipped: isMemory ? [] : null,
            memoryScores: isMemory ? { red: 0, green: 0, yellow: 0, blue: 0 } : null,
      dotsHorizontal: isDots ? Array(30).fill(null) : null,
      dotsVertical: isDots ? Array(30).fill(null) : null,
      dotsBoxes: isDots ? Array(25).fill(null) : null,
      dotsScores: isDots ? { red: 0, green: 0, yellow: 0, blue: 0 } : null,
      bingoCards: state.gameType === 'bingo' ? (() => {
         const obj: any = {};
         Object.keys(players).forEach(c => {
           if (players[c as Color]) {
             const nums = Array.from({ length: 25 }, (_, i) => i + 1);
             for (let i = nums.length - 1; i > 0; i--) {
               const j = Math.floor(Math.random() * (i + 1));
               [nums[i], nums[j]] = [nums[j], nums[i]];
             }
             obj[c] = nums;
           }
         });
         return obj;
      })() : null,
      bingoScores: state.gameType === 'bingo' ? { red: 0, green: 0, yellow: 0, blue: 0 } : null,
      bingoDrawn: state.gameType === 'bingo' ? [] : null,
      findBoard: state.gameType === 'find' ? (() => {
         const nums = Array.from({ length: 100 }, (_, i) => i + 1);
         for (let i = nums.length - 1; i > 0; i--) {
           const j = Math.floor(Math.random() * (i + 1));
           [nums[i], nums[j]] = [nums[j], nums[i]];
         }
         return nums;
      })() : null,
      findCurrentNumber: state.gameType === 'find' ? Math.floor(Math.random() * 100) + 1 : null,
      findScores: state.gameType === 'find' ? { red: 0, green: 0, yellow: 0, blue: 0 } : null,
      findClaimed: state.gameType === 'find' ? {} : null,
      goBoard: isGo ? Array(81).fill(null) : null,
      goCaptures: isGo ? { red: 0, green: 0, yellow: 0, blue: 0 } : null,
      wordGrid: isWord ? generateWordGrid(initialWordList) : null,
      wordList: isWord ? initialWordList : null,
      wordFound: isWord ? {} : null,
      wordScores: isWord ? { red: 0, green: 0, yellow: 0, blue: 0 } : null,
      wordCurrentWord: isWord ? initialWordList[0] : null,
      wordClaimedCells: isWord ? {} : null,
      quoridorPawns: isQuoridor ? (() => {
        const sortedActive = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => activeColors.includes(c));
        return sortedActive.length === 2 
          ? { 
              [sortedActive[0]]: 76, 
              [sortedActive[1]]: 4, 
              ...((['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => !sortedActive.includes(c)).reduce((acc, c) => ({ ...acc, [c]: -1 }), {})) 
            }
          : { red: 76, yellow: 4, green: 36, blue: 44 };
      })() : null,
      quoridorWalls: isQuoridor ? [] : null,
      sosBoard: state.gameType === 'sos' ? Array(100).fill(null) : null,
      sosScores: state.gameType === 'sos' ? { red: 0, green: 0, yellow: 0, blue: 0 } : null,
      sosLines: state.gameType === 'sos' ? [] : null,
      quoridorWallsLeft: isQuoridor ? { red: 10, green: 10, yellow: 10, blue: 10 } : null
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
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
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    await updateDoc(roomRef, {
      adminForcedValue: value,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Roll dice
export async function rollDice(roomId: string, color: Color, forcedVal?: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    
    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.hasRolled || !state.players[color]) return;
    if (state.players[color]?.isPaused || state.players[color]?.adminPaused || state.adminPaused) return;

    const val = state.adminForcedValue || forcedVal || Math.floor(Math.random() * 6) + 1;
    const is6 = val === 6;
    const nextConsecSixes = is6 ? (state.consecutiveSixes || 0) + 1 : 0;

    await updateDoc(roomRef, {
      diceValue: val,
      hasRolled: true,
      consecutiveSixes: nextConsecSixes,
      lastAction: `${color.toUpperCase()} rolled a ${val}!`,
      updatedAt: Date.now(),
      adminForcedValue: null
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Pass turn manually on no move or consecutive sixes (after visual rolling is over)
export async function passTurn(roomId: string, color: Color): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    
    const state = docSnap.data() as GameState;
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

    await updateDoc(roomRef, {
      hasRolled: false,
      turn: nextT,
      consecutiveSixes: mustPassThreeSixes ? 0 : consec,
      lastAction: actionLabel,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/pass-turn`);
  }
}

// Move token
  export async function moveToken(
  roomId: string, 
  color: Color, 
  tokenId: number
): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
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
                const uRef = doc(db, 'users', firstP.id);
                const uSnap = await getDoc(uRef);
                if (uSnap.exists()) {
                  const curCoins = uSnap.data().coins ?? 500;
                  await setDoc(uRef, { coins: curCoins + firstReward }, { merge: true });
                }
              } catch (e) {}
            }
          }
        }
      }

      await updateDoc(roomRef, {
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

    await updateDoc(roomRef, {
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
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Reset / play again action
export async function resetGame(roomId: string): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.status === 'waiting') return;

    // Remove any players who left the game
    const players = { ...state.players };
    Object.keys(players).forEach((key) => {
      const p = players[key as Color];
      if (p && p.isLeft) {
        players[key as Color] = null;
      }
    });

    await updateDoc(roomRef, {
      status: 'waiting',
      players,
      inviteCode: generateRoomCode(),
      lastAction: 'Waiting for host to start the next match.',
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Automatically skip player's turn if they haven't rolled on timeout
export async function skipTurn(roomId: string, currentColor: Color): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== currentColor || state.status !== 'playing' || state.winner) return;

    // Safety check: if color has no connected player, fast-forward turn
    if (!state.players[currentColor] || state.players[currentColor]?.isLeft) {
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await updateDoc(roomRef, {
        turn: nextT,
        hasRolled: false,
        updatedAt: Date.now()
      });
      return;
    }

    if (state.hasRolled) return;

    const nextT = getNextTurn(currentColor, state.players, state.winners || []);

    await updateDoc(roomRef, {
      turn: nextT,
      hasRolled: false,
      lastAction: `${currentColor.toUpperCase()} ran out of time! Turn auto-skipped.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Automatically choose a movable token and move it on timeout (prioritizing outside coins)
export async function autoMoveToken(roomId: string, currentColor: Color): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== currentColor || state.status !== 'playing' || state.winner) return;

    // Safety check: if color has no connected player, fast-forward turn
    if (!state.players[currentColor] || state.players[currentColor]?.isLeft || state.players[currentColor]?.isPaused || state.players[currentColor]?.adminPaused || state.adminPaused) {
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await updateDoc(roomRef, {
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
        await updateDoc(roomRef, {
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
      await updateDoc(roomRef, {
        turn: nextT,
        hasRolled: false,
        lastAction: `${currentColor.toUpperCase()} had no playable moves. Turn auto-skipped.`,
        updatedAt: Date.now()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Transfer host to another player
export async function transferHost(roomId: string, newHostColor: Color): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    const state = docSnap.data() as GameState;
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
      await updateDoc(roomRef, {
        players,
        lastAction: `Host transferred to ${players[newHostColor]!.name}`,
        updatedAt: Date.now()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Kick a player from the room
export async function kickPlayer(roomId: string, color: Color): Promise<void> {
  return leaveRoom(roomId, color, true); // Pass true to ban them
}
export async function autoRollAndMove(roomId: string, currentColor: Color): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== currentColor || state.status !== 'playing' || state.winner) return;

    // Safety check: if color has no connected player, fast-forward turn
    if (!state.players[currentColor] || state.players[currentColor]?.isLeft || state.players[currentColor]?.isPaused || state.players[currentColor]?.adminPaused || state.adminPaused) {
      const nextT = getNextTurn(currentColor, state.players, state.winners || []);
      await updateDoc(roomRef, {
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
      await updateDoc(roomRef, {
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
      await updateDoc(roomRef, {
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
        // Roll dice first in Firestore so others see the number
        await updateDoc(roomRef, {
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
        await updateDoc(roomRef, {
          diceValue: diceVal,
          hasRolled: false,
          turn: nextT,
          lastAction: `${currentColor.toUpperCase()} had no playable moves. Turn passed.`,
          updatedAt: Date.now()
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// Let a player leave/exit the room
export async function leaveRoom(roomId: string, color: Color, isKicked: boolean = false): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    const players = { ...state.players };
    const player = players[color];
    if (!player) return;

    const playerName = player.name;
    const newInviteCode = generateRoomCode();
    
    // Determine whether to remove entirely or mark as left
    if (state.status === 'waiting' || state.status === 'finished') {
      players[color] = null;
      // Refund entry fee if left during waiting
      if (state.status === 'waiting' && (state.entryFee || 0) > 0 && player.id && !player.id.startsWith('guest_') && !player.id.startsWith('bot_')) {
        try {
          const uRef = doc(db, 'users', player.id);
          const uSnap = await getDoc(uRef);
          if (uSnap.exists()) {
            const curCoins = uSnap.data().coins ?? 500;
            await setDoc(uRef, { coins: curCoins + (state.entryFee || 0) }, { merge: true });
          }
        } catch (e) {
          console.error("Refund entry fee on waiting leave error:", e);
        }
      }
    } else {
      players[color] = {
        ...player,
        isLeft: true,
        leftAt: Date.now()
      };
    }

    const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
    const activeRemaining = colorsOrder.filter(c => players[c] !== null && !players[c]?.isLeft);
    const totalRemaining = colorsOrder.filter(c => players[c] !== null);

    if (totalRemaining.length === 0) {
      // No players remaining at all
      await deleteDoc(roomRef);
      return;
    }
    
    // Assign a new host if the host is leaving
    if (player.isHost) {
      // make the first available active player the host, or fallback to any remaining
      const nextHostColor = activeRemaining.length > 0 ? activeRemaining[0] : totalRemaining[0];
      if (nextHostColor && players[nextHostColor]) {
        players[nextHostColor] = { ...players[nextHostColor], isHost: true };
      }
      if (state.status === 'playing' && players[color]) {
          players[color] = { ...players[color], isHost: false };
      }
    }



    const updates: any = {
      players,
      inviteCode: newInviteCode,
      updatedAt: Date.now()
    };

    if (isKicked) {
      const bannedUsers = state.bannedUsers || [];
      bannedUsers.push(player.id);
      updates.bannedUsers = bannedUsers;
    }

    if (state.status === 'playing') {
      let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
      let winners = [...(state.winners || [])];
      let finalWinner = state.winner;

      const activelyPlaying = activeRemaining.filter(c => !winners.includes(c));

      if (gameStatus === 'playing' && activelyPlaying.length <= 1) {
        gameStatus = 'finished';
        if (activelyPlaying.length === 1) {
          const lastPlayer = activelyPlaying[0];
          if (!winners.includes(lastPlayer)) {
            winners.push(lastPlayer);
          }
        }
        finalWinner = winners[0] || finalWinner;
      }

      let nextTurn = state.turn;
      if (state.turn === color && gameStatus === 'playing') {
        nextTurn = getNextTurn(color, players, winners);
      }

      updates.turn = nextTurn;
      updates.status = gameStatus;
      updates.winners = winners;
      updates.hasRolled = false;
      updates.lastAction = `${playerName} (${color.toUpperCase()}) left the match!`;

      if (finalWinner) {
        updates.winner = finalWinner;
      }

      if (gameStatus === 'finished') {
        await processMatchRewards(roomId, {
          ...state,
          status: 'finished',
          winners,
          winner: finalWinner,
          players
        });
      }
    } else {
      updates.lastAction = `${playerName} left the room.`;
    }

    await updateDoc(roomRef, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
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
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return { error: "Room not found." };
    const state = docSnap.data() as GameState;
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
    await updateDoc(roomRef, {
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
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    const state = docSnap.data() as GameState;
    if (state.status !== 'waiting') return;

    const players = { ...state.players };
    const p = players[color];
    if (p && p.id?.startsWith('bot_')) {
      players[color] = null;
      await updateDoc(roomRef, {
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
    const { sendWsMessage } = await import("./localClient");
    sendWsMessage({
      type: "send_quick_chat",
      roomId: upperId,
      quickChat: chatObj,
    });
  } catch (e) {}

  const roomRef = doc(db, ROOMS_COLLECTION, upperId);
  try {
    await updateDoc(roomRef, {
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
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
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

    await updateDoc(roomRef, updates);
  } catch (error) {
    console.error("markPlayerDisconnected error:", error);
  }
}

// Reconnect player back to active match
export async function reconnectPlayer(roomId: string, userId: string, preferredColor?: Color): Promise<GameState | null> {
  if (!roomId) return null;
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return null;

    const state = docSnap.data() as GameState;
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

    // 2. If not matched by userId, check preferredColor (e.g. guest auth refreshed on reload)
    if (!targetColor && preferredColor && players[preferredColor]) {
      const p = players[preferredColor]!;
      if (p.isLeft || !p.id || p.id.startsWith('guest_') || (userId && p.id === userId)) {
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

    await updateDoc(roomRef, updates);
    return { ...state, ...updates };
  } catch (error) {
    console.error("reconnectPlayer error:", error);
    return null;
  }
}

// Handle 60s reconnect timeout expiration
export async function handleDisconnectTimeout(roomId: string, color: Color): Promise<void> {
  if (!roomId || !color) return;
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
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

      await updateDoc(roomRef, updates);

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
      if (p.id && !p.id.startsWith('guest_') && !p.id.startsWith('bot_')) {
        updatePlatformUserStats(p.id, state.gameType || 'ludo', false, players).catch(() => {});
      }

      await updateDoc(roomRef, updates);
    }
  } catch (error) {
    console.error("handleDisconnectTimeout error:", error);
  }
}

// Heartbeat ping (throttled to at most once per 3 minutes to conserve Firestore write quota)
const lastPingMap = new Map<string, number>();

export async function pingPlayerHeartbeat(_roomId: string, _color: Color): Promise<void> {
  return;
}

// Subscribe to room updates
export function subscribeToRoom(
  roomId: string, 
  callback: (state: GameState | null) => void,
  errorCallback?: (error: any) => void
) {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  return onSnapshot(roomRef, (snapshot) => {
    trackFirestoreRead(1, `Room sync snapshot (${roomId.substring(0, 6)})`);
    if (snapshot.exists()) {
      callback(snapshot.data() as GameState);
    } else {
      callback(null);
    }
  }, (error) => {
    const msg = String(error?.message || error).toLowerCase();
    if (msg.includes('quota') || msg.includes('resource-exhausted')) {
      trackQuotaError('Firestore Read', error?.message || 'Quota limit exceeded');
    }
    if (errorCallback) {
      errorCallback(error);
    }
    handleFirestoreError(error, OperationType.GET, `rooms/${roomId}`);
  });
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
    const roomRef = doc(db, ROOMS_COLLECTION, roomId);
    await updateDoc(roomRef, {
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
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/swap-request`);
  }
}

// Reject color swap appeal
export async function rejectColorSwap(roomId: string) {
  try {
    const roomRef = doc(db, ROOMS_COLLECTION, roomId);
    await updateDoc(roomRef, {
      colorSwapRequest: null,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/swap-reject`);
  }
}

// Accept color swap appeal - interchange players
export async function acceptColorSwap(roomId: string) {
  try {
    const roomRef = doc(db, ROOMS_COLLECTION, roomId);
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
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

    await updateDoc(roomRef, {
      players,
      turn: hostColor,
      colorSwapRequest: null,
      lastAction: `${req.fromName} and ${req.toName} swapped colors!`,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/swap-accept`);
  }
}

// Send funny reaction sticker
export async function sendReaction(roomId: string, color: Color, senderColor: Color, stickerId: string, emoji: string) {
  try {
    const roomRef = doc(db, ROOMS_COLLECTION, roomId);
    await updateDoc(roomRef, {
      [`reactions.${color}`]: {
        stickerId,
        emoji,
        senderColor,
        timestamp: Date.now()
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/send-reaction`);
  }
}

// Send chat message in room
export async function sendChatMessage(
  roomId: string, 
  senderName: string, 
  senderColor: Color, 
  text: string
): Promise<void> {
  try {
    const chatCollRef = collection(db, ROOMS_COLLECTION, roomId, 'chats');
    await addDoc(chatCollRef, {
      senderName,
      senderColor,
      text,
      timestamp: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/chats`);
  }
}

// Subscribe to real-time chat messages
export function subscribeToChat(
  roomId: string,
  limitCount: number,
  callback: (messages: ChatMessage[]) => void
) {
  const chatCollRef = collection(db, ROOMS_COLLECTION, roomId, 'chats');
  const chatQuery = query(
    chatCollRef,
    orderBy('timestamp', 'desc'),
    limit(limitCount)
  );
  
  return onSnapshot(chatQuery, (snapshot) => {
    const messages: ChatMessage[] = [];
    snapshot.forEach((snapDoc) => {
      const data = snapDoc.data();
      messages.push({
        id: snapDoc.id,
        senderName: data.senderName || 'Anonymous',
        senderColor: data.senderColor || 'red',
        text: data.text || '',
        timestamp: data.timestamp || Date.now()
      });
    });
    // Since we queried desc limit, reverse it to show chronological ascending order in UI
    callback(messages.reverse());
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/chats`);
  });
}

// Play a move on the Tic-Tac-Toe board
export async function makeXoxMove(roomId: string, color: Color, cellIndex: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const xoxBoard = [...(state.xoxBoard || Array(9).fill(null))];
    if (xoxBoard[cellIndex] !== null) return; // already occupied

    xoxBoard[cellIndex] = color;

    // Check for win
    const winPatterns = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
      [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
      [0, 4, 8], [2, 4, 6]             // Diagonals
    ];

    let hasWon = false;
    for (const pattern of winPatterns) {
      if (
        xoxBoard[pattern[0]] === color &&
        xoxBoard[pattern[1]] === color &&
        xoxBoard[pattern[2]] === color
      ) {
        hasWon = true;
        break;
      }
    }

    const isDraw = !hasWon && xoxBoard.every(cell => cell !== null);

    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    const updatedWinners = [...(state.winners || [])];

    if (hasWon) {
      gameStatus = 'finished';
      finalWinner = color;
      updatedWinners.push(color);

      // Reward points/coins for XOX win
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === color;
            await updatePlatformUserStats(p.id, 'xox', isWinner, state.players);
          } catch (e) {}
        }
      }

      // Coin entry fee rewards
      const entryFee = state.entryFee || 0;
      if (entryFee > 0) {
        const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
        const totalPool = joinedColors.length * entryFee;
        const reward = Math.floor(totalPool * 0.85);

        const winnerPlayer = state.players[color];
        if (winnerPlayer && winnerPlayer.id) {
          try {
            const uRef = doc(db, 'users', winnerPlayer.id);
            const uSnap = await getDoc(uRef);
            if (uSnap.exists()) {
              const curCoins = uSnap.data().coins ?? 500;
              await setDoc(uRef, { coins: curCoins + reward }, { merge: true });
            }
          } catch (e) {}
        }
      }
    } else if (isDraw) {
      gameStatus = 'finished';
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            await updatePlatformUserStats(p.id, 'xox', false, state.players);
          } catch (e) {}
        }
      }
    }

    const nextTurnColor = (hasWon || isDraw) 
      ? color 
      : getNextTurn(color, state.players, updatedWinners);

    await updateDoc(roomRef, {
      xoxBoard,
      turn: nextTurnColor,
      winner: finalWinner,
      status: gameStatus,
      winners: updatedWinners,
      lastAction: hasWon 
        ? `${color.toUpperCase()} got 3-in-a-row and won the match!` 
        : (isDraw ? `The match ended in a draw!` : `${color.toUpperCase()} placed marker on grid cell ${cellIndex + 1}`),
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/xox-move`);
  }
}

// Play a move on the Chess board
export async function makeChessMove(roomId: string, color: Color, fromIndex: number, toIndex: number, promotionPiece?: 'q' | 'r' | 'b' | 'n'): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    if (!state.chessFen) return;
    
    // Check if player's color matches their chess turn
    const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
    const bottomColor = activeColors[0] || 'red'; // White
    const topColor = activeColors[1] || 'blue'; // Black
    
    const currentChessTurn = getChessTurnColor(state.chessFen);
    if ((currentChessTurn === 'w' && color !== bottomColor) || (currentChessTurn === 'b' && color !== topColor)) {
      return; // Not their turn in chess logic
    }

    const moveRes = makeChessMoveFromIndices(state.chessFen, fromIndex, toIndex, promotionPiece || 'q');
    if (!moveRes) return;
    const newFen = moveRes.newFen;

    const isGameOver = isChessGameOver(newFen);
    const chessWinner = getChessWinner(newFen);

    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    const updatedWinners = [...(state.winners || [])];
    
    let isDraw = false;
    let winReason = state.winReason || null;
    let drawReason = state.drawReason || null;

    if (isGameOver) {
      const endReason = getChessEndReason(newFen);
      gameStatus = 'finished';
      if (chessWinner === 'w') {
        finalWinner = bottomColor;
        updatedWinners.push(bottomColor);
        winReason = endReason || 'Checkmate';
      } else if (chessWinner === 'b') {
        finalWinner = topColor;
        updatedWinners.push(topColor);
        winReason = endReason || 'Checkmate';
      } else {
        isDraw = true;
        drawReason = endReason || 'Draw';
      }

      if (finalWinner && !isDraw) {
        const participantColors = Object.keys(state.players) as Color[];
        for (const pColor of participantColors) {
          const p = state.players[pColor];
          if (p && p.id) {
            try {
              const isWinner = pColor === finalWinner;
              await updatePlatformUserStats(p.id, 'chess', isWinner, state.players);
            } catch (e) {}
          }
        }

        const entryFee = state.entryFee || 0;
        if (entryFee > 0) {
          const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
          const totalPool = joinedColors.length * entryFee;
          const reward = Math.floor(totalPool * 0.85);
          const winnerPlayer = state.players[finalWinner];
          if (winnerPlayer && winnerPlayer.id) {
            try {
              const uRef = doc(db, 'users', winnerPlayer.id);
              const uSnap = await getDoc(uRef);
              if (uSnap.exists()) {
                const coins = uSnap.data().coins || 0;
                await setDoc(uRef, { coins: coins + reward }, { merge: true });
              }
            } catch (e) {}
          }
        }
      } else if (isDraw) {
        const participantColors = Object.keys(state.players) as Color[];
        for (const pColor of participantColors) {
          const p = state.players[pColor];
          if (p && p.id) {
            try {
              await updatePlatformUserStats(p.id, 'chess', false, state.players);
            } catch (e) {}
          }
        }
      }
    }

    const nextT = color === bottomColor ? topColor : bottomColor;

    const hasWon = !!finalWinner && !isDraw;
    await updateDoc(roomRef, {
      chessFen: newFen,
      chessLastMove: { from: fromIndex, to: toIndex },
      turn: nextT,
      status: gameStatus,
      winner: finalWinner,
      winners: updatedWinners,
      winReason,
      drawReason,
      drawOffer: null, // clear any draw offer when a move is made
      lastAction: hasWon 
        ? `${finalWinner.toUpperCase()} won by ${winReason}!` 
        : (isDraw ? `Match ended in a draw by ${drawReason}` : `${color.toUpperCase()} made a move in Chess${moveRes.isCapture ? ' (Capture)' : ''}${moveRes.isCheck ? ' (CHECK!)' : ''}.`),
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}



export async function makeConnect4Move(roomId: string, color: Color, colIndex: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const board = [...(state.connect4Board || Array(42).fill(null))];
    let row = -1;
    for (let r = 5; r >= 0; r--) {
      if (board[r * 7 + colIndex] === null) {
        row = r;
        break;
      }
    }
    if (row === -1) return; 

    board[row * 7 + colIndex] = color;
    let hasWon = checkConnect4Win(board, color);
    let isDraw = !hasWon && board.every(cell => cell !== null);

    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    const updatedWinners: Color[] = [];

    if (hasWon) {
      gameStatus = 'finished';
      finalWinner = color;
      
      const activeColors = Object.keys(state.players).filter(c => state.players[c as Color] !== null) as Color[];
      const otherColors = activeColors.filter(c => c !== color);
      updatedWinners.push(color, ...otherColors);
      
      // Reward points/coins
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === finalWinner;
            await updatePlatformUserStats(p.id, 'connect4', isWinner, state.players);
          } catch (e) {}
        }
      }

      // Coin entry fee rewards
      const entryFee = state.entryFee || 0;
      if (entryFee > 0) {
        const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
        const totalPool = joinedColors.length * entryFee;
        const reward = Math.floor(totalPool * 0.85);
        const winnerPlayer = state.players[finalWinner];
        if (winnerPlayer && winnerPlayer.id) {
          try {
            const uRef = doc(db, 'users', winnerPlayer.id);
            const uSnap = await getDoc(uRef);
            if (uSnap.exists()) {
              const coins = uSnap.data().coins || 0;
              await setDoc(uRef, { coins: coins + reward }, { merge: true });
            }
          } catch (e) {}
        }
      }

    } else if (isDraw) {
      gameStatus = 'finished';
      const activeColors = Object.keys(state.players).filter(c => state.players[c as Color] !== null) as Color[];
      updatedWinners.push(...activeColors);
      
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            await updatePlatformUserStats(p.id, 'connect4', false, state.players);
          } catch (e) {}
        }
      }
    }

    const nextT = getNextTurn(color, state.players, updatedWinners);
    await updateDoc(roomRef, {
      connect4Board: board,
      turn: nextT,
      status: gameStatus,
      winner: finalWinner,
      winners: updatedWinners,
      lastAction: `${color.toUpperCase()} made a move in Connect 4.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}


export async function makeReversiMove(roomId: string, color: Color, idx: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const board = [...(state.reversiBoard || Array(64).fill(null))];
    if (board[idx] !== null) return;
    
    const opponentColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null && c !== color);
    const opColor = opponentColors[0];
    
    const dirs = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
    let flippedAny = false;
    
    const r = Math.floor(idx / 8);
    const c = idx % 8;
    
    for (let [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      let toFlip = [];
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const nidx = nr * 8 + nc;
        if (board[nidx] === opColor) {
          toFlip.push(nidx);
        } else if (board[nidx] === color) {
          if (toFlip.length > 0) {
            toFlip.forEach(i => { board[i] = color; });
            flippedAny = true;
          }
          break;
        } else {
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    
    if (!flippedAny) return; 
    
    board[idx] = color;
    
    let myC = 0, opC = 0, empty = 0;
    board.forEach(c => {
      if (c === color) myC++;
      else if (c === opColor) opC++;
      else empty++;
    });
    
    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    const updatedWinners = [...(state.winners || [])];
    
    if (empty === 0 || myC === 0 || opC === 0) {
      gameStatus = 'finished';
      if (myC > opC) { finalWinner = color; updatedWinners.push(color); }
      else if (opC > myC) { finalWinner = opColor; updatedWinners.push(opColor); }

      // Update statistics
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === finalWinner;
            await updatePlatformUserStats(p.id, 'reversi', isWinner, state.players);
          } catch (e) {}
        }
      }
    }
    
    const nextT = getNextTurn(color, state.players, updatedWinners);
    await updateDoc(roomRef, {
      reversiBoard: board,
      turn: nextT,
      status: gameStatus,
      winner: finalWinner,
      winners: updatedWinners,
      lastAction: `${color.toUpperCase()} made a move in Reversi.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/reversi-move`);
  }
}

export async function makeGomokuMove(roomId: string, color: Color, idx: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const board = [...(state.gomokuBoard || Array(225).fill(null))];
    if (board[idx] !== null) return;
    board[idx] = color;
    
    const r = Math.floor(idx / 15);
    const c = idx % 15;
    const dirs = [[1,0], [0,1], [1,1], [1,-1]];
    let hasWon = false;
    
    for (let [dr, dc] of dirs) {
      let count = 1;
      for (let step = 1; step <= 4; step++) {
        let nr = r + dr * step, nc = c + dc * step;
        if (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && board[nr * 15 + nc] === color) count++;
        else break;
      }
      for (let step = 1; step <= 4; step++) {
        let nr = r - dr * step, nc = c - dc * step;
        if (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && board[nr * 15 + nc] === color) count++;
        else break;
      }
      if (count >= 5) {
        hasWon = true;
        break;
      }
    }
    
    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    const updatedWinners: Color[] = [];
    
    if (hasWon) {
      gameStatus = 'finished';
      finalWinner = color;
      
      const activeColors = Object.keys(state.players).filter(c => state.players[c as Color] !== null) as Color[];
      const otherColors = activeColors.filter(c => c !== color);
      updatedWinners.push(color, ...otherColors);

      // Update statistics
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === finalWinner;
            await updatePlatformUserStats(p.id, 'gomoku', isWinner, state.players);
          } catch (e) {}
        }
      }
    } else {
      const boardFull = board.every(cell => cell !== null);
      if (boardFull) {
        gameStatus = 'finished';
        const activeColors = Object.keys(state.players).filter(c => state.players[c as Color] !== null) as Color[];
        updatedWinners.push(...activeColors);
        
        const participantColors = Object.keys(state.players) as Color[];
        for (const pColor of participantColors) {
          const p = state.players[pColor];
          if (p && p.id) {
            try {
              await updatePlatformUserStats(p.id, 'gomoku', false, state.players);
            } catch (e) {}
          }
        }
      }
    }
    
    const nextT = getNextTurn(color, state.players, updatedWinners);
    await updateDoc(roomRef, {
      gomokuBoard: board,
      turn: nextT,
      status: gameStatus,
      winner: finalWinner,
      winners: updatedWinners,
      lastAction: `${color.toUpperCase()} placed a stone in Gomoku.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/gomoku-move`);
  }
}

export async function makeMemoryMove(roomId: string, color: Color, idx: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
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
    
    await updateDoc(roomRef, {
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
          const freshSnap = await getDoc(roomRef);
          if (!freshSnap.exists()) return;
          const freshState = freshSnap.data() as GameState;
          if (freshState.status !== 'playing' || freshState.winner) return;
          const freshWinners = [...(freshState.winners || [])];
          const freshNextTurn = getNextTurn(color, freshState.players, freshWinners);
          await updateDoc(roomRef, {
            memoryFlipped: [],
            turn: freshNextTurn,
            lastAction: `${color.toUpperCase()}'s turn ended. Passed to ${freshNextTurn.toUpperCase()}.`,
            updatedAt: Date.now()
          });
        } catch (e) {}
      }, 1200);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/memory-move`);
  }
}


export async function makeBingoMove(roomId: string, color: Color, numberPicked: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    const state = docSnap.data() as GameState;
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
    await updateDoc(roomRef, {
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
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/bingo-move`);
  }
}

export async function makeDotsMove(roomId: string, color: Color, isHorizontal: boolean, idx: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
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
    
    await updateDoc(roomRef, {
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
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/dots-move`);
  }
}
export async function makeCheckersMove(roomId: string, color: Color, fromIndex: number, toIndex: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const checkersBoard = [...(state.checkersBoard || Array(64).fill(null))];
    const piece = checkersBoard[fromIndex];
    if (!piece || !piece.startsWith(color)) return;

    const activeC = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
    const bottomC = activeC[0] || 'red';
    const validMoves = getCheckersValidMoves(fromIndex, checkersBoard, bottomC);
    if (!validMoves.includes(toIndex)) return;

    checkersBoard[toIndex] = piece;
    checkersBoard[fromIndex] = null;

    let row = Math.floor(toIndex / 8);
    // King promotion
    const isTop = color === (activeC[1] || 'blue');
    if ((isTop && row === 7) || (!isTop && row === 0)) {
      if (!checkersBoard[toIndex]!.endsWith('_k')) {
        checkersBoard[toIndex] = `${color}_k`;
      }
    }

    // Capture logic
    if (Math.abs(fromIndex - toIndex) > 13) { // it's a jump
      const captureIdx = fromIndex + Math.floor((toIndex - fromIndex) / 2);
      checkersBoard[captureIdx] = null;
    }

    // Check win
    const opponentColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null && c !== color);
    const opColor = opponentColors[0];
    let opPieces = 0;
    for (let cell of checkersBoard) {
      if (cell && cell.startsWith(opColor)) {
        opPieces++;
      }
    }

    let hasWon = opPieces === 0;
    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    const updatedWinners = [...(state.winners || [])];

    if (hasWon) {
      gameStatus = 'finished';
      finalWinner = color;
      updatedWinners.push(color);
      
      // Reward points/coins
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === finalWinner;
            await updatePlatformUserStats(p.id, 'checkers', isWinner, state.players);
          } catch (e) {}
        }
      }

      // Coin entry fee rewards
      const entryFee = state.entryFee || 0;
      if (entryFee > 0) {
        const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
        const totalPool = joinedColors.length * entryFee;
        const reward = Math.floor(totalPool * 0.85);
        const winnerPlayer = state.players[finalWinner];
        if (winnerPlayer && winnerPlayer.id) {
          try {
            const uRef = doc(db, 'users', winnerPlayer.id);
            const uSnap = await getDoc(uRef);
            if (uSnap.exists()) {
              const coins = uSnap.data().coins || 0;
              await setDoc(uRef, { coins: coins + reward }, { merge: true });
            }
          } catch (e) {}
        }
      }

    }

    const nextT = getNextTurn(color, state.players, updatedWinners);
    await updateDoc(roomRef, {
      checkersBoard,
      turn: nextT,
      status: gameStatus,
      winner: finalWinner,
      winners: updatedWinners,
      lastAction: `${color.toUpperCase()} made a move in Checkers.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function autoPassTurnNonDice(roomId: string, currentColor: Color): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;
    const state = docSnap.data() as GameState;
    if (state.turn !== currentColor || state.status !== 'playing' || state.winner) return;

    let nextT = getNextTurn(currentColor, state.players, state.winners || []);
    if (state.gameType === 'chess' || state.gameType === 'checkers') {
      const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => state.players[c] !== null);
      const bottomC = activeColors[0] || 'red';
      const topC = activeColors[1] || 'blue';
      nextT = currentColor === bottomC ? topC : bottomC;
    }
    await updateDoc(roomRef, {
      turn: nextT,
      lastAction: `${currentColor.toUpperCase()} ran out of time. Turn passed.`,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}


export async function toggleAdminPause(roomId: string, color: Color | null, isPaused: boolean): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  if (color) {
    await updateDoc(roomRef, {
      [`players.${color}.adminPaused`]: isPaused
    });
  } else {
    await updateDoc(roomRef, {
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
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const board = [...(state.goBoard || Array(81).fill(null))];
    if (board[idx] !== null) return;

    const { captures, isSuicide } = checkGoMove(board, idx, color);
    if (isSuicide) return;

    board[idx] = color;
    
    const currentCaptures = { ...(state.goCaptures || { red: 0, green: 0, yellow: 0, blue: 0 }) };
    for (const s of captures) {
      board[s] = null;
    }
    currentCaptures[color] = (currentCaptures[color] || 0) + captures.size;

    const nextT = getNextTurn(color, state.players, state.winners || []);
    const boardIsFull = board.every(c => c !== null);
    const nextPlayerHasMoves = hasAnyGoLegalMove(board, nextT);

    if (boardIsFull || !nextPlayerHasMoves) {
      const { winner, scores, lastAction } = calculateGoWinnerAndScore(board, currentCaptures, state.players);
      const activeColors = Object.keys(state.players).filter(c => state.players[c as Color] !== null) as Color[];
      const rankedWinners = [...activeColors].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));

      await updateDoc(roomRef, {
        goBoard: board,
        goCaptures: currentCaptures,
        goPassCount: 0,
        status: 'finished',
        winner: winner === 'draw' ? null : winner,
        winners: rankedWinners,
        lastAction,
        updatedAt: Date.now()
      });
    } else {
      await updateDoc(roomRef, {
        goBoard: board,
        goCaptures: currentCaptures,
        goPassCount: 0,
        turn: nextT,
        lastAction: `${color.toUpperCase()} placed a Go stone at intersection ${idx}.`,
        updatedAt: Date.now()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/go-move`);
  }
}

export async function makeGoPass(roomId: string, color: Color): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const nextT = getNextTurn(color, state.players, state.winners || []);
    const activeColors = Object.keys(state.players).filter(c => state.players[c as Color]) as Color[];
    const newPassCount = (state.goPassCount || 0) + 1;

    if (newPassCount >= activeColors.length) {
      const board = state.goBoard || Array(81).fill(null);
      const captures = state.goCaptures || { red: 0, green: 0, yellow: 0, blue: 0 };
      const { winner, scores, lastAction } = calculateGoWinnerAndScore(board, captures, state.players);
      const rankedWinners = [...activeColors].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));

      await updateDoc(roomRef, {
        goPassCount: newPassCount,
        status: 'finished',
        winner: winner === 'draw' ? null : winner,
        winners: rankedWinners,
        lastAction,
        updatedAt: Date.now()
      });
    } else {
      await updateDoc(roomRef, {
        turn: nextT,
        goPassCount: newPassCount,
        lastAction: `${color.toUpperCase()} passed their turn in Go.`,
        updatedAt: Date.now()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/go-pass`);
  }
}

export async function makeWordFindMove(roomId: string, color: Color, word: string, cellIndices: number[]): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    await runTransaction(db, async (transaction) => {
      const docSnap = await transaction.get(roomRef);
      if (!docSnap.exists()) return;

      const state = docSnap.data() as GameState;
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

      transaction.update(roomRef, {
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
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/word-move`);
  }
}

export async function makeQuoridorMove(
  roomId: string,
  color: Color,
  action: { type: 'move' | 'wall'; position: number; wallDir?: 'h' | 'v'; wallX?: number; wallY?: number }
): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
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

     await updateDoc(roomRef, {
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
     handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/quoridor-move`);
   }
}

export async function makeFindMove(roomId: string, color: Color, numberPicked: number): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    await runTransaction(db, async (transaction) => {
      const docSnap = await transaction.get(roomRef);
      if (!docSnap.exists()) return;
      const state = docSnap.data() as GameState;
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

      transaction.update(roomRef, {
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
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/find-move`);
  }
}

// Change the game type of an active room
export async function changeRoomGameType(roomId: string, newGameType: import('../types').GameType): Promise<void> {
  try {
    const roomRef = doc(db, ROOMS_COLLECTION, roomId);
    await updateDoc(roomRef, {
      gameType: newGameType,
      updatedAt: Date.now()
    });
  } catch (e: any) {
    throw handleFirestoreError(e, OperationType.UPDATE, 'changeRoomGameType');
  }
}

// Make a move in SOS
export async function makeSOSMove(roomId: string, color: Color, idx: number, letter: 'S' | 'O'): Promise<void> {
  const roomRef = doc(db, ROOMS_COLLECTION, roomId);
  try {
    const docSnap = await getDoc(roomRef);
    if (!docSnap.exists()) return;

    const state = docSnap.data() as GameState;
    if (state.turn !== color || state.status !== 'playing' || state.winner) return;

    const board = [...(state.sosBoard || Array(100).fill(null))];
    if (board[idx] !== null) return;
    board[idx] = letter;

    const { checkNewSOSLines, isSOSBoardFull, calculateSOSWinner } = await import('../games/SOS/SOSLogic');

    const existingLines = state.sosLines || [];
    const { newLines, allLines } = checkNewSOSLines(board, existingLines, color);

    const scores = { ...(state.sosScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
    if (newLines.length > 0) {
      scores[color] = (scores[color] || 0) + newLines.length;
    }

    const isFull = isSOSBoardFull(board);
    let gameStatus: 'waiting' | 'playing' | 'finished' = state.status;
    let finalWinner = state.winner;
    let updatedWinners: Color[] = state.winners || [];

    if (isFull) {
      gameStatus = 'finished';
      const result = calculateSOSWinner(scores, state.players);
      finalWinner = result.winner;
      updatedWinners = result.winners;

      // Update statistics for all participants
      const participantColors = Object.keys(state.players) as Color[];
      for (const pColor of participantColors) {
        const p = state.players[pColor];
        if (p && p.id) {
          try {
            const isWinner = pColor === finalWinner;
            await updatePlatformUserStats(p.id, 'sos', isWinner, state.players);
          } catch (e) {}
        }
      }
    }

    const nextT = newLines.length > 0 
      ? color 
      : getNextTurn(color, state.players, updatedWinners);

    let actionMsg = `${color.toUpperCase()} placed "${letter}" at cell ${idx + 1}.`;
    if (newLines.length > 0) {
      actionMsg += ` Created ${newLines.length} SOS (+${newLines.length} pt${newLines.length > 1 ? 's' : ''})! Keeps turn.`;
    } else {
      actionMsg += ` Turn passes to ${nextT.toUpperCase()}.`;
    }

    if (isFull) {
      actionMsg = `Board is full! SOS game over. ${finalWinner ? `${finalWinner.toUpperCase()} wins with ${scores[finalWinner]} SOS!` : "It's a tie!"}`;
    }

    await updateDoc(roomRef, {
      sosBoard: board,
      sosScores: scores,
      sosLines: allLines,
      turn: nextT,
      status: gameStatus,
      winner: finalWinner,
      winners: updatedWinners,
      lastAction: actionMsg,
      updatedAt: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/sos-move`);
  }
}
