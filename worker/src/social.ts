// Social features — v1.2: friends, notifications/invites, gifts, public
// profiles, presence, leaderboard, match history, achievement/level rewards,
// the cosmetics store, the daily spin, and room chat. All endpoints require
// a logged-in session (HttpOnly cookie); money moves are server-side only.
//
// Data model notes:
// - friends: confirmed friendships only, stored ordered (uid1 < uid2).
//   Pending requests live in `notifications` (type friend_request).
// - skins_json on users holds all cosmetic/profile fields (diceSkin,
//   ownedDiceSkins, favoriteFriends, unlockedAchievements, ...).
// - Daily stats (games/wins today, etc.) are computed from rooms+moves,
//   never trusted from the client.

import { err, getSessionUser, json, parseJsonBody } from './auth';
import { avatarUrlFor, GAME_TYPES } from './types';
import type { GameType } from './types';
import { getRatingsByUser, ratingFields, RATING_START } from './ratings';
import { getPlayerLevel } from './rewards';
import { computeLoginBonus, jstDayString, LOGIN_BONUS_COINS } from './loginBonus';
import type { Env, UserRow } from './types';

type Skins = Record<string, unknown>;

function parseSkins(u: { skins_json?: string }): Skins {
  try {
    return JSON.parse(u.skins_json ?? '{}') as Skins;
  } catch {
    return {};
  }
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

async function requireUser(env: Env, req: Request): Promise<UserRow | null> {
  return getSessionUser(env, req);
}

function publicProfile(
  u: Record<string, unknown>,
  ratings: Record<string, number> = {},
  ratingOverride?: { rating: number; gameType: GameType },
): Record<string, unknown> {
  const rf = ratingFields(ratings);
  const skins = parseSkins(u as { skins_json?: string });
  // In Game only while the presence heartbeat is fresh (same 120s
  // online window the client uses): a browser closed mid-game left
  // is_playing=1 forever, so the user showed ゲーム中 while offline.
  const isPlaying = u.is_playing === 1
    && Date.now() - (typeof u.last_active === 'number' ? u.last_active : 0) < 120000;
  return {
    uid: u.uid,
    username: u.username,
    coins: u.coins,
    exp: u.exp,
    level: u.level,
    gamesPlayed: u.games_played,
    wins: u.wins,
    losses: u.losses,
    // Representative rating = total across all games; a leaderboard
    // game filter overrides it with that game's rating.
    rating: ratingOverride ? ratingOverride.rating : rf.rating,
    ratings: rf.ratings,
    bestRating: rf.bestRating,
    totalRating: rf.totalRating,
    ...(ratingOverride ? { ratingGameType: ratingOverride.gameType } : {}),
    is_admin: u.is_admin === 1,
    createdAt: u.created_at,
    photoURL: avatarUrlFor(u as { uid: string; avatar_updated_at?: number }),
    lastActive: u.last_active ?? 0,
    // Last online (epoch ms) — same column as lastActive, named for the
    // profile UI. 0 = never seen (pre-presence accounts).
    lastSeenAt: u.last_active ?? 0,
    isPlaying,
    playingGame: isPlaying ? (u.playing_game ?? '') : '',
    diceSkin: skins.diceSkin ?? 'classic',
    coinSkin: skins.coinSkin ?? 'classic',
    boardSkin: skins.boardSkin ?? 'classic',
    borderSkin: skins.borderSkin ?? 'classic',
    themeTemplate: skins.themeTemplate ?? 'default',
    shogiPieceSet: skins.shogiPieceSet ?? 'default',
    chessPieceSet: skins.chessPieceSet ?? 'default',
    shogiBoardPreset: skins.shogiBoardPreset ?? 'default',
    chessBoardPreset: skins.chessBoardPreset ?? 'default',
    selectedBadgeKey: skins.selectedBadgeKey ?? '',
    bio: skins.bio ?? '',
    gender: skins.gender ?? '',
    countryName: skins.countryName ?? '',
    countryFlag: skins.countryFlag ?? '',
    titleSelected: skins.titleSelected ?? '',
    ownedDiceSkins: strArr(skins.ownedDiceSkins),
    ownedCoinSkins: strArr(skins.ownedCoinSkins),
    ownedBoardSkins: strArr(skins.ownedBoardSkins),
    ownedBorderSkins: strArr(skins.ownedBorderSkins),
    ownedThemeTemplates: strArr(skins.ownedThemeTemplates),
    ownedShogiPresets: strArr(skins.ownedShogiPresets),
    ownedChessPresets: strArr(skins.ownedChessPresets),
    ownedShogiBoardPresets: strArr(skins.ownedShogiBoardPresets),
    ownedChessBoardPresets: strArr(skins.ownedChessBoardPresets),
    unlockedAchievements: strArr(skins.unlockedAchievements),
    favoriteFriends: strArr(skins.favoriteFriends),
    lastClaimedLevel: typeof skins.lastClaimedLevel === 'number' ? skins.lastClaimedLevel : 0,
  };
}

async function loadUser(env: Env, uid: string): Promise<Record<string, unknown> | null> {
  const u = await env.DB.prepare('SELECT * FROM users WHERE uid = ?').bind(uid).first<Record<string, unknown>>();
  return u ?? null;
}

/** publicProfile with the player's per-game ratings filled in. */
async function profileWithRatings(
  env: Env,
  u: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const byUser = await getRatingsByUser(env, [u.uid as string]);
  return publicProfile(u, byUser.get(u.uid as string) ?? {});
}

// v1.2.16: skins_json is a shared blob written by five handlers
// (purchase, profile update, favorite, achievement claim, level-up
// claim). They used to read-modify-write it unconditionally, so two
// concurrent writers silently lost one update — a theme bought at the
// same moment as a level-up auto-claim could vanish from the server
// (and the claim could pay twice). Every write below is now
// conditional on skins_json still being the value that was read;
// a lost race re-reads and retries instead of overwriting.
// Returns true when the write landed. coinsDelta: 0 = no coin change,
// negative = debit (guarded by the balance), positive = credit.
async function writeSkinsChecked(
  env: Env,
  uid: string,
  oldJson: string,
  skins: Skins,
  coinsDelta: number,
): Promise<boolean> {
  let sql: string;
  let binds: unknown[];
  if (coinsDelta < 0) {
    sql = 'UPDATE users SET coins = coins - ?, skins_json = ? WHERE uid = ? AND coins >= ? AND skins_json = ?';
    binds = [-coinsDelta, JSON.stringify(skins), uid, -coinsDelta, oldJson];
  } else if (coinsDelta > 0) {
    sql = 'UPDATE users SET coins = coins + ?, skins_json = ? WHERE uid = ? AND skins_json = ?';
    binds = [coinsDelta, JSON.stringify(skins), uid, oldJson];
  } else {
    sql = 'UPDATE users SET skins_json = ? WHERE uid = ? AND skins_json = ?';
    binds = [JSON.stringify(skins), uid, oldJson];
  }
  const res = await env.DB.prepare(sql).bind(...binds).run();
  return ((res.meta as { changes?: number } | undefined)?.changes ?? 0) === 1;
}

function orderedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

// --- users / search / public profile ---

export async function handleSearchUser(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const url = new URL(req.url);
  const name = (url.searchParams.get('username') ?? '').trim().toLowerCase();
  if (!name) return err('username required', 400);
  const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(name).first<Record<string, unknown>>();
  if (!u) return err('user not found', 404);
  return json({ user: await profileWithRatings(env, u) });
}

export async function handleGetPublicProfile(env: Env, req: Request, uid: string): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const u = await loadUser(env, uid);
  if (!u) return err('user not found', 404);
  return json({ user: await profileWithRatings(env, u) });
}

// --- friends ---

export async function handleListFriends(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const { results } = await env.DB.prepare(
    'SELECT u.* FROM friends f JOIN users u ON u.uid = CASE WHEN f.uid1 = ? THEN f.uid2 ELSE f.uid1 END WHERE f.uid1 = ? OR f.uid2 = ?',
  ).bind(me.uid, me.uid, me.uid).all<Record<string, unknown>>();
  const ratingsByUser = await getRatingsByUser(
    env, (results ?? []).map((u) => u.uid as string),
  );
  const friends = (results ?? []).map((u) => {
    const p = publicProfile(u, ratingsByUser.get(u.uid as string) ?? {});
    return {
      uid: p.uid, username: p.username, gamesPlayed: p.gamesPlayed, wins: p.wins,
      lastActive: p.lastActive, isPlaying: p.isPlaying, playingGame: p.playingGame,
      selectedBadgeKey: p.selectedBadgeKey, bio: p.bio, exp: p.exp, gender: p.gender,
      titleSelected: p.titleSelected, diceSkin: p.diceSkin,
      unlockedAchievements: p.unlockedAchievements, coins: p.coins, photoURL: p.photoURL ?? '',
      rating: p.rating,
      ratings: p.ratings,
      bestRating: p.bestRating,
      countryFlag: '', countryName: '',
    };
  });
  return json({ friends });
}

