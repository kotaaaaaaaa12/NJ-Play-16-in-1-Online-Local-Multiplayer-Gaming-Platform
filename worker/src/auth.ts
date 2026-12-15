// Auth: registration-only ID + password, PBKDF2-SHA256, HttpOnly sessions.
// Plan §7. No email anywhere; no guest_ ids; no simulated Google/Apple login;
// no plaintext savedPassword; no hardcoded admin credentials (ADMIN_PASSWORD
// is a secret, ADMIN_USERNAME is a [vars] value in wrangler.toml).
//
// Password input = password + PASSWORD_PEPPER (env). In local dev without the
// secret, a "dev-only-pepper" fallback is used and a console.warn is emitted
// — never treat that fallback as a real deployment value.
// Session cookie value = token + "." + HMAC-SHA256(token, SESSION_SECRET).
// Only SHA-256(token) is stored in the sessions table, expiring in 30 days.

import type { Env, PublicUser, UserRow } from './types';
import { toPublicUser } from './types';
import { getRatingsByUser, ratingFields } from './ratings';

/** toPublicUser + per-game ratings (rating = best across games). */
async function publicUserWithRatings(env: Env, user: UserRow): Promise<PublicUser> {
  const byUser = await getRatingsByUser(env, [user.uid]);
  return { ...toPublicUser(user), ...ratingFields(byUser.get(user.uid) ?? {}) };
}

export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days
const PBKDF2_ITERATIONS = 100000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;

const USERNAME_RE = /^[a-z0-9_]{2,15}$/;

// --- base64url helpers (WebCrypto-friendly, no Node Buffer in Workers) ---

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Constant-time string comparison (no Node crypto.timingSafeEqual in Workers). */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function getPepper(env: Env): string {
  if (env.PASSWORD_PEPPER) return env.PASSWORD_PEPPER;
  console.warn('[auth] PASSWORD_PEPPER not set — using dev-only fallback pepper. Do not deploy like this.');
  return 'dev-only-pepper';
}

function getSessionSecret(env: Env): string {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  console.warn('[auth] SESSION_SECRET not set — using dev-only fallback secret. Do not deploy like this.');
  return 'dev-only-session-secret';
}

async function hashPassword(password: string, pepper: string, salt: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password + pepper),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS },
    key,
    HASH_BYTES * 8,
  );
  return new Uint8Array(bits);
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return bytesToHex(new Uint8Array(digest));
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return bytesToHex(new Uint8Array(sig));
}

// --- sessions ---

export interface SessionIssue {
  cookieValue: string;
  tokenHash: string;
  expiresAt: number;
}

/** Create a fresh session token. Returns the cookie value + DB row values. */
export async function issueSession(env: Env): Promise<SessionIssue> {
  const rand = new Uint8Array(32);
  crypto.getRandomValues(rand);
  const token = `${crypto.randomUUID()}-${bytesToHex(rand)}`;
  const sig = await hmacHex(getSessionSecret(env), token);
  const tokenHash = await sha256Hex(token);
  return {
    cookieValue: `${token}.${sig}`,
    tokenHash,
    expiresAt: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };
}

export async function storeSession(env: Env, uid: string, s: SessionIssue): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, uid, expires_at, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(s.tokenHash, uid, s.expiresAt, Date.now())
    .run();
}

