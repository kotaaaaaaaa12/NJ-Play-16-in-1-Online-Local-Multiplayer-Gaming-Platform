import { detectCountry } from "../utils/gameUtils";
import { safeStorage } from "./storage";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface UserProfile {
  uid?: string;
  username: string;
  email?: string;
  savedPassword?: string;
  createdAt: any;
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
  forceLogoutToken?: number;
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
  email: string;
  savedPassword?: string;
  createdAt?: any;
  coins?: number;
  exp?: number;
  gamesPlayed?: number;
  wins?: number;
  losses?: number;
  gender?: string;
  bio?: string;
  photoURL?: string;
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

export function getVictoryChaseRewards(
  totalPlayersCount: number,
  rankIndex: number,
  entryFee: number = 500,
  isDraw: boolean = false
): { coins: number; exp: number } {
  if (isDraw) {
    return { coins: entryFee, exp: 25 };
  }

  const pCount = Math.max(2, Math.min(4, totalPlayersCount));
  const rank = Math.max(0, rankIndex);

  if (pCount === 2) {
    if (rank === 0) return { coins: Math.round(entryFee * 2), exp: 75 };
    return { coins: 0, exp: 25 };
  }

  if (pCount === 3) {
    if (rank === 0) return { coins: Math.round(entryFee * 1.8), exp: 100 };
    if (rank === 1) return { coins: Math.round(entryFee * 1.2), exp: 50 };
    return { coins: 0, exp: 25 };
  }

  // 4 Players
  if (rank === 0) return { coins: Math.round(entryFee * 2.0), exp: 125 };
  if (rank === 1) return { coins: Math.round(entryFee * 1.2), exp: 75 };
  if (rank === 2) return { coins: Math.round(entryFee * 0.8), exp: 50 };
  return { coins: 0, exp: 25 };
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

export function getIsQuotaExceeded(): boolean {
  return false;
}

export function setIsQuotaExceeded(_exceeded: boolean = true): void {
  // No-op in local mode
}

export function handleFirestoreError(error: unknown, _operationType: OperationType, _path: string | null) {
  const rawMsg = error instanceof Error ? error.message : String(error);
  console.error("Local Database Error:", rawMsg);
  throw new Error(getFriendlyErrorMessage(rawMsg) || rawMsg);
}

export function getActiveUid(): string {
  const email = safeStorage.getItem("ludo_custom_auth_email");
  const customUid = safeStorage.getItem("ludo_custom_auth_uid");
  if (email && customUid && !customUid.startsWith("guest_")) {
    return customUid;
  }
  // For guests, use tab-specific sessionStorage so multiple tabs on the same computer are separate players
  if (typeof window !== "undefined" && window.sessionStorage) {
    let tabUid = window.sessionStorage.getItem("ludo_tab_guest_uid");
    if (!tabUid) {
      tabUid = "guest_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 7);
      window.sessionStorage.setItem("ludo_tab_guest_uid", tabUid);
    }
    return tabUid;
  }
  if (customUid) return customUid;
  const guestId = "guest_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 7);
  safeStorage.setItem("ludo_custom_auth_uid", guestId);
  return guestId;
}

// Mock auth object for compatibility
export const auth = {
  get currentUser(): { uid: string; email?: string; emailVerified?: boolean; isAnonymous: boolean; photoURL?: string } | null {
    const uid = getActiveUid();
    const email = safeStorage.getItem("ludo_custom_auth_email");
    if (!uid) return null;
    return {
      uid,
      email: email || undefined,
      emailVerified: true,
      isAnonymous: uid.startsWith("guest_"),
    };
  },
  onAuthStateChanged(callback: (user: any) => void): () => void {
    callback(auth.currentUser);
    return () => {};
  },
};

export function onAuthStateChanged(_auth: any, callback: (user: any) => void): () => void {
  callback(auth.currentUser);
  return () => {};
}

// Mock db object for backward compatibility
export const db = {};

// Resolves signed in player UID
export async function ensureSignedIn(): Promise<string> {
  return getActiveUid();
}

// User Registration
export async function registerWithEmail(email: string, password: string, username: string): Promise<string> {
  const detected = detectCountry();
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: (email || "").trim(),
      password: password || "",
      username: (username || "").trim(),
      countryFlag: detected.flag,
      countryName: detected.name,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to register account.");
  }

  safeStorage.setItem("ludo_custom_auth_uid", data.uid);
  safeStorage.setItem("ludo_custom_auth_username", data.user.username);
  if (data.user.email) {
    safeStorage.setItem("ludo_custom_auth_email", data.user.email);
  }
  return data.uid;
}

// Check if username is available
export async function isUsernameAvailable(username: string, excludeUid?: string): Promise<boolean> {
  try {
    const url = `/api/auth/is-username-available?username=${encodeURIComponent(username || "")}${excludeUid ? `&excludeUid=${encodeURIComponent(excludeUid)}` : ""}`;
    const res = await fetch(url);
    if (!res.ok) return false;
    const data = await res.json();
    return !!data.available;
  } catch (err) {
    console.error("Username check error:", err);
    return false;
  }
}

// Update registered username & profile
export async function updateUsername(uid: string, newUsername: string, gender?: string, bio?: string): Promise<void> {
  const cleanName = (newUsername || "").trim().toLowerCase();
  const res = await fetch(`/api/auth/profile/${encodeURIComponent(uid)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: cleanName,
      gender: gender !== undefined ? gender : "",
      bio: bio !== undefined ? bio : "",
    }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Failed to update profile.");
  }
  safeStorage.setItem("ludo_custom_auth_username", cleanName);
}

// User Sign In
export async function loginWithEmail(emailOrUsername: string, password: string): Promise<string> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      emailOrUsername: (emailOrUsername || "").trim(),
      password: (password || "").trim(),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Login failed.");
  }

  safeStorage.removeItem("ludo_explicit_logout");
  safeStorage.setItem("ludo_custom_auth_uid", data.uid);
  safeStorage.setItem("ludo_custom_auth_username", data.username);
  if (data.email) {
    safeStorage.setItem("ludo_custom_auth_email", data.email);
  }
  return data.uid;
}

// Simulated local Google Sign-in popup
export async function loginWithGooglePopup(): Promise<{ uid: string; isNewUser: boolean; email?: string; photoURL?: string }> {
  const defaultUid = "google_user_" + Math.random().toString(36).substring(2, 8);
  return {
    uid: defaultUid,
    isNewUser: true,
    email: "player@google.com",
    photoURL: "",
  };
}

// Simulated local Apple Sign-in popup
export async function loginWithApplePopup(): Promise<{ uid: string; isNewUser: boolean; email?: string; photoURL?: string }> {
  const defaultUid = "apple_user_" + Math.random().toString(36).substring(2, 8);
  return {
    uid: defaultUid,
    isNewUser: true,
    email: "player@apple.com",
    photoURL: "",
  };
}

// Complete profile
export async function createGoogleUserProfile(uid: string, username: string, email: string, photoURL?: string): Promise<void> {
  const detected = detectCountry();
  const res = await fetch(`/api/auth/profile/${encodeURIComponent(uid)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: (username || "").trim().toLowerCase(),
      email: (email || "").trim().toLowerCase(),
      photoURL: photoURL || "",
      countryFlag: detected.flag,
      countryName: detected.name,
    }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Failed to create user profile.");
  }
}

// Update password
export async function updateUserPassword(uid: string, newPassword: string): Promise<void> {
  const res = await fetch("/api/auth/password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ uid, newPassword }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Failed to update password.");
  }
}

