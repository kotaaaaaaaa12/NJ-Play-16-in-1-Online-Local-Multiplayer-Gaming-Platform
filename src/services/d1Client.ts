// NJ Play D1 v1 — the ONLY backend client.
// All API calls go to the Cloudflare Worker (/api/*) backed by D1.
// Auth is a HttpOnly session cookie; there is NO guest mode, NO email,
// NO third-party login, and NO localStorage auth keys in v1.
// Every fetch uses credentials: "include" and throws Error with the
// server's {error} message on any non-OK response.

import type { Translations } from '../lib/i18n';
import { getT, getLanguage } from '../lib/i18n';
import type { BotDifficulty } from '../types';

export interface SessionUser {
  uid: string;
  username: string;
  coins: number;
  exp?: number;
  /** Best per-game Elo rating (representative). */
  rating?: number;
  /** Per-game ratings for games played ranked at least once. */
  ratings?: Record<string, number>;
  bestRating?: { gameType: string; rating: number } | null;
  level?: number;
  gamesPlayed?: number;
  wins?: number;
  losses?: number;
  is_admin?: boolean;
  photoURL?: string;
  countryFlag?: string;
  countryName?: string;
  lastSeenAt?: number;
}

export interface UserProfile {
  uid?: string;
  username: string;
  createdAt?: any;
  coins?: number;
  countryFlag?: string;
  countryName?: string;
  giftsSent?: number;
  giftsReceived?: number;
  gamesPlayed?: number;
  wins?: number;
  losses?: number;
  gender?: string;
  bio?: string;
  exp?: number;
  /** Best per-game Elo rating (representative). */
  rating?: number;
  ratings?: Record<string, number>;
  bestRating?: { gameType: string; rating: number } | null;
  level?: number;
  lastClaimedLevel?: number;
  titleSelected?: string;
  diceSkin?: string;
  coinSkin?: string;
  boardSkin?: string;
  borderSkin?: string;
  themeTemplate?: string;
  shogiPieceSet?: string;
  chessPieceSet?: string;
  shogiBoardPreset?: string;
  chessBoardPreset?: string;
  ownedDiceSkins?: string[];
  ownedCoinSkins?: string[];
  ownedBoardSkins?: string[];
  ownedBorderSkins?: string[];
  ownedThemeTemplates?: string[];
  ownedShogiPresets?: string[];
  ownedChessPresets?: string[];
  ownedShogiBoardPresets?: string[];
  ownedChessBoardPresets?: string[];
  unlockedAchievements?: string[];
  claimedAchievements?: string[];
  badges?: string[];
  selectedBadgeKey?: string;
  favoriteFriends?: string[];
  lastActive?: number;
  lastSeenAt?: number;
  isPlaying?: boolean;
  playingGame?: string;
  photoURL?: string;
  is_admin?: boolean;
  gamesPlayedToday?: number;
  winsToday?: number;
  friendGamesToday?: number;
  gamesPlayedTodayGames?: string[];
  specialActionToday?: boolean;
  lastQuestResetDay?: string;
  totalMatches?: number;
  totalWins?: number;
  friendGamesPlayed?: number;
  maxWinStreak?: number;
  currentWinStreak?: number;
  vcGamesPlayed?: number;
  vcWins?: number;
  vcFirstPlace?: number;
  vcSecondPlace?: number;
  vcThirdPlace?: number;
  updatedAt?: number;
}

export interface FriendItem {
  uid: string;
  username: string;
  addedAt: any;
  gamesPlayed?: number;
  wins?: number;
  lastActive?: number;
  lastSeenAt?: number;
  isPlaying?: boolean;
  playingGame?: string;
  selectedBadgeKey?: string;
  bio?: string;
  exp?: number;
  /** Best per-game Elo rating (representative). */
  rating?: number;
  ratings?: Record<string, number>;
  bestRating?: { gameType: string; rating: number } | null;
  gender?: string;
  titleSelected?: string;
  diceSkin?: string;
  unlockedAchievements?: string[];
  coins?: number;
  photoURL?: string;
  countryFlag?: string;
  countryName?: string;
}

export interface AdminUserRecord {
  uid: string;
  username: string;
  createdAt?: any;
  coins?: number;
  exp?: number;
  gamesPlayed?: number;
  wins?: number;
  losses?: number;
  gender?: string;
  bio?: string;
  photoURL?: string;
  is_admin?: boolean;
}

export interface GameInviteNotification {
  id: string;
  fromUid: string;
  fromUsername: string;
  toUid: string;
  roomId: string;
  gameName?: string;
  gameType?: string;
  type: "invite" | "friend_request" | "gift";
  status: "pending" | "accepted" | "rejected" | "claimed";
  amount?: number;
  message?: string;
  isRead?: boolean;
  createdAt: any;
}

export interface GiftRecord {
  id: string;
  fromUid: string;
  fromUsername: string;
  toUid: string;
  toUsername: string;
  amount: number;
  message: string;
  timestamp: number;
}

export interface MatchHistoryRecord {
  id: string;
  roomId: string;
  winnerName: string;
  entryFee: number;
  totalPlayersCount?: number;
  isDraw?: boolean;
  rankings?: string[];
  timestamp: number;
}

export interface D1Room {
  id: string;
  game_type?: string;
  status?: string;
  host_uid?: string;
  // The Worker's room.state is the whole NJ Play GameState JSON.
  state: any;
  version: number;
  entry_fee?: number;
  turn?: string;
  updated_at?: number;
  [key: string]: any;
}

// Username rule enforced server-side too: ^[a-z0-9_]{2,15}$, password >= 8.
export const USERNAME_RE = /^[a-z0-9_]{2,15}$/;

