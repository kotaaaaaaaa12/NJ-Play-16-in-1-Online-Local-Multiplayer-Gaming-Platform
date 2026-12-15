// Rooms: create / join / start / move / sync / poll / lobby / leave / dice.
// Plan §5. Sync is 1-2s polling (GET /api/rooms/:id?since=<version>).
// All multi-row writes go through D1 batch(); every state write is guarded
// by an optimistic-lock UPDATE ... WHERE version = ?.
//
// SYNC = cheat-prevention incomplete: POST /sync only checks turn,
// participants, version, game type, players and entry_fee — it does NOT
// validate the move against the game rules. It exists only until a game gets
// a real validator in worker/src/games/ (plan §8 Phase 2 -> 3).

import { err, getSessionUser, json, parseJsonBody } from './auth';
import { collectRewardStatements } from './rewards';
import { getGameRating, getGameRatings, RATING_START } from './ratings';
import { buildInitialState, buildStartState, activeColors, GAME_LABELS } from './state';
import { hasValidator, TURNLESS_GAMES, validate } from './games/index';
import { botColors, randomBotMove, rollDiceForBot } from './games/bot';
import { finishMahjongByLeave, maskMahjongState } from './games/mahjong';
import { GIPHY_MEDIA_URL_RE } from './gifs';
import type { BotDifficulty, Color, Env, GameState, GameType, MatchMode, Player, RoomRow, UserRow } from './types';
import { BOT_DIFFICULTIES, COLORS, GAME_TYPES, MATCH_MODES } from './types';

const ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I/L/O/0/1
const MAX_PLAYERS = 4;

// Reaction stickers (display-only, sent via /patch as reactions.<color>):
// 'custom' for a user-uploaded sticker (stickers.ts, our own delivery
// path) or 'giphy' for a GIPHY search result (gifs.ts, GIPHY's media
// CDN only). Arbitrary image URLs may not be embedded in room state.
// The 8 built-in stickers were removed 2026-12-15; old clients still
// sending them get a 400 here and their display side ignores
// imageUrl-less reactions, so nothing breaks visibly.
const REACTION_STICKER_IDS = new Set(['custom', 'giphy']);
const CUSTOM_STICKER_URL_RE =
  /^\/api\/stickers\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(gif|png|webp)$/;

/** Validate a reactions.<color> patch value; returns the sanitized object
    to store (known fields only), or null when invalid. The imageUrl must
    match the sticker kind: our own sticker path for 'custom', GIPHY's
    media CDN for 'giphy'. */
function sanitizeReaction(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.stickerId !== 'string' || !REACTION_STICKER_IDS.has(v.stickerId)) return null;
  if (typeof v.timestamp !== 'number' || !Number.isFinite(v.timestamp)) return null;
  if (typeof v.senderColor !== 'string' || !(COLORS as string[]).includes(v.senderColor)) return null;
  if (typeof v.emoji !== 'string' || v.emoji.length > 32) return null;
  const out: Record<string, unknown> = {
    stickerId: v.stickerId,
    emoji: v.emoji,
    senderColor: v.senderColor,
    timestamp: v.timestamp,
  };
  const urlRe = v.stickerId === 'giphy' ? GIPHY_MEDIA_URL_RE : CUSTOM_STICKER_URL_RE;
  if (typeof v.imageUrl !== 'string' || !urlRe.test(v.imageUrl)) return null;
  out.imageUrl = v.imageUrl;
  return out;
}

// --- helpers ---

function roomSummary(room: RoomRow, state: GameState) {
  return {
    id: room.id,
    game_type: room.game_type,
    status: room.status,
    host_uid: room.host_uid,
    turn: room.turn,
    entry_fee: room.entry_fee,
    match_mode: state.matchMode === 'ranked' ? 'ranked' : 'casual',
    winner_uid: room.winner_uid,
    version: room.version,
    updated_at: room.updated_at,
    player_count: activeColors(state).length,
  };
}

function roomDetail(room: RoomRow, state: GameState, viewer?: Color | null) {
  // Mahjong has hidden information: every delivery is masked for the
  // viewer (null viewer = spectator, all hands hidden). Other games
  // are perfect-information and pass through untouched.
  const delivered = state.gameType === 'mahjong' || room.game_type === 'mahjong'
    ? maskMahjongState(state, viewer ?? null)
    : state;
  return {
    room: {
      id: room.id,
      game_type: room.game_type,
      status: room.status,
      turn: room.turn,
      entry_fee: room.entry_fee,
      match_mode: state.matchMode === 'ranked' ? 'ranked' : 'casual',
      winner_uid: room.winner_uid,
      version: room.version,
      updated_at: room.updated_at,
      state: delivered,
    },
  };
}

async function getRoom(env: Env, id: string): Promise<RoomRow | null> {
  return env.DB.prepare('SELECT * FROM rooms WHERE id = ?').bind(id).first<RoomRow>();
}

function parseState(room: RoomRow): GameState | null {
  try {
    return JSON.parse(room.state_json) as GameState;
  } catch {
    return null;
  }
}

function colorOf(state: GameState, uid: string): Color | null {
  for (const c of COLORS) {
    const p = state.players[c];
    if (p && (p.id === uid || p.uid === uid)) return c;
  }
  return null;
}

function winnerUidOf(state: GameState): string | null {
  if (!state.winner) return null;
  const p = state.players[state.winner];
  return p ? p.id || p.uid || null : null;
}

async function generateRoomId(env: Env): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    let id = '';
    for (const b of bytes) id += ROOM_CODE_CHARS[b % ROOM_CODE_CHARS.length];
    const existing = await getRoom(env, id);
    if (!existing) return id;
  }
  throw new Error('could not allocate a room code');
}

function batchChanged(results: D1Result[]): boolean {
  const meta = results[0]?.meta as unknown as { changes?: number } | undefined;
  return (meta?.changes ?? 0) > 0;
}

interface LoadedRoom {
  user: UserRow;
  room: RoomRow;
  state: GameState;
  color: Color;
}

async function loadRoomForAction(
  env: Env,
  req: Request,
  roomId: string,
): Promise<{ ok: true; data: LoadedRoom } | { ok: false; res: Response }> {
  const user = await getSessionUser(env, req);
  if (!user) return { ok: false, res: err('unauthorized', 401) };
  const room = await getRoom(env, roomId);
  if (!room) return { ok: false, res: err('room not found', 404) };
  const state = parseState(room);
  if (!state) return { ok: false, res: err('room state corrupt', 500) };
  const color = colorOf(state, user.uid);
  if (!color) return { ok: false, res: err('not a participant of this room', 403) };
  return { ok: true, data: { user, room, state, color } };
}

/**
 * Persist a new state + moves row (+ rewards when finished) in one batch.
 * The room UPDATE is guarded by WHERE version = ?; if it changes 0 rows the
 * caller lost a race and must answer 409. Returns false on version conflict.
 */
async function persistMove(
  env: Env,
  room: RoomRow,
  newState: GameState,
  uid: string,
  payload: unknown,
  opts?: { resetRewards?: boolean },
): Promise<boolean> {
  const now = Date.now();
  const finished = newState.status === 'finished';
  const winnerUid = finished ? winnerUidOf(newState) : room.winner_uid;
  const newVersion = room.version + 1;
  newState.updatedAt = now;
  // resetRewards: a room reset (Play Again) clears the flag so the
  // rematch can pay rewards when it finishes. Without this the flag
  // stays 1 from the previous match and `finished &&
  // room.rewards_processed !== 1` is false for the rematch.
  const rewardsProcessed = opts?.resetRewards ? 0
    : finished ? 1 : room.rewards_processed;
  // Rewards first: collectRewardStatements stamps state.ratingResults
  // for the result screen, and the room UPDATE below stringifies
  // newState — collecting after building the statements would persist
  // the state without the rating outcome. Same batch either way, and
  // still gated on rewards_processed for idempotency.
  const rewardStmts = finished && room.rewards_processed !== 1
    ? await collectRewardStatements(env, newState)
    : [];
  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      'UPDATE rooms SET state_json = ?, turn = ?, status = ?, winner_uid = ?, rewards_processed = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?',
    ).bind(
      JSON.stringify(newState),
      newState.turn,
      newState.status,
      winnerUid,
      rewardsProcessed,
      newVersion,
      now,
      room.id,
      room.version,
    ),
    env.DB.prepare(
      'INSERT INTO moves (room_id, seq, uid, payload_json, state_after_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(
      room.id, newVersion, uid, JSON.stringify(payload),
      // Mahjong: the moves log must not become a hidden-info leak if
      // it is ever exposed; store the spectator-masked state.
      JSON.stringify(
        newState.gameType === 'mahjong'
          ? maskMahjongState(newState, null)
          : newState,
      ),
      now,
    ),
    ...rewardStmts,
  ];
  const results = await env.DB.batch(stmts);
  return batchChanged(results);
}

// --- POST /api/rooms ---

