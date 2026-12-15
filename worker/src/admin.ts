// Admin console APIs — v1.1. All endpoints require a logged-in session
// whose user row has is_admin = 1. The ADMIN_PASSWORD secret is NOT used
// here (it only bootstraps the admin account / resets passwords via
// /api/admin/reset-password); admin powers come from the account itself.
// Self-harm is blocked: an admin cannot delete or demote themself, and
// cannot force-logout themself.

import { err, getSessionUser, json, parseJsonBody } from './auth';
import { getPlayerLevel } from './rewards';
import { getRatingsByUser, ratingFields } from './ratings';
import type { Env, GameState, UserRow } from './types';

const USERNAME_RE = /^[a-z0-9_]{2,15}$/;

async function requireAdmin(env: Env, req: Request): Promise<UserRow | null> {
  const user = await getSessionUser(env, req);
  if (!user || user.is_admin !== 1) return null;
  return user;
}

function publicAdminUser(
  u: Record<string, unknown>,
  ratings: Record<string, number> = {},
): Record<string, unknown> {
  const rf = ratingFields(ratings);
  return {
    uid: u.uid,
    username: u.username,
    coins: u.coins,
    exp: u.exp,
    level: u.level,
    gamesPlayed: u.games_played,
    wins: u.wins,
    losses: u.losses,
    rating: rf.rating,
    ratings: rf.ratings,
    bestRating: rf.bestRating,
    is_admin: u.is_admin === 1,
    createdAt: u.created_at,
  };
}

function asInt(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return Math.trunc(v);
}

export async function handleAdminListUsers(env: Env, req: Request): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  const { results } = await env.DB.prepare(
    'SELECT uid, username, coins, exp, level, games_played, wins, losses, is_admin, created_at FROM users ORDER BY created_at DESC',
  ).all<Record<string, unknown>>();
  const ratingsByUser = await getRatingsByUser(
    env, (results ?? []).map((u) => u.uid as string),
  );
  return json({
    users: (results ?? []).map((u) => publicAdminUser(u, ratingsByUser.get(u.uid as string) ?? {})),
  });
}

export async function handleAdminUpdateUser(env: Env, req: Request, uid: string): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const body = parsed.body;
  const user = await env.DB.prepare('SELECT uid, username, is_admin, games_played, wins, losses FROM users WHERE uid = ?')
    .bind(uid)
    .first<{ uid: string; username: string; is_admin: number; games_played: number; wins: number; losses: number }>();
  if (!user) return err('user not found', 404);

  const updates: string[] = [];
  const binds: unknown[] = [];
  // Username change: validate + uniqueness. (Renaming is allowed; the
  // login ID is just the username.)
  if (body.username !== undefined) {
    const name = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    if (!USERNAME_RE.test(name)) return err('username must be 2-15 chars of lowercase letters, digits, or _', 400);
    if (name !== user.username) {
      const taken = await env.DB.prepare('SELECT uid FROM users WHERE username = ?').bind(name).first();
      if (taken) return err('username already taken', 409);
      updates.push('username = ?');
      binds.push(name);
    }
  }
  for (const [field, col] of [['coins', 'coins'], ['exp', 'exp'], ['wins', 'wins'], ['losses', 'losses'], ['gamesPlayed', 'games_played']] as const) {
    if (body[field] !== undefined) {
      const n = asInt(body[field]);
      if (n === null || n < 0) return err(`${field} must be a non-negative integer`, 400);
      updates.push(`${col} = ?`);
      binds.push(n);
    }
  }
  // v1.3.14: wins/losses edits keep gamesPlayed in step. The admin UI
  // never sends gamesPlayed (it has no field for it), so without this
  // the game count froze while wins/losses moved. games_played =
  // wins + losses + draws, and draws are not stored, so carry the
  // existing draw gap forward: shift games by the same delta as
  // wins+losses, floored at wins+losses (which also repairs rows left
  // inconsistent by earlier edits). An explicit gamesPlayed still wins.
  if ((body.wins !== undefined || body.losses !== undefined) && body.gamesPlayed === undefined) {
    const newWins = body.wins !== undefined ? asInt(body.wins) : user.wins;
    const newLosses = body.losses !== undefined ? asInt(body.losses) : user.losses;
    if (newWins !== null && newLosses !== null) {
      const newGames = Math.max(
        user.games_played + (newWins - user.wins) + (newLosses - user.losses),
        newWins + newLosses,
      );
      updates.push('games_played = ?');
      binds.push(newGames);
    }
  }
  // Level follows exp (same sqrt formula as rewards.ts).
  if (body.exp !== undefined) {
    const n = asInt(body.exp);
    if (n !== null) {
      updates.push('level = ?');
      binds.push(getPlayerLevel(n).level);
    }
  }
  // is_admin toggle: never allow demoting yourself (or promoting via this
  // endpoint without care — promoting others is allowed).
  if (body.is_admin !== undefined) {
    if (typeof body.is_admin !== 'boolean') return err('is_admin must be a boolean', 400);
    if (uid === admin.uid && body.is_admin === false) return err('cannot demote yourself', 400);
    updates.push('is_admin = ?');
    binds.push(body.is_admin ? 1 : 0);
  }
  if (updates.length === 0) return err('nothing to update', 400);
  binds.push(uid);
  await env.DB.prepare(`UPDATE users SET ${updates.join(', ')} WHERE uid = ?`).bind(...binds).run();
  const updated = await env.DB.prepare(
    'SELECT uid, username, coins, exp, level, games_played, wins, losses, is_admin, created_at FROM users WHERE uid = ?',
  ).bind(uid).first<Record<string, unknown>>();
  return json({ user: updated ? publicAdminUser(updated) : null });
}