async function api(path: string, init?: RequestInit): Promise<any> {
  const res = await fetch(`/api${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data: any = await res.json();
      if (data && typeof data.error === "string" && data.error) message = data.error;
    } catch {
      // keep the generic message
    }
    const err: any = new Error(message);
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  // v1.4.23: mutation responses carry the new room state — broadcast it so
  // the game screen applies our own move immediately instead of waiting
  // for the next poll tick (the main source of tap-to-screen delay).
  // dice wraps it one level deeper: { diceValue, room: { room: {...} } }
  const room = data?.room?.state ? data.room : data?.room?.room;
  if (room?.state && room.id && typeof room.version === "number") {
    window.dispatchEvent(new CustomEvent("nj-room-state", {
      detail: { roomId: room.id, version: room.version, state: room.state },
    }));
  }
  // Balance-affecting mutations: tell the lobby header to re-fetch the
  // balance right away instead of showing the pre-transaction amount
  // until a full page reload (Kotaro, 2026-12-14). Covers match rewards
  // (finished room state), entry-fee collection/refunds (create / join /
  // start / leave), achievement & level-up claims, shop purchases, the
  // daily spin, gift sending/claiming and admin coin edits. Ordinary
  // moves are NOT included, so this never fires per poll/move.
  const method = (init?.method || "GET").toUpperCase();
  if (method !== "GET") {
    const balanceAffecting =
      path === "/rewards/claim" ||
      path === "/rewards/level-up" ||
      path === "/store/purchase" ||
      path === "/spin" ||
      path === "/login-bonus/claim" ||
      path === "/season/claim" ||
      path === "/gifts" ||
      path === "/rooms" ||
      /^\/rooms\/[^/]+\/(join|start|leave)$/.test(path) ||
      /^\/admin\/users\/[^/]+$/.test(path) ||
      /^\/notifications\/[^/]+\/status$/.test(path) ||
      room?.state?.status === "finished";
    if (balanceAffecting) notifyBalanceChanged();
  }
  return data;
}

// In-memory cache of the current session user (never localStorage).
// Refreshed on login/register, cleared on logout. Falls back to /me.
let cachedSessionUser: SessionUser | null | undefined = undefined;

// Auth endpoints return { user: {...} }; unwrap so callers see the user.
function toSessionUser(data: any): SessionUser {
  const u = data?.user ?? data;
  return {
    uid: u.uid,
    username: u.username,
    coins: u.coins ?? 5000,
    exp: u.exp ?? 0,
    rating: typeof u.rating === 'number' ? u.rating : 0,
    ratings: (u.ratings && typeof u.ratings === 'object') ? u.ratings : {},
    bestRating: u.bestRating ?? null,
    level: u.level ?? 1,
    gamesPlayed: u.gamesPlayed ?? 0,
    wins: u.wins ?? 0,
    losses: u.losses ?? 0,
    is_admin: u.is_admin === true,
    photoURL: u.photoURL ?? '',
    countryFlag: u.countryFlag ?? '',
    countryName: u.countryName ?? '',
  };
}

// ---------------- Auth ----------------

export async function register(
  username: string,
  password: string,
  adminPassword?: string,
): Promise<{ uid: string; username: string; coins: number }> {
  const clean = (username || "").trim().toLowerCase();
  if (!USERNAME_RE.test(clean)) {
    throw new Error("Username must be 2-15 characters: lowercase letters, numbers and _ only.");
  }
  if (!password || password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }
  // passwordConfirm is client-side only and is NEVER sent to the server.
  // adminPassword is sent ONLY when registering the admin account
  // (username === ADMIN_USERNAME); the server checks it against the
  // ADMIN_PASSWORD secret and returns 403 without it.
  const data = await api("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      username: clean,
      password,
      ...(adminPassword ? { adminPassword } : {}),
    }),
  });
  cachedSessionUser = toSessionUser(data);
  const u = cachedSessionUser;
  return { uid: u.uid, username: u.username, coins: u.coins };
}

export async function login(
  username: string,
  password: string
): Promise<{ uid: string; username: string; coins: number; exp: number; level: number }> {
  const data = await api("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username: (username || "").trim().toLowerCase(), password }),
  });
  cachedSessionUser = toSessionUser(data);
  const u = cachedSessionUser;
  return {
    uid: u.uid,
    username: u.username,
    coins: u.coins,
    exp: u.exp ?? 0,
    level: u.level ?? 1,
  };
}

export async function logoutUser(): Promise<void> {
  try {
    await api("/auth/logout", { method: "POST", body: JSON.stringify({}) });
  } finally {
    cachedSessionUser = null;
  }
}

/** GET /api/auth/me — returns the session user, or null on 401. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (cachedSessionUser !== undefined) return cachedSessionUser;
  try {
    const data = await api("/auth/me", { method: "GET" });
    cachedSessionUser = toSessionUser(data);
    return cachedSessionUser;
  } catch (err: any) {
    if (err?.status === 401) {
      cachedSessionUser = null;
      return null;
    }
    throw err;
  }
}

/**
 * The Worker has NO username-availability endpoint, so this is a
 * client-side format check only (length + ^[a-z0-9_]{2,15}$).
 * Real uniqueness is enforced server-side at register, which returns 409
 * for a duplicate username. Do NOT invent a fetch to a nonexistent endpoint.
 */
export async function isUsernameAvailable(username: string): Promise<boolean> {
  return USERNAME_RE.test((username || "").trim().toLowerCase());
}

/**
 * Returns the session user's profile when uid is mine, otherwise the public
 * profile of that user (GET /api/users/:uid/profile).
 */
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const me = await getSessionUser();
  if (!me) return null;
  // v1.2.8: always fetch the public profile, even for self. The old
  // self shortcut returned only the session fields, so country (and any
  // other profile-only field) never showed for your own profile.
  const target = uid || me.uid;
  const data = await api(`/users/${encodeURIComponent(target)}/profile`, { method: "GET" });
  const u = data?.user;
  if (!u) return null;
  return {
    uid: u.uid, username: u.username, coins: u.coins ?? 5000, exp: u.exp ?? 0,
    rating: typeof u.rating === 'number' ? u.rating : 0,
    ratings: (u.ratings && typeof u.ratings === 'object') ? u.ratings : {},
    bestRating: u.bestRating ?? null,
    level: u.level ?? 1, gamesPlayed: u.gamesPlayed ?? 0, wins: u.wins ?? 0,
    losses: u.losses ?? 0, is_admin: u.is_admin === true,
    photoURL: u.photoURL ?? '',
    countryName: u.countryName ?? '', countryFlag: u.countryFlag ?? '',
    diceSkin: u.diceSkin, coinSkin: u.coinSkin, boardSkin: u.boardSkin,
    borderSkin: u.borderSkin, themeTemplate: u.themeTemplate,
    shogiPieceSet: u.shogiPieceSet,
    chessPieceSet: u.chessPieceSet,
    shogiBoardPreset: u.shogiBoardPreset,
    chessBoardPreset: u.chessBoardPreset,
    selectedBadgeKey: u.selectedBadgeKey, bio: u.bio, gender: u.gender,
    titleSelected: u.titleSelected,
    ownedDiceSkins: u.ownedDiceSkins, ownedCoinSkins: u.ownedCoinSkins,
    ownedBoardSkins: u.ownedBoardSkins, ownedBorderSkins: u.ownedBorderSkins,
    ownedThemeTemplates: u.ownedThemeTemplates,
    ownedShogiPresets: u.ownedShogiPresets,
    ownedChessPresets: u.ownedChessPresets,
    ownedShogiBoardPresets: u.ownedShogiBoardPresets,
    ownedChessBoardPresets: u.ownedChessBoardPresets,
    unlockedAchievements: u.unlockedAchievements,
    favoriteFriends: u.favoriteFriends,
    lastClaimedLevel: u.lastClaimedLevel,
    lastActive: u.lastActive ?? u.lastSeenAt ?? 0,
    lastSeenAt: u.lastSeenAt ?? u.lastActive ?? 0,
    isPlaying: u.isPlaying === true,
    playingGame: u.playingGame ?? '',
  } as UserProfile;
}

/** Drop the cached session user so the next getSessionUser() re-fetches /me. */
export function invalidateSessionUser(): void {
  cachedSessionUser = undefined;
}

/**
 * The server-side coin balance just changed (reward, fee, purchase, gift,
 * admin edit, ...). Drop the cached session user and broadcast
 * `nj-balance-refresh` so the lobby header capsule re-fetches /me and
 * updates immediately. Called centrally from api() for every
 * balance-affecting mutation, and manually for changes that arrive
 * without our own request (finished state via polling, gift received).
 */
export function notifyBalanceChanged(): void {
  invalidateSessionUser();
  window.dispatchEvent(new Event("nj-balance-refresh"));
}

/** Change the account username (v1.2.6). Same rules as registration:
    2-15 chars, lowercase letters, digits, _. Server rejects a taken name
    with 409. The session is keyed by uid, so no re-login is needed. */
export async function updateUsername(
  _uid: string,
  newUsername: string,
  _gender?: string,
  _bio?: string
): Promise<void> {
  await api("/users/me/username", { method: "POST", body: JSON.stringify({ username: newUsername }) });
  invalidateSessionUser();
}

/** Upload the avatar image (v1.2.7, R2). The caller passes a WebP Blob
    (the profile modal resizes to 256x256 first). Returns the new photoURL. */
export async function uploadAvatar(blob: Blob): Promise<string> {
  const res = await fetch(`/api/users/me/avatar`, {
    method: "POST",
    credentials: "include",
    // Send the blob's real type: on Safari, canvas.toBlob('image/webp')
    // silently falls back to PNG, so a hardcoded image/webp header would
    // lie about the bytes. (v1.2.11: the server accepts webp/png/jpeg and
    // checks the magic bytes anyway.)
    headers: { "Content-Type": blob.type || "image/webp" },
    body: blob,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data: any = await res.json();
      if (data && typeof data.error === "string" && data.error) message = data.error;
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }
  const data: any = await res.json();
  invalidateSessionUser();
  return data?.photoURL ?? '';
}

export async function deleteAvatar(): Promise<void> {
  await api("/users/me/avatar", { method: "DELETE" });
  invalidateSessionUser();
}

// ---------------- Custom stickers ----------------
// User-uploaded reaction stickers (GIF/PNG/WebP, <=2MB, <=20 per user;
// limits enforced server-side too). Sending one rides the normal
// reaction patch with stickerId 'custom' + imageUrl.

export interface CustomSticker {
  id: string;
  url: string;
  createdAt: number;
}

export async function getMyStickers(): Promise<CustomSticker[]> {
  const data: any = await api("/users/me/stickers");
  return Array.isArray(data?.stickers) ? data.stickers : [];
}

/** Upload one sticker image. Body is the raw file bytes, like the
    avatar upload; Content-Type is the file's own type. */
export async function uploadMySticker(file: File): Promise<CustomSticker> {
  const res = await fetch(`/api/users/me/stickers`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data: any = await res.json();
      if (data && typeof data.error === "string" && data.error) message = data.error;
    } catch {
      // keep the generic message
    }
    const err: any = new Error(message);
    err.status = res.status;
    throw err;
  }
  const data: any = await res.json();
  return data.sticker as CustomSticker;
}

export async function deleteMySticker(id: string): Promise<void> {
  await api(`/users/me/stickers/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---------------- GIPHY GIF search ----------------
// Proxied through the Worker so the API key stays server-side
// (worker/src/gifs.ts). configured=false until Kotaro registers the
// GIPHY_API_KEY secret; results carry GIPHY CDN URLs unchanged.

export interface GifSearchResult {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
}

export interface GifSearchPage {
  configured: boolean;
  results: GifSearchResult[];
  totalCount: number;
  nextOffset: number;
  hasMore: boolean;
}

// Empty q = GIPHY trending. offset pages through results for the
// picker's infinite scroll (24 per page server-side).
export async function searchGifs(q: string, offset = 0): Promise<GifSearchPage> {
  const data: any = await api(
    `/gifs/search?q=${encodeURIComponent(q)}&offset=${Math.max(0, Math.floor(offset))}`,
  );
  const results: GifSearchResult[] = Array.isArray(data?.results) ? data.results : [];
  return {
    configured: data?.configured !== false,
    results,
    totalCount: typeof data?.totalCount === "number" ? data.totalCount : results.length,
    nextOffset: typeof data?.nextOffset === "number" ? data.nextOffset : offset + results.length,
    hasMore: data?.hasMore === true,
  };
}

export async function updateUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!newPassword || newPassword.length < 8) {
    throw new Error("New password must be at least 8 characters.");
  }
  await api("/auth/password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

/** Returns the session uid from /me, or throws Error("login required"). No guest fallback. */
export async function ensureSignedIn(): Promise<string> {
  const me = await getSessionUser();
  if (!me) throw new Error("login required");
  return me.uid;
}

/** Same as ensureSignedIn: throws if not logged in. */
export async function getActiveUid(): Promise<string> {
  return ensureSignedIn();
}

// ---------------- Rooms ----------------

export interface CreateRoomOptions {
  hostColor?: string;
  roomName?: string;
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
  /** v1.4.5: difficulty of the bots in this room (server defaults 'easy'). */
  botDifficulty?: BotDifficulty;
  /** v1.4.25: Go board size (server defaults 9). */
  goBoardSize?: 9 | 19;
  /** Ranked (rating moves, no entry fee, no bots) vs casual
      (entry fee allowed, rating fixed). Server defaults 'casual'
      and forces entry_fee 0 for ranked. */
  matchMode?: 'casual' | 'ranked';
}

export async function createRoom(
  gameType: string,
  entryFee: number,
  opts: CreateRoomOptions = {}
): Promise<D1Room> {
  const data = await api("/rooms", {
    method: "POST",
    body: JSON.stringify({ game_type: gameType, entry_fee: entryFee || 0, ...opts }),
  });
  return (data?.room || data) as D1Room;
}

export async function joinRoom(
  roomId: string,
  opts: {
    preferredColor?: string;
    playerName?: string;
    diceSkin?: string;
    coinSkin?: string;
    countryFlag?: string;
    countryName?: string;
    photoURL?: string;
  } = {}
): Promise<D1Room> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/join`, {
    method: "POST",
    body: JSON.stringify({ ...opts }),
  });
  return (data?.room || data) as D1Room;
}

export async function startRoom(roomId: string): Promise<D1Room> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/start`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return (data?.room || data) as D1Room;
}

// ---------------- Quick match ----------------

export interface QuickMatchPlayer {
  uid: string;
  name: string;
  color: string;
  rating: number;
  photoURL: string;
  isYou: boolean;
}

export interface QuickMatchStatus {
  status: 'none' | 'waiting' | 'matched';
  gameType?: string;
  matchMode?: 'casual' | 'ranked';
  needed?: number;
  queued?: number;
  enqueuedAt?: number;
  serverNow?: number;
  roomId?: string;
  color?: string;
  players?: QuickMatchPlayer[];
}

/** Join (or switch) the quick-match queue. Casual is always free;
    ranked moves the rating. One queue row per user server-side. */
export async function quickMatchEnqueue(
  gameType: string,
  matchMode: 'casual' | 'ranked',
  profile: {
    photoURL?: string;
    countryFlag?: string;
    countryName?: string;
    diceSkin?: string;
    coinSkin?: string;
  } = {},
): Promise<QuickMatchStatus> {
  return (await api('/quickmatch', {
    method: 'POST',
    body: JSON.stringify({ game_type: gameType, matchMode, profile }),
  })) as QuickMatchStatus;
}

/** Poll the queue: refreshes the heartbeat and attempts a match. */
export async function quickMatchPoll(): Promise<QuickMatchStatus> {
  return (await api('/quickmatch', { method: 'GET' })) as QuickMatchStatus;
}

/** Leave the queue. If the match formed first, the returned status
    is 'matched' and the caller should enter the room instead. */
export async function quickMatchCancel(): Promise<QuickMatchStatus> {
  return (await api('/quickmatch', { method: 'DELETE' })) as QuickMatchStatus;
}

/** Drop the matched receipt after entering the room. */
export async function quickMatchAck(): Promise<void> {
  await api('/quickmatch/ack', { method: 'POST', body: JSON.stringify({}) });
}

export async function changeRoomGameType(roomId: string, gameType: string): Promise<D1Room> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/game-type`, {
    method: "POST",
    body: JSON.stringify({ game_type: gameType }),
  });
  return (data?.room || data) as D1Room;
}

export async function leaveRoom(roomId: string): Promise<D1Room | null> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/leave`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return (data?.room || data || null) as D1Room | null;
}

