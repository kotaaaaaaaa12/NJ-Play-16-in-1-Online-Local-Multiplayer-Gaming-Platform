import { useGameMoves } from '../hooks/useGameMoves';
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import * as confettiModule from "canvas-confetti";
const confetti = (confettiModule as any).default || confettiModule;
import {
  createRoom,
  joinRoom,
  startGame,
  rollDice,
  passTurn,
  hasPossibleMoves,
  moveToken,
  resetGame,
  subscribeToRoom,
  skipTurn,
  autoMoveToken,
  autoRollAndMove,
  leaveRoom,
  requestColorSwap,
  rejectColorSwap,
  acceptColorSwap,
  sendReaction,
  getNextTurn,
  setAdminForcedValue,
  transferHost,
  kickPlayer,
  makeXoxMove,
  makeChessMove,
  makeConnect4Move,
  makeCheckersMove,
  SNAKES_LADDERS,
  autoPassTurnNonDice,
  getReversiLegalMoves,
  getLudoHasKilled,
} from "../services/network";
import { getChessValidMoves, checkConnect4Win, getChessTurnColor, makeChessMoveFromIndices, isChessGameOver, getChessWinner, getRandomChessMove, getChessEndReason, getChessBoardFromFen } from "../games/Chess/ChessLogic";
import { getShogiBoardFromSfen, SHOGI_INITIAL_SFEN } from "../games/Shogi/ShogiLogic";
import { getCheckersValidMoves, getRandomCheckersMove } from "../games/Checkers/CheckersLogic";
import { isSafeCell, playerPaths, getTokenCoordinate } from "../games/Ludo/LudoLogic";
import {
  getFriendsList,
  sendGameInvite,
  GameInviteNotification,
  getActivePlayerBadge,
  badgeDisplayLabel,
  getFriendlyErrorMessage,
  getPlayerLevel,
  updateUserActiveStatus,
  getMyStickers,
  uploadMySticker,
  deleteMySticker,
  searchGifs,
  type CustomSticker,
  type GifSearchResult,
} from "../services/d1Client";

import React, { Suspense } from 'react';
const Lobbies = React.lazy(() => import("../components/common/Views/Lobbies").then(m => ({ default: m.Lobbies })));
const AnimatedBackground = React.lazy(() => import("../components/common/Layout/AnimatedBackground").then(m => ({ default: m.AnimatedBackground })));
const Board = React.lazy(() => import("../components/common/Core/Board").then(m => ({ default: m.Board })));
const Settings = React.lazy(() => import("../components/common/Features/Settings").then(m => ({ default: m.Settings })));
const ProfileModal = React.lazy(() => import("../components/common/Modals/ProfileModal").then(m => ({ default: m.ProfileModal })));
const GameInfoModal = React.lazy(() => import("../components/common/Modals/GameInfoModal").then(m => ({ default: m.GameInfoModal })));
import { AdminControlsModal } from "../components/common/Admin/AdminControlsModal";
import { QuickChatModal } from "../components/common/Features/QuickChatModal";
import { RoomChatPanel } from "../components/common/Features/RoomChatPanel";
import { LoadingScreen } from "../components/common/Layout/LoadingScreen";

import { safeStorage } from "../services/storage";


import { adminUpdateGlobalSettings, logoutUser } from "../services/d1Client";

import { Dice } from "../components/common/Core/Dice";
import { FlagIcon } from "../components/common/FlagIcon";
import { NjMoneyIcon } from "../components/common/Core/NjMoneyIcon";
import { ShogiPieceIcon } from "../components/common/ShogiPieceIcon";
import { MahjongTileIcon } from "../components/common/MahjongTileIcon";


import { PermissionChecker } from "../components/common/System/PermissionChecker";


