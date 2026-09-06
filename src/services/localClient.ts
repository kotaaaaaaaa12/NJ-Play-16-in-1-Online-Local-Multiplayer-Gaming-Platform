import { safeStorage } from "./storage";

export interface DocRef {
  type: string;
  id: string;
  path: string;
  parent?: DocRef;
}

export interface CollectionRef {
  type: string;
  path: string;
  parent?: DocRef;
}

// In-memory local caches
const roomCache = new Map<string, any>();
const userCache = new Map<string, any>();
const chatCache = new Map<string, any[]>();

// WebSocket management
let ws: WebSocket | null = null;
let wsSubscribedRoom: string | null = null;
const roomListeners = new Map<string, Set<(docSnap: any) => void>>();
const chatListeners = new Map<string, Set<(snap: any) => void>>();

function getWsUrl(): string {
  if (typeof window === "undefined") return "ws://localhost:3000/ws";
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

export function initWebSocket() {
  if (typeof window === "undefined") return;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return;
  }

  try {
    const uid = safeStorage.getItem("ludo_custom_auth_uid") || "guest";
    ws = new WebSocket(`${getWsUrl()}?uid=${encodeURIComponent(uid)}`);

    ws.onopen = () => {
      if (wsSubscribedRoom) {
        ws?.send(JSON.stringify({ type: "join_room", roomId: wsSubscribedRoom }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "room_state" && msg.roomId && msg.state) {
          const upper = msg.roomId.toUpperCase().trim();
          roomCache.set(upper, msg.state);
          const listeners = roomListeners.get(upper);
          if (listeners) {
            const snap = {
              id: upper,
              exists: () => true,
              data: () => ({ ...msg.state }),
            };
            listeners.forEach((fn) => fn(snap));
          }
        } else if (msg.type === "quick_chat" && msg.roomId && msg.quickChat) {
          const upper = msg.roomId.toUpperCase().trim();
          const existing = roomCache.get(upper) || {};
          const updated = { ...existing, quickChat: msg.quickChat, updatedAt: Date.now() };
          roomCache.set(upper, updated);
          const listeners = roomListeners.get(upper);
          if (listeners) {
            const snap = {
              id: upper,
              exists: () => true,
              data: () => ({ ...updated }),
            };
            listeners.forEach((fn) => fn(snap));
          }
        } else if (msg.type === "chat_message" && msg.roomId && msg.chat) {
          const upper = msg.roomId.toUpperCase().trim();
          const list = chatCache.get(upper) || [];
          if (!list.some((c) => c.id === msg.chat.id)) {
            list.push(msg.chat);
            chatCache.set(upper, list);
          }
          const listeners = chatListeners.get(upper);
          if (listeners) {
            const docs = list.map((c) => ({
              id: c.id,
              data: () => ({ ...c }),
            }));
            const snap = { docs, empty: docs.length === 0, size: docs.length };
            listeners.forEach((fn) => fn(snap));
          }
        } else if (msg.type === "notification" && msg.notification) {
          window.dispatchEvent(new CustomEvent("realtime_notification", { detail: msg.notification }));
        }
      } catch (err) {
        console.error("Local WebSocket message parse error:", err);
      }
    };

    ws.onclose = () => {
      setTimeout(() => initWebSocket(), 2500);
    };

    ws.onerror = (e) => {
      console.warn("Local WebSocket error:", e);
    };
  } catch (err) {
    console.error("Local initWebSocket error:", err);
  }
}

export function sendWsMessage(payload: any) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

// Auto-initialize socket in browser
if (typeof window !== "undefined") {
  initWebSocket();
}

// Firestore Primitives Adaptor
export function doc(_db: any, ...pathSegments: string[]): DocRef {
  const fullPath = pathSegments.join("/");
  const type = pathSegments[0];
  const id = pathSegments[pathSegments.length - 1];
  return { type, id, path: fullPath };
}

export function collection(_db: any, ...pathSegments: string[]): CollectionRef {
  const fullPath = pathSegments.join("/");
  const type = pathSegments[0];
  return { type, path: fullPath };
}

export async function getDoc(ref: DocRef): Promise<any> {
  const { type, id } = ref;
  const upperId = id ? id.toUpperCase().trim() : "";

  if (type === "rooms") {
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(upperId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.room) {
          roomCache.set(upperId, data.room);
          return {
            id: upperId,
            exists: () => true,
            data: () => ({ ...data.room }),
          };
        }
      }
    } catch (e) {}

    if (roomCache.has(upperId)) {
      const cached = roomCache.get(upperId);
      return {
        id: upperId,
        exists: () => !!cached,
        data: () => (cached ? { ...cached } : undefined),
      };
    }

    return {
      id: upperId,
      exists: () => false,
      data: () => undefined,
    };
  }

  if (type === "users") {
    // Check if it's private info: users/:uid/private/info
    if (ref.path.includes("/private/info")) {
      const uid = ref.path.split("/")[1];
      try {
        const res = await fetch(`/api/auth/profile/${encodeURIComponent(uid)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.profile) {
            return {
              id: "info",
              exists: () => true,
              data: () => ({ email: data.profile.email, savedPassword: data.profile.savedPassword }),
            };
          }
        }
      } catch (e) {}
      return { id: "info", exists: () => false, data: () => undefined };
    }

    if (userCache.has(id)) {
      const cached = userCache.get(id);
      return {
        id,
        exists: () => !!cached,
        data: () => (cached ? { ...cached } : undefined),
      };
    }
    try {
      const res = await fetch(`/api/auth/profile/${encodeURIComponent(id)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.profile) {
          userCache.set(id, data.profile);
          return {
            id,
            exists: () => true,
            data: () => ({ ...data.profile }),
          };
        }
      }
    } catch (e) {}
    return { id, exists: () => false, data: () => undefined };
  }

  if (type === "system") {
    try {
      const res = await fetch(`/api/admin/global-settings`);
      if (res.ok) {
        const data = await res.json();
        return {
          id: "global_settings",
          exists: () => true,
          data: () => data.settings || { storePricingTarget: 1, pageTheme: "dark" },
        };
      }
    } catch (e) {}
    return { id: "global_settings", exists: () => true, data: () => ({ storePricingTarget: 1, pageTheme: "dark" }) };
  }

  return { id, exists: () => false, data: () => undefined };
}