/** Validated move (used once the Worker has a per-game validation module). */
export async function sendMove(
  roomId: string,
  version: number,
  payload: any
): Promise<{ room: D1Room; version: number }> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/move`, {
    method: "POST",
    body: JSON.stringify({ version, payload }),
  });
  return { room: (data?.room || data) as D1Room, version: data?.version ?? data?.room?.version ?? version };
}

/**
 * v1.4.0: ask the Worker to generate + validate the bot's move
 * (POST /api/rooms/:id/bot-move). The server picks the move, so a
 * client can never rig the bot's play. Same {room, version} shape as
 * sendMove. 403 (not the bot's turn any more) / 409 (version moved on)
 * are benign for the polling callers — the 1.5s room poller refreshes
 * the state, so they are swallowed at the call site.
 */
export async function playBotMove(
  roomId: string,
  version: number
): Promise<{ room: D1Room; version: number }> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/bot-move`, {
    method: "POST",
    body: JSON.stringify({ version }),
  });
  return { room: (data?.room || data) as D1Room, version: data?.version ?? data?.room?.version ?? version };
}

/** Generic sync for unvalidated games: sends the whole GameState. */
export async function syncRoom(
  roomId: string,
  version: number,
  state: any
): Promise<{ room: D1Room; version: number }> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/sync`, {
    method: "POST",
    body: JSON.stringify({ version, state }),
  });
  return { room: (data?.room || data) as D1Room, version: data?.version ?? data?.room?.version ?? version };
}

/**
 * Meta-state patch (NOT a move): host transfer, bot add/remove, disconnect /
 * reconnect flags, pause flags, board theme, color-swap requests, room reset,
 * disconnect forfeit. Only allowlisted keys are accepted server-side; board
 * fields, tokens, dice, turn and entry fee can never change through here.
 */
export async function patchRoom(
  roomId: string,
  version: number,
  updates: Record<string, any>
): Promise<{ room: D1Room; version: number }> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/patch`, {
    method: "POST",
    body: JSON.stringify({ version, updates }),
  });
  return { room: (data?.room || data) as D1Room, version: data?.version ?? data?.room?.version ?? version };
}

