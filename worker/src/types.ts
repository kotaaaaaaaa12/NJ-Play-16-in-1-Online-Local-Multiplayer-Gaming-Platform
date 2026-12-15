// Shared types for the NJ Play D1 Worker.
// GameState mirrors NJ Play's src/types.ts GameState (generic, Ludo-shaped,
// carries all 17 games' fields). Stored whole as JSON in rooms.state_json.

// GameState mirrors NJ Play's src/types.ts GameState (generic, Ludo-shaped,
// carries all 17 games' fields). Stored whole as JSON in rooms.state_json.

export type Color = 'red' | 'green' | 'yellow' | 'blue';

export const COLORS: Color[] = ['red', 'green', 'yellow', 'blue'];

export type GameType =
  | 'ludo' | 'snakes' | 'bingo' | 'chess' | 'checkers' | 'quoridor'
  | 'go' | 'reversi' | 'gomoku' | 'connect4' | 'xox' | 'find'
  | 'word' | 'memory' | 'dots' | 'sos' | 'shogi' | 'mahjong';

export const GAME_TYPES: GameType[] = [
  'ludo', 'snakes', 'bingo', 'chess', 'checkers', 'quoridor',
  'go', 'reversi', 'gomoku', 'connect4', 'xox', 'find',
  'word', 'memory', 'dots', 'sos', 'shogi', 'mahjong',
];

// v1.4.5: bot difficulty. 'easy' is the v1.4.0–v1.4.2 heuristic bot as-is;
// 'normal' / 'hard' are stronger variants (engine owns the behaviour).
// Rooms without the field (pre-v1.4.5) are treated as 'easy'.
export type BotDifficulty = 'easy' | 'normal' | 'hard';

/** Match mode (Kotaro, 2026-12-15): 'ranked' moves the Elo rating,
    has no entry fee and no bots; 'casual' is the normal room where
    an entry fee may be set and the rating never moves. Absent on
    pre-existing rooms = 'casual'. Server-owned: set at creation,
    host-changeable while waiting via /patch, never via /sync. */
export type MatchMode = 'casual' | 'ranked';

export const MATCH_MODES: MatchMode[] = ['casual', 'ranked'];

export const BOT_DIFFICULTIES: BotDifficulty[] = ['easy', 'normal', 'hard'];

export interface Player {
  id: string;
  uid?: string;
  name: string;
  color: Color;
  isHost: boolean;
  isLeft?: boolean;
  leftAt?: number;
  forfeited?: boolean;
  gamesPlayed?: number;
  wins?: number;
  diceSkin?: string;
  coinSkin?: string;
  hasKilled?: boolean;
  photoURL?: string;
  isPaused?: boolean;
  adminPaused?: boolean;
  exp?: number;
  countryFlag?: string;
  countryName?: string;
  isBot?: boolean;
  /** v1.4.26: entry fee for the CURRENT match has been collected.
      Set true at create/join and when charged at (re)start; forced
      false server-side on room reset (Play Again) so the rematch fee
      is collected at start. Absent (pre-v1.4.26 rooms) = paid. */
  feePaid?: boolean;
  /** Per-game Elo rating snapshot for THIS room's game, stamped by
      the server at create/join/game-switch and refreshed at match
      start (player-bar display only; the rating math always reads
      user_ratings). Absent for bots / old rooms. */
  rating?: number;
}

export interface RatingResult {
  /** Game whose rating moved (absent on pre-per-game results). */
  gameType?: GameType;
  uid: string;
  color: Color;
  name: string;
  before: number;
  delta: number;
  after: number;
}