export async function handleFriendRequest(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const username = typeof parsed.body.username === 'string' ? parsed.body.username.trim().toLowerCase() : '';
  const toUid = typeof parsed.body.toUid === 'string' ? parsed.body.toUid : '';
  let target: Record<string, unknown> | null = null;
  if (toUid) target = await loadUser(env, toUid);
  else if (username) {
    target = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first<Record<string, unknown>>();
  }
  if (!target) return err('user not found', 404);
  const targetUid = target.uid as string;
  if (targetUid === me.uid) return err('cannot add yourself', 400);
  const [u1, u2] = orderedPair(me.uid, targetUid);
  const existing = await env.DB.prepare('SELECT uid1 FROM friends WHERE uid1 = ? AND uid2 = ?').bind(u1, u2).first();
  if (existing) return err('already friends', 409);
  const pending = await env.DB.prepare(
    "SELECT id FROM notifications WHERE from_uid = ? AND to_uid = ? AND type = 'friend_request' AND status = 'pending'",
  ).bind(me.uid, targetUid).first();
  if (pending) return err('request already sent', 409);
  await env.DB.prepare(
    "INSERT INTO notifications (id, to_uid, from_uid, type, room_id, amount, message, status, created_at) VALUES (?, ?, ?, 'friend_request', NULL, NULL, '', 'pending', ?)",
  ).bind(crypto.randomUUID(), targetUid, me.uid, Date.now()).run();
  return json({ ok: true });
}

export async function handleAcceptFriendRequest(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const notificationId = typeof parsed.body.notificationId === 'string' ? parsed.body.notificationId : '';
  const fromUid = typeof parsed.body.fromUid === 'string' ? parsed.body.fromUid : '';
  if (!notificationId && !fromUid) return err('notificationId or fromUid required', 400);
  let notif: Record<string, unknown> | null = null;
  if (notificationId) {
    notif = await env.DB.prepare('SELECT * FROM notifications WHERE id = ? AND to_uid = ?')
      .bind(notificationId, me.uid).first<Record<string, unknown>>();
  }
  if (!notif && fromUid) {
    notif = await env.DB.prepare(
      "SELECT * FROM notifications WHERE from_uid = ? AND to_uid = ? AND type = 'friend_request' AND status IN ('pending', 'read') ORDER BY created_at DESC",
    ).bind(fromUid, me.uid).first<Record<string, unknown>>();
  }
  if (!notif) return err('request not found', 404);
  // v1.2.4: opening the bell marks notifications 'read' — a read request
  // is still open (only accepted/rejected is handled). 'read' conflates
  // seen with handled; do not treat it as handled here.
  if (notif.status !== 'pending' && notif.status !== 'read') return err('request already handled', 409);
  const senderUid = notif.from_uid as string;
  const [u1, u2] = orderedPair(me.uid, senderUid);
  await env.DB.batch([
    env.DB.prepare("UPDATE notifications SET status = 'accepted' WHERE id = ?").bind(notif.id as string),
    env.DB.prepare('INSERT OR IGNORE INTO friends (uid1, uid2, created_at) VALUES (?, ?, ?)').bind(u1, u2, Date.now()),
  ]);
  return json({ ok: true });
}

export async function handleRejectFriendRequest(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const notificationId = typeof parsed.body.notificationId === 'string' ? parsed.body.notificationId : '';
  if (!notificationId) return err('notificationId required', 400);
  const notif = await env.DB.prepare('SELECT * FROM notifications WHERE id = ? AND to_uid = ?')
    .bind(notificationId, me.uid).first<Record<string, unknown>>();
  if (!notif) return err('request not found', 404);
  await env.DB.prepare("UPDATE notifications SET status = 'rejected' WHERE id = ?").bind(notificationId).run();
  return json({ ok: true });
}

export async function handleCancelFriendRequest(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const toUid = typeof parsed.body.toUid === 'string' ? parsed.body.toUid : '';
  if (!toUid) return err('toUid required', 400);
  await env.DB.prepare(
    "DELETE FROM notifications WHERE from_uid = ? AND to_uid = ? AND type = 'friend_request' AND status = 'pending'",
  ).bind(me.uid, toUid).run();
  return json({ ok: true });
}

export async function handleDeleteFriend(env: Env, req: Request, uid: string): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const [u1, u2] = orderedPair(me.uid, uid);
  await env.DB.prepare('DELETE FROM friends WHERE uid1 = ? AND uid2 = ?').bind(u1, u2).run();
  return json({ ok: true });
}

export async function handleFavoriteFriend(env: Env, req: Request, uid: string): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const fav = parsed.body.favorite === true;
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await loadUser(env, me.uid);
    if (!row) return err('unauthorized', 401);
    const skins = parseSkins(row as { skins_json?: string });
    const list = new Set(strArr(skins.favoriteFriends));
    if (fav) list.add(uid);
    else list.delete(uid);
    skins.favoriteFriends = [...list];
    if (await writeSkinsChecked(env, me.uid, (row.skins_json as string) ?? '{}', skins, 0)) {
      return json({ ok: true });
    }
  }
  return err('please retry', 500);
}

// --- notifications / invites ---

export async function handleListNotifications(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  // v1.2.5: unread (pending) notifications first, newest first; read ones
  // sink below. Before this, read notifications stayed at the top of the
  // list in pure time order and kept "coming back" on every open.
  const { results } = await env.DB.prepare(
    "SELECT * FROM notifications WHERE to_uid = ? ORDER BY (status = 'pending') DESC, created_at DESC LIMIT 50",
  ).bind(me.uid).all<Record<string, unknown>>();
  const notes = await Promise.all((results ?? []).map(async (n) => {
    const from = n.from_uid ? await loadUser(env, n.from_uid as string) : null;
    return {
      id: n.id,
      fromUid: n.from_uid ?? '',
      fromUsername: (from?.username as string) ?? '',
      toUid: n.to_uid,
      roomId: n.room_id ?? '',
      gameName: '',
      gameType: '',
      type: n.type,
      status: n.status,
      amount: n.amount ?? undefined,
      message: (n.message as string) ?? '',
      isRead: n.status !== 'pending',
      createdAt: n.created_at,
    };
  }));
  return json({ notifications: notes });
}

export async function handleNotificationStatus(env: Env, req: Request, id: string): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const status = parsed.body.status;
  if (status !== 'accepted' && status !== 'rejected' && status !== 'read') {
    return err('status must be accepted, rejected or read', 400);
  }
  const notif = await env.DB.prepare('SELECT * FROM notifications WHERE id = ? AND to_uid = ?')
    .bind(id, me.uid).first<Record<string, unknown>>();
  if (!notif) return err('notification not found', 404);
  const batch: D1PreparedStatement[] = [
    env.DB.prepare('UPDATE notifications SET status = ? WHERE id = ?').bind(status === 'read' ? 'read' : status, id),
  ];
  if (status === 'accepted' && notif.type === 'friend_request' && notif.from_uid) {
    const [u1, u2] = orderedPair(me.uid, notif.from_uid as string);
    batch.push(env.DB.prepare('INSERT OR IGNORE INTO friends (uid1, uid2, created_at) VALUES (?, ?, ?)').bind(u1, u2, Date.now()));
  }
  await env.DB.batch(batch);
  return json({ ok: true });
}

export async function handleDeleteNotification(env: Env, req: Request, id: string): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  await env.DB.prepare('DELETE FROM notifications WHERE id = ? AND to_uid = ?').bind(id, me.uid).run();
  return json({ ok: true });
}

export async function handleClearNotifications(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  await env.DB.prepare('DELETE FROM notifications WHERE to_uid = ?').bind(me.uid).run();
  return json({ ok: true });
}