export async function handleAdminDeleteUser(env: Env, req: Request, uid: string): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  if (uid === admin.uid) return err('cannot delete yourself', 400);
  const user = await env.DB.prepare('SELECT uid FROM users WHERE uid = ?').bind(uid).first();
  if (!user) return err('user not found', 404);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE uid = ?').bind(uid),
    env.DB.prepare('DELETE FROM friends WHERE uid1 = ? OR uid2 = ?').bind(uid, uid),
    env.DB.prepare('DELETE FROM notifications WHERE to_uid = ?').bind(uid),
    env.DB.prepare('DELETE FROM gifts WHERE from_uid = ? OR to_uid = ?').bind(uid, uid),
    env.DB.prepare('DELETE FROM chats WHERE uid = ?').bind(uid),
    // Waiting rooms they host disappear; playing rooms are left alone
    // (their state still references the player by color, not uid).
    env.DB.prepare("DELETE FROM rooms WHERE host_uid = ? AND status = 'waiting'").bind(uid),
    env.DB.prepare('DELETE FROM users WHERE uid = ?').bind(uid),
  ]);
  return json({ ok: true });
}

export async function handleAdminForceLogoutUser(env: Env, req: Request, uid: string): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  if (uid === admin.uid) return err('cannot force-logout yourself', 400);
  const user = await env.DB.prepare('SELECT uid FROM users WHERE uid = ?').bind(uid).first();
  if (!user) return err('user not found', 404);
  await env.DB.prepare('DELETE FROM sessions WHERE uid = ?').bind(uid).run();
  return json({ ok: true });
}

export async function handleAdminForceLogoutAll(env: Env, req: Request): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  await env.DB.prepare('DELETE FROM sessions WHERE uid != ?').bind(admin.uid).run();
  return json({ ok: true });
}

function parseAdminRoomState(v: unknown): GameState | null {
  if (typeof v !== 'string') return null;
  try {
    return JSON.parse(v) as GameState;
  } catch {
    return null;
  }
}

export async function handleAdminListRooms(env: Env, req: Request): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  // The admin rooms table reads camelCase fields (gameType, entryFee,
  // players, inviteCode) but the raw rooms rows are snake_case, so map
  // them here — otherwise every row fell back to game 'ludo', no room
  // code, 0/4 players and 0 fee (v1.4.2). Finished rooms are excluded:
  // this tab is LIVE MATCH ROOMS, and finished rooms are never deleted,
  // so without the filter they piled up forever.
  //
  // The status column and state_json.status are written together by
  // every transition, but rows can still disagree (legacy rooms, a
  // transition path that only wrote one of them), and trusting the
  // column alone made finished games show as 'playing' here. So the
  // query takes rooms where EITHER side says live, the effective
  // status comes from state_json (the state the players actually see),
  // finished-effective rooms are dropped, and the column is repaired
  // in passing (guarded on the old value so a concurrent move that
  // already rewrote both is never clobbered).
  const { results } = await env.DB.prepare(
    `SELECT id, game_type, status, host_uid, turn, entry_fee, version, updated_at, state_json
       FROM rooms
      WHERE status IN ('waiting', 'playing')
         OR (json_valid(state_json)
             AND json_extract(state_json, '$.status') IN ('waiting', 'playing'))
      ORDER BY updated_at DESC LIMIT 200`,
  ).all<Record<string, unknown>>();
  const now = Date.now();
  const repairs: D1PreparedStatement[] = [];
  const rooms = (results ?? []).flatMap((r) => {
    const state = parseAdminRoomState(r.state_json);
    const stateStatus = state?.status;
    const effective =
      stateStatus === 'waiting' || stateStatus === 'playing' || stateStatus === 'finished'
        ? stateStatus
        : (r.status as string);
    if (effective !== r.status) {
      repairs.push(
        env.DB.prepare('UPDATE rooms SET status = ? WHERE id = ? AND status = ?')
          .bind(effective, r.id, r.status),
      );
    }
    if (effective !== 'waiting' && effective !== 'playing') return [];
    // Abandoned rooms never expire on their own (browser closed without
    // leaving, everyone disconnected): flag them so 'playing' here is
    // not mistaken for a match actually in progress. Stale = no state
    // update for an hour, or no human still seated and present.
    const players = state?.players ?? {};
    const hasActiveHuman = Object.values(players).some((pl) => {
      if (!pl) return false;
      const p = pl as unknown as Record<string, unknown>;
      const isBot = p.isBot === true
        || (typeof p.id === 'string' && p.id.startsWith('bot_'));
      return !isBot && p.isLeft !== true && p.forfeited !== true;
    });
    const updatedAt = typeof r.updated_at === 'number' ? r.updated_at : 0;
    const stale = !hasActiveHuman || now - updatedAt > 60 * 60 * 1000;
    return [{
      id: r.id,
      roomId: r.id,
      name: state?.roomName ?? r.id,
      inviteCode: r.id,
      gameType: r.game_type,
      status: effective,
      stale,
      entryFee: r.entry_fee,
      matchMode: state?.matchMode === 'ranked' ? 'ranked' : 'casual',
      players,
      updated_at: r.updated_at,
    }];
  });
  if (repairs.length > 0) {
    try {
      await env.DB.batch(repairs);
    } catch {
      // Repair is best-effort; the derived status above is already right.
    }
  }
  return json({ rooms });
}