export async function handleCreateRoom(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const body = parsed.body;
  const gameType = body.game_type as string;
  if (!gameType || !GAME_TYPES.includes(gameType as GameType)) {
    return err('game_type must be one of the 18 games', 400);
  }
  const entryFeeRaw = body.entry_fee;
  const entryFeeParsed = entryFeeRaw === undefined ? 0 : entryFeeRaw;
  if (typeof entryFeeParsed !== 'number' || !Number.isInteger(entryFeeParsed) || entryFeeParsed < 0) {
    return err('entry_fee must be a non-negative integer', 400);
  }
  // Ranked vs casual (Kotaro, 2026-12-15): ranked moves the Elo
  // rating and never charges an entry fee — a fee sent with a
  // ranked room is corrected to 0 server-side, never collected.
  // Omitted = 'casual' (the normal entry-fee room).
  const matchModeRaw = body.matchMode ?? body.match_mode;
  let matchMode: MatchMode = 'casual';
  if (matchModeRaw !== undefined) {
    if (typeof matchModeRaw !== 'string' || !(MATCH_MODES as string[]).includes(matchModeRaw)) {
      return err("matchMode must be 'casual' or 'ranked'", 400);
    }
    matchMode = matchModeRaw as MatchMode;
  }
  const entryFee = matchMode === 'ranked' ? 0 : entryFeeParsed;
  const roomName = typeof body.room_name === 'string' ? body.room_name
    : typeof body.roomName === 'string' ? body.roomName : undefined;
  const hostColorRaw = typeof body.hostColor === 'string' ? body.hostColor : 'red';
  const hostColor = (COLORS as string[]).includes(hostColorRaw) ? hostColorRaw as Color : 'red';
  // v1.4.5: bot difficulty for this room. Invalid values are rejected
  // (400); omitted means 'easy' (buildInitialState default).
  const botDifficultyRaw = body.botDifficulty;
  let botDifficulty: BotDifficulty | undefined;
  if (botDifficultyRaw !== undefined) {
    if (typeof botDifficultyRaw !== 'string' || !(BOT_DIFFICULTIES as string[]).includes(botDifficultyRaw)) {
      return err("botDifficulty must be 'easy', 'normal' or 'hard'", 400);
    }
    botDifficulty = botDifficultyRaw as BotDifficulty;
  }
  // v1.4.25: Go board size (9 or 19); omitted means 9.
  const goBoardSizeRaw = body.goBoardSize;
  let goBoardSize: 9 | 19 | undefined;
  if (goBoardSizeRaw !== undefined) {
    if (goBoardSizeRaw !== 9 && goBoardSizeRaw !== 19) {
      return err('goBoardSize must be 9 or 19', 400);
    }
    goBoardSize = goBoardSizeRaw;
  }
  const strOpt = (k: string): string | undefined =>
    typeof body[k] === 'string' ? (body[k] as string) : undefined;
  // Host pays the entry fee up front, exactly like network.ts createRoom()
  // (which throws "Insufficient NJ Money" otherwise).
  if (entryFee > 0 && user.coins < entryFee) {
    return err(`insufficient coins: entry fee is ${entryFee} but you have ${user.coins}`, 402);
  }
  const roomId = await generateRoomId(env);
  const state = buildInitialState(
    roomId, user.uid, user.username, user.games_played, user.exp,
    gameType as GameType, entryFee,
    {
      roomName,
      hostColor,
      diceSkin: strOpt('diceSkin'),
      coinSkin: strOpt('coinSkin'),
      countryFlag: strOpt('countryFlag'),
      countryName: strOpt('countryName'),
      photoURL: strOpt('photoURL'),
      requireSixToOpen: body.requireSixToOpen === true,
      doubleTokenSafeBlock: body.doubleTokenSafeBlock === true,
      requireKillToEnterHome: body.requireKillToEnterHome === true,
      oneCoinOutside: body.oneCoinOutside === true,
      snakeRollAfterSix: body.snakeRollAfterSix === true,
      botDifficulty,
      goBoardSize,
      hostRating: await getGameRating(env, user.uid, gameType as GameType),
      matchMode,
    },
  );
  const now = Date.now();
  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      'INSERT INTO rooms (id, game_type, status, host_uid, state_json, turn, entry_fee, winner_uid, rewards_processed, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, ?)',
    ).bind(roomId, gameType, 'waiting', user.uid, JSON.stringify(state), state.turn, entryFee, now),
  ];
  if (entryFee > 0) {
    stmts.push(
      env.DB.prepare('UPDATE users SET coins = ? WHERE uid = ?').bind(user.coins - entryFee, user.uid),
    );
  }
  await env.DB.batch(stmts);
  return json({ room: { id: roomId, game_type: gameType, status: 'waiting', turn: state.turn, entry_fee: entryFee, match_mode: matchMode, version: 0, updated_at: now, state: gameType === 'mahjong' ? maskMahjongState(state, state.turn) : state } }, 201);
}

// --- POST /api/rooms/:id/join ---

export async function handleJoinRoom(env: Env, req: Request, roomId: string): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  const room = await getRoom(env, roomId);
  if (!room) return err('room not found', 404);
  const state = parseState(room);
  if (!state) return err('room state corrupt', 500);
  if (state.bannedUsers?.includes(user.uid)) {
    return err('you cannot rejoin a game you have left', 403);
  }
  // Rejoin: already seated.
  const existing = colorOf(state, user.uid);
  if (existing) {
    if (state.status === 'finished') return err('this game has already finished', 409);
    const p = state.players[existing];
    if (p?.isLeft) {
      const players = { ...state.players };
      const rejoined = { ...p, isLeft: false };
      delete (rejoined as unknown as Record<string, unknown>).leftAt;
      players[existing] = rejoined;
      state.players = players;
      state.lastAction = `${user.username} returned to the game!`;
      const ok = await persistMove(env, room, state, user.uid, { rejoin: true });
      if (!ok) return err('version conflict, retry', 409);
      return json({ color: existing, roomId: room.id, state: state.gameType === 'mahjong' ? maskMahjongState(state, existing) : state });
    }
    return json({ color: existing, roomId: room.id, state: state.gameType === 'mahjong' ? maskMahjongState(state, existing) : state });
  }
  if (state.status !== 'waiting') return err('game has already started', 409);

  const entryFee = room.entry_fee || 0;
  if (entryFee > 0 && user.coins < entryFee) {
    return err(`insufficient coins: entry requires ${entryFee} but you have ${user.coins}`, 402);
  }
  // Preferred color (from the join UI) if it is free, else next free color
  // in canonical order red, green, yellow, blue.
  const parsed = await parseJsonBody(req);
  const joinBody: Record<string, unknown> = parsed.ok ? parsed.body : {};
  const preferredRaw = typeof joinBody.preferredColor === 'string' ? joinBody.preferredColor : null;
  const preferred = preferredRaw && (COLORS as string[]).includes(preferredRaw) ? preferredRaw as Color : null;
  const strOpt = (k: string): string | undefined =>
    typeof joinBody[k] === 'string' ? (joinBody[k] as string) : undefined;
  const assigned = (preferred && !state.players[preferred] ? preferred : null)
    ?? COLORS.find((c) => !state.players[c]) ?? null;
  if (!assigned) return err('room is full (4 players maximum)', 409);
  if (activeColors(state).length >= MAX_PLAYERS) return err('room is full (4 players maximum)', 409);

  const seatedBefore = activeColors(state).length;
  const players = { ...state.players };
  players[assigned] = {
    id: user.uid,
    name: (typeof joinBody.playerName === 'string' && joinBody.playerName) || user.username,
    color: assigned,
    isHost: false,
    gamesPlayed: user.games_played,
    diceSkin: strOpt('diceSkin') ?? 'classic',
    coinSkin: strOpt('coinSkin') ?? 'classic',
    hasKilled: false,
    photoURL: strOpt('photoURL') ?? '',
    exp: user.exp,
    countryFlag: strOpt('countryFlag') ?? '',
    countryName: strOpt('countryName') ?? '',
    rating: await getGameRating(
      env, user.uid,
      ((state.gameType ?? room.game_type) as GameType),
    ),
    // v1.4.26: join fee collected below.
    feePaid: true,
  };
  state.players = players;
  // v1.4.26: the joiner's fee joins the pool (legacy rooms without
  // feePoolCount: everyone already seated had paid).
  state.feePoolCount =
    (typeof state.feePoolCount === 'number' ? state.feePoolCount : seatedBefore) + 1;
  // network.ts joinRoom: snakes joiners start [-1,-1,-1,-1] (unlike the
  // host's [1,-1,-1,-1] at creation); oneCoinOutside starts [0,-1,-1,-1].
  const tokens = { ...state.tokens };
  tokens[assigned] = state.gameType === 'snakes'
    ? [-1, -1, -1, -1]
    : state.oneCoinOutside
      ? [0, -1, -1, -1]
      : [-1, -1, -1, -1];
  state.tokens = tokens;
  state.lastAction = `${user.username} joined as ${assigned.toUpperCase()}!`;

  const now = Date.now();
  const joinedStateJson = JSON.stringify({ ...state, updatedAt: now });
  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      'UPDATE rooms SET state_json = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?',
    ).bind(joinedStateJson, room.version + 1, now, room.id, room.version),
  ];
  if (entryFee > 0) {
    // Charge only if OUR room update landed (same batch/transaction,
    // matched by the exact new version + state) — a version conflict
    // must not deduct the fee for a join that never happened.
    stmts.push(
      env.DB.prepare(
        `UPDATE users SET coins = coins - ? WHERE uid = ? AND coins >= ?
           AND EXISTS (SELECT 1 FROM rooms WHERE id = ? AND version = ? AND state_json = ?)`,
      ).bind(entryFee, user.uid, entryFee, room.id, room.version + 1, joinedStateJson),
    );
  }
  const results = await env.DB.batch(stmts);
  if (!batchChanged(results)) return err('version conflict, retry', 409);
  return json({ color: assigned, roomId: room.id, state: state.gameType === 'mahjong' ? maskMahjongState(state, assigned) : state });
}

// --- POST /api/rooms/:id/start ---