import { Color, GameState, Player, type BotDifficulty, BOT_DIFFICULTIES } from "../types";
import { getLevelStyle } from '../utils/gameUtils';
import { useLanguage, formatStr, gameName } from "../lib/i18n";
import type { Translations } from "../lib/i18n";
import {
  playDiceRollSound,
  playMoveSound,
  playHomeSound,
  playCaptureSound,
  resumeAudioContext,
  playStartLaunchSound,
  playStepWalkingSound,
  getVolume,
  setVolume,
  isMuted,
  setMuted,
  playGameStartSound,
  playMyTurnSound,
  playFireworksSound,
  playDrawSound,
  playLobbyMusic,
  stopLobbyMusic,
  getSoundConfig,
  setSoundConfig,
  playHeartbeatSound,
  playTimingSound,
  preloadAllSounds,
  playMenuClickSound,
} from "../services/audio";
import {
  Users,
  Crown,
  RotateCcw,
  Play,
  Flame,
  Copy,
  Check,
  Link,
  LogOut,
  Hash,
  Trophy,
  AlertTriangle,
  UserPlus,
  Bell,
  Gift,
  Volume2,
  VolumeX,
  ArrowLeftRight,
  Settings as SettingsIcon,
  ShieldAlert,
  X,
  Smile,
  MessageSquare,
  Bot,
  HelpCircle,
  Info,
  Clock,
  WifiOff,
  Wifi,
  Swords,
  Dices,
  Worm,
  Flag,
  Circle,
  Brain,
  Pencil,
  Search,
  Type,
  BrickWall,
  Ticket,
  Zap,
  Hourglass,
  Rocket,
  Handshake,
  ArrowRight,
  MessageCircle,
  MoveVertical,
  MoveHorizontal,
  Coins,
  Gamepad2,
  Medal,
  Home,
  Minus,
  Siren,
  Plus,
  Loader2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const CUSTOM_STICKER_MAX_COUNT = 20;
const CUSTOM_STICKER_MAX_BYTES = 2 * 1024 * 1024;
const CUSTOM_STICKER_TYPES = ["image/gif", "image/png", "image/webp"];

// Reaction sticker picker: the player's own uploaded GIF/PNG/WebP
// stickers, plus a GIPHY GIF search tab (online only). The 8
// built-in stickers were removed 2026-12-15 at Kotaro's request.
// Positioning/width are the caller's job (the two call sites anchor
// differently); this renders the panel itself. Custom stickers are
// online-only to manage, but already-loaded ones can still be sent
// in an offline game. GIPHY results are sent by their GIPHY CDN URL
// unchanged and are never saved to my stickers (GIPHY terms forbid
// caching/storing/re-hosting); the Powered By GIPHY credit below is
// part of those terms.
function StickerPicker({
  t,
  customStickers,
  customLoading,
  uploading,
  deletingId,
  error,
  canManageCustom,
  onPick,
  onUpload,
  onDelete,
  onError,
}: {
  t: Translations;
  customStickers: CustomSticker[];
  customLoading: boolean;
  uploading: boolean;
  deletingId: string | null;
  error: string | null;
  canManageCustom: boolean;
  onPick: (stickerId: string, emoji: string, imageUrl?: string) => void;
  onUpload: (file: File) => void;
  onDelete: (id: string) => void;
  onError: (message: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"mine" | "giphy">("mine");
  const [gifQuery, setGifQuery] = useState("");
  const [gifResults, setGifResults] = useState<GifSearchResult[]>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const [gifError, setGifError] = useState<string | null>(null);
  const [gifConfigured, setGifConfigured] = useState<boolean | null>(null);
  const [gifSearched, setGifSearched] = useState(false);
  const [gifHasMore, setGifHasMore] = useState(false);
  const [gifLoadingMore, setGifLoadingMore] = useState(false);
  const [gifLoadMoreError, setGifLoadMoreError] = useState(false);
  const gifRequestRef = useRef(0);
  // Infinite-scroll bookkeeping in refs so the IntersectionObserver
  // callback never acts on stale state. The free GIPHY key allows
  // 100 calls/hour: at most one request in flight, no auto-retry on
  // failure (manual tap only), and no paging past hasMore=false.
  const gifInFlightRef = useRef(false);
  const gifHasMoreRef = useRef(false);
  const gifNextOffsetRef = useRef(0);
  const gifLoadMoreErrorRef = useRef(false);
  const gifConfiguredRef = useRef<boolean | null>(null);
  const gifFetchedQueryRef = useRef<string | null>(null);
  const gifGridRef = useRef<HTMLDivElement>(null);
  const gifSentinelRef = useRef<HTMLDivElement>(null);

  // Debounced search; an empty query shows GIPHY trending. The
  // request counter drops stale responses, and changing the query
  // resets results/paging back to the first page.
  useEffect(() => {
    if (tab !== "giphy") return;
    if (gifConfiguredRef.current === false) return;
    const q = gifQuery.trim();
    // Reopening the tab with the same query keeps already-loaded
    // pages instead of spending another GIPHY call.
    if (gifFetchedQueryRef.current === q) return;
    const requestId = ++gifRequestRef.current;
    gifFetchedQueryRef.current = q;
    gifNextOffsetRef.current = 0;
    gifHasMoreRef.current = false;
    gifLoadMoreErrorRef.current = false;
    setGifResults([]);
    setGifHasMore(false);
    setGifLoadMoreError(false);
    setGifSearched(false);
    setGifError(null);
    setGifLoading(true);
    let started = false;
    const timer = setTimeout(() => {
      started = true;
      gifInFlightRef.current = true;
      searchGifs(q, 0)
        .then((r) => {
          if (gifRequestRef.current !== requestId) return;
          gifConfiguredRef.current = r.configured;
          setGifConfigured(r.configured);
          const seen = new Set<string>();
          setGifResults(r.results.filter((g) => !seen.has(g.id) && seen.add(g.id)));
          gifNextOffsetRef.current = r.nextOffset;
          gifHasMoreRef.current = r.hasMore;
          setGifHasMore(r.hasMore);
          setGifSearched(true);
          setGifError(null);
        })
        .catch(() => {
          if (gifRequestRef.current !== requestId) return;
          gifFetchedQueryRef.current = null;
          setGifResults([]);
          setGifSearched(true);
          setGifError(t.game_gifSearchError);
        })
        .finally(() => {
          if (gifRequestRef.current === requestId) {
            gifInFlightRef.current = false;
            setGifLoading(false);
          }
        });
    }, q ? 400 : 0);
    return () => {
      clearTimeout(timer);
      // Debounce never fired (tab closed / query changed again):
      // don't mark this query as fetched, or reopening the tab
      // would skip the search and sit on a spinner.
      if (!started && gifFetchedQueryRef.current === q) {
        gifFetchedQueryRef.current = null;
        setGifLoading(false);
      }
    };
    // t is read for the error message only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, gifQuery]);

  const loadMoreGifs = () => {
    if (
      gifInFlightRef.current ||
      !gifHasMoreRef.current ||
      gifLoadMoreErrorRef.current ||
      gifConfiguredRef.current !== true
    ) return;
    const q = gifQuery.trim();
    const requestId = gifRequestRef.current;
    gifInFlightRef.current = true;
    setGifLoadingMore(true);
    searchGifs(q, gifNextOffsetRef.current)
      .then((r) => {
        if (gifRequestRef.current !== requestId) return;
        setGifResults((prev) => {
          const seen = new Set(prev.map((g) => g.id));
          return [...prev, ...r.results.filter((g) => !seen.has(g.id) && seen.add(g.id))];
        });
        gifNextOffsetRef.current = r.nextOffset;
        gifHasMoreRef.current = r.hasMore;
        setGifHasMore(r.hasMore);
      })
      .catch(() => {
        if (gifRequestRef.current !== requestId) return;
        // No auto-retry: park paging until the user taps the retry row.
        gifLoadMoreErrorRef.current = true;
        setGifLoadMoreError(true);
      })
      .finally(() => {
        if (gifRequestRef.current === requestId) {
          gifInFlightRef.current = false;
          setGifLoadingMore(false);
        }
      });
  };

  // Load the next page when the sentinel at the grid's bottom
  // scrolls into view (rootMargin prefetches just before the end).
  useEffect(() => {
    if (tab !== "giphy" || !gifHasMore || gifLoadingMore || gifLoadMoreError) return;
    const root = gifGridRef.current;
    const sentinel = gifSentinelRef.current;
    if (!root || !sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMoreGifs();
      },
      { root, rootMargin: "120px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
    // loadMoreGifs reads refs/state fresh each render; re-arming the
    // observer on page/loading changes is what re-triggers it when
    // the sentinel is still visible after a page loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, gifHasMore, gifLoadingMore, gifLoadMoreError, gifResults.length]);

  const tabButtonClass = (active: boolean) =>
    `flex-1 py-1.5 rounded-xl text-[11px] font-black tracking-wide cursor-pointer transition-colors ${
      active ? "bg-indigo-600 text-white" : "bg-slate-800/70 text-slate-300 hover:bg-slate-700/80"
    }`;

  return (
    <div
      className="bg-slate-900/95 rounded-3xl p-3 shadow-[0_10px_40px_rgba(0,0,0,0.8)] border border-slate-700/60 max-h-[min(70dvh,26rem)] overflow-y-auto"
      onClick={(e) => e.stopPropagation()}
    >
      {canManageCustom && (
        <div className="flex gap-1.5 mb-2.5">
          <button type="button" className={tabButtonClass(tab === "mine")} onClick={() => setTab("mine")}>
            {t.game_stickerCustom}
          </button>
          <button type="button" className={tabButtonClass(tab === "giphy")} onClick={() => setTab("giphy")}>
            {t.game_gifSearch}
          </button>
        </div>
      )}

      {tab === "mine" || !canManageCustom ? (
        <>
          <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
            <span className="text-[11px] font-black text-slate-300 tracking-wide">
              {t.game_stickerCustom}
              <span className="ml-1.5 text-slate-500 font-bold">{customStickers.length}/{CUSTOM_STICKER_MAX_COUNT}</span>
            </span>
            {(customLoading || uploading) && (
              <span className="flex items-center gap-1 text-[10px] font-bold text-indigo-300">
                <Loader2 className="w-3 h-3 animate-spin" />
                {uploading ? t.game_stickerUploading : t.game_stickerLoading}
              </span>
            )}
          </div>
          {customStickers.length === 0 && !customLoading && (
            <p className="px-0.5 pb-2 text-[11px] font-bold text-slate-400 leading-snug">
              {canManageCustom ? t.game_stickerEmpty : t.game_stickerEmptyOffline}
            </p>
          )}
          <div className="grid grid-cols-4 gap-2 max-h-[9.5rem] overflow-y-auto pr-0.5">
            {customStickers.map((sticker) => (
              <div key={sticker.id} className="relative aspect-square">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPick("custom", "\u{1F5BC}\uFE0F", sticker.url);
                  }}
                  className="absolute inset-0 rounded-xl bg-slate-800/70 hover:bg-slate-700/80 cursor-pointer overflow-hidden"
                  title={t.game_stickerCustom}
                >
                  <img src={sticker.url} alt={t.game_stickerCustom} className="absolute inset-0 w-full h-full object-contain" referrerPolicy="no-referrer" />
                </button>
                {canManageCustom && (
                  <button
                    type="button"
                    disabled={deletingId === sticker.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(sticker.id);
                    }}
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/75 border border-rose-400/60 text-rose-300 flex items-center justify-center cursor-pointer hover:bg-rose-600 hover:text-white transition-colors disabled:opacity-60"
                    title={t.game_stickerDelete}
                    aria-label={t.game_stickerDelete}
                  >
                    {deletingId === sticker.id
                      ? <Loader2 className="w-3 h-3 animate-spin" />
                      : <X className="w-3 h-3" />}
                  </button>
                )}
              </div>
            ))}
            {canManageCustom && (
              <button
                type="button"
                disabled={uploading}
                onClick={(e) => {
                  e.stopPropagation();
                  if (customStickers.length >= CUSTOM_STICKER_MAX_COUNT) {
                    onError(t.game_stickerErrorLimit);
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                className="aspect-square rounded-xl border-2 border-dashed border-slate-600 hover:border-indigo-400 text-slate-300 hover:text-indigo-300 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors disabled:opacity-50"
                title={t.game_stickerAdd}
                aria-label={t.game_stickerAdd}
              >
                {uploading
                  ? <Loader2 className="w-6 h-6 animate-spin" />
                  : <Plus className="w-6 h-6" />}
                <span className="text-[9px] font-black leading-none px-0.5 text-center">{t.game_stickerAdd}</span>
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/gif,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onUpload(file);
            }}
          />
        </>
      ) : (
        <>
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={gifQuery}
              maxLength={50}
              disabled={gifConfigured === false}
              onChange={(e) => setGifQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              placeholder={t.game_gifSearchPlaceholder}
              className="w-full rounded-xl bg-slate-800/80 border border-slate-700 focus:border-indigo-400 outline-none text-sm text-white placeholder:text-slate-500 pl-8 pr-8 py-2 disabled:opacity-50"
            />
            {gifLoading && (
              <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-indigo-300" />
            )}
          </div>
          {gifConfigured === false ? (
            <p className="px-0.5 py-2 text-[11px] font-bold text-slate-400 leading-snug">
              {t.game_gifNotConfigured}
            </p>
          ) : gifError ? (
            <p role="alert" className="px-0.5 py-2 text-[11px] font-bold text-rose-300 leading-snug">
              {gifError}
            </p>
          ) : gifResults.length > 0 ? (
            <div ref={gifGridRef} className="grid grid-cols-3 gap-2 max-h-[11rem] overflow-y-auto pr-0.5">
              {gifResults.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPick("giphy", "\u{1F5BC}\uFE0F", gif.url);
                  }}
                  className="relative block w-full aspect-[4/3] rounded-xl bg-slate-800/70 hover:bg-slate-700/80 cursor-pointer overflow-hidden"
                  title={gif.title || t.game_gifSearch}
                >
                  <img src={gif.previewUrl} alt={gif.title} className="absolute inset-0 w-full h-full object-cover" referrerPolicy="no-referrer" loading="lazy" />
                </button>
              ))}
              {(gifHasMore || gifLoadingMore || gifLoadMoreError) && (
                <div ref={gifSentinelRef} className="col-span-3 flex items-center justify-center py-1.5">
                  {gifLoadMoreError ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        gifLoadMoreErrorRef.current = false;
                        setGifLoadMoreError(false);
                        loadMoreGifs();
                      }}
                      className="text-[11px] font-bold text-rose-300 cursor-pointer hover:text-rose-200"
                    >
                      {t.game_gifLoadMoreError}
                    </button>
                  ) : (
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-300">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {t.game_gifLoadingMore}
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : gifSearched && !gifLoading ? (
            <p className="px-0.5 py-2 text-[11px] font-bold text-slate-400 leading-snug">
              {t.game_gifNoResults}
            </p>
          ) : null}
          <p className="mt-2 px-0.5 text-right text-[9px] font-black tracking-widest text-slate-500 uppercase">
            Powered By GIPHY
          </p>
        </>
      )}

      {error && (
        <p role="alert" className="mt-2 px-0.5 text-[11px] font-bold text-rose-300 leading-snug">
          {error}
        </p>
      )}
    </div>
  );
}

const WifiSignalIcon = ({ strength }: { strength: 1 | 2 | 3 | 4 }) => {
  const colors = {
    4: '#22c55e', // green
    3: '#eab308', // yellow
    2: '#f97316', // orange
    1: '#ef4444', // red
  };
  const color = colors[strength] || '#22c55e';
  
  return (
    <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="currentColor">
      <rect x="1" y="11" width="2.5" height="3" rx="0.5" fill={strength >= 1 ? color : '#334155'} />
      <rect x="5" y="8" width="2.5" height="6" rx="0.5" fill={strength >= 2 ? color : '#334155'} />
      <rect x="9" y="5" width="2.5" height="9" rx="0.5" fill={strength >= 3 ? color : '#334155'} />
      <rect x="13" y="2" width="2.5" height="12" rx="0.5" fill={strength >= 4 ? color : '#334155'} />
    </svg>
  );
};

const BADGE_CENTERS = {
  green: { x: "10%", y: "-5%" },
  yellow: { x: "90%", y: "-5%" },
  red: { x: "10%", y: "105%" },
  blue: { x: "90%", y: "105%" },
};

import { useMainGameLogic, REACTION_DISPLAY_MS } from '../hooks/useMainGameLogic';
import { BadgeSvg } from '../components/common/Core/BadgeSvg';
import { getSeatingMap, getBadgeCenters } from '../utils/perspective';


// Ping badge with its own state: the 30s ping used to setState in
// MainGame and re-render the whole tree (lobby included) each time.
function PingBadge({ titleTemplate }: { titleTemplate: string }) {
  const [pingMs, setPingMs] = useState<number>(0);
  useEffect(() => {
    let isMounted = true;
    const ping = async () => {
      try {
        const start = Date.now();
        await fetch('/api/auth/me', { method: 'HEAD', cache: 'no-store' });
        if (isMounted) setPingMs(Math.max(1, Date.now() - start));
      } catch (e) {
        if (isMounted) setPingMs(999);
      }
    };
    ping();
    const interval = setInterval(ping, 30000);
    return () => { isMounted = false; clearInterval(interval); };
  }, []);
  return (
    <div className="flex flex-col items-center gap-[2px] bg-black/60 border border-slate-700/80 px-1 py-1 rounded shadow" title={formatStr(titleTemplate, { ms: pingMs || '--' })}>
      <div className="flex items-end gap-[1px] h-2.5">
        <div className={`w-[2px] h-1.5 ${pingMs < 150 ? 'bg-green-500' : (pingMs < 300 ? 'bg-yellow-500' : 'bg-red-500')}`}></div>
        <div className={`w-[2px] h-2 ${pingMs < 150 ? 'bg-green-500' : (pingMs < 300 ? 'bg-yellow-500' : 'bg-slate-700')}`}></div>
        <div className={`w-[2px] h-2.5 ${pingMs < 150 ? 'bg-green-500' : 'bg-slate-700'}`}></div>
      </div>
      <span className={`text-[6px] font-mono font-bold leading-none ${pingMs < 150 ? 'text-green-400' : (pingMs < 300 ? 'text-yellow-400' : 'text-red-400')}`}>{pingMs || '--'}ms</span>
    </div>
  );
}

export default function MainGame() {
  const { t } = useLanguage();
  // Localized color names for UI text (slot labels, swap requests, controls).
  const colorName = (c: Color | string): string => {
    switch (c) {
      case 'red': return t.game_colorRed;
      case 'green': return t.game_colorGreen;
      case 'yellow': return t.game_colorYellow;
      case 'blue': return t.game_colorBlue;
      default: return String(c);
    }
  };
  // Draw reasons are stored as English tokens in shared game state;
  // map the known ones for display, pass anything else through as-is.
  const localizeDrawReason = (r: string): string => {
    switch (r) {
      case 'Mutual Agreement': return t.game_drawReasonMutual;
      case 'Stalemate': return t.game_drawReasonStalemate;
      case 'Threefold Repetition': return t.game_drawReasonThreefold;
      case 'Insufficient Material': return t.game_drawReasonInsufficient;
      case '50-Move Rule': return t.game_drawReasonFiftyMove;
      case 'Draw': return t.game_drawReasonDraw;
      case 'Jishogi (Impasse)': return t.game_drawReasonJishogi;
      case 'Jishogi (Impassse)': return t.game_drawReasonJishogi;
      case 'Sennichite (Fourfold Repetition)': return t.game_drawReasonSennichite;
      default: return r;
    }
  };
  const localizeWinReason = (r: string): string => {
    switch (r) {
      case 'opponent_forfeit': return t.game_winReasonForfeit;
      case 'Entering King': return t.game_winReasonEnteringKing;
      case 'Perpetual Check': return t.game_winReasonPerpetualCheck;
      case 'No Legal Moves': return t.game_winReasonNoLegalMoves;
      default: return r;
    }
  };
  const logic = useMainGameLogic();
  const [showChangeGamePanel, setShowChangeGamePanel] = useState(false);

  const formatCoinsLocal = (coins: number): string => {
    if (coins === undefined || coins === null || isNaN(coins)) return "0";
    if (coins < 1000) return coins.toString();
    const format = (num: number, divisor: number, suffix: string) => {
      const val = num / divisor;
      const formatted = val % 1 === 0 ? val.toFixed(0) : val.toFixed(1);
      return `${formatted}${suffix}`;
    };
    if (coins >= 1_000_000_000_000) return format(coins, 1_000_000_000_000, "T");
    if (coins >= 1_000_000_000) return format(coins, 1_000_000_000, "B");
    if (coins >= 1_000_000) return format(coins, 1_000_000, "M");
    if (coins >= 100000) return format(coins, 1000, "K");
    if (coins >= 1000) return format(coins, 1000, "k");
    return coins.toString();
  };

  const getPlayerProgress = (color: Color): string | null => {
    if (!gameState || !gameState.gameType) return null;
    
    const player = gameState.players?.[color];
    if (!player) return null;

    switch (gameState.gameType) {
      case 'memory': {
        const score = gameState.memoryScores?.[color] ?? 0;
        return `${score}`;
      }
      case 'find': {
        const score = gameState.findScores?.[color] ?? 0;
        const activeColors = Object.keys(gameState.players || {}).filter(c => gameState.players?.[c as Color] !== null) as Color[];
        let targetScore = 20;
        if (activeColors.length === 2) targetScore = 20;
        else if (activeColors.length === 3) targetScore = 15;
        else if (activeColors.length === 4) targetScore = 10;
        return `${score}/${targetScore}`;
      }
      case 'dots': {
        const score = gameState.dotsScores?.[color] ?? 0;
        return `${score}`;
      }
      case 'bingo': {
        const score = gameState.bingoScores?.[color] ?? 0;
        return `${score}/5`;
      }
      case 'checkers': {
        const checkersActiveColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);
        const checkersOpponentColor = checkersActiveColors.find(c => c !== color);
        let checkersCaptured = 0;
        if (checkersOpponentColor) {
          const oppRemaining = gameState.checkersBoard?.filter(p => p?.startsWith(checkersOpponentColor + '_')).length ?? 0;
          checkersCaptured = Math.max(0, 12 - oppRemaining);
        }
        return `${checkersCaptured}`;
      }
      case 'chess': {
        const chessActiveColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);
        const chessBottomColor = chessActiveColors[0] || 'red';
        const chessTopColor = chessActiveColors[1] || 'blue';
        const myChessColor = color === chessBottomColor ? 'white' : (color === chessTopColor ? 'black' : null);
        let chessCaptured = 0;
        if (myChessColor) {
          const oppChessColor = myChessColor === 'white' ? 'black' : 'white';
          const chessBoard = getChessBoardFromFen(gameState.chessFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
          const oppRemaining = chessBoard.filter(p => p?.startsWith(oppChessColor + '_')).length;
          chessCaptured = Math.max(0, 16 - oppRemaining);
        }
        return `${chessCaptured}`;
      }
      case 'shogi': {
        const shogiActiveColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);
        const shogiBottomColor = shogiActiveColors[0] || 'red';
        const shogiTopColor = shogiActiveColors[1] || 'blue';
        const myShogiSide = color === shogiBottomColor ? 'sente' : (color === shogiTopColor ? 'gote' : null);
        let shogiCaptured = 0;
        if (myShogiSide) {
          const oppShogiSide = myShogiSide === 'sente' ? 'gote' : 'sente';
          const shogiSfen = gameState.shogiSfen || SHOGI_INITIAL_SFEN;
          const shogiBoard = getShogiBoardFromSfen(shogiSfen);
          const oppRemaining = shogiBoard.filter(p => p?.startsWith(oppShogiSide + '_')).length;
          shogiCaptured = Math.max(0, 20 - oppRemaining);
        }
        return `${shogiCaptured}`;
      }
      case 'connect4': {
        const count = gameState.connect4Board?.filter(c => c === color).length ?? 0;
        return `${count}`;
      }
      case 'xox': {
        const count = gameState.xoxBoard?.filter(c => c === color).length ?? 0;
        return `${count}`;
      }
      case 'gomoku': {
        const count = gameState.gomokuBoard?.filter(c => c === color).length ?? 0;
        return `${count}`;
      }
      case 'go': {
        const score = gameState.goCaptures?.[color] ?? 0;
        return `${score}`;
      }
      case 'word': {
        const score = gameState.wordScores?.[color] ?? 0;
        const activeColors = Object.keys(gameState.players || {}).filter(c => gameState.players?.[c as Color] !== null) as Color[];
        let targetScore = 5;
        if (activeColors.length === 2) targetScore = 15;
        else if (activeColors.length === 3) targetScore = 10;
        else if (activeColors.length === 4) targetScore = 5;
        else if (activeColors.length < 2) targetScore = 15;
        return `${score}/${targetScore}`;
      }
      case 'reversi': {
        const discsOwned = gameState.reversiBoard?.filter(c => c === color).length ?? 0;
        return `${discsOwned}`;
      }
      case 'snakes': {
        const tokens = gameState.tokens?.[color];
        const pos = tokens && tokens.length > 0 ? Math.max(0, tokens[0]) : 0;
        return `${pos}/100`;
      }
      case 'ludo': {
        const points = gameState.tokens?.[color]?.reduce((acc: number, val: number) => acc + (val > 0 && val <= 56 ? val : 0), 0) ?? 0;
        return `${points}/224`;
      }
      case 'quoridor': {
        const left = gameState.quoridorWallsLeft?.[color] ?? 10;
        return `${left}/10`;
      }
      case 'sos': {
        const score = gameState.sosScores?.[color] ?? 0;
        return `${score}`;
      }
      default:
        return null;
    }
  };

  // v1.4.5: current bot difficulty, shown next to BOT badges. Rooms
  // created before v1.4.5 have no field and read as 'easy'.
  const botDifficultyLabel = (d?: BotDifficulty) =>
    d === 'normal' ? t.difficulty_normal : d === 'hard' ? t.difficulty_hard : t.difficulty_easy;

  const renderCornerBadge = (color, classes) => {
    const p = gameState?.players?.[color];
    if (!p) return null;
    const isHostPlayer = p.isHost;
    const isMySelf = Boolean(myColor === color || (p.id && p.id === userId));
    const isNoTimerGame = ['find', 'word'].includes(gameState?.gameType || '');
    
    let isThisPlayerTurn = false;
    if (gameState?.gameType === 'chess') {
      const currentChessTurn = getChessTurnColor(gameState.chessFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
      const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);
      const bottomColor = activeColors[0] || 'red';
      const topColor = activeColors[1] || 'blue';
      isThisPlayerTurn = (currentChessTurn === 'w') ? (color === bottomColor) : (color === topColor);
    } else {
      isThisPlayerTurn = gameState?.turn === color;
    }
    const isLeftSide = seatingMap.topLeft === color || seatingMap.bottomLeft === color;
    const isTopSide = seatingMap.topLeft === color || seatingMap.topRight === color;
    const isOfflinePlayer = Boolean(p.isLeft && !gameState?.isOffline);
    const reconnectSec = p.leftAt ? Math.max(0, 60 - Math.floor((nowTime - p.leftAt) / 1000)) : 60;

    return (
      <div className={classes + ` ${activeReactTargetColor === color ? "z-40" : "z-10"} transition-all duration-500 ${
        isThisPlayerTurn 
          ? "drop-shadow-[0_0_15px_rgba(255,255,255,0.4)]" 
          : "scale-90 opacity-40 hover:opacity-100 hover:scale-95 duration-200 grayscale-[70%]"
      }`}>
        <div className={`flex ${isLeftSide ? 'flex-row' : 'flex-row-reverse'} items-center gap-1.5`}>
          {/* MAIN PROFILE SQUARE */}
          <div 
            onClick={() => {
              setClickedProfile(p);
              setShowProfileModal(true);
            }}
            className={`relative w-20 h-20 xs:w-24 xs:h-24 sm:w-28 sm:h-28 rounded-lg bg-gradient-to-b from-slate-800 to-slate-950 border-[3px] shadow-[0_0_15px_rgba(0,0,0,0.8)] flex flex-col items-center justify-center cursor-pointer group overflow-visible ${
               isThisPlayerTurn 
                 ? (color === 'red' ? 'border-red-400 ring-4 ring-red-400 shadow-[0_0_35px_rgba(248,113,113,1)]' 
                    : color === 'blue' ? 'border-blue-400 ring-4 ring-blue-400 shadow-[0_0_35px_rgba(96,165,250,1)]' 
                    : color === 'green' ? 'border-green-400 ring-4 ring-green-400 shadow-[0_0_35px_rgba(74,222,128,1)]' 
                    : 'border-yellow-300 ring-4 ring-yellow-300 shadow-[0_0_35px_rgba(253,224,71,1)]') 
                 : (color === 'red' ? 'border-red-900/60' : color === 'blue' ? 'border-blue-900/60' : color === 'green' ? 'border-green-900/60' : 'border-yellow-700/60')
            }`}
            style={{
               backgroundImage: 'radial-gradient(circle at center, rgba(30,41,59,0.8) 0%, rgba(15,23,42,0.95) 100%), repeating-linear-gradient(45deg, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 2px, transparent 2px, transparent 8px)'
            }}
          >
            {/* Glowing Hexagonal Background Pattern (CSS based SVG) */}
            <div className="absolute inset-0 overflow-hidden rounded-md pointer-events-none opacity-20">
               <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPSc0MCcgaGVpZ2h0PSc0MCc+PHBhdGggZD0nTTIwIDBMNDAgMTBWMzBMMjAgNDBMMCAzMFYxMEwyMCAweicgZmlsbD0nbm9uZScgc3Ryb2tlPScjZmZmJyBzdHJva2Utd2lkdGg9JzEnIG9wYWNpdHk9JzAuNScvPjwvc3ZnPg==')] bg-[length:24px_24px] opacity-40 mix-blend-overlay"></div>
            </div>
            
            {/* Inner metallic gold frame accent */}
            <div className="absolute inset-1 border border-yellow-500/30 rounded shadow-inner pointer-events-none z-0" />

            {/* Top-Left: Level Hexagon Badge */}
            <div className="absolute -top-3 -left-3 z-30">
              <div className="relative flex items-center justify-center w-8 h-8 xs:w-9 xs:h-9">
                <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full drop-shadow-[0_0_8px_rgba(59,130,246,0.8)]">
                   <polygon points="50 5, 95 25, 95 75, 50 95, 5 75, 5 25" fill="#1e293b" stroke="#eab308" strokeWidth="6" />
                   <polygon points="50 12, 85 30, 85 70, 50 88, 15 70, 15 30" fill="#0f172a" stroke="#3b82f6" strokeWidth="2" />
                </svg>
                <span className="relative z-10 text-white font-black text-[10px] xs:text-xs font-mono tracking-tighter drop-shadow-[0_2px_2px_rgba(0,0,0,1)] text-yellow-400">
                  {getPlayerLevel(p.exp ?? 0).level}
                </span>
              </div>
            </div>

            {/* Bot Tag & Host Removal Control */}
            {(p.isBot || p.id?.startsWith('bot_')) && (
              <div className="absolute top-1 right-1 z-30 flex items-center gap-1">
                <span className="bg-purple-600/90 text-white font-black text-[10px] px-1.5 py-0.5 rounded shadow border border-purple-400 uppercase tracking-widest">
                  {t.game_botBadge}
                </span>
                <span className="bg-slate-900/90 text-purple-200 font-black text-[10px] px-1.5 py-0.5 rounded shadow border border-purple-500/40 tracking-wider">
                  {botDifficultyLabel(gameState?.botDifficulty)}
                </span>
                {gameState.status === 'waiting' && isHost && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveBot(color);
                    }}
                    className="w-4 h-4 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-black text-[9px] flex items-center justify-center cursor-pointer shadow hover:scale-110 active:scale-95 transition"
                    title={t.game_removeBotTitle}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            )}



            {/* Active Turn: Countdown Badge and Progress Bar */}
            {isThisPlayerTurn && !gameState?.winner && !isNoTimerGame && (
              <>
                {/* Progress bar inside the bottom edge of the profile square */}
                <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-slate-950/80 overflow-hidden z-20">
                  <div
                    className={`h-full transition-all duration-1000 ${
                      timeLeft <= 5 ? 'bg-gradient-to-r from-red-600 to-rose-500 animate-pulse' : timeLeft <= 10 ? 'bg-gradient-to-r from-amber-500 to-yellow-400' : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, (timeLeft / 20) * 100))}%` }}
                  />
                </div>
                
                {/* Countdown timer badge on top right */}
                <div className="absolute -top-3 -right-3 z-30">
                  <div className={`flex items-center justify-center w-8 h-8 xs:w-9 xs:h-9 rounded-full border-2 bg-slate-900 shadow-[0_0_10px_rgba(0,0,0,0.8)] ${
                    timeLeft <= 5 ? 'border-red-500 text-red-400 animate-pulse' : timeLeft <= 10 ? 'border-amber-500 text-amber-400' : 'border-emerald-500 text-emerald-400'
                  }`}>
                    <span className="font-mono font-black text-[10px] xs:text-[11px]">{Math.max(0, timeLeft)}s</span>
                  </div>
                </div>
              </>
            )}

            {/* Central Avatar filling the square container */}
            <div className="absolute inset-0 z-10 rounded-sm overflow-hidden bg-slate-900 flex items-center justify-center">
              {p.photoURL ? (
                <img src={p.photoURL} alt={p.name} className={`w-full h-full object-cover ${isThisPlayerTurn ? 'animate-[pulse_2s_infinite]' : ''}`} referrerPolicy="no-referrer" />
              ) : (
                <span className={`w-full h-full flex items-center justify-center text-2xl xs:text-3xl font-black text-slate-400 uppercase ${isThisPlayerTurn ? 'animate-[pulse_2s_infinite]' : ''}`}>
                  {p.name?.slice(0, 2)}
                </span>
              )}
              {/* Dark overlay at bottom for name readability */}
              <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent pointer-events-none"></div>

              {/* Offline Indicator Overlay */}
              {isOfflinePlayer && (
                <div className="absolute inset-0 z-[12] bg-black/60 flex flex-col items-center justify-center backdrop-blur-[2px] animate-fade-in">
                  <div className="bg-red-600/90 text-white text-[9px] font-black px-2 py-0.5 rounded shadow-lg animate-pulse uppercase tracking-widest border border-red-400/50">
                    {t.game_offlineBadge}
                  </div>
                  <span className="text-white font-mono text-[8px] font-bold mt-1 shadow-black">
                    {reconnectSec}s
                  </span>
                </div>
              )}
            </div>

            {/* Inside Bottom-Right: Player Rank Badge */}
            {(() => {
              const activeBadge = getActivePlayerBadge(p.gamesPlayed ?? 0, (p as any).selectedBadgeKey);
              if (!activeBadge) return null;
              return (
                <div className="absolute bottom-1 right-1 z-30 drop-shadow-[0_0_8px_rgba(234,179,8,0.6)]" title={badgeDisplayLabel(activeBadge.label, t)}>
                   <img src={activeBadge.icon} alt={badgeDisplayLabel(activeBadge.label, t)} className="w-5 h-5 xs:w-6 xs:h-6 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]" />
                </div>
              );
            })()}

            {/* Bottom-Center: Player Name Plate */}
            <div className="absolute -bottom-3 z-30 w-[110%] flex justify-center">
               <div className={`px-2 py-0.5 rounded-sm border-t-2 border-b-2 shadow-[0_4px_10px_rgba(0,0,0,0.8)] w-full text-center truncate ${color === 'red' ? 'bg-gradient-to-r from-red-900 via-red-600 to-red-900 border-red-400' : color === 'blue' ? 'bg-gradient-to-r from-blue-900 via-blue-600 to-blue-900 border-blue-400' : color === 'green' ? 'bg-gradient-to-r from-green-900 via-green-600 to-green-900 border-green-400' : 'bg-gradient-to-r from-yellow-900 via-yellow-600 to-yellow-900 border-yellow-400'}`}>
                 <span className="text-[9px] xs:text-[10px] sm:text-[11px] font-black text-white uppercase tracking-wider drop-shadow-md truncate block w-full">
                   {p.countryFlag && <FlagIcon code={p.countryFlag} className="w-3.5 h-2.5 object-cover rounded-[1px] inline-block mr-1 align-middle" />}{p.name?.substring(0, 6)} {isMySelf && t.game_youSuffix}
                 </span>
               </div>
            </div>
          </div>

          {/* SIDE PANEL: Ping, Data, Reaction, Quick Chat (Vertically arranged outside) */}
          <div className="flex flex-col gap-1 items-center z-20">
            {/* Ping */}
            {isMySelf && <PingBadge titleTemplate={t.game_pingTitle} />}

            {/* Data Readout Panel (Points & Kills) */}
            {(() => {
              const prog = getPlayerProgress(color as Color);
              const showKills = ['ludo', 'snakes'].includes(gameState.gameType || '');
              if (!prog && !showKills) return null;
              return (
                 <div className="bg-black/60 border border-cyan-500/50 rounded shadow-[0_0_8px_rgba(6,182,212,0.4)] px-1 py-1 flex flex-col items-center backdrop-blur-sm">
                   <span className="text-[5px] text-cyan-400 uppercase font-black leading-none mb-[2px]">{t.game_dataLabel}</span>
                   {prog && (
                     <span className="text-[7px] font-mono font-bold text-white tracking-widest drop-shadow-[0_0_2px_rgba(255,255,255,0.8)] leading-none" title={t.game_progressTitle}>
                       {prog}
                     </span>
                   )}
                   {showKills && (
                     <span className="text-[7px] font-mono font-bold text-rose-400 leading-none mt-[2px] flex items-center justify-center gap-0.5" title={t.game_killsTitle}>
                       <Swords className="w-2.5 h-2.5" />{getLudoHasKilled(gameState, color as Color) ? "1" : "0"}
                     </span>
                   )}
                 </div>
              );
            })()}

            {/* Quick Chat Button (Always available) */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setQuickChatTargetColor(color === myColor ? null : color);
                setShowQuickChatModal(true);
              }}
              className="w-6 h-6 rounded-full bg-slate-800 hover:bg-slate-700 border border-purple-400 flex items-center justify-center cursor-pointer shadow-[0_0_10px_rgba(168,85,247,0.4)] hover:scale-110 active:scale-95 transition-all"
              title={t.game_quickChatTitle}
            >
              <MessageSquare className="w-3.5 h-3.5 text-purple-300 drop-shadow-[0_0_5px_rgba(192,132,252,0.8)]" />
            </button>

            {/* Reaction Button (For other players) */}
            {!isMySelf && (
              <div className="relative">
                 <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveReactTargetColor(activeReactTargetColor === color ? null : color);
                    }}
                    className="w-6 h-6 rounded-full bg-slate-800 hover:bg-slate-700 border border-indigo-400 flex items-center justify-center cursor-pointer shadow-[0_0_10px_rgba(99,102,241,0.4)] hover:scale-110 active:scale-95 transition-all"
                    title={t.game_sendReactionTitle}
                  >
                    <Smile className="w-3.5 h-3.5 text-indigo-300 drop-shadow-[0_0_5px_rgba(165,180,252,0.8)]" />
                  </button>

                 {/* Emoji Popover */}
                 {activeReactTargetColor === color && (
                   <div className={`absolute ${isTopSide ? 'top-0' : 'bottom-0'} ${isLeftSide ? 'left-full ml-3' : 'right-full mr-3'} z-[60] animate-fade-in w-[min(340px,calc(100vw-9.5rem))]`}>
                     <StickerPicker
                       t={t}
                       customStickers={customStickers}
                       customLoading={customStickersLoading}
                       uploading={stickerUploading}
                       deletingId={stickerDeletingId}
                       error={stickerError}
                       canManageCustom={!gameState?.isOffline}
                       onPick={(stickerId, emoji, imageUrl) => {
                         handlePlayReaction(color, stickerId, emoji, imageUrl);
                         setActiveReactTargetColor(null);
                       }}
                       onUpload={handleUploadCustomSticker}
                       onDelete={handleDeleteCustomSticker}
                       onError={setStickerError}
                     />
                   </div>
                 )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };


  // Mahjong has its own seat plates on the table (name/wind/score/
  // riichi/turn ring), so the big corner badges only duplicated the
  // players while eating ~224px of vertical margin — on iPad
  // (especially landscape) that pushed the table and hand off
  // screen (Kotaro, 2026-12-14). Mahjong instead gets one compact
  // player bar above the board keeping avatar/profile, level, turn
  // timer, quick chat and reactions.
  const renderMahjongPlayerBar = () => {
    const colors = (['red', 'green', 'yellow', 'blue'] as Color[])
      .filter((c) => gameState?.players?.[c]);
    if (colors.length === 0) return null;
    return (
      <div className="lobby-scope w-full max-w-[600px] mx-auto mb-1.5 grid grid-cols-4 gap-1 select-none">
        {colors.map((color, seatIndex) => {
          const p = gameState.players[color]!;
          const isTurn = gameState.turn === color && !gameState.winner;
          const isMySelf = Boolean(myColor === color || (p.id && p.id === userId));
          const isOfflinePlayer = Boolean(p.isLeft && !gameState.isOffline);
          const ring = color === 'red' ? 'ring-red-400 border-red-400'
            : color === 'blue' ? 'ring-blue-400 border-blue-400'
            : color === 'green' ? 'ring-green-400 border-green-400'
            : 'ring-yellow-300 border-yellow-300';
          return (
            <div
              key={color}
              className={`relative flex items-center gap-1 rounded-xl border bg-slate-900/85 px-1 py-1 min-w-0 ${activeReactTargetColor === color ? 'z-40' : ''} ${isTurn ? `ring-2 ${ring}` : 'border-slate-700/70 opacity-80'}`}
            >
              <button
                type="button"
                onClick={() => { setClickedProfile(p); setShowProfileModal(true); }}
                className="relative w-8 h-8 shrink-0 rounded-lg overflow-hidden bg-slate-800 border border-slate-600 cursor-pointer flex items-center justify-center"
                title={p.name}
              >
                {p.photoURL
                  ? <img src={p.photoURL} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  : <span className="text-[11px] font-black text-slate-300 uppercase">{p.name?.slice(0, 2)}</span>}
                <span className="absolute bottom-0 right-0 bg-slate-950/85 text-yellow-400 text-[8px] font-black font-mono px-0.5 rounded-tl">
                  {getPlayerLevel(p.exp ?? 0).level}
                </span>
              </button>
              <div className="flex flex-col min-w-0 flex-1 leading-tight">
                <span className="text-[10px] sm:text-[11px] font-black text-white truncate">
                  {p.countryFlag && <FlagIcon code={p.countryFlag} className="w-3 h-2 object-cover rounded-[1px] inline-block mr-0.5 align-middle" />}
                  {p.name}{isMySelf && t.game_youSuffix}
                </span>
                <span className="text-[9px] font-bold text-slate-400 truncate">
                  {isOfflinePlayer
                    ? `${t.game_offlineBadge} ${p.leftAt ? Math.max(0, 60 - Math.floor((nowTime - p.leftAt) / 1000)) : 60}s`
                    : (p.isBot || p.id?.startsWith('bot_'))
                      ? `${t.game_botBadge} · ${botDifficultyLabel(gameState.botDifficulty)}`
                      : isTurn
                        ? `${Math.max(0, timeLeft)}s`
                        : '\u00a0'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setQuickChatTargetColor(color === myColor ? null : color);
                    setShowQuickChatModal(true);
                  }}
                  className="w-5 h-5 rounded-full bg-slate-800 hover:bg-slate-700 border border-purple-400 flex items-center justify-center cursor-pointer"
                  title={t.game_quickChatTitle}
                >
                  <MessageSquare className="w-3 h-3 text-purple-300" />
                </button>
                {!isMySelf && (
                  <button
                    type="button"
                    onClick={() => setActiveReactTargetColor(activeReactTargetColor === color ? null : color)}
                    className="w-5 h-5 rounded-full bg-slate-800 hover:bg-slate-700 border border-indigo-400 flex items-center justify-center cursor-pointer"
                    title={t.game_sendReactionTitle}
                  >
                    <Smile className="w-3 h-3 text-indigo-300" />
                  </button>
                )}
              </div>
              {!isMySelf && activeReactTargetColor === color && (
                <div className={`absolute top-full mt-1 ${seatIndex < 2 ? 'left-0' : 'right-0'} z-[60] animate-fade-in w-[min(300px,72vw)]`}>
                  <StickerPicker
                    t={t}
                    customStickers={customStickers}
                    customLoading={customStickersLoading}
                    uploading={stickerUploading}
                    deletingId={stickerDeletingId}
                    error={stickerError}
                    canManageCustom={!gameState?.isOffline}
                    onPick={(stickerId, emoji, imageUrl) => {
                      handlePlayReaction(color, stickerId, emoji, imageUrl);
                      setActiveReactTargetColor(null);
                    }}
                    onUpload={handleUploadCustomSticker}
                    onDelete={handleDeleteCustomSticker}
                    onError={setStickerError}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const {
    lastAttemptedUpdatedAtRef,
    isAdmin,
    userId,
    setUserId,
    gameState,
    setGameState,
    myColor,
    setMyColor,
    activeRoomId,
    setActiveRoomId,
    isLoading,
    setIsLoading,
    error,
    setError,
    copiedCode,
    setCopiedCode,
    copiedLink,
    setCopiedLink,
    showResultsScreen,
    setShowResultsScreen,
    timeLeft,
    setTimeLeft,
    dotsLineMode,
    setDotsLineMode,
    showLeaveWarning,
    setShowLeaveWarning,
    confirmDialog,
    setConfirmDialog,
    friends,
    setFriends,
    sentInvites,
    setSentInvites,
    volumeLevel,
    setLocalVolumeLevel,
    muted,
    setLocalMuted,
    soundSettings,
    setLocalSoundSettings,
    updateSoundConfig,
    showSettings,
    setShowSettings,
    showAdminControls,
    setShowAdminControls,
    showGameRules,
    setShowGameRules,
    showForceDicePanel,
    setShowForceDicePanel,
    clickedProfile,
    setClickedProfile,
    showProfileModal,
    setShowProfileModal,
    isDrawCooldown,
    setIsDrawCooldown,
    showMemoryHints,
    setShowMemoryHints,
    isOnline,
    setIsOnline,
    selectedDiceSkin,
    setSelectedDiceSkin,
    activeReactTargetColor,
    setActiveReactTargetColor,
    isDiceSpinning,
    setIsDiceSpinning,
    lastProcessedUpdatedAtRef,
    pageTheme,
    setPageTheme,
    activeThemeTemplate,
    globalSettings,
    setGlobalSettings,
    lastDiceValues,
    setLastDiceValues,
    lastReactionTimesRef,
    visibleReactions,
    notifications,
    setNotifications,
    showNotificationsDropdown,
    setShowNotificationsDropdown,
    prevGameStateRef,
    handleStartOfflineGame,
    handleOfflineRollDice,
    handleOfflinePassTurn,
    handleOfflineRestart,
    handleCreateRoom,
    handleJoinRoom,
    handleStartGame,
    handleChangeGameType,
    handleToggleBusy,
    handleAdminTogglePause,
    handleTogglePause,
    handleRollDice,
    handleDrawRequest,
    handleAcceptDraw,
    handleDeclineDraw,
    handleMoveToken,
    handleRestart,
    handleBackToRoomLobby,
    handleRequestSwap,
    handleAcceptSwap,
    handleRejectSwap,
    handleLeaveRoom,
    handleLeaveClick,
    handleCopyCodeOnly,
    handleCopyLink,
    handlePlayReaction,
    getActivePlayersList,
    isMyTurn,
    isHost,
    activePlayers,
    triggerAutoRollAndMove,
    triggerAutoMove,
    triggerAutoPassNonDiceGame,
    handleOfflineAutoPlay,
    prevTurnRef,
    prevRolledRef,
    renderAdminMemoryPeek,
    handleCheckersMove,
    handleChessMove,
    handleShogiMove,
    handleXoxMove,
    handleConnect4Move,
    handleReversiMove,
    handleReversiPass,
    handleGomokuMove,
    handleMemoryMove,
    handleDotsMove,
    handleBingoMove,
    handleFindMove,
    handleGoMove,
    handleGoPass,
    handleWordMove,
    handleQuoridorMove,
    handleSOSMove,
    handleMahjongMove,
    activeToasts,
    setActiveToasts,
    handleAcceptInvite,
    handleRejectInvite,
    handleAddBot,
    handleRemoveBot,
    handleChangeBotDifficulty,
    handleSendQuickChat,
  } = logic;

  // Custom (uploaded) reaction stickers. Loaded lazily the first time
  // a sticker picker opens in an online game; a failed load leaves
  // customStickersLoaded false so the next open retries.
  const [customStickers, setCustomStickers] = useState<CustomSticker[]>([]);
  const [customStickersLoaded, setCustomStickersLoaded] = useState(false);
  const [customStickersLoading, setCustomStickersLoading] = useState(false);
  const [stickerUploading, setStickerUploading] = useState(false);
  const [stickerDeletingId, setStickerDeletingId] = useState<string | null>(null);
  const [stickerError, setStickerError] = useState<string | null>(null);
  const customStickersLoadingRef = useRef(false);

  useEffect(() => {
    if (!activeReactTargetColor) return;
    setStickerError(null);
    if (gameState?.isOffline) return;
    if (customStickersLoaded || customStickersLoadingRef.current) return;
    customStickersLoadingRef.current = true;
    setCustomStickersLoading(true);
    let cancelled = false;
    getMyStickers()
      .then((list) => {
        if (cancelled) return;
        setCustomStickers(list);
        setCustomStickersLoaded(true);
        setStickerError(null);
      })
      .catch(() => {
        if (!cancelled) setStickerError(t.game_stickerErrorLoad);
      })
      .finally(() => {
        customStickersLoadingRef.current = false;
        if (!cancelled) setCustomStickersLoading(false);
      });
    return () => { cancelled = true; };
    // t is read for the error message only; re-running on language
    // change would refetch needlessly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeReactTargetColor, gameState?.isOffline, customStickersLoaded]);

  const handleUploadCustomSticker = async (file: File) => {
    if (!CUSTOM_STICKER_TYPES.includes(file.type)) {
      setStickerError(t.game_stickerErrorType);
      return;
    }
    if (file.size > CUSTOM_STICKER_MAX_BYTES) {
      setStickerError(t.game_stickerErrorSize);
      return;
    }
    if (customStickers.length >= CUSTOM_STICKER_MAX_COUNT) {
      setStickerError(t.game_stickerErrorLimit);
      return;
    }
    setStickerUploading(true);
    setStickerError(null);
    try {
      const sticker = await uploadMySticker(file);
      setCustomStickers((prev) =>
        prev.some((s) => s.id === sticker.id) ? prev : [...prev, sticker],
      );
      setCustomStickersLoaded(true);
    } catch (e: any) {
      setStickerError(
        e?.status === 413 ? t.game_stickerErrorSize : t.game_stickerErrorUpload,
      );
    } finally {
      setStickerUploading(false);
    }
  };

  const handleDeleteCustomSticker = async (id: string) => {
    setStickerDeletingId(id);
    setStickerError(null);
    try {
      await deleteMySticker(id);
      setCustomStickers((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setStickerError(t.game_stickerErrorDelete);
    } finally {
      setStickerDeletingId(null);
    }
  };

  // v1.2.12: presence heartbeat. updateUserActiveStatus (POST
  // /users/me/presence) was never called anywhere, so last_active stayed 0
  // and everyone always showed Offline. MainGame is always mounted (lobby
  // and game), so the heartbeat lives here: every 60s (inside the 120s
  // online window), In Game during an online match, just Online otherwise.
  // Guests have no server account, so they don't heartbeat.
  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    const beat = () => {
      if (stopped) return;
      // Only an actually-playing online match counts as In Game:
      // a waiting room, the finished/result screen and the rematch
      // lobby all keep gameState set, and used to report ゲーム中.
      const inGame = !!gameState && !gameState.isOffline && gameState.status === 'playing';
      updateUserActiveStatus(userId, inGame, inGame ? (gameState?.gameType || '') : '').catch(() => {});
    };
    beat();
    const timer = setInterval(beat, 60000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [userId, gameState?.roomId, gameState?.isOffline, gameState?.gameType, gameState?.status]);

  const localPerspectiveColor = gameState?.isOffline ? null : myColor;
  const seatingMap = getSeatingMap(localPerspectiveColor);
  const badgeCenters = getBadgeCenters(localPerspectiveColor);

  const [quoridorActionMode, setQuoridorActionMode] = useState<'move' | 'wall_h' | 'wall_v'>('move');
  const [sosSelectedLetter, setSosSelectedLetter] = useState<'S' | 'O'>('S');
  const [nowTime, setNowTime] = useState<number>(Date.now());
  const [showQuickChatModal, setShowQuickChatModal] = useState<boolean>(false);
  const [showRoomChat, setShowRoomChat] = useState<boolean>(false);
  const [chatUnread, setChatUnread] = useState<number>(0);
  const [quickChatTargetColor, setQuickChatTargetColor] = useState<Color | null>(null);
  const [activeFlyingChat, setActiveFlyingChat] = useState<{
    text: string;
    senderColor: Color;
    targetColor?: Color | null;
    id: number;
  } | null>(null);

  useEffect(() => {
    if (gameState?.quickChat && gameState.quickChat.text) {
      const qc = gameState.quickChat;
      setActiveFlyingChat({
        text: qc.text,
        senderColor: qc.senderColor,
        targetColor: qc.targetColor,
        id: qc.timestamp || Date.now(),
      });
      const timer = setTimeout(() => {
        setActiveFlyingChat(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [gameState?.quickChat?.timestamp, gameState?.quickChat?.text]);

  // nowTime only drives the disconnected-player countdown. Ticking it
  // unconditionally re-rendered the whole MainGame tree (lobby too)
  // every second, which made taps feel heavy everywhere.
  const hasDisconnectedPlayer = Boolean(
    gameState?.players &&
      Object.values(gameState.players).some((p: any) => p?.isLeft && p?.leftAt),
  );
  useEffect(() => {
    if (!hasDisconnectedPlayer) return;
    setNowTime(Date.now());
    const timer = setInterval(() => setNowTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasDisconnectedPlayer]);

  useEffect(() => {
    if (gameState?.gameType === 'quoridor') {
      setQuoridorActionMode('move');
    }
    if (gameState?.gameType === 'sos') {
      setSosSelectedLetter('S');
    }
  }, [gameState?.turn, gameState?.gameType]);

  if (typeof setShowSettings !== 'function') {
    console.error("DEBUG: setShowSettings is NOT a function!", setShowSettings);
    console.error("DEBUG: Object keys of logic:", Object.keys(logic || {}));
  }

  const handleUpdateGlobalSettings = async (updatedSettings: any) => {
    try {
      await adminUpdateGlobalSettings(updatedSettings);
      setGlobalSettings(updatedSettings);
      window.dispatchEvent(new Event("globalAdminSettingsChanged"));
    } catch (err) {
      console.error("Failed to update global settings from Admin Modal:", err);
    }
  };

  const targetControlColor = gameState?.isOffline ? (gameState.turn as Color) : (myColor as Color);
  const targetPlayer = (gameState?.players && targetControlColor) ? gameState.players[targetControlColor] : null;

  useEffect(() => {
    // Preload all audio assets
    preloadAllSounds();
  }, []);


  if (!gameState) {
    return (
      <Suspense fallback={<LoadingScreen message={t.game_loadingLobbies} minDurationMs={300} />}>
        <div className="lobby-scope w-full h-full flex flex-col bg-transparent font-sans text-slate-100 relative overflow-hidden select-none">
          
          {/* GLOBAL SETTINGS MODAL */}
          {showSettings && (
            <Settings
              showSettings={showSettings}
              muted={muted}
              setMuted={setMuted}
              setLocalMuted={setLocalMuted}
              volumeLevel={volumeLevel}
              setVolume={setVolume}
              setLocalVolumeLevel={setLocalVolumeLevel}
              soundSettings={soundSettings}
              updateSoundConfig={updateSoundConfig}
              userId={userId}
              onClose={() => setShowSettings(false)}
              onLogout={async () => {
                setShowSettings(false);
                try {
                  await logoutUser();
                  window.location.reload();
                } catch (err) {
                  console.error("Logout failed:", err);
                }
              }}
            />
          )}

          <Lobbies
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onStartOfflineGame={handleStartOfflineGame}
            isLoading={isLoading}
            error={error}
            pageTheme={activeThemeTemplate}
            globalSettings={globalSettings}
            onOpenSettings={() => setShowSettings(true)}
          />
        </div>
      </Suspense>
    );
  }

  // Room Lobby button is hidden in bot (AI) matches: there is no waiting
  // lobby to go back to when the only other seats are bots.
  const hasBotInRoom = Boolean(
    gameState &&
      Object.values(gameState.players || {}).some(
        (p: any) => p && (p.isBot || p.id?.startsWith("bot_")),
      ),
  );

  // v1.4.13: the game branch root deliberately has NO lobby-scope
  // (see index.css): the board subtree uses slate as functional game
  // colors (Ludo light cells, Gomoku stones), and the theme palette
  // remap would break it. Instead, every game-screen subtree that
  // contains NO board carries lobby-scope itself — header, waiting
  // room, dice panels, corner badges, and all fixed/absolute overlays
  // (leave warning, connection loss, error banner, draw popup, podium,
  // pause/reconnect covers, and the Settings/Profile/GameInfo/
  // QuickChat/RoomChat/Admin modals, whose own roots carry it) — so
  // they render in the active theme exactly like the lobby, while the
  // board keeps its original palette. Because the rules are pure CSS
  // keyed off html[data-theme], a theme switch reflects here instantly
  // with no re-render.
  return (
    <Suspense fallback={<LoadingScreen message={t.game_loadingBoard} minDurationMs={800} />}>
      <div className={`min-h-dvh bg-transparent text-slate-100 flex flex-col justify-start items-center select-none font-sans relative overflow-x-hidden ${gameState?.gameType === 'mahjong' && gameState.status !== 'waiting' ? 'pt-1.5 gap-2 p-1.5 sm:p-2 lg:p-3' : 'pt-2 sm:pt-4 gap-4 sm:gap-6 p-2 sm:p-6 lg:p-8'}`}>
      <AnimatedBackground theme="game" pageTheme={activeThemeTemplate} />

      {/* Leave Warning Modal */}
      <AnimatePresence>
        {showLeaveWarning && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="lobby-scope fixed z-[17000] inset-0 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
          >
            <div className="w-full max-w-sm bg-slate-900 rounded-3xl border border-red-500/35 p-6 text-center shadow-2xl relative select-none">
              <div className="w-12 h-12 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <h2 className="text-xl font-black text-rose-500 uppercase tracking-wide">
                {t.game_leaveRoomTitle}
              </h2>
              <p className="text-xs text-slate-300 mt-2 font-medium">
                {t.game_leaveRoomBody}
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => {
                    setShowLeaveWarning(false);
                    handleLeaveRoom();
                  }}
                  className="flex-grow py-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-bold rounded-2xl cursor-pointer active:scale-95 transition-all outline-none"
                >
                  {t.game_yesLeave}
                </button>
                <button
                  onClick={() => setShowLeaveWarning(false)}
                  className="flex-grow py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-2xl border border-slate-700 cursor-pointer active:scale-95 transition-all"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Top Bar for Play and Lobby states */}
      {gameState && (
        <header className="lobby-scope w-full max-w-[1750px] mx-auto px-2 sm:px-6 mb-2 select-none relative z-[300] animate-fade-in animate-duration-300">
          <div className="flex flex-row gap-1.5 sm:gap-2 w-full justify-between items-center bg-transparent py-1">
            {/* Room info (left side on mobile/all, or desktop near right side) */}
            {!gameState.isOffline && (
              <div className="flex items-center gap-1 sm:gap-1.5 bg-slate-900/85 px-1.5 py-1 sm:px-2.5 sm:py-1.5 rounded-xl border border-slate-800 shrink-0">
                <span className="text-[8px] xs:text-[9px] sm:text-[11px] uppercase font-black tracking-widest text-slate-400">
                  {t.game_roomLabel}
                </span>
                <span className="text-[10px] xs:text-xs font-mono font-black text-amber-500 uppercase tracking-widest">
                  {gameState.inviteCode || gameState.roomId}
                </span>
                <button
                  onClick={handleCopyCodeOnly}
                  className={`p-0.5 sm:p-1 rounded-lg transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center ${copiedCode ? "text-green-400 bg-green-500/10" : "text-slate-400 hover:text-indigo-400"}`}
                  title={t.game_copyInviteCodeTitle}
                >
                  {copiedCode ? (
                    <Check className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                  ) : (
                    <Copy className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                  )}
                </button>
              </div>
            )}

            {/* Right side: Utilities */}
            <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
              <button
                onClick={() => {
                  handleLeaveClick();
                }}
                className="text-[9px] xs:text-[10px] sm:text-xs font-black text-rose-500 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/15 px-1.5 py-1 sm:px-3 sm:py-1.5 xl:px-4 xl:py-2 rounded-xl border border-rose-500/15 shadow-sm cursor-pointer transition-all active:scale-95 flex items-center gap-1 uppercase tracking-wider shrink-0"
              >
                <LogOut className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                <span className="hidden xs:inline">
                  {gameState.status === "waiting"
                    ? t.game_leaveLobby
                    : t.game_leaveMatch}
                </span>
                <span className="xs:hidden">{t.game_leaveShort}</span>
              </button>

              {isAdmin && gameState && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowAdminControls(true);
                  }}
                  className="text-[9px] xs:text-[10px] sm:text-xs font-black px-1.5 py-1 sm:px-3 sm:py-1.5 xl:px-4 xl:py-2 rounded-xl border border-rose-500/50 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 transition-all cursor-pointer shadow-sm flex items-center gap-1 uppercase tracking-wider shrink-0"
                >
                  <ShieldAlert className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                  <span>{t.admin}</span>
                </button>
              )}

              <button
                onClick={() => {
                  setShowSettings(!showSettings);
                  setActiveReactTargetColor(null);
                }}
                className={`text-[9px] xs:text-[10px] sm:text-xs font-black px-1.5 py-1 sm:px-3 sm:py-1.5 xl:px-4 xl:py-2 rounded-xl border transition-all cursor-pointer shadow-sm flex items-center gap-1 uppercase tracking-wider shrink-0 ${
                  showSettings
                    ? "btn-accent border-white/20"
                    : "text-slate-300 border-slate-700 bg-slate-800 hover:border-slate-600 hover:bg-slate-700"
                }`}
              >
                <SettingsIcon
                  className={`w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 ${showSettings ? "animate-spin" : ""}`}
                  style={{ animationDuration: "4s" }}
                />
                <span className="hidden xs:inline">{t.settings}</span>
              </button>

              {/* Room Chat (online rooms only, v1.2.6) */}
              {gameState && !gameState.isOffline && (
                <button
                  onClick={() => {
                    setShowRoomChat(!showRoomChat);
                    setActiveReactTargetColor(null);
                  }}
                  className={`relative text-[9px] xs:text-[10px] sm:text-xs font-black px-1.5 py-1 sm:px-3 sm:py-1.5 xl:px-4 xl:py-2 rounded-xl border transition-all cursor-pointer shadow-sm flex items-center gap-1 uppercase tracking-wider shrink-0 ${
                    showRoomChat
                      ? "btn-accent border-white/20"
                      : "text-slate-300 border-slate-700 bg-slate-800 hover:border-slate-600 hover:bg-slate-700"
                  }`}
                  title={t.game_roomChatTitle}
                >
                  <MessageSquare className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-indigo-300" />
                  <span className="hidden xs:inline">{t.game_chatShort}</span>
                  {chatUnread > 0 && !showRoomChat && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                      {chatUnread > 9 ? '9+' : chatUnread}
                    </span>
                  )}
                </button>
              )}

              <button
                onClick={() => {
                  setShowGameRules(true);
                  setActiveReactTargetColor(null);
                }}
                className={`text-[9px] xs:text-[10px] sm:text-xs font-black px-1.5 py-1 sm:px-3 sm:py-1.5 xl:px-4 xl:py-2 rounded-xl border transition-all cursor-pointer shadow-sm flex items-center gap-1 uppercase tracking-wider shrink-0 ${
                  showGameRules
                    ? "btn-accent border-white/20"
                    : "text-slate-300 border-slate-700 bg-slate-800 hover:border-slate-600 hover:bg-slate-700"
                }`}
              >
                <Info className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-teal-400" />
                <span className="hidden xs:inline">{t.game_rulesShort}</span>
                <span className="xs:hidden">i</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Network Connection Loss Warning Overlay */}
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lobby-scope fixed inset-0 z-[10000] bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center"
          >
            <motion.div
              initial={{ scale: 0.9, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 15 }}
              className="bg-slate-900 border border-red-500/30 p-8 rounded-[32px] max-w-sm w-full flex flex-col items-center gap-4 shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-500 via-rose-500 to-amber-500 animate-pulse" />
              <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 animate-bounce">
                <WifiOff className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-black uppercase tracking-wider text-red-400">
                {t.game_connectionLost}
              </h2>
              <p className="text-sm text-slate-350 font-bold leading-normal">
                {t.game_connectionLostBody}
              </p>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono font-black mt-1">
                {t.game_reconnecting}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                <span className="text-[9px] font-bold uppercase tracking-widest text-red-300 font-mono">
                  {t.game_offlineMode}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real-time Global Error Banner / Quota Warning Notification */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="lobby-scope fixed top-4 md:top-6 left-1/2 -translate-x-1/2 z-[9999] flex justify-center pointer-events-none px-4 w-full max-w-xl"
          >
            <div className="bg-slate-950/95 backdrop-blur-md border border-rose-500/60 p-4 rounded-2xl shadow-2xl flex items-start gap-3 w-full pointer-events-auto justify-between animate-in slide-in-from-top-4 duration-300">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-rose-500/10 rounded-xl border border-rose-500/20 text-rose-400 shrink-0">
                  <AlertTriangle className="w-5 h-5 animate-pulse" />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-black uppercase tracking-wider text-rose-400 text-left">
                    {t.game_connectionAlert}
                  </span>
                  <p className="text-xs text-slate-300 font-medium leading-relaxed text-left break-words">
                    {error}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setError(null)}
                className="p-1 text-slate-500 hover:text-slate-300 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0 ml-2"
                title={t.game_dismissTitle}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real-time Color Swap Notification Dialog */}
      {gameState?.status === "waiting" &&
        gameState.colorSwapRequest &&
        (() => {
          const req = gameState.colorSwapRequest;
          const isFromMe = req.fromColor === myColor;
          const isToMe = req.toColor === myColor;

          if (isToMe) {
            return (
              <div className="lobby-scope fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-slate-900 border-2 border-indigo-500 rounded-3xl p-6 shadow-2xl max-w-sm w-full animate-in fade-in zoom-in-95 duration-200">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 text-indigo-400">
                      <ArrowLeftRight className="w-6 h-6 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black uppercase tracking-widest text-indigo-400">
                        {t.game_colorSwapTitle}
                      </h4>
                      <p className="text-xs text-slate-400">
                        {t.game_lobbySession}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-200 leading-relaxed mb-6 font-medium">
                    <strong className="text-white">{req.fromName}</strong>
                    {formatStr(t.game_swapRequestBody, { fromColor: colorName(req.fromColor), toColor: colorName(req.toColor) })}
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleRejectSwap}
                      className="py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-xl font-bold text-xs uppercase cursor-pointer transition-all active:scale-95"
                    >
                      {t.game_decline}
                    </button>
                    <button
                      onClick={handleAcceptSwap}
                      className="py-3 btn-accent rounded-xl font-bold text-xs uppercase cursor-pointer transition-all shadow-lg active:scale-95"
                    >
                      {t.game_acceptSwap}
                    </button>
                  </div>
                </div>
              </div>
            );
          }

          if (isFromMe) {
            return (
              <div className="lobby-scope fixed inset-x-4 top-4 md:top-6 z-50 flex justify-center pointer-events-none">
                <div className="bg-slate-900/95 backdrop-blur-md border border-indigo-500/50 p-4 rounded-2xl shadow-2xl flex items-center gap-4 max-w-md w-full pointer-events-auto justify-between animate-in slide-in-from-top-4 duration-300">
                  <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-ping" />
                    <p className="text-xs text-slate-300 font-medium">
                      {formatStr(t.game_swapWaiting, { name: req.toName })}
                    </p>
                  </div>
                  <button
                    onClick={handleRejectSwap}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-400 hover:text-white font-bold uppercase rounded-lg cursor-pointer transition-all border border-slate-700 shrink-0"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            );
          }

          return null;
        })()}

      {/* 3-COLUMN DESKTOP WORKSPACE WRAPPER */}
      {/* v1.4.13: NO lobby-scope on this wrapper — the middle section
          (with <Board>) is a child of it, and the board subtree must
          keep its original slate palette (see index.css). Only the two
          waiting-room columns below carry lobby-scope: Board is never
          mounted while status === 'waiting', so they can follow the
          lobby theme. This also finally activates the v1.4.12
          .badge-solid rules here: they require a .lobby-scope
          ancestor, which the game branch never had. */}
      <div className="w-full max-w-[1600px] mx-auto flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-6 xl:gap-8 mt-2 px-1 sm:px-4">
        {/* LEFT COLUMN: GAME ROOM INFO (Only display during waiting lobby state) */}
        {/* v1.4.13: lobby-scope — no board is mounted while waiting, so
            this column follows the lobby theme (and activates the
            v1.4.12 .badge-solid rules for the game badge / game-switch
            button inside it). */}
        {gameState.status === "waiting" && (
          <div className="lobby-scope w-full lg:flex-1 max-w-lg flex flex-col gap-4 animate-fade-in h-full">
            {/* Holographic Game Code & Stake Intel */}
            <div className="bg-slate-950/90 backdrop-blur-2xl border border-slate-800/90 rounded-[32px] p-6 sm:p-7 shadow-[0_20px_50px_rgba(0,0,0,0.7)] flex flex-col gap-5 h-full flex-1 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 blur-[100px] rounded-full pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-500/10 blur-[100px] rounded-full pointer-events-none" />

              <div className="flex items-center justify-between relative z-10">
                <span className="badge-solid text-sm text-white font-black uppercase tracking-wider flex items-center gap-1.5 bg-indigo-600 border border-indigo-500/40 px-3.5 py-1.5 rounded-xl shadow-sm">
                  <Hash className="w-4 h-4 text-white" /> {gameState.gameType ? gameState.gameType.toUpperCase() : "LUDO"} {t.game_arenaSuffix}
                </span>
                {isHost && (
                  <button
                    onClick={() => { playMenuClickSound(); setShowChangeGamePanel(prev => !prev); }}
                    className="badge-solid text-sm btn-accent hover:scale-105 border border-white/20 font-black px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <SettingsIcon className="w-4 h-4" />
                    <span>{t.game_switchGame}</span>
                  </button>
                )}
              </div>

              {/* Real-time Inline Game Changer Panel */}
              {isHost && showChangeGamePanel && (
                <div className="bg-slate-900/95 border border-indigo-500/40 p-4 rounded-2xl space-y-3 animate-fade-in relative z-20 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase text-indigo-300 tracking-wider">
                      {t.game_selectGameSwitch}
                    </span>
                    <button
                      onClick={() => setShowChangeGamePanel(false)}
                      className="text-[10px] text-slate-400 hover:text-white transition cursor-pointer inline-flex items-center gap-1"
                    >
                      {t.game_close} <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {([
                      { id: 'ludo', name: gameName(t, 'ludo'), icon: Dices, iconClassName: 'text-white' },
                      { id: 'snakes', name: gameName(t, 'snakes'), icon: Worm, iconClassName: 'text-green-400' },
                      { id: 'chess', name: gameName(t, 'chess'), icon: Crown, iconClassName: 'text-amber-400' },
                      { id: 'shogi', name: gameName(t, 'shogi'), icon: ShogiPieceIcon, iconClassName: 'text-amber-300' },
                      { id: 'checkers', name: gameName(t, 'checkers'), icon: Flag, iconClassName: 'text-slate-100' },
                      { id: 'connect4', name: gameName(t, 'connect4'), icon: Circle, iconClassName: 'text-red-500', fill: 'currentColor' },
                      { id: 'xox', name: gameName(t, 'xox'), icon: X, iconClassName: 'text-red-500' },
                      { id: 'reversi', name: gameName(t, 'reversi'), icon: Circle, iconClassName: 'text-white', fill: 'currentColor' },
                      { id: 'gomoku', name: gameName(t, 'gomoku'), icon: Circle, iconClassName: 'text-slate-500', fill: 'currentColor' },
                      { id: 'memory', name: gameName(t, 'memory'), icon: Brain, iconClassName: 'text-pink-400' },
                      { id: 'dots', name: gameName(t, 'dots'), icon: Pencil, iconClassName: 'text-yellow-400' },
                      { id: 'bingo', name: gameName(t, 'bingo'), icon: Hash, iconClassName: 'text-cyan-400' },
                      { id: 'find', name: gameName(t, 'find'), icon: Search, iconClassName: 'text-sky-400' },
                      { id: 'go', name: gameName(t, 'go'), icon: Circle, iconClassName: 'text-slate-200', fill: 'currentColor' },
                      { id: 'word', name: gameName(t, 'word'), icon: Type, iconClassName: 'text-emerald-400' },
                      { id: 'quoridor', name: gameName(t, 'quoridor'), icon: BrickWall, iconClassName: 'text-orange-400' },
                      { id: 'sos', name: gameName(t, 'sos'), icon: Siren, iconClassName: 'text-red-500' },
                      { id: 'mahjong', name: gameName(t, 'mahjong'), icon: MahjongTileIcon, iconClassName: 'text-slate-100' },
                    ] as { id: string; name: string; icon: LucideIcon; iconClassName: string; fill?: string }[]).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={async () => {
                          try {
                            await handleChangeGameType(g.id as any);
                            setShowChangeGamePanel(false);
                          } catch (err) {
                            console.error("Change game error:", err);
                          }
                        }}
                        className={`p-2.5 rounded-xl border flex items-center gap-2 transition duration-200 text-left cursor-pointer text-xs font-bold
                          ${gameState.gameType === g.id
                            ? 'btn-accent border-white/20'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:border-slate-700'
                          }
                        `}
                      >
                        <g.icon className={`w-4 h-4 shrink-0 ${g.iconClassName}`} fill={g.fill} />
                        <span>{g.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 3D Illuminated Room Code Display */}
              <div className="flex flex-col gap-3 relative z-10">
                <div className="relative group">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-amber-500 to-yellow-500 rounded-2xl blur opacity-30 group-hover:opacity-60 transition duration-300" />
                  <div className="relative bg-slate-950 text-amber-400 text-4xl sm:text-5xl font-black py-4 px-4 rounded-2xl tracking-[0.25em] border border-amber-500/40 shadow-[inset_0_0_25px_rgba(245,158,11,0.15)] text-center uppercase font-mono">
                    {gameState.inviteCode || gameState.roomId}
                  </div>
                </div>

                <div className="flex flex-row items-center gap-3 w-full">
                  <button
                    onClick={handleCopyCodeOnly}
                    className={`flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer border font-black text-xs uppercase tracking-wider active:scale-95 shadow-md
                      ${copiedCode ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200"}
                    `}
                    title={t.game_copyCodeTitle}
                  >
                    {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4 text-amber-400" />}
                    {copiedCode ? t.game_codeCopied : t.game_copyCode}
                  </button>
                  <button
                    onClick={handleCopyLink}
                    className={`flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer border font-black text-xs uppercase tracking-wider active:scale-95 shadow-md
                      ${copiedLink ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "btn-accent border-white/20"}
                    `}
                    title={t.game_copyLinkTitle}
                  >
                    {copiedLink ? <Check className="w-4 h-4" /> : <Link className="w-4 h-4" />}
                    {copiedLink ? t.game_linkCopied : t.game_copyLink}
                  </button>
                </div>
              </div>

              {/* Match Stake & Pool Reward HUD */}
              {gameState.entryFee !== undefined && gameState.entryFee > 0 && (
                <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 flex flex-col gap-2.5 shadow-inner select-none relative z-10">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5 text-amber-400" /> {t.game_matchEntryFee}
                    </span>
                    <span className="text-amber-400 font-mono font-black text-xs sm:text-sm flex items-center gap-1">
                      <NjMoneyIcon className="w-4 h-4 shrink-0" />
                      <span>{formatCoinsLocal(gameState.entryFee)} NJ</span>
                    </span>
                  </div>
                  <div className="border-t border-slate-800"></div>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                    <span className="flex items-center gap-1.5 text-emerald-400 font-black">
                      <Trophy className="w-3.5 h-3.5" /> {t.game_totalPoolReward}
                    </span>
                    <span className="text-emerald-400 font-mono font-black text-sm sm:text-base flex items-center gap-1">
                      <NjMoneyIcon className="w-4 h-4 shrink-0" />
                      <span>{formatCoinsLocal((typeof gameState.feePoolCount === 'number' ? gameState.feePoolCount : activePlayers.length) * gameState.entryFee)} NJ</span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CENTER COLUMN: PLAYERS JOINED (Only display during waiting lobby state) */}
        {gameState.status === "waiting" && (
          <div className="w-full lg:flex-1 max-w-lg flex flex-col gap-4 animate-fade-in h-full">
            {/* 4-Player Arena Pods */}
            <div className="bg-slate-950/90 backdrop-blur-2xl border border-slate-800/90 rounded-[32px] p-6 sm:p-7 shadow-[0_20px_50px_rgba(0,0,0,0.7)] flex flex-col gap-4 h-full flex-1 relative overflow-hidden">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-indigo-400" />
                  <span>{formatStr(t.game_arenaRoster, { count: activePlayers.length })}</span>
                </h3>
                <span className="text-xs font-black uppercase px-3 py-1 rounded-full bg-indigo-600 border border-indigo-500/40 text-white inline-flex items-center gap-1">
                  {activePlayers.length >= 2 ? (
                    <><Zap className="w-3 h-3 text-white" /> {t.game_readyToLaunch}</>
                  ) : (
                    <><Hourglass className="w-3 h-3" /> {t.game_waitingSecondPlayer}</>
                  )}
                </span>
              </div>

              {/* 4 Colored Player Pods */}
              <div className="space-y-2.5">
                {(["red", "green", "yellow", "blue"] as Color[]).map((col) => {
                  const p = gameState.players[col];
                  const colStyles = {
                    red: {
                      bg: "bg-red-950/40 border-red-500/40 text-red-200 shadow-red-950/30",
                      badge: "bg-red-500 ring-red-400",
                      glow: "text-red-400",
                    },
                    green: {
                      bg: "bg-emerald-950/40 border-emerald-500/40 text-emerald-200 shadow-emerald-950/30",
                      badge: "bg-emerald-500 ring-emerald-400",
                      glow: "text-emerald-400",
                    },
                    yellow: {
                      bg: "bg-amber-950/30 border-amber-500/40 text-amber-200 shadow-amber-950/30",
                      badge: "bg-amber-500 ring-amber-400",
                      glow: "text-amber-400",
                    },
                    blue: {
                      bg: "bg-blue-950/40 border-blue-500/40 text-blue-200 shadow-blue-950/30",
                      badge: "bg-blue-500 ring-blue-400",
                      glow: "text-blue-400",
                    },
                  }[col];

                  const isHostPlayer = p?.isHost;
                  const isMySelf = p?.id === userId;

                  if (!p) {
                    return (
                      <div
                        key={`col-${col}`}
                        className="p-3.5 bg-slate-900/40 border border-dashed border-slate-800 rounded-2xl flex items-center justify-between text-slate-500 transition-all hover:border-slate-700 hover:bg-slate-900/60"
                      >
                        <span className="text-xs capitalize font-bold flex items-center gap-2.5 text-slate-400">
                          <span className={`w-3.5 h-3.5 rounded-full ${colStyles.badge} opacity-40`} />
                          <span>{formatStr(t.game_slotAvailable, { color: colorName(col) })}</span>
                        </span>
                        <span className="text-xs uppercase font-black tracking-widest text-slate-300 bg-slate-950 px-2 py-0.5 rounded-lg border border-slate-800">
                          {t.game_openPod}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={`col-${col}`}
                      className={`p-3.5 border rounded-2xl flex items-center justify-between transition-all shadow-md ${colStyles.bg}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {p.photoURL ? (
                          <img
                            src={p.photoURL}
                            alt={p.name}
                            className={`w-7 h-7 rounded-full object-cover ring-2 shrink-0 ${colStyles.badge}`}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span
                            className={`w-4 h-4 rounded-full ring-2 ring-white/20 ${colStyles.badge} shadow-sm shrink-0`}
                          />
                        )}
                        <span className="font-extrabold truncate text-xs sm:text-sm flex items-center gap-1.5 capitalize text-white min-w-0">
                          {(() => {
                            const badge = getActivePlayerBadge(p.gamesPlayed ?? 0, (p as any).selectedBadgeKey);
                            return (
                              <img
                                src={badge.icon}
                                alt={badgeDisplayLabel(badge.label, t)}
                                title={badgeDisplayLabel(badge.label, t)}
                                className="w-4 h-4 shrink-0 animate-bounce object-contain"
                              />
                            );
                          })()}
                          <span className="min-w-0 truncate">{p.name}</span>
                          {p.countryFlag && (
                            <span className="ml-0.5 select-none inline-flex" title={p.countryName || t.game_countryTitle}>
                              <FlagIcon code={p.countryFlag} className="w-4 h-3 object-cover rounded-[1px]" />
                            </span>
                          )}
                          {isMySelf && (
                            <span className="text-[9px] font-black uppercase text-white bg-indigo-600 border border-indigo-500/40 px-1.5 py-0.5 rounded-md">
                              {t.game_youBadge}
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {gameState.entryFee !== undefined && gameState.entryFee > 0 && (
                          <span
                            className="bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono font-black text-[10px] px-2 py-0.5 rounded-lg flex items-center gap-1 mr-1 shadow-sm"
                            title={formatStr(t.game_stakedTitle, { name: p.name, fee: gameState.entryFee })}
                          >
                            <NjMoneyIcon className="w-3 h-3 shrink-0" />
                            <span>{gameState.entryFee}</span>
                          </span>
                        )}

                        {!isMySelf && myColor && (
                          <button
                            onClick={() => handleRequestSwap(col, p.name)}
                            disabled={!!gameState.colorSwapRequest}
                            className="px-2 py-1 text-[10px] rounded-lg btn-accent disabled:opacity-30 disabled:cursor-not-allowed border border-white/20 font-black flex items-center gap-1 cursor-pointer transition-all active:scale-95 shadow-sm shrink-0"
                            title={formatStr(t.game_requestSwapTitle, { name: p.name })}
                          >
                            <ArrowLeftRight className="w-2.5 h-2.5" />
                          </button>
                        )}

                        {isHost && !isMySelf && (
                          <>
                            <button
                              onClick={() => {
                                setConfirmDialog({
                                  isOpen: true,
                                  title: t.game_transferHostTitle,
                                  message: formatStr(t.game_transferHostMsg, { name: p.name }),
                                  onConfirm: () => transferHost(gameState.roomId, col),
                                });
                              }}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 shadow-sm transition-all cursor-pointer"
                              title={formatStr(t.game_makeHostTitle, { name: p.name })}
                            >
                              <Crown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setConfirmDialog({
                                  isOpen: true,
                                  title: t.game_kickPlayerTitle,
                                  message: formatStr(t.game_kickPlayerMsg, { name: p.name }),
                                  onConfirm: () => kickPlayer(gameState.roomId, col),
                                });
                              }}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-rose-400 hover:text-white border border-slate-700 shadow-sm transition-all cursor-pointer"
                              title={formatStr(t.game_kickTitle, { name: p.name })}
                            >
                              <LogOut className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}

                        {isHostPlayer && (
                          <span
                            className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-sm flex items-center gap-1 text-[10px] font-black uppercase"
                            title={t.game_hostBadge}
                          >
                            <Crown className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Host Launch Battle Button */}
              <div className="mt-4 pt-3 border-t border-slate-800">
                {isHost ? (
                  <button
                    id="btn-host-start"
                    onClick={handleStartGame}
                    disabled={activePlayers.length < (gameState.gameType === 'mahjong' ? 4 : 2)}
                    className="w-full py-4 btn-accent font-black rounded-2xl shadow-xl cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm uppercase tracking-wider hover:scale-[1.01] active:scale-[0.99]"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <Rocket className="w-4 h-4" />
                    <span>{formatStr(t.game_launchBattle, { count: activePlayers.length })}</span>
                  </button>
                ) : (
                  <div className="p-3.5 bg-slate-900 border border-slate-800 text-center rounded-2xl text-xs font-bold text-slate-400 animate-pulse">
                    <Hourglass className="w-3.5 h-3.5 inline mr-1.5 align-[-2px]" /> {t.game_waitingHostLaunch}
                  </div>
                )}
                {activePlayers.length < 2 && isHost && gameState.gameType !== 'mahjong' && (
                  <p className="text-[10px] text-amber-400 font-bold text-center mt-2">
                    {t.game_needTwoPlayers}
                  </p>
                )}
                {gameState.gameType === 'mahjong' && activePlayers.length < 4 && (
                  <p className="text-[10px] text-amber-400 font-bold text-center mt-2">
                    {t.mj_needFour} ({activePlayers.length}/4)
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MIDDLE SECTION - THE LUDO BOARD & PLAY CONTROLS */}
        {gameState.status !== "waiting" && (
          <div className={`flex-grow flex flex-col items-center justify-start lg:justify-center w-full select-none max-w-[1750px] mx-auto animate-fade-in animate-duration-300 ${gameState.gameType === 'mahjong' ? 'gap-2 p-1 sm:p-2' : 'gap-6 p-2 sm:p-4 md:p-6'}`}>
            {/* LUDO BOARD ROW */}
            <div className="flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-16 xl:gap-24 w-full">
              {/* Victory screen moved to the bottom */}

              {/* Game Info/Rules Modal */}
              {showGameRules && gameState && (
                <GameInfoModal
                  gameType={gameState.gameType}
                  onClose={() => setShowGameRules(false)}
                />
              )}

              {/* Draw Request Popup */}
              {gameState?.drawOffer && gameState.drawOffer !== myColor && myColor && (
                <div className="lobby-scope fixed inset-0 z-[18000] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in">
                  <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 md:p-8 max-w-sm w-full shadow-2xl flex flex-col items-center text-center">
                    <div className="w-16 h-16 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-4 border border-indigo-500/20">
                      <Handshake className="w-8 h-8" />
                    </div>
                    <h3 className="text-xl font-black text-indigo-300 uppercase tracking-widest mb-2">{t.game_drawRequest}</h3>
                    <p className="text-sm text-slate-300 mb-6 font-medium">{t.game_drawOffered}</p>
                    <div className="flex flex-row items-center gap-4 w-full">
                      <button onClick={handleDeclineDraw} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl border border-slate-600 transition-all uppercase text-xs tracking-wider">
                        {t.game_decline}
                      </button>
                      <button onClick={handleAcceptDraw} className="flex-1 py-3 btn-accent font-bold rounded-xl border border-white/20 transition-all uppercase text-xs tracking-wider">
                        {t.game_acceptDraw}
                      </button>
                    </div>
                  </div>
                </div>
              )}


              {/* The beautiful Ludo 15x15 board */}
              <div className={`flex flex-col items-center justify-center relative flex-shrink-0 animate-fade-in animate-duration-300 w-full ${gameState.gameType === 'mahjong' ? 'mt-0.5 mb-0.5 max-w-[640px]' : 'mt-14 xs:mt-16 sm:mt-18 md:mt-20 lg:my-24 xl:my-28 mb-14 xs:mb-16 sm:mb-18 md:mb-20 max-w-[82vw] xs:max-w-[80vw] sm:max-w-[85vw] md:max-w-[75vh] lg:max-w-[80vh] xl:max-w-[85vh]'}`}>
                
                {/* 20 Seconds Turn Timing Header removed to be placed on player profile */}

                {gameState.gameType === 'mahjong' && gameState.status !== "waiting" && renderMahjongPlayerBar()}
                <div
                  className={`w-full ${gameState?.gameType === 'mahjong' ? '' : 'aspect-square'} flex flex-col items-center justify-center relative flex-shrink-0`}
                >
                
              {(gameState?.adminPaused || (myColor && gameState?.players?.[myColor]?.adminPaused)) && (
                <div className="lobby-scope absolute inset-0 bg-slate-950/75 backdrop-blur-sm rounded-3xl z-[150] flex flex-col items-center justify-center gap-4 p-6 text-center select-none animate-fade-in">
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-rose-600 text-white font-black px-6 py-3 rounded-full shadow-2xl border-4 border-rose-900/50 flex items-center gap-3 uppercase tracking-widest text-sm sm:text-base"
                  >
                    <ShieldAlert className="w-6 h-6 animate-pulse" />
                    {gameState?.adminPaused ? t.game_pausedByAdmin : t.game_pausedByAdminYou}
                  </motion.div>
                  <p className="text-xs font-bold text-slate-400 max-w-xs uppercase tracking-wider">
                    {t.game_pausedFrozen}
                  </p>
                </div>
              )}

              {/* 2-Player Reconnect Pause Banner */}
              {!gameState?.isOffline && (gameState?.isPausedForReconnect || (
                (Object.values(gameState?.players || {}) as (Player | null)[]).filter(p => p !== null).length === 2 &&
                (Object.values(gameState?.players || {}) as (Player | null)[]).some(p => p && p.isLeft && !p.forfeited)
              )) && !gameState?.winner && (
                <div className="lobby-scope absolute inset-0 bg-slate-950/90 backdrop-blur-md rounded-3xl z-[160] flex flex-col items-center justify-center gap-4 p-6 text-center select-none animate-fade-in border-2 border-amber-500/40 shadow-[0_0_50px_rgba(245,158,11,0.3)]">
                  {(() => {
                    const disconnectedPlayer = (Object.values(gameState?.players || {}) as (Player | null)[]).find(p => p && p.isLeft && !p.forfeited);
                    const remainingSec = disconnectedPlayer?.leftAt ? Math.max(0, 60 - Math.floor((nowTime - disconnectedPlayer.leftAt) / 1000)) : 60;
                    return (
                      <>
                        <motion.div
                          initial={{ scale: 0.9, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="bg-amber-600/90 text-white font-black px-6 py-3 rounded-full shadow-2xl border-2 border-amber-300 flex items-center gap-3 uppercase tracking-widest text-xs sm:text-sm"
                        >
                          <WifiOff className="w-5 h-5 animate-pulse text-amber-200" />
                          {formatStr(t.game_waitingReconnect, { sec: remainingSec })}
                        </motion.div>
                        <p className="text-xs font-bold text-slate-300 max-w-xs uppercase tracking-wider">
                          {t.game_reconnectPaused}
                        </p>
                        <div className="w-56 h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700 shadow-inner">
                          <div 
                            className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 transition-all duration-1000"
                            style={{ width: `${(remainingSec / 60) * 100}%` }}
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
              <Board gameState={gameState}
                  roomId={activeRoomId || ""}
                  myColor={myColor}
                  onMoveToken={handleMoveToken}
                  onXoxMove={handleXoxMove}
                  onChessMove={handleChessMove}
                  onShogiMove={handleShogiMove}
                  onConnect4Move={handleConnect4Move}
                  onCheckersMove={handleCheckersMove}
                    onReversiMove={handleReversiMove}
                    onGomokuMove={handleGomokuMove}
                    onMemoryMove={handleMemoryMove}
                    onDotsMove={handleDotsMove}
                  onBingoMove={handleBingoMove}
                  onFindMove={handleFindMove}
                  onGoMove={handleGoMove}
                  onGoPass={handleGoPass}
                  onWordFind={handleWordMove}
                  onQuoridorMove={handleQuoridorMove}
                  onSOSMove={handleSOSMove}
                  onMahjongMove={handleMahjongMove}
                  sosSelectedLetter={sosSelectedLetter}
                  quoridorActionMode={quoridorActionMode}
                  setQuoridorActionMode={setQuoridorActionMode}
                  canMove={isMyTurn}
                  timeLeft={timeLeft}
                  showMemoryHints={showMemoryHints}
                  isDiceSpinning={isDiceSpinning}
                  dotsLineMode={dotsLineMode}
                  globalSettings={globalSettings}
                  isAdmin={isAdmin}
                />
                {/* Real-time floating player badges at matching corners with generous legibility gaps */}
                {gameState.status !== "waiting" && gameState.gameType !== 'mahjong' && (
                  <>
                    {/* Top Left */}
                    {renderCornerBadge(
                      seatingMap.topLeft,
                      "lobby-scope absolute -top-24 sm:-top-28 2xl:top-6 -left-2 sm:-left-4 2xl:-left-28",
                    )}
                    {/* Top Right */}
                    {renderCornerBadge(
                      seatingMap.topRight,
                      "lobby-scope absolute -top-24 sm:-top-28 2xl:top-6 -right-2 sm:-right-4 2xl:-right-28",
                    )}
                    {/* Bottom Left */}
                    {renderCornerBadge(
                      seatingMap.bottomLeft,
                      "lobby-scope absolute -bottom-24 sm:-bottom-28 2xl:bottom-6 -left-2 sm:-left-4 2xl:-left-28",
                    )}
                    {/* Bottom Right */}
                    {renderCornerBadge(
                      seatingMap.bottomRight,
                      "lobby-scope absolute -bottom-24 sm:-bottom-28 2xl:bottom-6 -right-2 sm:-right-4 2xl:-right-28",
                    )}
                  </>
                )}

                {/* Reaction (GIF / custom sticker) overlay: shown over the
                    center of the board, with the sender's avatar + name
                    pinned to its top-left corner so it is clear who sent
                    it. Driven by visibleReactions (observation-time
                    based, deduped in useMainGameLogic), so a sticker
                    shows for the full REACTION_DISPLAY_MS whenever this
                    client first sees it — sender included, via
                    optimistic display. */}
                {(() => {
                  const entries = (["green", "yellow", "red", "blue"] as Color[])
                    .map((color) => ({ color, reaction: visibleReactions[color] }))
                    .filter((e) => e.reaction?.senderColor && e.reaction?.imageUrl);
                  return entries.map(({ reaction }, idx) => {
                    const senderColor = reaction!.senderColor as Color;
                    const sender = gameState.players[senderColor];
                    const senderName = sender?.name || senderColor;
                    // One reaction sits dead-center on the board;
                    // simultaneous ones fan out in a small 2x2 grid
                    // around the center so they don't fully overlap.
                    const offsets = entries.length === 1
                      ? [{ x: 0, y: 0 }]
                      : [{ x: -76, y: -64 }, { x: 76, y: -64 }, { x: -76, y: 64 }, { x: 76, y: 64 }];
                    const off = offsets[idx] || { x: 0, y: 0 };
                    return (
                      <motion.div
                        key={`reaction-${reaction!.key}`}
                        initial={{ x: "-50%", y: "-50%", scale: 0.6, opacity: 0 }}
                        animate={{
                          x: "-50%",
                          y: "-50%",
                          scale: [0.6, 1.12, 1, 1, 0.95],
                          opacity: [0, 1, 1, 1, 0],
                        }}
                        transition={{
                          duration: REACTION_DISPLAY_MS / 1000,
                          times: [0, 0.18, 0.3, 0.85, 1],
                          ease: "easeOut",
                        }}
                        style={{ left: `calc(50% + ${off.x}px)`, top: `calc(50% + ${off.y}px)` }}
                        className="absolute z-[150] pointer-events-none select-none"
                      >
                        <div className="relative">
                          <img
                            src={reaction!.imageUrl}
                            alt={t.game_stickerCustom}
                            className="w-28 h-28 sm:w-36 sm:h-36 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.6)]"
                            referrerPolicy="no-referrer"
                          />
                          {/* Sender chip on the top-left corner */}
                          <div className="absolute -top-3 -left-3 flex items-center gap-1.5 pl-0.5 pr-2.5 py-0.5 rounded-full bg-slate-950/85 border border-white/25 shadow-lg backdrop-blur-sm">
                            {sender?.photoURL ? (
                              <img
                                src={sender.photoURL}
                                alt={senderName}
                                className="w-6 h-6 rounded-full object-cover shrink-0"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[11px] font-black text-white ${senderColor === 'red' ? 'bg-red-500' : senderColor === 'blue' ? 'bg-blue-500' : senderColor === 'green' ? 'bg-green-500' : 'bg-yellow-500'}`}>
                                {senderName.slice(0, 1)}
                              </span>
                            )}
                            <span className="text-[11px] sm:text-xs font-bold text-white max-w-[7rem] truncate">{senderName}</span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  });
                })()}

                {/* Real-time Flying Quick Chat Overlay */}
                {activeFlyingChat && (() => {
                  const qc = activeFlyingChat;
                  const senderColor = qc.senderColor;
                  const targetColor = qc.targetColor;
                  const senderPlayer = gameState.players[senderColor as Color];
                  const targetPlayer = targetColor ? gameState.players[targetColor as Color] : null;
                  const senderName = senderPlayer?.name || senderColor;
                  const targetName = targetPlayer?.name || targetColor;

                  const startPos = badgeCenters[senderColor as Color] || { x: "10%", y: "105%" };
                  const endPos = (targetColor && badgeCenters[targetColor as Color]) ? badgeCenters[targetColor as Color] : { x: "50%", y: "50%" };

                  return (
                    <motion.div
                      key={`flying-qc-${qc.id}`}
                      initial={{
                        left: startPos.x,
                        top: startPos.y,
                        scale: 0.3,
                        opacity: 0,
                      }}
                      animate={{
                        left: [startPos.x, endPos.x, endPos.x],
                        top: [startPos.y, endPos.y, endPos.y],
                        scale: [0.3, 1.35, 1.1, 1.1, 0.8],
                        opacity: [0, 1, 1, 1, 0],
                      }}
                      transition={{
                        duration: 3.2,
                        times: [0, 0.4, 0.7, 0.85, 1],
                        ease: "easeOut",
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-[300] pointer-events-none select-none flex items-center justify-center"
                    >
                      <div className="flex items-center gap-2 sm:gap-2.5 px-4 py-2.5 sm:px-6 sm:py-3.5 rounded-2xl bg-gradient-to-r from-slate-950 via-indigo-950 to-purple-950 border-2 border-indigo-400 text-white font-black text-xs sm:text-sm md:text-base shadow-[0_0_40px_rgba(99,102,241,1)] backdrop-blur-md animate-bounce whitespace-nowrap">
                        <div className="flex items-center gap-1.5 bg-indigo-900/60 px-2 py-0.5 rounded-lg border border-indigo-400/40 text-[10px] sm:text-xs">
                          <span className={`w-2.5 h-2.5 rounded-full ${senderColor === 'red' ? 'bg-red-500' : senderColor === 'blue' ? 'bg-blue-500' : senderColor === 'green' ? 'bg-green-500' : 'bg-yellow-400'}`} />
                          <span className="font-bold">{senderName}</span>
                          {targetName && (
                            <>
                              <ArrowRight className="w-3 h-3 text-indigo-300" />
                              <span className={`w-2.5 h-2.5 rounded-full ${targetColor === 'red' ? 'bg-red-500' : targetColor === 'blue' ? 'bg-blue-500' : targetColor === 'green' ? 'bg-green-500' : 'bg-yellow-400'}`} />
                              <span className="font-bold">{targetName}</span>
                            </>
                          )}
                        </div>
                        <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                        <span className="tracking-wide drop-shadow-md text-white font-extrabold">{qc.text}</span>
                      </div>
                    </motion.div>
                  );
                })()}
              </div>


              
              {/* Chess & Checkers Draw Controls */}
              {(gameState.gameType === 'chess' || gameState.gameType === 'checkers') && myColor && (
                <div className="flex flex-row items-center justify-center gap-4 mt-32 xs:mt-36 sm:mt-40 lg:mt-8 w-full max-w-sm z-50 relative">

                  <button
                    onClick={handleDrawRequest}
                    disabled={gameState.status === 'finished' || isDrawCooldown || gameState.drawOffer === myColor}
                    className="flex-1 py-3 bg-slate-900/80 hover:bg-slate-800 text-indigo-300 font-bold rounded-xl border border-indigo-500/30 transition-all uppercase text-xs tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {gameState.drawOffer === myColor ? (
                      <span className="inline-flex items-center justify-center gap-1.5"><Hourglass className="w-3.5 h-3.5" /> {t.game_drawWaiting}</span>
                    ) : isDrawCooldown ? (
                      <span className="inline-flex items-center justify-center gap-1.5"><Hourglass className="w-3.5 h-3.5" /> {t.game_drawWait}</span>
                    ) : (
                      <span className="inline-flex items-center justify-center gap-1.5"><Handshake className="w-4 h-4" /> {t.game_drawButton}</span>
                    )}
                  </button>
                </div>
              )}
              </div>

              {/* RIGHT side: Dice panel (Desktop only) */}
              {/* v1.4.13: lobby-scope — sibling of the board container,
                  never an ancestor of <Board>, so the panel follows the
                  active theme without touching board colors. */}
              {gameState.status === "playing" && (
                <div className="lobby-scope hidden lg:flex flex-col items-center justify-center py-2 lg:py-8 gap-6 min-w-[260px] animate-fade-in animate-duration-300">
                  {!gameState.isOffline && (
                    <div className="flex flex-col items-center justify-center bg-slate-900/65 p-6 xl:p-8 rounded-3xl border border-slate-755 shadow-2xl backdrop-blur-md select-none w-full animate-fade-in animate-duration-300">
                      <div className="flex flex-row items-center justify-center gap-6 w-full">
                        
                        {isAdmin && gameState.gameType === 'memory' && (
                          renderAdminMemoryPeek()
                        )}

              {gameState.gameType === 'dots' && (
                            <div className="flex gap-1.5 mt-2 mb-2 w-full">
                              <button
                                onClick={() => setDotsLineMode('h')}
                                className={`font-black tracking-tight px-2 py-1.5 text-[9px] sm:text-[11px] rounded-md border flex items-center justify-center gap-1 cursor-pointer select-none active:scale-90 transition-all outline-none shadow-xs leading-none w-full ${dotsLineMode === 'h' ? 'btn-accent border-white/20' : 'bg-slate-900/80 hover:bg-slate-800 border-slate-700 text-slate-300'}`}
                              >
                                <MoveHorizontal className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDotsLineMode('v')}
                                className={`font-black tracking-tight px-2 py-1.5 text-[9px] sm:text-[11px] rounded-md border flex items-center justify-center gap-1 cursor-pointer select-none active:scale-90 transition-all outline-none shadow-xs leading-none w-full ${dotsLineMode === 'v' ? 'btn-accent border-white/20' : 'bg-slate-900/80 hover:bg-slate-800 border-slate-700 text-slate-300'}`}
                              >
                                <MoveVertical className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        {gameState.gameType === 'ludo' || gameState.gameType === 'snakes' ? (
                          <div className="flex flex-col items-center gap-2">
                            <div className="scale-135 my-6">
                              <Dice
                                value={gameState.diceValue || 1}
                                isRolling={isDiceSpinning}
                                canRoll={isMyTurn && !gameState.hasRolled}
                                onRoll={handleRollDice}
                                color={gameState.turn}
                                hasRolled={gameState.hasRolled}
                                updatedAt={gameState.updatedAt}
                                compact={false}
                                isActiveTurn={true}
                                diceSkin={
                                  gameState.players[gameState.turn]?.diceSkin || (gameState.isOffline || myColor === gameState.turn ? selectedDiceSkin : null) || 'classic'
                                }
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-row items-center gap-3 my-6">
                            <div className="py-4 px-6 bg-indigo-950/40 border border-indigo-500/45 rounded-2xl flex flex-col items-center justify-center gap-2 shadow-lg shadow-indigo-500/10 min-w-[200px]">
                              <span className="text-sm font-black text-indigo-400 tracking-wide uppercase flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${
                                  gameState.turn === 'red' ? 'bg-red-500'
                                    : gameState.turn === 'green' ? 'bg-green-500'
                                    : gameState.turn === 'yellow' ? 'bg-yellow-400'
                                    : 'bg-blue-500'
                                } animate-pulse`} />
                                {gameState.gameType?.toUpperCase()} {t.game_activeLabel}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowGameRules(true);
                                    setActiveReactTargetColor(null);
                                  }}
                                  className="w-5 h-5 rounded-full bg-indigo-500/25 hover:bg-indigo-500/55 text-indigo-200 hover:text-white flex items-center justify-center border border-indigo-500/35 text-[11px] font-black font-serif cursor-pointer transition-all ml-1"
                                  title={t.game_rulesInfoTitle}
                                >
                                  i
                                </button>
                              </span>
                            </div>

                            {gameState.gameType === 'sos' && gameState.status === 'playing' && (isMyTurn || gameState.isOffline) && (
                              <div className="flex flex-col gap-1.5 bg-indigo-950/20 border border-indigo-500/15 p-2 rounded-2xl shadow-md animate-fade-in">
                                <span className="text-[10px] uppercase font-bold text-slate-400 text-center tracking-wider block">{t.game_placeLetter}</span>
                                <div className="flex gap-1.5">
                                  {(['S', 'O'] as const).map(letter => (
                                    <button
                                      key={letter}
                                      type="button"
                                      onClick={() => setSosSelectedLetter(letter)}
                                      className={`w-10 h-10 rounded-xl text-lg font-black transition-all flex items-center justify-center cursor-pointer border ${
                                        sosSelectedLetter === letter
                                          ? 'btn-accent border-white/20 shadow-md scale-105'
                                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                                      }`}
                                    >
                                      {letter}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {gameState.gameType === 'reversi' && gameState.status === 'playing' && myColor && (isMyTurn || gameState.isOffline) && getReversiLegalMoves(gameState.reversiBoard || Array(64).fill(null), myColor).length === 0 && (
                              <div className="flex flex-col gap-1.5 bg-indigo-950/20 border border-indigo-500/15 p-2 rounded-2xl shadow-md animate-fade-in">
                                <span className="text-[10px] uppercase font-bold text-slate-400 text-center tracking-wider block">{t.game_noLegalMoves}</span>
                                <button
                                  type="button"
                                  onClick={() => handleReversiPass()}
                                  className="px-4 h-10 rounded-xl text-sm font-black transition-all flex items-center justify-center cursor-pointer border btn-accent shadow-md"
                                >
                                  {t.game_pass}
                                </button>
                              </div>
                            )}

                            {gameState.gameType === 'quoridor' && gameState.status === 'playing' && (isMyTurn || gameState.isOffline) && (
                              <div className="flex flex-col gap-1.5 bg-indigo-950/20 border border-indigo-500/15 p-2 rounded-2xl shadow-md">
                                <button
                                  type="button"
                                  onClick={() => setQuoridorActionMode('move')}
                                  className={`w-10 h-10 rounded-xl text-sm font-black transition-all flex items-center justify-center cursor-pointer border ${
                                    quoridorActionMode === 'move'
                                      ? 'btn-accent border-white/20 shadow-md scale-105'
                                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                                  }`}
                                  title={t.game_movePawnTitle}
                                >
                                  <Crown className="w-5 h-5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const activeTurn = gameState.turn;
                                    const wallsCount = gameState.quoridorWallsLeft?.[activeTurn] ?? 10;
                                    if (wallsCount > 0) {
                                      setQuoridorActionMode('wall_h');
                                    }
                                  }}
                                  disabled={(gameState.quoridorWallsLeft?.[gameState.turn] ?? 10) <= 0}
                                  className={`w-10 h-10 rounded-xl text-[10px] font-black transition-all flex flex-col items-center justify-center cursor-pointer border ${
                                    quoridorActionMode === 'wall_h'
                                      ? 'btn-accent border-white/20 shadow-md scale-105'
                                      : (gameState.quoridorWallsLeft?.[gameState.turn] ?? 10) <= 0
                                      ? 'bg-slate-950/20 border-slate-900 text-slate-600 cursor-not-allowed opacity-50'
                                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                                  }`}
                                  title={formatStr(t.game_wallHTitle, { count: gameState.quoridorWallsLeft?.[gameState.turn] ?? 10 })}
                                >
                                  <Minus className="w-4 h-4" />
                                  <span className="text-[8px] mt-0.5 font-bold">{(gameState.quoridorWallsLeft?.[gameState.turn] ?? 10)}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const activeTurn = gameState.turn;
                                    const wallsCount = gameState.quoridorWallsLeft?.[activeTurn] ?? 10;
                                    if (wallsCount > 0) {
                                      setQuoridorActionMode('wall_v');
                                    }
                                  }}
                                  disabled={(gameState.quoridorWallsLeft?.[gameState.turn] ?? 10) <= 0}
                                  className={`w-10 h-10 rounded-xl text-[10px] font-black transition-all flex flex-col items-center justify-center cursor-pointer border ${
                                    quoridorActionMode === 'wall_v'
                                      ? 'btn-accent border-white/20 shadow-md scale-105'
                                      : (gameState.quoridorWallsLeft?.[gameState.turn] ?? 10) <= 0
                                      ? 'bg-slate-950/20 border-slate-900 text-slate-600 cursor-not-allowed opacity-50'
                                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                                  }`}
                                  title={formatStr(t.game_wallVTitle, { count: gameState.quoridorWallsLeft?.[gameState.turn] ?? 10 })}
                                >
                                  <Minus className="w-4 h-4 rotate-90" />
                                  <span className="text-[8px] mt-0.5 font-bold">{(gameState.quoridorWallsLeft?.[gameState.turn] ?? 10)}</span>
                                </button>
                              </div>
                            )}
                          </div>
                          )}
                      </div>
                      {isAdmin && showForceDicePanel && (gameState.gameType === 'ludo' || gameState.gameType === 'snakes') && (
                        <div className="flex flex-col items-center gap-1.5 mt-2 mb-4 px-3 py-2 bg-slate-950/40 border border-slate-800 rounded-2xl animate-fade-in w-full text-center relative">
                          <button
                            type="button"
                            onClick={() => setShowForceDicePanel(false)}
                            className="absolute top-1 right-2 text-slate-500 hover:text-rose-400 text-xs font-bold font-mono transition-all duration-150 cursor-pointer p-0.5"
                            title={t.game_emergencyHide}
                          >
                            <X className="w-3 h-3" />
                          </button>
                          <span className="text-[10px] text-amber-400 font-extrabold uppercase tracking-wider pr-4">
                            {t.game_adminDice}
                          </span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5, 6].map((num) => {
                              const isSelected =
                                gameState.adminForcedValue === num;
                              return (
                                <button
                                  key={`num-${num}`}
                                  id={`admin-force-desktop-${num}`}
                                  onClick={async () => {
                                    const nextVal = isSelected ? null : num;
                                    if (gameState.isOffline) {
                                      setGameState((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              adminForcedValue: nextVal,
                                            }
                                          : null,
                                      );
                                    } else {
                                      await setAdminForcedValue(
                                        gameState.roomId,
                                        nextVal,
                                      );
                                    }
                                  }}
                                  className={`w-7 h-7 rounded-lg font-bold text-xs transition-all flex items-center justify-center cursor-pointer ${
                                    isSelected
                                      ? "btn-accent shadow-lg ring-2 ring-white/40 scale-105"
                                      : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
                                  }`}
                                >
                                  {num}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {gameState.entryFee !== undefined &&
                        gameState.entryFee > 0 && (
                          <div className="mt-4 w-full flex flex-col gap-1.5 items-center bg-slate-950/60 px-4 py-2.5 border border-yellow-500/15 rounded-2xl animate-fade-in">
                            <span className="text-[10px] text-slate-550 uppercase font-black tracking-widest">
                              {t.game_stakedAmount}
                            </span>
                            <span className="text-yellow-400 font-mono font-black text-sm flex items-center gap-1.5">
                              <NjMoneyIcon className="w-4 h-4 shrink-0" />
                              <span>{formatCoinsLocal(gameState.entryFee)} NJ</span>
                            </span>
                          </div>
                        )}

                      {/* Player Busy & Pause Controls */}
                      {targetControlColor && targetPlayer && (
                        <div className="mt-5 pt-4 border-t border-slate-800/60 w-full flex flex-col gap-2.5 select-none animate-fade-in">
                          <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest text-center">
                            {formatStr(t.game_yourControls, { color: colorName(targetControlColor) })}
                          </span>
                          <div className="flex gap-2 w-full">
                            <button
                              onClick={() => handleToggleBusy(targetControlColor)}
                              className={`flex-1 py-2 px-2.5 rounded-xl border font-bold text-[11px] sm:text-xs transition-all cursor-pointer select-none active:scale-95 flex items-center justify-center gap-1.5 outline-none shadow-sm ${
                                targetPlayer.isBusy
                                  ? "btn-accent border-white/20"
                                  : "bg-slate-950/40 border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200"
                              }`}
                              title={t.game_busyModeTitle}
                            >
                              <span className="relative flex h-2 w-2">
                                {targetPlayer.isBusy && (
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                )}
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${targetPlayer.isBusy ? "bg-amber-500" : "bg-slate-600"}`}></span>
                              </span>
                              {targetPlayer.isBusy ? t.game_busyOn : t.game_busyMode}
                            </button>

                            <button
                              onClick={() => handleTogglePause(targetControlColor)}
                              className={`flex-1 py-2 px-2.5 rounded-xl border font-bold text-[11px] sm:text-xs transition-all cursor-pointer select-none active:scale-95 flex items-center justify-center gap-1.5 outline-none shadow-sm ${
                                targetPlayer.isPaused
                                  ? "btn-accent border-white/20"
                                  : "bg-slate-950/40 border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200"
                              }`}
                              title={t.game_pauseTitle}
                            >
                              <span className="relative flex h-2 w-2">
                                {targetPlayer.isPaused && (
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                )}
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${targetPlayer.isPaused ? "bg-rose-500" : "bg-slate-600"}`}></span>
                              </span>
                              {targetPlayer.isPaused ? t.game_pausedOn : t.game_pauseTurn}
                            </button>
                          </div>
                        </div>
                      )}

                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* RIGHT/END NAVIGATION BLOCK (Invite Friends - Only display during waiting lobby state) */}
        {/* v1.4.13: lobby-scope — same as the left waiting column; also
            activates the v1.4.12 .badge-solid rules for the bot
            difficulty buttons inside it. */}
        {gameState.status === "waiting" && (
          <div className="lobby-scope w-full lg:flex-1 max-w-lg flex flex-col gap-4 animate-fade-in h-full">
            <div className="bg-slate-900/80 backdrop-blur-md border border-slate-700/60 rounded-[32px] p-6 shadow-2xl flex flex-col gap-4 h-full flex-1 relative overflow-hidden">
              <h3 className="text-xs text-slate-400 font-semibold uppercase tracking-wider flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-indigo-400" /> {t.game_inviteFriends}
              </h3>

              {friends.length === 0 ? (
                <p className="text-xs text-slate-500 italic text-center py-4 bg-slate-900/20 border border-dashed border-slate-700 rounded-xl">
                  {t.game_noFriends}
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {friends.map((friend) => {
                    const isInvited = !!sentInvites[friend.uid];

                    const handleInviteClick = () => {
                      const myUsername =
                        gameState?.players[myColor || "red"]?.name ||
                        t.game_someone;
                      if (userId && gameState?.roomId) {
                        sendGameInvite(
                          userId,
                          myUsername,
                          friend.uid,
                          gameState!.roomId,
                          gameState.gameType
                        ).catch((e) => setError(getFriendlyErrorMessage(e)));
                      }

                      setSentInvites((prev) => ({
                        ...prev,
                        [friend.uid]: true,
                      }));
                      setTimeout(() => {
                        setSentInvites((prev) => ({
                          ...prev,
                          [friend.uid]: false,
                        }));
                      }, 15000);
                    };

                    return (
                      <div
                        key={`friend-${friend.uid}`}
                        className="p-3 bg-slate-900/40 border border-slate-700/60 rounded-xl flex items-center justify-between transition-all hover:bg-slate-900/60"
                      >
                        <span className="text-xs font-bold text-slate-200 truncate pr-2 max-w-[150px]">
                          {friend.username}
                        </span>

                        <button
                          onClick={handleInviteClick}
                          disabled={isInvited}
                          className={`text-[10px] md:text-xs font-extrabold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer select-none shrink-0 border ${
                            isInvited
                              ? "bg-emerald-600/30 border-emerald-500/50 text-emerald-400 cursor-not-allowed opacity-80"
                              : "btn-accent border-white/20 shadow active:scale-95"
                          }`}
                        >
                          {isInvited ? (
                            <>
                              <Check className="w-3 h-3 animate-bounce" />{" "}
                              {t.game_sended}
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3 h-3" /> {t.game_sendInvite}
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="text-[10px] text-indigo-400 bg-indigo-950/20 border border-indigo-900/40 p-2.5 rounded-xl leading-relaxed text-center font-sans tracking-tight">
                {t.game_sendInviteHint}
              </p>

              {/* HOST ADD BOT CONTROLS — no bot opponent for shogi (v1.3.0) */}
              {isHost && gameState.gameType !== 'shogi' && (
                <div className="pt-3 border-t border-slate-700/60 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-slate-200 flex items-center gap-1.5 uppercase tracking-wider">
                      <Bot className="w-3.5 h-3.5" /> {t.game_autoFillBot}
                    </span>
                    <button
                      onClick={() => handleAddBot()}
                      className="px-3.5 py-1.5 btn-accent font-extrabold text-[11px] uppercase tracking-wider rounded-xl shadow-lg cursor-pointer active:scale-95 transition-all flex items-center gap-1.5"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>{t.game_addBot}</span>
                    </button>
                  </div>
                  <p className="text-xs text-slate-300 leading-snug">
                    {t.game_addBotHint}
                  </p>
                  {/* v1.4.5: host-only bot difficulty — only while a bot is seated; hidden otherwise */}
                  {(['red', 'green', 'yellow', 'blue'] as Color[]).some((c) => {
                    const p = gameState.players[c];
                    return !!p && (p.isBot || p.id?.startsWith('bot_'));
                  }) && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-black text-slate-200 flex items-center gap-1.5 uppercase tracking-wider">
                        <Bot className="w-4 h-4" /> {t.difficulty_label}
                      </span>
                      <div className="flex gap-1" role="group" aria-label={t.difficulty_label}>
                        {BOT_DIFFICULTIES.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => handleChangeBotDifficulty(d)}
                            className={`badge-solid px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer active:scale-95 ${
                              (gameState.botDifficulty ?? 'easy') === d
                                ? 'btn-accent shadow-md'
                                : 'bg-slate-800 text-slate-200 hover:text-white border border-slate-600'
                            }`}
                          >
                            {botDifficultyLabel(d)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* END OF 3-COLUMN DESKTOP WORKSPACE WRAPPER */}
      </div>

      {/* MATCH ACTIONS & BOTTOM PANELS (1 main dice centered at the bottom - Mobile only) */}
      {gameState.status === "playing" && !gameState.isOffline && gameState.gameType !== "find" && (
        <div
          id="bottom-online-actions-container"
          className="lobby-scope w-full max-w-[280px] xs:max-w-[320px] mx-auto mt-2 mb-6 -translate-y-2.5 select-none lg:hidden animate-fade-in"
        >
          {/* Main Dice Container Card */}
          <div
            id="bottom-online-dice-card"
            className="flex flex-col items-center justify-center"
          >
            <div className="flex flex-row items-center justify-center gap-4">
              
              {isAdmin && gameState.gameType === 'memory' && (
                renderAdminMemoryPeek()
              )}

              {gameState.gameType === 'dots' && (
                <div className="flex flex-col gap-1.5">
                  <button
                    onClick={() => setDotsLineMode('h')}
                    className={`font-black tracking-tight px-2 py-1.5 text-[9px] sm:text-[11px] rounded-md border flex items-center justify-center gap-1 cursor-pointer select-none active:scale-90 transition-all outline-none shadow-xs leading-none w-full ${dotsLineMode === 'h' ? 'btn-accent border-white/20' : 'bg-slate-900/80 hover:bg-slate-800 border-slate-700 text-slate-300'}`}
                  >
                    <MoveHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDotsLineMode('v')}
                    className={`font-black tracking-tight px-2 py-1.5 text-[9px] sm:text-[11px] rounded-md border flex items-center justify-center gap-1 cursor-pointer select-none active:scale-90 transition-all outline-none shadow-xs leading-none w-full ${dotsLineMode === 'v' ? 'btn-accent border-white/20' : 'bg-slate-900/80 hover:bg-slate-800 border-slate-700 text-slate-300'}`}
                  >
                    <MoveVertical className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {gameState.gameType === 'ludo' || gameState.gameType === 'snakes' ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="scale-110">
                    <Dice
                      value={gameState.diceValue || 1}
                      isRolling={isDiceSpinning}
                      canRoll={isMyTurn && !gameState.hasRolled}
                      onRoll={handleRollDice}
                      color={gameState.turn}
                      hasRolled={gameState.hasRolled}
                      updatedAt={gameState.updatedAt}
                      compact={false}
                      isActiveTurn={true}
                      diceSkin={gameState.players[gameState.turn]?.diceSkin || (gameState.isOffline || myColor === gameState.turn ? selectedDiceSkin : null) || 'classic'}
                    />
                  </div>
                </div>
              ) : (
              <div className="flex flex-row items-center gap-2">

                {gameState.gameType === 'sos' && gameState.status === 'playing' && (isMyTurn || gameState.isOffline) && (
                  <div className="flex flex-col gap-1 shrink-0 bg-indigo-950/10 border border-indigo-500/10 p-1.5 rounded-xl animate-fade-in">
                    <span className="text-[9px] uppercase font-bold text-slate-400 text-center tracking-wider block">{t.game_placeLetter}</span>
                    <div className="flex gap-1">
                      {(['S', 'O'] as const).map(letter => (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => setSosSelectedLetter(letter)}
                          className={`w-9 h-9 rounded-lg text-base font-black transition-all flex items-center justify-center cursor-pointer border ${
                            sosSelectedLetter === letter
                              ? 'btn-accent border-white/20 shadow-md scale-105'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          {letter}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {gameState.gameType === 'quoridor' && gameState.status === 'playing' && (isMyTurn || gameState.isOffline) && (
                  <div className="flex flex-col gap-1 shrink-0 bg-indigo-950/10 border border-indigo-500/10 p-1.5 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setQuoridorActionMode('move')}
                      className={`w-8 h-8 rounded-lg text-xs font-black transition-all flex items-center justify-center cursor-pointer border ${
                        quoridorActionMode === 'move'
                          ? 'btn-accent border-white/20 shadow-md scale-105'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                      title={t.game_movePawnTitle}
                    >
                      <Crown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const activeTurn = gameState.turn;
                        const wallsCount = gameState.quoridorWallsLeft?.[activeTurn] ?? 10;
                        if (wallsCount > 0) {
                          setQuoridorActionMode('wall_h');
                        }
                      }}
                      disabled={(gameState.quoridorWallsLeft?.[gameState.turn] ?? 10) <= 0}
                      className={`w-8 h-8 rounded-lg text-[9px] font-black transition-all flex flex-col items-center justify-center cursor-pointer border ${
                        quoridorActionMode === 'wall_h'
                          ? 'btn-accent border-white/20 shadow-md scale-105'
                          : (gameState.quoridorWallsLeft?.[gameState.turn] ?? 10) <= 0
                          ? 'bg-slate-950/20 border-slate-900 text-slate-600 cursor-not-allowed opacity-50'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                      title={formatStr(t.game_wallHTitle, { count: gameState.quoridorWallsLeft?.[gameState.turn] ?? 10 })}
                    >
                      <Minus className="w-3.5 h-3.5" />
                      <span className="text-[7px] mt-0.5 leading-none font-bold">{(gameState.quoridorWallsLeft?.[gameState.turn] ?? 10)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const activeTurn = gameState.turn;
                        const wallsCount = gameState.quoridorWallsLeft?.[activeTurn] ?? 10;
                        if (wallsCount > 0) {
                          setQuoridorActionMode('wall_v');
                        }
                      }}
                      disabled={(gameState.quoridorWallsLeft?.[gameState.turn] ?? 10) <= 0}
                      className={`w-8 h-8 rounded-lg text-[9px] font-black transition-all flex flex-col items-center justify-center cursor-pointer border ${
                        quoridorActionMode === 'wall_v'
                          ? 'btn-accent border-white/20 shadow-md scale-105'
                          : (gameState.quoridorWallsLeft?.[gameState.turn] ?? 10) <= 0
                          ? 'bg-slate-950/20 border-slate-900 text-slate-600 cursor-not-allowed opacity-50'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                      title={formatStr(t.game_wallVTitle, { count: gameState.quoridorWallsLeft?.[gameState.turn] ?? 10 })}
                    >
                      <Minus className="w-3.5 h-3.5 rotate-90" />
                      <span className="text-[7px] mt-0.5 leading-none font-bold">{(gameState.quoridorWallsLeft?.[gameState.turn] ?? 10)}</span>
                    </button>
                  </div>
                )}
              </div>
              )}
            </div>
            {isAdmin && showForceDicePanel && (gameState.gameType === 'ludo' || gameState.gameType === 'snakes') && (
              <div className="flex flex-col items-center gap-1 mt-3 px-3 py-2 bg-slate-950/40 border border-slate-800 rounded-2xl animate-fade-in w-full text-center relative">
                <button
                  type="button"
                  onClick={() => setShowForceDicePanel(false)}
                  className="absolute top-1 right-2 text-slate-500 hover:text-rose-400 text-xs font-bold font-mono transition-all duration-150 cursor-pointer p-0.5"
                  title={t.game_emergencyHide}
                >
                  <X className="w-3 h-3" />
                </button>
                <span className="text-[9px] text-amber-400 font-extrabold uppercase tracking-wider pr-4">
                  {t.game_adminDice}
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5, 6].map((num) => {
                    const isSelected = gameState.adminForcedValue === num;
                    return (
                      <button
                        key={`num-${num}`}
                        id={`admin-force-mobile-${num}`}
                        onClick={async () => {
                          const nextVal = isSelected ? null : num;
                          if (gameState.isOffline) {
                            setGameState((prev) =>
                              prev
                                ? { ...prev, adminForcedValue: nextVal }
                                : null,
                            );
                          } else {
                            await setAdminForcedValue(
                              gameState.roomId,
                              nextVal,
                            );
                          }
                        }}
                        className={`w-7 h-7 rounded-lg font-bold text-xs transition-all flex items-center justify-center cursor-pointer ${
                          isSelected
                            ? "btn-accent shadow-lg ring-2 ring-white/40 scale-105"
                            : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Player Busy & Pause Controls (Mobile) */}
            {targetControlColor && targetPlayer && (
              <div className="mt-4 pt-3 border-t border-slate-800/50 w-full flex flex-col gap-1.5 select-none animate-fade-in">
                <span className="text-[9px] text-slate-500 uppercase font-black tracking-widest text-center">
                  {formatStr(t.game_yourControls, { color: colorName(targetControlColor) })}
                </span>
                <div className="flex gap-2 w-full justify-center">
                  <button
                    onClick={() => handleToggleBusy(targetControlColor)}
                    className={`flex-1 max-w-[120px] py-1.5 px-2 rounded-xl border font-bold text-[10px] transition-all cursor-pointer select-none active:scale-95 flex items-center justify-center gap-1.5 outline-none shadow-sm ${
                      targetPlayer.isBusy
                        ? "btn-accent border-white/20"
                        : "bg-slate-950/40 border-slate-800 text-slate-400"
                    }`}
                  >
                    <span className="relative flex h-1.5 w-1.5">
                      {targetPlayer.isBusy && (
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                      )}
                      <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${targetPlayer.isBusy ? "bg-amber-500" : "bg-slate-600"}`}></span>
                    </span>
                    {targetPlayer.isBusy ? t.game_busyOn : t.game_busyMode}
                  </button>

                  <button
                    onClick={() => handleTogglePause(targetControlColor)}
                    className={`flex-1 max-w-[120px] py-1.5 px-2 rounded-xl border font-bold text-[10px] transition-all cursor-pointer select-none active:scale-95 flex items-center justify-center gap-1.5 outline-none shadow-sm ${
                      targetPlayer.isPaused
                        ? "btn-accent border-white/20"
                        : "bg-slate-950/40 border-slate-800 text-slate-400"
                    }`}
                  >
                    <span className="relative flex h-1.5 w-1.5">
                      {targetPlayer.isPaused && (
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      )}
                      <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${targetPlayer.isPaused ? "bg-rose-500" : "bg-slate-600"}`}></span>
                    </span>
                    {targetPlayer.isPaused ? t.game_pausedOn : t.game_pauseTurn}
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Victory Screen Modal layout if winner is declared */}
      <AnimatePresence>
        {showResultsScreen && gameState && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="lobby-scope absolute z-50 inset-0 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md"
          >
            <div className="w-full max-w-sm bg-slate-800 rounded-3xl border border-slate-700 p-6 text-center shadow-2xl relative select-none animate-fade-in">
              {(() => {
                const isDraw = gameState.status === "finished" && !gameState.winner && (!gameState.winners || gameState.winners.length === 0);
                if (isDraw) {
                  return (
                    <div className="animate-fade-in flex flex-col items-center">
                      <div className="w-16 h-16 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto mb-4 border border-indigo-500/20">
                        <Handshake className="w-8 h-8" />
                      </div>
                      <h2 className="text-2xl font-black text-indigo-400 uppercase tracking-widest font-sans">
                        {t.game_drawTitle}
                      </h2>
                      {gameState.drawReason ? (
                        <div className="bg-slate-900/60 border border-slate-700/50 rounded-xl p-3 mt-3 w-full">
                          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">{t.game_reasonLabel}</p>
                          <p className="text-sm font-medium text-indigo-300">• {localizeDrawReason(gameState.drawReason)}</p>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-350 mt-1.5 font-medium leading-relaxed">
                          {t.game_drawNoWinner}
                        </p>
                      )}
                    </div>
                  );
                } else {
                  const isResignation = gameState.winReason === 'Resignation';
                  const isCheckmate = gameState.winReason === 'Checkmate';
                  
                  return (
                    <div className="animate-fade-in flex flex-col items-center">
                      <div className="relative mb-2">
                        <Trophy className="w-12 h-12 sm:w-16 sm:h-16 text-yellow-400 mx-auto filter drop-shadow-[0_0_25px_rgba(250,204,21,0.8)]" />
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-500 uppercase tracking-widest font-sans drop-shadow">
                        {isResignation ? t.game_resignationTitle : isCheckmate ? t.game_checkmateTitle : t.game_victoryPodium}
                      </h2>
                      {gameState.winReason && !isResignation && !isCheckmate && (
                         <p className="text-xs text-yellow-400/90 mt-0.5 uppercase tracking-widest font-black">
                           {localizeWinReason(gameState.winReason)}
                         </p>
                      )}
                    </div>
                  );
                }
              })()}

              {(() => {
                const entryFee = gameState.entryFee || 0;
                const joinedColors = (
                  ["red", "green", "yellow", "blue"] as Color[]
                ).filter((c) => gameState.players[c] !== null);
                const totalPlayersCount = joinedColors.length;
                // v1.4.26: pool = fees actually collected (a payer who
                // left mid-game still counts); legacy rooms fall back
                // to the joined count.
                const totalPool =
                  (typeof gameState.feePoolCount === 'number'
                    ? gameState.feePoolCount
                    : totalPlayersCount) * entryFee;

                return entryFee > 0 ? (
                  <div className="bg-slate-950/60 px-4 py-2 rounded-2xl border border-yellow-500/20 text-yellow-400 text-[10px] sm:text-xs font-black tracking-widest mt-2 flex justify-between items-center font-mono select-none shadow-inner">
                    <span className="flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5" /> {t.game_entryLabel} <span className="text-white font-bold">{entryFee}</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-amber-300">
                      <Coins className="w-3.5 h-3.5" /> {t.game_totalPot}{" "}
                      <span className="text-white font-black">{totalPool}</span>
                    </span>
                  </div>
                ) : (
                  <div className="bg-emerald-950/40 px-4 py-1.5 rounded-2xl border border-emerald-500/20 text-emerald-400 text-[10px] font-black tracking-widest mt-2 font-sans uppercase shadow-inner flex items-center justify-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5" /> {t.game_friendlyMatch}
                  </div>
                );
              })()}

              {/* 3D OLYMPIC VICTORY PODIUM */}
              {(() => {
                const entryFee = gameState.entryFee || 500;
                const joinedColors = (
                  ["red", "green", "yellow", "blue"] as Color[]
                ).filter((c) => gameState.players[c] !== null);

                const matchWinners =
                  gameState.winners && gameState.winners.length > 0
                    ? [...gameState.winners]
                    : gameState.winner
                      ? [gameState.winner]
                      : [];
                
                joinedColors.forEach(c => {
                  if (!matchWinners.includes(c)) {
                    matchWinners.push(c);
                  }
                });
                const totalPlayersCount = joinedColors.length;
                const isDraw = Boolean(
                  gameState.isDraw ||
                  (!gameState.winner && (!gameState.winners || gameState.winners.length === 0))
                );

                const handleWinnerProfileClick = (color: Color) => {
                  const p = gameState.players[color];
                  if (!p) return;
                  setClickedProfile({
                    uid: p.uid || p.id,
                    name: p.name,
                    username: p.username || p.name,
                    photoURL: p.photoURL,
                    countryFlag: p.countryFlag,
                    countryName: p.countryName,
                    exp: p.exp || 0,
                    gender: p.gender || '',
                    bio: p.bio || '',
                    gamesPlayed: p.gamesPlayed || 0,
                    wins: p.wins || p.gamesWon || 0,
                    coins: p.coins || 500,
                    titleSelected: p.titleSelected || '',
                    selectedBadgeKey: p.selectedBadgeKey || 'rookie'
                  });
                  setShowProfileModal(true);
                };

                const p1 = matchWinners[0] ? gameState.players[matchWinners[0]] : null;
                const p2 = matchWinners[1] ? gameState.players[matchWinners[1]] : null;
                const p3 = matchWinners[2] ? gameState.players[matchWinners[2]] : null;
                const p4 = matchWinners[3] ? gameState.players[matchWinners[3]] : null;


                return (
                  <div className="mt-4 w-full">
                    {/* PODIUM COLUMNS (2nd Place | 1st Place | 3rd Place) */}
                    <div className="flex items-end justify-center gap-2 sm:gap-4 pt-4 pb-2 px-1">
                      
                      {/* 2ND PLACE (SILVER PEDESTAL) */}
                      {p2 && (
                        <div className="flex-1 max-w-[130px] sm:max-w-[160px] flex flex-col items-center">
                          {/* Crown / Medal */}
                          <div className="mb-1 filter drop-shadow flex items-center justify-center"><Medal className="w-6 h-6 sm:w-7 sm:h-7 text-slate-300" /></div>
                          
                          {/* Avatar */}
                          <div 
                            onClick={() => handleWinnerProfileClick(matchWinners[1])}
                            className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-800 border-2 border-slate-300 ring-2 ring-slate-400/40 p-0.5 shadow-lg cursor-pointer hover:scale-105 transition-transform flex items-center justify-center overflow-hidden"
                            title={t.game_viewProfile}
                          >
                            {p2.photoURL ? (
                              <img src={p2.photoURL} alt={p2.name} className="w-full h-full object-cover rounded-xl" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-lg font-black text-slate-300 uppercase">{p2.name?.slice(0, 2)}</span>
                            )}
                            {p2.countryFlag && (
                              <span className="absolute bottom-0.5 right-0.5 select-none drop-shadow"><FlagIcon code={p2.countryFlag} className="w-3.5 h-2.5 object-cover rounded-[1px]" /></span>
                            )}
                          </div>

                          {/* Name */}
                          <span 
                            onClick={() => handleWinnerProfileClick(matchWinners[1])}
                            className="text-[11px] sm:text-xs font-bold text-slate-200 mt-1 truncate max-w-full text-center cursor-pointer hover:underline"
                          >
                            {p2.name}
                          </span>


                          {/* 3D Pedestal Base */}
                          <div className="w-full h-20 sm:h-24 bg-gradient-to-b from-slate-400 via-slate-600 to-slate-800 rounded-t-2xl border-t-2 border-slate-200 shadow-[0_10px_20px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center mt-2 relative overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent pointer-events-none" />
                            <span className="text-2xl sm:text-3xl font-black text-white/90 drop-shadow-md font-display">2</span>
                            <span className="text-[8px] font-black uppercase tracking-widest text-slate-200">{t.game_runnerUp}</span>
                          </div>
                        </div>
                      )}

                      {/* 1ST PLACE (GOLD CHAMPION PEDESTAL) */}
                      {p1 && (
                        <div className="flex-1 max-w-[140px] sm:max-w-[180px] flex flex-col items-center -mt-4 z-10">
                          {/* Crown */}
                          <div className="mb-1 filter drop-shadow animate-bounce flex items-center justify-center"><Crown className="w-7 h-7 sm:w-8 sm:h-8 text-yellow-400" /></div>
                          
                          {/* Avatar */}
                          <div 
                            onClick={() => handleWinnerProfileClick(matchWinners[0])}
                            className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 border-3 border-yellow-300 ring-4 ring-yellow-400/50 p-0.5 shadow-[0_0_25px_rgba(250,204,21,0.7)] cursor-pointer hover:scale-105 transition-transform flex items-center justify-center overflow-hidden"
                            title={t.game_viewProfile}
                          >
                            {p1.photoURL ? (
                              <img src={p1.photoURL} alt={p1.name} className="w-full h-full object-cover rounded-xl" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-xl sm:text-2xl font-black text-amber-950 uppercase">{p1.name?.slice(0, 2)}</span>
                            )}
                            {p1.countryFlag && (
                              <span className="absolute bottom-0.5 right-0.5 select-none drop-shadow"><FlagIcon code={p1.countryFlag} className="w-4 h-3 object-cover rounded-[1px]" /></span>
                            )}
                          </div>

                          {/* Name */}
                          <span 
                            onClick={() => handleWinnerProfileClick(matchWinners[0])}
                            className="text-xs sm:text-sm font-black text-yellow-300 mt-1 truncate max-w-full text-center cursor-pointer hover:underline font-display tracking-wide"
                          >
                            {p1.name}
                          </span>


                          {/* 3D Pedestal Base */}
                          <div className="w-full h-28 sm:h-32 bg-gradient-to-b from-amber-400 via-yellow-500 to-amber-700 rounded-t-2xl border-t-3 border-yellow-200 shadow-[0_15px_30px_rgba(234,179,8,0.4)] flex flex-col items-center justify-center mt-2 relative overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/20 to-transparent pointer-events-none" />
                            <span className="text-3xl sm:text-4xl font-black text-yellow-950 drop-shadow-md font-display">1</span>
                            <span className="text-[9px] font-black uppercase tracking-widest text-amber-950">{t.game_champion}</span>
                          </div>
                        </div>
                      )}

                      {/* 3RD PLACE (BRONZE PEDESTAL) */}
                      {p3 ? (
                        <div className="flex-1 max-w-[130px] sm:max-w-[160px] flex flex-col items-center">
                          {/* Medal */}
                          <div className="mb-1 filter drop-shadow flex items-center justify-center"><Medal className="w-6 h-6 sm:w-7 sm:h-7 text-amber-600" /></div>
                          
                          {/* Avatar */}
                          <div 
                            onClick={() => handleWinnerProfileClick(matchWinners[2])}
                            className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-800 border-2 border-amber-600 ring-2 ring-amber-700/40 p-0.5 shadow-lg cursor-pointer hover:scale-105 transition-transform flex items-center justify-center overflow-hidden"
                            title={t.game_viewProfile}
                          >
                            {p3.photoURL ? (
                              <img src={p3.photoURL} alt={p3.name} className="w-full h-full object-cover rounded-xl" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-lg font-black text-amber-300 uppercase">{p3.name?.slice(0, 2)}</span>
                            )}
                            {p3.countryFlag && (
                              <span className="absolute bottom-0.5 right-0.5 select-none drop-shadow"><FlagIcon code={p3.countryFlag} className="w-3.5 h-2.5 object-cover rounded-[1px]" /></span>
                            )}
                          </div>

                          {/* Name */}
                          <span 
                            onClick={() => handleWinnerProfileClick(matchWinners[2])}
                            className="text-[11px] sm:text-xs font-bold text-amber-200/90 mt-1 truncate max-w-full text-center cursor-pointer hover:underline"
                          >
                            {p3.name}
                          </span>


                          {/* 3D Pedestal Base */}
                          <div className="w-full h-16 sm:h-20 bg-gradient-to-b from-amber-600 via-amber-700 to-amber-900 rounded-t-2xl border-t-2 border-amber-400 shadow-[0_10px_20px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center mt-2 relative overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent pointer-events-none" />
                            <span className="text-2xl sm:text-3xl font-black text-amber-200 drop-shadow-md font-display">3</span>
                            <span className="text-[8px] font-black uppercase tracking-widest text-amber-300/80">{t.game_thirdPlace}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex-1 max-w-[130px] sm:max-w-[160px]" />
                      )}
                    </div>

                    {/* 4TH PLACE STRIP (if 4 players joined) */}
                    {p4 && (
                      <div className="mt-3 p-2.5 bg-slate-900/90 rounded-xl border border-slate-800 flex items-center justify-between shadow-md">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-black text-slate-400 bg-slate-800 w-5 h-5 rounded-full flex items-center justify-center">4</span>
                          <span 
                            onClick={() => handleWinnerProfileClick(matchWinners[3])}
                            className="text-xs font-bold text-slate-300 hover:underline cursor-pointer"
                          >
                            {p4.name} {p4.countryFlag && <FlagIcon code={p4.countryFlag} className="w-3.5 h-2.5 object-cover rounded-[1px] inline-block align-middle" />}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-col gap-2 mt-5 w-full">
                {isHost || gameState.isOffline ? (
                  <button
                    onClick={handleRestart}
                    className="w-full py-3.5 btn-accent font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" /> {t.game_playAgain}
                  </button>
                ) : gameState.status === "waiting" ? (
                  <button
                    onClick={() => setShowResultsScreen(false)}
                    className="w-full py-3.5 btn-accent font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    {t.game_joinRematch}
                  </button>
                ) : (
                  <div className="p-3 bg-slate-900 text-slate-400 rounded-xl text-xs font-semibold text-center border border-slate-800">
                    {t.game_waitingHostRematch}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {isHost && !gameState.isOffline && !hasBotInRoom && (
                    <button
                      onClick={handleBackToRoomLobby}
                      className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl border border-slate-700 cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1.5"
                    >
                      <Users className="w-3.5 h-3.5" /> {t.game_roomLobby}
                    </button>
                  )}
                  <button
                    onClick={handleLeaveClick}
                    className="flex-1 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold text-xs rounded-xl border border-rose-500/30 cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1.5"
                  >
                    <Home className="w-3.5 h-3.5" /> {t.game_mainLobby}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Generic Confirmation Modal */}
      <AnimatePresence>
        {confirmDialog.isOpen && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="absolute z-50 inset-0 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
          >
            <div className="w-full max-w-sm bg-slate-900 rounded-3xl border border-indigo-500/35 p-6 text-center shadow-2xl relative select-none">
              <div className="w-12 h-12 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <h2 className="text-xl font-black text-indigo-400 uppercase tracking-wide">
                {confirmDialog.title}
              </h2>
              <p className="text-xs text-slate-300 mt-2 font-medium">
                {confirmDialog.message}
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => {
                    confirmDialog.onConfirm();
                    setConfirmDialog({ ...confirmDialog, isOpen: false });
                  }}
                  className="flex-grow py-3 btn-accent font-bold rounded-2xl cursor-pointer active:scale-95 transition-all outline-none"
                >
                  {t.game_yesConfirm}
                </button>
                <button
                  onClick={() =>
                    setConfirmDialog({ ...confirmDialog, isOpen: false })
                  }
                  className="flex-grow py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-2xl border border-slate-700 cursor-pointer active:scale-95 transition-all"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <PermissionChecker />

      {/* IN-GAME TOP-TO-BOTTOM SLIDING INVITATION TOASTS */}
      <div className="fixed top-4 sm:top-6 left-1/2 -translate-x-1/2 z-[20000] flex flex-col gap-3 w-[calc(100vw-24px)] max-w-md pointer-events-none">
        <AnimatePresence>
          {activeToasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -60, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -30, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 380, damping: 24 }}
              className={`w-full bg-slate-950/95 backdrop-blur-xl p-4 rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.7)] pointer-events-auto flex flex-col gap-3 relative overflow-hidden select-none border ${
                toast.type === 'gift'
                  ? 'border-pink-500/50 shadow-pink-950/30'
                  : 'border-indigo-500/50 shadow-indigo-950/30'
              }`}
            >
              {/* Top Animated Gradient Bar */}
              <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${
                toast.type === 'gift'
                  ? 'from-pink-500 via-purple-500 to-amber-400'
                  : 'from-emerald-400 via-indigo-500 to-amber-400 animate-pulse'
              }`} />

              {/* Card Header Row: App Logo & Online Status */}
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg overflow-hidden border border-amber-500/40 shadow-sm bg-slate-900 flex items-center justify-center shrink-0">
                    <img src="/njplay.png" alt="NJ Play Logo" className="w-full h-full object-cover" />
                  </div>
                  <span className="text-[11px] font-black tracking-wider uppercase bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 bg-clip-text text-transparent">
                    NJ PLAY
                  </span>
                </div>

                {toast.type === 'invite' && (
                  <div className="flex items-center gap-1.5 bg-emerald-950/70 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
                    <span className="text-[9px] font-bold text-emerald-300 tracking-wide uppercase">{t.game_toastFriendOnline}</span>
                  </div>
                )}
                {toast.type === 'gift' && (
                  <div className="flex items-center gap-1.5 bg-pink-950/70 border border-pink-500/30 px-2.5 py-0.5 rounded-full">
                    <span className="text-[9px] font-bold text-pink-300 tracking-wide uppercase inline-flex items-center gap-1">{t.game_toastCoinsGift} <Gift className="w-3 h-3" /></span>
                  </div>
                )}
                {toast.type === 'friend_request' && (
                  <div className="flex items-center gap-1.5 bg-indigo-950/70 border border-indigo-500/30 px-2.5 py-0.5 rounded-full">
                    <span className="text-[9px] font-bold text-indigo-300 tracking-wide uppercase inline-flex items-center gap-1">{t.game_toastFriendRequest} <Users className="w-3 h-3" /></span>
                  </div>
                )}
              </div>

              {/* Main Notification Body */}
              <div className="flex items-start gap-3 relative pr-6">
                {/* Avatar with Logo Overlay */}
                <div className="relative shrink-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/80 flex items-center justify-center overflow-hidden shadow-inner">
                    <img src="/njplay.png" alt="App Logo" className="w-9 h-9 object-contain" />
                  </div>
                  {toast.type === 'invite' && (
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-slate-950 rounded-full flex items-center justify-center shadow-md">
                      <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                    </span>
                  )}
                </div>

                <div className="flex-grow flex flex-col min-w-0 text-left">
                  <span className="text-xs font-medium text-slate-200 leading-snug">
                    {toast.type === 'invite' ? (
                      <>
                        {t.game_toastInvitePre}<span className="text-emerald-400 font-extrabold">{toast.fromUsername}</span>{t.game_toastInviteMid}<span className="text-amber-300 font-black underline decoration-amber-500/50 decoration-2">{toast.fullNotif?.gameName || t.game_aGame}</span>{t.game_toastInvitePost}
                      </>
                    ) : toast.type === 'gift' ? (
                      <>
                        <span className="text-pink-400 font-extrabold">{toast.fromUsername}</span>{t.game_toastGiftMid}<span className="text-yellow-400 font-black font-mono inline-flex items-center gap-1"><NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />{(toast.fullNotif?.amount || 0).toLocaleString()}{t.game_toastGiftSuffix}</span>
                      </>
                    ) : (
                      <>
                        <span className="text-amber-300 font-extrabold">{toast.fromUsername}</span>{t.game_toastFriendReqSuffix}
                      </>
                    )}
                  </span>

                  {toast.type !== 'gift' && toast.roomId && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded-lg w-fit">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{t.game_roomCodeLabel}</span>
                      <span className="text-xs font-mono font-black text-amber-400 tracking-wider">{toast.roomId}</span>
                    </div>
                  )}

                  {toast.type === 'gift' && toast.fullNotif?.message && (
                    <span className="text-[10px] text-slate-400 italic mt-1.5 bg-slate-900/80 p-2 rounded-xl border border-slate-800 text-left truncate">
                      "{toast.fullNotif.message}"
                    </span>
                  )}
                </div>

                {/* Close Button */}
                <button
                  onClick={() => setActiveToasts(prev => prev.filter(t => t.id !== toast.id))}
                  className="absolute -top-1 right-0 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Action Buttons Row */}
              <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-900">
                {toast.type === 'gift' ? (
                  <button
                    onClick={() => {
                      handleAcceptInvite(toast.fullNotif);
                      setActiveToasts(prev => prev.filter(t => t.id !== toast.id));
                    }}
                    className="w-full py-2 btn-accent text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-lg active:scale-98 flex items-center justify-center gap-1.5"
                  >
                    <span>{t.game_claimCoins}</span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        handleRejectInvite(toast.fullNotif);
                        setActiveToasts(prev => prev.filter(t => t.id !== toast.id));
                      }}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-slate-400 hover:text-slate-200 text-xs font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer border border-slate-800"
                    >
                      {t.game_decline}
                    </button>
                    <button
                      onClick={() => {
                        handleAcceptInvite(toast.fullNotif);
                        setActiveToasts(prev => prev.filter(t => t.id !== toast.id));
                      }}
                      className="px-5 py-2 btn-accent active:scale-95 text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-lg flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{t.game_acceptPlay}</span>
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* ROOT LEVEL MODALS (Never trapped in CSS header context) */}
      <ProfileModal
        showProfileModal={showProfileModal}
        setShowProfileModal={setShowProfileModal}
        clickedProfile={clickedProfile}
        userId={userId}
        currentUsername={gameState?.players[myColor || "red"]?.name || ""}
        friends={friends}
        onFriendAdded={() => {
          // v1.2: reload the friends list after adding one in-game.
          if (userId) {
            getFriendsList(userId)
              .then((list) => setFriends(list))
              .catch(() => {});
          }
        }}
      />

      {showAdminControls && gameState && (
        <AdminControlsModal
          isOpen={showAdminControls}
          onClose={() => setShowAdminControls(false)}
          gameState={gameState}
          onToggleAdminPause={handleAdminTogglePause}
          showForceDicePanel={showForceDicePanel}
          setShowForceDicePanel={setShowForceDicePanel}
          showMemoryHints={showMemoryHints}
          setShowMemoryHints={setShowMemoryHints}
          globalSettings={globalSettings}
          onUpdateGlobalSettings={handleUpdateGlobalSettings}
        />
      )}

      {showSettings && (
        <Settings
          showSettings={showSettings}
          muted={muted}
          setMuted={setMuted}
          setLocalMuted={setLocalMuted}
          volumeLevel={volumeLevel}
          setVolume={setVolume}
          setLocalVolumeLevel={setLocalVolumeLevel}
          soundSettings={soundSettings}
          updateSoundConfig={updateSoundConfig}
          userId={userId}
          onClose={() => setShowSettings(false)}
          onLogout={async () => {
            setShowSettings(false);
            try {
              await logoutUser();
              window.location.reload();
            } catch (err) {
              console.error("Logout failed:", err);
            }
          }}
        />
      )}

      {/* ROOM CHAT PANEL (online rooms only, v1.2.6) */}
      {gameState && !gameState.isOffline && gameState.roomId && (
        <RoomChatPanel
          roomId={gameState.roomId}
          myName={gameState.players?.[myColor as Color]?.name || t.game_playerFallback}
          myColor={myColor}
          players={Object.entries(gameState.players ?? {})
            .filter(([, p]) => p)
            .map(([color, p]) => ({ name: (p as any)?.name || '', color: color as Color }))}
          open={showRoomChat}
          onClose={() => setShowRoomChat(false)}
          onUnreadChange={setChatUnread}
        />
      )}

      {/* QUICK CHAT MODAL */}
      <QuickChatModal
        isOpen={showQuickChatModal}
        onClose={() => setShowQuickChatModal(false)}
        onSelectMessage={(text) => {
          const sender = myColor || gameState?.turn || 'red';
          setActiveFlyingChat({
            text,
            senderColor: sender,
            targetColor: quickChatTargetColor,
            id: Date.now(),
          });
          handleSendQuickChat(text, quickChatTargetColor);
          setShowQuickChatModal(false);
        }}
      />
    </div>
    </Suspense>
  );
}