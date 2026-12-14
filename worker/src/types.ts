// Shared types for the NJ Play D1 Worker.
// GameState mirrors NJ Play's src/types.ts GameState (generic, Ludo-shaped,
// carries all 17 games' fields). Stored whole as JSON in rooms.state_json.

import { effectiveStreak } from './streak';
// GameState mirrors NJ Play's src/types.ts GameState (generic, Ludo-shaped,
// carries all 17 games' fields). Stored whole as JSON in rooms.state_json.

export type Color = 'red' | 'green' | 'yellow' | 'blue';

export const COLORS: Color[] = ['red', 'green', 'yellow', 'blue'];

export type GameType =
  | 'ludo' | 'snakes' | 'bingo' | 'chess' | 'checkers' | 'quoridor'
  | 'go' | 'reversi' | 'gomoku' | 'connect4' | 'xox' | 'find'
  | 'word' | 'memory' | 'dots' | 'sos' | 'shogi';

export const GAME_TYPES: GameType[] = [
  'ludo', 'snakes', 'bingo', 'chess', 'checkers', 'quoridor',
  'go', 'reversi', 'gomoku', 'connect4', 'xox', 'find',
  'word', 'memory', 'dots', 'sos', 'shogi',
];

// v1.4.5: bot difficulty. 'easy' is the v1.4.0–v1.4.2 heuristic bot as-is;
// 'normal' / 'hard' are stronger variants (engine owns the behaviour).
// Rooms without the field (pre-v1.4.5) are treated as 'easy'.
export type BotDifficulty = 'easy' | 'normal' | 'hard';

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
  consecutiveSixes?: number;
  lastAction: string | null;
  updatedAt: number;
  rewardsProcessed?: boolean;
  isDraw?: boolean;
  roomName?: string;
  entryFee?: number;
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
  /** Daily victory streak (v1.4.1): consecutive JST days with a PvP win. */
  streak?: number;
  streak_last_win_day?: string;
  streak_milestone_day?: number;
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
  /** Effective (live) streak: 0 when the last win day is not today or
      yesterday (JST). See streak.ts effectiveStreak. */
  streak?: number;
  streak_last_win_day?: string;
  streak_milestone_day?: number;
}

export function toPublicUser(u: UserRow, nowMs: number = Date.now()): PublicUser {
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
    streak: effectiveStreak(u.streak ?? 0, u.streak_last_win_day ?? '', nowMs),
    streak_last_win_day: u.streak_last_win_day ?? '',
    streak_milestone_day: u.streak_milestone_day ?? 0,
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
}
