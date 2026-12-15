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
  /** Per-game Elo rating snapshot for this room's game, stamped by
      the server (player-bar display; absent for bots / offline /
      pre-rating rooms). */
  rating?: number;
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
  /** Per-game Elo rating outcome stamped by the server at finish
      (ranked only); absent for casual / bot / pre-rating matches. */
  ratingResults?: { gameType?: GameType; uid: string; color: Color; name: string; before: number; delta: number; after: number }[];
  /** Humans who left mid-match; still rated, below everyone who stayed. */
  ratingDeparted?: { uid: string; color: Color; name: string }[];
  consecutiveSixes?: number;
  reactions?: Record<Color, { stickerId: string; emoji: string; timestamp: number; senderColor?: Color; imageUrl?: string } | null>;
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
  matchMode?: MatchMode;
  adminForcedValue?: number | null;
  requireSixToOpen?: boolean;
  doubleTokenSafeBlock?: boolean;
  requireKillToEnterHome?: boolean;
  oneCoinOutside?: boolean;
  gameType?: GameType;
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
  /** Mahjong hanchan state, server-masked per viewer (see
      MahjongState below). */
  mahjong?: MahjongState | null;
}

export type GameType = 'ludo' | 'snakes' | 'xox' | 'chess' | 'connect4' | 'checkers' | 'reversi' | 'gomoku' | 'memory' | 'dots' | 'bingo' | 'find' | 'go' | 'word' | 'quoridor' | 'sos' | 'shogi' | 'mahjong';

/** All game types; add new games here so counts in the UI stay right. */
export const GAME_TYPES: GameType[] = [
  'ludo', 'snakes', 'xox', 'chess', 'connect4', 'checkers', 'reversi',
  'gomoku', 'memory', 'dots', 'bingo', 'find', 'go', 'word', 'quoridor',
  'sos', 'shogi', 'mahjong',
];
export const GAME_COUNT = GAME_TYPES.length;

// v1.4.5: bot difficulty. 'easy' is the v1.4.0–v1.4.2 heuristic bot as-is;
// 'normal' / 'hard' are stronger variants (engine owns the behaviour).
// Rooms without the field (pre-v1.4.5) are treated as 'easy'.
export type BotDifficulty = 'easy' | 'normal' | 'hard';

/** Ranked vs casual (Kotaro, 2026-12-15): ranked moves the Elo
    rating, entry fee fixed at 0, no bots. Casual may charge an
    entry fee and never moves the rating. Absent = casual. */
export type MatchMode = 'casual' | 'ranked';

export const BOT_DIFFICULTIES: BotDifficulty[] = ['easy', 'normal', 'hard'];

// --- Mahjong (hanchan) ---
// Seats are color indices: 0=red, 1=green, 2=yellow, 3=blue; play
// proceeds seat+1 (shimocha direction). Tiles use majiang-core
// strings: 'm1'..'m9' / 'p..' / 's..' / 'z1'..'z7', red fives
// 'm0'/'p0'/'s0'. Hands are Shoupai strings (concealed tiles, then
// melds after commas, '*' suffix = riichi). The STORED state holds
// every hand and the wall; the server masks other players' hands,
// the wall and the ura indicators before delivering state to a
// client (see games/mahjong.ts maskMahjongState), and attaches
// wallCount / mySeat / myOptions to the delivered copy only.

export interface MahjongDiscard {
  pai: string;
  tsumogiri: boolean;
  /** Riichi declaration tile. */
  riichi?: boolean;
  /** This discard was claimed (pon/chi/kan) — shown sideways/greyed. */
  called?: boolean;
}

export interface MahjongClaimOption {
  action: 'ron' | 'pon' | 'kan' | 'chi';
  /** Meld candidates for pon/kan/chi (majiang-core mianzi strings). */
  mianzi?: string[];
}

export interface MahjongClaimResponse {
  action: 'ron' | 'pon' | 'kan' | 'chi' | 'pass';
  mianzi?: string;
}

export interface MahjongClaim {
  kind: 'discard' | 'kakan';
  fromSeat: number;
  pai: string;
  /** seat -> options. Stored in full; masked to the viewer's own. */
  options: Record<string, MahjongClaimOption[]>;
  /** seat -> response. Bot responses are pre-decided server-side. */
  responses: Record<string, MahjongClaimResponse>;
}

export interface MahjongWinnerResult {
  seat: number;
  /** Revealed winning hand (Shoupai string, winning tile included). */
  hand: string;
  /** Discarder seat for ron; absent for tsumo. */
  fromSeat?: number;
  fu?: number;
  han?: number;
  yakuman?: number;
  yaku: { name: string; han: number | string }[];
  /** Hand points before honba/sticks (defen). */
  points: number;
}

export interface MahjongRoundResult {
  type: 'tsumo' | 'ron' | 'ryuukyoku' | 'abortive';
  /** Ryuukyoku/abortive name, e.g. '荒牌平局' '九種九牌' '四風連打'
      '四家立直' '四開槓' '三家和' '流し満貫'. */
  name?: string;
  winners: MahjongWinnerResult[];
  scoreDelta: number[];
  scoresAfter: number[];
  /** Tenpai seats on exhaustive draw. */
  tenpai?: boolean[];
  /** Seats whose hands are revealed to everyone in roundEnd. */
  reveal: number[];
  /** Ura indicators, present only when a riichi hand won. */
  uraIndicators?: string[];
  honba: number;
  riichiSticks: number;
  dealerRenchan: boolean;
  hanchanOver: boolean;
  /** Final ranking (seats, best first) when hanchanOver. */
  finalRanking?: number[];
  /** Next round coordinates, applied by the nextRound move. */
  next?: {
    bakaze: number;
    kyoku: number;
    dealer: number;
    honba: number;
    riichiSticks: number;
    hanchanOver: boolean;
  };
}