export async function handleSendInvite(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const toUid = typeof parsed.body.toUid === 'string' ? parsed.body.toUid : '';
  const roomId = typeof parsed.body.roomId === 'string' ? parsed.body.roomId.toUpperCase() : '';
  const gameType = typeof parsed.body.gameType === 'string' ? parsed.body.gameType : '';
  if (!toUid || !roomId) return err('toUid and roomId are required', 400);
  const target = await loadUser(env, toUid);
  if (!target) return err('user not found', 404);
  const room = await env.DB.prepare('SELECT id FROM rooms WHERE id = ?').bind(roomId).first();
  if (!room) return err('room not found', 404);
  await env.DB.prepare(
    "INSERT INTO notifications (id, to_uid, from_uid, type, room_id, amount, message, status, created_at) VALUES (?, ?, ?, 'invite', ?, NULL, '', 'pending', ?)",
  ).bind(crypto.randomUUID(), toUid, me.uid, roomId, Date.now()).run();
  return json({ ok: true, gameType });
}

// --- gifts ---

export async function handleSendGift(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const toUid = typeof parsed.body.toUid === 'string' ? parsed.body.toUid : '';
  const amount = typeof parsed.body.amount === 'number' ? Math.trunc(parsed.body.amount) : 0;
  const message = typeof parsed.body.message === 'string' ? parsed.body.message.slice(0, 200) : '';
  if (!toUid || amount <= 0) return err('toUid and a positive amount are required', 400);
  if (toUid === me.uid) return err('cannot gift yourself', 400);
  const target = await loadUser(env, toUid);
  if (!target) return err('user not found', 404);
  // Atomic debit: only succeeds when the sender can afford it.
  const debit = await env.DB.prepare('UPDATE users SET coins = coins - ? WHERE uid = ? AND coins >= ?')
    .bind(amount, me.uid, amount).run();
  if ((debit.meta as { changes?: number } | undefined)?.changes !== 1) {
    return json({ success: false, error: 'insufficient coins' }, 400);
  }
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET coins = coins + ? WHERE uid = ?').bind(amount, toUid),
    env.DB.prepare(
      'INSERT INTO gifts (id, from_uid, to_uid, amount, message, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(crypto.randomUUID(), me.uid, toUid, amount, message, Date.now()),
    env.DB.prepare(
      "INSERT INTO notifications (id, to_uid, from_uid, type, room_id, amount, message, status, created_at) VALUES (?, ?, ?, 'gift', NULL, ?, ?, 'pending', ?)",
    ).bind(crypto.randomUUID(), toUid, me.uid, amount, message, Date.now()),
  ]);
  return json({ success: true });
}

export async function handleListGifts(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const { results } = await env.DB.prepare(
    'SELECT * FROM gifts WHERE from_uid = ? OR to_uid = ? ORDER BY created_at DESC LIMIT 50',
  ).bind(me.uid, me.uid).all<Record<string, unknown>>();
  const gifts = await Promise.all((results ?? []).map(async (g) => {
    const from = await loadUser(env, g.from_uid as string);
    const to = await loadUser(env, g.to_uid as string);
    return {
      id: g.id, fromUid: g.from_uid, fromUsername: (from?.username as string) ?? '',
      toUid: g.to_uid, toUsername: (to?.username as string) ?? '',
      amount: g.amount, message: g.message, timestamp: g.created_at,
    };
  }));
  return json({ gifts });
}

export async function handleClearGifts(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  await env.DB.prepare('DELETE FROM gifts WHERE from_uid = ? OR to_uid = ?').bind(me.uid, me.uid).run();
  return json({ ok: true });
}

// --- profile settings (me) ---

// Cosmetic/profile fields stored in skins_json. Coins/EXP/level are NEVER
// settable here — they only change through rewards, gifts, the store, and
// match results, all server-side.
const SKIN_FIELDS = new Set([
  'diceSkin', 'coinSkin', 'boardSkin', 'borderSkin', 'themeTemplate',
  'shogiPieceSet',
  'chessPieceSet',
  'shogiBoardPreset',
  'chessBoardPreset',
  'selectedBadgeKey', 'gender', 'bio', 'titleSelected',
  // v1.2.8: country was sent by the client but dropped here, so the
  // country select never stuck. Stored in skins_json like the rest.
  'countryName', 'countryFlag',
]);

export async function handleUpdateMyProfile(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await loadUser(env, me.uid);
    if (!row) return err('unauthorized', 401);
    const skins = parseSkins(row as { skins_json?: string });
    for (const [k, v] of Object.entries(parsed.body)) {
      if (SKIN_FIELDS.has(k) && typeof v === 'string') {
        skins[k] = v.slice(0, 200);
      } else if (k === 'favoriteFriends' && Array.isArray(v)) {
        skins.favoriteFriends = strArr(v).slice(0, 200);
      }
      // v1.2.16: owned lists are NEVER accepted here — the store
      // endpoint is the only writer. A stale client sending an old
      // owned list used to overwrite (wipe) the server's purchases.
      // coins / exp / level / unlockedAchievements / lastClaimedLevel
      // are intentionally ignored — see rewards endpoints below.
    }
    if (await writeSkinsChecked(env, me.uid, (row.skins_json as string) ?? '{}', skins, 0)) {
      const updated = await loadUser(env, me.uid);
      return json({ user: updated ? await profileWithRatings(env, updated) : null });
    }
  }
  return err('profile save failed, please retry', 500);
}

export async function handlePresence(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const isPlaying = parsed.body.isPlaying === true ? 1 : 0;
  const playingGame = typeof parsed.body.playingGame === 'string' ? parsed.body.playingGame.slice(0, 32) : '';
  await env.DB.prepare('UPDATE users SET last_active = ?, is_playing = ?, playing_game = ? WHERE uid = ?')
    .bind(Date.now(), isPlaying, playingGame, me.uid).run();
  return json({ ok: true });
}

// --- stats (feeds the quests/achievements UI progress bars) ---

export async function handleMyStats(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const now = Date.now();
  const [daily, weekly, monthly] = await Promise.all([
    computePeriodStats(env, me.uid, periodStart('daily', now)),
    computePeriodStats(env, me.uid, periodStart('weekly', now)),
    computePeriodStats(env, me.uid, periodStart('monthly', now)),
  ]);
  const { results: uniqueGames } = await env.DB.prepare(
    'SELECT COUNT(DISTINCT game_type) AS n FROM rooms r JOIN moves m ON m.room_id = r.id WHERE m.uid = ?',
  ).bind(me.uid).all<{ n: number }>();
  const { results: winsByGame } = await env.DB.prepare(
    "SELECT game_type, COUNT(*) AS n FROM rooms WHERE status = 'finished' AND winner_uid = ? GROUP BY game_type",
  ).bind(me.uid).all<{ game_type: string; n: number }>();
  const streak = await computeWinStreak(env, me.uid);
  return json({
    daily: {
      playedToday: daily.played,
      winsToday: daily.wins,
      gamesToday: [...daily.games],
      friendGamesToday: daily.friendGames,
      movesToday: daily.moves,
    },
    weekly: {
      played: weekly.played,
      wins: weekly.wins,
      games: [...weekly.games],
      friendGames: weekly.friendGames,
      moves: weekly.moves,
    },
    monthly: {
      played: monthly.played,
      wins: monthly.wins,
      games: [...monthly.games],
      friendGames: monthly.friendGames,
      moves: monthly.moves,
    },
    lifetime: {
      uniqueGames: uniqueGames?.[0]?.n ?? 0,
      gamesWith10Wins: (winsByGame ?? []).filter((r) => r.n >= 10).length,
      maxWinStreak: streak,
      friendGames: await computeLifetimeFriendGames(env, me.uid),
    },
  });
}

// --- leaderboard ---