/** Server-side dice roll: the Worker decides the value (no client dice). */
export async function rollDice(
  roomId: string
): Promise<{ dice: number; state: any; version: number }> {
  const data = await api(`/rooms/${encodeURIComponent(roomId)}/dice`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  return {
    dice: data?.dice,
    state: data?.state ?? data?.room?.state,
    version: data?.version ?? data?.room?.version ?? 0,
  };
}

export async function fetchRoom(
  roomId: string,
  since?: number
): Promise<{ room: D1Room | null; version: number; unchanged: boolean }> {
  const qs = since !== undefined && since !== null ? `?since=${encodeURIComponent(String(since))}` : "";
  const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}${qs}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  if (res.status === 304) {
    return { room: null, version: since ?? 0, unchanged: true };
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data: any = await res.json();
      if (data && typeof data.error === "string" && data.error) message = data.error;
    } catch {
      // keep generic
    }
    const err: any = new Error(message);
    err.status = res.status;
    throw err;
  }
  const data: any = await res.json();
  const room = (data?.room || data) as D1Room;
  return { room, version: room?.version ?? data?.version ?? 0, unchanged: false };
}

export async function fetchRoomByCode(code: string): Promise<D1Room | null> {
  const data = await api(`/rooms?code=${encodeURIComponent((code || "").trim().toUpperCase())}`, {
    method: "GET",
  });
  if (!data) return null;
  if (data.room) return data.room as D1Room;
  if (Array.isArray(data.rooms) && data.rooms.length > 0) return data.rooms[0] as D1Room;
  if (Array.isArray(data) && data.length > 0) return data[0] as D1Room;
  return null;
}

export async function listLobby(gameType?: string): Promise<D1Room[]> {
  const params = new URLSearchParams({ status: "waiting", limit: "50" });
  if (gameType) params.set("game_type", gameType);
  const data = await api(`/rooms?${params.toString()}`, { method: "GET" });
  if (Array.isArray(data)) return data as D1Room[];
  if (Array.isArray(data?.rooms)) return data.rooms as D1Room[];
  return [];
}

// ---------------- Pure display helpers (no backend) ----------------

export const ALL_BADGES_LIST = [
  { key: "rookie", icon: "/badges/rookie.png", label: "Rookie", gamesRequired: 0, colorClass: "text-emerald-500" },
  { key: "challenger", icon: "/badges/skilled.png", label: "Skilled", gamesRequired: 10, colorClass: "text-sky-400" },
  { key: "warrior", icon: "/badges/pro.png", label: "Pro", gamesRequired: 25, colorClass: "text-red-400" },
  { key: "veteran", icon: "/badges/veteran.png", label: "Veteran", gamesRequired: 50, colorClass: "text-teal-400" },
  { key: "tactician", icon: "/badges/expert.png", label: "Expert", gamesRequired: 100, colorClass: "text-blue-400" },
  { key: "elite", icon: "/badges/warrior.png", label: "Warrior", gamesRequired: 200, colorClass: "text-indigo-400" },
  { key: "conqueror", icon: "/badges/elite.png", label: "Elite", gamesRequired: 350, colorClass: "text-orange-400" },
  { key: "champion", icon: "/badges/knight.png", label: "Knight", gamesRequired: 500, colorClass: "text-yellow-400" },
  { key: "immortal", icon: "/badges/champion.png", label: "Champion", gamesRequired: 750, colorClass: "text-rose-500" },
  { key: "grandmaster", icon: "/badges/master.png", label: "Master", gamesRequired: 1000, colorClass: "text-amber-400" },
  { key: "sovereign", icon: "/badges/grandmaster.png", label: "Grandmaster", gamesRequired: 2000, colorClass: "text-purple-400" },
  { key: "ludo_legend", icon: "/badges/legendary.png", label: "Legendary", gamesRequired: 3500, colorClass: "text-cyan-400" },
  { key: "cosmic_emperor", icon: "/badges/emperor.png", label: "Cosmic Emperor", gamesRequired: 5000, colorClass: "text-pink-400" },
  { key: "supreme_god", icon: "/badges/god.png", label: "Supreme God", gamesRequired: 10000, colorClass: "text-fuchsia-400 animate-pulse" },
];