export interface MahjongOptions {
  /** Legal discards (unique tile strings) on your discard turn. */
  discards?: string[];
  /** Discards that may declare riichi. */
  riichiDiscards?: string[];
  tsumo?: boolean;
  /** Kan meld candidates (ankan/kakan mianzi strings). */
  kan?: string[];
  kyuushu?: boolean;
  /** Claim options awaiting your response. */
  claim?: MahjongClaimOption[];
  /** roundEnd: advance to the next round (or finish the hanchan). */
  nextRound?: boolean;
}

export interface MahjongYakuHint {
  key: string;
  /** Japanese yaku name (shown as-is in every UI language). */
  name: string;
  /** Han under the current menzen/open condition (13 = yakuman). */
  han: number;
  /** Heuristic pattern distance: tiles to exchange to fit the yaku. */
  distance: number;
  note?: string;
  /** Concealed tiles contributing to this yaku, as indices into the
      viewer's concealed hand in display order (parseHand concealed
      plus the drawn tile last). Tap-to-highlight in the client. */
  tileIndices?: number[];
  /** Contributing melds, as indices into the viewer's melds. */
  meldIndices?: number[];
  /** Tile types that bring this yaku closer: exchanging a tile in
      hand for one of these reduces the pattern distance. Remaining
      copies use the same visible-count basis as ukeire. Absent /
      empty when the yaku is already confirmed (distance 0). */
  neededTiles?: MahjongUkeireTile[];
  /** Concrete target combination for the selected hint, as groups
      of tile slots. have=true slots are already in hand/melds;
      have=false slots are the missing tiles (ghost display), each
      with remaining copies on the same visible-count basis. */
  targetGroups?: MahjongTargetGroup[];
}

export interface MahjongTargetSlot {
  pai: string;
  have: boolean;
  /** Ghost slots only: copies not visible to the viewer. */
  remaining?: number;
}

export interface MahjongTargetGroup {
  tiles: MahjongTargetSlot[];
}

export interface MahjongWaitHint {
  pai: string;
  /** Yaku a ron on this tile would have (empty = yakuless). */
  yaku: { name: string; han: number | string }[];
  han?: number;
  yakuman?: number;
  /** Concealed tiles forming the yaku together with the wait tile
      (same index basis as MahjongYakuHint.tileIndices). */
  tileIndices?: number[];
  meldIndices?: number[];
}

export interface MahjongUkeireTile {
  pai: string;
  /** Copies not visible to the viewer (4 - own hand - rivers -
      melds - dora indicators). 0 = all copies accounted for. */
  remaining: number;
}

/** Ukeire (受け入れ): tile types that advance the hand, with the
    number of copies still unseen. For a 14-tile hand this is the
    ukeire after the best discard(s); `discards` lists every discard
    achieving the best (shanten, then total remaining). */
export interface MahjongUkeire {
  tiles: MahjongUkeireTile[];
  /** Sum of remaining copies across all ukeire types. */
  total: number;
  /** 14-tile hands only: recommended discard(s). */
  discards?: string[];
}

/** "Yaku you could aim for" assist, computed server-side from the
    viewer's own hand only and attached to delivered state. */
export interface MahjongYakuHints {
  shanten: number;
  /** Dora + red fives currently in hand (incl. melds). */
  dora: number;
  /** Present when the hand is tenpai (13 tiles): waits + ron yaku. */
  waits?: MahjongWaitHint[];
  /** Ukeire tiles; absent at tenpai (waits cover it) and on a
      winning 14-tile hand. */
  ukeire?: MahjongUkeire;
  furiten?: boolean;
  hints: MahjongYakuHint[];
}

export interface MahjongState {
  phase: 'discard' | 'claim' | 'roundEnd';
  bakaze: number; // 0=East 1=South 2=West 3=North (extension)
  kyoku: number; // 1-4
  honba: number;
  riichiSticks: number;
  dealer: number;
  scores: number[];
  /** Remaining wall in majiang-core Shan order. SECRET: masked out
      of delivered state; wallCount carries the drawable count. */
  wall: string[];
  doraIndicators: string[];
  /** SECRET until a riichi hand wins. */
  uraIndicators: string[];
  pendingKanDora: boolean;
  /** Shoupai strings per seat. Other seats' are masked on delivery. */
  hands: string[];
  rivers: MahjongDiscard[][];
  turn: number;
  drawnTile: string | null;
  drawnFromRinshan: boolean;
  lastDiscard: { seat: number; pai: string } | null;
  /** 0 = none, 1 = riichi, 2 = double riichi. */
  riichi: number[];
  ippatsu: boolean[];
  furiten: boolean[];
  kanCount: number[];
  /** No calls yet and first go-around not finished (tenhou/double
      riichi/kyuushu window). */
  diyizimo: boolean;
  firstDiscards: (string | null)[];
  claim: MahjongClaim | null;
  roundResult: MahjongRoundResult | null;
  /** Last round index of the hanchan (7 = South 4); extension rules
      compare against this. */
  maxRoundIndex: number;
  initialDealer: number;
  // Delivered-copy only (never stored):
  wallCount?: number;
  mySeat?: number | null;
  myOptions?: MahjongOptions | null;
  yakuHints?: MahjongYakuHints | null;
}
