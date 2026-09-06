import fs from "fs";
import path from "path";
import webpush from "web-push";

export interface UserPrivateInfo {
  email: string;
  savedPassword?: string;
}

export interface UserRecord {
  uid: string;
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

export interface ChatMessage {
  id: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
}

export interface PushSubscriptionItem {
  endpoint: string;
  keys: {
    p256dh?: string;
    auth?: string;
  };
  updatedAt: string;
}

export interface LocalDbData {
  users: Record<string, UserRecord>;
  friends: Record<string, Record<string, { uid: string; username: string; addedAt: any }>>;
  favoriteFriends: Record<string, string[]>;
  notifications: Record<string, Record<string, GameInviteNotification>>;
  rooms: Record<string, any>;
  chats: Record<string, ChatMessage[]>;
  gifts: GiftRecord[];
  rooms_histories: MatchHistoryRecord[];
  global_settings: {
    storePricingTarget: number;
    pageTheme: string;
  };
  vapid?: {
    publicKey: string;
    privateKey: string;
    createdAt: string;
  };
  push_subscriptions: Record<string, Record<string, PushSubscriptionItem>>;
}

const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "db.json");

class LocalDb {
  private data: LocalDbData;
  private saveTimeout: NodeJS.Timeout | null = null;

  constructor() {
    this.data = this.load();
    this.initDefaults();
  }