export async function handleLeaderboard(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const url = new URL(req.url);
  const filter = url.searchParams.get('filter') ?? 'all';
  if (filter === 'weekly' || filter === 'daily') {
    const days = filter === 'weekly' ? 7 : 1;
    const since = Date.now() - days * 24 * 60 * 60 * 1000;
    const { results } = await env.DB.prepare(
      "SELECT winner_uid AS uid, COUNT(*) AS wins FROM rooms WHERE status = 'finished' AND winner_uid IS NOT NULL AND updated_at >= ? GROUP BY winner_uid ORDER BY wins DESC LIMIT 50",
    ).bind(since).all<{ uid: string; wins: number }>();
    const rows = await Promise.all((results ?? []).map(async (r) => {
      const u = await loadUser(env, r.uid);
      return u ? { u, wins: r.wins } : null;
    }));
    const present = rows.filter((r): r is { u: Record<string, unknown>; wins: number } => r !== null);
    const ratingsByUser = await getRatingsByUser(env, present.map((r) => r.u.uid as string));
    return json({
      users: present.map((r) => ({
        ...publicProfile(r.u, ratingsByUser.get(r.u.uid as string) ?? {}),
        wins: r.wins,
      })),
    });
  }
  if (filter === 'rating') {
    // Per-game ratings: ?game=<gameType> ranks by that game's rating
    // (unrated players count as 0); no game / game=total = total
    // rating summed across all games. Each row carries the full map.
    const gameRaw = url.searchParams.get('game');
    let game: GameType | null = null;
    if (gameRaw !== null && gameRaw !== '' && gameRaw !== 'best' && gameRaw !== 'total') {
      if (!(GAME_TYPES as string[]).includes(gameRaw)) {
        return err('game must be one of the 18 games', 400);
      }
      game = gameRaw as GameType;
    }
    const { results } = game
      ? await env.DB.prepare(
          `SELECT u.*, ur.rating AS game_rating FROM users u
           LEFT JOIN user_ratings ur ON ur.user_id = u.uid AND ur.game_type = ?
           ORDER BY COALESCE(ur.rating, ${RATING_START}) DESC, u.wins DESC, u.exp DESC LIMIT 50`,
        ).bind(game).all<Record<string, unknown>>()
      : await env.DB.prepare(
          `SELECT u.*,
             (SELECT COALESCE(SUM(rating), 0) FROM user_ratings WHERE user_id = u.uid) AS total_rating
           FROM users u
           ORDER BY total_rating DESC, u.wins DESC, u.exp DESC LIMIT 50`,
        ).all<Record<string, unknown>>();
    const ratingsByUser = await getRatingsByUser(
      env, (results ?? []).map((u) => u.uid as string),
    );
    return json({
      ratingGame: game ?? 'total',
      users: (results ?? []).map((u) => publicProfile(
        u,
        ratingsByUser.get(u.uid as string) ?? {},
        game
          ? {
              rating: typeof u.game_rating === 'number' ? u.game_rating : RATING_START,
              gameType: game,
            }
          : undefined,
      )),
    });
  }
  const { results } = await env.DB.prepare(
    'SELECT * FROM users ORDER BY wins DESC, exp DESC LIMIT 50',
  ).all<Record<string, unknown>>();
  const ratingsByUser = await getRatingsByUser(
    env, (results ?? []).map((u) => u.uid as string),
  );
  return json({
    users: (results ?? []).map((u) => publicProfile(u, ratingsByUser.get(u.uid as string) ?? {})),
  });
}

// --- match history (from finished rooms; no separate table) ---

export async function handleRecentMatches(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const { results } = await env.DB.prepare(
    "SELECT id, game_type, entry_fee, winner_uid, updated_at, state_json FROM rooms WHERE status = 'finished' ORDER BY updated_at DESC LIMIT 20",
  ).all<Record<string, unknown>>();
  const matches = await Promise.all((results ?? []).map(async (r) => {
    let state: Record<string, unknown> = {};
    try {
      state = JSON.parse(r.state_json as string) as Record<string, unknown>;
    } catch {
      state = {};
    }
    const players = state.players as Record<string, { id?: string; name?: string }> | undefined;
    const names = players ? Object.values(players).map((p) => p?.name ?? '').filter(Boolean) : [];
    const winner = r.winner_uid ? await loadUser(env, r.winner_uid as string) : null;
    const winners = state.winners as string[] | undefined;
    return {
      id: r.id, roomId: r.id, winnerName: (winner?.username as string) ?? '',
      entryFee: r.entry_fee, totalPlayersCount: names.length,
      isDraw: (state.isDraw as boolean) ?? false,
      rankings: winners ?? (winner ? [winner.username as string] : []),
      timestamp: r.updated_at, gameType: r.game_type,
    };
  }));
  return json({ matches });
}

// --- rewards: achievements + level-up (server-validated) ---

type QuestPeriod = 'daily' | 'weekly' | 'monthly' | 'lifetime';
type QuestMetric = 'login' | 'played' | 'wins' | 'games' | 'friendGames' | 'moves';
// Lifetime achievements are tiered ladders judged generically too:
// lifetimeMetricValue(...) >= target. The client mirrors this table
// in Lobbies.tsx — keep both copies in sync.
type LifetimeMetric =
  | 'matches' | 'wins' | 'uniqueGames' | 'friendGames'
  | 'collection' | 'winStreak' | 'gamesWith10Wins' | 'level';

interface QuestDef {
  coins: number;
  period: QuestPeriod;
  // Period quests are judged generically: stats[metric] >= target.
  metric?: QuestMetric;
  lifetimeMetric?: LifetimeMetric;
  target?: number;
}

