// Initial GameState builders, ported from NJ Play's
// src/services/network.ts createRoom() / startGame().
// Source lines cited per builder; the Worker owns these states now — the
// client must never supply its own initial board.
//
// createRoom (network.ts): base state + per-game fields for xox, connect4,
//   chess (chessBoard only), checkers, reversi, gomoku, memory, dots, bingo,
//   sos. go / quoridor / find / word get NO fields at creation time.
// startGame (network.ts): resets tokens + re-initialises per-game fields for
//   ALL 17 games (incl. chessFen, goBoard, quoridorPawns, findBoard,
//   wordGrid/wordList, bingo cards for every player).

import { COLORS, type BotDifficulty, type Color, type GameState, type GameType, type MatchMode, type Player } from './types';
import { newMahjongHanchan } from './games/mahjong';

export const SNAKES_LADDERS: Record<number, number> = {
  // Ladders (bottom -> top)
  4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91,
  // Snakes (head -> tail)
  17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78,
};

export const STARTING_CHESS_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const STARTING_SHOGI_SFEN =
  'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1';

/** Position key for sennichite: SFEN fields 1-3 (board, turn, hands). */
export const STARTING_SHOGI_POSITION_KEY = STARTING_SHOGI_SFEN.split(' ')
  .slice(0, 3)
  .join(' ');

/** Position key for chess threefold repetition: FEN fields 1-4
    (board, turn, castling, en passant). Halfmove/fullmove clocks
    are excluded — they do not define the position. */
export const STARTING_CHESS_POSITION_KEY = STARTING_CHESS_FEN.split(' ')
  .slice(0, 4)
  .join(' ');

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// --- Word Finder helpers, ported from src/games/WordFinder/WordFinderLogic.ts ---
export const ANIMAL_POOL = [
  'LION', 'TIGER', 'ZEBRA', 'PANDA', 'KOALA', 'LEMUR', 'COYOTE', 'WOLF',
  'BEAR', 'RABBIT', 'BEAVER', 'DEER', 'MOOSE', 'OTTER', 'BADGER', 'FOX',
  'SHEEP', 'GOAT', 'CAMEL', 'LLAMA', 'HORSE', 'DONKEY', 'MONKEY', 'GIBBON',
  'GORILLA', 'CHIMP', 'EAGLE', 'HAWK', 'FALCON', 'HERON', 'SWAN', 'DUCK',
  'OWL', 'PARROT', 'FROG', 'TOAD', 'TURTLE', 'LIZARD', 'SNAKE', 'SHARK',
  'DOLPHIN', 'WHALE', 'SEAL', 'WALRUS', 'OCTOPUS', 'CRAB', 'LOBSTER', 'SHRIMP',
];

export function generateRandomAnimalWords(): string[] {
  const shuffled = [...ANIMAL_POOL].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, 10).sort((a, b) => b.length - a.length);
}

export function generateWordGrid(words: string[]): string[] {
  const size = 10;
  const grid: string[] = Array(100).fill('');
  for (const word of words) {
    let placed = false;
    let attempts = 0;
    while (!placed && attempts < 150) {
      attempts++;
      const dirX = Math.floor(Math.random() * 3) - 1;
      const dirY = Math.floor(Math.random() * 3) - 1;
      if (dirX === 0 && dirY === 0) continue;
      const startX = Math.floor(Math.random() * size);
      const startY = Math.floor(Math.random() * size);
      let x = startX;
      let y = startY;
      let possible = true;
      for (let i = 0; i < word.length; i++) {
        if (x < 0 || x >= size || y < 0 || y >= size) { possible = false; break; }
        const existing = grid[y * size + x];
        if (existing !== '' && existing !== word[i]) { possible = false; break; }
        x += dirX;
        y += dirY;
      }
      if (possible) {
        x = startX;
        y = startY;
        for (let i = 0; i < word.length; i++) {
          grid[y * size + x] = word[i];
          x += dirX;
          y += dirY;
        }
        placed = true;
      }
    }
  }
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < 100; i++) {
    if (grid[i] === '') grid[i] = letters[Math.floor(Math.random() * letters.length)];
  }
  return grid;
}