// Sign out
export async function logoutUser(): Promise<void> {
  safeStorage.setItem("ludo_explicit_logout", "true");
  safeStorage.removeItem("ludo_custom_auth_uid");
  safeStorage.removeItem("ludo_custom_auth_username");
  safeStorage.removeItem("ludo_custom_auth_email");
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("profile_cache_") || k.startsWith("ludo_custom_") || k === "ludo_user_uid")) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => safeStorage.removeItem(k));
  } catch (e) {}
}

// Fetch Profile
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const res = await fetch(`/api/auth/profile/${encodeURIComponent(uid)}`);
    if (res.ok) {
      const data = await res.json();
      if (data.profile) {
        safeStorage.setItem("profile_cache_" + uid, JSON.stringify(data.profile));
        return data.profile as UserProfile;
      }
    }
  } catch (e) {
    console.warn("Local profile fetch error, fallback to cache:", e);
  }

  const cached = safeStorage.getItem("profile_cache_" + uid);
  if (cached) {
    try {
      return JSON.parse(cached) as UserProfile;
    } catch (e) {}
  }

  const detected = detectCountry();
  const customUsername = safeStorage.getItem("ludo_custom_auth_username") || "Guest_" + uid.substring(0, 5);
  return {
    uid,
    username: customUsername,
    createdAt: new Date().toISOString(),
    coins: 5000,
    gamesPlayed: 0,
    wins: 0,
    exp: 0,
    countryFlag: detected.flag,
    countryName: detected.name,
    badges: ["rookie"],
    selectedBadgeKey: "rookie",
    ownedDiceSkins: ["classic"],
    ownedCoinSkins: ["classic"],
    ownedBoardSkins: ["classic"],
    diceSkin: "classic",
    coinSkin: "classic",
    boardSkin: "classic",
  } as UserProfile;
}