const ACHIEVEMENTS: Record<string, QuestDef> = {
  // Daily pool (14 candidates, 6 shown per day — see QUEST_POOLS)
  daily_quick_start: { coins: 50, period: 'daily', metric: 'login', target: 1 },
  daily_play_3: { coins: 100, period: 'daily', metric: 'played', target: 3 },
  daily_win_2: { coins: 150, period: 'daily', metric: 'wins', target: 2 },
  daily_play_5: { coins: 200, period: 'daily', metric: 'played', target: 5 },
  daily_moves_100: { coins: 250, period: 'daily', metric: 'moves', target: 100 },
  daily_explorer_4: { coins: 250, period: 'daily', metric: 'games', target: 4 },
  daily_play_8: { coins: 300, period: 'daily', metric: 'played', target: 8 },
  daily_win_3: { coins: 300, period: 'daily', metric: 'wins', target: 3 },
  daily_moves_200: { coins: 400, period: 'daily', metric: 'moves', target: 200 },
  daily_explorer_5: { coins: 400, period: 'daily', metric: 'games', target: 5 },
  daily_win_5: { coins: 500, period: 'daily', metric: 'wins', target: 5 },
  daily_friend_2: { coins: 500, period: 'daily', metric: 'friendGames', target: 2 },
  daily_friend_3: { coins: 600, period: 'daily', metric: 'friendGames', target: 3 },
  daily_play_12: { coins: 700, period: 'daily', metric: 'played', target: 12 },
  // Weekly pool (12 candidates, 5 shown per week)
  weekly_play_25: { coins: 500, period: 'weekly', metric: 'played', target: 25 },
  weekly_win_10: { coins: 700, period: 'weekly', metric: 'wins', target: 10 },
  weekly_play_35: { coins: 900, period: 'weekly', metric: 'played', target: 35 },
  weekly_explorer_8: { coins: 900, period: 'weekly', metric: 'games', target: 8 },
  weekly_moves_600: { coins: 900, period: 'weekly', metric: 'moves', target: 600 },
  weekly_friend_6: { coins: 1000, period: 'weekly', metric: 'friendGames', target: 6 },
  weekly_win_15: { coins: 1000, period: 'weekly', metric: 'wins', target: 15 },
  weekly_play_45: { coins: 1200, period: 'weekly', metric: 'played', target: 45 },
  weekly_explorer_10: { coins: 1400, period: 'weekly', metric: 'games', target: 10 },
  weekly_friend_10: { coins: 1400, period: 'weekly', metric: 'friendGames', target: 10 },
  weekly_moves_1000: { coins: 1600, period: 'weekly', metric: 'moves', target: 1000 },
  weekly_win_25: { coins: 2000, period: 'weekly', metric: 'wins', target: 25 },
  // Monthly pool (12 candidates, 5 shown per month)
  monthly_play_100: { coins: 2000, period: 'monthly', metric: 'played', target: 100 },
  monthly_win_35: { coins: 3000, period: 'monthly', metric: 'wins', target: 35 },
  monthly_play_140: { coins: 3500, period: 'monthly', metric: 'played', target: 140 },
  monthly_explorer_12: { coins: 3500, period: 'monthly', metric: 'games', target: 12 },
  monthly_moves_2500: { coins: 3500, period: 'monthly', metric: 'moves', target: 2500 },
  monthly_friend_20: { coins: 4000, period: 'monthly', metric: 'friendGames', target: 20 },
  monthly_win_50: { coins: 4000, period: 'monthly', metric: 'wins', target: 50 },
  monthly_play_180: { coins: 4500, period: 'monthly', metric: 'played', target: 180 },
  monthly_friend_30: { coins: 4500, period: 'monthly', metric: 'friendGames', target: 30 },
  monthly_explorer_18: { coins: 5000, period: 'monthly', metric: 'games', target: 18 },
  monthly_moves_4000: { coins: 6000, period: 'monthly', metric: 'moves', target: 4000 },
  monthly_win_80: { coins: 6500, period: 'monthly', metric: 'wins', target: 80 },
  // Lifetime achievements: tiered ladders (fixed set, no rotation).
  // Pre-tier ids keep their original conditions so already-claimed
  // achievements stay claimed; rewards were rebalanced across the
  // ladder (top tier stays 300,000; ladder total 1,093,000).
  lifetime_beginner_journey: { coins: 1000, period: 'lifetime', lifetimeMetric: 'matches', target: 10 },
  lifetime_play_50: { coins: 2000, period: 'lifetime', lifetimeMetric: 'matches', target: 50 },
  lifetime_play_100: { coins: 4000, period: 'lifetime', lifetimeMetric: 'matches', target: 100 },
  lifetime_play_250: { coins: 8000, period: 'lifetime', lifetimeMetric: 'matches', target: 250 },
  lifetime_play_500: { coins: 15000, period: 'lifetime', lifetimeMetric: 'matches', target: 500 },
  lifetime_veteran_player: { coins: 40000, period: 'lifetime', lifetimeMetric: 'matches', target: 1000 },
  lifetime_play_2500: { coins: 75000, period: 'lifetime', lifetimeMetric: 'matches', target: 2500 },
  lifetime_ultimate_legend: { coins: 300000, period: 'lifetime', lifetimeMetric: 'matches', target: 5000 },
  lifetime_win_10: { coins: 1000, period: 'lifetime', lifetimeMetric: 'wins', target: 10 },
  lifetime_win_50: { coins: 3000, period: 'lifetime', lifetimeMetric: 'wins', target: 50 },
  lifetime_master_player: { coins: 8000, period: 'lifetime', lifetimeMetric: 'wins', target: 100 },
  lifetime_win_250: { coins: 20000, period: 'lifetime', lifetimeMetric: 'wins', target: 250 },
  lifetime_game_master: { coins: 75000, period: 'lifetime', lifetimeMetric: 'wins', target: 500 },
  lifetime_win_1000: { coins: 120000, period: 'lifetime', lifetimeMetric: 'wins', target: 1000 },
  lifetime_game_explorer: { coins: 3000, period: 'lifetime', lifetimeMetric: 'uniqueGames', target: 5 },
  lifetime_explorer_10: { coins: 8000, period: 'lifetime', lifetimeMetric: 'uniqueGames', target: 10 },
  lifetime_explorer_15: { coins: 20000, period: 'lifetime', lifetimeMetric: 'uniqueGames', target: 15 },
  lifetime_explorer_18: { coins: 40000, period: 'lifetime', lifetimeMetric: 'uniqueGames', target: 18 },
  lifetime_friend_10: { coins: 1000, period: 'lifetime', lifetimeMetric: 'friendGames', target: 10 },
  lifetime_friend_50: { coins: 3000, period: 'lifetime', lifetimeMetric: 'friendGames', target: 50 },
  lifetime_friend_100: { coins: 6000, period: 'lifetime', lifetimeMetric: 'friendGames', target: 100 },
  lifetime_friend_250: { coins: 15000, period: 'lifetime', lifetimeMetric: 'friendGames', target: 250 },
  lifetime_social_legend: { coins: 50000, period: 'lifetime', lifetimeMetric: 'friendGames', target: 500 },
  lifetime_collection_5: { coins: 1000, period: 'lifetime', lifetimeMetric: 'collection', target: 5 },
  lifetime_collection_10: { coins: 3000, period: 'lifetime', lifetimeMetric: 'collection', target: 10 },
  lifetime_collection_master: { coins: 20000, period: 'lifetime', lifetimeMetric: 'collection', target: 20 },
  lifetime_collection_40: { coins: 40000, period: 'lifetime', lifetimeMetric: 'collection', target: 40 },
  lifetime_streak_3: { coins: 1000, period: 'lifetime', lifetimeMetric: 'winStreak', target: 3 },
  lifetime_streak_5: { coins: 3000, period: 'lifetime', lifetimeMetric: 'winStreak', target: 5 },
  lifetime_perfect_streak: { coins: 25000, period: 'lifetime', lifetimeMetric: 'winStreak', target: 10 },
  lifetime_streak_15: { coins: 60000, period: 'lifetime', lifetimeMetric: 'winStreak', target: 15 },
  lifetime_multi_3: { coins: 5000, period: 'lifetime', lifetimeMetric: 'gamesWith10Wins', target: 3 },
  lifetime_multi_game_champion: { coins: 20000, period: 'lifetime', lifetimeMetric: 'gamesWith10Wins', target: 5 },
  lifetime_multi_10: { coins: 50000, period: 'lifetime', lifetimeMetric: 'gamesWith10Wins', target: 10 },
  lifetime_level_5: { coins: 1000, period: 'lifetime', lifetimeMetric: 'level', target: 5 },
  lifetime_level_10: { coins: 4000, period: 'lifetime', lifetimeMetric: 'level', target: 10 },
  lifetime_level_20: { coins: 12000, period: 'lifetime', lifetimeMetric: 'level', target: 20 },
  lifetime_level_30: { coins: 30000, period: 'lifetime', lifetimeMetric: 'level', target: 30 },
};

// Quest pools: each period shows a random subset, identical for every
// user. Selection is seeded by the period key, so server and client
// (which carries an identical copy of this table + algorithm in
// Lobbies.tsx) always agree. Keep both copies in sync.
const QUEST_POOLS: Record<'daily' | 'weekly' | 'monthly', { show: number; ids: string[] }> = {
  daily: {
    show: 6,
    ids: [
      'daily_quick_start', 'daily_play_3', 'daily_win_2',
      'daily_play_5', 'daily_moves_100', 'daily_explorer_4',
      'daily_play_8', 'daily_win_3', 'daily_moves_200',
      'daily_explorer_5', 'daily_win_5', 'daily_friend_2',
      'daily_friend_3', 'daily_play_12',
    ],
  },
  weekly: {
    show: 5,
    ids: [
      'weekly_play_25', 'weekly_win_10', 'weekly_play_35',
      'weekly_explorer_8', 'weekly_moves_600', 'weekly_friend_6',
      'weekly_win_15', 'weekly_play_45', 'weekly_explorer_10',
      'weekly_friend_10', 'weekly_moves_1000', 'weekly_win_25',
    ],
  },
  monthly: {
    show: 5,
    ids: [
      'monthly_play_100', 'monthly_win_35', 'monthly_play_140',
      'monthly_explorer_12', 'monthly_moves_2500', 'monthly_friend_20',
      'monthly_win_50', 'monthly_play_180', 'monthly_friend_30',
      'monthly_explorer_18', 'monthly_moves_4000', 'monthly_win_80',
    ],
  },
};