export async function handleAdminDeleteRoom(env: Env, req: Request, roomId: string): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  const room = await env.DB.prepare('SELECT id FROM rooms WHERE id = ?').bind(roomId.toUpperCase()).first();
  if (!room) return err('room not found', 404);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM moves WHERE room_id = ?').bind(roomId.toUpperCase()),
    env.DB.prepare('DELETE FROM rooms WHERE id = ?').bind(roomId.toUpperCase()),
  ]);
  return json({ ok: true });
}

export async function handleAdminDeleteAllRooms(env: Env, req: Request): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM moves'),
    env.DB.prepare('DELETE FROM rooms'),
  ]);
  return json({ ok: true });
}

// --- global settings (single JSON blob in the settings table) ---

export async function handleAdminGetSettings(env: Env, req: Request): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  const row = await env.DB.prepare("SELECT value_json FROM settings WHERE key = 'global'")
    .first<{ value_json: string }>();
  let settings: Record<string, unknown> = {};
  if (row) {
    try {
      settings = JSON.parse(row.value_json) as Record<string, unknown>;
    } catch {
      settings = {};
    }
  }
  return json({ settings });
}

export async function handleAdminUpdateSettings(env: Env, req: Request): Promise<Response> {
  const admin = await requireAdmin(env, req);
  if (!admin) return err('admin required', 403);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  // Merge with the stored blob so a partial update never drops other keys.
  const row = await env.DB.prepare("SELECT value_json FROM settings WHERE key = 'global'")
    .first<{ value_json: string }>();
  let next: Record<string, unknown> = {};
  if (row) {
    try {
      next = JSON.parse(row.value_json) as Record<string, unknown>;
    } catch {
      next = {};
    }
  }
  // Known keys only (AdminConsole settings tab + AdminControlsModal).
  if (typeof parsed.body.findNumberAdminHelper === 'boolean') {
    next.findNumberAdminHelper = parsed.body.findNumberAdminHelper;
  }
  if (typeof parsed.body.startingCoins === 'number' && Number.isFinite(parsed.body.startingCoins)) {
    next.startingCoins = Math.max(0, Math.trunc(parsed.body.startingCoins));
  }
  if (typeof parsed.body.broadcastMessage === 'string') {
    next.broadcastMessage = parsed.body.broadcastMessage.slice(0, 500);
  }
  if (parsed.body.pageTheme === 'dark' || parsed.body.pageTheme === 'light') {
    next.pageTheme = parsed.body.pageTheme;
  }
  // v1.2.6: skin price overrides. Keys are `${type}_${skinKey}` (e.g.
  // dice_golden) — the same format the store reads from globalSettings and
  // handleStorePurchase honours. Only finite non-negative integers are kept.
  if (parsed.body.storePrices && typeof parsed.body.storePrices === 'object' && !Array.isArray(parsed.body.storePrices)) {
    const overrides: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed.body.storePrices as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        overrides[k] = Math.max(0, Math.trunc(v));
      }
      if (Object.keys(overrides).length >= 100) break;
    }
    next.storePrices = overrides;
  }
  await env.DB.prepare(
    "INSERT INTO settings (key, value_json) VALUES ('global', ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json",
  ).bind(JSON.stringify(next)).run();
  return json({ settings: next });
}

// Public (any logged-in user) read of global settings — the Find Number
// helper flag is what Board.tsx checks. Admins write it; everyone reads it.
export async function handleGetSettings(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  const row = await env.DB.prepare("SELECT value_json FROM settings WHERE key = 'global'")
    .first<{ value_json: string }>();
  let settings: Record<string, unknown> = {};
  if (row) {
    try {
      settings = JSON.parse(row.value_json) as Record<string, unknown>;
    } catch {
      settings = {};
    }
  }
  return json({ settings });
}