export async function handleStartRoom(env: Env, req: Request, roomId: string): Promise<Response> {
  const loaded = await loadRoomForAction(env, req, roomId);
  if (!loaded.ok) return loaded.res;
  const { room, state, color } = loaded.data;
  const me = state.players[color];
  if (!me?.isHost) return err('only the host can start the game', 403);
  if (state.status !== 'waiting') return err('game has already started', 409);
  // Economy guard (v1.4.0 bot games): bots never pay the entry fee, so
  // a fee-charging room with a bot would pay winnings out of thin air.
  // Bot add is already refused for fee rooms (handlePatchRoom); this is
  // the last line of defence at start time.
  const hasBot = botColors(state).length > 0;
  if ((room.entry_fee || 0) > 0 && hasBot) {
    return err('rooms with bots cannot start with an entry fee', 400);
  }
  // Ranked rooms are PvP-only with no entry fee (creation forces
  // both; this is the last line of defence at start time).
  if (state.matchMode === 'ranked' && hasBot) {
    return err('ranked rooms cannot start with bots', 400);
  }
  if (state.matchMode === 'ranked' && (room.entry_fee || 0) > 0) {
    return err('ranked rooms cannot start with an entry fee', 400);
  }
  if ((state.gameType ?? room.game_type) === 'mahjong'
    && activeColors(state).length !== 4) {
    return err('mahjong needs 4 players (fill empty seats with bots)', 400);
  }
  // First active color in canonical order starts (task spec). network.ts
  // randomised this for non-chess/checkers games — see report.
  const startingTurn = activeColors(state)[0] ?? 'red';
  const newState = buildStartState(state, startingTurn);

  // v1.4.26 rematch entry fees: a room reset (Play Again / Room Lobby)
  // forces feePaid=false on every seated human, so starting again must
  // collect the fee from each of them — before this fix the rematch
  // paid out a fresh pool nobody had paid into. feePaid===undefined
  // (rooms created before v1.4.26, or paid at create/join) counts as
  // paid and is never charged here. Anyone short on coins blocks the
  // start with a 402 naming them; nothing is charged or started.
  const entryFee = room.entry_fee || 0;
  const isBotSeat = (p: Player) =>
    p.isBot === true || (typeof p.id === 'string' && p.id.startsWith('bot_'));
  const seatedHumans = COLORS
    .map((c) => ({ color: c, player: state.players[c] }))
    .filter((x): x is { color: Color; player: Player } =>
      x.player !== null && !isBotSeat(x.player));
  const chargeTargets = entryFee > 0
    ? seatedHumans.filter((x) => x.player.feePaid === false)
    : [];
  if (chargeTargets.length > 0) {
    const uids = chargeTargets.map((x) => x.player.id || x.player.uid || '');
    const rows = (await env.DB.prepare(
      `SELECT uid, username, coins FROM users WHERE uid IN (${uids.map(() => '?').join(',')})`,
    ).bind(...uids).all<{ uid: string; username: string; coins: number }>()).results ?? [];
    const byUid = new Map(rows.map((r) => [r.uid, r]));
    const short = chargeTargets.filter((x) => {
      const row = byUid.get(x.player.id || x.player.uid || '');
      return !row || row.coins < entryFee;
    });
    if (short.length > 0) {
      const names = short.map((x) => {
        const row = byUid.get(x.player.id || x.player.uid || '');
        return `${x.player.name} (has ${row ? row.coins : 0})`;
      }).join(', ');
      return err(
        `insufficient coins: entry fee is ${entryFee} NJ — ${names} cannot pay for the rematch`,
        402,
      );
    }
  }
  // Mark everyone paid in the started state (free rooms: nothing to
  // collect, feePaid just records that). Pool grows by the fees
  // collected here; legacy rooms without feePoolCount base it on the
  // already-paid seated humans.
  for (const x of seatedHumans) {
    const p = newState.players[x.color];
    if (p) p.feePaid = true;
  }
  // Refresh the player-bar rating snapshots for THIS game (display
  // only; the rating math reads user_ratings at finish). Covers
  // rematches, where the seat snapshot predates the previous
  // match's change.
  if (seatedHumans.length > 0) {
    const uids = seatedHumans.map((x) => x.player.id || x.player.uid || '');
    const byUid = await getGameRatings(
      env, uids, ((state.gameType ?? room.game_type) as GameType),
    );
    for (const x of seatedHumans) {
      const p = newState.players[x.color];
      if (p) p.rating = byUid.get(x.player.id || x.player.uid || '') ?? RATING_START;
    }
  }
  const alreadyPaid = seatedHumans.length - chargeTargets.length;
  newState.feePoolCount =
    (typeof state.feePoolCount === 'number' ? state.feePoolCount : alreadyPaid)
    + chargeTargets.length;

  const now = Date.now();
  const startedStateJson = JSON.stringify(newState);
  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      'UPDATE rooms SET state_json = ?, turn = ?, status = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?',
    ).bind(startedStateJson, newState.turn, 'playing', room.version + 1, now, room.id, room.version),
  ];
  // Charges run in the same batch/transaction as the room update and
  // only if OUR update landed (matched by exact new version + state),
  // so a version conflict can never collect fees for a start that did
  // not happen. coins >= fee is re-checked in SQL against races.
  for (const x of chargeTargets) {
    stmts.push(
      env.DB.prepare(
        `UPDATE users SET coins = coins - ? WHERE uid = ? AND coins >= ?
           AND EXISTS (SELECT 1 FROM rooms WHERE id = ? AND version = ? AND state_json = ?)`,
      ).bind(
        entryFee, x.player.id || x.player.uid, entryFee,
        room.id, room.version + 1, startedStateJson,
      ),
    );
  }
  const results = await env.DB.batch(stmts);
  if (!batchChanged(results)) return err('version conflict, retry', 409);
  return json(roomDetail({ ...room, status: 'playing', turn: newState.turn, version: room.version + 1, updated_at: now }, newState, color));
}

// --- POST /api/rooms/:id/game-type (v1.4.21: restored game switching) ---
// Host-only, waiting rooms only. Rebuilds a fresh waiting state for the
// new game while preserving the roster (humans + bots, colours, skins),
// room name, entry fee, bot difficulty and Ludo house-rule options.

export async function handleChangeGameType(env: Env, req: Request, roomId: string): Promise<Response> {
  const loaded = await loadRoomForAction(env, req, roomId);
  if (!loaded.ok) return loaded.res;
  const { room, state, color } = loaded.data;
  const me = state.players[color];
  if (!me?.isHost) return err('only the host can change the game', 403);
  if (state.status !== 'waiting') return err('game has already started', 409);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const gameType = parsed.body.game_type as string;
  if (!gameType || !GAME_TYPES.includes(gameType as GameType)) {
    return err('game_type must be one of the 18 games', 400);
  }
  const newType = gameType as GameType;
  const fresh = buildInitialState(
    room.id, me.id, me.name, me.gamesPlayed ?? 0, me.exp ?? 0,
    newType, room.entry_fee || 0,
    {
      roomName: state.roomName,
      hostColor: color,
      requireSixToOpen: state.requireSixToOpen ?? false,
      doubleTokenSafeBlock: state.doubleTokenSafeBlock ?? false,
      requireKillToEnterHome: state.requireKillToEnterHome ?? false,
      oneCoinOutside: state.oneCoinOutside ?? false,
      snakeRollAfterSix: state.snakeRollAfterSix ?? false,
      botDifficulty: state.botDifficulty,
      goBoardSize: state.goBoardSize === 19 ? 19 : 9,
      matchMode: state.matchMode === 'ranked' ? 'ranked' : 'casual',
    },
  );
  // Preserve the whole roster exactly as it was (colours included).
  fresh.players = Object.fromEntries(
    COLORS.map((c) => {
      const p = state.players[c];
      return [c, p ? { ...p, isLeft: false, hasKilled: false } : null];
    }),
  ) as Record<Color, Player | null>;
  fresh.turn = color;
  // Player-bar snapshots are per-game: re-stamp the roster with each
  // human's rating in the NEW game (bots keep no rating).
  {
    const humans = COLORS
      .map((c) => fresh.players[c])
      .filter((p): p is Player => p !== null && !p.isBot
        && !(p.id || '').startsWith('bot_') && !(p.uid || '').startsWith('bot_'));
    const byUid = await getGameRatings(
      env, humans.map((p) => p.id || p.uid || ''), newType,
    );
    for (const p of humans) {
      p.rating = byUid.get(p.id || p.uid || '') ?? RATING_START;
    }
  }
  // v1.4.26: the roster spread above preserves each player's feePaid;
  // the pool count carries over too (buildInitialState's fresh 1 would
  // shrink a multi-player pool). Legacy rooms: seated count had paid.
  fresh.feePoolCount =
    typeof state.feePoolCount === 'number'
      ? state.feePoolCount
      : activeColors(state).length;
  fresh.lastAction = `${me.name} changed the game to ${GAME_LABELS[newType]}!`;
  fresh.updatedAt = Date.now();
  const now = Date.now();
  const result = await env.DB.prepare(
    'UPDATE rooms SET game_type = ?, state_json = ?, turn = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?',
  )
    .bind(newType, JSON.stringify(fresh), fresh.turn, room.version + 1, now, room.id, room.version)
    .run();
  const changed = (result.meta as unknown as { changes?: number } | undefined)?.changes ?? 0;
  if (changed === 0) return err('version conflict, retry', 409);
  return json(roomDetail({ ...room, game_type: newType, turn: fresh.turn, version: room.version + 1, updated_at: now }, fresh, color));
}

// --- POST /api/rooms/:id/move ---