export async function setDoc(ref: DocRef, data: any, options?: { merge?: boolean }): Promise<void> {
  const { type, id } = ref;
  const upperId = id ? id.toUpperCase().trim() : "";

  if (type === "rooms") {
    const existing = roomCache.get(upperId) || {};
    const state = options?.merge ? { ...existing, ...data } : { ...data };
    roomCache.set(upperId, state);

    sendWsMessage({ type: "sync_room", roomId: upperId, state });

    await fetch("/api/rooms/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state }),
    });
    return;
  }

  if (type === "users") {
    const existing = userCache.get(id) || {};
    const profile = options?.merge ? { ...existing, ...data } : { ...data };
    userCache.set(id, profile);

    await fetch(`/api/auth/profile/${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return;
  }

  if (type === "rooms_histories") {
    await fetch("/api/matches/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return;
  }
}

function applyDotUpdates(target: any, updates: any): any {
  const result = { ...target };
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
  return result;
}

export async function updateDoc(ref: DocRef, updates: any): Promise<void> {
  const { type, id } = ref;
  const upperId = id ? id.toUpperCase().trim() : "";

  if (type === "rooms") {
    const existing = roomCache.get(upperId) || {};
    const updated = applyDotUpdates(existing, { ...updates, updatedAt: Date.now() });
    roomCache.set(upperId, updated);

    sendWsMessage({ type: "sync_room", roomId: upperId, state: updated });

    await fetch("/api/rooms/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: upperId, updates }),
    });
    return;
  }

  if (type === "users") {
    const existing = userCache.get(id) || {};
    const updated = { ...existing, ...updates, updatedAt: Date.now() };
    userCache.set(id, updated);

    await fetch(`/api/auth/profile/${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    return;
  }
}

export async function deleteDoc(ref: DocRef): Promise<void> {
  const { type, id } = ref;
  const upperId = id ? id.toUpperCase().trim() : "";

  if (type === "rooms") {
    roomCache.delete(upperId);
    await fetch(`/api/rooms/${encodeURIComponent(upperId)}`, { method: "DELETE" });
    return;
  }

  if (type === "users") {
    userCache.delete(id);
    await fetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" });
    return;
  }
}

export async function getDocs(colRef: any): Promise<any> {
  const type = typeof colRef === "object" && colRef.type ? colRef.type : "rooms";

  if (type === "rooms") {
    try {
      const res = await fetch("/api/admin/rooms");
      if (res.ok) {
        const data = await res.json();
        const docs = (data.rooms || []).map((r: any) => ({
          id: r.roomId || r.id,
          data: () => ({ ...r }),
        }));
        return { docs, empty: docs.length === 0, size: docs.length };
      }
    } catch (e) {}
    return { docs: [], empty: true, size: 0 };
  }

  if (type === "users") {
    try {
      const res = await fetch("/api/users?limit=200");
      if (res.ok) {
        const data = await res.json();
        const docs = (data.users || []).map((u: any) => ({
          id: u.uid,
          data: () => ({ ...u }),
        }));
        return { docs, empty: docs.length === 0, size: docs.length };
      }
    } catch (e) {}
    return { docs: [], empty: true, size: 0 };
  }

  if (type === "rooms_histories") {
    try {
      const res = await fetch("/api/matches/recent");
      if (res.ok) {
        const data = await res.json();
        const docs = (data.matches || []).map((m: any) => ({
          id: m.id,
          data: () => ({ ...m }),
        }));
        return { docs, empty: docs.length === 0, size: docs.length };
      }
    } catch (e) {}
    return { docs: [], empty: true, size: 0 };
  }

  return { docs: [], empty: true, size: 0 };
}

export async function addDoc(colRef: CollectionRef, data: any): Promise<any> {
  if (colRef.path.includes("chats")) {
    const parts = colRef.path.split("/");
    const roomId = parts[1] ? parts[1].toUpperCase().trim() : "";
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/chats`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      const resData = await res.json();
      return { id: resData.chat.id };
    }
  }
  return { id: "doc_" + Date.now() };
}

export function onSnapshot(target: any, onNext: (snap: any) => void, onError?: (err: any) => void): () => void {
  initWebSocket();

  const isCol = !target.id;
  const type = target.type;
  const path = target.path || "";

  if (type === "rooms" && !isCol) {
    const roomId = target.id.toUpperCase().trim();
    wsSubscribedRoom = roomId;

    if (!roomListeners.has(roomId)) {
      roomListeners.set(roomId, new Set());
    }
    roomListeners.get(roomId)!.add(onNext);

    sendWsMessage({ type: "join_room", roomId });

    // Initial fetch
    getDoc(target)
      .then((snap) => {
        if (snap.exists()) onNext(snap);
      })
      .catch((err) => onError && onError(err));

    // Polling fallback
    const interval = setInterval(async () => {
      try {
        const snap = await getDoc(target);
        if (snap.exists()) onNext(snap);
      } catch (e) {}
    }, 2500);

    return () => {
      clearInterval(interval);
      roomListeners.get(roomId)?.delete(onNext);
      sendWsMessage({ type: "leave_room", roomId });
    };
  }

  if (path.includes("chats")) {
    const parts = path.split("/");
    const roomId = parts[1] ? parts[1].toUpperCase().trim() : "";

    if (!chatListeners.has(roomId)) {
      chatListeners.set(roomId, new Set());
    }
    chatListeners.get(roomId)!.add(onNext);

    const fetchChats = async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/chats`);
        if (res.ok) {
          const data = await res.json();
          chatCache.set(roomId, data.chats || []);
          const docs = (data.chats || []).map((c: any) => ({
            id: c.id,
            data: () => ({ ...c }),
          }));
          onNext({ docs, empty: docs.length === 0, size: docs.length });
        }
      } catch (e) {}
    };

    fetchChats();
    const interval = setInterval(fetchChats, 3000);

    return () => {
      clearInterval(interval);
      chatListeners.get(roomId)?.delete(onNext);
    };
  }

  // Generic fallback
  return () => {};
}

export async function runTransaction(_db: any, updateFunction: (transaction: any) => Promise<any>): Promise<any> {
  const transaction = {
    get: async (ref: DocRef) => getDoc(ref),
    set: (ref: DocRef, data: any) => setDoc(ref, data),
    update: (ref: DocRef, data: any) => updateDoc(ref, data),
    delete: (ref: DocRef) => deleteDoc(ref),
  };
  return updateFunction(transaction);
}

export function query(col: any, ..._queryOps: any[]): any {
  return col;
}

export function where(_field: string, _op: string, _value: any): any {
  return {};
}

export function orderBy(_field: string, _dir?: string): any {
  return {};
}

export function limit(_num: number): any {
  return {};
}

export function serverTimestamp() {
  return new Date().toISOString();
}

export function deleteField() {
  return undefined;
}

export function arrayUnion(...elements: any[]) {
  return elements;
}

export function arrayRemove(...elements: any[]) {
  return elements;
}