const BADGE_ICON_MAP: Record<string, string> = {
  rookie: "/badges/rookie.png",
  challenger: "/badges/skilled.png",
  warrior: "/badges/pro.png",
  veteran: "/badges/veteran.png",
  tactician: "/badges/expert.png",
  elite: "/badges/warrior.png",
  conqueror: "/badges/elite.png",
  champion: "/badges/knight.png",
  immortal: "/badges/champion.png",
  grandmaster: "/badges/master.png",
  sovereign: "/badges/grandmaster.png",
  ludo_legend: "/badges/legendary.png",
  cosmic_emperor: "/badges/emperor.png",
  supreme_god: "/badges/god.png",
};

export function getBadgeIcon(key: string) {
  return BADGE_ICON_MAP[key] || "/badges/rookie.png";
}

export function getPlayerBadge(gamesPlayed: number): { icon: string; label: string; colorClass: string } {
  const gp = gamesPlayed || 0;
  if (gp >= 10000) return { icon: getBadgeIcon("supreme_god"), label: "Supreme God", colorClass: "text-fuchsia-400 font-black animate-pulse" };
  if (gp >= 5000) return { icon: getBadgeIcon("cosmic_emperor"), label: "Cosmic Emperor", colorClass: "text-pink-400 font-extrabold" };
  if (gp >= 3500) return { icon: getBadgeIcon("ludo_legend"), label: "Legendary", colorClass: "text-cyan-400 font-extrabold" };
  if (gp >= 2000) return { icon: getBadgeIcon("sovereign"), label: "Grandmaster", colorClass: "text-purple-400" };
  if (gp >= 1000) return { icon: getBadgeIcon("grandmaster"), label: "Master", colorClass: "text-amber-400" };
  if (gp >= 750) return { icon: getBadgeIcon("immortal"), label: "Champion", colorClass: "text-rose-500" };
  if (gp >= 500) return { icon: getBadgeIcon("champion"), label: "Knight", colorClass: "text-yellow-400" };
  if (gp >= 350) return { icon: getBadgeIcon("conqueror"), label: "Elite", colorClass: "text-orange-400" };
  if (gp >= 200) return { icon: getBadgeIcon("elite"), label: "Warrior", colorClass: "text-indigo-400" };
  if (gp >= 100) return { icon: getBadgeIcon("tactician"), label: "Expert", colorClass: "text-blue-400" };
  if (gp >= 50) return { icon: getBadgeIcon("veteran"), label: "Veteran", colorClass: "text-teal-400" };
  if (gp >= 25) return { icon: getBadgeIcon("warrior"), label: "Pro", colorClass: "text-red-400" };
  if (gp >= 10) return { icon: getBadgeIcon("challenger"), label: "Skilled", colorClass: "text-sky-400" };
  return { icon: getBadgeIcon("rookie"), label: "Rookie", colorClass: "text-emerald-500" };
}

export function getActivePlayerBadge(gamesPlayed: number, selectedBadgeKey?: string): { icon: string; label: string; colorClass: string } {
  const gp = gamesPlayed || 0;
  if (selectedBadgeKey) {
    const found = ALL_BADGES_LIST.find((b) => b.key === selectedBadgeKey || b.label === selectedBadgeKey);
    if (found && (gp >= found.gamesRequired || selectedBadgeKey === "supreme_god" || selectedBadgeKey === "Supreme God")) {
      return { icon: found.icon, label: found.label, colorClass: found.colorClass };
    }
  }
  return getPlayerBadge(gp);
}

// v1.2.22: badge `label` is a stable English identifier (also used above
// to match a stored badge selection), so the display text is mapped here
// instead of changing `label`. Japanese matches the rank names in InfoTab.
const BADGE_LABEL_KEYS: Record<string, keyof Translations> = {
  'Rookie': 'badge_rookie',
  'Skilled': 'badge_skilled',
  'Pro': 'badge_pro',
  'Veteran': 'badge_veteran',
  'Expert': 'badge_expert',
  'Warrior': 'badge_warrior',
  'Elite': 'badge_elite',
  'Knight': 'badge_knight',
  'Champion': 'badge_champion',
  'Master': 'badge_master',
  'Grandmaster': 'badge_grandmaster',
  'Legendary': 'badge_legendary',
  'Cosmic Emperor': 'badge_cosmicEmperor',
  'Supreme God': 'badge_supremeGod',
};
export function badgeDisplayLabel(label: string, t: Translations): string {
  const key = BADGE_LABEL_KEYS[label];
  return key ? t[key] : label;
}

// Elo rating tiers (Kotaro, 2026-12-15). Ratings are PER GAME
// (user_ratings on the server), each starting at 0pt = Bronze;
// 200 points per tier. The server only stores the numbers
// (worker/src/rewards.ts) — tiers are a display concept and live here.
export type RatingTierKey = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'master';
export interface RatingTier {
  key: RatingTierKey;
  min: number;
  nextMin: number | null;
  colorClass: string;
  chipClass: string;
}
export const RATING_TIERS: RatingTier[] = [
  { key: 'bronze', min: 0, nextMin: 200, colorClass: 'text-orange-400', chipClass: 'text-orange-300 bg-orange-500/10 border-orange-500/40' },
  { key: 'silver', min: 200, nextMin: 400, colorClass: 'text-slate-300', chipClass: 'text-slate-200 bg-slate-400/10 border-slate-400/40' },
  { key: 'gold', min: 400, nextMin: 600, colorClass: 'text-amber-300', chipClass: 'text-amber-300 bg-amber-500/10 border-amber-500/40' },
  { key: 'platinum', min: 600, nextMin: 800, colorClass: 'text-teal-300', chipClass: 'text-teal-300 bg-teal-500/10 border-teal-500/40' },
  { key: 'diamond', min: 800, nextMin: 1000, colorClass: 'text-sky-300', chipClass: 'text-sky-300 bg-sky-500/10 border-sky-500/40' },
  { key: 'master', min: 1000, nextMin: null, colorClass: 'text-fuchsia-300', chipClass: 'text-fuchsia-300 bg-fuchsia-500/10 border-fuchsia-500/40' },
];
export function getRatingTier(rating: number): RatingTier {
  const r = typeof rating === 'number' && Number.isFinite(rating) ? rating : 0;
  let tier = RATING_TIERS[0];
  for (const t of RATING_TIERS) {
    if (r >= t.min) tier = t;
  }
  return tier;
}
const RATING_TIER_LABEL_KEYS: Record<RatingTierKey, keyof Translations> = {
  bronze: 'rating_bronze',
  silver: 'rating_silver',
  gold: 'rating_gold',
  platinum: 'rating_platinum',
  diamond: 'rating_diamond',
  master: 'rating_master',
};
export function ratingTierLabel(tier: RatingTier, t: Translations): string {
  return t[RATING_TIER_LABEL_KEYS[tier.key]];
}

/** A player's rating in one game from their ratings map; unrated
    games (no ranked match yet) read as the 0pt starting value.
    `game === 'total'` (or absent) gives the total summed across
    all games (unplayed games add 0). */
export function ratingForGame(
  ratings: Record<string, number> | undefined,
  game: string | null | undefined,
  fallbackTotal?: number,
): number {
  if (game && game !== 'total' && game !== 'best') {
    const r = ratings?.[game];
    return typeof r === 'number' ? r : 0;
  }
  const values = ratings ? Object.values(ratings).filter((v) => typeof v === 'number') : [];
  if (values.length > 0) return values.reduce((a, b) => a + b, 0);
  return typeof fallbackTotal === 'number' ? fallbackTotal : 0;
}