export async function handleMove(env: Env, req: Request, roomId: string): Promise<Response> {
  const loaded = await loadRoomForAction(env, req, roomId);
  if (!loaded.ok) return loaded.res;
  const { user, room, state, color } = loaded.data;
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const version = parsed.body.version;
  const payload = parsed.body.payload;
  if (typeof version !== 'number' || version !== room.version) {
    return err('version mismatch', 409);
  }
  if (state.status !== 'playing') return err('game is not in progress', 409);
  const gameType = (state.gameType ?? room.game_type) as GameType;
  // Word Finder / Find Number are turnless race games: any participant
  // may claim at any time (TURNLESS_GAMES in games/index.ts).
  if (state.turn !== color && !TURNLESS_GAMES.has(gameType)
    && gameType !== 'mahjong') return err('not your turn', 403);
  const result = await validate(gameType, state, payload, color);
  if ('error' in result) {
    // No validator yet (or the validator rejected the move): 400 with the
    // validator's message. Unvalidated games must use /sync instead.
    return err(result.error, 400);
  }
  const newState = result.state;
  if (result.status) newState.status = result.status;
  if (result.isDraw !== undefined) newState.isDraw = result.isDraw;
  const ok = await persistMove(env, room, newState, user.uid, payload ?? null);
  if (!ok) return err('version conflict, retry', 409);
  return json(roomDetail(
    { ...room, status: newState.status, turn: newState.turn, version: room.version + 1, updated_at: newState.updatedAt, winner_uid: winnerUidOf(newState), rewards_processed: newState.status === 'finished' ? 1 : room.rewards_processed },
    newState,
    color,
  ));
}

// --- POST /api/rooms/:id/bot-move ---
//
// Server-generated bot move (v1.4.0 Phase 0). Any participant may call
// it; the server checks that it really is a bot's turn, generates the
// move with `randomBotMove`, runs it through the same `validate()` +
// `persistMove()` path as a human `/move` (so game-end and rewards
// flow exactly as usual), and returns the same `roomDetail` shape.
//
// Turn-based games: the current turn's color must be a bot, otherwise
// 403. Turnless race games (word / find): no turn check — one bot
// claim per call, as the first bot seat. Dice games (ludo / snakes):
// the dice is rolled server-side first (same RNG as `/dice`) and the
// token move follows in the same version step.
// After applying a move, while it is still a bot's turn (extra turn
// on a 6 / capture / home, or a box-completing dots move, or a
// matching memory pair), the loop keeps applying bot moves, up to 10
// total. A generation/validation failure before anything was applied
// is an error with nothing written; after some moves were applied,
// the already-applied state is returned instead.

export async function handleBotMove(env: Env, req: Request, roomId: string): Promise<Response> {
  const loaded = await loadRoomForAction(env, req, roomId);
  if (!loaded.ok) return loaded.res;
  const { room, state, color: callerColor } = loaded.data;
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const version = parsed.body.version;
  if (typeof version !== 'number' || version !== room.version) {
    return err('version mismatch', 409);
  }
  if (state.status !== 'playing') return err('game is not in progress', 409);
  const gameType = (state.gameType ?? room.game_type) as GameType;
  // Mahjong: bots only act on their discard turn. During a claim
  // phase (human response pending) or roundEnd there is nothing for
  // a bot to do — return the current state instead of an error.
  if (gameType === 'mahjong' && state.mahjong
    && state.mahjong.phase !== 'discard') {
    return json(roomDetail(room, state, callerColor));
  }
  const bots = botColors(state);
  if (bots.length === 0) return err('no bot in this room', 400);
  const isTurnless = TURNLESS_GAMES.has(gameType);
  if (!isTurnless && !bots.includes(state.turn)) return err('not bot turn', 403);

  let curRoom = room;
  let curState = state;
  let applied = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    // Whose bot move is this? Turnless: always the first bot seat.
    // Turn-based: the current turn — stop once it is a human's turn.
    const botColor: Color = isTurnless ? bots[0] : curState.turn;
    if (!isTurnless && !bots.includes(botColor)) break;
    if (curState.status !== 'playing') break;

    // Work on a clone: a failed validation must not write anything.
    const working = JSON.parse(JSON.stringify(curState)) as GameState;
    if ((gameType === 'ludo' || gameType === 'snakes') && !working.hasRolled) {
      rollDiceForBot(working);
    }
    const payload = randomBotMove(gameType, working, botColor);
    if (payload === null) {
      if (applied === 0) return err('bot has no legal move', 400);
      break;
    }
    const result = await validate(gameType, working, payload, botColor);
    if ('error' in result) {
      if (applied === 0) return err(result.error, 400);
      break; // keep the moves already applied
    }
    const newState = result.state;
    if (result.status) newState.status = result.status;
    if (result.isDraw !== undefined) newState.isDraw = result.isDraw;
    const botUid = curState.players[botColor]?.id
      || curState.players[botColor]?.uid
      || 'bot';
    const ok = await persistMove(env, curRoom, newState, botUid, payload ?? null);
    if (!ok) {
      if (applied === 0) return err('version conflict, retry', 409);
      break;
    }
    applied++;
    curRoom = {
      ...curRoom,
      status: newState.status,
      turn: newState.turn,
      version: curRoom.version + 1,
      updated_at: newState.updatedAt,
      winner_uid: winnerUidOf(newState),
      rewards_processed: newState.status === 'finished' ? 1 : curRoom.rewards_processed,
    };
    curState = newState;
    if (newState.status === 'finished') break;
    // Turnless race games: exactly one bot claim per call.
    if (isTurnless) break;
    // Turn-based: loop again only while a bot is still to move
    // (extra turns); the top of the loop re-checks the turn.
  }
  if (applied === 0) return err('bot has no legal move', 400);
  return json(roomDetail(curRoom, curState, callerColor));
}

// --- POST /api/rooms/:id/sync ---
//
// SYNC = cheat-prevention incomplete. This endpoint accepts a client-built
// state and only checks: participant, status playing, version match, own
// turn, gameType match, players unchanged, entry_fee unchanged, and turn
// advanced (or the game finished). It does NOT validate the move against
// the game rules. Available ONLY for games with no validator yet; once a
// game gets a validator, /move is the only path and /sync rejects it.

export async function handleSync(env: Env, req: Request, roomId: string): Promise<Response> {
  const loaded = await loadRoomForAction(env, req, roomId);
  if (!loaded.ok) return loaded.res;
  const { user, room, state: oldState, color } = loaded.data;
  const gameType = (oldState.gameType ?? room.game_type) as GameType;
  if (hasValidator(gameType)) {
    return err('this game is validated — use /move, not /sync', 400);
  }
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const version = parsed.body.version;
  const newStateRaw = parsed.body.state;
  if (typeof version !== 'number' || version !== room.version) {
    return err('version mismatch', 409);
  }
  if (oldState.status !== 'playing') return err('game is not in progress', 409);
  if (oldState.turn !== color) return err('not your turn', 403);
  if (typeof newStateRaw !== 'object' || newStateRaw === null || Array.isArray(newStateRaw)) {
    return err('state must be an object', 400);
  }
  const newState = newStateRaw as GameState;
  if (newState.gameType !== gameType) return err('state.gameType does not match the room', 400);
  if (newState.roomId && newState.roomId !== room.id) return err('state.roomId does not match the room', 400);
  // Players list unchanged: same uid (or null) per color.
  for (const c of COLORS) {
    const oldP = oldState.players[c];
    const newP = newState.players?.[c];
    const oldId = oldP ? oldP.id || oldP.uid || null : null;
    const newId = newP ? newP.id || newP.uid || null : null;
    if (oldId !== newId) return err('players list must not change via /sync', 400);
    if ((oldP?.color ?? c) !== (newP?.color ?? c)) return err('players list must not change via /sync', 400);
  }
  // Entry fee unchanged.
  if ((newState.entryFee ?? 0) !== (room.entry_fee || 0)) {
    return err('entry_fee must not change via /sync', 400);
  }
  // Match mode is server-owned: a client state can never flip a
  // casual room into a ranked one (or vice versa) via /sync.
  newState.matchMode = oldState.matchMode === 'ranked' ? 'ranked' : 'casual';
  // Turn must advance, unless the game finished.
  if (newState.turn === oldState.turn && newState.status !== 'finished') {
    return err('turn must advance (or the game must finish)', 400);
  }
  const ok = await persistMove(env, room, newState, user.uid, { sync: true });
  if (!ok) return err('version conflict, retry', 409);
  return json(roomDetail(
    { ...room, status: newState.status, turn: newState.turn, version: room.version + 1, updated_at: newState.updatedAt, winner_uid: winnerUidOf(newState), rewards_processed: newState.status === 'finished' ? 1 : room.rewards_processed },
    newState,
  ));
}

// --- GET /api/rooms/:id ---

// --- POST /api/rooms/:id/patch ---
//
// Meta-state updates that are NOT moves: host transfer, bot add/remove
// (waiting rooms only), disconnect/reconnect flags, pause flags, board
// theme, color-swap requests, draw offers, room reset, disconnect forfeit.
// Strict allowlist — board fields, tokens, dice, turn, entry_fee, players
// membership (except bot add/remove) and winners can NEVER change here.
// Moves go through /move (validated games) or /sync (unvalidated games).
const PATCH_SCALAR_KEYS = new Set([
  'lastAction', 'updatedAt', 'boardTheme', 'colorSwapRequest',
  'reconnectTimeoutColor', 'isPausedForReconnect', 'drawOffer', 'quickChat',
  'drawReason', 'adminPaused', 'adminForcedValue',
]);
const PATCH_PLAYER_META_FIELDS = new Set([
  'isLeft', 'forfeited', 'isPausedForReconnect', 'isHost', 'isBusy',
  'isPaused', 'adminPaused', 'disconnectedAt', 'reconnectedAt',
  'offlineDuration', 'lastSeen', 'leftAt',
]);