// Deterministic selection: FNV-1a hash of `${period}:${periodKey}` seeds
// mulberry32, Fisher-Yates shuffle of the pool, take `show`, then restore
// pool order for display.
function selectedQuestIds(period: 'daily' | 'weekly' | 'monthly', now: number): string[] {
  const pool = QUEST_POOLS[period];
  const key = period === 'daily' ? dayKey(now) : period === 'weekly' ? weekKey(now) : monthKey(now);
  const seedStr = `${period}:${key}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  let a = h >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const shuffled = [...pool.ids];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const picked = new Set(shuffled.slice(0, pool.show));
  return pool.ids.filter((id) => picked.has(id));
}

// Quest periods are JST-based (UTC+9, no DST): resets land at 00:00 JST.
// Shifting the instant by +9h and reading UTC fields gives JST wall-clock
// components. Weeks start on Monday; the week key is the ISO week
// (`2026-W51`), the month key is the calendar month (`2026-12`).
// The client mirrors this in Lobbies.tsx — keep both copies in sync.
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

function jstDate(now: number): Date {
  return new Date(now + JST_OFFSET_MS);
}

function dayKey(now: number): string {
  return jstDate(now).toISOString().slice(0, 10);
}

function weekKey(now: number): string {
  const d = jstDate(now);
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7; // Mon=1 .. Sun=7
  date.setUTCDate(date.getUTCDate() + 4 - day); // Thursday of this week
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function monthKey(now: number): string {
  return jstDate(now).toISOString().slice(0, 7);
}

function periodStart(period: QuestPeriod, now: number): number {
  const d = jstDate(now);
  if (period === 'weekly') {
    const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() - (day - 1)); // back to Monday
    return date.getTime() - JST_OFFSET_MS;
  }
  if (period === 'monthly') {
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - JST_OFFSET_MS;
  }
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - JST_OFFSET_MS;
}

function questClaimKey(period: QuestPeriod, id: string, now: number): string {
  if (period === 'daily') return `${dayKey(now)}:${id}`;
  if (period === 'weekly') return `${weekKey(now)}:${id}`;
  if (period === 'monthly') return `${monthKey(now)}:${id}`;
  return id;
}

interface PeriodStats {
  played: number;
  wins: number;
  games: Set<string>;
  friendGames: number;
  moves: number;
}

async function computePeriodStats(env: Env, uid: string, since: number): Promise<PeriodStats> {
  const dayStart = since;
  const { results: finished } = await env.DB.prepare(
    "SELECT id, game_type, winner_uid, state_json FROM rooms WHERE status = 'finished' AND updated_at >= ?",
  ).bind(dayStart).all<Record<string, unknown>>();
  const { results: friends } = await env.DB.prepare(
    'SELECT uid1, uid2 FROM friends WHERE uid1 = ? OR uid2 = ?',
  ).bind(uid, uid).all<{ uid1: string; uid2: string }>();
  const friendSet = new Set((friends ?? []).map((f) => (f.uid1 === uid ? f.uid2 : f.uid1)));
  const played = new Set<string>();
  const games = new Set<string>();
  let wins = 0;
  let friendGames = 0;
  for (const r of finished ?? []) {
    let state: Record<string, unknown> = {};
    try {
      state = JSON.parse(r.state_json as string) as Record<string, unknown>;
    } catch {
      state = {};
    }
    const players = state.players as Record<string, { id?: string }> | undefined;
    const ids = players ? Object.values(players).map((p) => p?.id ?? '').filter(Boolean) : [];
    if (!ids.includes(uid) && r.winner_uid !== uid) continue;
    // Participation is proven by a move (host-only rooms with no move yet
    // are not completed matches for this player).
    const moved = await env.DB.prepare('SELECT seq FROM moves WHERE room_id = ? AND uid = ? LIMIT 1')
      .bind(r.id as string, uid).first();
    if (!moved) continue;
    played.add(r.id as string);
    games.add(r.game_type as string);
    if (r.winner_uid === uid) wins++;
    if (ids.some((id) => friendSet.has(id))) friendGames++;
  }
  const moves = await env.DB.prepare('SELECT COUNT(*) AS n FROM moves WHERE uid = ? AND created_at >= ?')
    .bind(uid, dayStart).first<{ n: number }>();
  return { played: played.size, wins, games, friendGames, moves: moves?.n ?? 0 };
}

// Lifetime friend-match count for the lifetime_social_legend quest.
// Participation is proven by a move, same as computePeriodStats; the scan
// stops at the quest target so it stays bounded.
async function computeLifetimeFriendGames(env: Env, uid: string, cap = 500): Promise<number> {
  const { results: friends } = await env.DB.prepare(
    'SELECT uid1, uid2 FROM friends WHERE uid1 = ? OR uid2 = ?',
  ).bind(uid, uid).all<{ uid1: string; uid2: string }>();
  const friendSet = new Set((friends ?? []).map((f) => (f.uid1 === uid ? f.uid2 : f.uid1)));
  if (friendSet.size === 0) return 0;
  const { results: rooms } = await env.DB.prepare(
    "SELECT r.state_json AS state_json FROM rooms r JOIN moves m ON m.room_id = r.id WHERE r.status = 'finished' AND m.uid = ? GROUP BY r.id",
  ).bind(uid).all<Record<string, unknown>>();
  let count = 0;
  for (const r of rooms ?? []) {
    let state: Record<string, unknown> = {};
    try {
      state = JSON.parse(r.state_json as string) as Record<string, unknown>;
    } catch {
      continue;
    }
    const players = state.players as Record<string, { id?: string }> | undefined;
    const ids = players ? Object.values(players).map((pl) => pl?.id ?? '').filter(Boolean) : [];
    if (ids.some((id) => friendSet.has(id))) {
      count++;
      if (count >= cap) break;
    }
  }
  return count;
}

async function computeWinStreak(env: Env, uid: string, maxRooms = 100): Promise<number> {
  // My most recent finished matches (participation proven by a move),
  // newest first; count consecutive wins from the top. A draw or a loss
  // breaks the streak.
  const { results } = await env.DB.prepare(
    "SELECT r.winner_uid AS winner_uid FROM rooms r JOIN moves m ON m.room_id = r.id " +
    "WHERE r.status = 'finished' AND m.uid = ? GROUP BY r.id ORDER BY r.updated_at DESC LIMIT ?",
  ).bind(uid, maxRooms).all<{ winner_uid: string | null }>();
  let streak = 0;
  for (const r of results ?? []) {
    if (r.winner_uid === uid) streak++;
    else break;
  }
  return streak;
}

// Current value of one lifetime metric, computed only when a claim for
// that metric comes in. `cap` bounds the friend-games scan at the tier
// target.
async function lifetimeMetricValue(
  env: Env,
  me: { uid: string; games_played: number; wins: number; exp: number },
  skins: Record<string, unknown>,
  metric: LifetimeMetric,
  cap: number,
): Promise<number> {
  switch (metric) {
    case 'matches': return me.games_played;
    case 'wins': return me.wins;
    case 'level': return getPlayerLevel(me.exp).level;
    case 'uniqueGames': {
      const { results } = await env.DB.prepare(
        'SELECT COUNT(DISTINCT game_type) AS n FROM rooms r JOIN moves m ON m.room_id = r.id WHERE m.uid = ?',
      ).bind(me.uid).all<{ n: number }>();
      return results?.[0]?.n ?? 0;
    }
    case 'gamesWith10Wins': {
      const { results } = await env.DB.prepare(
        "SELECT game_type, COUNT(*) AS n FROM rooms WHERE status = 'finished' AND winner_uid = ? GROUP BY game_type",
      ).bind(me.uid).all<{ game_type: string; n: number }>();
      return (results ?? []).filter((r) => r.n >= 10).length;
    }
    case 'friendGames': return computeLifetimeFriendGames(env, me.uid, cap);
    case 'collection':
      return strArr(skins.ownedDiceSkins).length + strArr(skins.ownedCoinSkins).length
        + strArr(skins.ownedBoardSkins).length + strArr(skins.ownedBorderSkins).length
        + strArr(skins.ownedThemeTemplates).length + strArr(skins.ownedShogiPresets).length
        + strArr(skins.ownedChessPresets).length + strArr(skins.ownedShogiBoardPresets).length
        + strArr(skins.ownedChessBoardPresets).length;
    case 'winStreak': return computeWinStreak(env, me.uid);
  }
}

export async function handleClaimAchievement(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const id = typeof parsed.body.achievementId === 'string' ? parsed.body.achievementId : '';
  const reward = ACHIEVEMENTS[id];
  if (!reward) return err('unknown achievement', 400);
  // Only this period's selected quests can be claimed (same selection
  // every user sees).
  if (reward.period !== 'lifetime' && !selectedQuestIds(reward.period, Date.now()).includes(id)) {
    return err('quest not available this period', 400);
  }
  const row = await loadUser(env, me.uid);
  if (!row) return err('unauthorized', 401);
  const skins = parseSkins(row as { skins_json?: string });
  const claimed = new Set(strArr(skins.unlockedAchievements));
  const key = questClaimKey(reward.period, id, Date.now());
  if (claimed.has(key) || (reward.period === 'lifetime' && claimed.has(id))) {
    return err('already claimed', 409);
  }
  // Criteria, computed server-side from rooms/moves/users — never from the
  // client's `done` flag.
  const now = Date.now();
  let ok = false;
  if (reward.period === 'lifetime') {
    if (reward.lifetimeMetric && reward.target !== undefined) {
      const value = await lifetimeMetricValue(env, me, skins, reward.lifetimeMetric, reward.target);
      ok = value >= reward.target;
    }
  } else if (reward.metric && reward.target !== undefined) {
    const stats = await computePeriodStats(env, me.uid, periodStart(reward.period, now));
    const value = reward.metric === 'login' ? 1
      : reward.metric === 'games' ? stats.games.size
      : stats[reward.metric];
    ok = value >= reward.target;
  }
  if (!ok) return err('achievement not completed', 400);
  // v1.2.16: the write is conditional (see writeSkinsChecked) so a
  // concurrent skins_json writer cannot silently lose this claim.
  for (let attempt = 0; attempt < 5; attempt++) {
    const fresh = await loadUser(env, me.uid);
    if (!fresh) return err('unauthorized', 401);
    const freshSkins = parseSkins(fresh as { skins_json?: string });
    const freshClaimed = new Set(strArr(freshSkins.unlockedAchievements));
    if (freshClaimed.has(key) || (reward.period === 'lifetime' && freshClaimed.has(id))) {
      return err('already claimed', 409);
    }
    freshClaimed.add(key);
    freshSkins.unlockedAchievements = [...freshClaimed];
    if (await writeSkinsChecked(env, me.uid, (fresh.skins_json as string) ?? '{}', freshSkins, reward.coins)) {
      return json({ ok: true, coins: reward.coins });
    }
  }
  return err('claim failed, please retry', 500);
}

export async function handleLevelUpReward(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const level = typeof parsed.body.level === 'number' ? Math.trunc(parsed.body.level) : 0;
  if (level <= 1) return err('level required', 400);
  const row = await loadUser(env, me.uid);
  if (!row) return err('unauthorized', 401);
  // v1.2.10: level 1 is the starting level, so lastClaimedLevel is 0 when
  // nothing was ever claimed — baseline it at 1 (see the loop below).
  // Without this, a level-1 user gets the modal on every reload and the
  // claim for level 1 is rejected (no coins, popup repeats forever).
  const actualLevel = getPlayerLevel(me.exp).level;
  if (actualLevel < level) return err('level not reached', 400);
  // v1.2.16: the write is conditional (see writeSkinsChecked) so a
  // concurrent skins_json writer cannot silently lose this claim.
  // claimedLevel is re-read every attempt, so a claim that landed in
  // the meantime is honoured (409) and the payout shrinks accordingly.
  for (let attempt = 0; attempt < 5; attempt++) {
    const fresh = await loadUser(env, me.uid);
    if (!fresh) return err('unauthorized', 401);
    const freshSkins = parseSkins(fresh as { skins_json?: string });
    const claimedLevel = Math.max(1, typeof freshSkins.lastClaimedLevel === 'number' ? freshSkins.lastClaimedLevel : 0);
    if (claimedLevel >= level) return err('already claimed', 409);
    // Pay per level gained, so a multi-level jump pays what the modal shows
    // (before: a flat 1000 no matter how many levels were gained).
    const gained = (level - claimedLevel) * 1000;
    freshSkins.lastClaimedLevel = level;
    if (await writeSkinsChecked(env, me.uid, (fresh.skins_json as string) ?? '{}', freshSkins, gained)) {
      return json({ ok: true, coins: gained, level });
    }
  }
  return err('claim failed, please retry', 500);
}

// --- cosmetics store ---

// Prices copied from src/store/{dice,coin,board,border}Themes.ts and the
// theme list in SkinsStore.tsx (2026-12-11). Admin storePrices overrides in
// global settings win when present.
const STORE_PRICES: Record<string, number> = {
  'dice:classic': 0, 'dice:golden': 500, 'dice:laser': 650, 'dice:cosmic': 800,
  'dice:crimson': 900, 'dice:emerald': 1000, 'dice:sapphire': 1100, 'dice:amethyst': 1200,
  'dice:lava': 1350, 'dice:void': 1500, 'dice:ghost': 1600, 'dice:iron': 450,
  'dice:toxic': 600, 'dice:bone': 750,
  'coin:classic': 0, 'coin:golden': 600, 'coin:shield': 500, 'coin:cosmic': 800,
  'coin:diamond': 1000, 'coin:dragon': 900,
  'board:classic': 0, 'board:marble': 600, 'board:cyberpunk': 800, 'board:cosmic': 1000,
  'board:diamond': 1500, 'board:crimson': 1200, 'board:emerald': 1100,
  'boarder:classic': 0, 'boarder:wooden-oak': 1500, 'boarder:wooden-walnut': 1800,
  'boarder:wooden-mahogany': 2200, 'boarder:wooden-pine': 2500, 'boarder:wooden-ebony': 3000,
  'theme:default': 0, 'theme:light': 10000, 'theme:glass': 15000, 'theme:cyber': 20000,
  'theme:royal': 25000, 'theme:wooden-oak': 30000, 'theme:wooden-walnut': 35000,
  'theme:wooden-mahogany': 40000, 'theme:wooden-pine': 45000, 'theme:wooden-ebony': 50000,
  'theme:liquid-glass': 60000,
  // v1.3.5: shogi piece presets (lishogi art, public/shogi/presets/).
  // 'default' is the free code-generated set; every lishogi set is 5000.
  'shogi:default': 0,
  'shogi:1kanji_3d': 5000, 'shogi:2kanji_3d': 5000, 'shogi:alfaerie': 5000,
  'shogi:better_8_bit': 5000, 'shogi:characters': 5000, 'shogi:dewitt_1kanji': 5000,
  'shogi:dewitt_2kanji': 5000, 'shogi:dewitt_czech': 5000, 'shogi:dobutsu': 5000,
  'shogi:engraved_cz': 5000, 'shogi:engraved_cz_bnw': 5000, 'shogi:firi': 5000,
  'shogi:glass': 5000, 'shogi:greenwade': 5000, 'shogi:hitomoji': 5000,
  'shogi:international': 5000, 'shogi:intl_bnw': 5000, 'shogi:intl_colored_2d': 5000,
  'shogi:intl_colored_3d': 5000, 'shogi:intl_monochrome_2d': 5000, 'shogi:intl_portella': 5000,
  'shogi:intl_shadowed': 5000, 'shogi:intl_wooden_3d': 5000, 'shogi:joyful': 5000,
  'shogi:kanji_brown': 5000, 'shogi:kanji_guide_shadowed': 5000, 'shogi:kanji_light': 5000,
  'shogi:kanji_red_wood': 5000, 'shogi:logy_games': 5000, 'shogi:mnemonic': 5000,
  'shogi:modernica': 5000, 'shogi:orangain': 5000, 'shogi:pixel': 5000,
  'shogi:portella': 5000, 'shogi:portella_2kanji': 5000, 'shogi:ryoko_1kanji': 5000,
  'shogi:shogi_bnw': 5000, 'shogi:shogi_cz': 5000, 'shogi:shogi_fcz': 5000,
  'shogi:simple_kanji': 5000, 'shogi:vald_opt': 5000, 'shogi:valdivia': 5000,
  'shogi:western': 5000,
  // v1.3.9: chess piece presets (lichess lila art, public/chess/presets/).
  // 'default' is the free Cburnett set; every lichess set is 5000.
  'chess:default': 0,
  'chess:merida': 5000, 'chess:alpha': 5000, 'chess:pirouetti': 5000,
  'chess:chessnut': 5000, 'chess:chess7': 5000, 'chess:reillycraig': 5000,
  'chess:companion': 5000, 'chess:riohacha': 5000, 'chess:kosal': 5000,
  'chess:leipzig': 5000, 'chess:fantasy': 5000, 'chess:spatial': 5000,
  'chess:celtic': 5000, 'chess:california': 5000, 'chess:caliente': 5000,
  'chess:pixel': 5000, 'chess:firi': 5000, 'chess:rhosgfx': 5000,
  'chess:maestro': 5000, 'chess:fresca': 5000, 'chess:cardinal': 5000,
  'chess:gioco': 5000, 'chess:tatiana': 5000, 'chess:staunty': 5000,
  'chess:cooke': 5000, 'chess:papercut': 5000, 'chess:minimal-warmth': 5000,
  'chess:governor': 5000, 'chess:dubrovny': 5000, 'chess:shahi-ivory-brown': 5000,
  'chess:icpieces': 5000, 'chess:mpchess': 5000, 'chess:kiwen-suwi': 5000,
  'chess:totoy': 5000, 'chess:chessboart': 5000, 'chess:horsey': 5000,
  'chess:anarcandy': 5000, 'chess:xkcd': 5000, 'chess:shapes': 5000,
  'chess:letter': 5000, 'chess:disguised': 5000,
  // v1.4.16: chess board-image presets (lichess lila art,
  // public/chess/boards/) and shogi board presets (lishogi art,
  // public/shogi/boards/). 'default' is free; every board is 5000.
  'chessboard:default': 0, 'chessboard:blue-marble': 5000, 'chessboard:blue': 5000, 'chessboard:blue2': 5000,
  'chessboard:blue3': 5000, 'chessboard:brown': 5000, 'chessboard:canvas2': 5000,
  'chessboard:green-plastic': 5000, 'chessboard:green': 5000, 'chessboard:grey': 5000,
  'chessboard:horsey': 5000, 'chessboard:ic': 5000, 'chessboard:leather': 5000, 'chessboard:maple': 5000,
  'chessboard:maple2': 5000, 'chessboard:marble': 5000, 'chessboard:metal': 5000, 'chessboard:olive': 5000,
  'chessboard:pink-pyramid': 5000, 'chessboard:purple-diag': 5000, 'chessboard:purple': 5000,
  'chessboard:wood': 5000, 'chessboard:wood2': 5000, 'chessboard:wood3': 5000, 'chessboard:wood4': 5000,
  'chessboard:chessboart': 5000, 'chessboard:newspaper': 5000,
  'shogiboard:default': 0, 'shogiboard:kaya1': 5000, 'shogiboard:kaya2': 5000,
  'shogiboard:kinkaku': 5000, 'shogiboard:oak': 5000, 'shogiboard:painting1': 5000,
  'shogiboard:painting2': 5000, 'shogiboard:space': 5000, 'shogiboard:wood': 5000, 'shogiboard:wood1': 5000,
  'shogiboard:blue': 5000, 'shogiboard:gray': 5000, 'shogiboard:natural': 5000, 'shogiboard:orange': 5000,
};
const STORE_OWNED_FIELD: Record<string, string> = {
  dice: 'ownedDiceSkins', coin: 'ownedCoinSkins', board: 'ownedBoardSkins',
  boarder: 'ownedBorderSkins', theme: 'ownedThemeTemplates', shogi: 'ownedShogiPresets',
  chess: 'ownedChessPresets', shogiboard: 'ownedShogiBoardPresets',
  chessboard: 'ownedChessBoardPresets',
};

export async function handleStorePurchase(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const type = typeof parsed.body.type === 'string' ? parsed.body.type : '';
  const skinKey = typeof parsed.body.skinKey === 'string' ? parsed.body.skinKey : '';
  const ownedField = STORE_OWNED_FIELD[type];
  if (!ownedField || !skinKey) return err('unknown skin', 400);
  // Admin price override (global settings storePrices) wins.
  let price = STORE_PRICES[`${type}:${skinKey}`];
  if (price === undefined) return err('unknown skin', 400);
  try {
    const srow = await env.DB.prepare("SELECT value_json FROM settings WHERE key = 'global'")
      .first<{ value_json: string }>();
    if (srow) {
      const s = JSON.parse(srow.value_json) as { storePrices?: Record<string, number> };
      const override = s.storePrices?.[`${type}_${skinKey}`];
      if (typeof override === 'number') price = override;
    }
  } catch {
    // ignore — fall back to the static price
  }
  // v1.2.16: debit + ownership are one conditional UPDATE (see
  // writeSkinsChecked), retried on a lost race. The old code debited
  // first and then overwrote skins_json unconditionally, so a purchase
  // landing at the same moment as another skins_json writer (level-up
  // auto-claim, achievement, profile save) could silently vanish —
  // the theme showed as not owned after reload and could be bought
  // again. A 200 now means the write actually landed.
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await loadUser(env, me.uid);
    if (!row) return err('unauthorized', 401);
    const skins = parseSkins(row as { skins_json?: string });
    const owned = new Set(strArr(skins[ownedField]));
    if (owned.has(skinKey)) return err('already owned', 409);
    if (price > 0 && Number(row.coins ?? 0) < price) return err('insufficient coins', 400);
    owned.add(skinKey);
    skins[ownedField] = [...owned];
    if (await writeSkinsChecked(env, me.uid, (row.skins_json as string) ?? '{}', skins, -price)) {
      const updated = await loadUser(env, me.uid);
      return json({ ok: true, coins: updated?.coins ?? 0 });
    }
  }
  return err('purchase failed, please retry', 500);
}

// --- daily spin (server picks the prize; 24h cooldown) ---

const SPIN_SECTORS = [100, 250, 50, 500, 200, 1000, 300, 150];

export async function handleDailySpin(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const row = await loadUser(env, me.uid);
  if (!row) return err('unauthorized', 401);
  const lastSpin = (row.last_spin_at as number) ?? 0;
  const now = Date.now();
  if (now - lastSpin < 24 * 60 * 60 * 1000) {
    return err('spin is on cooldown', 429);
  }
  const idx = Math.floor(Math.random() * SPIN_SECTORS.length);
  const coins = SPIN_SECTORS[idx];
  await env.DB.prepare('UPDATE users SET coins = coins + ?, last_spin_at = ? WHERE uid = ?')
    .bind(coins, now, me.uid).run();
  return json({ ok: true, sectorIndex: idx, coins });
}

// --- consecutive login bonus (JST days, 7-day cycle) ---

/**
 * POST /api/login-bonus/claim — called by the lobby on mount. Pays the
 * day's bonus on the first call of each JST day and always returns the
 * current state, so repeat calls the same day are a harmless no-op
 * (coins: 0). The payout UPDATE is conditional on the stored last-paid
 * day still being the value that was read, so concurrent claims (two
 * tabs/devices) can never pay twice; the loser re-reads and reports
 * the already-claimed state.
 */
export async function handleClaimLoginBonus(env: Env, req: Request): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const todayDay = jstDayString(Date.now());
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await loadUser(env, me.uid);
    if (!row) return err('unauthorized', 401);
    const lastClaimDay = typeof row.login_bonus_last_day === 'string' ? row.login_bonus_last_day : '';
    const storedDays = typeof row.login_streak === 'number' ? row.login_streak : 0;
    const result = computeLoginBonus(lastClaimDay, storedDays, todayDay);
    if (!result.claimed) {
      return json({
        ok: true,
        claimedToday: true,
        coins: 0,
        consecutiveDays: result.consecutiveDays,
        cycleDay: result.cycleDay,
        rewards: LOGIN_BONUS_COINS,
        balance: typeof row.coins === 'number' ? row.coins : 0,
      });
    }
    const res = await env.DB.prepare(
      'UPDATE users SET coins = coins + ?, login_streak = ?, login_bonus_last_day = ? WHERE uid = ? AND login_bonus_last_day = ?',
    ).bind(result.coins, result.consecutiveDays, todayDay, me.uid, lastClaimDay).run();
    if (((res.meta as { changes?: number } | undefined)?.changes ?? 0) === 1) {
      const updated = await loadUser(env, me.uid);
      return json({
        ok: true,
        claimedToday: true,
        coins: result.coins,
        consecutiveDays: result.consecutiveDays,
        cycleDay: result.cycleDay,
        rewards: LOGIN_BONUS_COINS,
        balance: typeof updated?.coins === 'number' ? updated.coins : 0,
      });
    }
    // Lost a concurrent claim race — loop to re-read and report state.
  }
  return err('claim failed, please retry', 500);
}

// --- room chat ---

export async function handleRoomChatSend(env: Env, req: Request, roomId: string): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const text = typeof parsed.body.text === 'string' ? parsed.body.text.trim().slice(0, 500) : '';
  if (!text) return err('text required', 400);
  const room = await env.DB.prepare('SELECT id, state_json FROM rooms WHERE id = ?').bind(roomId.toUpperCase()).first<Record<string, unknown>>();
  if (!room) return err('room not found', 404);
  // Only room participants may chat.
  let state: Record<string, unknown> = {};
  try {
    state = JSON.parse(room.state_json as string) as Record<string, unknown>;
  } catch {
    state = {};
  }
  const players = state.players as Record<string, { id?: string }> | undefined;
  const ids = players ? Object.values(players).map((p) => p?.id ?? '') : [];
  if (!ids.includes(me.uid) && (room as { host_uid?: string }).host_uid !== me.uid) {
    return err('not a participant', 403);
  }
  const senderName = me.username;
  await env.DB.prepare(
    'INSERT INTO chats (id, room_id, uid, sender_name, text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(crypto.randomUUID(), roomId.toUpperCase(), me.uid, senderName, text, Date.now()).run();
  return json({ ok: true });
}

export async function handleRoomChatList(env: Env, req: Request, roomId: string): Promise<Response> {
  const me = await requireUser(env, req);
  if (!me) return err('unauthorized', 401);
  const url = new URL(req.url);
  const since = Number(url.searchParams.get('since') ?? 0) || 0;
  const { results } = await env.DB.prepare(
    'SELECT c.*, u.avatar_updated_at FROM chats c LEFT JOIN users u ON u.uid = c.uid WHERE c.room_id = ? AND c.created_at > ? ORDER BY c.created_at ASC LIMIT 100',
  ).bind(roomId.toUpperCase(), since).all<Record<string, unknown>>();
  return json({
    messages: (results ?? []).map((c) => ({
      id: c.id, roomId: c.room_id, senderId: c.uid, senderName: c.sender_name,
      text: c.text, createdAt: c.created_at,
      senderPhotoURL: avatarUrlFor({ uid: c.uid as string, avatar_updated_at: c.avatar_updated_at }),
    })),
  });
}