  private load(): LocalDbData {
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, "utf8");
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Failed to load local db file, initializing fresh data:", e);
    }
    return {
      users: {},
      friends: {},
      favoriteFriends: {},
      notifications: {},
      rooms: {},
      chats: {},
      gifts: [],
      rooms_histories: [],
      global_settings: {
        storePricingTarget: 1,
        pageTheme: "dark",
      },
      push_subscriptions: {},
    };
  }

  private save() {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }
    this.saveTimeout = setTimeout(() => {
      try {
        if (!fs.existsSync(DB_DIR)) {
          fs.mkdirSync(DB_DIR, { recursive: true });
        }
        const tempFile = DB_FILE + ".tmp";
        fs.writeFileSync(tempFile, JSON.stringify(this.data, null, 2), "utf8");
        fs.renameSync(tempFile, DB_FILE);
      } catch (err) {
        console.error("Failed to write to local db:", err);
      }
    }, 50);
  }

  public flushSync() {
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), "utf8");
    } catch (err) {
      console.error("Failed to synchronously write local db:", err);
    }
  }

  private initDefaults() {
    // 1. Ensure Admin Account exists
    const adminUid = "admin_anpv";
    if (!this.data.users[adminUid]) {
      this.data.users[adminUid] = {
        uid: adminUid,
        username: "anpv",
        email: "anpv100@gmail.com",
        savedPassword: "11223344",
        coins: 5000000000,
        createdAt: new Date().toISOString(),
        gamesPlayed: 50,
        wins: 45,
        losses: 5,
        exp: 50000,
        level: 50,
        gender: "male",
        bio: "NJ Play Administrator",
        countryFlag: "👑",
        countryName: "Admin",
        badges: [
          "rookie", "challenger", "warrior", "veteran", "tactician", "elite",
          "conqueror", "champion", "immortal", "grandmaster", "sovereign",
          "ludo_legend", "cosmic_emperor", "supreme_god"
        ],
        selectedBadgeKey: "supreme_god",
        ownedDiceSkins: ["classic", "gold", "neon", "fire", "cyber", "diamond", "cosmic", "dragon", "ruby", "emerald", "galaxy"],
        ownedCoinSkins: ["classic", "gold", "neon", "fire", "cyber", "diamond", "cosmic", "dragon", "ruby", "emerald", "galaxy"],
        ownedBoardSkins: ["classic", "wood", "neon", "space", "retro", "cyber", "luxury", "cosmic"],
        diceSkin: "gold",
        coinSkin: "gold",
        boardSkin: "luxury",
      };
    }

    // 2. Ensure VAPID keys exist
    if (!this.data.vapid || !this.data.vapid.publicKey) {
      try {
        const keys = webpush.generateVAPIDKeys();
        this.data.vapid = {
          publicKey: keys.publicKey,
          privateKey: keys.privateKey,
          createdAt: new Date().toISOString(),
        };
      } catch (e) {
        console.warn("Could not generate VAPID keys initially:", e);
      }
    }

    // 3. Ensure global settings
    if (!this.data.global_settings) {
      this.data.global_settings = {
        storePricingTarget: 1,
        pageTheme: "dark",
      };
    }

    this.save();
  }

  // --- Users & Auth ---
  public getUser(uid: string): UserRecord | null {
    return this.data.users[uid] || null;
  }

  public getUserByUsername(username: string): UserRecord | null {
    const clean = (username || "").trim().toLowerCase();
    for (const u of Object.values(this.data.users)) {
      if ((u.username || "").toLowerCase() === clean) {
        return u;
      }
    }
    return null;
  }

  public getUserByEmail(email: string): UserRecord | null {
    const clean = (email || "").trim().toLowerCase();
    for (const u of Object.values(this.data.users)) {
      if ((u.email || "").toLowerCase() === clean) {
        return u;
      }
    }
    return null;
  }

  public getAllUsers(): UserRecord[] {
    return Object.values(this.data.users);
  }

  public saveUser(user: UserRecord): UserRecord {
    this.data.users[user.uid] = { ...user, updatedAt: Date.now() };
    this.save();
    return this.data.users[user.uid];
  }

  public updateUser(uid: string, fields: Partial<UserRecord>): UserRecord | null {
    const current = this.data.users[uid];
    if (!current) {
      // Create if doesn't exist
      const newUser: UserRecord = {
        uid,
        username: fields.username || `Guest_${uid.substring(0, 5)}`,
        createdAt: new Date().toISOString(),
        coins: 5000,
        gamesPlayed: 0,
        wins: 0,
        exp: 0,
        badges: ["rookie"],
        selectedBadgeKey: "rookie",
        ownedDiceSkins: ["classic"],
        ownedCoinSkins: ["classic"],
        ownedBoardSkins: ["classic"],
        diceSkin: "classic",
        coinSkin: "classic",
        boardSkin: "classic",
        ...fields,
        updatedAt: Date.now(),
      };
      this.data.users[uid] = newUser;
      this.save();
      return newUser;
    }
    this.data.users[uid] = {
      ...current,
      ...fields,
      updatedAt: Date.now(),
    };
    this.save();
    return this.data.users[uid];
  }

  public deleteUser(uid: string): boolean {
    if (this.data.users[uid]) {
      delete this.data.users[uid];
      delete this.data.friends[uid];
      delete this.data.favoriteFriends[uid];
      delete this.data.notifications[uid];
      delete this.data.push_subscriptions[uid];
      // Clean reciprocal friends
      for (const uId of Object.keys(this.data.friends)) {
        if (this.data.friends[uId] && this.data.friends[uId][uid]) {
          delete this.data.friends[uId][uid];
        }
      }
      this.save();
      return true;
    }
    return false;
  }

  // --- Friends ---
  public getFriends(uid: string): Array<{ uid: string; username: string; addedAt: any }> {
    const fMap = this.data.friends[uid] || {};
    return Object.values(fMap);
  }

  public addFriend(uid1: string, username1: string, uid2: string, username2: string) {
    if (!this.data.friends[uid1]) this.data.friends[uid1] = {};
    if (!this.data.friends[uid2]) this.data.friends[uid2] = {};

    const now = Date.now();
    this.data.friends[uid1][uid2] = { uid: uid2, username: username2, addedAt: now };
    this.data.friends[uid2][uid1] = { uid: uid1, username: username1, addedAt: now };
    this.save();
  }

  public deleteFriend(uid1: string, uid2: string) {
    if (this.data.friends[uid1]) delete this.data.friends[uid1][uid2];
    if (this.data.friends[uid2]) delete this.data.friends[uid2][uid1];
    this.save();
  }

  public toggleFavoriteFriend(uid: string, friendId: string, isFav: boolean) {
    if (!this.data.favoriteFriends[uid]) this.data.favoriteFriends[uid] = [];
    const list = this.data.favoriteFriends[uid];
    if (isFav) {
      if (!list.includes(friendId)) list.push(friendId);
    } else {
      this.data.favoriteFriends[uid] = list.filter((id) => id !== friendId);
    }
    // Mirror to user profile
    if (this.data.users[uid]) {
      this.data.users[uid].favoriteFriends = [...this.data.favoriteFriends[uid]];
    }
    this.save();
  }

  // --- Notifications ---
  public getNotifications(uid: string): GameInviteNotification[] {
    const notifs = this.data.notifications[uid] || {};
    return Object.values(notifs).sort((a, b) => {
      const timeA = typeof a.createdAt === "number" ? a.createdAt : 0;
      const timeB = typeof b.createdAt === "number" ? b.createdAt : 0;
      return timeB - timeA;
    });
  }

  public addNotification(uid: string, notif: GameInviteNotification) {
    if (!this.data.notifications[uid]) this.data.notifications[uid] = {};
    this.data.notifications[uid][notif.id] = notif;
    this.save();
  }

  public updateNotification(uid: string, notifId: string, fields: Partial<GameInviteNotification>) {
    if (this.data.notifications[uid] && this.data.notifications[uid][notifId]) {
      this.data.notifications[uid][notifId] = {
        ...this.data.notifications[uid][notifId],
        ...fields,
      };
      this.save();
    }
  }

  public deleteNotification(uid: string, notifId: string) {
    if (this.data.notifications[uid]) {
      delete this.data.notifications[uid][notifId];
      this.save();
    }
  }

  public clearNotifications(uid: string) {
    if (this.data.notifications[uid]) {
      this.data.notifications[uid] = {};
      this.save();
    }
  }

  // --- Gifts ---
  public addGift(gift: GiftRecord) {
    this.data.gifts.unshift(gift);
    // Keep max 500 records
    if (this.data.gifts.length > 500) {
      this.data.gifts = this.data.gifts.slice(0, 500);
    }
    this.save();
  }

  public getGiftsHistory(uid: string): GiftRecord[] {
    return this.data.gifts.filter((g) => g.fromUid === uid || g.toUid === uid);
  }

  public clearGiftsHistory(uid: string) {
    this.data.gifts = this.data.gifts.filter((g) => g.fromUid !== uid && g.toUid !== uid);
    this.save();
  }

  // --- Match History ---
  public addMatchHistory(record: MatchHistoryRecord) {
    this.data.rooms_histories.unshift(record);
    if (this.data.rooms_histories.length > 100) {
      this.data.rooms_histories = this.data.rooms_histories.slice(0, 100);
    }
    this.save();
  }

  public getRecentMatches(limit: number = 8): MatchHistoryRecord[] {
    return this.data.rooms_histories.slice(0, limit);
  }

  // --- Rooms ---
  public getRoom(roomId: string): any | null {
    const upper = (roomId || "").toUpperCase().trim();
    if (this.data.rooms[upper]) return this.data.rooms[upper];
    // Search by inviteCode
    for (const r of Object.values(this.data.rooms)) {
      if (r.inviteCode && r.inviteCode.toUpperCase() === upper) {
        return r;
      }
    }
    return null;
  }

  public saveRoom(roomId: string, state: any) {
    const upper = (roomId || "").toUpperCase().trim();
    this.data.rooms[upper] = { ...state, updatedAt: Date.now() };
    this.save();
    return this.data.rooms[upper];
  }

  public updateRoom(roomId: string, updates: any): any | null {
    const upper = (roomId || "").toUpperCase().trim();
    let current = this.getRoom(upper);
    if (!current) return null;
    const actualKey = current.roomId ? current.roomId.toUpperCase() : upper;
    
    const result = { ...current };
    for (const [key, val] of Object.entries(updates)) {
      if (key.includes('.')) {
        const parts = key.split('.');
        let curr = result;
        for (let i = 0; i < parts.length - 1; i++) {
          const p = parts[i];
          curr[p] = curr[p] && typeof curr[p] === 'object' ? { ...curr[p] } : {};
          curr = curr[p];
        }
        curr[parts[parts.length - 1]] = val;
      } else {
        result[key] = val;
      }
    }
    result.updatedAt = Date.now();
    this.data.rooms[actualKey] = result;
    this.save();
    return result;
  }

  public deleteRoom(roomId: string): boolean {
    const upper = (roomId || "").toUpperCase().trim();
    const r = this.getRoom(upper);
    if (r) {
      const key = r.roomId ? r.roomId.toUpperCase() : upper;
      delete this.data.rooms[key];
      delete this.data.chats[key];
      this.save();
      return true;
    }
    return false;
  }

  public getAllRooms(): any[] {
    return Object.values(this.data.rooms);
  }

  public deleteAllRooms(): number {
    const count = Object.keys(this.data.rooms).length;
    this.data.rooms = {};
    this.data.chats = {};
    this.save();
    return count;
  }

  // --- Chats ---
  public getChats(roomId: string): ChatMessage[] {
    const upper = (roomId || "").toUpperCase().trim();
    return this.data.chats[upper] || [];
  }

  public addChat(roomId: string, msg: ChatMessage) {
    const upper = (roomId || "").toUpperCase().trim();
    if (!this.data.chats[upper]) this.data.chats[upper] = [];
    this.data.chats[upper].push(msg);
    if (this.data.chats[upper].length > 100) {
      this.data.chats[upper] = this.data.chats[upper].slice(-100);
    }
    this.save();
  }

  // --- Settings ---
  public getGlobalSettings(): { storePricingTarget: number; pageTheme: string } {
    return this.data.global_settings || { storePricingTarget: 1, pageTheme: "dark" };
  }

  public updateGlobalSettings(settings: Partial<{ storePricingTarget: number; pageTheme: string }>) {
    this.data.global_settings = {
      ...this.getGlobalSettings(),
      ...settings,
    };
    this.save();
  }

  // --- VAPID ---
  public getVapidKeys() {
    return this.data.vapid;
  }

  public setVapidKeys(keys: { publicKey: string; privateKey: string; createdAt: string }) {
    this.data.vapid = keys;
    this.save();
  }

  // --- Push Subscriptions ---
  public getPushSubscriptions(uid: string): PushSubscriptionItem[] {
    const map = this.data.push_subscriptions[uid] || {};
    return Object.values(map);
  }

  public addPushSubscription(uid: string, subId: string, sub: PushSubscriptionItem) {
    if (!this.data.push_subscriptions[uid]) this.data.push_subscriptions[uid] = {};
    this.data.push_subscriptions[uid][subId] = sub;
    this.save();
  }

  public removePushSubscription(uid: string, subId: string) {
    if (this.data.push_subscriptions[uid]) {
      delete this.data.push_subscriptions[uid][subId];
      this.save();
    }
  }
}

export const localDb = new LocalDb();