export async function handlePatchRoom(env: Env, req: Request, roomId: string): Promise<Response> {
  const loaded = await loadRoomForAction(env, req, roomId);
  if (!loaded.ok) return loaded.res;
  const { user, room, state: oldState, color: myColor } = loaded.data;
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const version = parsed.body.version;
  const updatesRaw = parsed.body.updates;
  if (typeof version !== 'number' || version !== room.version) {
    return err('version mismatch', 409);
  }
  if (typeof updatesRaw !== 'object' || updatesRaw === null || Array.isArray(updatesRaw)) {
    return err('updates must be an object', 400);
  }
  const updates = updatesRaw as Record<string, unknown>;
  // Finished rooms reject every PATCH except a host reset
  // (status -> 'waiting', i.e. Play Again). The reset itself is
  // enforced below (host-only); everything else still 409s here.
  const isReset = updates.status === 'waiting';
  // Mahjong results come from the engine (scores), never from a
  // client patch naming a winner. Leaving mid-hanchan goes through
  // /leave, which finishes by current scores.
  if ((oldState.gameType ?? room.game_type) === 'mahjong'
    && updates.status === 'finished') {
    return err('mahjong cannot be finished via /patch', 400);
  }
  if (oldState.status === 'finished' && !isReset) {
    return err('game has already finished', 409);
  }
  let newState = JSON.parse(JSON.stringify(oldState)) as GameState;

  // --- Context pre-pass: a few turn/status changes are only legal as part
  // of a disconnect, a color swap, or a pause of the player whose turn it is.
  const playersPatch = (updates.players && typeof updates.players === 'object' && !Array.isArray(updates.players))
    ? (updates.players as Record<string, unknown>) : null;
  let disconnectCtx = false;
  let swapCtx = false;
  if (playersPatch) {
    const oldIds = COLORS.map((c) => oldState.players[c]?.id ?? null).filter(Boolean).sort();
    const newIds = COLORS.map((c) => (playersPatch[c] as { id?: string } | null)?.id ?? null).filter(Boolean).sort();
    swapCtx = JSON.stringify(oldIds) === JSON.stringify(newIds)
      && COLORS.some((c) => (oldState.players[c]?.id ?? null) !== ((playersPatch[c] as { id?: string } | null)?.id ?? null));
    for (const c of COLORS) {
      const np = playersPatch[c] as Record<string, unknown> | null;
      if (np && (np.isLeft === true || np.forfeited === true)) disconnectCtx = true;
    }
  }
  for (const [k, v] of Object.entries(updates)) {
    const m = k.match(/^players\.(red|green|yellow|blue)\.(isLeft|forfeited)$/);
    if (m && v === true) disconnectCtx = true;
  }
  const turnColor = oldState.turn;
  const pausedTurnCtx = !!oldState.players[turnColor]?.isPaused || !!oldState.players[turnColor]?.adminPaused
    || (playersPatch && (playersPatch[turnColor] as Record<string, unknown> | null)?.adminPaused === true)
    || (playersPatch && (playersPatch[turnColor] as Record<string, unknown> | null)?.isPaused === true);

  for (const [key, value] of Object.entries(updates)) {
    if (key === 'players' && playersPatch) {
      // Whole-players replacement. Allowed changes, per seat:
      //  - bot add/remove (waiting rooms only),
      //  - removal of a player who already left/forfeited (room reset),
      //  - meta-flag-only diffs (isLeft, isPaused, isHost, ...),
      //  - a pure permutation of the seated ids (color swap).
      for (const c of COLORS) {
        const oldP = oldState.players[c];
        const newP = playersPatch[c] as Record<string, unknown> | null | undefined;
        const oldId = oldP?.id ?? null;
        const newId = (newP as { id?: string } | null)?.id ?? null;
        if (oldId === newId) {
          if (!oldP || !newP) continue;
          for (const f of Object.keys(newP)) {
            if (JSON.stringify((oldP as unknown as Record<string, unknown>)[f]) === JSON.stringify(newP[f])) continue;
            if (f === 'id' || f === 'name' || f === 'color') return err(`players.${c}.${f} may not change via /patch`, 400);
            if (!PATCH_PLAYER_META_FIELDS.has(f)) return err(`players.${c}.${f} may not change via /patch`, 400);
          }
          continue;
        }
        if (oldState.status !== 'waiting' && !(oldP?.isLeft || oldP?.forfeited) && !swapCtx) {
          return err(`players.${c} may only change before the game starts`, 409);
        }
        const oldIsBot = !!oldId?.startsWith('bot_');
        const newIsBot = !!newId?.startsWith('bot_');
        // Economy guard (v1.4.0 bot games): bots never pay the entry
        // fee, so a bot may not join a fee-charging room at all —
        // otherwise a human beating the bot would be paid out of
        // thin air. (room.entry_fee is the canonical fee; state
        // mirrors it as entryFee.)
        if (oldId === null && newIsBot && (room.entry_fee || 0) > 0) {
          return err('bots cannot join rooms with an entry fee', 400);
        }
        // Ranked rooms are PvP-only: no bot seats, ever.
        if (oldId === null && newIsBot && oldState.matchMode === 'ranked') {
          return err('bots cannot join ranked rooms', 400);
        }
        if (oldId === null && newIsBot) continue; // bot added
        if (oldIsBot && newId === null) continue; // bot removed
        if ((oldP?.isLeft || oldP?.forfeited) && newId === null) continue; // left player removed
        if (swapCtx) continue; // color swap permutes the seated ids
        return err(`players.${c} may only change for bot add/remove, left-player removal, or a color swap`, 400);
      }
      newState.players = playersPatch as GameState['players'];
      continue;
    }
    if (key === 'turn') {
      if (!disconnectCtx && !swapCtx && !pausedTurnCtx) {
        return err('turn may only advance via /move or /sync, or as part of a disconnect / color swap / pause', 400);
      }
      newState.turn = value as Color;
      continue;
    }
    if (key === 'hasRolled') {
      if (!disconnectCtx) return err('hasRolled may only change as part of a disconnect', 400);
      newState.hasRolled = value as boolean;
      continue;
    }
    if (key === 'winners') {
      if (updates.status !== 'finished') return err('winners require finishing the room', 400);
      if (!Array.isArray(value) || !(value as unknown[]).every((v) => (COLORS as string[]).includes(v as string))) {
        return err('winners must be an array of player colors', 400);
      }
      newState.winners = value as Color[];
      continue;
    }
    if (key === 'status') {
      if (value === 'waiting') {
        // Room reset (host only).
        if (!oldState.players[myColor]?.isHost) return err('only the host can reset the room', 403);
        newState.status = 'waiting';
        continue;
      }
      if (value === 'finished') {
        // Disconnect forfeit (named winner) or agreed draw (winner null +
        // drawReason).
        const winner = updates.winner;
        const isDraw = typeof updates.drawReason === 'string'
          && (winner === null || winner === undefined);
        if (typeof winner === 'string' && (COLORS as string[]).includes(winner) && oldState.players[winner as Color]) {
          newState.status = 'finished';
        } else if (isDraw) {
          newState.status = 'finished';
          newState.isDraw = true;
        } else {
          return err('finishing a room via /patch requires a winner color or an agreed draw', 400);
        }
        continue;
      }
      return err('status may only change to waiting or finished via /patch', 400);
    }
    if (key === 'winner' || key === 'winReason') {
      if (newState.status !== 'finished' && updates.status !== 'finished') {
        return err('winner/winReason require finishing the room', 400);
      }
      (newState as unknown as Record<string, unknown>)[key] = value;
      continue;
    }
    if (key === 'botDifficulty') {
      // v1.4.5: host-only, waiting rooms only. Finished rooms already
      // 409 above (unless this is a reset, which never carries this key);
      // playing rooms 409 here. Rewards/EXP are untouched —
      // difficulty never changes payouts.
      if (!oldState.players[myColor]?.isHost) return err('only the host can change the bot difficulty', 403);
      if (oldState.status !== 'waiting') return err('bot difficulty may only change before the game starts', 409);
      if (typeof value !== 'string' || !(BOT_DIFFICULTIES as string[]).includes(value)) {
        return err("botDifficulty must be 'easy', 'normal' or 'hard'", 400);
      }
      newState.botDifficulty = value as BotDifficulty;
      continue;
    }
    if (key === 'matchMode') {
      // Host-only, waiting rooms only (same handling as the game-type
      // switch). Switching to ranked requires a free room with no
      // bots seated — entry fees already collected are never
      // silently kept, so a fee room must stay casual. Switching
      // back to casual is always allowed (fee stays 0; there is no
      // way to add a fee to an existing room).
      if (!oldState.players[myColor]?.isHost) return err('only the host can change the match mode', 403);
      if (oldState.status !== 'waiting') return err('match mode may only change before the game starts', 409);
      if (typeof value !== 'string' || !(MATCH_MODES as string[]).includes(value)) {
        return err("matchMode must be 'casual' or 'ranked'", 400);
      }
      if (value === 'ranked') {
        if ((room.entry_fee || 0) > 0) {
          return err('a room with an entry fee cannot become ranked', 400);
        }
        if (botColors(oldState).length > 0) {
          return err('a room with bots cannot become ranked', 400);
        }
      }
      newState.matchMode = value as MatchMode;
      continue;
    }
    if (key === 'inviteCode') {
      if (value !== room.id) return err('inviteCode must equal the room id', 400);
      newState.inviteCode = room.id;
      continue;
    }
    if (PATCH_SCALAR_KEYS.has(key)) {
      (newState as unknown as Record<string, unknown>)[key] = value;
      continue;
    }
    const dotted = key.match(/^players\.(red|green|yellow|blue)\.([A-Za-z]+)$/);
    if (dotted) {
      const [, c, field] = dotted;
      if (!PATCH_PLAYER_META_FIELDS.has(field)) return err(`players.${c}.${field} may not change via /patch`, 400);
      const p = newState.players[c as Color];
      if (!p) return err(`no player seated as ${c}`, 400);
      (p as unknown as Record<string, unknown>)[field] = value;
      if (field === 'isHost' && value === true) {
        // Host transfer: exactly one host.
        for (const oc of COLORS) {
          if (oc !== c && newState.players[oc]) {
            (newState.players[oc] as unknown as Record<string, unknown>).isHost = false;
          }
        }
      }
      continue;
    }
    // Display-only reaction sticker for a seat (no game effect).
    const reaction = key.match(/^reactions\.(red|green|yellow|blue)$/);
    if (reaction) {
      const sanitized = sanitizeReaction(value);
      if (!sanitized) return err('invalid reaction sticker', 400);
      const cur = (newState as unknown as Record<string, unknown>).reactions as Record<string, unknown> | undefined;
      (newState as unknown as Record<string, unknown>).reactions = { ...(cur ?? {}), [reaction[1]]: sanitized };
      continue;
    }
    return err(`key "${key}" may not change via /patch`, 400);
  }

  // v1.4.13: a draw offer in a room whose only other active players
  // are bots can never be answered — bots have no session and never
  // accept or decline, so the offer would hang forever (the
  // chess/checkers Draw button vs a bot). Auto-accept it as a
  // mutual-agreement draw, exactly as handleAcceptDraw would on the
  // client. Rooms with a human opponent are untouched: the offer
  // stays open for them to accept or decline. A drawOffer left over
  // from before this fix is healed the same way on the next patch.
  if (newState.status === 'playing' && typeof newState.drawOffer === 'string') {
    const offerer = newState.drawOffer as Color;
    const bots = botColors(newState);
    const otherHumans = activeColors(newState).filter(
      (c) => c !== offerer && !bots.includes(c),
    );
    if (bots.length > 0 && otherHumans.length === 0) {
      newState.status = 'finished';
      newState.winner = null;
      newState.winners = [];
      newState.isDraw = true;
      newState.drawReason = 'Mutual Agreement';
      newState.drawOffer = null;
      newState.lastAction = 'Draw agreed.';
    }
  }

  // Room reset from a finished game (Play Again): clear the rewards
  // flag so the rematch pays out when it finishes. Bot-only rooms
  // (the host is the only seated human, every other seat is a bot or
  // empty) auto-start the next match so Play Again actually starts a
  // game; PvP rooms stay in 'waiting' for the host to START.
  let resetRewards = false;
  if (oldState.status === 'finished' && newState.status === 'waiting') {
    resetRewards = true;
    // v1.4.26: the next match is a new pool. Force feePaid=false on
    // every seated human HERE, after the client's players patch has
    // been applied, so the patch cannot smuggle feePaid=true past the
    // rematch charge at start. Tie groups from the finished match are
    // cleared too.
    for (const c of COLORS) {
      const p = newState.players[c];
      if (p && p.isBot !== true && !(typeof p.id === 'string' && p.id.startsWith('bot_'))) {
        p.feePaid = false;
      }
    }
    newState.rankGroups = undefined;
    newState.ratingResults = undefined;
    newState.ratingDeparted = undefined;
    newState.feePoolCount = 0;
    const seated = COLORS.map((c) => newState.players[c]).filter((p): p is Player => p !== null);
    const isBotSeat = (p: Player) =>
      p.isBot === true || (typeof p.id === 'string' && p.id.startsWith('bot_'));
    const humans = seated.filter((p) => !isBotSeat(p));
    const bots = seated.filter((p) => isBotSeat(p));
    const onlyHumanIsHost = humans.length === 1
      && newState.players[myColor]?.isHost === true
      && (humans[0].id === user.uid || (humans[0] as { uid?: string }).uid === user.uid);
    // Same start-time guard as handleStartRoom: a fee-charging room
    // with a bot must never start (bots never pay the fee). Bot rooms
    // are fee 0, so this is defence in depth — on failure the room
    // just stays in 'waiting' instead of auto-starting.
    if (onlyHumanIsHost && bots.length >= 1 && (room.entry_fee || 0) === 0
      && ((newState.gameType ?? room.game_type) !== 'mahjong'
        || seated.length === 4)) {
      const startingTurn = activeColors(newState)[0] ?? 'red';
      newState = buildStartState(newState, startingTurn);
      // Free room auto-start: nothing to collect.
      for (const c of COLORS) {
        const p = newState.players[c];
        if (p && !isBotSeat(p)) p.feePaid = true;
      }
    }
  }

  const ok = await persistMove(env, room, newState, user.uid, { patch: true }, { resetRewards });
  if (!ok) return err('version conflict, retry', 409);
  return json(roomDetail(
    { ...room, status: newState.status, turn: newState.turn, version: room.version + 1, updated_at: newState.updatedAt, winner_uid: winnerUidOf(newState), rewards_processed: resetRewards ? 0 : newState.status === 'finished' ? 1 : room.rewards_processed },
    newState,
    myColor,
  ));
}