// Fetch Friends list
export async function getFriendsList(uid: string): Promise<FriendItem[]> {
  try {
    const res = await fetch(`/api/friends/${encodeURIComponent(uid)}`);
    if (res.ok) {
      const data = await res.json();
      return data.friends || [];
    }
  } catch (err) {
    console.error("Get friends error:", err);
  }
  return [];
}

// Update user settings
export async function updateUserSettings(uid: string, fields: Partial<UserProfile>): Promise<void> {
  try {
    const cachedStr = safeStorage.getItem("profile_cache_" + uid);
    let cachedProfile: Partial<UserProfile> = {};
    if (cachedStr) {
      try {
        cachedProfile = JSON.parse(cachedStr);
      } catch (e) {}
    }
    const updatedProfile = { ...cachedProfile, ...fields, uid };
    safeStorage.setItem("profile_cache_" + uid, JSON.stringify(updatedProfile));

    await fetch(`/api/auth/profile/${encodeURIComponent(uid)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
  } catch (err) {
    console.warn("updateUserSettings error:", err);
  }
}

export async function clearForceLogoutToken(uid: string): Promise<void> {
  try {
    await fetch(`/api/auth/profile/${encodeURIComponent(uid)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ forceLogoutToken: null }),
    });
  } catch (err) {
    console.error("clearForceLogoutToken error:", err);
  }
}

export async function updateUserActiveStatus(_uid: string, _isPlaying: boolean = false, _playingGame: string = ""): Promise<void> {
  return;
}

// Gift coins
export async function giftCoins(fromUid: string, toUid: string, amount: number): Promise<{ success: boolean; error?: string }> {
  return sendGiftCoins(fromUid, "Player", toUid, "Friend", amount, "");
}

export async function sendGiftCoins(
  fromUid: string,
  fromUsername: string,
  toUid: string,
  toUsername: string,
  amount: number,
  message: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch("/api/gifts/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromUid,
        fromUsername,
        toUid,
        toUsername,
        amount,
        message,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || "Failed to gift coins." };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to send gift." };
  }
}

export async function getUserGiftsHistory(uid: string): Promise<GiftRecord[]> {
  try {
    const res = await fetch(`/api/gifts/history/${encodeURIComponent(uid)}`);
    if (res.ok) {
      const data = await res.json();
      return data.history || [];
    }
  } catch (e) {
    console.error("Error fetching gifts history:", e);
  }
  return [];
}