// --- Shared helpers ---

export function emptyPlayers(): Record<Color, Player | null> {
  return { red: null, green: null, yellow: null, blue: null };
}

export function activeColors(state: GameState): Color[] {
  return COLORS.filter((c) => state.players[c] !== null);
}

function initialTokenState(gameType: GameType, oneCoinOutside: boolean): number[] {
  // network.ts createRoom/startGame: snakes starts one token on square 1,
  // otherwise all tokens in the yard (-1), or one out (0) with oneCoinOutside.
  if (gameType === 'snakes') return [1, -1, -1, -1];
  if (oneCoinOutside) return [0, -1, -1, -1];
  return [-1, -1, -1, -1];
}

function initialTokens(
  gameType: GameType,
  oneCoinOutside: boolean,
  present: Color[],
): Record<Color, number[]> {
  const t = initialTokenState(gameType, oneCoinOutside);
  const out: Record<Color, number[]> = {
    red: [-1, -1, -1, -1],
    green: [-1, -1, -1, -1],
    yellow: [-1, -1, -1, -1],
    blue: [-1, -1, -1, -1],
  };
  for (const c of present) out[c] = [...t];
  return out;
}

function checkersBoard(bottomColor: Color, topColor: Color): (string | null)[] {
  // network.ts createRoom/startGame: pieces on dark squares ((r+c)%2===1),
  // top 3 rows = topColor pawns, bottom 3 rows = bottomColor pawns.
  const b: (string | null)[] = Array(64).fill(null);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) b[r * 8 + c] = topColor + '_p';
        else if (r > 4) b[r * 8 + c] = bottomColor + '_p';
      }
    }
  }
  return b;
}

function reversiBoard(bottomColor: Color, topColor: Color): (Color | null)[] {
  // network.ts: b[27]=bottom, b[28]=top, b[35]=top, b[36]=bottom.
  // (createRoom fixes bottom='red', top='blue'; startGame uses the first two
  // active colors as bottom/top.)
  const b: (Color | null)[] = Array(64).fill(null);
  b[27] = bottomColor;
  b[28] = topColor;
  b[35] = topColor;
  b[36] = bottomColor;
  return b;
}

function memoryCards(): number[] {
  const cards: number[] = [];
  for (let i = 0; i < 18; i++) cards.push(i, i);
  return shuffle(cards);
}

function bingoCard25(): number[] {
  // network.ts startGame: per-player card is 1..25 shuffled.
  return shuffle(Array.from({ length: 25 }, (_, i) => i + 1));
}

function bingoCard100(): number[] {
  // network.ts createRoom: host-only card is 1..100 shuffled.
  // NOTE: inconsistent with startGame's 1..25 cards — see report.
  return shuffle(Array.from({ length: 100 }, (_, i) => i + 1));
}

function zeroScores(): Record<Color, number> {
  return { red: 0, green: 0, yellow: 0, blue: 0 };
}

export const GAME_LABELS: Record<GameType, string> = {
  ludo: 'Ludo',
  snakes: 'Snakes & Ladders',
  bingo: 'Bingo',
  chess: 'Chess',
  checkers: 'Checkers',
  quoridor: 'Quoridor',
  go: 'Go',
  reversi: 'Reversi',
  gomoku: 'Gomoku',
  connect4: 'Connect 4',
  xox: 'Tic-Tac-Toe',
  find: 'Find Number',
  word: 'Word Finder',
  memory: 'Memory Match',
  dots: 'Dots & Boxes',
  sos: 'SOS',
  shogi: 'Shogi',
  mahjong: 'Mahjong',
};