export async function handleGetRoom(env: Env, req: Request, roomId: string): Promise<Response> {
  const room = await getRoom(env, roomId);
  if (!room) return err('room not found', 404);
  const state = parseState(room);
  if (!state) return err('room state corrupt', 500);
  const url = new URL(req.url);
  const sinceRaw = url.searchParams.get('since');
  if (sinceRaw !== null) {
    const since = Number(sinceRaw);
    if (Number.isFinite(since) && since >= room.version) {
      return new Response(null, { status: 304 });
    }
  }
  const user = await getSessionUser(env, req);
  const viewer = user ? colorOf(state, user.uid) : null;
  return json(roomDetail(room, state, viewer));
}

// --- GET /api/rooms ---

export async function handleListRooms(env: Env, req: Request): Promise<Response> {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  if (code) {
    const room = await getRoom(env, code.toUpperCase().trim());
    if (!room) return err('room not found', 404);
    const state = parseState(room);
    if (!state) return err('room state corrupt', 500);
    return json({ room: roomSummary(room, state) });
  }
  const status = url.searchParams.get('status') ?? 'waiting';
  const gameType = url.searchParams.get('game_type');
  const limitRaw = Number(url.searchParams.get('limit') ?? '50');
  const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, Math.floor(limitRaw))) : 50;
  let rows: RoomRow[];
  if (gameType && GAME_TYPES.includes(gameType as GameType)) {
    rows = (await env.DB.prepare(
      'SELECT * FROM rooms WHERE status = ? AND game_type = ? ORDER BY updated_at DESC LIMIT ?',
    ).bind(status, gameType, limit).all<RoomRow>()).results ?? [];
  } else {
    rows = (await env.DB.prepare(
      'SELECT * FROM rooms WHERE status = ? ORDER BY updated_at DESC LIMIT ?',
    ).bind(status, limit).all<RoomRow>()).results ?? [];
  }
  const rooms = rows
    .map((r) => {
      const s = parseState(r);
      return s ? roomSummary(r, s) : null;
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
  return json({ rooms });
}

// --- POST /api/rooms/:id/leave ---

export async function handleLeaveRoom(env: Env, req: Request, roomId: string): Promise<Response> {
  const loaded = await loadRoomForAction(env, req, roomId);
  if (!loaded.ok) return loaded.res;
  const { user, room, state, color } = loaded.data;
  const me = state.players[color];
  const now = Date.now();
  const players = { ...state.players };
  const entryFee = room.entry_fee || 0;
  // Waiting room: leaving refunds the entry fee (deducted at create/join,
  // or at rematch start). v1.4.26: feePaid===false means the rematch
  // fee was never collected (room reset, not yet restarted) — nothing
  // to refund. Absent feePaid (pre-v1.4.26) counts as paid.
  const refundStmts: D1PreparedStatement[] = [];
  const refundDue =
    state.status === 'waiting' && entryFee > 0 && user.uid
    && !user.uid.startsWith('bot_') && me?.feePaid !== false;
  if (refundDue) {
    refundStmts.push(
      env.DB.prepare('UPDATE users SET coins = coins + ? WHERE uid = ?').bind(entryFee, user.uid),
    );
    // The refunded fee leaves the pool with its owner.
    state.feePoolCount = Math.max(
      0,
      (typeof state.feePoolCount === 'number'
        ? state.feePoolCount
        : activeColors(state).length) - 1,
    );
  }
  // Waiting-room leave: delete the room when no HUMAN remains — bots
  // alone can never start a game, so transferring the host to a bot
  // (the old behaviour) left a 'waiting' room in the admin list
  // forever. When humans remain and the host left, transfer the host
  // to the first remaining human.
  const isBotSeat = (pl: Player | null | undefined) =>
    !!pl && (pl.isBot === true || (typeof pl.id === 'string' && pl.id.startsWith('bot_')));
  const remainingHumans = (Object.keys(players) as Color[]).filter(
    (c) => c !== color && players[c] && !isBotSeat(players[c])
      && !players[c]?.isLeft && !players[c]?.forfeited,
  );
  if (state.status === 'waiting' && (me?.isHost || remainingHumans.length === 0)) {
    const remaining = remainingHumans;
    if (remaining.length === 0) {
      const delStmts: D1PreparedStatement[] = [
        env.DB.prepare('DELETE FROM rooms WHERE id = ?').bind(room.id),
        env.DB.prepare('DELETE FROM moves WHERE room_id = ?').bind(room.id),
        ...refundStmts,
      ];
      await env.DB.batch(delStmts);
      return json({ ok: true, deleted: true });
    }
    const nextHost = remaining[0];
    const np = players[nextHost];
    if (np) players[nextHost] = { ...np, isHost: true };
    players[color] = null;
    state.players = players;
    state.lastAction = `${user.username} left the game. ${np?.name ?? nextHost} is now the host.`;
    const result = await env.DB.batch([
      env.DB.prepare(
        'UPDATE rooms SET state_json = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?',
      ).bind(JSON.stringify({ ...state, updatedAt: now }), room.version + 1, now, room.id, room.version),
      ...refundStmts,
    ]);
    if (!batchChanged(result)) return err('version conflict, retry', 409);
    return json({ ok: true, deleted: false });
  }
  if (state.status === 'playing'
    && (state.gameType ?? room.game_type) === 'mahjong' && state.mahjong) {
    // Mahjong cannot continue 3-handed: end the hanchan ranked by
    // current scores with the leaver last (kept seated for rewards).
    if (me) {
      state.players = { ...players, [color]: { ...me, isLeft: true, leftAt: now } };
    }
    state.lastAction = `${user.username} left the game.`;
    finishMahjongByLeave(state, color);
    const ok = await persistMove(env, room, state, user.uid, { leave: true });
    if (!ok) return err('version conflict, retry', 409);
    return json(roomDetail(
      { ...room, status: 'finished', turn: state.turn, version: room.version + 1, updated_at: state.updatedAt, winner_uid: winnerUidOf(state), rewards_processed: 1 },
      state,
      color,
    ));
  }
  // Rating: a mid-match leaver's seat is nulled below, which would
  // erase them from the finish rankings and let quitting dodge the
  // rating loss. Record them; rewards.ts ranks departed players
  // below everyone who stayed. (Mahjong keeps the seat, handled
  // above; waiting-room leaves never reach here as 'playing'.)
  if (state.status === 'playing' && me && !isBotSeat(me)) {
    const departed = Array.isArray(state.ratingDeparted) ? state.ratingDeparted : [];
    if (!departed.some((d) => d.uid === user.uid)) {
      state.ratingDeparted = [
        ...departed,
        { uid: user.uid, color, name: me.name ?? user.username },
      ];
    }
  }
  players[color] = null;
  state.players = players;
  state.lastAction = `${user.username} left the game.`;
  const remaining = activeColors(state);
  const humansRemaining = remaining.filter(
    (c) => !isBotSeat(state.players[c])
      && !state.players[c]?.isLeft && !state.players[c]?.forfeited,
  );
  if (state.status === 'playing' && (remaining.length < 2 || humansRemaining.length === 0)) {
    // Last player standing wins by forfeit. When only bots remain
    // there is nobody left to play, so the match ends as a draw
    // instead of sitting in 'playing' forever.
    const winnerColor = humansRemaining.length === 0 ? undefined : remaining[0];
    if (winnerColor) {
      state.winner = winnerColor;
      state.winners = [winnerColor];
      state.status = 'finished';
      state.winReason = 'opponent left';
    } else {
      state.status = 'finished';
      state.winner = null;
      state.winners = [];
      state.isDraw = true;
      state.winReason = 'all players left';
    }
    const ok = await persistMove(env, room, state, user.uid, { leave: true });
    if (!ok) return err('version conflict, retry', 409);
    return json(roomDetail(
      { ...room, status: 'finished', turn: state.turn, version: room.version + 1, updated_at: state.updatedAt, winner_uid: winnerUidOf(state), rewards_processed: 1 },
      state,
      color,
    ));
  }
  const result = await env.DB.batch([
    env.DB.prepare(
      'UPDATE rooms SET state_json = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?',
    ).bind(JSON.stringify({ ...state, updatedAt: now }), room.version + 1, now, room.id, room.version),
    ...refundStmts,
  ]);
  if (!batchChanged(result)) return err('version conflict, retry', 409);
  return json({ ok: true, deleted: false });
}

// --- POST /api/rooms/:id/dice ---
//
// The ONLY dice source for Ludo / Snakes (and any other dice game): the
// Worker rolls 1-6 with crypto.getRandomValues. GameState tracks the pending
// roll with hasRolled (diceValue alone is not reliable — it defaults to 1).
// There is deliberately no forced-value parameter: network.ts's
// adminForcedValue / forcedVal path is NOT ported, so no client or admin
// can choose the outcome.

export async function handleDice(env: Env, req: Request, roomId: string): Promise<Response> {
  const loaded = await loadRoomForAction(env, req, roomId);
  if (!loaded.ok) return loaded.res;
  const { room, state, color } = loaded.data;
  if (state.status !== 'playing') return err('game is not in progress', 409);
  if (state.turn !== color) return err('not your turn', 403);
  if (state.hasRolled) return err('dice already rolled for this turn', 409);
  const bytes = new Uint8Array(1);
  crypto.getRandomValues(bytes);
  const val = (bytes[0] % 6) + 1;
  state.diceValue = val;
  state.hasRolled = true;
  state.consecutiveSixes = val === 6 ? (state.consecutiveSixes || 0) + 1 : 0;
  state.adminForcedValue = null;
  state.lastAction = `${color.toUpperCase()} rolled a ${val}!`;
  const now = Date.now();
  const result = await env.DB.prepare(
    'UPDATE rooms SET state_json = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?',
  )
    .bind(JSON.stringify({ ...state, updatedAt: now }), room.version + 1, now, room.id, room.version)
    .run();
  const changed = (result.meta as unknown as { changes?: number } | undefined)?.changes ?? 0;
  if (changed === 0) return err('version conflict, retry', 409);
  return json({ diceValue: val, room: roomDetail(
    { ...room, turn: state.turn, version: room.version + 1, updated_at: now },
    state,
  ).room });
}

// --- Quick match (Kotaro, 2026-12-15) ---
//
// POST   /api/quickmatch        enqueue (game_type + matchMode)
// GET    /api/quickmatch        poll (heartbeat + match attempt)
// DELETE /api/quickmatch        cancel while waiting
// POST   /api/quickmatch/ack    drop the matched row after entering
//
// One queue row per user (uid PK), so nobody can queue twice.
// Casual quick match is always free (stakes stay in room creation);
// ranked is free + botless as everywhere else. First-come-first-
// served per (game_type, match_mode); rating difference is ignored.
// A match creates a normal room already in 'playing' state through
// the same buildInitialState/buildStartState path as create+start,
// so rewards, ratings and validators behave exactly as usual.

const QUICK_MATCH_TWO_PLAYER: ReadonlySet<GameType> = new Set([
  'chess', 'shogi', 'checkers', 'quoridor', 'go', 'reversi',
  'gomoku', 'connect4', 'xox',
]);
/** Waiting rows whose heartbeat is older than this are swept
    (browser closed / tab gone). Clients poll every ~2s. */
const QUICK_MATCH_STALE_MS = 20_000;
/** Matched rows are only a pickup receipt; sweep old ones. */
const QUICK_MATCH_MATCHED_TTL_MS = 30 * 60_000;

function quickMatchNeeded(gameType: GameType): number {
  return QUICK_MATCH_TWO_PLAYER.has(gameType) ? 2 : 4;
}

interface QueueRow {
  uid: string;
  game_type: string;
  match_mode: string;
  status: string;
  room_id: string | null;
  color: string | null;
  profile_json: string;
  enqueued_at: number;
  heartbeat_at: number;
  matched_at: number | null;
}

interface QueueProfile {
  photoURL?: string;
  countryFlag?: string;
  countryName?: string;
  diceSkin?: string;
  coinSkin?: string;
}

function parseQueueProfile(raw: string): QueueProfile {
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    const str = (k: string) =>
      typeof p[k] === 'string' && (p[k] as string).length <= 512
        ? (p[k] as string) : undefined;
    return {
      photoURL: str('photoURL'),
      countryFlag: str('countryFlag'),
      countryName: str('countryName'),
      diceSkin: str('diceSkin'),
      coinSkin: str('coinSkin'),
    };
  } catch {
    return {};
  }
}

