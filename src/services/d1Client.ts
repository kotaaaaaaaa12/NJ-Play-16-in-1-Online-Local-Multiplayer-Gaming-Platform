// NJ Play D1 v1 — the ONLY backend client.
// All API calls go to the Cloudflare Worker (/api/*) backed by D1.
// Auth is a HttpOnly session cookie; there is NO guest mode, NO email,
// NO third-party login, and NO localStorage auth keys in v1.
// Every fetch uses credentials: "include" and throws Error with the
// server's {error} message on any non-OK response.

export interface SessionUser {
  uid: string;
  username: string;
  coins: number;
  exp?: number;
  level?: number;
  gamesPlayed?: number;
  wins?: number;
  losses?: number;
  is_admin?: boolean;
}

export interface UserProfile {
  uid?: string;
  username: string;
  createdAt?: any;
  coins?: number;
  streak?: number;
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
  level?: number;
  lastClaimedLevel?: number;
  titleSelected?: string;
  diceSkin?: string;
  coinSkin?: string;
  boardSkin?: string;
  borderSkin?: string;
  themeTemplate?: string;
  ownedDiceSkins?: string[];
  ownedCoinSkins?: string[];
  ownedBoardSkins?: string[];
  ownedBorderSkins?: string[];
  ownedThemeTemplates?: string[];
  unlockedAchievements?: string[];
  claimedAchievements?: string[];
  badges?: string[];
  selectedBadgeKey?: string;
  favoriteFriends?: string[];
  lastActive?: number;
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
  isPlaying?: boolean;
  playingGame?: string;
  selectedBadgeKey?: string;
  bio?: string;
  exp?: number;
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
  return text ? JSON.parse(text) : null;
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
    level: u.level ?? 1,
    gamesPlayed: u.gamesPlayed ?? 0,
    wins: u.wins ?? 0,
    losses: u.losses ?? 0,
    is_admin: u.is_admin === true,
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
 * v1 has no per-user profile endpoint: returns the session user's profile.
 * The uid argument is accepted for call-site compatibility and ignored.
 */
export async function getUserProfile(_uid: string): Promise<UserProfile | null> {
  const me = await getSessionUser();
  if (!me) return null;
  return {
    uid: me.uid,
    username: me.username,
    coins: me.coins,
    exp: me.exp ?? 0,
    level: me.level ?? 1,
    gamesPlayed: me.gamesPlayed ?? 0,
    wins: me.wins ?? 0,
    losses: me.losses ?? 0,
    is_admin: me.is_admin === true,
  };
}

/** Username change is not supported in v1. */
export async function updateUsername(
  _uid: string,
  _newUsername: string,
  _gender?: string,
  _bio?: string
): Promise<void> {
  throw new Error("username change is not available in v1");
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
  { key: "rookie", emoji: "🌱", icon: "/badges/rookie.png", label: "Rookie", gamesRequired: 0, colorClass: "text-emerald-500" },
  { key: "challenger", emoji: "⭐", icon: "/badges/skilled.png", label: "Skilled", gamesRequired: 10, colorClass: "text-sky-400" },
  { key: "warrior", emoji: "⚔️", icon: "/badges/pro.png", label: "Pro", gamesRequired: 25, colorClass: "text-red-400" },
  { key: "veteran", emoji: "⭐⭐", icon: "/badges/veteran.png", label: "Veteran", gamesRequired: 50, colorClass: "text-teal-400" },
  { key: "tactician", emoji: "🧠", icon: "/badges/expert.png", label: "Expert", gamesRequired: 100, colorClass: "text-blue-400" },
  { key: "elite", emoji: "⭐⭐⭐", icon: "/badges/warrior.png", label: "Warrior", gamesRequired: 200, colorClass: "text-indigo-400" },
  { key: "conqueror", emoji: "🛡️", icon: "/badges/elite.png", label: "Elite", gamesRequired: 350, colorClass: "text-orange-400" },
  { key: "champion", emoji: "🏆", icon: "/badges/knight.png", label: "Knight", gamesRequired: 500, colorClass: "text-yellow-400" },
  { key: "immortal", emoji: "🔥", icon: "/badges/champion.png", label: "Champion", gamesRequired: 750, colorClass: "text-rose-500" },
  { key: "grandmaster", emoji: "👑", icon: "/badges/master.png", label: "Master", gamesRequired: 1000, colorClass: "text-amber-400" },
  { key: "sovereign", emoji: "🧙‍♂️", icon: "/badges/grandmaster.png", label: "Grandmaster", gamesRequired: 2000, colorClass: "text-purple-400" },
  { key: "ludo_legend", emoji: "💎", icon: "/badges/legendary.png", label: "Legendary", gamesRequired: 3500, colorClass: "text-cyan-400" },
  { key: "cosmic_emperor", emoji: "🌌", icon: "/badges/emperor.png", label: "Cosmic Emperor", gamesRequired: 5000, colorClass: "text-pink-400" },
  { key: "supreme_god", emoji: "⚡", icon: "/badges/god.png", label: "Supreme God", gamesRequired: 10000, colorClass: "text-fuchsia-400 animate-pulse" },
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
  return rawMessage;
}

// ---------------- Not available in v1 (friends / gifts / chat / push / admin) ----------------
// These used to be backed by the local server. In D1 v1 the
// Worker exposes no endpoints for them, so they throw instead of pretending to work.
// They are kept as named exports so existing call sites still compile.

const NOT_IN_V1 = "not available in v1";

export async function loginWithGooglePopup(): Promise<{ uid: string; isNewUser: boolean; email?: string; photoURL?: string }> {
  throw new Error(`Google login is ${NOT_IN_V1}`);
}

export async function loginWithApplePopup(): Promise<{ uid: string; isNewUser: boolean; email?: string; photoURL?: string }> {
  throw new Error(`Apple login is ${NOT_IN_V1}`);
}

export async function createGoogleUserProfile(_uid: string, _username: string, _email: string, _photoURL?: string): Promise<void> {
  throw new Error(`Google login is ${NOT_IN_V1}`);
}

export async function getFriendsList(_uid: string): Promise<FriendItem[]> {
  throw new Error(`friends are ${NOT_IN_V1}`);
}

export async function updateUserSettings(_uid: string, _fields: Partial<UserProfile>): Promise<void> {
  throw new Error(`profile settings are ${NOT_IN_V1}`);
}

export async function clearForceLogoutToken(_uid: string): Promise<void> {
  throw new Error(`admin force-logout is ${NOT_IN_V1}`);
}

export async function updateUserActiveStatus(_uid: string, _isPlaying: boolean = false, _playingGame: string = ""): Promise<void> {
  throw new Error(`presence status is ${NOT_IN_V1}`);
}

export async function giftCoins(_fromUid: string, _toUid: string, _amount: number): Promise<{ success: boolean; error?: string }> {
  throw new Error(`gifts are ${NOT_IN_V1}`);
}

export async function sendGiftCoins(
  _fromUid: string,
  _fromUsername: string,
  _toUid: string,
  _toUsername: string,
  _amount: number,
  _message: string
): Promise<{ success: boolean; error?: string }> {
  throw new Error(`gifts are ${NOT_IN_V1}`);
}

export async function getUserGiftsHistory(_uid: string): Promise<GiftRecord[]> {
  throw new Error(`gifts are ${NOT_IN_V1}`);
}

export async function clearUserGiftsHistory(_uid: string): Promise<boolean> {
  throw new Error(`gifts are ${NOT_IN_V1}`);
}

export async function logCompletedMatch(_roomId: string, _winnerName: string, _entryFee: number): Promise<void> {
  throw new Error(`match history is ${NOT_IN_V1}`);
}

export async function fetchRecentMatches(): Promise<MatchHistoryRecord[]> {
  throw new Error(`match history is ${NOT_IN_V1}`);
}

export async function addFriend(_currentUid: string, _currentUsername: string, _targetUsername: string): Promise<{ success: boolean; error?: string }> {
  throw new Error(`friends are ${NOT_IN_V1}`);
}

export async function deleteFriend(_currentUid: string, _targetUid: string): Promise<void> {
  throw new Error(`friends are ${NOT_IN_V1}`);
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
    method: "PATCH",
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

export async function sendGameInvite(_fromUid: string, _fromUsername: string, _toUid: string, _roomId: string, _gameType?: string): Promise<void> {
  throw new Error(`game invites are ${NOT_IN_V1}`);
}

export function subscribeNotifications(_uid: string, _callback: (notifications: GameInviteNotification[]) => void): () => void {
  throw new Error(`notifications are ${NOT_IN_V1}`);
}

export async function removeNotification(_userId: string, _notificationId: string): Promise<void> {
  throw new Error(`notifications are ${NOT_IN_V1}`);
}

export async function clearAllNotifications(_userId: string): Promise<void> {
  throw new Error(`notifications are ${NOT_IN_V1}`);
}

export async function updateNotificationStatus(_userId: string, _notificationId: string, _status: "pending" | "accepted" | "rejected"): Promise<void> {
  throw new Error(`notifications are ${NOT_IN_V1}`);
}

export async function markNotificationsAsRead(_userId: string, _notificationIds: string[]): Promise<void> {
  throw new Error(`notifications are ${NOT_IN_V1}`);
}

export async function searchUserByUsername(_username: string): Promise<UserProfile | null> {
  throw new Error(`user search is ${NOT_IN_V1}`);
}

export async function sendFriendRequest(_fromUid: string, _fromUsername: string, _toUid: string): Promise<void> {
  throw new Error(`friends are ${NOT_IN_V1}`);
}

export async function acceptFriendRequest(
  _currentUid: string,
  _currentUsername: string,
  _targetUid: string,
  _targetUsername: string,
  _notificationId: string
): Promise<void> {
  throw new Error(`friends are ${NOT_IN_V1}`);
}

export async function rejectFriendRequest(_userId: string, _notificationId: string): Promise<void> {
  throw new Error(`friends are ${NOT_IN_V1}`);
}

export async function cancelFriendRequest(_fromUid: string, _toUid: string): Promise<void> {
  throw new Error(`friends are ${NOT_IN_V1}`);
}

export async function notifyFriendsOnline(_uid: string, _username: string): Promise<void> {
  throw new Error(`friends are ${NOT_IN_V1}`);
}

export async function toggleFavoriteFriend(_uid: string, _friendId: string, _isFavorite: boolean): Promise<void> {
  throw new Error(`friends are ${NOT_IN_V1}`);
}

export function getIsQuotaExceeded(): boolean {
  return false;
}

export function setIsQuotaExceeded(_exceeded: boolean = true): void {
  // No-op in D1 v1: there is no quota to track.
}