export interface CreateRoomOptions {
  roomName?: string;
  hostColor?: Color;
  diceSkin?: string;
  coinSkin?: string;
  countryFlag?: string;
  countryName?: string;
  photoURL?: string;
  requireSixToOpen?: boolean;
  doubleTokenSafeBlock?: boolean;
  requireKillToEnterHome?: boolean;
  oneCoinOutside?: boolean;
  snakeRollAfterSix?: boolean;
  /** v1.4.5: difficulty of the bots in this room (default 'easy'). */
  botDifficulty?: BotDifficulty;
  /** v1.4.25: Go board size chosen at creation (default 9). */
  goBoardSize?: 9 | 19;
  /** Host Elo rating snapshot for the player bar (display only). */
  hostRating?: number;
  /** Ranked vs casual; omitted = 'casual'. */
  matchMode?: MatchMode;
}

/**
 * Mirrors network.ts createRoom(): host is red, status 'waiting',
 * diceValue 1, hasRolled false. Per-game fields exactly as createRoom sets
 * them (only xox/connect4/chess/checkers/reversi/gomoku/memory/dots/bingo/
 * sos — go, quoridor, find, word get nothing until start).
 */
export function buildInitialState(
  roomId: string,
  hostUid: string,
  hostName: string,
  hostGamesPlayed: number,
  hostExp: number,
  gameType: GameType,
  entryFee: number,
  opts: CreateRoomOptions = {},
): GameState {
  const hostColor: Color = opts.hostColor ?? 'red';
  const players = emptyPlayers();
  players[hostColor] = {
    id: hostUid,
    name: hostName,
    color: hostColor,
    isHost: true,
    gamesPlayed: hostGamesPlayed,
    diceSkin: opts.diceSkin ?? 'classic',
    coinSkin: opts.coinSkin ?? 'classic',
    hasKilled: false,
    photoURL: opts.photoURL ?? '',
    exp: hostExp,
    countryFlag: opts.countryFlag ?? '',
    countryName: opts.countryName ?? '',
    rating: typeof opts.hostRating === 'number' ? opts.hostRating : 1000,
    // v1.4.26: the host's entry fee is collected at creation.
    feePaid: true,
  };
  const oneCoinOutside = opts.oneCoinOutside ?? false;
  const roomName = opts.roomName ?? `${GAME_LABELS[gameType]} room`;
  const state: GameState = {
    roomId,
    inviteCode: roomId,
    status: 'waiting',
    players,
    turn: hostColor,
    diceValue: 1,
    hasRolled: false,
    tokens: initialTokens(gameType, oneCoinOutside, [hostColor]),
    winner: null,
    lastAction: `${hostName} created room "${roomName}" with entry fee of ${entryFee} NJ Money!`,
    updatedAt: Date.now(),
    roomName,
    entryFee,
    matchMode: opts.matchMode ?? 'casual',
    requireSixToOpen: opts.requireSixToOpen ?? false,
    doubleTokenSafeBlock: opts.doubleTokenSafeBlock ?? false,
    requireKillToEnterHome: opts.requireKillToEnterHome ?? false,
    oneCoinOutside,
    gameType,
    snakeRollAfterSix: opts.snakeRollAfterSix ?? false,
    botDifficulty: opts.botDifficulty ?? 'easy',
    goBoardSize: opts.goBoardSize === 19 ? 19 : 9,
    // v1.4.26: host fee is in the pool; joiners add theirs. No
    // rankGroups until a score-ranked game finishes.
    feePoolCount: 1,
    ludoHasKilled: { red: false, green: false, yellow: false, blue: false },
  };

  if (gameType === 'xox') {
    state.xoxBoard = Array(9).fill(null);
    state.xoxScores = { x: 0, o: 0, draws: 0 };
  } else if (gameType === 'connect4') {
    state.connect4Board = Array(42).fill(null);
  } else if (gameType === 'chess') {
    // createRoom sets a null 64-board only; the FEN is set at startGame.
    state.chessBoard = Array(64).fill(null);
  } else if (gameType === 'checkers') {
    // Host is always red in the D1 build, so top is always blue.
    state.checkersBoard = checkersBoard(hostColor, 'blue');
  } else if (gameType === 'reversi') {
    state.reversiBoard = reversiBoard('red', 'blue');
  } else if (gameType === 'gomoku') {
    state.gomokuBoard = Array(225).fill(null);
  } else if (gameType === 'memory') {
    state.memoryCards = memoryCards();
    state.memoryRevealed = Array(36).fill(false);
    state.memoryFlipped = [];
    state.memoryScores = zeroScores();
  } else if (gameType === 'dots') {
    state.dotsHorizontal = Array(30).fill(null);
    state.dotsVertical = Array(30).fill(null);
    state.dotsBoxes = Array(25).fill(null);
    state.dotsScores = zeroScores();
  } else if (gameType === 'bingo') {
    state.bingoCards = { [hostColor]: bingoCard100() };
    state.bingoDrawn = [];
    state.hasRolled = false;
  } else if (gameType === 'sos') {
    state.sosBoard = Array(100).fill(null);
    state.sosScores = zeroScores();
    state.sosLines = [];
  } else if (gameType === 'go') {
    const goSize = state.goBoardSize === 19 ? 19 : 9;
    state.goBoard = Array(goSize * goSize).fill(null);
    state.goCaptures = zeroScores();
    state.goPassCount = 0;
  } else if (gameType === 'shogi') {
    // Mirror chess: the FEN/SFEN is (re-)set at startGame too; setting it
    // here as well so a freshly created room already carries it.
    state.shogiSfen = STARTING_SHOGI_SFEN;
    state.shogiHistory = [STARTING_SHOGI_POSITION_KEY];
    state.shogiCheckHistory = [false];
  } else if (gameType === 'mahjong') {
    // Dealt at startGame; nothing to show in the waiting room.
    state.mahjong = null;
  }
  return state;
}