async function sweepQuickMatchQueue(env: Env, now: number): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(
      "DELETE FROM match_queue WHERE status = 'waiting' AND heartbeat_at < ?",
    ).bind(now - QUICK_MATCH_STALE_MS),
    env.DB.prepare(
      "DELETE FROM match_queue WHERE status = 'matched' AND matched_at IS NOT NULL AND matched_at < ?",
    ).bind(now - QUICK_MATCH_MATCHED_TTL_MS),
  ]);
}

async function getQueueRow(env: Env, uid: string): Promise<QueueRow | null> {
  return env.DB.prepare('SELECT * FROM match_queue WHERE uid = ?')
    .bind(uid).first<QueueRow>();
}

async function quickMatchStatus(env: Env, uid: string) {
  const row = await getQueueRow(env, uid);
  const now = Date.now();
  if (!row) return { status: 'none' as const, serverNow: now };
  const gameType = row.game_type as GameType;
  const needed = quickMatchNeeded(gameType);
  const base = {
    gameType,
    matchMode: row.match_mode === 'ranked' ? 'ranked' as const : 'casual' as const,
    needed,
    enqueuedAt: row.enqueued_at,
    serverNow: now,
  };
  if (row.status === 'matched' && row.room_id) {
    // Opponent names + ratings for the brief "matched!" display,
    // read from the room the match created.
    let players: Array<Record<string, unknown>> = [];
    const room = await getRoom(env, row.room_id);
    const state = room ? parseState(room) : null;
    if (state) {
      players = COLORS
        .map((c) => state.players[c])
        .filter((p): p is Player => p !== null)
        .map((p) => ({
          uid: p.id,
          name: p.name,
          color: p.color,
          rating: typeof p.rating === 'number' ? p.rating : RATING_START,
          photoURL: p.photoURL ?? '',
          isYou: p.id === uid,
        }));
    }
    return {
      ...base,
      status: 'matched' as const,
      roomId: row.room_id,
      color: row.color,
      players,
    };
  }
  const countRow = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM match_queue WHERE status = 'waiting' AND game_type = ? AND match_mode = ?",
  ).bind(row.game_type, row.match_mode).first<{ n: number }>();
  return {
    ...base,
    status: 'waiting' as const,
    queued: countRow?.n ?? 1,
  };
}