export function getPlayerLevel(exp: number): { level: number; currentExp: number; nextLevelExp: number; percent: number; levelTotalExp: number } {
  const totalExp = Math.max(0, exp || 0);
  const level = Math.floor((1 + Math.sqrt(1 + totalExp / 37.5)) / 2);
  const currentLevelBaseExp = 150 * (level - 1) * level;
  const nextLevelBaseExp = 150 * level * (level + 1);
  const currentExpInLevel = totalExp - currentLevelBaseExp;
  const expNeededForNextLevel = nextLevelBaseExp - currentLevelBaseExp;
  const percent = Math.min(100, Math.max(0, Math.round((currentExpInLevel / expNeededForNextLevel) * 100)));
  return { level, currentExp: currentExpInLevel, nextLevelExp: expNeededForNextLevel, percent, levelTotalExp: nextLevelBaseExp };
}

// v1.2.22: known client/server error strings, mapped to translations.
// The Worker returns English errors (see worker/src/auth.ts err() and the
// game validators); client validation throws its own English messages.
// A single trailing '.' is stripped before lookup (client messages end
// with one, server messages do not). Unknown messages pass through
// unchanged — technical errors (version conflicts, state mismatches)
// stay in English rather than showing a wrong translation.
const ERROR_MESSAGE_KEYS: Record<string, keyof Translations> = {
  'invalid username or password': 'error_invalidCredentials',
  'username already taken': 'error_serverUsernameTaken',
  'username must be 2-15 chars of lowercase letters, digits, or _': 'error_usernameRules',
  'Username must be 2-15 characters: lowercase letters, numbers and _ only': 'error_usernameRulesClient',
  'password must be at least 8 characters': 'error_passwordShort',
  'Password must be at least 8 characters': 'error_passwordShortClient',
  'new password must be at least 8 characters': 'error_newPasswordShort',
  'New password must be at least 8 characters': 'error_newPasswordShortClient',
  'current password is incorrect': 'error_currentPasswordWrong',
  'insufficient coins': 'error_insufficientCoins',
  'room is full (4 players maximum)': 'error_serverRoomFull',
  'room not found': 'error_roomNotFound',
  // v1.4.10: client-thrown / bot-add errors that reach the user via
  // getFriendlyErrorMessage (setError banner / solo-play localError).
  // Keys are defined in i18n.ts by the coordinator; the map keys match
  // the raw strings with any trailing '.' stripped (see lookup below).
  'Invalid player identifier': 'error_invalidPlayerId',
  'Room ID is required': 'error_botRoomIdRequired',
  'Cannot add bot once game has started': 'error_gameStarted',
  'Cannot add bot to a room with an entry fee': 'error_botEntryFee',
  'Room is already full': 'error_botRoomFull',
  'not your turn': 'error_notYourTurn',
  'game has already finished': 'error_gameFinished',
  'this game has already finished': 'error_gameFinished2',
  'not a participant of this room': 'error_notParticipant',
  'not a participant': 'error_notParticipant2',
  'already friends': 'error_alreadyFriends',
  'request already sent': 'error_requestAlreadySent',
  'cannot add yourself': 'error_cannotAddSelf',
  'spin is on cooldown': 'error_spinCooldown',
  'already claimed': 'error_alreadyClaimed',
  'already owned': 'error_alreadyOwned',
  'unknown skin': 'error_unknownSkin',
  'unauthorized': 'error_unauthorized',
  'admin required': 'error_adminRequired',
  'not found': 'error_notFound',
  'user not found': 'error_userNotFound',
  'internal error': 'error_internal',
  'login required': 'error_loginRequired',
  'version conflict, retry': 'error_versionConflict',
  'version mismatch': 'error_versionMismatch',
  'claim failed, please retry': 'error_claimFailed',
  'purchase failed, please retry': 'error_serverPurchaseFailed',
  'profile save failed, please retry': 'error_profileSaveFailed',
  'please retry': 'error_pleaseRetry',
  'avatar must be 200KB or less': 'error_avatarTooBig',
  'avatar must be a WebP, PNG or JPEG image': 'error_avatarFormat',
  'invalid admin password': 'error_invalidAdminPassword',
  'admin registration requires the admin password': 'error_adminPasswordRequired',
  'cannot gift yourself': 'error_cannotGiftSelf',
  'you cannot rejoin a game you have left': 'error_cannotRejoin',
  'only the host can start the game': 'error_onlyHostStart',
  'only the host can reset the room': 'error_onlyHostReset',
  'game is not in progress': 'error_notInProgress',
  'gift failed': 'error_giftFailed',
  'request failed': 'error_requestFailed',
  'Illegal Reversi move: it flips no discs': 'error_illegalReversi',
  'Illegal Go move: suicide is not allowed': 'error_illegalGoSuicide',
  'Illegal Checkers move': 'error_illegalCheckers',
  'Connect 4 column is full': 'error_connect4Full',
  'XOX cell is already taken': 'error_xoxTaken',
  'Reversi cell is already occupied': 'error_reversiOccupied',
  'Gomoku cell is already occupied': 'error_gomokuOccupied',
  'Go intersection is already occupied': 'error_goOccupied',
  'SOS cell is already filled': 'error_sosFilled',
  'Checkers: that piece is not yours': 'error_checkersNotYours',
  'Checkers: no piece on the from-square': 'error_checkersNoPiece',
  'Cannot pass while a legal Reversi move exists': 'error_cannotPassReversi',
  'dice already rolled for this turn': 'error_diceAlreadyRolled',
  'Invalid chess square': 'error_invalidChessSquare',
  'Chess FEN is invalid': 'error_chessFenInvalid',
};

export function getFriendlyErrorMessage(error: any): string {
  if (!error) return "";
  let rawMessage = "";
  if (typeof error === "string") {
    rawMessage = error;
  } else if (error instanceof Error) {
    rawMessage = error.message;
  } else {
    rawMessage = String(error);
  }
  const key = ERROR_MESSAGE_KEYS[rawMessage.trim().replace(/\.$/, '')];
  if (key) return getT(getLanguage())[key];
  return rawMessage;
}

// ---------------- Not available in v1 (friends / gifts / chat / push / admin) ----------------
// These used to be backed by the local server. In D1 v1 the
// Worker exposes no endpoints for them, so they throw instead of pretending to work.
// They are kept as named exports so existing call sites still compile.

// ---------------- Social (v1.2) ----------------
// Backed by worker/src/social.ts. Coins/EXP are server-authoritative: the
// client never sets them directly (see claimAchievement / claimLevelUpReward
// / purchaseSkin / sendGiftCoins for the validated money flows).

export async function getFriendsList(_uid: string): Promise<FriendItem[]> {
  const data = await api("/friends", { method: "GET" });
  return (data?.friends ?? []) as FriendItem[];
}

export async function updateUserSettings(_uid: string, fields: Partial<UserProfile>): Promise<any> {
  // Server ignores coins/exp/level/unlockedAchievements/lastClaimedLevel
  // (they change only via the validated endpoints below). Cosmetic and
  // profile fields are stored in skins_json.
  // v1.2.8: POST, not PATCH — the live static-asset layer answers PATCH
  // with a non-JSON 501, while POST reaches the Worker fine.
  // v1.2.10: returns the updated profile so the caller can refresh its
  // state (and the lobby header) without another round trip.
  const data = await api("/users/me/profile", { method: "POST", body: JSON.stringify(fields ?? {}) });
  invalidateSessionUser();
  return data?.user ?? null;
}

