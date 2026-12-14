export type Color = 'red' | 'green' | 'yellow' | 'blue';

export interface Player {
  id: string;
  uid?: string;
  name: string;
  color: Color;
  isHost: boolean;
  isLeft?: boolean;
  leftAt?: number;
  disconnectedAt?: number;
  reconnectedAt?: number;
  offlineDuration?: number;
  forfeited?: boolean;
  lastSeen?: number;
  gamesPlayed?: number;
  wins?: number;
  title?: string;
  diceSkin?: string;
  coinSkin?: string;
  hasKilled?: boolean;
  photoURL?: string;
  isBusy?: boolean;
  isPaused?: boolean;
  adminPaused?: boolean;
  exp?: number;
  countryFlag?: string;
  countryName?: string;
  isBot?: boolean;
  ready?: boolean;
  /** v1.4.26: entry fee for the current match collected (server-owned;
      false after a room reset until the rematch start charges it). */
  feePaid?: boolean;
}

export interface ColorSwapRequest {
  fromColor: Color;
  toColor: Color;
  fromName: string;
  toName: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderColor: Color;
  text: string;
  timestamp: number;
  photoURL?: string;
}

export interface GameState {
  roomId: string;
  inviteCode?: string;
  status: 'waiting' | 'playing' | 'finished';
  adminPaused?: boolean;
  players: Record<Color, Player | null>;
  turn: Color;
  diceValue: number;
  hasRolled: boolean;
  tokens: Record<Color, number[]>; // Array of 4 indices per color (each index from -1 to 56)
  winner: Color | null;
  winners?: Color[];
  /** v1.4.26: tied-rank groups in rank order (score-ranked games);
      the first group splits the prize pool. Absent = no ties. */
  rankGroups?: Color[][];
  /** v1.4.26: entry fees collected into the current match's pool. */
  feePoolCount?: number;
  consecutiveSixes?: number;
  reactions?: Record<Color, { stickerId: string; emoji: string; timestamp: number; senderColor?: Color } | null>;
  quickChat?: { text: string; senderColor: Color; targetColor?: Color | null; timestamp: number } | null;
  lastAction: string | null;
  updatedAt: number;
  colorSwapRequest?: ColorSwapRequest | null;
  isOffline?: boolean;
  isPausedForReconnect?: boolean;
  reconnectTimeoutColor?: Color | null;
  rewardsProcessed?: boolean;
  isDraw?: boolean;
  roomName?: string;
  entryFee?: number;
  adminForcedValue?: number | null;
  requireSixToOpen?: boolean;
  doubleTokenSafeBlock?: boolean;
  requireKillToEnterHome?: boolean;
  oneCoinOutside?: boolean;
  gameType?: 'ludo' | 'snakes' | 'xox' | 'chess' | 'connect4' | 'checkers' | 'reversi' | 'gomoku' | 'memory' | 'dots' | 'bingo' | 'find' | 'go' | 'word' | 'quoridor' | 'sos' | 'shogi';
  drawOffer?: Color | null;
  winReason?: string;
  drawReason?: string;
  xoxBoard?: (string | null)[];
  xoxScores?: { x: number; o: number; draws: number };
  chessBoard?: (string | null)[];
  chessFen?: string;
  chessLastMove?: { from: number; to: number } | null;
  shogiSfen?: string;
  shogiLastMove?: { from: string; to: string } | null;
  connect4Board?: (string | null)[];
  checkersBoard?: (string | null)[];
  reversiBoard?: (Color | null)[];
  gomokuBoard?: (Color | null)[];
  memoryCards?: number[];
  memoryRevealed?: boolean[];
  memoryFlipped?: number[];
  // v1.4.24: server-anchored memorize-preview end (epoch ms). Reloading
  // mid-game only shows the remaining time, never a fresh 10s.
  memoryPreviewEndsAt?: number;
  memoryScores?: Record<Color, number>;
  dotsHorizontal?: (Color | null)[];
  dotsVertical?: (Color | null)[];
  dotsBoxes?: (Color | null)[];
  dotsScores?: Record<Color, number>;
  bingoCards?: Record<string, number[]>;
  bingoDrawn?: number[];
  bingoScores?: Record<string, number>;
  findBoard?: number[];
  findCurrentNumber?: number | null;
  findScores?: Record<string, number>;
  findClaimed?: Record<string, Color>;
  goBoard?: (Color | null)[];
  // v1.4.25: chosen Go board size at room creation (absent = 9).
  // The live size is derived from goBoard.length (81 -> 9, 361 -> 19).
  goBoardSize?: 9 | 19;
  goCaptures?: Record<string, number>;
  goPassCount?: number;
  wordGrid?: string[];
  wordList?: string[];
  wordFound?: Record<string, Color>;
  wordScores?: Record<string, number>;
  wordCurrentWord?: string | null;
  wordClaimedCells?: Record<string, Color>;
  quoridorPawns?: Record<string, number>;
  quoridorWalls?: { x: number; y: number; dir: 'h' | 'v'; color: Color }[];
  quoridorWallsLeft?: Record<string, number>;
  sosBoard?: ('S' | 'O' | null)[];
  sosScores?: Record<Color, number>;
  sosLines?: { startIdx: number; midIdx: number; endIdx: number; color: Color }[];
  boardTheme?: string;
  bannedUsers?: string[];
  snakeRollAfterSix?: boolean;
  /** v1.4.5: difficulty of the bots in this room. Absent = 'easy'. */
  botDifficulty?: BotDifficulty;
  /** Ludo kill flags, validator-owned (see worker/src/games/ludo.ts).
      `ludoHasKilled[c]` wins when present; else `players[c].hasKilled`. */
  ludoHasKilled?: Record<Color, boolean>;
  xoxXPlayer?: Color | null;
  maxPlayers?: number;
}

export type GameType = 'ludo' | 'snakes' | 'xox' | 'chess' | 'connect4' | 'checkers' | 'reversi' | 'gomoku' | 'memory' | 'dots' | 'bingo' | 'find' | 'go' | 'word' | 'quoridor' | 'sos' | 'shogi';

// v1.4.5: bot difficulty. 'easy' is the v1.4.0–v1.4.2 heuristic bot as-is;
// 'normal' / 'hard' are stronger variants (engine owns the behaviour).
// Rooms without the field (pre-v1.4.5) are treated as 'easy'.
export type BotDifficulty = 'easy' | 'normal' | 'hard';

export const BOT_DIFFICULTIES: BotDifficulty[] = ['easy', 'normal', 'hard'];