/**
 * Try to form a match for this user. Only the earliest `needed`
 * waiting rows for the same (game, mode) form a group, and only a
 * member of that group triggers it — FIFO, nobody jumps the line,
 * and concurrent triggers select the identical group.
 */
async function tryQuickMatch(env: Env, uid: string): Promise<void> {
  const me = await getQueueRow(env, uid);
  if (!me || me.status !== 'waiting') return;
  const gameType = me.game_type as GameType;
  const needed = quickMatchNeeded(gameType);
  const { results } = await env.DB.prepare(
    `SELECT * FROM match_queue
      WHERE status = 'waiting' AND game_type = ? AND match_mode = ?
      ORDER BY enqueued_at ASC, uid ASC LIMIT ?`,
  ).bind(me.game_type, me.match_mode, needed).all<QueueRow>();
  const group = results ?? [];
  if (group.length < needed) return;
  if (!group.some((r) => r.uid === uid)) return;

  const uids = group.map((r) => r.uid);
  const { results: userRows } = await env.DB.prepare(
    `SELECT uid, username, exp, games_played FROM users WHERE uid IN (${uids.map(() => '?').join(',')})`,
  ).bind(...uids).all<{ uid: string; username: string; exp: number; games_played: number }>();
  const usersByUid = new Map((userRows ?? []).map((u) => [u.uid, u]));
  if (uids.some((id) => !usersByUid.has(id))) return; // account gone; sweep handles it
  const ratings = await getGameRatings(env, uids, gameType);
  const matchMode: MatchMode = me.match_mode === 'ranked' ? 'ranked' : 'casual';

  // Build the room exactly like create (host = earliest queued,
  // red) + join (canonical colors) + start, entry fee 0.
  const roomId = await generateRoomId(env);
  const host = group[0];
  const hostUser = usersByUid.get(host.uid)!;
  const hostProfile = parseQueueProfile(host.profile_json);
  const state = buildInitialState(
    roomId, host.uid, hostUser.username, hostUser.games_played, hostUser.exp,
    gameType, 0,
    {
      roomName: `${GAME_LABELS[gameType]} quick match`,
      hostColor: 'red',
      diceSkin: hostProfile.diceSkin,
      coinSkin: hostProfile.coinSkin,
      countryFlag: hostProfile.countryFlag,
      countryName: hostProfile.countryName,
      photoURL: hostProfile.photoURL,
      hostRating: ratings.get(host.uid) ?? RATING_START,
      matchMode,
    },
  );
  const players = { ...state.players };
  const tokens = { ...state.tokens };
  group.slice(1).forEach((row, i) => {
    const color = COLORS[i + 1];
    const u = usersByUid.get(row.uid)!;
    const profile = parseQueueProfile(row.profile_json);
    players[color] = {
      id: row.uid,
      name: u.username,
      color,
      isHost: false,
      gamesPlayed: u.games_played,
      diceSkin: profile.diceSkin ?? 'classic',
      coinSkin: profile.coinSkin ?? 'classic',
      hasKilled: false,
      photoURL: profile.photoURL ?? '',
      exp: u.exp,
      countryFlag: profile.countryFlag ?? '',
      countryName: profile.countryName ?? '',
      rating: ratings.get(row.uid) ?? RATING_START,
      feePaid: true,
    };
    tokens[color] = gameType === 'snakes' ? [-1, -1, -1, -1] : [-1, -1, -1, -1];
  });
  state.players = players;
  state.tokens = tokens;
  state.feePoolCount = needed;
  const started = buildStartState(state, activeColors(state)[0] ?? 'red');
  for (const c of COLORS) {
    const p = started.players[c];
    if (p) p.feePaid = true;
  }
  started.feePoolCount = needed;
  started.lastAction = `Quick match found! The ${GAME_LABELS[gameType]} game has started!`;

  const now = Date.now();
  // Room first (nobody knows its code yet), then claim the group in
  // one atomic UPDATE. If the claim does not take every member —
  // someone cancelled or another trigger claimed first — revert any
  // partial claim and delete the room; the next poll retries.
  await env.DB.prepare(
    'INSERT INTO rooms (id, game_type, status, host_uid, state_json, turn, entry_fee, winner_uid, rewards_processed, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, 0, 0, ?)',
  ).bind(roomId, gameType, 'playing', host.uid, JSON.stringify(started), started.turn, now).run();
  const colorCase = group
    .map((r, i) => `WHEN ? THEN '${COLORS[i]}'`)
    .join(' ');
  const claim = await env.DB.prepare(
    `UPDATE match_queue
        SET status = 'matched', room_id = ?, matched_at = ?,
            color = CASE uid ${colorCase} END
      WHERE status = 'waiting' AND uid IN (${uids.map(() => '?').join(',')})`,
  ).bind(roomId, now, ...uids, ...uids).run();
  const claimed = (claim.meta as unknown as { changes?: number } | undefined)?.changes ?? 0;
  if (claimed !== needed) {
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE match_queue SET status = 'waiting', room_id = NULL, color = NULL, matched_at = NULL WHERE room_id = ? AND status = 'matched'",
      ).bind(roomId),
      env.DB.prepare('DELETE FROM rooms WHERE id = ?').bind(roomId),
    ]);
  }
}

export async function handleQuickMatchEnqueue(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed.res;
  const body = parsed.body;
  const gameType = body.game_type ?? body.gameType;
  if (typeof gameType !== 'string' || !GAME_TYPES.includes(gameType as GameType)) {
    return err('game_type must be one of the 18 games', 400);
  }
  const matchModeRaw = body.matchMode ?? body.match_mode ?? 'casual';
  if (typeof matchModeRaw !== 'string' || !(MATCH_MODES as string[]).includes(matchModeRaw)) {
    return err("matchMode must be 'casual' or 'ranked'", 400);
  }
  const matchMode = matchModeRaw as MatchMode;
  const profileRaw = (typeof body.profile === 'object' && body.profile !== null)
    ? body.profile as Record<string, unknown> : {};
  const profile = parseQueueProfile(JSON.stringify(profileRaw));

  const now = Date.now();
  await sweepQuickMatchQueue(env, now);
  const existing = await getQueueRow(env, user.uid);
  if (existing?.status === 'matched' && existing.room_id) {
    // A previous match is still unacknowledged. If that room is
    // done (or gone) the receipt is stale and a fresh search may
    // start; while it is live, hand the match back instead of
    // queueing the same user into a second game.
    const room = await getRoom(env, existing.room_id);
    if (room && room.status !== 'finished') {
      return json(await quickMatchStatus(env, user.uid));
    }
    await env.DB.prepare('DELETE FROM match_queue WHERE uid = ?').bind(user.uid).run();
  }
  if (existing?.status === 'waiting'
    && existing.game_type === gameType && existing.match_mode === matchMode) {
    // Same search again (double tap / second tab): keep the place
    // in line, just refresh heartbeat + profile.
    await env.DB.prepare(
      'UPDATE match_queue SET heartbeat_at = ?, profile_json = ? WHERE uid = ?',
    ).bind(now, JSON.stringify(profile), user.uid).run();
  } else {
    // New search, or switching game/mode: one row per user, the
    // clock restarts for the new condition.
    await env.DB.prepare(
      `INSERT INTO match_queue (uid, game_type, match_mode, status, room_id, color, profile_json, enqueued_at, heartbeat_at, matched_at)
       VALUES (?, ?, ?, 'waiting', NULL, NULL, ?, ?, ?, NULL)
       ON CONFLICT(uid) DO UPDATE SET
         game_type = excluded.game_type, match_mode = excluded.match_mode,
         status = 'waiting', room_id = NULL, color = NULL,
         profile_json = excluded.profile_json,
         enqueued_at = excluded.enqueued_at, heartbeat_at = excluded.heartbeat_at,
         matched_at = NULL`,
    ).bind(user.uid, gameType, matchMode, JSON.stringify(profile), now, now).run();
  }
  await tryQuickMatch(env, user.uid);
  return json(await quickMatchStatus(env, user.uid));
}

export async function handleQuickMatchPoll(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  const now = Date.now();
  await env.DB.prepare(
    "UPDATE match_queue SET heartbeat_at = ? WHERE uid = ? AND status = 'waiting'",
  ).bind(now, user.uid).run();
  await sweepQuickMatchQueue(env, now);
  await tryQuickMatch(env, user.uid);
  return json(await quickMatchStatus(env, user.uid));
}

export async function handleQuickMatchCancel(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  await env.DB.prepare(
    "DELETE FROM match_queue WHERE uid = ? AND status = 'waiting'",
  ).bind(user.uid).run();
  // If the match formed first, the status says so and the client
  // goes to the room instead of cancelling.
  return json(await quickMatchStatus(env, user.uid));
}

export async function handleQuickMatchAck(env: Env, req: Request): Promise<Response> {
  const user = await getSessionUser(env, req);
  if (!user) return err('unauthorized', 401);
  await env.DB.prepare(
    "DELETE FROM match_queue WHERE uid = ? AND status = 'matched'",
  ).bind(user.uid).run();
  return json({ ok: true });
}