export async function clearForceLogoutToken(_uid: string): Promise<void> {
  // No-op in D1: force-logout deletes the session rows server-side, there
  // is no client token to clear.
}

export async function updateUserActiveStatus(_uid: string, isPlaying: boolean = false, playingGame: string = ""): Promise<void> {
  await api("/users/me/presence", {
    method: "POST",
    body: JSON.stringify({ isPlaying, playingGame }),
  });
}

export async function giftCoins(_fromUid: string, toUid: string, amount: number): Promise<{ success: boolean; error?: string }> {
  return sendGiftCoins(_fromUid, "", toUid, "", amount, "");
}

export async function sendGiftCoins(
  _fromUid: string,
  _fromUsername: string,
  toUid: string,
  _toUsername: string,
  amount: number,
  message: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const data = await api("/gifts", {
      method: "POST",
      body: JSON.stringify({ toUid, amount, message }),
    });
    invalidateSessionUser();
    return { success: data?.success === true };
  } catch (e: any) {
    return { success: false, error: e?.message ?? "gift failed" };
  }
}

export async function getUserGiftsHistory(_uid: string): Promise<GiftRecord[]> {
  const data = await api("/gifts", { method: "GET" });
  return (data?.gifts ?? []) as GiftRecord[];
}

export async function clearUserGiftsHistory(_uid: string): Promise<boolean> {
  await api("/gifts", { method: "DELETE" });
  return true;
}

export async function logCompletedMatch(_roomId: string, _winnerName: string, _entryFee: number): Promise<void> {
  // No-op in D1: finished rooms are the match history (GET /api/matches/recent).
}

export async function fetchRecentMatches(): Promise<MatchHistoryRecord[]> {
  const data = await api("/matches/recent", { method: "GET" });
  return (data?.matches ?? []) as MatchHistoryRecord[];
}

export async function addFriend(_currentUid: string, _currentUsername: string, targetUsername: string): Promise<{ success: boolean; error?: string }> {
  try {
    await api("/friends/request", { method: "POST", body: JSON.stringify({ username: targetUsername }) });
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e?.message ?? "request failed" };
  }
}

export async function deleteFriend(_currentUid: string, targetUid: string): Promise<void> {
  await api(`/friends/${encodeURIComponent(targetUid)}`, { method: "DELETE" });
}

export async function getLeaderboard(
  filter: "all" | "weekly" | "daily" | "rating" = "all",
  ratingGame?: string,
): Promise<any[]> {
  // Rating sort is per game: ratingGame is a game type, or 'best' /
  // omitted for the best rating across all games.
  const gameParam = filter === "rating" && ratingGame
    ? `&game=${encodeURIComponent(ratingGame)}`
    : "";
  const data = await api(`/leaderboard?filter=${filter}${gameParam}`, { method: "GET" });
  return data?.users ?? [];
}

/** Claim an achievement/quest reward. Server validates completion + once-only. */
export async function claimAchievement(achievementId: string): Promise<{ coins: number }> {
  const data = await api("/rewards/claim", { method: "POST", body: JSON.stringify({ achievementId }) });
  invalidateSessionUser();
  return { coins: data?.coins ?? 0 };
}

/** Claim a level-up bonus (1000 coins). Server checks the level + once-only. */
export async function claimLevelUpReward(level: number): Promise<{ coins: number }> {
  const data = await api("/rewards/level-up", { method: "POST", body: JSON.stringify({ level }) });
  invalidateSessionUser();
  return { coins: data?.coins ?? 0 };
}

/** Buy a cosmetic skin. Price is validated server-side; returns new balance. */
export async function purchaseSkin(type: string, skinKey: string): Promise<{ coins: number }> {
  const data = await api("/store/purchase", { method: "POST", body: JSON.stringify({ type, skinKey }) });
  invalidateSessionUser();
  return { coins: data?.coins ?? 0 };
}

/** Daily + lifetime stats for the quests/achievements UI. */
export async function getMyStats(): Promise<any> {
  const data = await api("/stats", { method: "GET" });
  return data ?? { daily: {}, lifetime: {} };
}

/** Daily spin: the server picks the prize and enforces the 24h cooldown. */
export async function dailySpin(): Promise<{ sectorIndex: number; coins: number }> {
  const data = await api("/spin", { method: "POST", body: JSON.stringify({}) });
  invalidateSessionUser();
  return { sectorIndex: data?.sectorIndex ?? 0, coins: data?.coins ?? 0 };
}

export interface LoginBonusState {
  /** Coins paid by this claim (0 when already claimed today). */
  coins: number;
  /** Consecutive JST login days including today. */
  consecutiveDays: number;
  /** Position in the 7-day cycle (1-7). */
  cycleDay: number;
  /** Reward table for cycle days 1-7. */
  rewards: number[];
  balance: number;
}

/**
 * Consecutive login bonus: the first call each JST day pays out,
 * repeat calls return the current state with coins: 0. The server
 * keys the payout on the JST day, so it can never pay twice.
 */
export async function claimLoginBonus(): Promise<LoginBonusState> {
  const data = await api("/login-bonus/claim", { method: "POST", body: JSON.stringify({}) });
  return {
    coins: data?.coins ?? 0,
    consecutiveDays: data?.consecutiveDays ?? 1,
    cycleDay: data?.cycleDay ?? 1,
    rewards: Array.isArray(data?.rewards) ? data.rewards : [100, 200, 300, 500, 700, 1000, 2000],
    balance: data?.balance ?? 0,
  };
}

export interface SeasonResultEntry {
  gameType: string;
  /** Final rating when the season ended. */
  rating: number;
  /** Highest rating reached that season (reward basis). */
  peak: number;
  reward: number;
}

export interface SeasonInfo {
  /** Current season key, YYYY-MM (JST calendar month). */
  season: string;
  /** Whole JST days until the reset, counting today. */
  daysLeft: number;
  /** Coins per game by peak tier index (Bronze..Master). */
  rewards: number[];
  /** Unclaimed season reward coins across all finished seasons. */
  unclaimedTotal: number;
  lastSeason: {
    season: string;
    totalReward: number;
    unclaimed: number;
    results: SeasonResultEntry[];
  } | null;
}

/** Rating season state: current month, days left, my last season. */
export async function getSeasonInfo(): Promise<SeasonInfo> {
  const data = await api("/season", { method: "GET" });
  return {
    season: typeof data?.season === "string" ? data.season : "",
    daysLeft: typeof data?.daysLeft === "number" ? data.daysLeft : 0,
    rewards: Array.isArray(data?.rewards) ? data.rewards : [0, 500, 1500, 3000, 6000, 12000],
    unclaimedTotal: typeof data?.unclaimedTotal === "number" ? data.unclaimedTotal : 0,
    lastSeason: data?.lastSeason ?? null,
  };
}

/**
 * Claim every unclaimed season reward. The server flips each claim
 * row atomically, so this can never pay twice; coins is 0 when
 * there was nothing to claim.
 */
