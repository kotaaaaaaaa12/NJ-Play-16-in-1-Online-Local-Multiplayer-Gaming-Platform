import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { sendChatMessage, subscribeToChat } from '../../../services/network';
import { getRoomChatMessages } from '../../../services/d1Client';
import type { ChatMessage, Color } from '../../../types';
import { useLanguage } from '../../../lib/i18n';

const COLOR_TEXT: Record<string, string> = {
  red: 'text-rose-400',
  green: 'text-emerald-400',
  yellow: 'text-amber-400',
  blue: 'text-sky-400',
};

interface RoomChatPanelProps {
  roomId: string;
  myName: string;
  myColor: Color | null;
  /** Room players for coloring sender names: [{name, color}]. */
  players: { name: string; color: Color }[];
  open: boolean;
  onClose: () => void;
  onUnreadChange?: (count: number) => void;
}

/**
 * Room chat (v1.2.6). The server API + network poller existed since v1.2
 * but no UI ever called them — this is the first chat surface.
 * Polls every 3s via subscribeToChat while mounted; unread counts messages
 * that arrived while the panel was closed.
 */
export function RoomChatPanel({ roomId, myName, myColor, players, open, onClose, onUnreadChange }: RoomChatPanelProps) {
  const { t } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const lastSeenRef = useRef<number>(Date.now());
  const unreadRef = useRef<number>(0);

  useEffect(() => {
    if (!roomId) return;
    setMessages([]);
    const unsub = subscribeToChat(roomId, 100, (incoming) => {
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const fresh = incoming.filter((m) => !seen.has(m.id));
        if (fresh.length === 0) return prev;
        return [...prev, ...fresh].sort((a, b) => a.timestamp - b.timestamp).slice(-100);
      });
    });
    return unsub;
  }, [roomId]);

  // Track unread while closed; clear when opened.
  useEffect(() => {
    if (open) {
      lastSeenRef.current = Date.now();
      if (unreadRef.current !== 0) {
        unreadRef.current = 0;
        onUnreadChange?.(0);
      }
    }
  }, [open, onUnreadChange]);

  useEffect(() => {
    const n = messages.filter((m) => m.timestamp > lastSeenRef.current && m.senderName !== myName).length;
    if (n !== unreadRef.current) {
      unreadRef.current = n;
      if (!open) onUnreadChange?.(n);
    }
  }, [messages, myName, open, onUnreadChange]);

  // Auto-scroll to the newest message while open.
  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  const colorOf = (senderName: string): string => {
    const p = players.find((pl) => pl.name === senderName);
    return p ? (COLOR_TEXT[p.color] ?? 'text-slate-300') : 'text-slate-300';
  };

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await sendChatMessage(roomId, myName, (myColor ?? 'red') as Color, text);
      setDraft('');
      // Pull the fresh message immediately instead of waiting for the 3s poll.
      try {
        const latest = await getRoomChatMessages(roomId, 0);
        const mapped: ChatMessage[] = (latest ?? []).map((m: any) => ({
          id: m.id,
          senderName: m.senderName ?? '',
          senderColor: 'red' as Color,
          text: m.text ?? '',
          timestamp: m.createdAt ?? 0,
          photoURL: m.senderPhotoURL ?? '',
        }));
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          const fresh = mapped.filter((m) => !seen.has(m.id));
          return fresh.length ? [...prev, ...fresh].sort((a, b) => a.timestamp - b.timestamp).slice(-100) : prev;
        });
      } catch {
        // The poller will pick it up within 3s.
      }
    } finally {
      setSending(false);
    }
  };

  // v1.4.13: lobby-scope on the root div so the room-chat panel
  // follows the active app theme in the game screen too (game root
  // has no lobby-scope).
  return (
    <div
      className={`lobby-scope fixed inset-y-0 right-0 w-full sm:w-[380px] z-[600] bg-slate-950/95 backdrop-blur-xl border-l border-slate-800 shadow-2xl flex flex-col transition-transform duration-300 ${
        open ? 'translate-x-0' : 'translate-x-full pointer-events-none'
      }`}
      aria-hidden={!open}
    >
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-800">
        <MessageSquare className="w-4 h-4 text-indigo-300" />
        <h3 className="text-sm font-black uppercase tracking-wider text-white flex-1">{t.chat_roomTitle}</h3>
        <span className="text-[10px] text-slate-500 font-mono">{roomId}</span>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          title={t.chat_closeChat}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <p className="text-xs text-slate-500 text-center py-8">
            {t.chat_empty}
          </p>
        )}
        {messages.map((m) => {
          const mine = m.senderName === myName;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
              <span className={`text-[10px] font-bold mb-0.5 flex items-center gap-1 ${mine ? 'text-indigo-300' : colorOf(m.senderName)}`}>
                {m.photoURL ? (
                  <img src={m.photoURL} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" referrerPolicy="no-referrer" />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-slate-700 text-slate-300 flex items-center justify-center text-[8px] font-black uppercase shrink-0">
                    {m.senderName?.slice(0, 2)}
                  </span>
                )}
                {mine ? t.chat_you : m.senderName}
                <span className="text-slate-600 font-normal ml-0.5">
                  {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </span>
              <div
                className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm text-white break-words ${
                  mine ? 'bg-indigo-600 rounded-br-sm' : 'bg-slate-800 rounded-bl-sm'
                }`}
              >
                {m.text}
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-slate-800 flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleSend();
          }}
          placeholder={t.chat_placeholder}
          maxLength={500}
          className="flex-1 px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          onClick={() => void handleSend()}
          disabled={!draft.trim() || sending}
          className="p-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-xl transition cursor-pointer active:scale-95"
          title={t.chat_send}
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