// Permissive index signature: the Worker only reads/writes a subset of the
// fields, but the JSON must round-trip every field the frontend owns.
export interface GameState {
  roomId: string;
  inviteCode?: string;
  status: 'waiting' | 'playing' | 'finished';
  players: Record<Color, Player | null>;
  turn: Color;
  diceValue: number;
  hasRolled: boolean;
  tokens: Record<Color, number[]>;
  winner: Color | null;
  winners?: Color[];
  /** v1.4.26: tied-rank groups in rank order, set by score-ranked
      validators at finish (memory/dots/sos/word/find/go/reversi/bingo).
      The first group splits the prize pool (winner-takes-all, ties
      share); a single group covering everyone is a draw (refund).
      Absent = no ties, `winners` order decides. Cleared at start. */
  rankGroups?: Color[][];
  /** v1.4.26: how many entry fees are in the current match's pool
      (create/join/rematch-start collections, minus waiting refunds).
      Keeps the pool whole when a payer leaves mid-game. Absent
      (pre-v1.4.26 rooms) = joined player count. */
  feePoolCount?: number;
  /** Elo rating outcome of the finished match, stamped by
      collectRewardStatements (rewards.ts) in the same batch that
      pays rewards, so the result screen can show +12 / -8. Absent
      for bot rooms / solo / pre-rating matches; cleared at start. */
  ratingResults?: RatingResult[];
  /** Humans who left mid-match (non-mahjong; their seat is nulled).
      They still count for rating, ranked below everyone who stayed
      (earlier leaver = lower), so quitting cannot dodge a rating
      loss. Cleared at start. */
  ratingDeparted?: { uid: string; color: Color; name: string }[];
  consecutiveSixes?: number;
  lastAction: string | null;
  updatedAt: number;
  rewardsProcessed?: boolean;
  isDraw?: boolean;
  roomName?: string;
  entryFee?: number;
  /** 'ranked' | 'casual'; absent (pre-existing rooms) = 'casual'. */
  matchMode?: MatchMode;
  adminForcedValue?: number | null;
  requireSixToOpen?: boolean;
  doubleTokenSafeBlock?: boolean;
  requireKillToEnterHome?: boolean;
  oneCoinOutside?: boolean;
  gameType?: GameType;
  /** v1.4.5: difficulty of the bots in this room. Absent = 'easy'. */
  botDifficulty?: BotDifficulty;
  snakeRollAfterSix?: boolean;
  /** Ludo kill flags, validator-owned (see games/ludo.ts). Validators never
      write `players`; this top-level record replaces `players[c].hasKilled`
      for validated Ludo moves. Absent on pre-existing rooms — readers must
      fall back to `players[c].hasKilled`. */
  ludoHasKilled?: Record<Color, boolean>;
  bannedUsers?: string[];
  xoxBoard?: (string | null)[] | null;
  xoxScores?: { x: number; o: number; draws: number } | null;
  xoxXPlayer?: Color | null;
  chessBoard?: (string | null)[] | null;
  chessFen?: string | null;
  /** Chess position history (FEN fields 1-4: board, turn, castling,
      en passant) for threefold repetition. Mirrors shogiHistory:
      chess.js cannot detect a repetition from a bare FEN (its move
      history is empty on load), so the server must track it. Seeded
      at start; absent on pre-existing rooms (readers backfill). */
  chessPositionHistory?: string[] | null;
  /** Shogi SFEN string; see worker/src/games/shogi.ts. */
  shogiSfen?: string | null;
  /** Shogi position history (SFEN fields 1-3) for sennichite. */
  shogiHistory?: string[] | null;
  /** Parallel to shogiHistory: whether the move into each position gave check. */
  shogiCheckHistory?: boolean[] | null;
  connect4Board?: (string | null)[] | null;
  checkersBoard?: (string | null)[] | null;
  reversiBoard?: (Color | null)[] | null;
  gomokuBoard?: (Color | null)[] | null;
  memoryCards?: number[] | null;
  memoryRevealed?: boolean[] | null;
  memoryFlipped?: number[] | null;
  memoryPreviewEndsAt?: number | null;
  memoryScores?: Record<Color, number> | null;
  dotsHorizontal?: (Color | null)[] | null;
  dotsVertical?: (Color | null)[] | null;
  dotsBoxes?: (Color | null)[] | null;
  dotsScores?: Record<Color, number> | null;
  bingoCards?: Record<string, number[]> | null;
  bingoDrawn?: number[] | null;
  bingoScores?: Record<string, number> | null;
  findBoard?: number[] | null;
  findCurrentNumber?: number | null;
  findScores?: Record<string, number> | null;
  findClaimed?: Record<string, Color> | null;
  goBoard?: (Color | null)[] | null;
  goBoardSize?: 9 | 19 | null;
  goCaptures?: Record<string, number> | null;
  goPassCount?: number;
  wordGrid?: string[] | null;
  wordList?: string[] | null;
  wordFound?: Record<string, Color> | null;
  wordScores?: Record<string, number> | null;
  wordCurrentWord?: string | null;
  wordClaimedCells?: Record<string, Color> | null;
  quoridorPawns?: Record<string, number> | null;
  quoridorWalls?: { x: number; y: number; dir: 'h' | 'v'; color: Color }[] | null;
  quoridorWallsLeft?: Record<string, number> | null;
  sosBoard?: ('S' | 'O' | null)[] | null;
  sosScores?: Record<Color, number> | null;
  sosLines?: { startIdx: number; midIdx: number; endIdx: number; color: Color }[] | null;
  boardTheme?: string;
  /** Mahjong hanchan state (see MahjongState below). Null/absent
      outside mahjong rooms and before the first deal. */
  mahjong?: MahjongState | null;
  [key: string]: unknown;
}