export async function clearUserGiftsHistory(uid: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/gifts/history/${encodeURIComponent(uid)}`, { method: "DELETE" });
    return res.ok;
  } catch (err) {
    console.error("Error clearing user gifts history:", err);
    return false;
  }
}

// Match log
export async function logCompletedMatch(roomId: string, winnerName: string, entryFee: number): Promise<void> {
  try {
    await fetch("/api/matches/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, winnerName, entryFee }),
    });
  } catch (err) {
    console.error("Log match error:", err);
  }
}

export async function fetchRecentMatches(): Promise<MatchHistoryRecord[]> {
  try {
    const res = await fetch("/api/matches/recent");
    if (res.ok) {
      const data = await res.json();
      return data.matches || [];
    }
  } catch (err) {
    console.error("Fetch recent matches error:", err);
  }
  return [];
}

// Friends
export async function addFriend(currentUid: string, currentUsername: string, targetUsername: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch("/api/friends/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentUid, currentUsername, targetUsername }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || "Failed to add friend." };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to add friend." };
  }
}

export async function deleteFriend(currentUid: string, targetUid: string): Promise<void> {
  try {
    await fetch("/api/friends/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentUid, targetUid }),
    });
  } catch (err) {
    console.error("Delete friend error:", err);
  }
}

// Admin operations
export async function adminGetAllUsers(): Promise<AdminUserRecord[]> {
  try {
    const res = await fetch("/api/admin/users");
    if (res.ok) {
      const data = await res.json();
      return data.users || [];
    }
  } catch (err) {
    console.warn("Admin list users failure:", err);
  }
  return [];
}

export async function adminUpdateUser(
  uid: string,
  username: string,
  email: string,
  password?: string,
  coins?: number,
  wins?: number,
  losses?: number,
  exp?: number
): Promise<void> {
  const fields: any = { username, email };
  if (password) fields.savedPassword = password;
  if (typeof coins === "number") fields.coins = coins;
  if (typeof wins === "number") fields.wins = wins;
  if (typeof losses === "number") fields.losses = losses;
  if (typeof exp === "number") {
    fields.exp = exp;
    fields.level = getPlayerLevel(exp).level;
  }
  if (typeof wins === "number" || typeof losses === "number") {
    fields.gamesPlayed = (wins || 0) + (losses || 0);
  }

  const res = await fetch(`/api/admin/users/${encodeURIComponent(uid)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
  if (!res.ok) {
    throw new Error("Failed to update user in admin.");
  }
}

export async function adminForceLogoutUser(uid: string): Promise<void> {
  await fetch("/api/admin/force-logout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ uid }),
  });
}

export async function adminDeleteUser(uid: string): Promise<void> {
  await fetch(`/api/admin/users/${encodeURIComponent(uid)}`, { method: "DELETE" });
}

export async function adminGetAllRooms(): Promise<any[]> {
  try {
    const res = await fetch("/api/admin/rooms");
    if (res.ok) {
      const data = await res.json();
      return data.rooms || [];
    }
  } catch (err) {
    console.warn("Error reading rooms for admin:", err);
  }
  return [];
}

export async function adminDeleteRoom(roomId: string): Promise<void> {
  await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, { method: "DELETE" });
}

export async function adminGetGlobalSettings(): Promise<any> {
  try {
    const res = await fetch("/api/admin/global-settings");
    if (res.ok) {
      const data = await res.json();
      return data.settings || { storePricingTarget: 1, pageTheme: "dark" };
    }
  } catch (err) {
    console.warn("Error fetching global settings:", err);
  }
  return { storePricingTarget: 1, pageTheme: "dark" };
}

export async function adminUpdateGlobalSettings(settings: any): Promise<void> {
  try {
    await fetch("/api/admin/global-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings }),
    });
  } catch (err) {
    console.warn("Error updating global settings:", err);
  }
}

// Notifications
export async function sendGameInvite(fromUid: string, fromUsername: string, toUid: string, roomId: string, gameType?: string): Promise<void> {
  try {
    await fetch("/api/notifications/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromUid, fromUsername, toUid, roomId, gameType }),
    });
  } catch (err) {
    console.error("sendGameInvite error:", err);
  }
}