export async function claimSeasonReward(): Promise<{ coins: number; balance: number }> {
  const data = await api("/season/claim", { method: "POST", body: JSON.stringify({}) });
  return { coins: data?.coins ?? 0, balance: data?.balance ?? 0 };
}

// ---------------- Admin console (v1.1) ----------------
// Backed by /api/admin/* — session admin (is_admin = 1) only.

export async function adminGetAllUsers(): Promise<AdminUserRecord[]> {
  const data = await api("/admin/users", { method: "GET" });
  const users = data?.users ?? [];
  return users.map((u: any) => ({
    uid: u.uid,
    username: u.username,
    coins: u.coins,
    exp: u.exp,
    gamesPlayed: u.gamesPlayed,
    wins: u.wins,
    losses: u.losses,
    createdAt: u.createdAt,
    is_admin: u.is_admin === true,
  }));
}

export async function adminUpdateUser(uid: string, fields: any): Promise<void> {
  await api(`/admin/users/${encodeURIComponent(uid)}`, {
    method: "POST",
    body: JSON.stringify(fields ?? {}),
  });
}

export async function adminForceLogoutUser(uid: string): Promise<void> {
  await api(`/admin/users/${encodeURIComponent(uid)}/force-logout`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function adminForceLogoutAllUsers(): Promise<void> {
  await api("/admin/users/force-logout-all", { method: "POST", body: JSON.stringify({}) });
}

export async function adminDeleteUser(uid: string): Promise<void> {
  await api(`/admin/users/${encodeURIComponent(uid)}`, { method: "DELETE" });
}

export async function adminGetAllRooms(): Promise<any[]> {
  const data = await api("/admin/rooms", { method: "GET" });
  return data?.rooms ?? [];
}

export async function adminDeleteRoom(roomId: string): Promise<void> {
  await api(`/admin/rooms/${encodeURIComponent(roomId)}`, { method: "DELETE" });
}

export async function adminDeleteAllRooms(): Promise<void> {
  await api("/admin/rooms", { method: "DELETE" });
}

export async function adminGetGlobalSettings(): Promise<any> {
  const data = await api("/admin/settings", { method: "GET" });
  return data?.settings ?? {};
}

export async function adminUpdateGlobalSettings(settings: any): Promise<void> {
  await api("/admin/settings", { method: "PUT", body: JSON.stringify(settings ?? {}) });
}

export async function getGlobalSettings(): Promise<any> {
  const data = await api("/settings", { method: "GET" });
  return data?.settings ?? {};
}

// ---------------- Notifications / invites / friend requests (v1.2) ----------------

export async function sendGameInvite(_fromUid: string, _fromUsername: string, toUid: string, roomId: string, gameType?: string): Promise<void> {
  await api("/invites", { method: "POST", body: JSON.stringify({ toUid, roomId, gameType }) });
}

/**
 * Polls GET /api/notifications every 5s (same cadence family as the 1.5s
 * room polling) and calls back with the pending notifications. Returns an
 * unsubscribe function.
 */
export function subscribeNotifications(_uid: string, callback: (notifications: GameInviteNotification[]) => void): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastKey = '';
  const poll = async () => {
    try {
      const data = await api("/notifications", { method: "GET" });
      if (stopped) return;
      // All notifications (pending + handled) — the lobby dropdown shows
      // handled ones with their status, and the badge counts unread.
      // v1.2.10: only call back when the list actually changed — the old
      // code fired a new array every 5s and re-rendered the whole lobby
      // even when nothing happened.
      const list = (data?.notifications ?? []) as GameInviteNotification[];
      const key = JSON.stringify(list);
      if (key === lastKey) return;
      lastKey = key;
      callback(list);
    } catch {
      // Transient network/D1 hiccup — keep polling.
    }
  };
  void poll();
  timer = setInterval(() => { void poll(); }, 5000);
  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
  };
}

export async function removeNotification(_userId: string, notificationId: string): Promise<void> {
  await api(`/notifications/${encodeURIComponent(notificationId)}`, { method: "DELETE" });
}

export async function clearAllNotifications(_userId: string): Promise<void> {
  await api("/notifications", { method: "DELETE" });
}

export async function updateNotificationStatus(_userId: string, notificationId: string, status: "pending" | "accepted" | "rejected"): Promise<void> {
  await api(`/notifications/${encodeURIComponent(notificationId)}/status`, {
    method: "POST",
    body: JSON.stringify({ status }),
  });
}

export async function markNotificationsAsRead(_userId: string, notificationIds: string[]): Promise<void> {
  await Promise.all(notificationIds.map((id) =>
    api(`/notifications/${encodeURIComponent(id)}/status`, { method: "POST", body: JSON.stringify({ status: "read" }) }).catch(() => null),
  ));
}

export async function searchUserByUsername(username: string): Promise<UserProfile | null> {
  try {
    const data = await api(`/users/search?username=${encodeURIComponent(username)}`, { method: "GET" });
    const u = data?.user;
    if (!u) return null;
    return {
      uid: u.uid, username: u.username, coins: u.coins ?? 5000, exp: u.exp ?? 0,
      level: u.level ?? 1, gamesPlayed: u.gamesPlayed ?? 0, wins: u.wins ?? 0,
      losses: u.losses ?? 0, is_admin: u.is_admin === true,
    } as UserProfile;
  } catch {
    return null;
  }
}

export async function sendFriendRequest(_fromUid: string, _fromUsername: string, toUid: string): Promise<void> {
  await api("/friends/request", { method: "POST", body: JSON.stringify({ toUid }) });
}

export async function acceptFriendRequest(
  _currentUid: string,
  _currentUsername: string,
  targetUid: string,
  _targetUsername: string,
  notificationId: string
): Promise<void> {
  await api("/friends/accept", { method: "POST", body: JSON.stringify({ notificationId, fromUid: targetUid }) });
}

export async function rejectFriendRequest(_userId: string, notificationId: string): Promise<void> {
  await api("/friends/reject", { method: "POST", body: JSON.stringify({ notificationId }) });
}

export async function cancelFriendRequest(_fromUid: string, toUid: string): Promise<void> {
  await api("/friends/cancel", { method: "POST", body: JSON.stringify({ toUid }) });
}

export async function notifyFriendsOnline(_uid: string, _username: string): Promise<void> {
  // No-op in D1: online status is derived from last_active, updated by
  // updateUserActiveStatus on login / entering a game.
}

export async function toggleFavoriteFriend(_uid: string, friendId: string, isFavorite: boolean): Promise<void> {
  await api(`/friends/${encodeURIComponent(friendId)}/favorite`, {
    method: "POST",
    body: JSON.stringify({ favorite: isFavorite }),
  });
}

export async function sendRoomChatMessage(roomId: string, text: string): Promise<void> {
  await api(`/rooms/${encodeURIComponent(roomId.toUpperCase())}/chat`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export async function getRoomChatMessages(roomId: string, since: number = 0): Promise<any[]> {
  const data = await api(`/rooms/${encodeURIComponent(roomId.toUpperCase())}/chat?since=${since}`, { method: "GET" });
  return data?.messages ?? [];
}

export function getIsQuotaExceeded(): boolean {
  return false;
}

export function setIsQuotaExceeded(_exceeded: boolean = true): void {
  // No-op in D1 v1: there is no quota to track.
}