export interface RoomRow {
  id: string;
  game_type: string;
  status: string;
  host_uid: string;
  state_json: string;
  turn: string | null;
  entry_fee: number;
  winner_uid: string | null;
  rewards_processed: number;
  version: number;
  updated_at: number;
}

export interface UserRow {
  uid: string;
  username: string;
  password_hash: string;
  salt: string;
  coins: number;
  exp: number;
  level: number;
  games_played: number;
  wins: number;
  losses: number;
  skins_json: string;
  is_admin: number;
  created_at: number;
  avatar_updated_at?: number;
  /** Consecutive login bonus: consecutive JST login days + last paid day. */
  login_streak?: number;
  login_bonus_last_day?: string;
  /** Legacy single Elo rating; superseded by per-game user_ratings
      (ratings.ts) and no longer read or written. */
  rating?: number;
  /** Epoch ms of the last authenticated activity (presence heartbeat /
      throttled session touch). Doubles as "last online". */
  last_active?: number;
}

/** Public shape of a user: never includes password_hash / salt. */
export interface PublicUser {
  uid: string;
  username: string;
  coins: number;
  exp: number;
  level: number;
  games_played: number;
  wins: number;
  losses: number;
  skins_json: string;
  is_admin: boolean;
  created_at: number;
  photoURL: string;
  /** Best per-game Elo rating (1000 = starting value / unrated). */
  rating: number;
  /** Per-game ratings for games played ranked at least once. */
  ratings?: Record<string, number>;
  /** Which game the best rating came from; null when unrated. */
  bestRating?: { gameType: GameType; rating: number } | null;
  /** Epoch ms when the user was last online (users.last_active). */
  lastSeenAt: number;
}

export function toPublicUser(u: UserRow): PublicUser {
  return {
    uid: u.uid,
    username: u.username,
    coins: u.coins,
    exp: u.exp,
    level: u.level,
    games_played: u.games_played,
    wins: u.wins,
    losses: u.losses,
    skins_json: u.skins_json,
    is_admin: u.is_admin === 1,
    created_at: u.created_at,
    photoURL: avatarUrlFor(u),
    // Representative rating; auth/social enrich with per-game data.
    rating: 1000,
    ratings: {},
    bestRating: null,
    lastSeenAt: u.last_active ?? 0,
  };
}

/** Public avatar URL for a user, or '' when they have none.
    Avatars live in R2 at avatars/<uid>.webp; the ?v= timestamp busts
    the cache after a re-upload. */
export function avatarUrlFor(u: { uid: string; avatar_updated_at?: number | unknown }): string {
  const ts = typeof u.avatar_updated_at === 'number' ? u.avatar_updated_at : 0;
  return ts > 0 ? `/api/avatars/${u.uid}.webp?v=${ts}` : '';
}

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  AVATARS: R2Bucket;
  SESSION_SECRET?: string;
  PASSWORD_PEPPER?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  // GIPHY search key (Worker secret, set in the Cloudflare Web UI).
  // Unset = GIF search tab reports not-configured. See gifs.ts.
  GIPHY_API_KEY?: string;
}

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