/**
 * Mirrors network.ts startGame(): resets tokens/boards for the joined
 * players and sets status 'playing'. Turn = first active color in canonical
 * order (red, green, yellow, blue) — the task spec; note network.ts instead
 * randomised the first turn for non-chess/checkers games (see report).
 * Reversi/checkers bottom/top = first/second active colors (network.ts).
 */
export function buildStartState(prev: GameState, startingTurn: Color): GameState {
  const gameType = prev.gameType ?? 'ludo';
  const active = activeColors(prev);
  const bottomColor = active[0] ?? 'red';
  const topColor = active[1] ?? 'blue';
  const state: GameState = {
    ...prev,
    status: 'playing',
    turn: startingTurn,
    diceValue: 1,
    hasRolled: false,
    adminForcedValue: null,
    tokens: initialTokens(gameType, prev.oneCoinOutside ?? false, active),
    winners: [],
    winner: null,
    // v1.4.26: never carry the previous match's tie groups into a new
    // game (undefined is dropped by JSON.stringify).
    rankGroups: undefined,
    // Rating: never carry the previous match's outcome / leavers
    // into a new game (undefined is dropped by JSON.stringify).
    ratingResults: undefined,
    ratingDeparted: undefined,
    isDraw: false,
    winReason: undefined,
    drawReason: undefined,
    drawOffer: null,
    lastAction: `The ${GAME_LABELS[gameType]} game has started!`,
    updatedAt: Date.now(),
    players: Object.fromEntries(
      COLORS.map((c) => {
        const p = prev.players[c];
        return [c, p ? { ...p, isLeft: false, hasKilled: false } : null];
      }),
    ) as Record<Color, Player | null>,
    ludoHasKilled: { red: false, green: false, yellow: false, blue: false },
  };

  if (gameType === 'xox') {
    state.xoxBoard = Array(9).fill(null);
    state.xoxXPlayer = startingTurn;
  } else if (gameType === 'chess') {
    state.chessFen = STARTING_CHESS_FEN;
    state.chessPositionHistory = [STARTING_CHESS_POSITION_KEY];
  } else if (gameType === 'shogi') {
    state.shogiSfen = STARTING_SHOGI_SFEN;
    state.shogiHistory = [STARTING_SHOGI_POSITION_KEY];
    state.shogiCheckHistory = [false];
  } else if (gameType === 'connect4') {
    state.connect4Board = Array(42).fill(null);
  } else if (gameType === 'checkers') {
    state.checkersBoard = checkersBoard(bottomColor, topColor);
  } else if (gameType === 'reversi') {
    state.reversiBoard = reversiBoard(bottomColor, topColor);
  } else if (gameType === 'gomoku') {
    state.gomokuBoard = Array(225).fill(null);
  } else if (gameType === 'memory') {
    state.memoryCards = memoryCards();
    state.memoryRevealed = Array(36).fill(false);
    state.memoryFlipped = [];
    state.memoryScores = zeroScores();
    // v1.4.24: anchor the 10s memorize preview on the server clock so
    // reloading mid-game cannot restart it (Kotaro's bug report).
    state.memoryPreviewEndsAt = Date.now() + 10_000;
  } else if (gameType === 'dots') {
    state.dotsHorizontal = Array(30).fill(null);
    state.dotsVertical = Array(30).fill(null);
    state.dotsBoxes = Array(25).fill(null);
    state.dotsScores = zeroScores();
  } else if (gameType === 'bingo') {
    const cards: Record<string, number[]> = {};
    for (const c of active) cards[c] = bingoCard25();
    state.bingoCards = cards;
    state.bingoScores = zeroScores();
    state.bingoDrawn = [];
  } else if (gameType === 'find') {
    state.findBoard = shuffle(Array.from({ length: 100 }, (_, i) => i + 1));
    state.findCurrentNumber = Math.floor(Math.random() * 100) + 1;
    state.findScores = zeroScores();
    state.findClaimed = {};
  } else if (gameType === 'go') {
    const goSize = prev.goBoardSize === 19 ? 19 : 9;
    state.goBoardSize = goSize;
    state.goBoard = Array(goSize * goSize).fill(null);
    state.goCaptures = zeroScores();
    state.goPassCount = 0;
  } else if (gameType === 'word') {
    const wordList = generateRandomAnimalWords();
    state.wordGrid = generateWordGrid(wordList);
    state.wordList = wordList;
    state.wordFound = {};
    state.wordScores = zeroScores();
    state.wordCurrentWord = wordList[0] ?? null;
    state.wordClaimedCells = {};
  } else if (gameType === 'quoridor') {
    if (active.length === 2) {
      const pawns: Record<string, number> = { [active[0]]: 76, [active[1]]: 4 };
      for (const c of COLORS) if (!active.includes(c)) pawns[c] = -1;
      state.quoridorPawns = pawns;
    } else {
      state.quoridorPawns = { red: 76, yellow: 4, green: 36, blue: 44 };
    }
    state.quoridorWalls = [];
    state.quoridorWallsLeft = { red: 10, green: 10, yellow: 10, blue: 10 };
  } else if (gameType === 'sos') {
    state.sosBoard = Array(100).fill(null);
    state.sosScores = zeroScores();
    state.sosLines = [];
  } else if (gameType === 'mahjong') {
    // Fresh hanchan, dealer = red (seat 0); all four seats must be
    // filled (enforced in handleStartRoom).
    state.mahjong = newMahjongHanchan();
    state.turn = 'red';
  }
  if (gameType !== 'mahjong' && state.mahjong) {
    // Switched away from mahjong / rematch of another game: never
    // carry hidden mahjong state into a different game.
    state.mahjong = null;
  }
  return state;
}