export function sessionCookie(value: string): string {
  return `session=${value}; HttpOnly; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function clearSessionCookie(): string {
  return 'session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax';
}

function getSessionCookieValue(req: Request): string | null {
  const header = req.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === 'session') return rest.join('=');
  }
  return null;
}

/**
 * Validate the session cookie: HMAC signature, then DB lookup + expiry.
 * Returns the user row, or null. Never logs tokens.
 */
export async function getSessionUser(env: Env, req: Request): Promise<UserRow | null> {
  const value = getSessionCookieValue(req);
  if (!value) return null;
  const dot = value.lastIndexOf('.');
  if (dot <= 0) return null;
  const token = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  const expected = await hmacHex(getSessionSecret(env), token);
  if (!timingSafeEqual(sig, expected)) return null;
  const tokenHash = await sha256Hex(token);
  const session = await env.DB.prepare(
    'SELECT uid, expires_at FROM sessions WHERE token_hash = ?',
  )
    .bind(tokenHash)
    .first<{ uid: string; expires_at: number }>();
  if (!session || session.expires_at <= Date.now()) return null;
  const user = await env.DB.prepare('SELECT * FROM users WHERE uid = ?')
    .bind(session.uid)
    .first<UserRow>();
  if (!user) return null;
  // Last-online tracking: any authenticated request counts as activity,
  // but write at most once a minute per user so 1s room polling does not
  // turn into a D1 write per poll. The conditional UPDATE keeps
  // concurrent requests from writing more than once per window, and a
  // failed touch must never break authentication. The presence
  // heartbeat (POST /users/me/presence, every 60s from the client)
  // writes the same column, so last_active stays fresh while the app
  // is open and freezes at the last activity once it closes.
  const now = Date.now();
  if (now - (user.last_active ?? 0) >= 60000) {
    try {
      await env.DB.prepare(
        'UPDATE users SET last_active = ? WHERE uid = ? AND last_active < ?',
      ).bind(now, user.uid, now - 60000).run();
      user.last_active = now;
    } catch {
      // best-effort only
    }
  }
  return user;
}

/** Resolve the session's token hash (for logout) without re-validating the user. */
export async function getSessionTokenHash(env: Env, req: Request): Promise<string | null> {
  const value = getSessionCookieValue(req);
  if (!value) return null;
  const dot = value.lastIndexOf('.');
  if (dot <= 0) return null;
  const token = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  const expected = await hmacHex(getSessionSecret(env), token);
  if (!timingSafeEqual(sig, expected)) return null;
  return sha256Hex(token);
}

// --- HTTP helpers (shared with rooms.ts via http.ts) ---

export function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...(headers ?? {}) },
  });
}

export function err(message: string, status = 400): Response {
  return json({ error: message }, status);
}

export async function parseJsonBody(req: Request): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; res: Response }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, res: err('invalid JSON body', 400) };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, res: err('JSON body must be an object', 400) };
  }
  return { ok: true, body: raw as Record<string, unknown> };
}

function asString(v: unknown): string | null {
  return typeof v === 'string' ? v : null;
}

// --- endpoints ---

export async function handleRegister(env: Env, req: Request): Promise<Response> {
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const body = parsed.body;
  // email / passwordConfirm, if sent, are ignored (registration is ID + password only).
  const username = asString(body.username);
  const password = asString(body.password);
  if (!username || !USERNAME_RE.test(username)) {
    return err('username must be 2-15 chars of lowercase letters, digits, or _', 400);
  }
  if (!password || password.length < 8) {
    return err('password must be at least 8 characters', 400);
  }
  const existing = await env.DB.prepare('SELECT uid FROM users WHERE username = ?')
    .bind(username)
    .first<{ uid: string }>();
  if (existing) return err('username already taken', 409);

  // Admin bootstrap: only when the username matches ADMIN_USERNAME and the
  // caller proves ADMIN_PASSWORD (a secret, never in code). Otherwise 403.
  let isAdmin = 0;
  if (env.ADMIN_USERNAME && username === env.ADMIN_USERNAME) {
    const adminPassword = asString(body.adminPassword);
    if (!env.ADMIN_PASSWORD || !adminPassword || !timingSafeEqual(adminPassword, env.ADMIN_PASSWORD)) {
      return err('admin registration requires the admin password', 403);
    }
    isAdmin = 1;
  }

  // Starting coins come from the admin global settings (default 5000,
  // the NJ Play original). A missing settings table (old DB) falls back
  // to 5000 as well.
  let startingCoins = 5000;
  try {
    const srow = await env.DB.prepare("SELECT value_json FROM settings WHERE key = 'global'")
      .first<{ value_json: string }>();
    if (srow) {
      const s = JSON.parse(srow.value_json) as { startingCoins?: unknown };
      if (typeof s.startingCoins === 'number' && Number.isFinite(s.startingCoins)) {
        startingCoins = Math.max(0, Math.trunc(s.startingCoins));
      }
    }
  } catch {
    startingCoins = 5000;
  }
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const hash = await hashPassword(password, getPepper(env), salt);
  const uid = crypto.randomUUID();
  const now = Date.now();
  await env.DB.prepare(
    'INSERT INTO users (uid, username, password_hash, salt, coins, exp, level, games_played, wins, losses, skins_json, is_admin, created_at, last_active) VALUES (?, ?, ?, ?, ?, 0, 1, 0, 0, 0, ?, ?, ?, ?)',
  )
    .bind(uid, username, bytesToBase64Url(hash), bytesToBase64Url(salt), startingCoins, '{}', isAdmin, now, now)
    .run();
  const session = await issueSession(env);
  await storeSession(env, uid, session);
  const user: PublicUser = {
    uid, username, coins: startingCoins, exp: 0, level: 1,
    games_played: 0, wins: 0, losses: 0, skins_json: '{}',
    is_admin: isAdmin === 1, created_at: now, photoURL: '', rating: 1000, ratings: {}, bestRating: null, lastSeenAt: now,
  };
  return json({ user }, 201, { 'Set-Cookie': sessionCookie(session.cookieValue) });
}

export async function handleLogin(env: Env, req: Request): Promise<Response> {
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const username = asString(parsed.body.username);
  const password = asString(parsed.body.password);
  // Generic 401 for both unknown user and wrong password (no user enumeration).
  if (!username || !password) return err('invalid username or password', 401);
  const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
    .bind(username)
    .first<UserRow>();
  if (!user) return err('invalid username or password', 401);
  const hash = await hashPassword(password, getPepper(env), base64UrlToBytes(user.salt));
  if (!timingSafeEqual(bytesToBase64Url(hash), user.password_hash)) {
    return err('invalid username or password', 401);
  }
  const session = await issueSession(env);
  await storeSession(env, user.uid, session);
  // Logging in is activity: stamp last online right away instead of
  // waiting for the first throttled session touch / presence beat.
  user.last_active = Date.now();
  try {
    await env.DB.prepare('UPDATE users SET last_active = ? WHERE uid = ?')
      .bind(user.last_active, user.uid).run();
  } catch {
    // best-effort only
  }
  return json({ user: await publicUserWithRatings(env, user) }, 200, { 'Set-Cookie': sessionCookie(session.cookieValue) });
}

export async function handleMe(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  return json({ user: await publicUserWithRatings(env, user) });
}

export async function handleLogout(env: Env, req: Request): Promise<Response> {
  const tokenHash = await getSessionTokenHash(env, req);
  if (tokenHash) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  }
  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() });
}

export async function handleChangePassword(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const currentPassword = asString(parsed.body.currentPassword);
  const newPassword = asString(parsed.body.newPassword);
  if (!currentPassword || !newPassword) return err('currentPassword and newPassword are required', 400);
  if (newPassword.length < 8) return err('new password must be at least 8 characters', 400);
  const currentHash = await hashPassword(currentPassword, getPepper(env), base64UrlToBytes(user.salt));
  if (!timingSafeEqual(bytesToBase64Url(currentHash), user.password_hash)) {
    return err('current password is incorrect', 401);
  }
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const hash = await hashPassword(newPassword, getPepper(env), salt);
  await env.DB.prepare('UPDATE users SET password_hash = ?, salt = ? WHERE uid = ?')
    .bind(bytesToBase64Url(hash), bytesToBase64Url(salt), user.uid)
    .run();
  return json({ ok: true });
}

export async function handleChangeUsername(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const username = asString(parsed.body.username);
  if (!username || !USERNAME_RE.test(username)) {
    return err('username must be 2-15 chars of lowercase letters, digits, or _', 400);
  }
  if (username === user.username) return json({ user: await publicUserWithRatings(env, user) });
  const existing = await env.DB.prepare('SELECT uid FROM users WHERE username = ?')
    .bind(username)
    .first<{ uid: string }>();
  if (existing) return err('username already taken', 409);
  await env.DB.prepare('UPDATE users SET username = ? WHERE uid = ?')
    .bind(username, user.uid)
    .run();
  const updated = await env.DB.prepare('SELECT * FROM users WHERE uid = ?')
    .bind(user.uid)
    .first<UserRow>();
  return json({ user: updated ? await publicUserWithRatings(env, updated) : null });
}

export async function handleAdminResetPassword(env: Env, req: Request): Promise<Response> {
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const username = asString(parsed.body.username);
  const newPassword = asString(parsed.body.newPassword);
  const adminPassword = asString(parsed.body.adminPassword);
  if (!username || !newPassword || !adminPassword) {
    return err('username, newPassword and adminPassword are required', 400);
  }
  if (!env.ADMIN_PASSWORD || !timingSafeEqual(adminPassword, env.ADMIN_PASSWORD)) {
    return err('invalid admin password', 403);
  }
  if (newPassword.length < 8) return err('new password must be at least 8 characters', 400);
  const user = await env.DB.prepare('SELECT uid FROM users WHERE username = ?')
    .bind(username)
    .first<{ uid: string }>();
  if (!user) return err('user not found', 404);
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const hash = await hashPassword(newPassword, getPepper(env), salt);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET password_hash = ?, salt = ? WHERE uid = ?')
      .bind(bytesToBase64Url(hash), bytesToBase64Url(salt), user.uid),
    env.DB.prepare('DELETE FROM sessions WHERE uid = ?').bind(user.uid),
  ]);
  return json({ ok: true });
}
