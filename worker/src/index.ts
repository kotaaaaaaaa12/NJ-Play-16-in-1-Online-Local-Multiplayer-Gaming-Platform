// NJ Play D1 Worker — single Worker serving the static frontend + /api/*.
// Same-origin only: no CORS headers are emitted (no Access-Control-Allow-*
// wildcard). All API errors use the shape { error: string }.

import type { Env } from './types';
import { ensureSchema } from './schema';
import { err, handleAdminResetPassword, handleChangePassword, handleLogin, handleLogout, handleMe, handleRegister, json } from './auth';
import {
  handleAdminDeleteAllRooms,
  handleAdminDeleteRoom,
  handleAdminDeleteUser,
  handleAdminForceLogoutAll,
  handleAdminForceLogoutUser,
  handleAdminGetSettings,
  handleAdminListRooms,
  handleAdminListUsers,
  handleAdminUpdateSettings,
  handleAdminUpdateUser,
  handleGetSettings,
} from './admin';
import {
  handleCreateRoom,
  handleDice,
  handleGetRoom,
  handleJoinRoom,
  handleLeaveRoom,
  handleListRooms,
  handleMove,
  handlePatchRoom,
  handleStartRoom,
  handleSync,
} from './rooms';

function routeApi(req: Request, env: Env, url: URL): Promise<Response> | Response | null {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method;

  // --- auth ---
  if (parts[1] === 'auth') {
    if (parts[2] === 'register' && method === 'POST') return handleRegister(env, req);
    if (parts[2] === 'login' && method === 'POST') return handleLogin(env, req);
    if (parts[2] === 'logout' && method === 'POST') return handleLogout(env, req);
    if (parts[2] === 'me' && method === 'GET') return handleMe(env, req);
    if (parts[2] === 'password' && method === 'POST') return handleChangePassword(env, req);
    return err('not found', 404);
  }

  // --- admin ---
  if (parts[1] === 'admin') {
    if (parts[2] === 'reset-password' && method === 'POST') return handleAdminResetPassword(env, req);
    // Admin console (v1.1): session admin only (is_admin = 1).
    if (parts[2] === 'users' && parts.length === 3 && method === 'GET') return handleAdminListUsers(env, req);
    if (parts[2] === 'users' && parts.length === 4 && method === 'PATCH') return handleAdminUpdateUser(env, req, decodeURIComponent(parts[3] ?? ''));
    if (parts[2] === 'users' && parts.length === 4 && method === 'DELETE') return handleAdminDeleteUser(env, req, decodeURIComponent(parts[3] ?? ''));
    if (parts[2] === 'users' && parts[4] === 'force-logout' && parts.length === 5 && method === 'POST') return handleAdminForceLogoutUser(env, req, decodeURIComponent(parts[3] ?? ''));
    if (parts[2] === 'users' && parts[3] === 'force-logout-all' && method === 'POST') return handleAdminForceLogoutAll(env, req);
    if (parts[2] === 'rooms' && parts.length === 3 && method === 'GET') return handleAdminListRooms(env, req);
    if (parts[2] === 'rooms' && parts.length === 4 && method === 'DELETE') return handleAdminDeleteRoom(env, req, decodeURIComponent(parts[3] ?? ''));
    if (parts[2] === 'rooms' && parts.length === 3 && method === 'DELETE') return handleAdminDeleteAllRooms(env, req);
    if (parts[2] === 'settings' && parts.length === 3 && method === 'GET') return handleAdminGetSettings(env, req);
    if (parts[2] === 'settings' && parts.length === 3 && method === 'PUT') return handleAdminUpdateSettings(env, req);
    return err('not found', 404);
  }

  // --- global settings (read-only for any logged-in user) ---
  if (parts[1] === 'settings' && parts.length === 2 && method === 'GET') return handleGetSettings(env, req);

  // --- rooms ---
  if (parts[1] === 'rooms') {
    // /api/rooms
    if (parts.length === 2) {
      if (method === 'POST') return handleCreateRoom(env, req);
      if (method === 'GET') return handleListRooms(env, req);
      return err('method not allowed', 405);
    }
    // /api/rooms/:id[/action]
    const roomId = decodeURIComponent(parts[2] ?? '').toUpperCase();
    if (!roomId) return err('room id required', 400);
    if (parts.length === 3) {
      if (method === 'GET') return handleGetRoom(env, req, roomId);
      return err('method not allowed', 405);
    }
    const action = parts[3];
    if (method !== 'POST') return err('method not allowed', 405);
    if (action === 'join') return handleJoinRoom(env, req, roomId);
    if (action === 'start') return handleStartRoom(env, req, roomId);
    if (action === 'move') return handleMove(env, req, roomId);
    if (action === 'sync') return handleSync(env, req, roomId);
    if (action === 'patch') return handlePatchRoom(env, req, roomId);
    if (action === 'leave') return handleLeaveRoom(env, req, roomId);
    if (action === 'dice') return handleDice(env, req, roomId);
    return err('not found', 404);
  }

  return null; // unknown /api/* path
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try {
        // GitHub-side schema fix: create tables on first API use if the
        // deploy never applied migrations/ (see worker/src/schema.ts).
        await ensureSchema(env);
        const res = routeApi(req, env, url);
        if (res === null) return err('not found', 404);
        return await res;
      } catch (e) {
        console.error('[api] unhandled error:', e instanceof Error ? e.message : String(e));
        return err('internal error', 500);
      }
    }
    // Static frontend (Vite build output in ./dist, see wrangler.toml [assets]).
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
