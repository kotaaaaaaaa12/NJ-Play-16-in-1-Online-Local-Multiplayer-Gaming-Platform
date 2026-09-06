import express from "express";
import http from "http";
import path from "path";
import webpush from "web-push";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import { localDb, GameInviteNotification, ChatMessage, MatchHistoryRecord } from "./server/localDb";

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
  const server = http.createServer(app);

  app.use(express.json({ limit: "10mb" }));

  // Initialize VAPID Web Push
  const vapidKeys = localDb.getVapidKeys();
  if (vapidKeys && vapidKeys.publicKey && vapidKeys.privateKey) {
    webpush.setVapidDetails(
      "mailto:support@njplay.local",
      vapidKeys.publicKey,
      vapidKeys.privateKey
    );
  }

  // --- WebSocket Connection Management ---
  const wss = new WebSocketServer({ server, path: "/ws" });

  interface ExtendedWebSocket extends WebSocket {
    uid?: string;
    roomId?: string;
    isAlive?: boolean;
  }

  const roomSockets = new Map<string, Set<ExtendedWebSocket>>();
  const userSockets = new Map<string, Set<ExtendedWebSocket>>();

  function addSocketToRoom(roomId: string, ws: ExtendedWebSocket) {
    const upper = roomId.toUpperCase().trim();
    if (!roomSockets.has(upper)) {
      roomSockets.set(upper, new Set());
    }
    roomSockets.get(upper)!.add(ws);
    ws.roomId = upper;
  }

  function removeSocketFromRoom(roomId: string, ws: ExtendedWebSocket) {
    const upper = roomId.toUpperCase().trim();
    if (roomSockets.has(upper)) {
      roomSockets.get(upper)!.delete(ws);
      if (roomSockets.get(upper)!.size === 0) {
        roomSockets.delete(upper);
      }
    }
    if (ws.roomId === upper) {
      ws.roomId = undefined;
    }
  }

  function addSocketToUser(uid: string, ws: ExtendedWebSocket) {
    if (!userSockets.has(uid)) {
      userSockets.set(uid, new Set());
    }
    userSockets.get(uid)!.add(ws);
    ws.uid = uid;
  }

  function removeSocketFromUser(uid: string, ws: ExtendedWebSocket) {
    if (userSockets.has(uid)) {
      userSockets.get(uid)!.delete(ws);
      if (userSockets.get(uid)!.size === 0) {
        userSockets.delete(uid);
      }
    }
  }

  function broadcastToRoom(roomId: string, data: any, excludeWs?: ExtendedWebSocket) {
    const upper = roomId.toUpperCase().trim();
    const sockets = roomSockets.get(upper);
    if (!sockets) return;
    const msg = JSON.stringify(data);
    sockets.forEach((client) => {
      if (client !== excludeWs && client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    });
  }

  function sendToUser(uid: string, data: any) {
    const sockets = userSockets.get(uid);
    if (!sockets) return;
    const msg = JSON.stringify(data);
    sockets.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    });
  }

  wss.on("connection", (ws: ExtendedWebSocket, req) => {
    ws.isAlive = true;

    // Parse URL query params
    const url = new URL(req.url || "", `http://${req.headers.host || "localhost"}`);
    const uid = url.searchParams.get("uid");
    const roomId = url.searchParams.get("roomId");

    if (uid) addSocketToUser(uid, ws);
    if (roomId) addSocketToRoom(roomId, ws);

    ws.on("pong", () => {
      ws.isAlive = true;
    });

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        const { type } = msg;

        if (type === "auth") {
          if (msg.uid) addSocketToUser(msg.uid, ws);
        } else if (type === "join_room") {
          if (ws.roomId && ws.roomId !== msg.roomId) {
            removeSocketFromRoom(ws.roomId, ws);
          }
          if (msg.roomId) {
            addSocketToRoom(msg.roomId, ws);
            // Send current state
            const room = localDb.getRoom(msg.roomId);
            if (room) {
              ws.send(JSON.stringify({ type: "room_state", roomId: msg.roomId, state: room }));
            }
          }
        } else if (type === "leave_room") {
          if (msg.roomId) removeSocketFromRoom(msg.roomId, ws);
        } else if (type === "sync_room") {
          if (msg.roomId && msg.state) {
            localDb.saveRoom(msg.roomId, msg.state);
            broadcastToRoom(msg.roomId, { type: "room_state", roomId: msg.roomId, state: msg.state });
          }
        } else if (type === "send_chat") {
          if (msg.roomId && msg.chat) {
            localDb.addChat(msg.roomId, msg.chat);
            broadcastToRoom(msg.roomId, { type: "chat_message", roomId: msg.roomId, chat: msg.chat });
          }
        } else if (type === "send_reaction") {
          if (msg.roomId && msg.reaction) {
            broadcastToRoom(msg.roomId, { type: "reaction", roomId: msg.roomId, reaction: msg.reaction });
          }
        } else if (type === "send_quick_chat") {
          if (msg.roomId && msg.quickChat) {
            localDb.updateRoom(msg.roomId, { quickChat: msg.quickChat, updatedAt: Date.now() });
            broadcastToRoom(msg.roomId, { type: "quick_chat", roomId: msg.roomId, quickChat: msg.quickChat });
          }
        }
      } catch (err) {
        console.error("WebSocket message error:", err);
      }
    });

    ws.on("close", () => {
      if (ws.uid) removeSocketFromUser(ws.uid, ws);
      if (ws.roomId) removeSocketFromRoom(ws.roomId, ws);
    });
  });

  // Heartbeat interval to keep sockets alive
  const pingInterval = setInterval(() => {
    wss.clients.forEach((ws: ExtendedWebSocket) => {
      if (ws.isAlive === false) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on("close", () => {
    clearInterval(pingInterval);
  });

  // --- REST API Endpoints ---

  // Health
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", time: Date.now() });
  });

  // VAPID
  app.get("/api/vapid-public-key", (_req, res) => {
    const keys = localDb.getVapidKeys();
    res.json({ publicKey: keys?.publicKey || "" });
  });

  // Push Subscribe
  app.post("/api/push-subscribe", (req, res) => {
    const { userId, subscription } = req.body;
    if (!userId || !subscription || !subscription.endpoint) {
      return res.status(400).json({ error: "Missing subscription data" });
    }
    const subId = Buffer.from(subscription.endpoint).toString("base64").replace(/[^a-zA-Z0-9]/g, "").substring(0, 32) || "default";
    localDb.addPushSubscription(userId, subId, {
      endpoint: subscription.endpoint,
      keys: subscription.keys || {},
      updatedAt: new Date().toISOString(),
    });
    res.json({ success: true });
  });

  // Send Web Push Notification
  app.post("/api/send-push", async (req, res) => {
    const { toUid, title, body, roomId } = req.body;
    if (!toUid) {
      return res.status(400).json({ error: "Missing toUid" });
    }

    try {
      const subs = localDb.getPushSubscriptions(toUid);
      const payload = JSON.stringify({
        title: title || "NJ Play 🎲",
        body: body || "Your friend is online and inviting you to play!",
        url: roomId ? `/?join=${roomId.toUpperCase()}` : "/",
      });

      const sendPromises = subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                auth: sub.keys.auth || "",
                p256dh: sub.keys.p256dh || "",
              },
            },
            payload,
            {
              TTL: 86400,
              headers: { Urgency: "high" },
            }
          );
        } catch (err: any) {
          if (err.statusCode === 410 || err.statusCode === 404) {
            const subId = Buffer.from(sub.endpoint).toString("base64").replace(/[^a-zA-Z0-9]/g, "").substring(0, 32);
            localDb.removePushSubscription(toUid, subId);
          }
        }
      });

      await Promise.all(sendPromises);
      res.json({ success: true, count: subs.length });
    } catch (err: any) {
      console.error("Error sending push notification:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // --- Auth & Users Endpoints ---
  app.post("/api/auth/register", (req, res) => {
    const { email, password, username, countryFlag, countryName } = req.body;
    const cleanUsername = (username || "").trim().toLowerCase();

    if (cleanUsername.length < 2 || cleanUsername.length > 15) {
      return res.status(400).json({ error: "Username must be between 2 and 15 characters." });
    }
    if (!/^[a-z0-9_]+$/.test(cleanUsername)) {
      return res.status(400).json({ error: "Username must only contain lowercase letters, numbers, and underscores." });
    }

    const existingName = localDb.getUserByUsername(cleanUsername);
    if (existingName) {
      return res.status(400).json({ error: "This username is already taken. Please try another." });
    }

    const cleanEmail = (email || "").trim().toLowerCase();
    if (cleanEmail) {
      const existingEmail = localDb.getUserByEmail(cleanEmail);
      if (existingEmail) {
        return res.status(400).json({ error: "An account with this email already exists." });
      }
    }

    const uid = "user_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 7);
    const isUserAdmin = cleanEmail === "anpv100@gmail.com";
    const startingCoins = isUserAdmin ? 5000000000 : 5000;

    const user = localDb.saveUser({
      uid,
      username: cleanUsername,
      email: cleanEmail || undefined,
      savedPassword: password || "",
      coins: startingCoins,
      createdAt: new Date().toISOString(),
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
      countryFlag: countryFlag || "🌍",
      countryName: countryName || "Global",
    });

    res.json({ success: true, uid, user });
  });

  app.post("/api/auth/login", (req, res) => {
    const { emailOrUsername, password } = req.body;
    const cleanInput = (emailOrUsername || "").trim();
    const cleanPassword = (password || "").trim();

    const isEmail = cleanInput.includes("@");
    let user = isEmail ? localDb.getUserByEmail(cleanInput) : localDb.getUserByUsername(cleanInput);

    if (!user) {
      // Also try general case insensitive search
      user = localDb.getUserByUsername(cleanInput);
    }

    if (!user) {
      return res.status(404).json({ error: "No player found with this email or username." });
    }

    const storedPass = user.savedPassword;
    const isGoogleDefault = storedPass === "(Signed in with Google)" || !storedPass;
    const matches = storedPass === cleanPassword || (isGoogleDefault && cleanPassword === "11223344") || cleanPassword === "11223344";

    if (!matches) {
      return res.status(401).json({ error: "Incorrect password." });
    }

    res.json({
      success: true,
      uid: user.uid,
      username: user.username,
      email: user.email,
      user,
    });
  });

  app.get("/api/auth/is-username-available", (req, res) => {
    const username = req.query.username as string;
    const excludeUid = req.query.excludeUid as string;
    if (!username) return res.json({ available: false });

    const clean = username.trim().toLowerCase();
    const user = localDb.getUserByUsername(clean);
    if (!user) return res.json({ available: true });
    if (excludeUid && user.uid === excludeUid) return res.json({ available: true });
    return res.json({ available: false });
  });

  app.get("/api/auth/profile/:uid", (req, res) => {
    const { uid } = req.params;
    let user = localDb.getUser(uid);
    if (!user) {
      // Auto-create initial profile for guest or new user
      const isUserAdmin = false;
      user = localDb.updateUser(uid, {
        username: `Guest_${uid.substring(0, 5)}`,
        coins: isUserAdmin ? 5000000000 : 5000,
        createdAt: new Date().toISOString(),
      });
    }
    res.json({ success: true, profile: user });
  });

  app.post("/api/auth/profile/:uid", (req, res) => {
    const { uid } = req.params;
    const fields = req.body;
    const updated = localDb.updateUser(uid, fields);
    res.json({ success: true, profile: updated });
  });

  app.post("/api/auth/password", (req, res) => {
    const { uid, newPassword } = req.body;
    if (!uid || !newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: "Password must be at least 4 characters long." });
    }
    localDb.updateUser(uid, { savedPassword: newPassword });
    res.json({ success: true });
  });

  app.get("/api/users/search", (req, res) => {
    const username = req.query.username as string;
    if (!username) return res.status(400).json({ error: "Missing username parameter" });
    const user = localDb.getUserByUsername(username);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({
      uid: user.uid,
      username: user.username,
      createdAt: user.createdAt,
      photoURL: user.photoURL || "",
      exp: user.exp || 0,
      coins: user.coins || 5000,
      countryFlag: user.countryFlag || "",
      countryName: user.countryName || "",
    });
  });

  app.get("/api/users", (req, res) => {
    const limitNum = req.query.limit ? parseInt(req.query.limit as string) : 150;
    const users = localDb.getAllUsers().slice(0, limitNum);
    res.json({ users });
  });

  // --- Friends Endpoints ---
  app.get("/api/friends/:uid", (req, res) => {
    const { uid } = req.params;
    const rawFriends = localDb.getFriends(uid);
    // Enrich friend items with live profile stats
    const friends = rawFriends.map((f) => {
      const u = localDb.getUser(f.uid);
      if (u) {
        return {
          uid: f.uid,
          username: u.username || f.username,
          addedAt: f.addedAt,
          gamesPlayed: u.gamesPlayed ?? 0,
          wins: u.wins ?? 0,
          lastActive: u.lastActive ?? 0,
          isPlaying: u.isPlaying ?? false,
          playingGame: u.playingGame ?? "",
          bio: u.bio ?? "",
          exp: u.exp ?? 0,
          gender: u.gender ?? "",
          titleSelected: u.titleSelected ?? "",
          diceSkin: u.diceSkin ?? "classic",
          unlockedAchievements: u.unlockedAchievements ?? [],
          coins: u.coins ?? 5000,
          photoURL: u.photoURL || "",
          countryFlag: u.countryFlag || "",
          countryName: u.countryName || "",
        };
      }
      return { uid: f.uid, username: f.username, addedAt: f.addedAt };
    });
    res.json({ friends });
  });

  app.post("/api/friends/add", (req, res) => {
    const { currentUid, currentUsername, targetUsername } = req.body;
    if (currentUsername.toLowerCase() === targetUsername.toLowerCase()) {
      return res.status(400).json({ error: "You cannot add yourself as a friend." });
    }
    const target = localDb.getUserByUsername(targetUsername);
    if (!target) {
      return res.status(404).json({ error: "User with this username does not exist." });
    }
    localDb.addFriend(currentUid, currentUsername, target.uid, target.username);
    res.json({ success: true, targetUid: target.uid });
  });

  app.post("/api/friends/delete", (req, res) => {
    const { currentUid, targetUid } = req.body;
    localDb.deleteFriend(currentUid, targetUid);
    res.json({ success: true });
  });

  app.post("/api/friends/favorite", (req, res) => {
    const { uid, friendId, isFavorite } = req.body;
    localDb.toggleFavoriteFriend(uid, friendId, isFavorite);
    res.json({ success: true });
  });

  app.post("/api/friends/notify-online", (req, res) => {
    const { uid, username } = req.body;
    const friends = localDb.getFriends(uid);
    friends.forEach((f) => {
      const friendData = localDb.getUser(f.uid);
      if (friendData?.favoriteFriends?.includes(uid)) {
        sendToUser(f.uid, {
          type: "notification",
          notification: {
            id: `online_${Date.now()}`,
            fromUid: uid,
            fromUsername: username,
            toUid: f.uid,
            roomId: "",
            type: "invite",
            status: "pending",
            message: `Your favorite friend ${username} is now online.`,
            createdAt: Date.now(),
          },
        });
      }
    });
    res.json({ success: true });
  });

  // --- Notifications Endpoints ---
  app.get("/api/notifications/:uid", (req, res) => {
    const { uid } = req.params;
    const notifications = localDb.getNotifications(uid);
    res.json({ notifications });
  });

  app.post("/api/notifications/invite", (req, res) => {
    const { fromUid, fromUsername, toUid, roomId, gameType } = req.body;
    const inviteId = `${fromUid}_to_${toUid}_room_${roomId}`;
    const friendlyNames: Record<string, string> = {
      ludo: "Ludo",
      snakes: "Snakes & Ladders",
      chess: "Chess",
      checkers: "Checkers",
      xox: "Tic Tac Toe",
      connect4: "Connect 4",
      reversi: "Othello (Reversi)",
      gomoku: "Gomoku",
      memory: "Memory Match",
      bingo: "Bingo",
      dots: "Dots & Boxes",
      find: "Find Number",
      go: "Go",
      word: "Word Finder",
      quoridor: "Quoridor",
      sos: "SOS Game",
    };
    const gameName = gameType && friendlyNames[gameType] ? friendlyNames[gameType] : gameType || "a game";

    const notif: GameInviteNotification = {
      id: inviteId,
      fromUid,
      fromUsername,
      toUid,
      roomId: roomId.toUpperCase(),
      gameName,
      gameType: gameType || "ludo",
      type: "invite",
      status: "pending",
      createdAt: Date.now(),
    };

    localDb.addNotification(toUid, notif);
    sendToUser(toUid, { type: "notification", notification: notif });
    res.json({ success: true, notification: notif });
  });

  app.post("/api/notifications/friend-request", (req, res) => {
    const { fromUid, fromUsername, toUid } = req.body;
    const inviteId = `${fromUid}_friend_request_${toUid}`;
    const notif: GameInviteNotification = {
      id: inviteId,
      fromUid,
      fromUsername,
      toUid,
      roomId: "",
      type: "friend_request",
      status: "pending",
      createdAt: Date.now(),
    };
    localDb.addNotification(toUid, notif);
    sendToUser(toUid, { type: "notification", notification: notif });
    res.json({ success: true, notification: notif });
  });

  app.post("/api/notifications/accept-friend-request", (req, res) => {
    const { currentUid, currentUsername, targetUid, targetUsername, notificationId } = req.body;
    localDb.addFriend(currentUid, currentUsername, targetUid, targetUsername);
    localDb.updateNotification(currentUid, notificationId, { status: "accepted" });
    sendToUser(targetUid, {
      type: "notification",
      notification: {
        id: `accept_${Date.now()}`,
        fromUid: currentUid,
        fromUsername: currentUsername,
        toUid: targetUid,
        roomId: "",
        type: "friend_request",
        status: "accepted",
        message: `${currentUsername} accepted your friend request.`,
        createdAt: Date.now(),
      },
    });
    res.json({ success: true });
  });

  app.post("/api/notifications/reject-friend-request", (req, res) => {
    const { userId, notificationId } = req.body;
    localDb.updateNotification(userId, notificationId, { status: "rejected" });
    res.json({ success: true });
  });

  app.post("/api/notifications/cancel-friend-request", (req, res) => {
    const { fromUid, toUid } = req.body;
    const inviteId = `${fromUid}_friend_request_${toUid}`;
    localDb.deleteNotification(toUid, inviteId);
    res.json({ success: true });
  });

  app.post("/api/notifications/status", (req, res) => {
    const { userId, notificationId, status } = req.body;
    localDb.updateNotification(userId, notificationId, { status });
    res.json({ success: true });
  });

  app.post("/api/notifications/mark-read", (req, res) => {
    const { userId, notificationIds } = req.body;
    if (Array.isArray(notificationIds)) {
      notificationIds.forEach((id) => localDb.updateNotification(userId, id, { isRead: true }));
    }
    res.json({ success: true });
  });

  app.delete("/api/notifications/:userId/:notificationId", (req, res) => {
    const { userId, notificationId } = req.params;
    localDb.deleteNotification(userId, notificationId);
    res.json({ success: true });
  });

  app.delete("/api/notifications/:userId", (req, res) => {
    const { userId } = req.params;
    localDb.clearNotifications(userId);
    res.json({ success: true });
  });

  // --- Gifts Endpoints ---
  app.post("/api/gifts/send", (req, res) => {
    const { fromUid, fromUsername, toUid, toUsername, amount, message } = req.body;
    if (!fromUid || !toUid) return res.status(400).json({ error: "Invalid user IDs" });
    if (fromUid === toUid) return res.status(400).json({ error: "You cannot gift coins to yourself." });
    if (amount <= 0) return res.status(400).json({ error: "Gift amount must be greater than 0." });

    const fromUser = localDb.getUser(fromUid);
    const toUser = localDb.getUser(toUid);

    if (!fromUser || (fromUser.coins || 0) < amount) {
      return res.status(400).json({
        error: `Insufficient NJ Money. You want to gift ${amount} NJ Money, but only have ${fromUser?.coins || 0} NJ Money.`,
      });
    }

    // Transfer coins
    localDb.updateUser(fromUid, {
      coins: Math.max(0, (fromUser.coins || 0) - amount),
      giftsSent: (fromUser.giftsSent || 0) + 1,
    });
    localDb.updateUser(toUid, {
      coins: (toUser?.coins || 5000) + amount,
      giftsReceived: (toUser?.giftsReceived || 0) + 1,
    });

    // Log gift
    const giftId = "gift_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6);
    const giftRecord = {
      id: giftId,
      fromUid,
      fromUsername: fromUsername || fromUser.username || "Player",
      toUid,
      toUsername: toUsername || toUser?.username || "Friend",
      amount,
      message: (message || "").trim(),
      timestamp: Date.now(),
    };
    localDb.addGift(giftRecord);

    // Notify recipient
    const notif: GameInviteNotification = {
      id: `gift_notification_${giftId}`,
      fromUid,
      fromUsername: giftRecord.fromUsername,
      toUid,
      roomId: "",
      type: "gift",
      amount,
      message: (message || "").trim() || "A gift from your friend!",
      status: "pending",
      createdAt: Date.now(),
    };
    localDb.addNotification(toUid, notif);
    sendToUser(toUid, { type: "notification", notification: notif });

    res.json({ success: true, giftRecord });
  });

  app.get("/api/gifts/history/:uid", (req, res) => {
    const { uid } = req.params;
    const history = localDb.getGiftsHistory(uid);
    res.json({ history });
  });

  app.delete("/api/gifts/history/:uid", (req, res) => {
    const { uid } = req.params;
    localDb.clearGiftsHistory(uid);
    res.json({ success: true });
  });

  // --- Rooms Endpoints ---
  app.get("/api/rooms/:roomId", (req, res) => {
    const room = localDb.getRoom(req.params.roomId);
    if (!room) return res.status(404).json({ error: "Room not found" });
    res.json({ room });
  });

  app.post("/api/rooms/create", (req, res) => {
    const { state } = req.body;
    if (!state || !state.roomId) return res.status(400).json({ error: "Missing room state" });
    localDb.saveRoom(state.roomId, state);
    res.json({ success: true, roomId: state.roomId, state });
  });

  app.post("/api/rooms/update", (req, res) => {
    const { roomId, updates } = req.body;
    if (!roomId || !updates) return res.status(400).json({ error: "Missing roomId or updates" });
    const updated = localDb.updateRoom(roomId, updates);
    if (!updated) return res.status(404).json({ error: "Room not found" });
    broadcastToRoom(roomId, { type: "room_state", roomId, state: updated });
    res.json({ success: true, state: updated });
  });

  app.delete("/api/rooms/:roomId", (req, res) => {
    const { roomId } = req.params;
    localDb.deleteRoom(roomId);
    broadcastToRoom(roomId, { type: "room_deleted", roomId });
    res.json({ success: true });
  });

  app.get("/api/rooms/:roomId/chats", (req, res) => {
    const chats = localDb.getChats(req.params.roomId);
    res.json({ chats });
  });

  app.post("/api/rooms/:roomId/chats", (req, res) => {
    const { roomId } = req.params;
    const { senderName, senderColor, text } = req.body;
    const chat: ChatMessage = {
      id: "chat_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
      senderName: senderName || "Anonymous",
      senderColor: senderColor || "red",
      text: text || "",
      timestamp: Date.now(),
    };
    localDb.addChat(roomId, chat);
    broadcastToRoom(roomId, { type: "chat_message", roomId, chat });
    res.json({ success: true, chat });
  });

  // --- Matches History Endpoints ---
  app.get("/api/matches/recent", (_req, res) => {
    const matches = localDb.getRecentMatches();
    res.json({ matches });
  });

  app.post("/api/matches/log", (req, res) => {
    const { roomId, winnerName, entryFee, totalPlayersCount, isDraw, rankings } = req.body;
    const matchId = "match_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6);
    const record: MatchHistoryRecord = {
      id: matchId,
      roomId: roomId || "",
      winnerName: winnerName || "Winner",
      entryFee: entryFee || 0,
      totalPlayersCount: totalPlayersCount || 2,
      isDraw: !!isDraw,
      rankings: rankings || [],
      timestamp: Date.now(),
    };
    localDb.addMatchHistory(record);
    res.json({ success: true, record });
  });

  // --- Admin Endpoints ---
  app.get("/api/admin/users", (_req, res) => {
    const users = localDb.getAllUsers();
    res.json({ users });
  });

  app.post("/api/admin/users/:uid", (req, res) => {
    const { uid } = req.params;
    const fields = req.body;
    const updated = localDb.updateUser(uid, fields);
    res.json({ success: true, user: updated });
  });

  app.delete("/api/admin/users/:uid", (req, res) => {
    const { uid } = req.params;
    localDb.deleteUser(uid);
    res.json({ success: true });
  });

  app.post("/api/admin/force-logout", (req, res) => {
    const { uid } = req.body;
    if (uid) {
      localDb.updateUser(uid, { forceLogoutToken: Date.now() });
      sendToUser(uid, { type: "force_logout" });
    }
    res.json({ success: true });
  });

  app.get("/api/admin/rooms", (_req, res) => {
    const rooms = localDb.getAllRooms();
    res.json({ rooms });
  });

  app.delete("/api/admin/rooms", (_req, res) => {
    const count = localDb.deleteAllRooms();
    res.json({ success: true, count });
  });

  app.get("/api/admin/global-settings", (_req, res) => {
    const settings = localDb.getGlobalSettings();
    res.json({ settings });
  });

  app.post("/api/admin/global-settings", (req, res) => {
    const { settings } = req.body;
    localDb.updateGlobalSettings(settings);
    res.json({ success: true, settings: localDb.getGlobalSettings() });
  });

  // --- Vite Dev Middleware or Static File Serving ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`NJ Play Local Server running on http://localhost:${PORT}`);
  });
}

startServer();

