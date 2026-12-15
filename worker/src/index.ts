// NJ Play D1 Worker — single Worker serving the static frontend + /api/*.
// Same-origin only: no CORS headers are emitted (no Access-Control-Allow-*
// wildcard). All API errors use the shape { error: string }.

import type { Env } from './types';
import { ensureSchema } from './schema';
import { err, handleAdminResetPassword, handleChangePassword, handleChangeUsername, handleLogin, handleLogout, handleMe, handleRegister, json } from './auth';
import { handleAvatarDelete, handleAvatarGet, handleAvatarUpload } from './avatar';
import { handleStickerDelete, handleStickerGet, handleStickerList, handleStickerUpload } from './stickers';
import { handleGifSearch } from './gifs';
import { ensureSeason, handleClaimSeasonReward, handleGetSeason } from './season';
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
  handleAcceptFriendRequest,
  handleCancelFriendRequest,
  handleClaimAchievement,
  handleClearGifts,
  handleClearNotifications,
  handleDailySpin,
  handleDeleteFriend,
  handleDeleteNotification,
  handleFavoriteFriend,
  handleFriendRequest,
  handleGetPublicProfile,
  handleClaimLoginBonus,
  handleLeaderboard,
  handleLevelUpReward,
  handleListFriends,
  handleListGifts,
  handleListNotifications,
  handleMyStats,
  handleNotificationStatus,
  handlePresence,
  handleRecentMatches,
  handleRejectFriendRequest,
  handleRoomChatList,
  handleRoomChatSend,
  handleSearchUser,
  handleSendGift,
  handleSendInvite,
  handleStorePurchase,
  handleUpdateMyProfile,
} from './social';
import {
  handleBotMove,
  handleCreateRoom,
  handleDice,
  handleGetRoom,
  handleJoinRoom,
  handleLeaveRoom,
  handleListRooms,
  handleMove,
  handlePatchRoom,
  handleStartRoom,
  handleChangeGameType,
  handleSync,
  handleQuickMatchEnqueue,
  handleQuickMatchPoll,
  handleQuickMatchCancel,
  handleQuickMatchAck,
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
    if (parts[2] === 'users' && parts.length === 4 && (method === 'PATCH' || method === 'POST')) return handleAdminUpdateUser(env, req, decodeURIComponent(parts[3] ?? ''));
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

  // --- avatars (v1.2.7, R2) ---
  if (parts[1] === 'avatars' && parts.length === 3 && method === 'GET') {
    return handleAvatarGet(env, decodeURIComponent(parts[2] ?? ''));
  }

  // --- custom stickers (R2, public delivery; manage via /users/me/stickers) ---
  if (parts[1] === 'stickers' && parts.length === 4 && method === 'GET') {
    return handleStickerGet(env, decodeURIComponent(parts[2] ?? ''), decodeURIComponent(parts[3] ?? ''));
  }

  // --- GIPHY GIF search proxy (auth; key stays server-side) ---
  if (parts[1] === 'gifs' && parts[2] === 'search' && parts.length === 3 && method === 'GET') {
    return handleGifSearch(env, req);
  }

  // --- social (v1.2): friends, notifications, gifts, profile, leaderboard ---
  if (parts[1] === 'friends') {
    if (parts.length === 2 && method === 'GET') return handleListFriends(env, req);
    if (parts[2] === 'request' && method === 'POST') return handleFriendRequest(env, req);
    if (parts[2] === 'accept' && method === 'POST') return handleAcceptFriendRequest(env, req);
    if (parts[2] === 'reject' && method === 'POST') return handleRejectFriendRequest(env, req);
    if (parts[2] === 'cancel' && method === 'POST') return handleCancelFriendRequest(env, req);
    if (parts.length === 3 && method === 'DELETE') return handleDeleteFriend(env, req, decodeURIComponent(parts[2] ?? ''));
    if (parts[3] === 'favorite' && parts.length === 4 && method === 'POST') return handleFavoriteFriend(env, req, decodeURIComponent(parts[2] ?? ''));
    return err('not found', 404);
  }
  if (parts[1] === 'notifications') {
    if (parts.length === 2 && method === 'GET') return handleListNotifications(env, req);
    if (parts.length === 2 && method === 'DELETE') return handleClearNotifications(env, req);
    if (parts.length === 3 && method === 'DELETE') return handleDeleteNotification(env, req, decodeURIComponent(parts[2] ?? ''));
    if (parts[3] === 'status' && parts.length === 4 && method === 'POST') return handleNotificationStatus(env, req, decodeURIComponent(parts[2] ?? ''));
    return err('not found', 404);
  }
  if (parts[1] === 'invites' && parts.length === 2 && method === 'POST') return handleSendInvite(env, req);
  if (parts[1] === 'gifts') {
    if (parts.length === 2 && method === 'POST') return handleSendGift(env, req);
    if (parts.length === 2 && method === 'GET') return handleListGifts(env, req);
    if (parts.length === 2 && method === 'DELETE') return handleClearGifts(env, req);
    return err('not found', 404);
  }
  if (parts[1] === 'users') {
    if (parts[2] === 'search' && method === 'GET') return handleSearchUser(env, req);
    if (parts[2] === 'me' && parts[3] === 'profile' && (method === 'PATCH' || method === 'POST')) return handleUpdateMyProfile(env, req);
    if (parts[2] === 'me' && parts[3] === 'username' && (method === 'PATCH' || method === 'POST')) return handleChangeUsername(env, req);
    if (parts[2] === 'me' && parts[3] === 'avatar' && method === 'POST') return handleAvatarUpload(env, req);
    if (parts[2] === 'me' && parts[3] === 'avatar' && method === 'DELETE') return handleAvatarDelete(env, req);
    if (parts[2] === 'me' && parts[3] === 'stickers' && parts.length === 4 && method === 'POST') return handleStickerUpload(env, req);
    if (parts[2] === 'me' && parts[3] === 'stickers' && parts.length === 4 && method === 'GET') return handleStickerList(env, req);
    if (parts[2] === 'me' && parts[3] === 'stickers' && parts.length === 5 && method === 'DELETE') return handleStickerDelete(env, req, decodeURIComponent(parts[4] ?? ''));
    if (parts[2] === 'me' && parts[3] === 'presence' && method === 'POST') return handlePresence(env, req);
    if (parts.length === 4 && parts[3] === 'profile' && method === 'GET') return handleGetPublicProfile(env, req, decodeURIComponent(parts[2] ?? ''));
    return err('not found', 404);
  }
  if (parts[1] === 'leaderboard' && parts.length === 2 && method === 'GET') return handleLeaderboard(env, req);
  if (parts[1] === 'stats' && parts.length === 2 && method === 'GET') return handleMyStats(env, req);
  if (parts[1] === 'matches' && parts[2] === 'recent' && method === 'GET') return handleRecentMatches(env, req);
  if (parts[1] === 'rewards') {
    if (parts[2] === 'claim' && method === 'POST') return handleClaimAchievement(env, req);
    if (parts[2] === 'level-up' && method === 'POST') return handleLevelUpReward(env, req);
    return err('not found', 404);
  }
  if (parts[1] === 'store' && parts[2] === 'purchase' && method === 'POST') return handleStorePurchase(env, req);
  if (parts[1] === 'spin' && parts.length === 2 && method === 'POST') return handleDailySpin(env, req);
  if (parts[1] === 'login-bonus' && parts[2] === 'claim' && parts.length === 3 && method === 'POST') return handleClaimLoginBonus(env, req);
  // --- rating season (monthly reset + peak-tier rewards) ---
  if (parts[1] === 'season' && parts.length === 2 && method === 'GET') return handleGetSeason(env, req);
  if (parts[1] === 'season' && parts[2] === 'claim' && parts.length === 3 && method === 'POST') return handleClaimSeasonReward(env, req);

  // --- quick match (auto matchmaking queue) ---
  if (parts[1] === 'quickmatch') {
    if (parts.length === 2 && method === 'POST') return handleQuickMatchEnqueue(env, req);
    if (parts.length === 2 && method === 'GET') return handleQuickMatchPoll(env, req);
    if (parts.length === 2 && method === 'DELETE') return handleQuickMatchCancel(env, req);
    if (parts[2] === 'ack' && parts.length === 3 && method === 'POST') return handleQuickMatchAck(env, req);
    return err('not found', 404);
  }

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
    if (action === 'chat') {
      if (method === 'POST') return handleRoomChatSend(env, req, roomId);
      if (method === 'GET') return handleRoomChatList(env, req, roomId);
      return err('method not allowed', 405);
    }
    if (method !== 'POST') return err('method not allowed', 405);
    if (action === 'join') return handleJoinRoom(env, req, roomId);
    if (action === 'start') return handleStartRoom(env, req, roomId);
    if (action === 'game-type') return handleChangeGameType(env, req, roomId);
    if (action === 'move') return handleMove(env, req, roomId);
    if (action === 'bot-move') return handleBotMove(env, req, roomId);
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
        // Lazy rating-season rollover (no cron): first API access of
        // a new JST month archives + resets ratings (see season.ts).
        // A failure here must not take the whole API down; the next
        // request retries (the isolate cache is only set on success).
        try {
          await ensureSeason(env);
        } catch (e) {
          console.error('[season] ensureSeason failed:', e instanceof Error ? e.message : String(e));
        }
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