export function subscribeNotifications(
  userId: string,
  onUpdate: (notifications: GameInviteNotification[]) => void,
  _onError?: (err: any) => void
) {
  let isMounted = true;

  const fetchNotifs = async () => {
    try {
      const res = await fetch(`/api/notifications/${encodeURIComponent(userId)}`);
      if (res.ok && isMounted) {
        const data = await res.json();
        onUpdate(data.notifications || []);
      }
    } catch (e) {}
  };

  fetchNotifs();
  const interval = setInterval(fetchNotifs, 3000);

  const handleRealtime = () => {
    if (isMounted) fetchNotifs();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("realtime_notification", handleRealtime);
  }

  return () => {
    isMounted = false;
    clearInterval(interval);
    if (typeof window !== "undefined") {
      window.removeEventListener("realtime_notification", handleRealtime);
    }
  };
}

export async function removeNotification(userId: string, notificationId: string): Promise<void> {
  try {
    await fetch(`/api/notifications/${encodeURIComponent(userId)}/${encodeURIComponent(notificationId)}`, { method: "DELETE" });
  } catch (err) {
    console.error("removeNotification error:", err);
  }
}

export async function clearAllNotifications(userId: string): Promise<void> {
  try {
    await fetch(`/api/notifications/${encodeURIComponent(userId)}`, { method: "DELETE" });
  } catch (err) {
    console.error("clearAllNotifications error:", err);
  }
}

export async function updateNotificationStatus(userId: string, notificationId: string, status: "pending" | "accepted" | "rejected"): Promise<void> {
  try {
    await fetch("/api/notifications/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, notificationId, status }),
    });
  } catch (err) {
    console.error("updateNotificationStatus error:", err);
  }
}

export async function markNotificationsAsRead(userId: string, notificationIds: string[]): Promise<void> {
  try {
    await fetch("/api/notifications/mark-read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, notificationIds }),
    });
  } catch (err) {
    console.error("markNotificationsAsRead error:", err);
  }
}

export async function searchUserByUsername(username: string): Promise<UserProfile | null> {
  try {
    const res = await fetch(`/api/users/search?username=${encodeURIComponent(username || "")}`);
    if (res.ok) {
      return (await res.json()) as UserProfile;
    }
  } catch (err) {
    console.error("searchUserByUsername error:", err);
  }
  return null;
}

export async function sendFriendRequest(fromUid: string, fromUsername: string, toUid: string): Promise<void> {
  try {
    await fetch("/api/notifications/friend-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromUid, fromUsername, toUid }),
    });
  } catch (err) {
    console.error("sendFriendRequest error:", err);
  }
}

export async function acceptFriendRequest(
  currentUid: string,
  currentUsername: string,
  targetUid: string,
  targetUsername: string,
  notificationId: string
): Promise<void> {
  try {
    await fetch("/api/notifications/accept-friend-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentUid, currentUsername, targetUid, targetUsername, notificationId }),
    });
  } catch (err) {
    console.error("acceptFriendRequest error:", err);
  }
}

export async function rejectFriendRequest(userId: string, notificationId: string): Promise<void> {
  try {
    await fetch("/api/notifications/reject-friend-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, notificationId }),
    });
  } catch (err) {
    console.error("rejectFriendRequest error:", err);
  }
}

export async function cancelFriendRequest(fromUid: string, toUid: string): Promise<void> {
  try {
    await fetch("/api/notifications/cancel-friend-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromUid, toUid }),
    });
  } catch (err) {
    console.error("cancelFriendRequest error:", err);
  }
}

export async function notifyFriendsOnline(uid: string, username: string): Promise<void> {
  try {
    await fetch("/api/friends/notify-online", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid, username }),
    });
  } catch (err) {
    console.warn("notifyFriendsOnline error:", err);
  }
}

export async function toggleFavoriteFriend(uid: string, friendId: string, isFavorite: boolean): Promise<void> {
  try {
    await fetch("/api/friends/favorite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid, friendId, isFavorite }),
    });
  } catch (err) {
    console.error("toggleFavoriteFriend error:", err);
  }
}



