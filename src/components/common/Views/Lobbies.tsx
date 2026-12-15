import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ProfileModal } from '../Modals/ProfileModal';
import { LevelUpModal } from '../Modals/LevelUpModal';
import { useLanguage, formatStr, gameName } from '../../../lib/i18n';
import { formatLastSeen } from '../../../lib/lastSeen';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Award, 
  User, 
  Flame, 
  Users, 
  Lock, 
  CheckCircle2, 
  X, 
  LogOut, 
  LogIn, 
  UserPlus, 
  Plus, 
  Trash2, 
  Mail, 
  Key, 
  UserCheck, 
  Share2,
  Sparkles,
  Edit2,
  Shield,
  Search,
  Check,
  RefreshCw,
  Eye,
  EyeOff,
  UserCheck2,
  UserX,
  Copy,
  LayoutDashboard,
  Bell,
  Bot,
  Gift,
  ArrowLeftRight,
  Gamepad2,
  AlertTriangle,
  AlertCircle,
  Settings as SettingsIcon,
  Menu,
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  Trophy,
  ShoppingBag,
  HelpCircle,
  Star,
  Swords,
  Clock,
  CalendarDays,
  CalendarRange,
  Dices,
  Gem,
  Coins,
  Crown,
  Medal,
  Info,
  BrickWall,
  CircleDot,
  Circle,
  Worm,
  Flag,
  Grid2x2,
  Type,
  Brain,
  Ticket,
  Pencil,
  Zap
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// Quest period keys, mirroring worker/src/social.ts: daily/weekly/monthly
// claims are stored as `${periodKey}:${id}` (JST-based periods, resets at
// 00:00 JST; weeks start Monday, ISO week key). Shifting by +9h and
// reading UTC fields gives JST wall-clock components.
function questJstDate(now: Date): Date {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000);
}

function questDayKey(now: Date): string {
  return questJstDate(now).toISOString().slice(0, 10);
}

function questMonthKey(now: Date): string {
  return questJstDate(now).toISOString().slice(0, 7);
}

function questWeekKey(now: Date): string {
  const jst = questJstDate(now);
  const date = new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function questClaimKey(id: string): string {
  const now = new Date();
  if (id.startsWith('daily_')) return `${questDayKey(now)}:${id}`;
  if (id.startsWith('weekly_')) return `${questWeekKey(now)}:${id}`;
  if (id.startsWith('monthly_')) return `${questMonthKey(now)}:${id}`;
  return id;
}

// Quest pools: each period shows a random subset, identical for every
// user. Selection is seeded by the period key; this table + algorithm
// must stay identical to worker/src/social.ts (QUEST_POOLS /
// selectedQuestIds), which only accepts claims for selected quests.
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

function selectedQuestIds(period: 'daily' | 'weekly' | 'monthly', now: Date): string[] {
  const pool = QUEST_POOLS[period];
  const key = period === 'daily' ? questDayKey(now)
    : period === 'weekly' ? questWeekKey(now)
    : questMonthKey(now);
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
import { FlagIcon } from '../FlagIcon';
import { ShogiPieceIcon } from '../ShogiPieceIcon';
import { MahjongTileIcon } from '../MahjongTileIcon';
import { Color, GAME_COUNT, GAME_TYPES, type BotDifficulty } from '../../../types';
import { AnimatedBackground } from '../Layout/AnimatedBackground';
import { LoadingScreen } from '../Layout/LoadingScreen';
import { DailySpinModal } from '../Modals/DailySpinModal';
import { lazyWithRetry } from '../Core/lazyWithRetry';
import { ErrorBoundary } from '../Core/ErrorBoundary';
// v1.3.5: lazyWithRetry — a redeploy changes hashed chunk names, and a
// cached old index.html then 404s the chunk. Without a retry the failed
// import unmounted the whole app (blank shop screen); the retry reloads
// once for a fresh index.html, and the ErrorBoundary below catches a
// still-failing load instead of blanking.
const SkinsStore = lazyWithRetry(() => import('../Features/SkinsStore').then(m => ({ default: m.SkinsStore })), 'SkinsStore');
import { GameInfoModal, getGameDetails } from '../Modals/GameInfoModal';
import { AdminConsole } from '../Admin/AdminConsole';
const InfoTab = lazyWithRetry(() => import('../Views/InfoTab').then(m => ({ default: m.InfoTab })), 'InfoTab');
import ludoLogo from '../../../assets/images/ludo.png';
import { setSoundtrack, playMessageChime, resumeAudioContext, playMenuClickSound, playLobbyJoinSound, playLobbyLeaveSound, triggerClaimSound, playNotificationSound } from "../../../services/audio";
import {
  register,
  login,
  getSessionUser,
  invalidateSessionUser,
  fetchRoom,
  logoutUser,
  getUserProfile,
  getFriendsList,
  addFriend,
  deleteFriend,
  isUsernameAvailable,
  updateUsername,
  adminGetAllUsers,
  adminUpdateUser,
  adminDeleteUser,
  adminForceLogoutUser,
  adminForceLogoutAllUsers,
  adminDeleteAllRooms,
  FriendItem,
  UserProfile,
  AdminUserRecord,
  subscribeNotifications,
  removeNotification,
  clearAllNotifications,
  updateNotificationStatus,
  markNotificationsAsRead,
  GameInviteNotification,
  searchUserByUsername,
  sendFriendRequest,
  sendGameInvite,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  notifyFriendsOnline,
  getFriendlyErrorMessage,
  getPlayerBadge,
  getActivePlayerBadge,
  badgeDisplayLabel,
  getRatingTier,
  ratingTierLabel,
  ratingForGame,
  ALL_BADGES_LIST,
  getPlayerLevel,
  updateUserSettings,
  updateUserPassword,
  fetchRecentMatches,
  toggleFavoriteFriend,
  getLeaderboard,
  getMyStats,
  claimAchievement,
  claimLoginBonus,
  LoginBonusState,
  getSeasonInfo,
  claimSeasonReward,
  SeasonInfo,
  claimLevelUpReward,
  purchaseSkin,
  MatchHistoryRecord,
  quickMatchEnqueue,
  quickMatchPoll,
  quickMatchCancel,
  quickMatchAck,
  QuickMatchStatus
} from "../../../services/d1Client";
import { safeStorage } from "../../../services/storage";
import { createRoom, addBotToRoom, startGame } from "../../../services/network";
import { detectCountry, getLevelStyle, formatCoins } from "../../../utils/gameUtils";
import { COUNTRIES_LIST } from "../../../utils/countries";
import { BadgeSvg } from "../Core/BadgeSvg";
import { NjMoneyIcon } from "../Core/NjMoneyIcon";

export { formatCoins };

export const PRESET_ENTRY_FEES = [0, 500, 1000, 5000, 10000, 100000, 1000000, 10000000, 100000000];

interface FloatingCoinAnim {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}
interface LobbiesProps {
  onCreateRoom: (name: string, color: Color, roomName: string, entryFee: number, requireSixToOpen: boolean, doubleTokenSafeBlock: boolean, requireKillToEnterHome: boolean, oneCoinOutside: boolean, gameType: any, snakeRollAfterSix?: boolean, goBoardSize?: 9 | 19, matchMode?: 'casual' | 'ranked') => Promise<string | null>;
  onJoinRoom: (name: string, code: string, color?: Color) => void;
  onStartOfflineGame: (players: { name: string; color: Color }[], requireSixToOpen?: boolean, doubleTokenSafeBlock?: boolean, requireKillToEnterHome?: boolean, oneCoinOutside?: boolean, gameType?: any) => void;
  isLoading: boolean;
  error: string | null;
  pageTheme?: string;
  globalSettings?: any;
  onOpenSettings?: () => void;
  onQuickMatchMatched?: (roomId: string, color: Color) => void;
}

function timeAgo(ms) {
  if (!ms) return '';
  const diff = Math.floor((Date.now() - ms) / 60000);
  if (diff < 1) return 'just now';
  if (diff < 60) return diff + ' min ago';
  const hours = Math.floor(diff / 60);
  if (hours < 24) return hours + ' hr ago';
  const days = Math.floor(hours / 24);
  return days + ' days ago';
}

const SVG_GAMES = ['go', 'word', 'quoridor', 'ludo', 'sos', 'shogi', 'mahjong'];

export function getGameImgSrc(id: string): string {
  if (SVG_GAMES.includes(id)) {
    return `/games/${id}.svg`;
  }
  return `/games/${id}.png`;
}

interface GameImageProps {
  id: string;
  label: string;
  icon: LucideIcon;
  className?: string;
  imgClassName?: string;
}

export function GameImage({ id, label, icon, className = "w-full h-full relative overflow-hidden flex items-center justify-center rounded-3xl", imgClassName = "w-full h-full object-cover scale-[1.5] group-hover:scale-[1.6] transition-all duration-300 drop-shadow-[0_10px_20px_rgba(0,0,0,0.4)]" }: GameImageProps) {
  const [error, setError] = useState(false);
  const FallbackIcon = icon;
  const src = getGameImgSrc(id);

  if (error) {
    return (
      <div className={`${className} bg-gradient-to-br from-slate-900 to-slate-950 flex flex-col items-center justify-center p-3 sm:p-4 text-center`}>
        <div className="filter drop-shadow-[0_8px_16px_rgba(99,102,241,0.2)] mb-1.5 group-hover:scale-110 transition-transform duration-300">
          {(id === 'go' || id === 'reversi') ? (
            <span className="flex items-center -space-x-2.5">
              {/* v1.2.14: explicit SVG stones — a text-white stone would be
                  flipped dark by the frosted theme's text rules, so the
                  two stones must carry their own colors. */}
              <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-9 sm:h-9"><circle cx="12" cy="12" r="10" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" /></svg>
              <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-9 sm:h-9"><circle cx="12" cy="12" r="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" /></svg>
            </span>
          ) : (
            <FallbackIcon className="w-9 h-9 sm:w-10 sm:h-10 text-indigo-400" />
          )}
        </div>
        <span className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-widest leading-tight group-hover:text-indigo-400 transition-colors w-full px-1 truncate">
          {label}
        </span>
      </div>
    );
  }

  return (
    <img 
      loading="lazy" 
      src={src} 
      alt={label} 
      onError={() => setError(true)}
      className={imgClassName}
    />
  );
}

function gameTypeIcon(gameType: string | null | undefined): LucideIcon {
  switch (gameType) {
    case 'ludo': return Dices;
    case 'snakes': return Worm;
    case 'chess': return Crown;
    case 'shogi': return ShogiPieceIcon;
    case 'mahjong': return MahjongTileIcon;
    case 'checkers': return Flag;
    case 'connect4': return Circle;
    case 'quoridor': return BrickWall;
    case 'memory': return Brain;
    case 'bingo': return CircleDot;
    default: return Zap;
  }
}

export function Lobbies({ onCreateRoom, onJoinRoom, onStartOfflineGame, isLoading, error: parentError, pageTheme = 'dark', globalSettings = {}, onOpenSettings, onQuickMatchMatched }: LobbiesProps) {
  const { t } = useLanguage();

  const [userName, setUserName] = useState('');
  const [infoGameType, setInfoGameType] = useState<"ludo" | "snakes" | "xox" | "chess" | "connect4" | "checkers" | "reversi" | "gomoku" | "memory" | "dots" | "bingo" | "find" | "go" | "word" | "quoridor" | "sos" | "shogi" | "mahjong" | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [actionType, setActionType] = useState<'menu' | 'create' | 'join'>('menu');
  const [lobbyMode, setLobbyMode] = useState<'host' | 'join'>('host');
  const [gameSearchQuery, setGameSearchQuery] = useState('');
  // v1.4.20: tap the coin capsule to toggle exact balance (vs 12.3k style)
  const [showExactCoins, setShowExactCoins] = useState(false);

  const handleLobbyModeChange = (mode: 'host' | 'join') => {
    resumeAudioContext();
    playMenuClickSound();
    setLobbyMode(mode);
    if (mode === 'join') {
      setActionType('join');
    } else {
      setActionType('menu');
    }
  };

  useEffect(() => {
    if (actionType === 'join') {
      setLobbyMode('join');
    } else if (actionType === 'create') {
      setLobbyMode('host');
      // Room-creation screen must open at the very top: the window scroll
      // depth from browsing the game grid would otherwise leave it opened
      // halfway down the page.
      window.scrollTo(0, 0);
    }
  }, [actionType]);

  // Custom Room creation settings
  const [roomNameInput, setRoomNameInput] = useState<string>('');
  // Ranked vs casual (default casual). Ranked: rating moves, entry
  // fee fixed at 0, no bots — the stake selector is hidden.
  const [matchMode, setMatchMode] = useState<'casual' | 'ranked'>('casual');
  const [entryFeeType, setEntryFeeType] = useState<'preset' | 'custom'>('preset');
  const [selectedEntryFee, setSelectedEntryFee] = useState<number>(500);
  const [customEntryFee, setCustomEntryFee] = useState<number | ''>(500);
  const [requireSixToOpen, setRequireSixToOpen] = useState<boolean>(true);
  const [doubleTokenSafeBlock, setDoubleTokenSafeBlock] = useState<boolean>(false);
  const [requireKillToEnterHome, setRequireKillToEnterHome] = useState<boolean>(false);
  const [oneCoinOutside, setOneCoinOutside] = useState<boolean>(false);
  const [gameType, setGameType] = useState<any>('ludo');
  const [snakeRollAfterSix, setSnakeRollAfterSix] = useState<boolean>(false);
  // v1.4.25: Go board size chosen at room creation.
  const [goBoardSize, setGoBoardSize] = useState<9 | 19>(9);

  // Quick match (auto matchmaking): the panel reuses gameType +
  // matchMode from the create form. While searching, poll the queue
  // every 2s (that poll is also the heartbeat the server sweeps on);
  // on a match, show the opponents briefly, then enter the room.
  const [qmStatus, setQmStatus] = useState<QuickMatchStatus | null>(null);
  const [qmSearching, setQmSearching] = useState(false);
  const [qmError, setQmError] = useState<string | null>(null);
  const [qmElapsed, setQmElapsed] = useState(0);
  const qmStartedAtRef = useRef(0);
  const qmEnteredRef = useRef(false);
  const qmMatchedRoomRef = useRef<string | null>(null);

  const enterQuickMatchRoom = (status: QuickMatchStatus) => {
    if (qmEnteredRef.current || !status.roomId || !status.color) return;
    qmEnteredRef.current = true;
    quickMatchAck().catch(() => {});
    setQmSearching(false);
    setQmStatus(null);
    onQuickMatchMatched?.(status.roomId, status.color as Color);
  };

  const handleQuickMatchResult = (status: QuickMatchStatus) => {
    setQmStatus(status);
    if (status.status === 'matched') {
      if (qmMatchedRoomRef.current === status.roomId) return;
      qmMatchedRoomRef.current = status.roomId ?? null;
      playNotificationSound();
      // Brief opponent display, then straight into the game.
      setTimeout(() => enterQuickMatchRoom(status), 2200);
    } else if (status.status === 'none') {
      setQmSearching(false);
    }
  };

  const startQuickMatch = async () => {
    resumeAudioContext();
    playMenuClickSound();
    setQmError(null);
    qmEnteredRef.current = false;
    qmMatchedRoomRef.current = null;
    qmStartedAtRef.current = Date.now();
    setQmElapsed(0);
    setQmSearching(true);
    setQmStatus(null);
    try {
      const status = await quickMatchEnqueue(gameType, matchMode, {
        photoURL: userProfile?.photoURL || '',
        countryFlag: userProfile?.countryFlag || '',
        countryName: userProfile?.countryName || '',
        diceSkin: userProfile?.diceSkin || 'classic',
        coinSkin: userProfile?.coinSkin || 'classic',
      });
      handleQuickMatchResult(status);
    } catch (e) {
      setQmSearching(false);
      setQmError(t.quickMatch_error);
    }
  };

  const cancelQuickMatch = async () => {
    playMenuClickSound();
    try {
      const status = await quickMatchCancel();
      if (status.status === 'matched') {
        handleQuickMatchResult(status);
        return;
      }
    } catch (e) { /* queue row sweeps itself via heartbeat */ }
    setQmSearching(false);
    setQmStatus(null);
  };

  useEffect(() => {
    if (!qmSearching) return;
    const poll = setInterval(async () => {
      try {
        handleQuickMatchResult(await quickMatchPoll());
      } catch (e) { /* transient; next poll retries */ }
    }, 2000);
    const tick = setInterval(() => {
      setQmElapsed(Math.max(0, Math.floor((Date.now() - qmStartedAtRef.current) / 1000)));
    }, 500);
    return () => { clearInterval(poll); clearInterval(tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qmSearching]);

  // Leaving the lobby mid-search (unmount) drops the queue row;
  // closing the browser is covered by the server heartbeat sweep.
  const qmSearchingRef = useRef(false);
  qmSearchingRef.current = qmSearching && qmStatus?.status !== 'matched';
  useEffect(() => () => {
    if (qmSearchingRef.current) quickMatchCancel().catch(() => {});
  }, []);

  const [currentTab, setCurrentTab] = useState<'table' | 'friends' | 'store' | 'admin' | 'info' | 'leaderboard' | 'quests' | 'achievements' | 'games'>('table');

  const [showDailySpin, setShowDailySpin] = useState<boolean>(false);
  // Free-spin readiness for the login-bonus ribbon button: mirrors the
  // DailySpinModal cooldown (24h from the last spin, kept in
  // localStorage). A timeout is armed for the exact moment the
  // cooldown ends so the button lights up even while the lobby stays
  // open; re-checked whenever the modal closes (a spin just happened)
  // and on cross-tab storage changes. No interval — the lobby must not
  // re-render every second (v1.4.32).
  const [spinReady, setSpinReady] = useState<boolean>(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const last = parseInt(safeStorage.getItem('nj_daily_spin_last_time') || '', 10);
      const remaining = Number.isFinite(last)
        ? last + 24 * 60 * 60 * 1000 - Date.now()
        : 0;
      if (remaining > 0) {
        setSpinReady(false);
        timer = setTimeout(check, remaining + 50);
      } else {
        setSpinReady(true);
      }
    };
    check();
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'nj_daily_spin_last_time') {
        if (timer) clearTimeout(timer);
        check();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('storage', onStorage);
    };
  }, [showDailySpin]);
  const [leaderboardTimeFilter, setLeaderboardTimeFilter] = useState<'all' | 'weekly' | 'daily'>('all');

  const [globalLeaderboard, setGlobalLeaderboard] = useState<any[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardSubTab, setLeaderboardSubTab] = useState<'global' | 'friends'>('global');
  const [leaderboardSort, setLeaderboardSort] = useState<'wins' | 'rating'>('wins');
  // Per-game ratings: rating sort ranks by one game's rating, or
  // 'total' = each player's rating summed across all games.
  const [leaderboardRatingGame, setLeaderboardRatingGame] = useState<string>('total');
  const [sentRequestUids, setSentRequestUids] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (currentTab === 'leaderboard') {
      const fetchLeaderboard = async () => {
        setLeaderboardLoading(true);
        try {
          // v1.2: GET /api/leaderboard?filter=all|weekly|daily.
          // Rating sort asks the server for rating order (filter=rating).
          const users = (await getLeaderboard(
            leaderboardSort === 'rating' ? 'rating' : leaderboardTimeFilter,
            leaderboardRatingGame,
          )).map((u: any) => {
            const played = u.gamesPlayed || 0;
            const won = u.wins !== undefined ? u.wins : (u.gamesWon !== undefined ? u.gamesWon : 0);
            const winRate = played > 0 ? Math.round((won / played) * 100) : 0;
            return {
              uid: u.uid,
              username: u.username || t.common_anonymous,
              coins: u.coins ?? 500,
              exp: u.exp || 0,
              gamesPlayed: played,
              wins: won,
              gamesWon: won,
              winRate: `${winRate}%`,
              rating: typeof u.rating === 'number' ? u.rating : 0,
              ratings: (u.ratings && typeof u.ratings === 'object') ? u.ratings : {},
              bestRating: u.bestRating ?? null,
              ratingGameType: u.ratingGameType ?? null,
              photoURL: u.photoURL || '',
              selectedBadgeKey: u.selectedBadgeKey || '',
              bio: u.bio || '',
              gender: u.gender || '',
              titleSelected: u.titleSelected || '',
              countryFlag: u.countryFlag || '',
              countryName: u.countryName || '',
              lastActive: u.lastActive || Date.now(),
              lastSeenAt: u.lastSeenAt ?? u.lastActive ?? 0
            };
          });
          
          // Client-side sort: wins descending (XP secondary), or Elo
          // rating descending (wins secondary) in rating mode.
          users.sort((a, b) => {
            if (leaderboardSort === 'rating') {
              if (b.rating !== a.rating) return b.rating - a.rating;
              return b.wins - a.wins;
            }
            if (b.wins !== a.wins) {
              return b.wins - a.wins;
            }
            return b.exp - a.exp;
          });
          
          setGlobalLeaderboard(users);
        } catch (err) {
          console.error("Failed to load leaderboard:", err);
        } finally {
          setLeaderboardLoading(false);
        }
      };
      fetchLeaderboard();
    }
  }, [currentTab, leaderboardTimeFilter, leaderboardSort, leaderboardRatingGame]);
  
  const [ownedDiceSkins, setOwnedDiceSkins] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedDiceSkins');
      return saved ? JSON.parse(saved) : ['classic'];
    } catch {
      return ['classic'];
    }
  });

  const [ownedCoinSkins, setOwnedCoinSkins] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedCoinSkins');
      return saved ? JSON.parse(saved) : ['classic'];
    } catch {
      return ['classic'];
    }
  });

  const [ownedBoardSkins, setOwnedBoardSkins] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedBoardSkins');
      return saved ? JSON.parse(saved) : ['classic'];
    } catch {
      return ['classic'];
    }
  });

  const [ownedBorderSkins, setOwnedBorderSkins] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedBorderSkins');
      return saved ? JSON.parse(saved) : ['classic'];
    } catch {
      return ['classic'];
    }
  });

  const [ownedThemeTemplates, setOwnedThemeTemplates] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedThemeTemplates');
      return saved ? JSON.parse(saved) : ['default'];
    } catch {
      return ['default'];
    }
  });

  const [ownedShogiPresets, setOwnedShogiPresets] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedShogiPresets');
      return saved ? JSON.parse(saved) : ['default'];
    } catch {
      return ['default'];
    }
  });

  const [ownedChessPresets, setOwnedChessPresets] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedChessPresets');
      return saved ? JSON.parse(saved) : ['default'];
    } catch {
      return ['default'];
    }
  });

  const [ownedShogiBoardPresets, setOwnedShogiBoardPresets] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedShogiBoardPresets');
      return saved ? JSON.parse(saved) : ['default'];
    } catch {
      return ['default'];
    }
  });

  const [ownedChessBoardPresets, setOwnedChessBoardPresets] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('ownedChessBoardPresets');
      return saved ? JSON.parse(saved) : ['default'];
    } catch {
      return ['default'];
    }
  });

  const [floatingCoins, setFloatingCoins] = useState<FloatingCoinAnim[]>([]);
  const triggerCoinFlight = (startX: number, startY: number) => {
    const target = document.getElementById("header-coins-counter") || document.getElementById("mobile-coins-counter");
    let endX = window.innerWidth - 100;
    let endY = 20;
    if (target) {
      const rect = target.getBoundingClientRect();
      endX = rect.left + rect.width / 2;
      endY = rect.top + rect.height / 2;
    }
    const newCoins = Array.from({ length: 8 }).map(() => ({
      id: Math.random().toString(),
      startX: startX + (Math.random() - 0.5) * 60,
      startY: startY + (Math.random() - 0.5) * 60,
      endX,
      endY,
    }));
    setFloatingCoins(prev => [...prev, ...newCoins]);
    setTimeout(() => {
      setFloatingCoins(prev => prev.filter(c => !newCoins.find(n => n.id === c.id)));
    }, 1200);
  };

  // D1 v1: no guest mode — logged-out users see the login screen. Guest coin
  // totals are kept in memory only and never persisted.
  const [guestCoins, setGuestCoins] = useState(5000);

  const [activeDiceSkin, setActiveDiceSkin] = useState(() => safeStorage.getItem('diceSkinSelected') || 'classic');
  const [activeCoinSkin, setActiveCoinSkin] = useState(() => safeStorage.getItem('coinSkinSelected') || 'classic');
  const [activeBoardSkin, setActiveBoardSkin] = useState(() => safeStorage.getItem('boardThemeSelected') || 'classic');
  const [activeBorderSkin, setActiveBorderSkin] = useState(() => safeStorage.getItem('borderThemeSelected') || 'classic');
  const [activeThemeTemplate, setActiveThemeTemplate] = useState(() => safeStorage.getItem('themeTemplateSelected') || 'default');
  const [activeShogiPieceSet, setActiveShogiPieceSet] = useState(() => safeStorage.getItem('shogiPieceSetSelected') || 'default');
  const [activeChessPieceSet, setActiveChessPieceSet] = useState(() => safeStorage.getItem('chessPieceSetSelected') || 'default');
  const [activeShogiBoardPreset, setActiveShogiBoardPreset] = useState(() => safeStorage.getItem('shogiBoardPresetSelected') || 'default');
  const [activeChessBoardPreset, setActiveChessBoardPreset] = useState(() => safeStorage.getItem('chessBoardPresetSelected') || 'default');

  const [mobileTab, setMobileTab] = useState<'play' | 'friends'>('play');
  const [achSubTab, setAchSubTab] = useState<'quest' | 'rank' | 'level'>('quest');
  const [questCat, setQuestCat] = useState<'daily' | 'weekly' | 'monthly' | 'permanent'>('daily');

  // Sub buttons filter
  const [gameCategoryFilter, setGameCategoryFilter] = useState<'all' | 'duo' | 'squad'>('all');
  
  // Custom states for Color Selection Popup
  const [showColorSelection, setShowColorSelection] = useState(false);
  const [selectedColor, setSelectedColor] = useState<Color>('red');
  const [occupiedColors, setOccupiedColors] = useState<Color[]>([]);
  const [pendingMode, setPendingMode] = useState<'create' | 'join'>('create');
  const [joiningGameType, setJoiningGameType] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [soloLoading, setSoloLoading] = useState(false);
  // v1.4.5: bot difficulty for solo quick play (default 'easy' = the
  // v1.4.0–v1.4.2 bot as-is). Applies to every bot in the created room.
  const [soloDifficulty, setSoloDifficulty] = useState<BotDifficulty>('easy');
  const [checkingRoom, setCheckingRoom] = useState(false);
  const [roomHostName, setRoomHostName] = useState<string>('');
  const [roomEntryFee, setRoomEntryFee] = useState<number>(0);
  const [roomMatchMode, setRoomMatchMode] = useState<'casual' | 'ranked'>('casual');

  // States for accepting an invitation choice (Go directly or Pick Color)
  const [showInvitePrompt, setShowInvitePrompt] = useState(false);
  const [invitePromptData, setInvitePromptData] = useState<{
    cleanCode: string;
    defaultAvailable: Color;
    occupied: Color[];
  } | null>(null);

  // Persistent Auth states
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isAuthInitialized, setIsAuthInitialized] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const isGuest = !userProfile;
  // Consecutive login bonus: claimed automatically on lobby mount
  // (first call each JST day pays; the server keys the payout on the
  // JST day, so repeat mounts/tabs never pay twice). The ribbon below
  // shows the 7-day cycle and today's position from this state.
  const [loginBonus, setLoginBonus] = useState<LoginBonusState | null>(null);
  const loginBonusClaimedForRef = useRef<string | null>(null);
  const loginBonusUid = currentUser?.uid;
  useEffect(() => {
    if (!loginBonusUid || isGuest) return;
    if (loginBonusClaimedForRef.current === loginBonusUid) return;
    loginBonusClaimedForRef.current = loginBonusUid;
    let cancelled = false;
    claimLoginBonus()
      .then((state) => {
        if (!cancelled) setLoginBonus(state);
      })
      .catch(() => {
        // Best-effort: allow a retry on the next mount.
        loginBonusClaimedForRef.current = null;
      });
    return () => {
      cancelled = true;
    };
  }, [loginBonusUid, isGuest]);
  // Rating season (monthly reset + peak-tier rewards): fetched on
  // login for the leaderboard/quick-match season label and the
  // unclaimed-reward banner. Claiming flips the server rows once.
  const [seasonInfo, setSeasonInfo] = useState<SeasonInfo | null>(null);
  const [seasonClaimedCoins, setSeasonClaimedCoins] = useState(0);
  const [seasonClaiming, setSeasonClaiming] = useState(false);
  useEffect(() => {
    if (!loginBonusUid || isGuest) return;
    let cancelled = false;
    getSeasonInfo()
      .then((info) => {
        if (!cancelled) setSeasonInfo(info);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [loginBonusUid, isGuest]);
  const handleClaimSeasonReward = async () => {
    if (seasonClaiming) return;
    setSeasonClaiming(true);
    try {
      const { coins } = await claimSeasonReward();
      setSeasonClaimedCoins(coins);
      setSeasonInfo((prev) =>
        prev
          ? {
              ...prev,
              unclaimedTotal: 0,
              lastSeason: prev.lastSeason ? { ...prev.lastSeason, unclaimed: 0 } : prev.lastSeason,
            }
          : prev,
      );
    } catch {
      // Best-effort: the banner stays for a retry.
    } finally {
      setSeasonClaiming(false);
    }
  };
  const seasonLabel = seasonInfo?.season
    ? formatStr(t.season_label, {
        year: seasonInfo.season.slice(0, 4),
        month: Number(seasonInfo.season.slice(5, 7)),
      })
    : '';
  // Admin console (v1.1): is_admin comes from the session user (/me).
  const isAdmin = userProfile?.is_admin === true;
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [friends, setFriends] = useState<FriendItem[]>([]);

  // v1.2.2: the friends list was only ever loaded after an accept/delete
  // or the manual Refresh button — opening the Friends tab after the
  // other side accepted (or after accepting elsewhere) showed an empty
  // list. Load it on login and whenever the Friends tab opens.
  useEffect(() => {
    const uid = userProfile?.uid || currentUser?.uid;
    if (!uid || isGuest) {
      setFriends([]);
      return;
    }
    getFriendsList(uid)
      .then((list) => setFriends(list))
      .catch(() => {});
  }, [currentUser, userProfile?.uid]);
  useEffect(() => {
    if (currentTab !== 'friends') return;
    const uid = userProfile?.uid || currentUser?.uid;
    if (!uid || isGuest) return;
    getFriendsList(uid)
      .then((list) => setFriends(list))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab]);

  useEffect(() => {
    if (userProfile) {
      if (userProfile.ownedDiceSkins && userProfile.ownedDiceSkins.length > 0) {
        setOwnedDiceSkins(userProfile.ownedDiceSkins);
        safeStorage.setItem('ownedDiceSkins', JSON.stringify(userProfile.ownedDiceSkins));
      }
      if (userProfile.ownedCoinSkins && userProfile.ownedCoinSkins.length > 0) {
        setOwnedCoinSkins(userProfile.ownedCoinSkins);
        safeStorage.setItem('ownedCoinSkins', JSON.stringify(userProfile.ownedCoinSkins));
      }
      if (userProfile.ownedBoardSkins && userProfile.ownedBoardSkins.length > 0) {
        setOwnedBoardSkins(userProfile.ownedBoardSkins);
        safeStorage.setItem('ownedBoardSkins', JSON.stringify(userProfile.ownedBoardSkins));
      }
      if (userProfile.ownedBorderSkins && userProfile.ownedBorderSkins.length > 0) {
        setOwnedBorderSkins(userProfile.ownedBorderSkins);
        safeStorage.setItem('ownedBorderSkins', JSON.stringify(userProfile.ownedBorderSkins));
      }
      if (userProfile.ownedThemeTemplates && userProfile.ownedThemeTemplates.length > 0) {
        setOwnedThemeTemplates(userProfile.ownedThemeTemplates);
        safeStorage.setItem('ownedThemeTemplates', JSON.stringify(userProfile.ownedThemeTemplates));
      }
      if (userProfile.ownedShogiPresets && userProfile.ownedShogiPresets.length > 0) {
        setOwnedShogiPresets(userProfile.ownedShogiPresets);
        safeStorage.setItem('ownedShogiPresets', JSON.stringify(userProfile.ownedShogiPresets));
      }
      if (userProfile.ownedChessPresets && userProfile.ownedChessPresets.length > 0) {
        setOwnedChessPresets(userProfile.ownedChessPresets);
        safeStorage.setItem('ownedChessPresets', JSON.stringify(userProfile.ownedChessPresets));
      }
      if (userProfile.ownedShogiBoardPresets && userProfile.ownedShogiBoardPresets.length > 0) {
        setOwnedShogiBoardPresets(userProfile.ownedShogiBoardPresets);
        safeStorage.setItem('ownedShogiBoardPresets', JSON.stringify(userProfile.ownedShogiBoardPresets));
      }
      if (userProfile.ownedChessBoardPresets && userProfile.ownedChessBoardPresets.length > 0) {
        setOwnedChessBoardPresets(userProfile.ownedChessBoardPresets);
        safeStorage.setItem('ownedChessBoardPresets', JSON.stringify(userProfile.ownedChessBoardPresets));
      }
      if (userProfile.diceSkin) {
        setActiveDiceSkin(userProfile.diceSkin);
        safeStorage.setItem('diceSkinSelected', userProfile.diceSkin);
        window.dispatchEvent(new Event('diceSkinChanged'));
      }
      if (userProfile.coinSkin) {
        setActiveCoinSkin(userProfile.coinSkin);
        safeStorage.setItem('coinSkinSelected', userProfile.coinSkin);
        window.dispatchEvent(new Event('coinSkinChanged'));
      }
      if (userProfile.boardSkin) {
        setActiveBoardSkin(userProfile.boardSkin);
        safeStorage.setItem('boardThemeSelected', userProfile.boardSkin);
        window.dispatchEvent(new Event('boardThemeChanged'));
      }
      if (userProfile.borderSkin) {
        setActiveBorderSkin(userProfile.borderSkin);
        safeStorage.setItem('borderThemeSelected', userProfile.borderSkin);
        window.dispatchEvent(new Event('borderThemeChanged'));
      }
      if (userProfile.themeTemplate) {
        setActiveThemeTemplate(userProfile.themeTemplate);
        safeStorage.setItem('themeTemplateSelected', userProfile.themeTemplate);
        window.dispatchEvent(new Event('themeTemplateChanged'));
      }
      if (userProfile.shogiPieceSet) {
        setActiveShogiPieceSet(userProfile.shogiPieceSet);
        safeStorage.setItem('shogiPieceSetSelected', userProfile.shogiPieceSet);
        window.dispatchEvent(new Event('shogiPieceSetChanged'));
      }
      if (userProfile.chessPieceSet) {
        setActiveChessPieceSet(userProfile.chessPieceSet);
        safeStorage.setItem('chessPieceSetSelected', userProfile.chessPieceSet);
        window.dispatchEvent(new Event('chessPieceSetChanged'));
      }
      if (userProfile.shogiBoardPreset) {
        setActiveShogiBoardPreset(userProfile.shogiBoardPreset);
        safeStorage.setItem('shogiBoardPresetSelected', userProfile.shogiBoardPreset);
        window.dispatchEvent(new Event('shogiBoardPresetChanged'));
      }
      if (userProfile.chessBoardPreset) {
        setActiveChessBoardPreset(userProfile.chessBoardPreset);
        safeStorage.setItem('chessBoardPresetSelected', userProfile.chessBoardPreset);
        window.dispatchEvent(new Event('chessBoardPresetChanged'));
      }
    }
  }, [userProfile]);

  useEffect(() => {
    let t = activeThemeTemplate;
    if (t === "light") t = "light-clean";
    else if (t === "cyber") t = "cyber-neon";
    else if (t === "glass") t = "glass-ui";
    else if (t === "royal") t = "royal-gold";
    else if (t === "wooden") t = "wooden-walnut";
    document.documentElement.setAttribute("data-theme", t || "default");
  }, [activeThemeTemplate]);

  useEffect(() => {
    const handleThemeChanged = () => {
      const currentTheme = safeStorage.getItem("themeTemplateSelected") || "default";
      setActiveThemeTemplate(currentTheme);
    };
    window.addEventListener("themeTemplateChanged", handleThemeChanged);
    return () => {
      window.removeEventListener("themeTemplateChanged", handleThemeChanged);
    };
  }, []);

  // Auto-detect join URL parameter (e.g. ?join=CODE or ?room=CODE)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const joinParam = params.get('join') || params.get('room');
      if (joinParam) {
        setRoomCode(joinParam.trim().toUpperCase());
        setLobbyMode('join');
        setCurrentTab('table');
      }
    }
  }, []);

  // D1 v1: no guest mode — claimed achievements for guests are kept in
  // memory only and never persisted.
  const [guestClaimedAchievements, setGuestClaimedAchievements] = useState<string[]>([]);
  const [sessionClaimedIds, setSessionClaimedIds] = useState<string[]>([]);

  // v1.2: daily/lifetime stats from the server — the quests UI used to
  // read gamesPlayedToday etc. off the profile, which the server never
  // set, so daily quests could never show as done.
  const [myStats, setMyStats] = useState<any>(null);
  const loadMyStats = async () => {
    if (isGuest) return;
    try {
      setMyStats(await getMyStats());
    } catch {
      // stats are best-effort; quests fall back to zeros
    }
  };
  useEffect(() => {
    loadMyStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, userProfile?.uid]);
  useEffect(() => {
    if (currentTab === 'achievements') loadMyStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab]);

  // Dynamically compute tasks & quests from user profile stats
  const achievements = useMemo(() => {
    // Combine profile unlocked achievements, guest claimed, and session claimed
    const baseClaimed = !userProfile || !currentUser ? guestClaimedAchievements : (userProfile?.unlockedAchievements ?? []);
    const claimedAchievements = Array.from(new Set([...baseClaimed, ...sessionClaimedIds]));
    // Period quests are stored server-side as `${periodKey}:${id}` (UTC
    // day / ISO week / calendar month), so check the current period key
    // as well as the bare id used by session/guest claims.
    const isPeriodClaimed = (id: string) =>
      claimedAchievements.includes(id) || claimedAchievements.includes(questClaimKey(id));

    // v1.2: daily progress comes from GET /api/stats, not the profile.
    const gamesPlayedToday = myStats?.daily?.playedToday ?? userProfile?.gamesPlayedToday ?? 0;
    const winsToday = myStats?.daily?.winsToday ?? userProfile?.winsToday ?? 0;
    const friendGamesToday = myStats?.daily?.friendGamesToday ?? userProfile?.friendGamesToday ?? 0;
    const gamesPlayedTodayGames = myStats?.daily?.gamesToday ?? userProfile?.gamesPlayedTodayGames ?? [];
    const movesToday = myStats?.daily?.movesToday ?? 0;
    const weeklyPlayed = myStats?.weekly?.played ?? 0;
    const weeklyWins = myStats?.weekly?.wins ?? 0;
    const weeklyGames = myStats?.weekly?.games ?? [];
    const weeklyFriendGames = myStats?.weekly?.friendGames ?? 0;
    const weeklyMoves = myStats?.weekly?.moves ?? 0;
    const monthlyPlayed = myStats?.monthly?.played ?? 0;
    const monthlyWins = myStats?.monthly?.wins ?? 0;
    const monthlyGames = myStats?.monthly?.games ?? [];
    const monthlyFriendGames = myStats?.monthly?.friendGames ?? 0;
    const monthlyMoves = myStats?.monthly?.moves ?? 0;

    const totalMatches = userProfile?.totalMatches ?? (userProfile?.gamesPlayed ?? 0);
    const totalWins = userProfile?.totalWins ?? (userProfile?.wins ?? 0);
    const friendGamesPlayed = myStats?.lifetime?.friendGames ?? userProfile?.friendGamesPlayed ?? 0;
    const maxWinStreak = myStats?.lifetime?.maxWinStreak ?? userProfile?.maxWinStreak ?? 0;

    // Unique games ever played (server-counted, was min(5, gamesPlayed)).
    const uniqueGamesCount = myStats?.lifetime?.uniqueGames ?? Math.min(5, userProfile?.gamesPlayed ?? 0);

    // Games in which the user has >= 10 wins (server-counted).
    const multiGameWinCount = myStats?.lifetime?.gamesWith10Wins ?? Math.min(5, Math.floor((userProfile?.wins ?? 0) / 10));

    // Calculate skins count
    const ownedDiceSkins = userProfile?.ownedDiceSkins ?? [];
    const ownedBoardSkins = userProfile?.ownedBoardSkins ?? [];
    const ownedCoinSkins = userProfile?.ownedCoinSkins ?? [];
    const ownedBorderSkins = userProfile?.ownedBorderSkins ?? [];
    const ownedThemeTemplates = userProfile?.ownedThemeTemplates ?? [];
    const totalSkinsCount = (ownedDiceSkins.length || 0) + (ownedBoardSkins.length || 0) + (ownedCoinSkins.length || 0) + (ownedBorderSkins.length || 0) + (ownedThemeTemplates.length || 0) + (ownedShogiPresets.length || 0) + (ownedChessPresets.length || 0) + (ownedShogiBoardPresets.length || 0) + (ownedChessBoardPresets.length || 0);

    const allQuests = [
      // DAILY QUESTS
      {
        id: "daily_quick_start",
        type: "daily",
        name: t.quest_DailyQuickStart,
        desc: t.quest_DailyQuickStartDesc,
        curr: 1,
        total: 1,
        coins: 50,
        done: true,
        claimed: isPeriodClaimed("daily_quick_start")
      },
      {
        id: "daily_play_3",
        type: "daily",
        name: t.quest_DailyPlay3,
        desc: t.quest_DailyPlay3Desc,
        curr: gamesPlayedToday,
        total: 3,
        coins: 100,
        done: gamesPlayedToday >= 3,
        claimed: isPeriodClaimed("daily_play_3")
      },
      {
        id: "daily_win_2",
        type: "daily",
        name: t.quest_DailyWin2,
        desc: t.quest_DailyWin2Desc,
        curr: winsToday,
        total: 2,
        coins: 150,
        done: winsToday >= 2,
        claimed: isPeriodClaimed("daily_win_2")
      },
      {
        id: "daily_play_5",
        type: "daily",
        name: t.quest_DailyPlay5,
        desc: t.quest_DailyPlay5Desc,
        curr: gamesPlayedToday,
        total: 5,
        coins: 200,
        done: gamesPlayedToday >= 5,
        claimed: isPeriodClaimed("daily_play_5")
      },
      {
        id: "daily_moves_100",
        type: "daily",
        name: t.quest_DailyMoves100,
        desc: t.quest_DailyMoves100Desc,
        curr: movesToday,
        total: 100,
        coins: 250,
        done: movesToday >= 100,
        claimed: isPeriodClaimed("daily_moves_100")
      },
      {
        id: "daily_explorer_4",
        type: "daily",
        name: t.quest_DailyExplorer4,
        desc: t.quest_DailyExplorer4Desc,
        curr: gamesPlayedTodayGames.length,
        total: 4,
        coins: 250,
        done: gamesPlayedTodayGames.length >= 4,
        claimed: isPeriodClaimed("daily_explorer_4")
      },
      {
        id: "daily_play_8",
        type: "daily",
        name: t.quest_DailyPlay8,
        desc: t.quest_DailyPlay8Desc,
        curr: gamesPlayedToday,
        total: 8,
        coins: 300,
        done: gamesPlayedToday >= 8,
        claimed: isPeriodClaimed("daily_play_8")
      },
      {
        id: "daily_win_3",
        type: "daily",
        name: t.quest_DailyWin3,
        desc: t.quest_DailyWin3Desc,
        curr: winsToday,
        total: 3,
        coins: 300,
        done: winsToday >= 3,
        claimed: isPeriodClaimed("daily_win_3")
      },
      {
        id: "daily_moves_200",
        type: "daily",
        name: t.quest_DailyMoves200,
        desc: t.quest_DailyMoves200Desc,
        curr: movesToday,
        total: 200,
        coins: 400,
        done: movesToday >= 200,
        claimed: isPeriodClaimed("daily_moves_200")
      },
      {
        id: "daily_explorer_5",
        type: "daily",
        name: t.quest_DailyExplorer5,
        desc: t.quest_DailyExplorer5Desc,
        curr: gamesPlayedTodayGames.length,
        total: 5,
        coins: 400,
        done: gamesPlayedTodayGames.length >= 5,
        claimed: isPeriodClaimed("daily_explorer_5")
      },
      {
        id: "daily_win_5",
        type: "daily",
        name: t.quest_DailyWin5,
        desc: t.quest_DailyWin5Desc,
        curr: winsToday,
        total: 5,
        coins: 500,
        done: winsToday >= 5,
        claimed: isPeriodClaimed("daily_win_5")
      },
      {
        id: "daily_friend_2",
        type: "daily",
        name: t.quest_DailyFriend2,
        desc: t.quest_DailyFriend2Desc,
        curr: friendGamesToday,
        total: 2,
        coins: 500,
        done: friendGamesToday >= 2,
        claimed: isPeriodClaimed("daily_friend_2")
      },
      {
        id: "daily_friend_3",
        type: "daily",
        name: t.quest_DailyFriend3,
        desc: t.quest_DailyFriend3Desc,
        curr: friendGamesToday,
        total: 3,
        coins: 600,
        done: friendGamesToday >= 3,
        claimed: isPeriodClaimed("daily_friend_3")
      },
      {
        id: "daily_play_12",
        type: "daily",
        name: t.quest_DailyPlay12,
        desc: t.quest_DailyPlay12Desc,
        curr: gamesPlayedToday,
        total: 12,
        coins: 700,
        done: gamesPlayedToday >= 12,
        claimed: isPeriodClaimed("daily_play_12")
      },

      // WEEKLY QUESTS
      {
        id: "weekly_play_25",
        type: "weekly",
        name: t.quest_WeeklyPlay25,
        desc: t.quest_WeeklyPlay25Desc,
        curr: weeklyPlayed,
        total: 25,
        coins: 500,
        done: weeklyPlayed >= 25,
        claimed: isPeriodClaimed("weekly_play_25")
      },
      {
        id: "weekly_win_10",
        type: "weekly",
        name: t.quest_WeeklyWin10,
        desc: t.quest_WeeklyWin10Desc,
        curr: weeklyWins,
        total: 10,
        coins: 700,
        done: weeklyWins >= 10,
        claimed: isPeriodClaimed("weekly_win_10")
      },
      {
        id: "weekly_play_35",
        type: "weekly",
        name: t.quest_WeeklyPlay35,
        desc: t.quest_WeeklyPlay35Desc,
        curr: weeklyPlayed,
        total: 35,
        coins: 900,
        done: weeklyPlayed >= 35,
        claimed: isPeriodClaimed("weekly_play_35")
      },
      {
        id: "weekly_explorer_8",
        type: "weekly",
        name: t.quest_WeeklyExplorer8,
        desc: t.quest_WeeklyExplorer8Desc,
        curr: weeklyGames.length,
        total: 8,
        coins: 900,
        done: weeklyGames.length >= 8,
        claimed: isPeriodClaimed("weekly_explorer_8")
      },
      {
        id: "weekly_moves_600",
        type: "weekly",
        name: t.quest_WeeklyMoves600,
        desc: t.quest_WeeklyMoves600Desc,
        curr: weeklyMoves,
        total: 600,
        coins: 900,
        done: weeklyMoves >= 600,
        claimed: isPeriodClaimed("weekly_moves_600")
      },
      {
        id: "weekly_friend_6",
        type: "weekly",
        name: t.quest_WeeklyFriend6,
        desc: t.quest_WeeklyFriend6Desc,
        curr: weeklyFriendGames,
        total: 6,
        coins: 1000,
        done: weeklyFriendGames >= 6,
        claimed: isPeriodClaimed("weekly_friend_6")
      },
      {
        id: "weekly_win_15",
        type: "weekly",
        name: t.quest_WeeklyWin15,
        desc: t.quest_WeeklyWin15Desc,
        curr: weeklyWins,
        total: 15,
        coins: 1000,
        done: weeklyWins >= 15,
        claimed: isPeriodClaimed("weekly_win_15")
      },
      {
        id: "weekly_play_45",
        type: "weekly",
        name: t.quest_WeeklyPlay45,
        desc: t.quest_WeeklyPlay45Desc,
        curr: weeklyPlayed,
        total: 45,
        coins: 1200,
        done: weeklyPlayed >= 45,
        claimed: isPeriodClaimed("weekly_play_45")
      },
      {
        id: "weekly_explorer_10",
        type: "weekly",
        name: t.quest_WeeklyExplorer10,
        desc: t.quest_WeeklyExplorer10Desc,
        curr: weeklyGames.length,
        total: 10,
        coins: 1400,
        done: weeklyGames.length >= 10,
        claimed: isPeriodClaimed("weekly_explorer_10")
      },
      {
        id: "weekly_friend_10",
        type: "weekly",
        name: t.quest_WeeklyFriend10,
        desc: t.quest_WeeklyFriend10Desc,
        curr: weeklyFriendGames,
        total: 10,
        coins: 1400,
        done: weeklyFriendGames >= 10,
        claimed: isPeriodClaimed("weekly_friend_10")
      },
      {
        id: "weekly_moves_1000",
        type: "weekly",
        name: t.quest_WeeklyMoves1000,
        desc: t.quest_WeeklyMoves1000Desc,
        curr: weeklyMoves,
        total: 1000,
        coins: 1600,
        done: weeklyMoves >= 1000,
        claimed: isPeriodClaimed("weekly_moves_1000")
      },
      {
        id: "weekly_win_25",
        type: "weekly",
        name: t.quest_WeeklyWin25,
        desc: t.quest_WeeklyWin25Desc,
        curr: weeklyWins,
        total: 25,
        coins: 2000,
        done: weeklyWins >= 25,
        claimed: isPeriodClaimed("weekly_win_25")
      },

      // MONTHLY QUESTS
      {
        id: "monthly_play_100",
        type: "monthly",
        name: t.quest_MonthlyPlay100,
        desc: t.quest_MonthlyPlay100Desc,
        curr: monthlyPlayed,
        total: 100,
        coins: 2000,
        done: monthlyPlayed >= 100,
        claimed: isPeriodClaimed("monthly_play_100")
      },
      {
        id: "monthly_win_35",
        type: "monthly",
        name: t.quest_MonthlyWin35,
        desc: t.quest_MonthlyWin35Desc,
        curr: monthlyWins,
        total: 35,
        coins: 3000,
        done: monthlyWins >= 35,
        claimed: isPeriodClaimed("monthly_win_35")
      },
      {
        id: "monthly_play_140",
        type: "monthly",
        name: t.quest_MonthlyPlay140,
        desc: t.quest_MonthlyPlay140Desc,
        curr: monthlyPlayed,
        total: 140,
        coins: 3500,
        done: monthlyPlayed >= 140,
        claimed: isPeriodClaimed("monthly_play_140")
      },
      {
        id: "monthly_explorer_12",
        type: "monthly",
        name: t.quest_MonthlyExplorer12,
        desc: t.quest_MonthlyExplorer12Desc,
        curr: monthlyGames.length,
        total: 12,
        coins: 3500,
        done: monthlyGames.length >= 12,
        claimed: isPeriodClaimed("monthly_explorer_12")
      },
      {
        id: "monthly_moves_2500",
        type: "monthly",
        name: t.quest_MonthlyMoves2500,
        desc: t.quest_MonthlyMoves2500Desc,
        curr: monthlyMoves,
        total: 2500,
        coins: 3500,
        done: monthlyMoves >= 2500,
        claimed: isPeriodClaimed("monthly_moves_2500")
      },
      {
        id: "monthly_friend_20",
        type: "monthly",
        name: t.quest_MonthlyFriend20,
        desc: t.quest_MonthlyFriend20Desc,
        curr: monthlyFriendGames,
        total: 20,
        coins: 4000,
        done: monthlyFriendGames >= 20,
        claimed: isPeriodClaimed("monthly_friend_20")
      },
      {
        id: "monthly_win_50",
        type: "monthly",
        name: t.quest_MonthlyWin50,
        desc: t.quest_MonthlyWin50Desc,
        curr: monthlyWins,
        total: 50,
        coins: 4000,
        done: monthlyWins >= 50,
        claimed: isPeriodClaimed("monthly_win_50")
      },
      {
        id: "monthly_play_180",
        type: "monthly",
        name: t.quest_MonthlyPlay180,
        desc: t.quest_MonthlyPlay180Desc,
        curr: monthlyPlayed,
        total: 180,
        coins: 4500,
        done: monthlyPlayed >= 180,
        claimed: isPeriodClaimed("monthly_play_180")
      },
      {
        id: "monthly_friend_30",
        type: "monthly",
        name: t.quest_MonthlyFriend30,
        desc: t.quest_MonthlyFriend30Desc,
        curr: monthlyFriendGames,
        total: 30,
        coins: 4500,
        done: monthlyFriendGames >= 30,
        claimed: isPeriodClaimed("monthly_friend_30")
      },
      {
        id: "monthly_explorer_18",
        type: "monthly",
        name: t.quest_MonthlyExplorer18,
        desc: t.quest_MonthlyExplorer18Desc,
        curr: monthlyGames.length,
        total: 18,
        coins: 5000,
        done: monthlyGames.length >= 18,
        claimed: isPeriodClaimed("monthly_explorer_18")
      },
      {
        id: "monthly_moves_4000",
        type: "monthly",
        name: t.quest_MonthlyMoves4000,
        desc: t.quest_MonthlyMoves4000Desc,
        curr: monthlyMoves,
        total: 4000,
        coins: 6000,
        done: monthlyMoves >= 4000,
        claimed: isPeriodClaimed("monthly_moves_4000")
      },
      {
        id: "monthly_win_80",
        type: "monthly",
        name: t.quest_MonthlyWin80,
        desc: t.quest_MonthlyWin80Desc,
        curr: monthlyWins,
        total: 80,
        coins: 6500,
        done: monthlyWins >= 80,
        claimed: isPeriodClaimed("monthly_win_80")
      },
      // LIFETIME ACHIEVEMENTS — tiered ladders (mirrors the server table
      // in worker/src/social.ts; keep both copies in sync). Pre-tier ids
      // keep their original conditions so claimed state carries over.
      ...((() => {
        const lifetimeCurr: Record<string, number> = {
          matches: totalMatches,
          wins: totalWins,
          uniqueGames: uniqueGamesCount,
          friendGames: friendGamesPlayed,
          collection: totalSkinsCount,
          winStreak: maxWinStreak,
          gamesWith10Wins: multiGameWinCount,
          level: getPlayerLevel(userProfile?.exp ?? 0).level,
        };
        const lifetimeDefs = [
        { id: "lifetime_beginner_journey", metric: "matches", total: 10, coins: 1000,
          name: t.quest_beginnerJourney, desc: t.quest_beginnerJourneyDesc },
        { id: "lifetime_play_50", metric: "matches", total: 50, coins: 2000,
          name: formatStr(t.quest_lifeMatchesName, { count: (50).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeMatchesDesc, { count: (50).toLocaleString('en-US') }) },
        { id: "lifetime_play_100", metric: "matches", total: 100, coins: 4000,
          name: formatStr(t.quest_lifeMatchesName, { count: (100).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeMatchesDesc, { count: (100).toLocaleString('en-US') }) },
        { id: "lifetime_play_250", metric: "matches", total: 250, coins: 8000,
          name: formatStr(t.quest_lifeMatchesName, { count: (250).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeMatchesDesc, { count: (250).toLocaleString('en-US') }) },
        { id: "lifetime_play_500", metric: "matches", total: 500, coins: 15000,
          name: formatStr(t.quest_lifeMatchesName, { count: (500).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeMatchesDesc, { count: (500).toLocaleString('en-US') }) },
        { id: "lifetime_veteran_player", metric: "matches", total: 1000, coins: 40000,
          name: t.quest_veteranPlayer, desc: t.quest_veteranPlayerDesc },
        { id: "lifetime_play_2500", metric: "matches", total: 2500, coins: 75000,
          name: formatStr(t.quest_lifeMatchesName, { count: (2500).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeMatchesDesc, { count: (2500).toLocaleString('en-US') }) },
        { id: "lifetime_ultimate_legend", metric: "matches", total: 5000, coins: 300000,
          name: t.quest_ultimateLegend, desc: t.quest_ultimateLegendDesc },
        { id: "lifetime_win_10", metric: "wins", total: 10, coins: 1000,
          name: formatStr(t.quest_lifeWinsName, { count: (10).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeWinsDesc, { count: (10).toLocaleString('en-US') }) },
        { id: "lifetime_win_50", metric: "wins", total: 50, coins: 3000,
          name: formatStr(t.quest_lifeWinsName, { count: (50).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeWinsDesc, { count: (50).toLocaleString('en-US') }) },
        { id: "lifetime_master_player", metric: "wins", total: 100, coins: 8000,
          name: t.quest_masterPlayer, desc: t.quest_masterPlayerDesc },
        { id: "lifetime_win_250", metric: "wins", total: 250, coins: 20000,
          name: formatStr(t.quest_lifeWinsName, { count: (250).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeWinsDesc, { count: (250).toLocaleString('en-US') }) },
        { id: "lifetime_game_master", metric: "wins", total: 500, coins: 75000,
          name: t.quest_gameMaster, desc: t.quest_gameMasterDesc },
        { id: "lifetime_win_1000", metric: "wins", total: 1000, coins: 120000,
          name: formatStr(t.quest_lifeWinsName, { count: (1000).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeWinsDesc, { count: (1000).toLocaleString('en-US') }) },
        { id: "lifetime_game_explorer", metric: "uniqueGames", total: 5, coins: 3000,
          name: t.quest_gameExplorer, desc: t.quest_gameExplorerLifetimeDesc },
        { id: "lifetime_explorer_10", metric: "uniqueGames", total: 10, coins: 8000,
          name: formatStr(t.quest_lifeGamesName, { count: (10).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeGamesDesc, { count: (10).toLocaleString('en-US') }) },
        { id: "lifetime_explorer_15", metric: "uniqueGames", total: 15, coins: 20000,
          name: formatStr(t.quest_lifeGamesName, { count: (15).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeGamesDesc, { count: (15).toLocaleString('en-US') }) },
        { id: "lifetime_explorer_18", metric: "uniqueGames", total: 18, coins: 40000,
          name: formatStr(t.quest_lifeGamesName, { count: (18).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeGamesDesc, { count: (18).toLocaleString('en-US') }) },
        { id: "lifetime_friend_10", metric: "friendGames", total: 10, coins: 1000,
          name: formatStr(t.quest_lifeFriendName, { count: (10).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeFriendDesc, { count: (10).toLocaleString('en-US') }) },
        { id: "lifetime_friend_50", metric: "friendGames", total: 50, coins: 3000,
          name: formatStr(t.quest_lifeFriendName, { count: (50).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeFriendDesc, { count: (50).toLocaleString('en-US') }) },
        { id: "lifetime_friend_100", metric: "friendGames", total: 100, coins: 6000,
          name: formatStr(t.quest_lifeFriendName, { count: (100).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeFriendDesc, { count: (100).toLocaleString('en-US') }) },
        { id: "lifetime_friend_250", metric: "friendGames", total: 250, coins: 15000,
          name: formatStr(t.quest_lifeFriendName, { count: (250).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeFriendDesc, { count: (250).toLocaleString('en-US') }) },
        { id: "lifetime_social_legend", metric: "friendGames", total: 500, coins: 50000,
          name: t.quest_socialLegend, desc: t.quest_socialLegendDesc },
        { id: "lifetime_collection_5", metric: "collection", total: 5, coins: 1000,
          name: formatStr(t.quest_lifeCollectionName, { count: (5).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeCollectionDesc, { count: (5).toLocaleString('en-US') }) },
        { id: "lifetime_collection_10", metric: "collection", total: 10, coins: 3000,
          name: formatStr(t.quest_lifeCollectionName, { count: (10).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeCollectionDesc, { count: (10).toLocaleString('en-US') }) },
        { id: "lifetime_collection_master", metric: "collection", total: 20, coins: 20000,
          name: t.quest_collectionMaster, desc: t.quest_collectionMasterDesc },
        { id: "lifetime_collection_40", metric: "collection", total: 40, coins: 40000,
          name: formatStr(t.quest_lifeCollectionName, { count: (40).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeCollectionDesc, { count: (40).toLocaleString('en-US') }) },
        { id: "lifetime_streak_3", metric: "winStreak", total: 3, coins: 1000,
          name: formatStr(t.quest_lifeStreakName, { count: (3).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeStreakDesc, { count: (3).toLocaleString('en-US') }) },
        { id: "lifetime_streak_5", metric: "winStreak", total: 5, coins: 3000,
          name: formatStr(t.quest_lifeStreakName, { count: (5).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeStreakDesc, { count: (5).toLocaleString('en-US') }) },
        { id: "lifetime_perfect_streak", metric: "winStreak", total: 10, coins: 25000,
          name: t.quest_perfectStreak, desc: t.quest_perfectStreakDesc },
        { id: "lifetime_streak_15", metric: "winStreak", total: 15, coins: 60000,
          name: formatStr(t.quest_lifeStreakName, { count: (15).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeStreakDesc, { count: (15).toLocaleString('en-US') }) },
        { id: "lifetime_multi_3", metric: "gamesWith10Wins", total: 3, coins: 5000,
          name: formatStr(t.quest_lifeMultiName, { count: (3).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeMultiDesc, { count: (3).toLocaleString('en-US') }) },
        { id: "lifetime_multi_game_champion", metric: "gamesWith10Wins", total: 5, coins: 20000,
          name: t.quest_multiGameChampion, desc: t.quest_multiGameChampionDesc },
        { id: "lifetime_multi_10", metric: "gamesWith10Wins", total: 10, coins: 50000,
          name: formatStr(t.quest_lifeMultiName, { count: (10).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeMultiDesc, { count: (10).toLocaleString('en-US') }) },
        { id: "lifetime_level_5", metric: "level", total: 5, coins: 1000,
          name: formatStr(t.quest_lifeLevelName, { count: (5).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeLevelDesc, { count: (5).toLocaleString('en-US') }) },
        { id: "lifetime_level_10", metric: "level", total: 10, coins: 4000,
          name: formatStr(t.quest_lifeLevelName, { count: (10).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeLevelDesc, { count: (10).toLocaleString('en-US') }) },
        { id: "lifetime_level_20", metric: "level", total: 20, coins: 12000,
          name: formatStr(t.quest_lifeLevelName, { count: (20).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeLevelDesc, { count: (20).toLocaleString('en-US') }) },
        { id: "lifetime_level_30", metric: "level", total: 30, coins: 30000,
          name: formatStr(t.quest_lifeLevelName, { count: (30).toLocaleString('en-US') }), desc: formatStr(t.quest_lifeLevelDesc, { count: (30).toLocaleString('en-US') }) },
        ];
        return lifetimeDefs.map(d => ({
          id: d.id,
          type: "permanent",
          metric: d.metric,
          name: d.name,
          desc: d.desc,
          curr: lifetimeCurr[d.metric],
          total: d.total,
          coins: d.coins,
          done: lifetimeCurr[d.metric] >= d.total,
          claimed: claimedAchievements.includes(d.id),
        }));
      })()),
    ];
    // Only this period's selected quests are shown (same selection for
    // every user; lifetime achievements are always shown).
    const now = new Date();
    const selected = new Set([
      ...selectedQuestIds('daily', now),
      ...selectedQuestIds('weekly', now),
      ...selectedQuestIds('monthly', now),
    ]);
    const poolOrder = (id: string) => {
      for (const period of ['daily', 'weekly', 'monthly'] as const) {
        const idx = QUEST_POOLS[period].ids.indexOf(id);
        if (idx >= 0) return idx;
      }
      return 0;
    };
    return allQuests
      .filter(q => q.type === 'permanent' || selected.has(q.id))
      .sort((a, b) => (a.type === b.type ? poolOrder(a.id) - poolOrder(b.id) : 0));
  }, [userProfile, currentUser, guestClaimedAchievements, sessionClaimedIds, myStats, t]);

  // Unclaimed quest/achievement count for the nav badges. Same
  // calculation as the claimable count inside the quests screen
  // (achievements is computed from myStats, which loadMyStats fetches
  // on lobby mount / login and again when the achievements tab opens;
  // returning from a game remounts Lobbies, so it refetches then too).
  const claimableQuestCount = achievements.filter(a => a.done && !a.claimed).length;
  const renderQuestNavBadge = (positionClass: string) => claimableQuestCount > 0 ? (
    <span className={`absolute ${positionClass} z-10 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center shadow ring-2 ring-slate-950 pointer-events-none`}>
      {claimableQuestCount > 99 ? '99+' : claimableQuestCount}
    </span>
  ) : null;

  const [celebrationReward, setCelebrationReward] = useState<{ coins: number; name: string } | null>(null);
  const [levelUpData, setLevelUpData] = useState<{ isOpen: boolean; oldLevel: number; newLevel: number; bonusCoins: number } | null>(null);

  const handleLevelUpClaim = async (bonusCoinsToAdd: number) => {
    if (!levelUpData) return;
    const claimedTargetLevel = levelUpData.newLevel;

    if (!isGuest && currentUser?.uid) {
      try {
        // v1.2: the server checks the level and awards the 1000 coins.
        const { coins } = await claimLevelUpReward(claimedTargetLevel);
        const currentCoins = userProfile?.coins ?? 5000;
        setUserProfile((prev: any) => prev ? {
          ...prev,
          coins: currentCoins + coins,
          lastClaimedLevel: claimedTargetLevel,
          level: claimedTargetLevel
        } : null);
      } catch (e: any) {
        // Already claimed on the server (e.g. claimed from another
        // device/tab) — sync the local state so the modal stops reappearing.
        if (e?.status === 409) {
          setUserProfile((prev: any) => prev ? { ...prev, lastClaimedLevel: claimedTargetLevel } : null);
        }
        console.error("Failed to claim level up reward:", e);
      }
    } else {
      const currentCoins = guestCoins;
      const updatedCoins = currentCoins + bonusCoinsToAdd;
      setGuestCoins(updatedCoins);
      setUserProfile((prev: any) => prev ? {
        ...prev,
        coins: updatedCoins,
        lastClaimedLevel: claimedTargetLevel,
        level: claimedTargetLevel
      } : null);
    }
  };

  useEffect(() => {
    if (userProfile?.exp !== undefined && userProfile?.exp !== null) {
      const currentExp = userProfile.exp;
      const currentLevel = getPlayerLevel(currentExp).level;
      
      // v1.2.10: level 1 is the starting level, and lastClaimedLevel is 0
      // when nothing was ever claimed — baseline it at 1. Without this, a
      // level-1 user sees the modal on every reload (level 1 > 0) and the
      // claim for level 1 is rejected server-side, so no coins ever arrive
      // and the popup repeats forever. (The v1.2.8 full-profile boot
      // exposed the 0: before, the missing field fell back to the DB level,
      // which is 1 — and the DB level is never updated on exp gain.)
      const rawClaimed = userProfile.lastClaimedLevel;
      const lastClaimedLevel = Math.max(
        1,
        typeof rawClaimed === 'number'
          ? rawClaimed
          : isGuest
            ? 1
            : (userProfile.level && userProfile.level < 1000) ? userProfile.level : currentLevel,
      );

      if (currentLevel > lastClaimedLevel) {
        const oldLevel = lastClaimedLevel;
        const newLevel = currentLevel;
        const bonusCoins = (newLevel - oldLevel) * 1000;
        setLevelUpData({
          isOpen: true,
          oldLevel,
          newLevel,
          bonusCoins
        });
      }
    }
  }, [userProfile?.exp, userProfile?.lastClaimedLevel, userProfile?.level, isGuest]);

  const handleTriggerLevelUpPreview = async () => {
    const currentExp = userProfile?.exp ?? 0;
    const currentLevel = getPlayerLevel(currentExp).level;
    const oldLevel = currentLevel;
    const newLevel = oldLevel + 1;
    const newExp = (newLevel - 1) * 300 + 10;
    
    setLevelUpData({
      isOpen: true,
      oldLevel,
      newLevel,
      bonusCoins: 1000
    });

    if (!isGuest && currentUser?.uid) {
      await updateUserSettings(currentUser.uid, { exp: newExp });
      setUserProfile((prev: any) => prev ? { ...prev, exp: newExp } : null);
    } else {
      setUserProfile((prev: any) => prev ? { ...prev, exp: newExp } : null);
    }
  };

  const handleClaimReward = async (id: string, e?: React.MouseEvent) => {
    const item = achievements.find(a => a.id === id);
    if (!item || !item.done || item.claimed) return;
    if (e) { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); triggerCoinFlight(r.left + r.width / 2, r.top + r.height / 2); }

    triggerClaimSound();
    setSessionClaimedIds(prev => Array.from(new Set([...prev, id])));

    setCelebrationReward({ coins: item.coins, name: item.name });

    const targetUid = userProfile?.uid || currentUser?.uid;
    if (!isGuest && targetUid) {
      const currentCoins = (userProfile?.coins !== undefined) ? userProfile.coins : 500;
      const claimed = userProfile?.unlockedAchievements ?? [];
      const claimKey = questClaimKey(id);
      const updatedClaimed = claimed.includes(claimKey) ? claimed : [...claimed, claimKey];
      const nextCoins = currentCoins + item.coins;

      setUserProfile((prev: any) => prev ? {
        ...prev,
        coins: nextCoins,
        unlockedAchievements: updatedClaimed
      } : null);

      try {
        // v1.2: the server checks completion, applies the once-only rule
        // and credits the coins; the local state above already shows it.
        await claimAchievement(id);
        loadMyStats();
      } catch (e) {
        console.error("Failed to claim achievement reward:", e);
      }
    } else {
      const nextGuestCoins = guestCoins + item.coins;
      setGuestCoins(nextGuestCoins);

      const updatedClaimed = guestClaimedAchievements.includes(id) ? guestClaimedAchievements : [...guestClaimedAchievements, id];
      setGuestClaimedAchievements(updatedClaimed);
    }
  };

  const handleClaimAllRewards = async (e?: React.MouseEvent) => {
    const completedUnclaimed = achievements.filter(a => a.done && !a.claimed);
    if (completedUnclaimed.length === 0) return;
    if (e) { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); triggerCoinFlight(r.left + r.width / 2, r.top + r.height / 2); }

    triggerClaimSound();

    let totalCoins = 0;
    const idsToClaim: string[] = [];

    completedUnclaimed.forEach(item => {
      totalCoins += item.coins;
      idsToClaim.push(item.id);
    });

    setSessionClaimedIds(prev => Array.from(new Set([...prev, ...idsToClaim])));

    setCelebrationReward({
      coins: totalCoins,
      name: formatStr(t.quest_allCompleted, { count: completedUnclaimed.length })
    });

    const targetUid = userProfile?.uid || currentUser?.uid;
    if (!isGuest && targetUid) {
      const currentCoins = (userProfile?.coins !== undefined) ? userProfile.coins : 500;
      const claimed = userProfile?.unlockedAchievements ?? [];
      const updatedClaimed = [...claimed];
      idsToClaim.forEach(id => {
        const claimKey = questClaimKey(id);
        if (!updatedClaimed.includes(claimKey)) updatedClaimed.push(claimKey);
      });
      const nextCoins = currentCoins + totalCoins;

      setUserProfile((prev: any) => prev ? {
        ...prev,
        coins: nextCoins,
        unlockedAchievements: updatedClaimed
      } : null);

      // v1.2: claim each achievement on the server (validated, once-only).
      for (const aid of idsToClaim) {
        try {
          await claimAchievement(aid);
        } catch (e) {
          console.error("Failed to claim achievement reward:", aid, e);
        }
      }
      loadMyStats();
    } else {
      const nextGuestCoins = guestCoins + totalCoins;
      setGuestCoins(nextGuestCoins);

      const updatedClaimed = [...guestClaimedAchievements];
      idsToClaim.forEach(id => {
        const claimKey = questClaimKey(id);
        if (!updatedClaimed.includes(claimKey)) updatedClaimed.push(claimKey);
      });
      setGuestClaimedAchievements(updatedClaimed);
    }
  };

  const sortedFriendsLeaderboard = useMemo(() => {
    const list = [...friends].map(f => {
      const played = f.gamesPlayed || 0;
      const won = f.wins || 0;
      const winRate = played > 0 ? Math.round((won / played) * 100) : 0;
      return {
        ...f,
        gamesWon: won,
        winRate: `${winRate}%`,
        rating: ratingForGame(f.ratings, leaderboardRatingGame, f.rating)
      };
    });

    if (currentUser && userProfile) {
      const exists = list.some(f => f.uid === currentUser.uid);
      if (!exists) {
        const played = userProfile.gamesPlayed || 0;
        const won = userProfile.wins || userProfile.gamesWon || 0;
        const winRate = played > 0 ? Math.round((won / played) * 100) : 0;
        list.push({
          uid: currentUser.uid,
          username: userProfile.username || t.common_you,
          gamesPlayed: played,
          wins: won,
          gamesWon: won,
          winRate: `${winRate}%`,
          rating: ratingForGame(userProfile.ratings, leaderboardRatingGame, userProfile.rating),
          ratings: userProfile.ratings || {},
          bestRating: userProfile.bestRating ?? null,
          exp: userProfile.exp || 0,
          coins: userProfile.coins || 500,
          photoURL: userProfile.photoURL || '',
          bio: userProfile.bio || '',
          gender: userProfile.gender || '',
          titleSelected: userProfile.titleSelected || '',
          lastActive: userProfile.lastActive || Date.now(),
          addedAt: null
        });
      }
    }

    return list.sort((a, b) => {
      if (leaderboardSort === 'rating') {
        if ((b.rating || 0) !== (a.rating || 0)) return (b.rating || 0) - (a.rating || 0);
        return (b.gamesWon || 0) - (a.gamesWon || 0);
      }
      if ((b.gamesWon || 0) !== (a.gamesWon || 0)) {
        return (b.gamesWon || 0) - (a.gamesWon || 0);
      }
      return (b.exp || 0) - (a.exp || 0);
    });
  }, [friends, currentUser, userProfile, leaderboardSort, leaderboardRatingGame]);

  // 総合レート表示には段位が無いので、ランク列自体を消して3列にする
  const leaderboardHideRankCol = leaderboardSort === 'rating' && leaderboardRatingGame === 'total';
  const leaderboardGridCols = leaderboardHideRankCol
    ? 'grid-cols-[28px_1fr_68px] sm:grid-cols-[40px_1fr_96px]'
    : 'grid-cols-[28px_1fr_64px_68px] sm:grid-cols-[40px_1fr_96px_96px]';

    // Auth form states
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authPasswordConfirm, setAuthPasswordConfirm] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  // Admin bootstrap password (ADMIN_PASSWORD secret). Only shown when
  // registering the "admin" username; never stored, cleared after submit.
  const [authAdminPassword, setAuthAdminPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
    const [showBoardSelectionPopup, setShowBoardSelectionPopup] = useState(false);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<'solo' | 'duo' | 'squad'>('squad');

  // Profile Edit states
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editUsernameInput, setEditUsernameInput] = useState('');
  const [editGender, setEditGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [editBio, setEditBio] = useState('');
  const [editCountryName, setEditCountryName] = useState('');
  const [editCountryFlag, setEditCountryFlag] = useState('');
  const [editPhotoURL, setEditPhotoURL] = useState('');
  const [editPasswordInput, setEditPasswordInput] = useState('');
  const [editCurrentPasswordInput, setEditCurrentPasswordInput] = useState('');
  const [showEditPasswordInput, setShowEditPasswordInput] = useState(false);
  const [editProfileError, setEditProfileError] = useState<string | null>(null);
  const [editProfileSuccess, setEditProfileSuccess] = useState<string | null>(null);
  const [editProfileLoading, setEditProfileLoading] = useState(false);
  const [profileTab, setProfileTab] = useState<'username' | 'friends'>('username');

  // Friends form states
  const [friendSearch, setFriendSearch] = useState('');
  const [searchedUserResult, setSearchedUserResult] = useState<UserProfile | null>(null);
  const [sentRequestStatus, setSentRequestStatus] = useState<'pending' | 'accepted' | 'rejected' | null>(null);
  const [showLogoutWarning, setShowLogoutWarning] = useState(false);
  const [showDeleteFriendWarning, setShowDeleteFriendWarning] = useState(false);
  const [friendToDelete, setFriendToDelete] = useState<FriendItem | null>(null);
  const [friendError, setFriendError] = useState<string | null>(null);
  const [friendSuccess, setFriendSuccess] = useState<string | null>(null);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [isDeleteMode, setIsDeleteMode] = useState(false);

  // Admin states
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [adminUsersList, setAdminUsersList] = useState<AdminUserRecord[]>([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [adminSearchTerm, setAdminSearchTerm] = useState('');
  const [adminActionError, setAdminActionError] = useState<string | null>(null);
  const [adminActionSuccess, setAdminActionSuccess] = useState<string | null>(null);

  // Admin Edit User state
  const [editingUserRecord, setEditingUserRecord] = useState<AdminUserRecord | null>(null);
  const [adminEditName, setAdminEditName] = useState('');
  const [adminEditCoins, setAdminEditCoins] = useState<number>(500);
  const [adminEditWins, setAdminEditWins] = useState<number>(0);
  const [adminEditLosses, setAdminEditLosses] = useState<number>(0);
  const [adminEditExp, setAdminEditExp] = useState<number>(0);
  const [adminUpdateLoading, setAdminUpdateLoading] = useState(false);

  // Copy success animation key
  const [copiedUid, setCopiedUid] = useState<string | null>(null);
  const [copiedUsername, setCopiedUsername] = useState<string | null>(null);

  // Other User Popup profile states
  const [selectedFriendProfile, setSelectedFriendProfile] = useState<FriendItem | null>(null);
  const [friendProfileModalOpen, setFriendProfileModalOpen] = useState(false);



  // Match History states
  const [matchHistory, setMatchHistory] = useState<MatchHistoryRecord[]>([]);
  const [recentMatchesLoading, setRecentMatchesLoading] = useState(false);

  // Custom Game Mode (Classic vs Arcade)
  const [gameRuleMode, setGameRuleMode] = useState<'classic' | 'arcade'>('classic');

  // Background Audio music choice
  const [backgroundTrack, setBackgroundTrack] = useState<string>(() => {
    return safeStorage.getItem('ludo_soundtrack_choice') || 'none';
  });

  // Load matches & background track logic
  useEffect(() => {
    const fetchHistory = async () => {
      setRecentMatchesLoading(true);
      try {
        const list = await fetchRecentMatches();
        setMatchHistory(list);
      } catch (err) {
        console.warn("Could not fetch match history", err);
      } finally {
        setRecentMatchesLoading(false);
      }
    };
    fetchHistory();
  }, [userProfile]);

  // Handle procedural background soundtrack loop triggers
  useEffect(() => {
    safeStorage.setItem('ludo_soundtrack_choice', backgroundTrack);
    setSoundtrack(backgroundTrack);
    return () => {
      setSoundtrack('none'); // silent when unmounted
    };
  }, [backgroundTrack]);

  // Real-time notifications (invitations)
  const [notifications, setNotifications] = useState<GameInviteNotification[]>([]);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const mobileNotifContainerRef = useRef<HTMLDivElement>(null);

  const knownNotifIdsRef = useRef<Set<string>>(new Set());
  const isFirstNotifLoadRef = useRef(true);

  // Auto-close notifications dropdown when clicking/touching outside
  useEffect(() => {
    // Disabled as per user request to only close via the Close button
  }, [showNotificationsDropdown]);

  // v1.2: subscribe to notifications (invites / friend requests / gifts).
  // The poller returns all recent notifications; new arrivals play a
  // sound (skipped on the first load so old ones don't chime).
  useEffect(() => {
    const uid = userProfile?.uid || currentUser?.uid;
    if (!uid || isGuest) {
      setNotifications([]);
      knownNotifIdsRef.current = new Set();
      isFirstNotifLoadRef.current = true;
      return;
    }
    const unsubscribe = subscribeNotifications(uid, (list) => {
      setNotifications(list);
      if (isFirstNotifLoadRef.current) {
        knownNotifIdsRef.current = new Set(list.map((n) => n.id));
        isFirstNotifLoadRef.current = false;
        return;
      }
      const fresh = list.filter((n) => !knownNotifIdsRef.current.has(n.id));
      if (fresh.length > 0) {
        knownNotifIdsRef.current = new Set(list.map((n) => n.id));
        playNotificationSound();
        // Gift coins are credited server-side at send time, so a fresh
        // gift notification means the balance already changed.
        if (fresh.some((n) => n.type === 'gift')) {
          window.dispatchEvent(new Event('nj-balance-refresh'));
        }
      }
    });
    return unsubscribe;
  }, [currentUser, userProfile?.uid]);

  const handleToggleNotifications = async () => {
    resumeAudioContext();
    playMenuClickSound();
    const targetState = !showNotificationsDropdown;
    setShowNotificationsDropdown(targetState);
    if (targetState) {
      const customUid = (userProfile?.uid || currentUser?.uid || '');
      const targetUid = userProfile?.uid || (currentUser && !currentUser.isAnonymous ? currentUser.uid : null) || customUid;
      if (targetUid) {
        const unreadIds = notifications.filter(n => !n.isRead).map(n => n.id);
        if (unreadIds.length > 0) {
          try {
            await markNotificationsAsRead(targetUid, unreadIds);
          } catch (error) {
            console.error("Error marking notifications as read:", error);
          }
        }
      }
    }
  };

  const handleAcceptInvite = async (notif: GameInviteNotification) => {
    try {
      const customUid = (userProfile?.uid || currentUser?.uid || '');
      const targetUid = userProfile?.uid || (currentUser && !currentUser.isAnonymous ? currentUser.uid : null) || customUid;
      if (!targetUid) return;

      if (notif.type === 'gift') {
        try {
          await updateNotificationStatus(targetUid, notif.id, 'accepted');
          playNotificationSound();
        } catch (e) {
          console.error("Error updating gift notification status:", e);
        }
        return;
      }

      if (notif.type === 'friend_request') {
        const myUsername = userProfile?.username || currentUser?.displayName || t.common_player;
        setFriendsLoading(true);
        setFriendError(null);
        setFriendSuccess(null);
        try {
          await acceptFriendRequest(
            targetUid,
            myUsername,
            notif.fromUid,
            notif.fromUsername,
            notif.id
          );
          // Reload friends catalog after adding
          const list = await getFriendsList(targetUid);
          setFriends(list);
          setFriendSuccess(formatStr(t.toast_friendConnected, { name: notif.fromUsername }));
        } catch (err: any) {
          console.error("Accept friend request error:", err);
          // v1.2.4: surface the server's reason (e.g. 'request already
          // handled') instead of a generic message.
          setFriendError(err?.message || t.error_acceptFriend);
        } finally {
          setFriendsLoading(false);
          // Reset states after a visual timeout so dropdown updates smoothly
          setTimeout(() => {
            setFriendSuccess(null);
            setFriendError(null);
          }, 4000);
        }
        return;
      }

      const cleanCode = notif.roomId.toUpperCase();
      setRoomCode(cleanCode);

      setLocalError(null);
      setCheckingRoom(true);

      const fetched = await fetchRoom(cleanCode).catch(() => null);
      if (!fetched?.room?.state) {
        setLocalError(t.error_roomNotExist);
        setCheckingRoom(false);
        return;
      }

      const state = fetched.room.state as any;
      if (state.status !== 'waiting') {
        setLocalError(t.error_gameStarted);
        setCheckingRoom(false);
        return;
      }

      // Check if player is already registered as a color in this room
      let existingCol: Color | null = null;
      if (state.players) {
        Object.keys(state.players).forEach((key) => {
          const p = state.players[key as Color];
          if (p && p.id === targetUid) {
            existingCol = key as Color;
          }
        });
      }

      if (existingCol) {
        const actualUserName = isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim();
        onJoinRoom(actualUserName || t.common_player, cleanCode, existingCol);
        setCheckingRoom(false);
        await removeNotification(targetUid, notif.id);
        setShowNotificationsDropdown(false);
        return;
      }

      // Find occupied colors
      const occupied: Color[] = [];
      if (state.players) {
        Object.keys(state.players).forEach((key) => {
          if (state.players[key as Color] !== null) {
            occupied.push(key as Color);
          }
        });
      }

      if (occupied.length >= 4) {
        setLocalError(t.error_roomFull4);
        setCheckingRoom(false);
        return;
      }

      // Select first available color
      const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
      const defaultAvailable = colorsOrder.find((col) => !occupied.includes(col)) || 'red';

      setPendingMode('join');
      setOccupiedColors(occupied);
      setSelectedColor(defaultAvailable);

      // Save prompt data and display choice modal!
      setInvitePromptData({
        cleanCode,
        defaultAvailable,
        occupied
      });
      setShowInvitePrompt(true);

      // Update notification status to accepted
      await updateNotificationStatus(targetUid, notif.id, 'accepted');
      setShowNotificationsDropdown(false);
    } catch (err) {
      console.error("Accept invite error:", err);
      setLocalError(t.error_verifyInvite);
    } finally {
      setCheckingRoom(false);
    }
  };

  const handleRejectInvite = async (notif: GameInviteNotification) => {
    try {
      const targetUid = userProfile?.uid || currentUser?.uid;
      if (!targetUid) return;

      await updateNotificationStatus(targetUid, notif.id, 'rejected');
    } catch (err) {
      console.error("Reject invite error:", err);
    }
  };

  const handleDeleteSingleNotification = async (notifId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const targetUid = userProfile?.uid || currentUser?.uid;
      if (!targetUid) return;
      await removeNotification(targetUid, notifId);
    } catch (err) {
      console.error("Delete notification error:", err);
    }
  };

  const handleClearAllNotifications = async () => {
    try {
      const targetUid = userProfile?.uid || currentUser?.uid;
      if (!targetUid) return;
      await clearAllNotifications(targetUid);
    } catch (err) {
      console.error("Clear all notifications error:", err);
    }
  };

  const error = getFriendlyErrorMessage(parentError || localError);

  // Session check on boot (D1 v1: GET /api/auth/me via the HttpOnly cookie).
  // Logged-out users see the login screen; never auto-enter as Guest.
  // v1.2.2: getSessionUser() caches in-memory — invalidate first, or the
  // lobby keeps showing the pre-game balance until a full page reload
  // (entry fees / match rewards / gifts all move coins server-side).
  useEffect(() => {
    let cancelled = false;
    invalidateSessionUser();
    getSessionUser()
      .then((me) => {
        if (cancelled) return;
        if (me) {
          setCurrentUser({ uid: me.uid, username: me.username, isAnonymous: false });
          setUserName(me.username);
          // v1.2.8: load the full public profile (country/flag, skins,
          // photoURL) instead of only the session fields, so the header
          // and results screens show the flag too. Falls back to the
          // session fields if the profile fetch fails.
          const partialProfile = {
            uid: me.uid,
            username: me.username,
            coins: me.coins,
            exp: me.exp ?? 0,
            rating: typeof me.rating === 'number' ? me.rating : 0,
            ratings: me.ratings || {},
            bestRating: me.bestRating ?? null,
            level: me.level ?? 1,
            gamesPlayed: me.gamesPlayed ?? 0,
            wins: me.wins ?? 0,
            losses: me.losses ?? 0,
            photoURL: me.photoURL ?? '',
          } as UserProfile;
          getUserProfile(me.uid)
            .then((full) => {
              if (cancelled) return;
              setUserProfile((full ?? partialProfile) as UserProfile);
            })
            .catch(() => {
              if (cancelled) return;
              setUserProfile(partialProfile);
            });
        } else {
          setCurrentUser(null);
          setUserProfile(null);
          setUserName('');
        }
        setIsAuthInitialized(true);
      })
      .catch(() => {
        if (cancelled) return;
        setCurrentUser(null);
        setUserProfile(null);
        setIsAuthInitialized(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // v1.2.12: silently refresh the friends list so presence (Online / In
  // Game / Offline) updates without reopening the Friends tab. The list
  // used to load only on login/tab open, so a friend coming online was
  // invisible until then.
  const lobbyUid = currentUser?.uid;
  useEffect(() => {
    if (!lobbyUid || isGuest) return;
    let stopped = false;
    const timer = setInterval(() => {
      getFriendsList(lobbyUid)
        .then((list) => {
          if (stopped) return;
          // Skip the re-render when presence etc. did not change.
          setFriends((prev: any) => (JSON.stringify(prev) === JSON.stringify(list) ? prev : list));
        })
        .catch(() => {});
    }, 60000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [lobbyUid, isGuest]);

  // v1.2.6/1.2.7: refresh the header profile when the profile modal changes
  // the username or avatar. v1.2.10: the modal sends the fresh profile with
  // the event, so the header updates without another /me round trip. Events
  // without a payload still fall back to the /me refetch.
  useEffect(() => {
    const onProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail as Record<string, unknown> | undefined;
      if (detail && typeof detail === 'object') {
        setUserProfile((prev: any) => (prev ? { ...prev, ...detail } : null));
        if (typeof detail.username === 'string') setUserName(detail.username as string);
        return;
      }
      getSessionUser()
        .then((me) => {
          if (!me) return;
          setUserProfile((prev: any) => (prev ? { ...prev, username: me.username, photoURL: me.photoURL ?? '', coins: me.coins } : null));
          setUserName(me.username);
        })
        .catch(() => {});
    };
    window.addEventListener('nj-profile-updated', onProfileUpdated);
    return () => window.removeEventListener('nj-profile-updated', onProfileUpdated);
  }, []);

  // Coin balance refresh: api() broadcasts `nj-balance-refresh` after
  // every balance-affecting mutation (match rewards, entry fees/refunds,
  // claims, purchases, spin, gifts, admin edits), so the header capsule
  // updates immediately instead of waiting for a page reload (Kotaro,
  // 2026-12-14). Also re-check when the tab regains focus, which covers
  // changes made elsewhere (another tab/device, admin) while sitting in
  // the lobby. Focus checks are throttled; event refreshes coalesce.
  const balanceRefreshRef = useRef<{ inFlight: boolean; pending: boolean; lastAt: number }>({ inFlight: false, pending: false, lastAt: 0 });
  useEffect(() => {
    const refreshBalance = () => {
      const st = balanceRefreshRef.current;
      // Coalesce bursts (e.g. claim-all fires one event per achievement)
      // but always run one trailing fetch after the last event, so an
      // intermediate balance never overwrites the final one.
      if (st.inFlight) { st.pending = true; return; }
      st.inFlight = true;
      st.lastAt = Date.now();
      invalidateSessionUser();
      getSessionUser()
        .then((me) => {
          if (!me) return;
          setUserProfile((prev: any) => {
            if (!prev) return prev;
            if (prev.coins === me.coins && prev.exp === (me.exp ?? prev.exp)) return prev;
            return { ...prev, coins: me.coins, exp: me.exp ?? prev.exp, level: me.level ?? prev.level };
          });
        })
        .catch(() => {})
        .finally(() => {
          st.inFlight = false;
          if (st.pending) { st.pending = false; refreshBalance(); }
        });
    };
    const onFocus = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - balanceRefreshRef.current.lastAt < 10000) return;
      refreshBalance();
    };
    window.addEventListener('nj-balance-refresh', refreshBalance);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('nj-balance-refresh', refreshBalance);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, []);

  // Auto pre-fill room code from URL parameters if invited
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('join') || params.get('room') || params.get('invite');
    if (inviteCode) {
      setRoomCode(inviteCode.trim().toUpperCase());
      setActionType('join');
    }
  }, []);

  // Fetch admin user profiles list
  const loadAdminUsers = async () => {
    setAdminUsersLoading(true);
    setAdminActionError(null);
    try {
      const records = await adminGetAllUsers();
      setAdminUsersList(records);
    } catch (err) {
      console.error(err);
      setAdminActionError(t.error_fetchPlayers);
    } finally {
      setAdminUsersLoading(false);
    }
  };

  // Administrative function to delete all rooms safely from user's browser
  const [roomsConfirmDelete, setRoomsConfirmDelete] = useState(false);
  const [deletingRooms, setDeletingRooms] = useState(false);
  const handleAdminDeleteAllRooms = async () => {
    if (!roomsConfirmDelete) {
      setRoomsConfirmDelete(true);
      // Reset confirmations automatically after 5 seconds if not clicked again
      setTimeout(() => setRoomsConfirmDelete(false), 5000);
      return;
    }
    setRoomsConfirmDelete(false);
    setDeletingRooms(true);
    setAdminActionError(null);
    setAdminActionSuccess(null);
    try {
      await adminDeleteAllRooms();
      setAdminActionSuccess(t.toast_roomsDeleted);
    } catch (err: any) {
      console.error(err);
      setAdminActionError(t.error_deleteRoomsPrefix + (err.message || String(err)));
    } finally {
      setDeletingRooms(false);
    }
  };

  

    // D1 v1: username (ID) + password auth. No email, no Google/Apple,
    // no guest. passwordConfirm is checked client-side only, never sent.
    const handleUsernameAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    try {
      if (isRegistering) {
        if (!userName.trim()) {
          setAuthError(t.error_usernameRequired);
          setAuthLoading(false);
          return;
        }
        if (authPassword !== authPasswordConfirm) {
          setAuthError(t.error_passwordMismatch);
          setAuthLoading(false);
          return;
        }
        const res = await register(userName.trim(), authPassword, authAdminPassword || undefined);
        const profile = await getUserProfile(res.uid);
        if (profile) {
          setUserProfile(profile);
          setUserName(profile.username);
        }
        setCurrentUser({ uid: res.uid, username: res.username, isAnonymous: false });
      } else {
        const res = await login(userName.trim(), authPassword);
        const profile = await getUserProfile(res.uid);
        if (profile) {
          setUserProfile(profile);
          setUserName(profile.username);
        }
        setCurrentUser({ uid: res.uid, username: res.username, isAnonymous: false });
      }
      setCurrentTab('table');
      setUserName('');
      setAuthPassword('');
      setAuthPasswordConfirm('');
      setAuthAdminPassword('');
    } catch (err: any) {
      console.error('Auth Error:', err);
      setAuthError(getFriendlyErrorMessage(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setShowLogoutWarning(true);
  };

  const confirmLogout = async () => {
    try {
      setUserProfile(null);
      setCurrentUser(null);
      setUserName('');
      setIsAdminMode(false);
      setShowLogoutWarning(false);
      setCurrentTab('login');
      await logoutUser();
    } catch (err) {
      console.error(err);
    }
  };

  const [profileModalTab, setProfileModalTab] = useState<'profile' | 'settings'>('profile');

  // Toggle Edit Profile Modal
  const openEditProfile = (tab: 'profile' | 'settings' = 'profile') => {
    if (!userProfile) return;
    setProfileModalTab(tab);
    setShowEditProfileModal(true);
  };

  const handleUpdateProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeUid = userProfile?.uid || currentUser?.uid;
    if (!activeUid) return;
    const cleanName = (editUsernameInput || '').trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 15) {
      setEditProfileError(t.error_usernameLength);
      return;
    }
    if (!/^[a-z0-9_]+$/.test(cleanName)) {
      setEditProfileError(t.error_usernameChars);
      return;
    }

    setEditProfileLoading(true);
    setEditProfileError(null);
    setEditProfileSuccess(null);
    let passwordChanged = false;
    try {
      const available = await isUsernameAvailable(cleanName);
      if (!available) {
        setEditProfileError(t.error_usernameExists);
        setEditProfileLoading(false);
        return;
      }

      // Password change is supported in v1 (POST /api/auth/password).
      // The profile fields below it are not — updateUserSettings throws in v1.
      if (editPasswordInput.trim()) {
        if (editPasswordInput.trim().length < 8) {
          setEditProfileError(t.error_passwordLength);
          setEditProfileLoading(false);
          return;
        }
        if (!editCurrentPasswordInput.trim()) {
          setEditProfileError(t.error_currentPasswordRequired);
          setEditProfileLoading(false);
          return;
        }
        await updateUserPassword(editCurrentPasswordInput.trim(), editPasswordInput.trim());
        passwordChanged = true;
        setEditCurrentPasswordInput('');
      }

      await updateUserSettings(activeUid, {
        username: cleanName,
        gender: editGender || '',
        bio: editBio || '',
        countryName: editCountryName,
        countryFlag: editCountryFlag,
        photoURL: editPhotoURL
      });
      setEditPasswordInput('');
      setEditProfileSuccess(t.toast_profileUpdated);
      setUserName(cleanName);
      
      setTimeout(() => {
        setShowEditProfileModal(false);
        setCurrentTab('table');
      }, 1200);
    } catch (err: any) {
      console.error(err);
      if (passwordChanged) {
        setEditProfileSuccess(t.toast_passwordChanged);
        setEditPasswordInput('');
      } else {
        setEditProfileError(err?.message || t.error_updateProfile);
      }
    } finally {
      setEditProfileLoading(false);
    }
  };

  const handleAddFriendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFriendError(null);
    setFriendSuccess(null);
    setSearchedUserResult(null);

    if (!userProfile) {
      setFriendError(t.error_signInToAddFriends);
      return;
    }

    const searchTarget = (friendSearch || '').trim();
    if (!searchTarget) return;

    if (searchTarget.toLowerCase() === userProfile.username.toLowerCase()) {
      setFriendError(t.error_friendSelf);
      return;
    }

    setFriendsLoading(true);
    try {
      const dbUser = await searchUserByUsername(searchTarget);
      if (dbUser) {
        // Check if already friends
        const isAlreadyFriend = friends.some(f => f.uid === dbUser.uid);
        if (isAlreadyFriend) {
          setFriendSuccess(formatStr(t.toast_alreadyFriends, { name: dbUser.username }));
        } else {
          // D1 v1: no endpoint to check for an already-sent request.
          setSentRequestStatus(null);
          setSearchedUserResult(dbUser);
        }
      } else {
        setFriendError(t.error_userNotExist);
      }
    } catch (err: any) {
      setFriendError(err?.message || t.error_searchFailed);
    } finally {
      setFriendsLoading(false);
    }
  };

  const handleSendFriendRequest = async (targetUser: UserProfile) => {
    const myUid = userProfile?.uid || currentUser?.uid;
    if (!myUid || !userProfile) {
      setFriendError(t.error_loginToSendFriend);
      return;
    }
    setFriendsLoading(true);
    setFriendError(null);
    setFriendSuccess(null);
    try {
      await sendFriendRequest(myUid, userProfile.username, targetUser.uid);
      setFriendSuccess(formatStr(t.toast_friendRequestSent, { name: targetUser.username }));
      setSearchedUserResult(null);
      setFriendSearch('');
    } catch (err: any) {
      setFriendError(err?.message || t.error_sendFriendFailed);
    } finally {
      setFriendsLoading(false);
    }
  };

  const handleCancelFriendRequest = async (targetUser: UserProfile) => {
    const myUid = userProfile?.uid || currentUser?.uid;
    if (!myUid || !userProfile) return;
    setFriendsLoading(true);
    setFriendError(null);
    setFriendSuccess(null);
    try {
      await cancelFriendRequest(myUid, targetUser.uid);
      setFriendSuccess(formatStr(t.toast_friendRequestCancelled, { name: targetUser.username }));
      setSearchedUserResult(null);
      setSentRequestStatus(null);
      setFriendSearch('');
    } catch (err: any) {
      setFriendError(err?.message || t.error_cancelFriendFailed);
    } finally {
      setFriendsLoading(false);
    }
  };

  const handleRemoveFriend = (friend: FriendItem) => {
    setFriendToDelete(friend);
    setShowDeleteFriendWarning(true);
  };

  const confirmRemoveFriend = async () => {
    const myUid = userProfile?.uid || currentUser?.uid;
    if (!myUid || !friendToDelete) return;
    setFriendsLoading(true);
    setFriendError(null);
    setFriendSuccess(null);
    try {
      await deleteFriend(myUid, friendToDelete.uid);
      const list = await getFriendsList(myUid);
      setFriends(list);
      setFriendSuccess(formatStr(t.toast_friendRemoved, { name: friendToDelete.username }));
    } catch (err) {
      console.error(err);
      setFriendError(t.error_removeFriendFailed);
    } finally {
      setFriendsLoading(false);
      setFriendToDelete(null);
      setShowDeleteFriendWarning(false);
    }
  };

  // v1.2.5: Challenge now really challenges — it creates a room and sends
  // the friend an invite notification (bell + in-game toast, Accept & Play).
  // Before this it only opened the create-room form and the friend never
  // heard anything.
  const handleChallengeFriend = async (friend: FriendItem) => {
    const myUid = userProfile?.uid || currentUser?.uid;
    const myUsername = userProfile?.username || currentUser?.displayName || t.common_player;
    if (!myUid || !userProfile) {
      setFriendError(t.error_loginToChallenge);
      return;
    }
    setFriendsLoading(true);
    setFriendError(null);
    setFriendSuccess(null);
    try {
      const finalFee = matchMode === 'ranked' ? 0 : entryFeeType === 'preset' ? selectedEntryFee : (customEntryFee === '' ? 500 : customEntryFee);
      const roomId = await onCreateRoom(myUsername, 'red', formatStr(t.room_tableName, { name: myUsername }), finalFee, requireSixToOpen, doubleTokenSafeBlock, requireKillToEnterHome, oneCoinOutside, gameType, snakeRollAfterSix, goBoardSize, matchMode);
      if (!roomId) throw new Error(t.error_createRoomFailed);
      await sendGameInvite(myUid, myUsername, friend.uid, roomId, gameType);
      setFriendSuccess(formatStr(t.toast_challengeSent, { name: friend.username }));
      setTimeout(() => setFriendSuccess(null), 4000);
    } catch (err: any) {
      console.error("Challenge friend error:", err);
      setFriendError(err?.message || t.error_challengeFailed);
    } finally {
      setFriendsLoading(false);
    }
  };

  const handleRefreshFriends = async () => {
    const targetUid = userProfile?.uid || currentUser?.uid;
    if (!targetUid) return;

    setFriendsLoading(true);
    setFriendError(null);
    setFriendSuccess(null);
    try {
      const list = await getFriendsList(targetUid);
      setFriends(list);
      setFriendSuccess(t.toast_friendsUpdated);
      setTimeout(() => setFriendSuccess(null), 3000);
    } catch (err: any) {
      console.error("Refresh friends error:", err);
      setFriendError(t.error_refreshFriendsFailed);
      setTimeout(() => setFriendError(null), 3000);
    } finally {
      setFriendsLoading(false);
    }
  };

  // ADMIN OPERATIONS
  const handleAdminEditClick = (record: AdminUserRecord) => {
    setEditingUserRecord(record);
    setAdminEditName(record.username);
    setAdminEditCoins(record.coins ?? 500);
    setAdminEditWins(record.wins ?? 0);
    setAdminEditLosses(record.losses ?? Math.max(0, (record.gamesPlayed || 0) - (record.wins || 0)));
    setAdminEditExp(record.exp ?? 0);
  };

  const handleAdminUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserRecord) return;

    setAdminUpdateLoading(true);
    setAdminActionError(null);
    setAdminActionSuccess(null);

    try {
      const isAvail = await isUsernameAvailable(adminEditName);
      if (!isAvail) {
        setAdminActionError(t.error_usernameTaken);
        setAdminUpdateLoading(false);
        return;
      }

      await adminUpdateUser(editingUserRecord.uid, {
        username: adminEditName,
        coins: adminEditCoins,
        wins: adminEditWins,
        losses: adminEditLosses,
        exp: adminEditExp,
      });

      setAdminActionSuccess(formatStr(t.toast_adminUserUpdated, { name: adminEditName }));
      setEditingUserRecord(null);
      loadAdminUsers();
    } catch (err) {
      console.error(err);
      setAdminActionError(t.error_adminUpdateFailed);
    } finally {
      setAdminUpdateLoading(false);
    }
  };

  const handleAdminDeleteUser = async (uid: string, username: string) => {
    if (!confirm(formatStr(t.confirm_deleteUser, { name: username }))) return;

    setAdminUsersLoading(true);
    setAdminActionError(null);
    setAdminActionSuccess(null);

    try {
      await adminDeleteUser(uid);
      setAdminActionSuccess(formatStr(t.toast_userDeleted, { name: username }));
      loadAdminUsers();
    } catch (err) {
      console.error(err);
      setAdminActionError(t.error_deleteUserFailed);
      setAdminUsersLoading(false);
    }
  };

  const handleAdminForceLogout = async (uid: string, username: string) => {
    if (!confirm(formatStr(t.confirm_forceLogout, { name: username }))) return;

    setAdminUsersLoading(true);
    setAdminActionError(null);
    setAdminActionSuccess(null);

    try {
      await adminForceLogoutUser(uid);
      setAdminActionSuccess(formatStr(t.toast_forceLogoutSent, { name: username }));
      setAdminUsersLoading(false);
    } catch (err) {
      console.error(err);
      setAdminActionError(t.error_forceLogoutFailed);
      setAdminUsersLoading(false);
    }
  };

  const handleAdminForceLogoutAll = async () => {
    if (!confirm(t.confirm_forceLogoutAll)) return;

    setAdminUsersLoading(true);
    setAdminActionError(null);
    setAdminActionSuccess(null);

    try {
      await adminForceLogoutAllUsers();
      setAdminActionSuccess(t.toast_forceLogoutAllSent);
      setAdminUsersLoading(false);
    } catch (err) {
      console.error(err);
      setAdminActionError(t.error_forceLogoutAllFailed);
      setAdminUsersLoading(false);
    }
  };

  const copyCredsToClipboard = (record: AdminUserRecord) => {
    const credTxt = formatStr(t.common_userLabel, { name: record.username });
    navigator.clipboard.writeText(credTxt);
    setCopiedUid(record.uid);
    setTimeout(() => setCopiedUid(null), 1500);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const actualUserName = isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim();
    if (!actualUserName) return;
    setLocalError(null);
    setPendingMode('create');
    setOccupiedColors([]); // fresh room creation means none occupied
    setSelectedColor('red');
    setShowColorSelection(true);
  };

  // v1.4.0: solo quick play — game already picked on the grid, so a
  // free (entry fee 0) room is created, every empty seat is filled
  // with a bot, and the game starts immediately. Bots never pay an
  // entry fee, so a solo room is always free and pays EXP only (§3.2).
  // The normal "create a room and add bots" flow above is untouched
  // (multiplayer + bot fill). Any step failing surfaces through the
  // same localError banner as the join flow.
  const handlePlaySolo = async () => {
    const actualUserName = isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim();
    if (!actualUserName || soloLoading) return;
    setLocalError(null);
    setSoloLoading(true);
    try {
      const roomId = await createRoom(
        actualUserName,
        'red',
        formatStr(t.room_tableName, { name: actualUserName }),
        0,
        requireSixToOpen,
        doubleTokenSafeBlock,
        requireKillToEnterHome,
        oneCoinOutside,
        gameType,
        snakeRollAfterSix,
        soloDifficulty,
        goBoardSize,
      );
      if (!roomId) throw new Error(t.error_createRoomFailed);

      // Seats to fill: the server's maxPlayers when known, else the
      // same 2P/4P rule the join flow uses (4P games vs 2P games).
      let botsToAdd: number | null = null;
      try {
        const fetched = await fetchRoom(roomId);
        const maxPlayers = (fetched?.room?.state as any)?.maxPlayers;
        if (typeof maxPlayers === 'number' && maxPlayers > 1) botsToAdd = maxPlayers - 1;
      } catch {
        // Fall through to the game-type rule below.
      }
      if (botsToAdd === null) {
        botsToAdd = ['ludo', 'snakes', 'memory', 'dots', 'bingo', 'find', 'sos', 'mahjong'].includes(gameType) ? 3 : 1;
      }
      for (let i = 0; i < botsToAdd; i++) {
        const res = await addBotToRoom(roomId);
        if (res.error) throw new Error(res.error);
      }

      await startGame(roomId);
      // Verify the room actually started (belt and braces; startGame
      // rethrows server errors since v1.4.26).
      const after = await fetchRoom(roomId).catch(() => null);
      if (!after?.room?.state || (after.room.state as any).status !== 'playing') {
        throw new Error(t.game_errorStartGame);
      }
      playLobbyJoinSound();
      onJoinRoom(actualUserName, roomId, 'red');
    } catch (err: any) {
      console.error('Solo play error:', err);
      setLocalError(getFriendlyErrorMessage(err) || t.error_soloFailed);
    } finally {
      setSoloLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const actualUserName = isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim();
    if (!actualUserName || !(roomCode || '').trim()) return;
    
    setLocalError(null);
    setCheckingRoom(true);

    const upperRoomCode = (roomCode || '').trim().toUpperCase();

    try {
      const fetched = await fetchRoom(upperRoomCode).catch(() => null);
      if (!fetched?.room?.state) {
        setLocalError(t.error_roomNotExist);
        setCheckingRoom(false);
        return;
      }

      const state = fetched.room.state as any;
      if (state.status !== 'waiting') {
        setLocalError(t.error_gameStarted);
        setCheckingRoom(false);
        return;
      }

      // Check if player is already registered as a color in this room
      let existingCol: Color | null = null;
      const targetUserId = userProfile?.uid || currentUser?.uid || '';
      if (state.players) {
        Object.keys(state.players).forEach((key) => {
          const p = state.players[key as Color];
          if (p && p.id === targetUserId) {
            existingCol = key as Color;
          }
        });
      }

      if (existingCol) {
        // Already registered, bypass color selector and enter immediately!
        onJoinRoom(actualUserName, upperRoomCode, existingCol);
        setCheckingRoom(false);
        return;
      }

      // Find occupied colors
      const occupied: Color[] = [];
      let hostNameVal = t.common_anotherPlayer;
      if (state.players) {
        Object.keys(state.players).forEach((key) => {
          if (state.players[key as Color] !== null) {
            occupied.push(key as Color);
          }
        });
        const firstPlayer = Object.values(state.players).find((p: any) => p !== null) as any;
        if (firstPlayer && firstPlayer.name) {
          hostNameVal = firstPlayer.name;
        }
      }

      const maxAllowed = (state.gameType === 'ludo' || state.gameType === 'snakes' || state.gameType === 'memory' || state.gameType === 'dots' || state.gameType === 'bingo' || state.gameType === 'find' || state.gameType === 'sos') ? 4 : 2;
      if (occupied.length >= maxAllowed) {
        setLocalError(formatStr(t.error_roomFull, { max: maxAllowed }));
        setCheckingRoom(false);
        return;
      }

      // Select first available color as a default selectedColor in the popup
      const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
      const defaultAvailable = colorsOrder.find((col) => !occupied.includes(col)) || colorsOrder[0];

      setRoomHostName(hostNameVal);
      setRoomEntryFee(state.entryFee || 0);
      setRoomMatchMode(state.matchMode === 'ranked' ? 'ranked' : 'casual');
      setPendingMode('join');
      setJoiningGameType(state.gameType || null);
      setOccupiedColors(occupied);
      setSelectedColor(defaultAvailable);
      setShowColorSelection(true);
    } catch (err) {
      console.error(err);
      setLocalError(t.error_verifyRoomFailed);
    } finally {
      setCheckingRoom(false);
    }
  };

  const handleConfirmColorSelection = () => {
    setShowColorSelection(false);
    playLobbyJoinSound();
    const actualUserName = isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim();
    if (pendingMode === 'create') {
      const finalFee = matchMode === 'ranked' ? 0 : entryFeeType === 'preset' ? selectedEntryFee : (customEntryFee === '' ? 500 : customEntryFee);
      const finalRoomName = formatStr(t.room_tableName, { name: actualUserName });
      onCreateRoom(actualUserName, selectedColor, finalRoomName, finalFee, requireSixToOpen, doubleTokenSafeBlock, requireKillToEnterHome, oneCoinOutside, gameType, snakeRollAfterSix, goBoardSize, matchMode);
    } else {
      onJoinRoom(actualUserName, (roomCode || '').trim().toUpperCase(), selectedColor);
    }
  };

  React.useEffect(() => {
    if (isGuest) setCurrentTab('login');
  }, [isGuest]);

  useEffect(() => {
    if (isAuthInitialized && isGuest) {
      setCurrentTab('login');
    }
  }, [isAuthInitialized, isGuest]);

  useEffect(() => {
    if (!isGuest) {
      if (currentTab === 'login') {
        setCurrentTab('table');
      }
    }
  }, [isGuest, currentTab]);

  const handleActionClick = (action: 'create' | 'join' | 'offline') => {
    resumeAudioContext();
    playMenuClickSound();
    if (isGuest) {
      setAuthError(null);
      setCurrentTab('login');
    } else {
      if (action === 'create') {
        setShowBoardSelectionPopup(true);
      } else {
        setActionType(action);
      }
    }
  };

  const handleBackToMenu = () => {
    resumeAudioContext();
    playLobbyLeaveSound();
    setActionType('menu');
  };

  const handleOpenUserProfilePopup = async (friend: FriendItem | any) => {
    setSelectedFriendProfile(friend);
    setFriendProfileModalOpen(true);

    if (friend?.uid && typeof friend.uid === 'string' && !friend.uid.startsWith('bot_') && friend.uid.length > 5) {
      try {
        const fullProfile = await getUserProfile(friend.uid);
        if (fullProfile) {
          setSelectedFriendProfile(prev => prev ? ({
            ...prev,
            ...fullProfile,
            uid: friend.uid,
            username: fullProfile.username || friend.username || t.common_player,
          }) : null);
        }
      } catch (err) {
        console.warn("Could not fetch full profile for popup:", err);
      }
    }
  };

  const handlePurchaseItem = async (skinKey: string, price: number, type: 'dice' | 'coin' | 'board' | 'boarder' | 'theme' | 'shogi' | 'chess' | 'shogiboard' | 'chessboard') => {
    const activeUid = userProfile?.uid || (userProfile?.uid || currentUser?.uid || '') || (currentUser && !currentUser.isAnonymous ? currentUser.uid : null);
    const isLoggedUser = Boolean(activeUid && !isGuest);

    const currentCoins = isLoggedUser && userProfile 
      ? (userProfile.coins !== undefined ? userProfile.coins : 500) 
      : guestCoins;
    
    if (currentCoins < price) {
      alert(formatStr(t.error_insufficientMoney, { amount: formatCoins(price) }));
      return;
    }
    
    const nextCoins = Math.max(0, currentCoins - price);

    let updatedDice = ownedDiceSkins;
    let updatedCoin = ownedCoinSkins;
    let updatedBoard = ownedBoardSkins;
    let updatedBorder = ownedBorderSkins;
    let updatedTheme = ownedThemeTemplates;
    let updatedShogi = ownedShogiPresets;
    let updatedChess = ownedChessPresets;
    let updatedShogiBoard = ownedShogiBoardPresets;
    let updatedChessBoard = ownedChessBoardPresets;

    if (type === 'dice') {
      updatedDice = Array.from(new Set([...ownedDiceSkins, skinKey]));
      setOwnedDiceSkins(updatedDice);
      safeStorage.setItem('ownedDiceSkins', JSON.stringify(updatedDice));
    } else if (type === 'coin') {
      updatedCoin = Array.from(new Set([...ownedCoinSkins, skinKey]));
      setOwnedCoinSkins(updatedCoin);
      safeStorage.setItem('ownedCoinSkins', JSON.stringify(updatedCoin));
    } else if (type === 'board') {
      updatedBoard = Array.from(new Set([...ownedBoardSkins, skinKey]));
      setOwnedBoardSkins(updatedBoard);
      safeStorage.setItem('ownedBoardSkins', JSON.stringify(updatedBoard));
    } else if (type === 'boarder') {
      updatedBorder = Array.from(new Set([...ownedBorderSkins, skinKey]));
      setOwnedBorderSkins(updatedBorder);
      safeStorage.setItem('ownedBorderSkins', JSON.stringify(updatedBorder));
    } else if (type === 'theme') {
      updatedTheme = Array.from(new Set([...ownedThemeTemplates, skinKey]));
      setOwnedThemeTemplates(updatedTheme);
      safeStorage.setItem('ownedThemeTemplates', JSON.stringify(updatedTheme));
    } else if (type === 'shogi') {
      updatedShogi = Array.from(new Set([...ownedShogiPresets, skinKey]));
      setOwnedShogiPresets(updatedShogi);
      safeStorage.setItem('ownedShogiPresets', JSON.stringify(updatedShogi));
    } else if (type === 'chess') {
      updatedChess = Array.from(new Set([...ownedChessPresets, skinKey]));
      setOwnedChessPresets(updatedChess);
      safeStorage.setItem('ownedChessPresets', JSON.stringify(updatedChess));
    } else if (type === 'shogiboard') {
      updatedShogiBoard = Array.from(new Set([...ownedShogiBoardPresets, skinKey]));
      setOwnedShogiBoardPresets(updatedShogiBoard);
      safeStorage.setItem('ownedShogiBoardPresets', JSON.stringify(updatedShogiBoard));
    } else if (type === 'chessboard') {
      updatedChessBoard = Array.from(new Set([...ownedChessBoardPresets, skinKey]));
      setOwnedChessBoardPresets(updatedChessBoard);
      safeStorage.setItem('ownedChessBoardPresets', JSON.stringify(updatedChessBoard));
    }

    if (isLoggedUser && activeUid) {
      // Instantly update React state so UI reflects deduction immediately
      setUserProfile(prev => prev ? ({ 
        ...prev, 
        coins: nextCoins,
        ownedDiceSkins: updatedDice,
        ownedCoinSkins: updatedCoin,
        ownedBoardSkins: updatedBoard,
        ownedBorderSkins: updatedBorder,
        ownedThemeTemplates: updatedTheme,
        ownedShogiPresets: updatedShogi,
        ownedChessPresets: updatedChess,
        ownedShogiBoardPresets: updatedShogiBoard,
        ownedChessBoardPresets: updatedChessBoard
      }) : null);

      try {
        // v1.2: the server validates the price, deducts the coins and
        // records ownership; the local state above is optimistic.
        const { coins } = await purchaseSkin(type, skinKey);
        setUserProfile((prev: any) => prev ? { ...prev, coins } : null);
      } catch (err) {
        console.error("Purchase failed:", err);
        // Roll the optimistic UI back: restore the previous owned lists
        // and balance.
        setOwnedDiceSkins(ownedDiceSkins);
        setOwnedCoinSkins(ownedCoinSkins);
        setOwnedBoardSkins(ownedBoardSkins);
        setOwnedBorderSkins(ownedBorderSkins);
        setOwnedThemeTemplates(ownedThemeTemplates);
        setOwnedShogiPresets(ownedShogiPresets);
        setOwnedChessPresets(ownedChessPresets);
        setOwnedShogiBoardPresets(ownedShogiBoardPresets);
        setOwnedChessBoardPresets(ownedChessBoardPresets);
        safeStorage.setItem('ownedDiceSkins', JSON.stringify(ownedDiceSkins));
        safeStorage.setItem('ownedCoinSkins', JSON.stringify(ownedCoinSkins));
        safeStorage.setItem('ownedBoardSkins', JSON.stringify(ownedBoardSkins));
        safeStorage.setItem('ownedBorderSkins', JSON.stringify(ownedBorderSkins));
        safeStorage.setItem('ownedThemeTemplates', JSON.stringify(ownedThemeTemplates));
        safeStorage.setItem('ownedShogiPresets', JSON.stringify(ownedShogiPresets));
        safeStorage.setItem('ownedChessPresets', JSON.stringify(ownedChessPresets));
        safeStorage.setItem('ownedShogiBoardPresets', JSON.stringify(ownedShogiBoardPresets));
        safeStorage.setItem('ownedChessBoardPresets', JSON.stringify(ownedChessBoardPresets));
        setUserProfile((prev: any) => prev ? { ...prev, coins: currentCoins } : null);
        alert(t.error_purchaseFailed);
      }
    } else {
      setGuestCoins(nextCoins);
    }
    
    playMessageChime();
  };

  const handleEquipItem = async (skinKey: string, type: 'dice' | 'coin' | 'board' | 'boarder' | 'theme' | 'shogi' | 'chess' | 'shogiboard' | 'chessboard') => {
    const activeUid = userProfile?.uid || (userProfile?.uid || currentUser?.uid || '') || (currentUser && !currentUser.isAnonymous ? currentUser.uid : null);
    const isLoggedUser = Boolean(activeUid && !isGuest);

    if (type === 'dice') {
      safeStorage.setItem('diceSkinSelected', skinKey);
      setActiveDiceSkin(skinKey);
      window.dispatchEvent(new Event('diceSkinChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { diceSkin: skinKey });
          setUserProfile(prev => prev ? { ...prev, diceSkin: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync dice skin to D1:", err);
        }
      }
    } else if (type === 'coin') {
      safeStorage.setItem('coinSkinSelected', skinKey);
      setActiveCoinSkin(skinKey);
      window.dispatchEvent(new Event('coinSkinChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { coinSkin: skinKey });
          setUserProfile(prev => prev ? { ...prev, coinSkin: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync coin skin to D1:", err);
        }
      }
    } else if (type === 'board') {
      safeStorage.setItem('boardThemeSelected', skinKey);
      setActiveBoardSkin(skinKey);
      window.dispatchEvent(new Event('boardThemeChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { boardSkin: skinKey });
          setUserProfile(prev => prev ? { ...prev, boardSkin: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync board theme to D1:", err);
        }
      }
    } else if (type === 'boarder') {
      safeStorage.setItem('borderThemeSelected', skinKey);
      setActiveBorderSkin(skinKey);
      window.dispatchEvent(new Event('borderThemeChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { borderSkin: skinKey });
          setUserProfile(prev => prev ? { ...prev, borderSkin: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync border skin to D1:", err);
        }
      }
    } else if (type === 'theme') {
      safeStorage.setItem('themeTemplateSelected', skinKey);
      setActiveThemeTemplate(skinKey);
      window.dispatchEvent(new Event('themeTemplateChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { themeTemplate: skinKey });
          setUserProfile(prev => prev ? { ...prev, themeTemplate: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync theme template to D1:", err);
        }
      }
    } else if (type === 'shogi') {
      safeStorage.setItem('shogiPieceSetSelected', skinKey);
      setActiveShogiPieceSet(skinKey);
      window.dispatchEvent(new Event('shogiPieceSetChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { shogiPieceSet: skinKey });
          setUserProfile(prev => prev ? { ...prev, shogiPieceSet: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync shogi piece set to D1:", err);
        }
      }
    } else if (type === 'chess') {
      safeStorage.setItem('chessPieceSetSelected', skinKey);
      setActiveChessPieceSet(skinKey);
      window.dispatchEvent(new Event('chessPieceSetChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { chessPieceSet: skinKey });
          setUserProfile(prev => prev ? { ...prev, chessPieceSet: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync chess piece set to D1:", err);
        }
      }
    } else if (type === 'shogiboard') {
      safeStorage.setItem('shogiBoardPresetSelected', skinKey);
      setActiveShogiBoardPreset(skinKey);
      window.dispatchEvent(new Event('shogiBoardPresetChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { shogiBoardPreset: skinKey });
          setUserProfile(prev => prev ? { ...prev, shogiBoardPreset: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync shogi board preset to D1:", err);
        }
      }
    } else if (type === 'chessboard') {
      safeStorage.setItem('chessBoardPresetSelected', skinKey);
      setActiveChessBoardPreset(skinKey);
      window.dispatchEvent(new Event('chessBoardPresetChanged'));
      if (isLoggedUser && activeUid) {
        try {
          await updateUserSettings(activeUid, { chessBoardPreset: skinKey });
          setUserProfile(prev => prev ? { ...prev, chessBoardPreset: skinKey } : null);
        } catch (err) {
          console.error("Failed to sync chess board preset to D1:", err);
        }
      }
    }
    playMessageChime();
  };

  const handleResetSkins = async () => {
    safeStorage.setItem('diceSkinSelected', 'classic');
    setActiveDiceSkin('classic');
    window.dispatchEvent(new Event('diceSkinChanged'));

    safeStorage.setItem('coinSkinSelected', 'classic');
    setActiveCoinSkin('classic');
    window.dispatchEvent(new Event('coinSkinChanged'));

    safeStorage.setItem('boardThemeSelected', 'classic');
    setActiveBoardSkin('classic');
    window.dispatchEvent(new Event('boardThemeChanged'));

    safeStorage.setItem('borderThemeSelected', 'classic');
    setActiveBorderSkin('classic');
    window.dispatchEvent(new Event('borderThemeChanged'));

    safeStorage.setItem('themeTemplateSelected', 'default');
    setActiveThemeTemplate('default');
    window.dispatchEvent(new Event('themeTemplateChanged'));
    safeStorage.setItem('themeTemplateSelected', 'default');
    setActiveThemeTemplate('default');
    window.dispatchEvent(new Event('themeTemplateChanged'));

    safeStorage.setItem('shogiPieceSetSelected', 'default');
    setActiveShogiPieceSet('default');
    window.dispatchEvent(new Event('shogiPieceSetChanged'));

    safeStorage.setItem('chessPieceSetSelected', 'default');
    setActiveChessPieceSet('default');
    window.dispatchEvent(new Event('chessPieceSetChanged'));

    safeStorage.setItem('shogiBoardPresetSelected', 'default');
    setActiveShogiBoardPreset('default');
    window.dispatchEvent(new Event('shogiBoardPresetChanged'));

    safeStorage.setItem('chessBoardPresetSelected', 'default');
    setActiveChessBoardPreset('default');
    window.dispatchEvent(new Event('chessBoardPresetChanged'));

    if (!isGuest && currentUser && userProfile) {
      try {
        await updateUserSettings(currentUser.uid, {
          diceSkin: 'classic',
          coinSkin: 'classic',
          boardSkin: 'classic',
          borderSkin: 'classic',
          themeTemplate: 'default',
          shogiPieceSet: 'default',
          chessPieceSet: 'default',
          shogiBoardPreset: 'default',
          chessBoardPreset: 'default'
        });
        setUserProfile(prev => prev ? {
          ...prev,
          diceSkin: 'classic',
          coinSkin: 'classic',
          boardSkin: 'classic',
          borderSkin: 'classic',
          themeTemplate: 'default',
          shogiPieceSet: 'default',
          chessPieceSet: 'default',
          shogiBoardPreset: 'default',
          chessBoardPreset: 'default'
        } : null);
      } catch (err) {
        console.error("Failed to reset skins to D1:", err);
      }
    }
    playMessageChime();
  };

  const [luckyResult, setLuckyResult] = useState<string | null>(null);

  const filteredAdminUsers = adminUsersList.filter(user => {
    const username = (user.username || '').toLowerCase();
    const email = (user.email || '').toLowerCase();
    const term = adminSearchTerm.toLowerCase();
    return username.includes(term) || email.includes(term);
  });

  const userLevel = userProfile ? getPlayerLevel(userProfile.exp ?? 0).level : 1;

  if (!isAuthInitialized) {
    return <LoadingScreen message={t.lobby_loadingRealm} minDurationMs={1500} />;
  }

  return (
    <div className="w-full min-h-screen bg-transparent flex flex-col justify-between font-sans relative text-slate-100">
      <AnimatedBackground theme="lobby" pageTheme={pageTheme} />
      
      {/* MODERN FIXED MOBILE HEADER (< md / 768px) */}
      <header className="flex md:hidden fixed top-0 left-0 right-0 h-14 bg-slate-950/95 border-b border-slate-800/80 items-center justify-between px-2.5 xs:px-3.5 z-40 shadow-lg select-none pb-safe pt-safe">
        {/* Left Side: Avatar+Level or Logo */}
        <div className="flex items-center gap-1.5 xs:gap-2 min-w-0">
          {!isGuest ? (
            <>
              {/* Avatar + Level Badge */}
              <button
                onClick={() => openEditProfile()}
                className="relative w-8 h-8 xs:w-9 xs:h-9 rounded-xl btn-accent border-2 border-white/20 p-0.5 flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer shadow-md"
                title={t.lobby_openProfile}
              >
                <div className="w-full h-full rounded-lg overflow-hidden bg-slate-900 flex items-center justify-center">
                  {userProfile?.photoURL ? (
                    <img loading="lazy" src={userProfile.photoURL} alt={t.common_profile} className="w-full h-full object-cover scale-[1.35]" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="text-xs font-black text-white uppercase">
                      {(userProfile?.username || 'U').charAt(0)}
                    </span>
                  )}
                </div>
                {/* Level Badge */}
                <span 
                  className="absolute -bottom-1 -right-1 min-w-[14px] h-3.5 px-0.5 bg-gradient-to-r from-amber-500 to-yellow-500 border border-slate-950 rounded-full flex items-center justify-center text-[8px] font-black text-black shadow-md font-mono z-10 leading-none select-none"
                  title={formatStr(t.common_level, { level: userLevel })}
                >
                  {userLevel}
                </span>
              </button>

              {/* Player Name */}
              <button
                onClick={() => openEditProfile()}
                className="flex flex-col text-left min-w-0 shrink cursor-pointer"
              >
                <span className="text-[11px] xs:text-xs font-black text-white truncate max-w-[70px] xs:max-w-[100px] leading-tight tracking-wide">
                  {userProfile?.username || t.common_player}
                </span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-700 border border-indigo-400/50 flex items-center justify-center shadow-md">
                <Gamepad2 className="w-4 h-4 text-white" />
              </div>
              <span className="text-xs font-black tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-indigo-300 to-rose-500 uppercase font-display">
                NJ PLAY
              </span>
            </div>
          )}
        </div>

        {/* Right Side: Coins & Action Buttons */}
        <div className="flex items-center gap-1.5 xs:gap-2 shrink-0">
          {/* Coin Balance Capsule */}
          <button type="button" onClick={() => setShowExactCoins(v => !v)} className="flex items-center gap-1 bg-slate-900/90 border border-yellow-500/30 py-1 px-2 rounded-xl text-yellow-500 shadow-sm shrink-0 cursor-pointer active:scale-95 transition-transform" title={`${(userProfile ? (userProfile.coins !== undefined ? userProfile.coins : 500) : guestCoins).toLocaleString()} NJ`}>
            <NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[10px] xs:text-[11px] font-black font-mono tracking-wider">
              {showExactCoins ? (userProfile ? (userProfile.coins !== undefined ? userProfile.coins : 500) : guestCoins).toLocaleString() : formatCoins(userProfile ? (userProfile.coins !== undefined ? userProfile.coins : 500) : guestCoins)}
            </span>
          </button>

          {/* Mobile Actions */}
          {isAdmin && (
            <button
              onClick={() => {
                resumeAudioContext();
                playMenuClickSound();
                setShowAdminModal(true);
              }}
              className="p-1.5 xs:p-2 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
              title={t.common_adminPanel}
            >
              <Shield className="w-3.5 h-3.5 xs:w-4 xs:h-4 text-rose-400" />
            </button>
          )}

          {onOpenSettings && (
            <button
              onClick={onOpenSettings}
              className="p-1.5 xs:p-2 bg-slate-900 border border-slate-800 text-indigo-300 rounded-xl flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
              title={t.settings}
            >
              <SettingsIcon className="w-3.5 h-3.5 xs:w-4 xs:h-4" />
            </button>
          )}

          <div ref={mobileNotifContainerRef} className="relative">
            <button
              onClick={handleToggleNotifications}
              className="relative p-1.5 xs:p-2 bg-slate-900 border border-slate-800 text-indigo-300 rounded-xl flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
              title={t.common_notifications}
            >
              <Bell className="w-3.5 h-3.5 xs:w-4 xs:h-4" />
              {notifications.filter(n => !n.isRead).length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 z-10 min-w-[14px] h-3.5 px-0.5 bg-red-500 text-white text-[8px] font-black rounded-full flex items-center justify-center ring-2 ring-slate-950 pointer-events-none">
                  {notifications.filter(n => !n.isRead).length > 99 ? '99+' : notifications.filter(n => !n.isRead).length}
                </span>
              )}
            </button>
          </div>

          {isGuest && (
            <button
              onClick={() => {
                setAuthError(null);
                setCurrentTab('login');
              }}
              className="px-2.5 py-1 btn-accent font-extrabold text-[10px] xs:text-[11px] rounded-xl shadow-md uppercase tracking-wider cursor-pointer active:scale-95 transition-all"
            >
              {t.signIn}
            </button>
          )}
        </div>
      </header>

      {/* DESKTOP & TABLET HEADER (>= md / 768px) */}
      <header className="hidden md:flex bg-slate-950/95 border-b border-slate-800/80 py-2.5 md:py-3 px-3 sm:px-5 lg:px-8 sticky top-0 z-40 shadow-xl">
        <div className="w-full max-w-[1750px] mx-auto flex items-center justify-between gap-2 lg:gap-4">
        
        {/* Left Side: Logo & Emblem */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative w-9 h-9 bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 border border-indigo-400/60 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-950/40">
            <Gamepad2 className="w-4 h-4 text-white" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-500 border border-slate-950 rounded-full" />
          </div>
          <div>
            <span className="text-xs font-black tracking-wider text-white uppercase font-display block leading-none">
              NJ PLAY
            </span>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hidden xl:inline">
              {t.arenaSubtitle}
            </span>
          </div>
        </div>

        {/* TOP NAVIGATION TABS */}
        <nav className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-1 rounded-2xl shadow-inner shrink-0">
          {[
            { id: 'table', label: t.play, icon: Gamepad2 },
            { id: 'friends', label: t.friends, icon: Users },
            { id: 'store', label: t.shop, icon: ShoppingBag },
            { id: 'leaderboard', label: t.stats, icon: Trophy },
            { id: 'achievements', label: t.achievementsQuests, icon: Award },
          ].map((tab) => {
            const isActive = currentTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  resumeAudioContext();
                  playMenuClickSound();
                  setCurrentTab(tab.id as any);
                }}
                className={`relative flex items-center gap-1.5 px-3 py-2 lg:px-4 lg:py-2 rounded-xl font-extrabold text-[11px] lg:text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'btn-accent shadow-md border border-white/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/80 border border-transparent'
                }`}
                title={tab.label}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                {tab.id === 'achievements' && renderQuestNavBadge('-top-1.5 -right-1.5')}
                {/* v1.2.13: labels only at xl — at iPad widths (768-1279px)
                    the header overflowed and the rightmost icons (settings,
                    bell) were cut off the screen. Icon-only tabs fit. */}
                <span className="hidden xl:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right side controls: Profile, Coins, Actions */}
        <div className="flex items-center gap-2 lg:gap-3 shrink-0">
          {!isGuest ? (
            <div className="flex items-center gap-2">
              {/* Profile Capsule */}
              <div 
                onClick={() => openEditProfile()}
                className="flex items-center gap-2 bg-slate-900 border border-slate-800 hover:border-indigo-500/50 p-1 pr-2.5 rounded-xl cursor-pointer transition-all shadow-sm group"
                title={t.lobby_viewProfile}
              >
                <div className="relative w-7 h-7 rounded-lg btn-accent border border-white/20 p-0.5 flex items-center justify-center shrink-0 shadow-sm">
                  <div className="w-full h-full rounded-md overflow-hidden bg-slate-900 flex items-center justify-center">
                    {userProfile?.photoURL ? (
                      <img loading="lazy" src={userProfile.photoURL} alt={t.common_profile} className="w-full h-full object-cover scale-[1.35]" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-[10px] font-black text-white uppercase">
                        {(userProfile?.username || 'U').charAt(0)}
                      </span>
                    )}
                  </div>
                  <span 
                    className="absolute -bottom-1 -right-1 min-w-[13px] h-3 px-0.5 bg-gradient-to-r from-amber-500 to-yellow-500 border border-slate-950 rounded-full flex items-center justify-center text-[7px] font-black text-black shadow-sm font-mono z-10 leading-none select-none"
                    title={formatStr(t.common_level, { level: userLevel })}
                  >
                    {userLevel}
                  </span>
                </div>

                <span className="text-[11px] lg:text-xs font-extrabold text-white truncate max-w-[80px] lg:max-w-[110px] leading-none">
                  {userProfile?.username || t.common_player}
                </span>
              </div>

              {/* Coin Balance */}
              <button type="button" id="header-coins-counter" onClick={() => setShowExactCoins(v => !v)} className="flex items-center gap-1.5 bg-slate-950/90 py-1.5 px-2.5 rounded-xl border border-yellow-500/30 text-yellow-500 shadow-sm cursor-pointer active:scale-95 transition-transform" title={`${(userProfile ? (userProfile.coins !== undefined ? userProfile.coins : 500) : guestCoins).toLocaleString()} NJ`}>
                <NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] font-black font-mono tracking-wider">
                  {showExactCoins ? (userProfile ? (userProfile.coins !== undefined ? userProfile.coins : 500) : guestCoins).toLocaleString() : formatCoins(userProfile ? (userProfile.coins !== undefined ? userProfile.coins : 500) : guestCoins)}
                </span>
              </button>

              {/* Quick Actions */}
              <div ref={notifContainerRef} className="relative flex items-center gap-1">

                {isAdmin && (
                  <button
                    onClick={() => {
                      resumeAudioContext();
                      playMenuClickSound();
                      setShowAdminModal(true);
                    }}
                    className="p-1.5 lg:p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl transition cursor-pointer flex items-center justify-center select-none"
                    title={t.common_adminPanel}
                  >
                    <Shield className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-rose-400" />
                  </button>
                )}

                {onOpenSettings && (
                  <button
                    onClick={onOpenSettings}
                    className="p-1.5 lg:p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-indigo-300 hover:text-indigo-200 rounded-xl transition cursor-pointer flex items-center justify-center select-none"
                    title={t.settings}
                  >
                    <SettingsIcon className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                  </button>
                )}

                <div className="relative">
                  <button
                    onClick={handleToggleNotifications}
                    className="relative p-1.5 lg:p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-indigo-300 hover:text-indigo-200 rounded-xl transition cursor-pointer flex items-center justify-center select-none"
                    title={t.common_notifications}
                  >
                    <Bell className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                    {notifications.filter(n => !n.isRead).length > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 z-10 min-w-[14px] h-3.5 px-0.5 bg-red-500 text-white text-[8px] font-black rounded-full flex items-center justify-center ring-2 ring-slate-950 pointer-events-none">
                        {notifications.filter(n => !n.isRead).length > 99 ? '99+' : notifications.filter(n => !n.isRead).length}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowExactCoins(v => !v)} className="flex items-center gap-1.5 bg-slate-950/90 py-1.5 px-2.5 rounded-xl border border-yellow-500/30 text-yellow-500 shadow-sm cursor-pointer active:scale-95 transition-transform" title={`${guestCoins.toLocaleString()} NJ`}>
                <NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] font-black font-mono tracking-wider">
                  {showExactCoins ? guestCoins.toLocaleString() : formatCoins(guestCoins)}
                </span>
              </button>
              <button
                onClick={() => {
                  setAuthError(null);
                  setCurrentTab('login');
                }}
                className="px-3 py-1.5 btn-accent font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer transition-all active:scale-95"
              >
                {t.signIn}
              </button>
            </div>
          )}
        </div>
        </div>
      </header>

      {/* MOBILE SIDEBAR MENU */}
      <AnimatePresence>
        {showMobileMenu && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 sm:hidden"
              onClick={() => setShowMobileMenu(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-72 bg-slate-950 border-r border-slate-800 z-50 flex flex-col p-4 sm:hidden shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between mb-4 opacity-100 p-2 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-gradient-to-br from-indigo-600 to-purple-800 border border-indigo-400 rounded-xl flex flex-col items-center justify-center relative shadow-md">
                    <span className="text-[11px] font-black text-white tracking-tighter leading-none select-none">NJ</span>
                  </div>
                  <span className="font-black text-sm tracking-widest text-white">{t.menu}</span>
                </div>
                <button
                  onClick={() => setShowMobileMenu(false)}
                  className="p-1 text-slate-400 hover:text-white transition bg-slate-900 rounded-lg border border-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-3 flex-1 overflow-y-auto pb-[120px] scrollbar-hide">
                {/* Profile Section for Mobile Menu */}
                {isGuest ? (
                  <button
                    onClick={() => {
                      
                      setAuthError(null);
                      
                      setShowMobileMenu(false);
                    }}
                    className="w-full px-4 py-4 btn-accent font-black text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer transition flex items-center justify-center gap-2 mb-4"
                  >
                    <LogIn className="w-4 h-4" /> {t.signIn}
                  </button>
                ) : (
                  <div className="bg-slate-900 border border-slate-750 rounded-2xl p-4 flex flex-col gap-3 mb-4 shadow-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-600 text-sm font-black text-white flex items-center justify-center uppercase shadow-inner overflow-hidden">
                        {userProfile?.photoURL ? (
                          <img loading="lazy" src={userProfile.photoURL} alt={t.common_profile} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          (userProfile?.username || 'U').charAt(0)
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-white capitalize">{userProfile?.username || t.common_player}</div>
                        <div id="mobile-coins-counter" className="flex items-center gap-1.5 mt-1 text-yellow-500 font-mono text-[11px] font-black tracking-wider">
                          <NjMoneyIcon className="w-4 h-4 shrink-0" /> {formatCoins(userProfile?.coins !== undefined ? userProfile.coins : 500)} NJ Money
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-2 mt-2">
                       <button
                          onClick={() => {
                            setShowMobileMenu(false);
                            openEditProfile();
                          }}
                          className="w-full py-2 bg-slate-800 hover:bg-slate-800 border-slate-700 border text-slate-300 font-bold text-[10px] uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-1.5"
                       >
                         <UserCheck2 className="w-3.5 h-3.5" /> {t.common_profile}
                       </button>
                    </div>
                  </div>
                )}

                {!isGuest && onOpenSettings && (
                  <button
                    onClick={() => {
                      onOpenSettings();
                      setShowMobileMenu(false);
                    }}
                    className="w-full px-4 py-3 bg-slate-900 border border-slate-750 hover:bg-slate-800 text-indigo-300 font-extrabold text-xs uppercase tracking-wider rounded-xl transition flex items-center gap-2"
                  >
                    <SettingsIcon className="w-4 h-4" />
                    <span>{t.settings}</span>
                  </button>
                )}

                

                {/* MOBILE NAVIGATION TABS */}
                <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-slate-800">
                  <span className="text-[10px] uppercase font-black text-slate-500 tracking-wider mb-1 px-1">{t.navigation}</span>
                  
                  {[
                    { id: 'table', label: t.play, icon: Gamepad2 },
                    { id: 'friends', label: t.friends, icon: Users },
                    { id: 'store', label: t.shop, icon: ShoppingBag },
                    { id: 'info', label: t.info, icon: Info },
                    { id: 'leaderboard', label: t.common_leaderboard, icon: Trophy },
                    { id: 'achievements', label: t.achievementsQuests, icon: Award },
                  ].map((tab) => {
                    const isActive = currentTab === tab.id;
                    const TabIcon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          resumeAudioContext();
                          playMenuClickSound();
                          setCurrentTab(tab.id as any);
                          setShowMobileMenu(false);
                        }}
                        className={`w-full px-4 py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-3 cursor-pointer ${
                          isActive 
                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20 border border-indigo-500' 
                            : 'bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <span className="relative shrink-0 mr-1">
                          <TabIcon className="w-5 h-5" />
                          {tab.id === 'achievements' && renderQuestNavBadge('-top-2 -right-2.5')}
                        </span>
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Additional mobile menu links could go here */}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* 2. MAIN WORKSPACE / GAME SELECTION & FRIENDSHIP VIEWS */}
      <main className="flex-grow w-full max-w-[1750px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 pt-20 sm:pt-6 pb-[120px] transition-all">
        


        {/* Immersive Glassmorphic Ludo Board Ambient Design Background behind cards */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0 opacity-40">
          {/* Soft elegant neon corner lights inspired by Ludo colors */}
          <div className="absolute left-[5%] top-[10%] w-[350px] h-[350px] rounded-full bg-emerald-500/[0.05] blur-[90px]" />
          <div className="absolute right-[5%] top-[10%] w-[350px] h-[350px] rounded-full bg-yellow-500/[0.05] blur-[90px]" />
          <div className="absolute left-[5%] bottom-[10%] w-[350px] h-[350px] rounded-full bg-rose-500/[0.05] blur-[90px]" />
          <div className="absolute right-[5%] bottom-[10%] w-[350px] h-[350px] rounded-full bg-blue-500/[0.05] blur-[90px]" />

          {/* Symmetrical central Ludo geometric layout overlay */}
          <div className="absolute inset-0 flex items-center justify-center opacity-10">
            <svg width="600" height="600" className="max-w-full max-h-[600px] w-full" viewBox="0 0 600 600" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="15" y="15" width="570" height="570" rx="24" stroke="rgba(99, 102, 241, 0.15)" strokeWidth="1.5" strokeDasharray="5 5" />
              <rect x="30" y="30" width="210" height="210" rx="12" stroke="rgba(99, 102, 241, 0.15)" strokeWidth="1.5" />
              <rect x="360" y="30" width="210" height="210" rx="12" stroke="rgba(99, 102, 241, 0.15)" strokeWidth="1.5" />
              <rect x="30" y="360" width="210" height="210" rx="12" stroke="rgba(99, 102, 241, 0.15)" strokeWidth="1.5" />
              <rect x="360" y="360" width="210" height="210" rx="12" stroke="rgba(99, 102, 241, 0.15)" strokeWidth="1.5" />
              <circle cx="135" cy="135" r="45" stroke="#10b981" strokeWidth="2.5" fill="none" />
              <circle cx="465" cy="135" r="45" stroke="#f59e0b" strokeWidth="2.5" fill="none" />
              <circle cx="135" cy="465" r="45" stroke="#ef4444" strokeWidth="2.5" fill="none" />
              <circle cx="465" cy="465" r="45" stroke="#3b82f6" strokeWidth="2.5" fill="none" />
              <path d="M240 240 L360 240 L300 300 Z" fill="#f59e0b" opacity="0.3" />
              <path d="M240 240 L240 360 L300 300 Z" fill="#ef4444" opacity="0.3" />
              <path d="M240 360 L360 360 L300 300 Z" fill="#3b82f6" opacity="0.3" />
              <path d="M360 240 L360 360 L300 300 Z" fill="#10b981" opacity="0.3" />
            </svg>
          </div>

        </div>

        {/* PLAYER-FRIENDLY MULTI-TAB NAVIGATION */}
        <div className="hidden w-full max-w-[95%] xl:max-w-7xl mx-auto mb-10 relative z-10 select-none">
          <div className="flex flex-wrap items-center justify-center gap-2 lg:gap-3 relative group sm:p-4 sm:bg-[#0B101E]/80 sm:backdrop-blur-3xl sm:border border-indigo-500/30 sm:rounded-[2.5rem] sm:shadow-[0_20px_50px_-10px_rgba(0,0,0,0.8)] pb-2 sm:pb-4 -mb-2">
            {/* Ambient glows */}
            <div className="absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-indigo-500 to-transparent opacity-70 group-hover:opacity-100 transition-opacity duration-1000 hidden sm:block" />
            <div className="absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-70 group-hover:opacity-100 transition-opacity duration-1000 hidden sm:block" />
            <div className="absolute -inset-20 bg-indigo-500/5 blur-3xl rounded-full pointer-events-none hidden sm:block" />

            <button
              onClick={() => {
                resumeAudioContext();
                playMenuClickSound();
                setCurrentTab('table');
              }}
              className={`relative w-auto px-4 py-2.5 sm:px-6 sm:py-3.5 text-[10px] sm:text-[11px] font-black uppercase tracking-tight sm:tracking-widest rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer overflow-hidden ${
                currentTab === 'table'
                  ? 'btn-accent shadow-md scale-105 z-10'
                  : 'bg-slate-800/40 hover:bg-slate-700/60 border border-slate-700/50 hover:border-slate-500/50 text-slate-300 hover:text-white shadow-black/50 hover:shadow-lg'
              }`}
            >
              {currentTab === 'table' && <div className="absolute inset-0 bg-white/20 blur-md rounded-2xl mix-blend-overlay" />}
              
              <span className="relative z-10">{t.play}</span>
            </button>

            <button
              onClick={() => {
                resumeAudioContext();
                playMenuClickSound();
                setCurrentTab('friends');
              }}
              className={`relative w-auto px-4 py-2.5 sm:px-6 sm:py-3.5 text-[10px] sm:text-[11px] font-black uppercase tracking-tight sm:tracking-widest rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer overflow-hidden ${
                currentTab === 'friends'
                  ? 'btn-accent shadow-md scale-105 z-10'
                  : 'bg-slate-800/40 hover:bg-slate-700/60 border border-slate-700/50 hover:border-slate-500/50 text-slate-300 hover:text-white shadow-black/50 hover:shadow-lg'
              }`}
            >
              {currentTab === 'friends' && <div className="absolute inset-0 bg-white/20 blur-md rounded-2xl mix-blend-overlay" />}
             
              <span className="relative z-10">{t.friends}</span>
            </button>

            <button
              onClick={() => {
                resumeAudioContext();
                playMenuClickSound();
                setCurrentTab('store');
              }}
              className={`relative w-auto px-4 py-2.5 sm:px-6 sm:py-3.5 text-[10px] sm:text-[11px] font-black uppercase tracking-tight sm:tracking-widest rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer overflow-hidden ${
                currentTab === 'store'
                  ? 'btn-accent shadow-md scale-105 z-10'
                  : 'bg-slate-800/40 hover:bg-slate-700/60 border border-slate-700/50 hover:border-slate-500/50 text-slate-300 hover:text-white shadow-black/50 hover:shadow-lg'
              }`}
            >
              {currentTab === 'store' && <div className="absolute inset-0 bg-white/20 blur-md rounded-2xl mix-blend-overlay" />}
             
              <span className="relative z-10">{t.shop}</span>
            </button>



            <button
              onClick={() => {
                resumeAudioContext();
                playMenuClickSound();
                setCurrentTab('info');
              }}
              className={`relative w-auto px-4 py-2.5 sm:px-6 sm:py-3.5 text-[10px] sm:text-[11px] font-black uppercase tracking-tight sm:tracking-widest rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer overflow-hidden ${
                currentTab === 'info'
                  ? 'btn-accent shadow-md scale-105 z-10'
                  : 'bg-slate-800/40 hover:bg-slate-700/60 border border-slate-700/50 hover:border-slate-500/50 text-slate-300 hover:text-white shadow-black/50 hover:shadow-lg'
              }`}
            >
              {currentTab === 'info' && <div className="absolute inset-0 bg-white/20 blur-md rounded-2xl mix-blend-overlay" />}
              
              <span className="relative z-10">{t.info}</span>
            </button>

            <button
              onClick={() => {
                resumeAudioContext();
                playMenuClickSound();
                setCurrentTab('leaderboard');
              }}
              className={`relative w-auto px-4 py-2.5 sm:px-6 sm:py-3.5 text-[10px] sm:text-[11px] font-black uppercase tracking-tight sm:tracking-widest rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer overflow-hidden ${
                currentTab === 'leaderboard'
                  ? 'btn-accent shadow-md scale-105 z-10'
                  : 'bg-slate-800/40 hover:bg-slate-700/60 border border-slate-700/50 hover:border-slate-500/50 text-slate-300 hover:text-white shadow-black/50 hover:shadow-lg'
              }`}
            >
              {currentTab === 'leaderboard' && <div className="absolute inset-0 bg-white/20 blur-md rounded-2xl mix-blend-overlay" />}
             
              <span className="relative z-10">{t.common_leaderboard}</span>
            </button>

            <button
              onClick={() => {
                resumeAudioContext();
                playMenuClickSound();
                setCurrentTab('achievements');
              }}
              className={`relative w-auto px-4 py-2.5 sm:px-6 sm:py-3.5 text-[10px] sm:text-[11px] font-black uppercase tracking-tight sm:tracking-widest rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer overflow-hidden ${
                currentTab === 'achievements'
                  ? 'btn-accent shadow-md scale-105 z-10'
                  : 'bg-slate-800/40 hover:bg-slate-700/60 border border-slate-700/50 hover:border-slate-500/50 text-slate-300 hover:text-white shadow-black/50 hover:shadow-lg'
              }`}
            >
              {currentTab === 'achievements' && <div className="absolute inset-0 bg-white/20 blur-md rounded-2xl mix-blend-overlay" />}
              <span className="relative z-10">{t.achievementsQuests}</span>
            </button>
          </div>
        </div>

        {/* Go Back Button */}
        {currentTab !== 'table' && currentTab !== 'login' && (
          <div className="w-full max-w-6xl mx-auto flex justify-start mb-4 px-2">
            <button
              onClick={() => {
                resumeAudioContext();
                playMenuClickSound();
                setCurrentTab('table');
              }}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 rounded-xl text-xs font-black uppercase tracking-wider text-slate-200 hover:text-white transition-all active:scale-95 shadow-lg"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.common_goBack}
            </button>
          </div>
        )}
        
        {/* Dynamic conditional render based on currentTab */}
        <AnimatePresence mode="wait">
          {currentTab === 'store' && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="w-full relative z-10">
              <ErrorBoundary>
              <React.Suspense fallback={<div className="w-full py-16 flex items-center justify-center text-slate-400 font-bold animate-pulse">{t.common_loadingStore}</div>}>
                <SkinsStore
                  userProfile={userProfile}
                  guestCoins={guestCoins}
                  ownedDiceSkins={ownedDiceSkins}
                  ownedCoinSkins={ownedCoinSkins}
                  ownedBoardSkins={ownedBoardSkins}
                  ownedBorderSkins={ownedBorderSkins}
                  ownedThemeTemplates={ownedThemeTemplates}
                  ownedShogiPresets={ownedShogiPresets}
                  ownedChessPresets={ownedChessPresets}
                  ownedShogiBoardPresets={ownedShogiBoardPresets}
                  ownedChessBoardPresets={ownedChessBoardPresets}
                  activeDiceSkin={activeDiceSkin}
                  activeCoinSkin={activeCoinSkin}
                  activeBoardSkin={activeBoardSkin}
                  activeBorderSkin={activeBorderSkin}
                  activeThemeTemplate={activeThemeTemplate}
                  activeShogiPieceSet={activeShogiPieceSet}
                  activeChessPieceSet={activeChessPieceSet}
                  activeShogiBoardPreset={activeShogiBoardPreset}
                  activeChessBoardPreset={activeChessBoardPreset}
                  handlePurchaseItem={handlePurchaseItem}
                  handleEquipItem={handleEquipItem}
                  handleResetSkins={handleResetSkins}
                  globalSettings={globalSettings}
                />
              </React.Suspense>
              </ErrorBoundary>
            </motion.div>
          )}

          {currentTab === 'info' && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="w-full relative z-10">
              <ErrorBoundary>
              <React.Suspense fallback={<div className="w-full py-16 flex items-center justify-center text-slate-400 font-bold animate-pulse">{t.common_loadingInfo}</div>}>
                <InfoTab />
              </React.Suspense>
              </ErrorBoundary>
            </motion.div>
          )}

          {currentTab === 'leaderboard' && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="w-full relative z-10 p-3 sm:p-6 bg-slate-900/60 rounded-2xl sm:rounded-[2rem] border border-slate-700/50 backdrop-blur-xl shadow-2xl overflow-hidden">
              <div className="flex flex-col sm:flex-row items-center justify-between mb-4 sm:mb-8 pb-4 sm:pb-6 border-b border-slate-800/50">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center shadow-lg ring-2 ring-indigo-500/50 shrink-0">
                    <Medal className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-100 to-indigo-300 uppercase tracking-tight">
                      {leaderboardSubTab === 'global' ? t.lobby_globalLeaderboard : t.lobby_friendsLeaderboard}
                    </h2>
                    <p className="text-slate-400 mt-0.5 sm:mt-1 font-medium text-xs sm:text-sm">
                      {leaderboardSubTab === 'global' 
                        ? t.lobby_globalLeaderboardDesc 
                        : t.lobby_friendsLeaderboardDesc}
                    </p>
                    {leaderboardSort === 'rating' && seasonInfo && (
                      <p className="text-amber-300 mt-0.5 sm:mt-1 font-bold text-xs sm:text-sm">
                        {seasonLabel}
                        <span className="text-slate-400 font-medium">
                          {' · '}{formatStr(t.season_daysLeft, { days: seasonInfo.daysLeft })}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 sm:mt-0 flex flex-col gap-2 self-stretch sm:self-auto">
                <div className="flex bg-slate-800 rounded-lg p-1 justify-center">
                   <button
                     onClick={() => setLeaderboardSubTab('global')}
                     className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-bold uppercase rounded-md transition cursor-pointer ${
                       leaderboardSubTab === 'global'
                         ? 'bg-slate-700 text-white shadow'
                         : 'text-slate-400 hover:text-white'
                     }`}
                   >
                     {t.lobby_global}
                   </button>
                   <button
                     onClick={() => setLeaderboardSubTab('friends')}
                     className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-bold uppercase rounded-md transition cursor-pointer ${
                       leaderboardSubTab === 'friends'
                         ? 'bg-slate-700 text-white shadow'
                         : 'text-slate-400 hover:text-white'
                     }`}
                   >
                     {t.friends}
                   </button>
                </div>
                <div className="flex bg-slate-800 rounded-lg p-1 justify-center">
                   <button
                     onClick={() => setLeaderboardSort('wins')}
                     className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-bold uppercase rounded-md transition cursor-pointer ${
                       leaderboardSort === 'wins'
                         ? 'bg-slate-700 text-white shadow'
                         : 'text-slate-400 hover:text-white'
                     }`}
                   >
                     {t.lobby_sortWins}
                   </button>
                   <button
                     onClick={() => setLeaderboardSort('rating')}
                     className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-bold uppercase rounded-md transition cursor-pointer ${
                       leaderboardSort === 'rating'
                         ? 'bg-slate-700 text-white shadow'
                         : 'text-slate-400 hover:text-white'
                     }`}
                   >
                     {t.lobby_sortRating}
                   </button>
                </div>
                {leaderboardSort === 'rating' && (
                  <select
                    value={leaderboardRatingGame}
                    onChange={(e) => setLeaderboardRatingGame(e.target.value)}
                    className="bg-slate-800 text-white text-xs font-bold rounded-lg px-3 py-2 cursor-pointer outline-none"
                    aria-label={t.rating_byGame}
                  >
                    <option value="total">{t.rating_total}</option>
                    {GAME_TYPES.map((g) => (
                      <option key={g} value={g}>{gameName(t, g)}</option>
                    ))}
                  </select>
                )}
                </div>
              </div>

              {/* Last season results + reward claim (rating sort only) */}
              {leaderboardSort === 'rating' && seasonInfo?.lastSeason && (
                <div className="mb-4 sm:mb-6 bg-slate-950/70 border border-amber-500/25 rounded-2xl p-3 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-400" />
                      {formatStr(t.season_label, {
                        year: seasonInfo.lastSeason.season.slice(0, 4),
                        month: Number(seasonInfo.lastSeason.season.slice(5, 7)),
                      })}{' · '}{t.season_lastResults}
                    </span>
                    {seasonInfo.unclaimedTotal > 0 ? (
                      <button
                        type="button"
                        onClick={handleClaimSeasonReward}
                        disabled={seasonClaiming}
                        className="px-3 py-1.5 btn-accent font-black text-[10px] uppercase tracking-wider rounded-xl shadow-md cursor-pointer active:scale-95 transition disabled:opacity-50"
                      >
                        {formatStr(t.season_rewardReady, { coins: seasonInfo.unclaimedTotal.toLocaleString('en-US') })}
                        {' · '}{t.season_claim}
                      </button>
                    ) : seasonClaimedCoins > 0 ? (
                      <span className="text-[11px] font-bold text-emerald-300">
                        {formatStr(t.season_claimed, { coins: seasonClaimedCoins.toLocaleString('en-US') })}
                      </span>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-3">
                    {seasonInfo.lastSeason.results.map((r) => {
                      const tier = getRatingTier(r.peak);
                      return (
                        <div key={r.gameType} className="flex items-center gap-2 bg-slate-900/70 border border-slate-800 rounded-xl px-3 py-1.5 min-w-0">
                          <span className="text-xs font-bold text-slate-200 truncate flex-1 min-w-0">
                            {gameName(t, r.gameType)}
                          </span>
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-black shrink-0 ${tier.chipClass}`}>
                            {ratingTierLabel(tier, t)}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 shrink-0">
                            {formatStr(t.season_peak, { peak: r.peak })}
                          </span>
                          <span className="font-mono font-black text-amber-300 shrink-0">
                            +{r.reward.toLocaleString('en-US')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-500 font-medium mt-2">{t.season_hint}</p>
                </div>
              )}

              {/* TOP 3 PODIUM CHAMPIONS SHOWCASE */}
              {leaderboardSubTab === 'global' && globalLeaderboard.length >= 3 && (
                <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
                  {/* Rank 2 (Silver) */}
                  <div
                    onClick={() => handleOpenUserProfilePopup(globalLeaderboard[1])}
                    className="flex flex-col items-center justify-end bg-gradient-to-t from-slate-900 via-slate-800/80 to-slate-900 border border-slate-400/30 rounded-2xl sm:rounded-3xl p-3 pt-6 relative shadow-lg cursor-pointer hover:scale-105 transition"
                  >
                    <div className="absolute -top-3 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-300 border-2 border-slate-100 flex items-center justify-center shadow">
                      <Medal className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
                    </div>
                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-slate-300 shadow-md mb-2 bg-slate-800">
                      {globalLeaderboard[1].photoURL ? (
                        <img src={globalLeaderboard[1].photoURL} alt={t.lobby_second} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-black text-slate-300 text-lg">
                          {(globalLeaderboard[1].username || 'U').charAt(0)}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] sm:text-xs font-black text-white truncate max-w-full">
                      {globalLeaderboard[1].username}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 font-mono">
                      {leaderboardSort === 'rating'
                        ? (leaderboardRatingGame === 'total' ? `${t.rating_total} ${globalLeaderboard[1].rating}` : `${ratingTierLabel(getRatingTier(globalLeaderboard[1].rating), t)} ${globalLeaderboard[1].rating}`)
                        : formatStr(t.common_winsCount, { count: globalLeaderboard[1].wins })}
                    </span>
                  </div>

                  {/* Rank 1 (Gold - Center & Elevated) */}
                  <div
                    onClick={() => handleOpenUserProfilePopup(globalLeaderboard[0])}
                    className="flex flex-col items-center justify-end bg-gradient-to-t from-amber-950/40 via-amber-900/30 to-slate-900 border-2 border-amber-400 rounded-2xl sm:rounded-3xl p-3 pt-8 relative shadow-[0_0_25px_rgba(245,158,11,0.3)] scale-105 sm:scale-110 cursor-pointer hover:scale-115 transition z-10"
                  >
                    <div className="absolute -top-4 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-amber-400 border-2 border-yellow-200 flex items-center justify-center shadow-[0_0_12px_#fde047] animate-bounce">
                      <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-black" />
                    </div>
                    <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.5)] mb-2 bg-slate-800">
                      {globalLeaderboard[0].photoURL ? (
                        <img src={globalLeaderboard[0].photoURL} alt={t.lobby_first} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-black text-amber-300 text-xl">
                          {(globalLeaderboard[0].username || 'U').charAt(0)}
                        </div>
                      )}
                    </div>
                    <span className="text-xs sm:text-sm font-black text-amber-300 truncate max-w-full">
                      {globalLeaderboard[0].username}
                    </span>
                    <span className="text-[10px] sm:text-xs font-black text-amber-400 font-mono">
                      {leaderboardSort === 'rating'
                        ? (leaderboardRatingGame === 'total' ? `${t.rating_total} ${globalLeaderboard[0].rating}` : `${ratingTierLabel(getRatingTier(globalLeaderboard[0].rating), t)} ${globalLeaderboard[0].rating}`)
                        : formatStr(t.common_winsCount, { count: globalLeaderboard[0].wins })}
                    </span>
                  </div>

                  {/* Rank 3 (Bronze) */}
                  <div
                    onClick={() => handleOpenUserProfilePopup(globalLeaderboard[2])}
                    className="flex flex-col items-center justify-end bg-gradient-to-t from-slate-900 via-amber-950/20 to-slate-900 border border-orange-500/30 rounded-2xl sm:rounded-3xl p-3 pt-6 relative shadow-lg cursor-pointer hover:scale-105 transition"
                  >
                    <div className="absolute -top-3 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-orange-400 border-2 border-orange-200 flex items-center justify-center shadow">
                      <Medal className="w-4 h-4 sm:w-5 sm:h-5 text-orange-900" />
                    </div>
                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-orange-400 shadow-md mb-2 bg-slate-800">
                      {globalLeaderboard[2].photoURL ? (
                        <img src={globalLeaderboard[2].photoURL} alt={t.lobby_third} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-black text-orange-300 text-lg">
                          {(globalLeaderboard[2].username || 'U').charAt(0)}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] sm:text-xs font-black text-white truncate max-w-full">
                      {globalLeaderboard[2].username}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 font-mono">
                      {leaderboardSort === 'rating'
                        ? (leaderboardRatingGame === 'total' ? `${t.rating_total} ${globalLeaderboard[2].rating}` : `${ratingTierLabel(getRatingTier(globalLeaderboard[2].rating), t)} ${globalLeaderboard[2].rating}`)
                        : formatStr(t.common_winsCount, { count: globalLeaderboard[2].wins })}
                    </span>
                  </div>
                </div>
              )}

              <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden">
                <div className={`grid ${leaderboardGridCols} gap-1 sm:gap-4 p-2 sm:p-4 mb-2 bg-slate-800/50 text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-wider`}>
                  <div className="text-center">{t.lobby_rank}</div>
                  <div>{t.common_player}</div>
                  {!leaderboardHideRankCol && (
                    <div className="text-right">{leaderboardSort === 'rating' ? t.rating_rank : t.lobby_wins}</div>
                  )}
                  <div className="text-right">{leaderboardSort === 'rating' ? (leaderboardRatingGame === 'total' ? t.rating_total : t.rating_label) : t.lobby_xpRating}</div>
                </div>
                
                <div className="space-y-1 p-1 sm:p-2">
                  {leaderboardLoading && leaderboardSubTab === 'global' ? (
                    <div className="py-8 text-center text-slate-400 font-bold animate-pulse">{t.lobby_loadingLeaderboard}</div>
                  ) : (leaderboardSubTab === 'global' ? globalLeaderboard : sortedFriendsLeaderboard).length === 0 ? (
                    <div className="py-8 text-center text-slate-500 font-bold">{t.lobby_noPlayersFound}</div>
                  ) : (
                    (leaderboardSubTab === 'global' ? globalLeaderboard : sortedFriendsLeaderboard).map((player, i) => {
                      const rank = i + 1;
                      let color = "text-slate-400";
                      let bg = "bg-slate-800/20";
                      let border = "border-slate-800/30";
                      if (rank === 1) { color = "text-amber-400"; bg = "bg-amber-400/10"; border = "border-amber-400/30"; }
                      else if (rank === 2) { color = "text-slate-300"; bg = "bg-slate-300/10"; border = "border-slate-300/30"; }
                      else if (rank === 3) { color = "text-orange-400"; bg = "bg-orange-400/10"; border = "border-orange-400/30"; }

                      return (
                         <div 
                           key={`player-${player.uid}`} 
                           onClick={() => handleOpenUserProfilePopup({
                             uid: player.uid,
                             username: player.username,
                             gamesPlayed: player.gamesPlayed || 0,
                             wins: player.wins || player.gamesWon || 0,
                             coins: player.coins || 500,
                             exp: player.exp || 0,
                             rating: typeof player.rating === 'number' ? player.rating : 0,
                             ratings: player.ratings || {},
                             bestRating: player.bestRating ?? null,
                             gender: player.gender || '',
                             bio: player.bio || '',
                             photoURL: player.photoURL || '',
                             titleSelected: player.titleSelected || '',
                             countryFlag: player.countryFlag || '',
                             countryName: player.countryName || '',
                             addedAt: null
                           })}
                           className={`grid ${leaderboardGridCols} gap-1 sm:gap-4 p-2 sm:p-3 rounded-xl items-center ${bg} border ${border} transition-transform hover:scale-[1.01] cursor-pointer`}
                         >
                            <div className={`text-center font-black text-xs sm:text-lg ${color}`}>#{rank}</div>
                            <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 overflow-hidden">
                               <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center text-[10px] sm:text-xs text-white overflow-hidden shrink-0">
                                 {player.photoURL ? (
                                   <img loading="lazy" src={player.photoURL} alt={t.common_profile} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                 ) : (
                                   (player.username || '?').charAt(0)
                                 )}
                               </div>
                               <span className="font-bold text-white text-xs sm:text-sm truncate capitalize flex items-center gap-1 min-w-0">
                                 <span className="truncate">{player.username}</span>
                                 {player.countryFlag && (
                                   <span className="shrink-0 flex items-center" title={player.countryName || t.common_country}>
                                     <FlagIcon code={player.countryFlag} className="w-4 h-3 sm:w-5 sm:h-4 object-cover rounded-[2px]" />
                                   </span>
                                 )}
                               </span>
                            </div>
                            {!leaderboardHideRankCol && (
                              <div className="text-right font-mono font-bold text-xs sm:text-sm truncate">
                                {leaderboardSort === 'rating' ? (
                                  <span className={getRatingTier(player.rating).colorClass}>
                                    {ratingTierLabel(getRatingTier(player.rating), t)}
                                  </span>
                                ) : (
                                  <span className="text-emerald-400">{formatStr(t.common_winsCount, { count: player.wins ?? player.gamesWon ?? 0 })}</span>
                                )}
                              </div>
                            )}
                            <div className="text-right font-black text-xs sm:text-sm truncate">
                              {leaderboardSort === 'rating' ? (
                                <span className={leaderboardRatingGame === 'total' ? 'text-amber-300' : getRatingTier(player.rating).colorClass}>
                                  {player.rating}
                                </span>
                              ) : (
                                <span className="text-indigo-300">{player.exp || 0} XP</span>
                              )}
                            </div>
                         </div>
                      );
                    })
                  )}

                  <div className="py-2 sm:py-4 text-center">
                    <span className="w-1 h-1 rounded-full bg-slate-600 inline-block mx-1"></span>
                    <span className="w-1 h-1 rounded-full bg-slate-600 inline-block mx-1"></span>
                    <span className="w-1 h-1 rounded-full bg-slate-600 inline-block mx-1"></span>
                  </div>
                  
                  {/* Current Player Rank */}
                  {currentUser && userProfile && (
                    <div 
                      onClick={() => handleOpenUserProfilePopup({
                        uid: currentUser.uid,
                        username: userProfile.username,
                        gamesPlayed: userProfile.gamesPlayed || 0,
                        wins: userProfile.wins || 0,
                        coins: userProfile.coins || 500,
                        exp: userProfile.exp || 0,
                        rating: typeof userProfile.rating === 'number' ? userProfile.rating : 0,
                        ratings: userProfile.ratings || {},
                        bestRating: userProfile.bestRating ?? null,
                        gender: userProfile.gender || '',
                        bio: userProfile.bio || '',
                        photoURL: userProfile.photoURL || '',
                        titleSelected: userProfile.titleSelected || '',
                        countryFlag: userProfile.countryFlag || '',
                        countryName: userProfile.countryName || '',
                        addedAt: null
                      })}
                      className={`grid ${leaderboardGridCols} gap-1 sm:gap-4 p-2 sm:p-3 rounded-xl items-center bg-indigo-500/10 border border-indigo-500/40 relative overflow-hidden cursor-pointer hover:bg-indigo-500/20 transition`}
                    >
                       <div className="absolute top-0 bottom-0 left-0 w-1 bg-indigo-500"></div>
                       <div className={`text-center font-black text-indigo-400 text-xs sm:text-base`}>
                         #{(() => {
                           const idx = (leaderboardSubTab === 'global' ? globalLeaderboard : sortedFriendsLeaderboard).findIndex(p => p.uid === currentUser.uid);
                           return idx !== -1 ? idx + 1 : (leaderboardSubTab === 'global' ? '100+' : t.lobby_notRanked);
                         })()}
                       </div>
                       <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 overflow-hidden">
                          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-indigo-900 border border-indigo-500 flex items-center justify-center text-[10px] sm:text-xs overflow-hidden shrink-0">
                            {userProfile.photoURL ? (
                              <img loading="lazy" src={userProfile.photoURL} alt={t.common_profile} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              t.common_you
                            )}
                          </div>
                          <span className="font-bold text-white text-xs sm:text-sm capitalize truncate min-w-0">{formatStr(t.common_youSuffix, { name: userProfile.username })}</span>
                       </div>
                       {!leaderboardHideRankCol && (
                         <div className="text-right font-mono font-bold text-xs sm:text-sm truncate">
                           {leaderboardSort === 'rating' ? (
                             <span className={getRatingTier(ratingForGame(userProfile.ratings, leaderboardRatingGame, userProfile.rating)).colorClass}>
                               {ratingTierLabel(getRatingTier(ratingForGame(userProfile.ratings, leaderboardRatingGame, userProfile.rating)), t)}
                             </span>
                           ) : (
                             <span className="text-emerald-400">{formatStr(t.common_winsCount, { count: userProfile.wins ?? 0 })}</span>
                           )}
                         </div>
                       )}
                       <div className="text-right font-black text-xs sm:text-sm truncate">
                         {leaderboardSort === 'rating' ? (() => {
                           const ownRating = ratingForGame(userProfile.ratings, leaderboardRatingGame, userProfile.rating);
                           return (
                             <span className={leaderboardRatingGame === 'total' ? 'text-amber-300' : getRatingTier(ownRating).colorClass}>
                               {ownRating}
                             </span>
                           );
                         })() : (
                           <span className="text-indigo-400">{userProfile.exp ?? 0} XP</span>
                         )}
                       </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {currentTab === 'achievements' && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="w-full relative z-10 p-4 sm:p-6 bg-slate-900/60 rounded-3xl border border-slate-800/80 backdrop-blur-xl shadow-2xl">
              
              {/* Header section with Badges info */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800/60">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center shadow-lg ring-2 ring-indigo-500/50">
                    <Shield className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-100 via-slate-200 to-indigo-300 uppercase tracking-tight">{t.achievementsQuests}</h2>
                    <p className="text-slate-400 mt-1 font-medium text-sm">{t.lobby_badgesDesc}</p>
                  </div>
                </div>
                
                <div className="flex flex-wrap items-center gap-4">
                  {/* Progress summary stats */}
                  <div className="px-4 py-2.5 bg-slate-950/50 border border-slate-800/80 rounded-xl text-center">
                    <div className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider">{t.lobby_unlockedRanks}</div>
                    <div className="text-indigo-400 font-mono text-xl font-black">
                      {ALL_BADGES_LIST.filter(b => (userProfile?.gamesPlayed ?? 0) >= b.gamesRequired).length} / {ALL_BADGES_LIST.length}
                    </div>
                  </div>
                </div>
              </div>

              {/* Sub Tab Toggle */}
              <div className="flex justify-center mb-6">
                <div className="bg-slate-900 border border-slate-700 p-1 rounded-xl flex items-center shadow-lg">
                  <button 
                    onClick={() => setAchSubTab('quest')}
                    className={`relative px-6 py-2.5 rounded-lg text-sm font-bold uppercase tracking-wider transition-all ${
                      achSubTab === 'quest' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.quest_tab}
                    {achievements.filter(a => a.done && !a.claimed).length > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center shadow">
                        {achievements.filter(a => a.done && !a.claimed).length}
                      </span>
                    )}
                  </button>
                  <button 
                    onClick={() => setAchSubTab('rank')}
                    className={`px-6 py-2.5 rounded-lg text-sm font-bold uppercase tracking-wider transition-all ${
                      achSubTab === 'rank' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.lobby_ranks}
                  </button>
                  <button 
                    onClick={() => setAchSubTab('level')}
                    className={`px-6 py-2.5 rounded-lg text-sm font-bold uppercase tracking-wider transition-all ${
                      achSubTab === 'level' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.lobby_levels}
                  </button>
                </div>
              </div>

              {achSubTab === 'rank' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {ALL_BADGES_LIST.map((badge) => {
                    const gamesPlayed = userProfile?.gamesPlayed ?? 0;
                    const isUnlocked = gamesPlayed >= badge.gamesRequired;
                    const progressPercent = Math.min(100, Math.round((gamesPlayed / Math.max(1, badge.gamesRequired)) * 100));

                    return (
                      <div 
                        key={`guide-${badge.key}`} 
                        className={`p-5 rounded-2xl border flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                          isUnlocked 
                            ? 'bg-gradient-to-b from-indigo-500/15 to-purple-500/5 border-indigo-500/40 shadow-lg shadow-indigo-500/5'
                            : 'bg-slate-900/40 border-slate-800/80'
                        }`}
                      >
                        <div>
                          {/* Top Row: Icon and Title */}
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="flex items-center gap-2.5">
                              <BadgeSvg badgeKey={badge.key} size={36} isUnlocked={isUnlocked} />
                              <div>
                                <h3 className={`font-black text-sm tracking-tight ${isUnlocked ? badge.colorClass : 'text-slate-400'}`}>
                                  {badgeDisplayLabel(badge.label, t)}
                                </h3>
                                <p className="text-[10px] text-slate-500 font-semibold uppercase mt-0.5 tracking-wider">
                                  {badge.gamesRequired === 0 ? t.badge_welcome : formatStr(t.badge_gamesRequired, { count: badge.gamesRequired })}
                                </p>
                              </div>
                            </div>

                            {/* Completed Status Checkmark */}
                            {isUnlocked ? (
                              <span className="text-emerald-400 text-[10px] font-black bg-emerald-400/10 px-2 py-0.5 rounded-md border border-emerald-400/20">
                                {t.common_unlocked}
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[10px] font-black bg-slate-950/40 px-2 py-0.5 rounded-md border border-slate-900/30">
                                {t.common_locked}
                              </span>
                            )}
                          </div>

                          {/* Description */}
                          <p className="text-slate-400 text-xs font-medium leading-relaxed mb-4">
                            {badge.gamesRequired === 0 
                              ? t.badge_welcomeDesc 
                              : formatStr(t.badge_unlockDesc, { count: badge.gamesRequired })}
                          </p>
                        </div>

                        {/* Progress Bar */}
                        <div className="mt-4 pt-3 border-t border-slate-800/40">
                          <div>
                            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 font-bold mb-1">
                              <span>{t.common_progress}</span>
                              <span>{formatStr(t.badge_progressGames, { played: gamesPlayed, required: badge.gamesRequired })}</span>
                            </div>
                            <div className="w-full h-2 bg-slate-950 rounded-full border border-slate-800 overflow-hidden">
                              <div 
                                className={`h-full bg-gradient-to-r ${isUnlocked ? 'from-emerald-500 to-teal-500' : 'from-indigo-500 to-purple-500'} rounded-full transition-all duration-500`} 
                                style={{ width: `${isUnlocked ? 100 : progressPercent}%` }}
                              />
                            </div>
                          </div>
                        </div>

                      </div>
                    );
                  })}
                </div>
              )}

              {achSubTab === 'level' && (
                <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-4 sm:p-6 shadow-inner">
                  <h3 className="text-lg font-black text-indigo-300 uppercase tracking-widest mb-4">{t.lobby_expPerLevel}</h3>
                  <div className="overflow-hidden rounded-xl border border-slate-700/50">
                    <div className="max-h-[500px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700">
                      <table className="w-full text-left text-sm text-slate-300">
                        <thead className="bg-slate-800/80 sticky top-0 z-10 backdrop-blur-md">
                          <tr>
                            <th className="px-4 py-3 font-black text-xs uppercase tracking-wider text-slate-400">{t.lobby_levelHeader}</th>
                            <th className="px-4 py-3 font-black text-xs uppercase tracking-wider text-slate-400">{t.common_progress}</th>
                            <th className="px-4 py-3 font-black text-xs uppercase tracking-wider text-slate-400 text-right">{t.lobby_totalExpNeeded}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                          {(() => {
                            const levels = [1];
                            for (let i = 10; i <= 200; i += 10) {
                              levels.push(i);
                            }
                            return levels.map((lvl) => {
                              const expNeeded = 150 * (lvl - 1) * lvl;
                              const currentExp = userProfile?.exp || 0;
                              const isUnlocked = currentExp >= expNeeded;
                              const progressPercent = expNeeded === 0 ? 100 : Math.min(100, Math.max(0, (currentExp / expNeeded) * 100));
                              const isCurrentLvl = userLevel >= lvl && userLevel < (lvl + (lvl === 1 ? 9 : 10));
                              return (
                                <tr key={lvl} className={`transition-colors hover:bg-slate-800/30 ${isCurrentLvl ? 'bg-indigo-900/20' : ''}`}>
                                  <td className="px-4 py-3 font-bold w-[30%] sm:w-1/3">
                                    <span className={isCurrentLvl ? 'text-indigo-400' : 'text-slate-200'}>{formatStr(t.common_level, { level: lvl })}</span>
                                    {isCurrentLvl && <span className="ml-2 text-[10px] uppercase font-black text-indigo-500 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20 hidden sm:inline-block">{t.common_current}</span>}
                                  </td>
                                  <td className="px-4 py-3 w-[40%] sm:w-1/3">
                                    <div className="w-full max-w-[120px] h-2 bg-slate-950 rounded-full border border-slate-800 overflow-hidden relative">
                                      <div 
                                        className={`absolute top-0 left-0 h-full ${isUnlocked ? 'bg-gradient-to-r from-emerald-500 to-teal-500' : 'bg-gradient-to-r from-indigo-500 to-purple-500'} rounded-full transition-all duration-500`}
                                        style={{ width: `${progressPercent}%` }}
                                      />
                                    </div>
                                    <div className="text-[9px] text-slate-500 mt-1 font-mono">{Math.min(currentExp, expNeeded).toLocaleString()} / {expNeeded.toLocaleString()} ({Math.floor(progressPercent)}%)</div>
                                  </td>
                                  <td className="px-4 py-3 font-mono text-right text-emerald-400 w-[30%] sm:w-1/3">
                                    {expNeeded.toLocaleString()} EXP
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="mt-4 text-xs text-slate-500 text-center uppercase tracking-widest font-semibold">
                    {t.lobby_expGrows}
                  </div>
                </div>
              )}

              {achSubTab === 'quest' && (() => {
                const dailyQuests = achievements.filter(a => a.type === 'daily');
                const weeklyQuests = achievements.filter(a => a.type === 'weekly');
                const monthlyQuests = achievements.filter(a => a.type === 'monthly');
                const lifetimeQuests = achievements.filter(a => a.type === 'permanent');
                // Lifetime achievements: one card per category showing the
                // lowest unclaimed tier (claiming advances the same card to
                // the next tier, e.g. 10/10 -> claim -> 10/50). All tiers
                // still count for claim-all and the claimable badges.
                const lifetimeCatLabels: Record<string, string> = {
                  matches: t.quest_lifeCatMatches,
                  wins: t.quest_lifeCatWins,
                  uniqueGames: t.quest_lifeCatGames,
                  friendGames: t.quest_lifeCatFriend,
                  collection: t.quest_lifeCatCollection,
                  winStreak: t.quest_lifeCatStreak,
                  gamesWith10Wins: t.quest_lifeCatMulti,
                  level: t.quest_lifeCatLevel,
                };
                const lifetimeCards = (() => {
                  const byMetric = new Map<string, typeof lifetimeQuests>();
                  for (const q of lifetimeQuests) {
                    const metric = 'metric' in q ? q.metric : '';
                    const tiers = byMetric.get(metric) ?? [];
                    tiers.push(q);
                    byMetric.set(metric, tiers);
                  }
                  return Array.from(byMetric.entries()).map(([metric, tiers]) => {
                    const sorted = [...tiers].sort((a, b) => a.total - b.total);
                    const idx = sorted.findIndex(q => !q.claimed);
                    const tierIndex = idx >= 0 ? idx : sorted.length - 1;
                    return {
                      item: sorted[tierIndex],
                      categoryLabel: lifetimeCatLabels[metric] ?? metric,
                      tier: tierIndex + 1,
                      tierCount: sorted.length,
                      isMax: idx < 0,
                    };
                  });
                })();
                const claimable = achievements.filter(a => a.done && !a.claimed);
                const claimableCoins = claimable.reduce((sum, a) => sum + a.coins, 0);
                const questCard = (item: typeof achievements[number], tierInfo?: { categoryLabel: string; tier: number; tierCount: number; isMax: boolean }) => {
                  const isClaimable = item.done && !item.claimed;
                  const progressPercent = Math.min(100, Math.round((Math.min(item.curr, item.total) / Math.max(1, item.total)) * 100));
                  return (
                    <div
                      key={item.id}
                      className={`p-5 rounded-2xl border flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                        isClaimable
                          ? 'bg-gradient-to-b from-amber-500/15 to-amber-500/5 border-amber-500/50 shadow-lg shadow-amber-500/5'
                          : item.claimed
                            ? 'bg-slate-900/40 border-emerald-500/30'
                            : 'bg-slate-900/40 border-slate-800/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.type === 'daily' ? 'bg-amber-500/15 text-amber-400' : item.type === 'weekly' ? 'bg-sky-500/15 text-sky-400' : item.type === 'monthly' ? 'bg-fuchsia-500/15 text-fuchsia-400' : 'bg-indigo-500/15 text-indigo-400'}`}>
                              {item.type === 'daily' ? <Clock className="w-5 h-5" /> : item.type === 'weekly' ? <CalendarDays className="w-5 h-5" /> : item.type === 'monthly' ? <CalendarRange className="w-5 h-5" /> : <Trophy className="w-5 h-5" />}
                            </div>
                            <h3 className={`font-black text-sm tracking-tight ${item.claimed ? 'text-slate-400' : 'text-slate-100'}`}>
                              {item.name}
                            </h3>
                          </div>
                          {item.claimed ? (
                            <span className="shrink-0 flex items-center gap-1 text-emerald-400 text-[10px] font-black bg-emerald-400/10 px-2 py-0.5 rounded-md border border-emerald-400/20">
                              <CheckCircle2 className="w-3 h-3" /> {t.quest_claimed}
                            </span>
                          ) : isClaimable ? (
                            <span className="shrink-0 text-amber-400 text-[10px] font-black bg-amber-400/10 px-2 py-0.5 rounded-md border border-amber-400/30">
                              {t.quest_claimable}
                            </span>
                          ) : (
                            <span className="shrink-0 text-slate-500 text-[10px] font-black bg-slate-950/40 px-2 py-0.5 rounded-md border border-slate-900/30">
                              {t.quest_inProgress}
                            </span>
                          )}
                        </div>
                        {tierInfo && (
                          <div className="flex flex-wrap items-center gap-1.5 mb-2">
                            <span className="text-indigo-300 text-[10px] font-black uppercase tracking-wider bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">
                              {tierInfo.categoryLabel}
                            </span>
                            <span className="text-slate-400 text-[10px] font-black bg-slate-800/60 px-2 py-0.5 rounded-md border border-slate-700/50">
                              {formatStr(t.quest_tierLabel, { current: tierInfo.tier, total: tierInfo.tierCount })}
                              {tierInfo.isMax ? ` · ${t.quest_tierMax}` : ''}
                            </span>
                          </div>
                        )}
                        <p className="text-slate-400 text-xs font-medium leading-relaxed mb-4">
                          {item.desc}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800/40">
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 font-bold mb-1">
                          <span>{t.common_progress}</span>
                          <span>{Math.min(item.curr, item.total).toLocaleString()} / {item.total.toLocaleString()}</span>
                        </div>
                        <div className="w-full h-2 bg-slate-950 rounded-full border border-slate-800 overflow-hidden">
                          <div
                            className={`h-full bg-gradient-to-r ${item.done ? 'from-emerald-500 to-teal-500' : 'from-indigo-500 to-purple-500'} rounded-full transition-all duration-500`}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3 mt-3">
                          <span className="flex items-center gap-1 text-amber-400 font-black text-sm">
                            <NjMoneyIcon className="w-4 h-4" /> {item.coins.toLocaleString()}
                          </span>
                          {isClaimable && (
                            <button
                              onClick={(e) => handleClaimReward(item.id, e)}
                              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-md shadow-amber-500/20 transition cursor-pointer active:scale-95"
                            >
                              <Gift className="w-4 h-4" /> {t.quest_claim}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                };
                const categories = [
                  { id: 'daily' as const, label: t.quest_catDaily, heading: t.quest_dailyHeading, note: t.quest_dailyResetNote, icon: Clock, quests: dailyQuests, headingClass: 'text-amber-300' },
                  { id: 'weekly' as const, label: t.quest_catWeekly, heading: t.quest_weeklyHeading, note: t.quest_weeklyResetNote, icon: CalendarDays, quests: weeklyQuests, headingClass: 'text-sky-300' },
                  { id: 'monthly' as const, label: t.quest_catMonthly, heading: t.quest_monthlyHeading, note: t.quest_monthlyResetNote, icon: CalendarRange, quests: monthlyQuests, headingClass: 'text-fuchsia-300' },
                  { id: 'permanent' as const, label: t.quest_catLifetime, heading: t.quest_lifetimeHeading, note: null, icon: Trophy, quests: lifetimeQuests, headingClass: 'text-indigo-300', lifetimeCards },
                ];
                const activeCat = categories.find(c => c.id === questCat) ?? categories[0];
                const ActiveIcon = activeCat.icon;
                return (
                  <div className="space-y-6">
                    {/* Quest category nav: daily / weekly / monthly / lifetime */}
                    <div className="overflow-x-auto -mx-1 px-1 pb-1">
                      <div className="flex gap-2 min-w-max">
                        {categories.map(cat => {
                          const CatIcon = cat.icon;
                          const catClaimable = cat.quests.filter(a => a.done && !a.claimed).length;
                          const isActive = questCat === cat.id;
                          return (
                            <button
                              key={cat.id}
                              onClick={() => setQuestCat(cat.id)}
                              className={`relative flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                                isActive
                                  ? 'bg-indigo-600 text-white shadow-md'
                                  : 'bg-slate-900 border border-slate-700 text-slate-400 hover:text-white'
                              }`}
                            >
                              <CatIcon className="w-4 h-4" />
                              {cat.label}
                              {catClaimable > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center shadow">
                                  {catClaimable}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {claimable.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10">
                        <span className="flex items-center gap-2 text-amber-300 text-sm font-black">
                          <Gift className="w-5 h-5" />
                          {t.quest_claimable}: {claimable.length}
                          <span className="flex items-center gap-1 text-amber-400">
                            <NjMoneyIcon className="w-4 h-4" /> {claimableCoins.toLocaleString()}
                          </span>
                        </span>
                        <button
                          onClick={(e) => handleClaimAllRewards(e)}
                          className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-md shadow-amber-500/20 transition cursor-pointer active:scale-95"
                        >
                          <Gift className="w-4 h-4" /> {t.quest_claimAllEvery}
                        </button>
                      </div>
                    )}

                    <div>
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-4">
                        <h3 className={`flex items-center gap-2 text-lg font-black uppercase tracking-widest ${activeCat.headingClass}`}>
                          <ActiveIcon className="w-5 h-5" /> {activeCat.heading}
                        </h3>
                        {activeCat.note && (
                          <span className="text-[11px] font-bold text-slate-500">{activeCat.note}</span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {'lifetimeCards' in activeCat && activeCat.lifetimeCards
                          ? activeCat.lifetimeCards.map(card => questCard(card.item, card))
                          : activeCat.quests.map(item => questCard(item))}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          )}



          {currentTab === 'friends' && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="w-full max-w-6xl mx-auto relative z-10 select-none px-2 sm:px-4 space-y-6">
              {/* HERO BANNER */}
              <div className="friends-command-card bg-gradient-to-br from-slate-950/95 via-slate-900/90 to-indigo-950/60 border border-slate-800/90 rounded-3xl p-6 sm:p-8 backdrop-blur-2xl shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-1.5 text-center md:text-left">
                  <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/30 px-3.5 py-1 rounded-full text-indigo-400 text-[10px] font-black tracking-widest uppercase">
                    <Users className="w-3.5 h-3.5" /> {t.friend_socialArena}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-100 via-slate-200 to-indigo-300 uppercase tracking-tight font-display">
                    {t.friend_commandCenter}
                  </h2>
                  <p className="text-xs text-slate-400 font-medium">
                    {formatStr(t.friend_commandCenterDesc, { n: GAME_COUNT })}
                  </p>
                </div>

                {/* Friend Search Form */}
                <form onSubmit={handleAddFriendSubmit} className="w-full md:w-96 flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={t.friend_searchPlaceholder}
                      value={friendSearch}
                      onChange={(e) => setFriendSearch(e.target.value)}
                      className="flex-grow min-w-0 px-4 py-2.5 bg-slate-950/90 border border-slate-700/80 focus:border-indigo-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition shadow-inner font-medium"
                    />
                    <button 
                      type="submit" 
                      disabled={friendsLoading}
                      className="shrink-0 px-4 py-2.5 btn-accent text-xs font-black uppercase tracking-wider rounded-xl transition cursor-pointer active:scale-95 shadow-md flex items-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> {t.friend_add}
                    </button>
                  </div>
                  {friendError && <p className="text-[10px] text-rose-400 font-bold px-1">{friendError}</p>}
                  {friendSuccess && <p className="text-[10px] text-emerald-400 font-bold px-1">{friendSuccess}</p>}
                </form>
              </div>

              {/* SEARCHED USER CARD PREVIEW */}
              {searchedUserResult && (
                <div className="p-4 bg-indigo-950/40 border border-indigo-500/40 rounded-2xl flex items-center justify-between gap-4 shadow-xl backdrop-blur-md">
                  <div 
                    onClick={() => handleOpenUserProfilePopup(searchedUserResult)}
                    className="flex items-center gap-3.5 min-w-0 cursor-pointer group hover:opacity-95 transition"
                    title={t.friend_clickViewProfile}
                  >
                    <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-sm font-black text-indigo-300 overflow-hidden shrink-0 shadow-md">
                      {searchedUserResult.photoURL ? (
                        <img src={searchedUserResult.photoURL} alt={t.common_profile} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        searchedUserResult.username.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-black text-white text-sm uppercase truncate group-hover:text-indigo-300 transition">{searchedUserResult.username}</div>
                      <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center gap-1.5">
                        <span>{formatStr(t.common_level, { level: getPlayerLevel(searchedUserResult.exp || 0).level })}</span>
                        <span>•</span>
                        <span className="text-amber-400 font-mono flex items-center gap-0.5">
                          <NjMoneyIcon className="w-3 h-3" /> {formatCoins(searchedUserResult.coins ?? 500)}
                        </span>
                      </div>
                    </div>
                  </div>
                  {sentRequestStatus === 'pending' ? (
                    <button
                      onClick={() => handleCancelFriendRequest(searchedUserResult)}
                      disabled={friendsLoading}
                      className="shrink-0 px-4 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 border border-rose-500/40 text-xs font-black uppercase tracking-wider rounded-xl transition cursor-pointer active:scale-95 disabled:opacity-50"
                    >
                      {friendsLoading ? '...' : t.friend_cancelRequest}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleSendFriendRequest(searchedUserResult)}
                      disabled={friendsLoading}
                      className="shrink-0 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider rounded-xl transition cursor-pointer active:scale-95 shadow-md disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {friendsLoading ? '...' : sentRequestStatus === 'rejected' ? t.friend_resendInvite : t.friend_sendRequest}
                    </button>
                  )}
                </div>
              )}

              {/* FRIENDS DIRECTORY GRID */}
              <div className="bg-slate-950/85 backdrop-blur-xl rounded-3xl border border-slate-900 p-5 sm:p-7 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-slate-850 pb-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-200">
                      {formatStr(t.friend_connectedFriends, { count: friends.length })}
                    </h3>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      {formatStr(t.friend_onlineCount, { count: friends.filter(f => f.lastActive && (Date.now() - f.lastActive < 120000)).length })}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setIsDeleteMode(!isDeleteMode)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                        isDeleteMode 
                          ? 'bg-rose-500/20 border-rose-500/50 text-rose-400 hover:bg-rose-500/30'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {isDeleteMode ? t.common_done : t.friend_manageList}
                    </button>
                    <button 
                      onClick={handleRefreshFriends} 
                      disabled={friendsLoading} 
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition active:scale-95"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${friendsLoading ? 'animate-spin' : ''}`} /> {t.common_refresh}
                    </button>
                  </div>
                </div>

                {friends.length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-slate-850 rounded-2xl bg-slate-950/40 space-y-2">
                    <Users className="w-10 h-10 text-slate-600 mx-auto" />
                    <h4 className="text-sm font-black text-slate-400 uppercase">{t.friend_listEmpty}</h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      {t.friend_emptyHint}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {friends.map((friendItem, idx) => {
                      const badgeInfo = getActivePlayerBadge(friendItem.gamesPlayed || 0, friendItem.selectedBadgeKey);
                      const isOnline = friendItem.lastActive ? (Date.now() - friendItem.lastActive < 120000) : false;
                      
                      let statusLabel = t.friend_offline;
                      if (friendItem.isPlaying) {
                        statusLabel = t.friend_inBattle;
                      } else if (isOnline) {
                        statusLabel = t.friend_online;
                      }
                      const statusColor = friendItem.isPlaying 
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                        : (isOnline ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-slate-800/80 text-slate-400 border-slate-700');

                      const isFav = userProfile?.favoriteFriends?.includes(friendItem.uid) || false;

                      return (
                        <div 
                          key={`friend-card-${idx}`}
                          className="p-4 bg-slate-900/80 border border-slate-800 hover:border-indigo-500/40 rounded-2xl flex flex-col justify-between gap-3 shadow-lg transition-all hover:scale-[1.01]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div 
                              onClick={() => handleOpenUserProfilePopup(friendItem)}
                              className="flex items-center gap-3 min-w-0 cursor-pointer group flex-1"
                              title={t.friend_viewProfile}
                            >
                              <div className="relative">
                                <div className="w-11 h-11 rounded-2xl bg-slate-800 border border-slate-750 flex items-center justify-center text-sm font-black text-indigo-300 overflow-hidden shrink-0 group-hover:border-indigo-400 transition">
                                  {friendItem.photoURL ? (
                                    <img loading="lazy" src={friendItem.photoURL} alt={t.common_profile} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                  ) : (
                                    (friendItem.username || 'F').charAt(0).toUpperCase()
                                  )}
                                </div>
                                <span className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-slate-900 ${isOnline ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                              </div>

                              <div className="min-w-0">
                                <div className="font-extrabold text-white text-xs capitalize truncate group-hover:text-indigo-300 transition flex items-center gap-1.5">
                                  <span className="truncate">{friendItem.username || t.common_friend}</span>
                                  {(() => {
                                    const lvl = getPlayerLevel(friendItem.exp || 0).level;
                                    return (
                                      <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-indigo-600 border border-indigo-500/40 text-white shrink-0">
                                        {formatStr(t.common_levelShort, { level: lvl })}
                                      </span>
                                    );
                                  })()}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[10px] text-amber-400 font-mono font-bold flex items-center gap-1">
                                    <NjMoneyIcon className="w-3 h-3" /> {formatCoins(friendItem.coins ?? 500)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${statusColor} uppercase`}>
                                {statusLabel}
                              </span>
                              <button
                                onClick={async () => {
                                  if (userProfile?.uid) {
                                    await toggleFavoriteFriend(userProfile.uid, friendItem.uid, !isFav);
                                  }
                                }}
                                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer transition"
                                title={isFav ? t.friend_removeFavorite : t.friend_markFavorite}
                              >
                                <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-yellow-400 text-yellow-400' : 'text-slate-400'}`} />
                              </button>
                            </div>
                          </div>

                          {/* Action Footer */}
                          <div className="flex items-center gap-2 pt-2 border-t border-slate-800/60">
                            <button
                              onClick={() => {
                                resumeAudioContext();
                                playMenuClickSound();
                                handleChallengeFriend(friendItem);
                              }}
                              disabled={friendsLoading}
                              className="flex-1 py-2 btn-accent font-black text-[10px] uppercase tracking-wider rounded-xl transition cursor-pointer active:scale-95 shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              <Swords className="w-3.5 h-3.5 text-white" /> {t.friend_challenge}
                            </button>

                            {isDeleteMode && (
                              <button 
                                onClick={() => {
                                  if (window.confirm(formatStr(t.confirm_removeFriend, { name: friendItem.username }))) {
                                    handleRemoveFriend(friendItem);
                                  }
                                }} 
                                className="px-3 py-2 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/20 rounded-xl text-[10px] font-black uppercase transition cursor-pointer"
                                title={t.friend_removeFriend}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {currentTab === 'login' && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="w-full max-w-md mx-auto relative z-10 select-none">
              <div className="bg-slate-950/85 backdrop-blur-xl rounded-3xl border border-slate-900 p-6 sm:p-8 shadow-2xl space-y-6">
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto mb-3 flex items-center justify-center">
                    <img src="/njplay.png" alt={t.common_njPlayLogo} className="w-full h-full object-contain drop-shadow-md" />
                  </div>
                  <h3 className="text-xl font-black tracking-widest uppercase text-white font-display">{t.auth_title}</h3>
                  <p className="text-[11px] text-slate-400 mt-1.5 max-w-[280px] mx-auto leading-relaxed">{t.auth_loginDesc}</p>
                </div>

                

                
                                {/* Big Prominent Top Mode Toggle Buttons (Sign In / Sign Up) */}
                <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-900/90 border border-slate-800 rounded-2xl mb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegistering(false);
                      setAuthError(null);
                    }}
                    className={`py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition cursor-pointer flex items-center justify-center gap-2 ${
                      !isRegistering
                        ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/30'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <LogIn className="w-4 h-4" />
                    {t.signIn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegistering(true);
                      setAuthError(null);
                    }}
                    className={`py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition cursor-pointer flex items-center justify-center gap-2 ${
                      isRegistering
                        ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/30'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <UserPlus className="w-4 h-4" />
                    {t.auth_signUp}
                  </button>
                </div>

                <form onSubmit={handleUsernameAuth} className="flex flex-col gap-3">
                  {authError && (
                    <div className="p-2.5 text-xs bg-red-950/40 border border-red-900 text-red-400 rounded-xl text-center font-bold">
                      {authError}
                    </div>
                  )}

                  <input
                    type="text"
                    placeholder={t.auth_usernameId}
                    value={userName}
                    onChange={(e) => setUserName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').substring(0, 15))}
                    className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition font-medium"
                    autoComplete="username"
                    required
                  />
                  {isRegistering && (
                    <p className="text-[10px] text-slate-500 -mt-1 px-1">{t.auth_usernameHint}</p>
                  )}

                  {isRegistering && (
                    <input
                      type={showAuthPassword ? "text" : "password"}
                      placeholder={t.auth_confirmPassword}
                      value={authPasswordConfirm}
                      onChange={(e) => setAuthPasswordConfirm(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition font-medium"
                      autoComplete="new-password"
                      required
                    />
                  )}

                  {isRegistering && userName.trim().toLowerCase() === 'admin' && (
                    <input
                      type={showAuthPassword ? "text" : "password"}
                      placeholder={t.auth_adminPassword}
                      value={authAdminPassword}
                      onChange={(e) => setAuthAdminPassword(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-amber-800 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition font-medium"
                      autoComplete="off"
                      required
                    />
                  )}

                  <div className="relative">
                    <input
                      type={showAuthPassword ? "text" : "password"}
                      placeholder={t.auth_password}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      minLength={8}
                      autoComplete={isRegistering ? "new-password" : "current-password"}
                      className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition font-medium"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowAuthPassword(!showAuthPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300 transition-colors p-1"
                    >
                      {showAuthPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3.5 btn-accent rounded-xl font-black text-sm uppercase tracking-widest transition cursor-pointer shadow-lg active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {authLoading ? (
                      <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : isRegistering ? (
                      t.auth_createAccount
                    ) : (
                      t.signIn
                    )}
                  </button>
                </form>

              </div>
            </motion.div>
          )}

          {currentTab === 'profile' && userProfile && (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="w-full max-w-2xl mx-auto relative z-10 select-none font-sans">
              <div className="bg-slate-950/85 backdrop-blur-xl rounded-3xl border border-slate-900 p-6 shadow-2xl space-y-6">
                <div className="border-b border-slate-900 pb-4">
                  <h3 className="text-sm font-black uppercase tracking-widest text-indigo-400 border-l-4 border-indigo-500 pl-2 font-display flex items-center gap-2">
                    <User className="w-4 h-4 shrink-0" /> {t.profile_controlTitle}
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-1 uppercase font-semibold">{t.profile_controlDesc}</p>
                </div>

                {(() => {
                  const badgeInfo = getActivePlayerBadge(userProfile?.gamesPlayed ?? 0, userProfile?.selectedBadgeKey);
                  const levelInfo = getPlayerLevel(userProfile?.exp ?? 0);
                  const formattedJoinDate = userProfile?.createdAt && typeof userProfile.createdAt.toDate === 'function'
                    ? userProfile.createdAt.toDate().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
                    : (userProfile?.createdAt ? new Date(userProfile.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : t.profile_recentlyJoined);

                  return (
                    <div className="space-y-6">
                      {editProfileError && (
                        <div className="p-2.5 text-xs bg-red-950/40 border border-red-900 text-red-400 rounded-xl text-center font-bold">
                          {editProfileError}
                        </div>
                      )}

                      {editProfileSuccess && (
                        <div className="p-2.5 text-xs bg-green-950/45 border border-green-900 text-green-300 rounded-xl text-center font-bold">
                          {editProfileSuccess}
                        </div>
                      )}

                      {/* Premium Profile Card */}
                      <div className="bg-slate-900/50 border border-slate-850 p-5 rounded-2xl space-y-4 shadow-inner">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 border border-indigo-500/35 flex flex-col items-center justify-center text-indigo-400 shrink-0 font-display relative shadow-sm overflow-hidden">
                            {userProfile?.photoURL ? (
                              <img loading="lazy" src={userProfile.photoURL} alt={t.common_profile} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <span className="text-2xl font-black">
                                {((userProfile?.username || 'P').charAt(0)).toUpperCase()}
                              </span>
                            )}
                            <img
                              src={badgeInfo.icon}
                              alt={badgeDisplayLabel(badgeInfo.label, t)}
                              className="absolute -bottom-1 -right-1 w-5 h-5 object-contain"
                              title={badgeDisplayLabel(badgeInfo.label, t)}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-base font-black truncate text-indigo-100 capitalize font-display leading-tight">
                                {userProfile?.username}
                              </h4>
                              <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 ${badgeInfo.colorClass} flex items-center gap-1`}>
                                <img src={badgeInfo.icon} alt={badgeDisplayLabel(badgeInfo.label, t)} className="w-3.5 h-3.5 object-contain" />
                                {badgeDisplayLabel(badgeInfo.label, t)}
                              </span>
                            </div>

                            <p className="text-[10px] text-slate-400 mt-1 font-bold">
                              {t.profile_joined} <span className="text-indigo-300 font-mono font-medium">{formattedJoinDate}</span>
                            </p>

                            <div className="flex flex-wrap gap-1 mt-1">
                              {userProfile?.gender && (
                                <span className="text-[9px] font-extrabold tracking-wider bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded-md capitalize">
                                  {userProfile.gender === 'male' ? t.profile_male : userProfile.gender === 'female' ? t.profile_female : t.profile_other}
                                </span>
                              )}
                              {userProfile?.countryFlag && (
                                <span className="text-[9px] font-extrabold tracking-wider bg-slate-800 border border-slate-750 text-indigo-200 px-1.5 py-0.5 rounded-md inline-flex items-center gap-1" title={userProfile?.countryName}>
                                  <FlagIcon code={userProfile.countryFlag} className="w-3.5 h-2.5 object-cover rounded-[2px]" /> {userProfile.countryName}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {userProfile?.bio && (
                          <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-900">
                            <span className="text-[8px] font-black uppercase text-slate-550 tracking-wider block mb-0.5">{t.profile_bio}</span>
                            <p className="text-xs text-slate-300 italic font-medium leading-relaxed break-words">
                              "{userProfile.bio}"
                            </p>
                          </div>
                        )}

                        {/* Stats grid */}
                        <div className="grid grid-cols-3 gap-3 text-center pt-2 border-t border-slate-850/40">
                          <div className="p-2 bg-slate-950/40 rounded-xl border border-slate-900">
                            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wide block">{t.common_matches}</span>
                            <span className="text-sm font-black text-slate-100 mt-0.5 block">{userProfile?.gamesPlayed ?? 0}</span>
                          </div>
                          <div className="p-2 bg-slate-950/40 rounded-xl border border-slate-900">
                            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wide block">{t.common_wins}</span>
                            <span className="text-sm font-black text-emerald-400 mt-0.5 block">{userProfile?.wins ?? 0}</span>
                          </div>
                          <div className="p-2 bg-slate-950/40 rounded-xl border border-slate-900">
                            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wide block">{t.lobby_winRate}</span>
                            <span className="text-sm font-black text-indigo-350 mt-0.5 block">
                              {userProfile?.gamesPlayed ? Math.round((userProfile.wins ?? 0) / userProfile.gamesPlayed * 100) : 0}%
                            </span>
                          </div>
                        </div>

                        {/* Level & EXP indicator */}
                        <div className="space-y-1.5 pt-1 mb-4">
                          <div className="flex justify-between items-center text-[10px] font-bold">
                            {(() => {
                              const lvlStyle = getLevelStyle(levelInfo.level);
                              return (
                                <span className={`font-black uppercase ${lvlStyle.textClass} ${lvlStyle.glowClass || ''}`}>{levelInfo.level}</span>
                              );
                            })()}
                            <span className="text-slate-400 font-mono">{levelInfo.currentExp} / {levelInfo.nextLevelExp} EXP</span>
                          </div>
                          <div className="w-full bg-slate-950 rounded-full h-2.5 border border-slate-900 overflow-hidden relative shadow-inner">
                            <div 
                              className="bg-gradient-to-r from-indigo-500 to-indigo-600 h-full rounded-full transition-all duration-500" 
                              style={{ width: `${levelInfo.percent}%` }}
                            />
                          </div>

                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={handleTriggerLevelUpPreview}
                              className="px-2.5 py-1 bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-amber-500/20 hover:from-amber-500/30 hover:to-yellow-500/30 border border-amber-500/40 text-amber-300 rounded-lg text-[9px] font-extrabold uppercase tracking-wider flex items-center gap-1 transition cursor-pointer shadow-sm active:scale-95"
                            >
                              <Sparkles className="w-3 h-3 text-yellow-400 animate-pulse" />
                              <span>{t.profile_testLevelUp}</span>
                            </button>
                          </div>
                        </div>


                      </div>

                      {/* Interactive Public Badge Selector checklist */}
                      <div className="bg-slate-900/50 border border-slate-850 p-5 rounded-2xl space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider flex items-center gap-1.5">
                            <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" /> {t.profile_selectBadge}
                          </span>
                          <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                            {t.profile_tapToEquip}
                          </span>
                        </div>
                        
                        <div className="flex flex-wrap gap-3 justify-center py-3 px-2 rounded-2xl bg-slate-950/60 border border-slate-900">
                          {ALL_BADGES_LIST.filter(badge => (userProfile?.gamesPlayed ?? 0) >= badge.gamesRequired).map((badge) => {
                            const isSelected = userProfile?.selectedBadgeKey === badge.key || (!userProfile?.selectedBadgeKey && badge.key === 'rookie');
                            
                            return (
                              <button
                                key={`equip-tab-${badge.key}`}
                                type="button"
                                onClick={async () => {
                                  if (!currentUser) return;
                                  try {
                                    playMenuClickSound();
                                    await updateUserSettings(currentUser.uid, { selectedBadgeKey: badge.key });
                                    setUserProfile({
                                      ...userProfile,
                                      selectedBadgeKey: badge.key
                                    });
                                  } catch (err) {
                                    console.error("Error setting badge", err);
                                  }
                                }}
                                className={`p-2 rounded-xl border relative transition-all duration-300 active:scale-95 cursor-pointer ${
                                  isSelected
                                    ? 'bg-indigo-950/45 border-indigo-500 shadow-[0_0_12px_rgba(99,102,241,0.25)] ring-1 ring-indigo-500/20'
                                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                                }`}
                              >
                                <BadgeSvg 
                                  badgeKey={badge.key} 
                                  size={36} 
                                  isUnlocked={true} 
                                  isSelected={isSelected} 
                                />

                                {/* Selected indicator upside (top-right check icon) */}
                                {isSelected && (
                                  <div className="absolute -top-1.5 -right-1.5 bg-indigo-500 text-white rounded-full p-0.5 border border-slate-900 shadow-md">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-2.5 w-2.5" viewBox="0 0 20 20" fill="currentColor">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Edit Profile Form fields */}
                      <form onSubmit={handleUpdateProfileSubmit} className="space-y-4 pt-2">
                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">{t.profile_editHandleId}</label>
                          <input
                            type="text"
                            required
                            value={editUsernameInput}
                            onChange={(e) => setEditUsernameInput(e.target.value)}
                            className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-extrabold uppercase placeholder:normal-case mt-0.5"
                            maxLength={15}
                            placeholder="naufal_01"
                          />
                          <p className="text-[9px] text-slate-500 mt-1 pl-1 leading-normal">
                            {t.lobbyProfile_usernameHint}
                          </p>
                        </div>

                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">{t.profile_photoAvatar}</label>
                          <div className="space-y-2 mb-3">
                            <input
                              type="url"
                              value={editPhotoURL}
                              onChange={(e) => setEditPhotoURL(e.target.value)}
                              placeholder={t.profile_pasteImageLink}
                              className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono mt-0.5"
                            />
                            <p className="text-[9px] text-slate-500 pl-1">
                              {t.profile_avatarTip}
                            </p>
                          </div>

                          <div className="bg-slate-950/45 p-3.5 border border-slate-850 rounded-2xl">
                            <span className="text-[8.5px] uppercase font-black text-slate-500 tracking-wider block mb-2">{t.profile_selectAvatar}</span>
                            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                              {[
                                "Lucky", "King", "Queen", "Knight",
                                "Buster", "Sparky", "Gearbox", "Wired",
                                "Sophia", "Jack", "Mia", "Leo"
                              ].map((seed, sIdx) => {
                                const style = sIdx < 4 ? 'pixel-art' : sIdx < 8 ? 'bottts' : 'avataaars';
                                const avatarUrl = `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}`;
                                const isSelected = editPhotoURL === avatarUrl;
                                return (
                                  <button
                                    key={`avatar-choice-inline-${seed}`}
                                    type="button"
                                    onClick={() => {
                                      playMenuClickSound();
                                      setEditPhotoURL(avatarUrl);
                                    }}
                                    className={`w-11 h-11 rounded-xl overflow-hidden bg-slate-900 border-2 transition-all active:scale-95 cursor-pointer flex items-center justify-center ${
                                      isSelected 
                                        ? 'border-indigo-500 bg-indigo-950/30 ring-2 ring-indigo-500/20' 
                                        : 'border-slate-800 hover:border-slate-700'
                                    }`}
                                  >
                                    <img src={avatarUrl} alt={seed} className="w-8 h-8 object-contain" />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">{t.profile_selectGender}</label>
                          <div className="grid grid-cols-3 gap-2">
                            {(['male', 'female', 'other'] as const).map((g) => {
                              const active = editGender === g;
                              return (
                                <button
                                  key={`g-${g}`}
                                  type="button"
                                  onClick={() => setEditGender(g)}
                                  className={`py-2.5 text-[11px] font-extrabold uppercase rounded-xl border transition cursor-pointer text-center outline-none ${
                                    active
                                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20 font-black'
                                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                    }`}
                                >
                                  {g === 'male' ? t.profile_male : g === 'female' ? t.profile_female : t.profile_other}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">{t.profile_selectLocation}</label>
                          <div className="relative">
                            <select
                              value={editCountryName ? `${editCountryName}|${editCountryFlag}` : ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val) {
                                  const [name, flag] = val.split('|');
                                  setEditCountryName(name);
                                  setEditCountryFlag(flag);
                                } else {
                                  setEditCountryName("");
                                  setEditCountryFlag("");
                                }
                              }}
                              className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-extrabold cursor-pointer appearance-none"
                            >
                              <option value="">{t.profile_noLocation}</option>
                              {COUNTRIES_LIST.map((country) => (
                                <option key={country.code} value={`${country.name}|${country.flag}`}>
                                  {country.name}
                                </option>
                              ))}
                            </select>
                            <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400 text-[10px]">
                              ▼
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">{t.lobbyProfile_bioLabel}</label>
                          <textarea
                            value={editBio}
                            onChange={(e) => setEditBio(e.target.value)}
                            className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-semibold"
                            placeholder={t.lobbyProfile_bioPlaceholder}
                            maxLength={125}
                            rows={3}
                          />
                        </div>

                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">{t.lobbyProfile_currentPassword}</label>
                          <input
                            type="password"
                            value={editCurrentPasswordInput}
                            onChange={(e) => setEditCurrentPasswordInput(e.target.value)}
                            className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
                            placeholder={t.profile_currentPasswordHint}
                            autoComplete="current-password"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5 flex items-center justify-between">
                            <span>{t.lobbyProfile_changePassword}</span>
                          </label>
                          <div className="relative">
                            <input
                              type={showEditPasswordInput ? "text" : "password"}
                              value={editPasswordInput}
                              onChange={(e) => setEditPasswordInput(e.target.value)}
                              className="w-full px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
                              placeholder={t.profile_newPasswordHint}
                              minLength={8}
                            />
                            <button
                              type="button"
                              onClick={() => setShowEditPasswordInput(!showEditPasswordInput)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300 transition-colors p-1"
                            >
                              {showEditPasswordInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                          <p className="text-[9px] text-slate-500 mt-1 pl-1 leading-normal">
                            {t.profile_newPasswordHint2}
                          </p>
                        </div>

                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => setCurrentTab('table')}
                            className="w-1/3 py-3 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs font-extrabold uppercase transition cursor-pointer"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="submit"
                            disabled={editProfileLoading || !(editUsernameInput || '').trim()}
                            className="w-2/3 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-extrabold uppercase shadow transition flex items-center justify-center shrink-0 disabled:opacity-50 cursor-pointer"
                          >
                            {editProfileLoading ? t.common_saving : t.profile_updateProfile}
                          </button>
                        </div>
                      </form>
                    </div>
                  );
                })()}
              </div>
            </motion.div>
          )}

          {currentTab === 'table' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full max-w-[1750px] mx-auto px-1 sm:px-2 select-none relative z-10 space-y-6">
              
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-2xl bg-red-950/60 border border-red-500/30 text-xs text-red-300 font-bold flex items-center gap-2 shadow-xl"
                >
                  <Flame className="w-4 h-4 flex-shrink-0 text-red-500 animate-pulse" />
                  <span>{error}</span>
                </motion.div>
              )}

              {isGuest && (
                <div className="p-4 sm:p-5 bg-gradient-to-r from-indigo-950/60 via-purple-950/40 to-slate-900/60 border border-indigo-500/30 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 w-full shadow-2xl backdrop-blur-md">
                  <div className="flex items-center gap-3 text-center sm:text-left">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
                    </div>
                    <div className="space-y-0.5">
                      <h3 className="text-xs sm:text-sm font-black text-indigo-200 uppercase tracking-wider">
                        {t.lobby_signInUnlock}
                      </h3>
                      <p className="text-[11px] text-slate-400 leading-normal">
                        {formatStr(t.lobby_signInUnlockDesc, { n: GAME_COUNT })}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setAuthError(null);
                      setCurrentTab('login');
                    }}
                    className="px-5 py-2.5 btn-accent font-black text-xs uppercase tracking-wider rounded-xl shadow-lg cursor-pointer transition flex items-center gap-2 shrink-0 hover:scale-105 active:scale-95"
                  >
                    <LogIn className="w-4 h-4" /> {t.auth_signInRegister}
                  </button>
                </div>
              )}

              {/* MODERN HERO & ESPORTS STREAK RIBBON */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950/95 via-slate-900/90 to-indigo-950/60 border border-slate-800/90 backdrop-blur-2xl p-5 sm:p-7 shadow-[0_20px_50px_rgba(0,0,0,0.7)] space-y-6">
                <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 blur-[130px] rounded-full pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-500/10 blur-[130px] rounded-full pointer-events-none" />

                <div className="flex flex-col lg:flex-row items-center justify-between gap-6 relative z-10">
                  {/* Left Hero Heading */}
                  <div className="space-y-1.5 text-center lg:text-left">
                    <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/30 px-3.5 py-1 rounded-full text-indigo-400 text-[10px] font-black tracking-widest uppercase shadow-sm">
                      {formatStr(t.lobby_heroBadge, { n: GAME_COUNT })}
                    </div>
                    <h1 className="text-2xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-100 via-slate-200 to-indigo-300 uppercase tracking-tight font-display drop-shadow-md">
                      {actionType === 'create' ? gameName(t, gameType) : t.lobby_heroTitle}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-400 max-w-xl leading-relaxed font-medium">
                      {actionType === 'create' ? (getGameDetails(t)[gameType]?.overview ?? t.lobby_heroDesc) : t.lobby_heroDesc}
                    </p>
                  </div>

                  {/* Right Actions: Join by code (toggles back to the game grid) */}
                  <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto shrink-0">
                    <div className={`${actionType === 'create' ? 'hidden' : 'flex'} bg-slate-950/90 p-1.5 border border-slate-800 rounded-2xl gap-1.5 w-full sm:w-auto shadow-inner`}>
                      <button
                        type="button"
                        onClick={() => handleLobbyModeChange(lobbyMode === 'join' ? 'host' : 'join')}
                        className={`flex-1 sm:flex-none px-6 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-2 cursor-pointer ${
                          lobbyMode === 'join'
                            ? 'btn-accent shadow-lg border border-white/20'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                        }`}
                      >
                        {t.lobby_joinCode}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 7-DAY LOGIN BONUS TRACK RIBBON */}
                {lobbyMode === 'host' && actionType === 'menu' && !isGuest && (
                  <div className="pt-4 border-t border-slate-800/80">
                    <div className="bg-slate-950/70 border border-amber-500/25 rounded-2xl p-3 sm:p-4 relative overflow-hidden">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-500 flex items-center justify-center shadow-md shadow-amber-500/20">
                            <Gift className="w-4 h-4 text-white" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider font-display">
                                {t.loginBonus_title}
                              </span>
                              {loginBonus && (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                  {formatStr(t.loginBonus_days, { days: loginBonus.consecutiveDays })}
                                </span>
                              )}
                              {loginBonus && loginBonus.coins > 0 && (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                  {formatStr(t.loginBonus_claimedToday, { coins: loginBonus.coins.toLocaleString('en-US') })}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 font-medium block">
                              {t.loginBonus_hint}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            resumeAudioContext();
                            playMenuClickSound();
                            setShowDailySpin(true);
                          }}
                          className={`relative px-3 py-1.5 btn-accent font-black text-[10px] uppercase tracking-wider rounded-xl shadow-md cursor-pointer active:scale-95 transition flex items-center gap-1.5 shrink-0 ${
                            spinReady ? 'nj-spin-ready' : 'opacity-60 saturate-50'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5 fill-current" /> {t.spin_freeSpin}
                          {spinReady && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-slate-950" />
                          )}
                        </button>
                      </div>

                      {/* 7 Day Login Bonus Grid */}
                      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                        {(loginBonus?.rewards ?? [100, 200, 300, 500, 700, 1000, 2000]).map((reward, i) => {
                          const day = i + 1;
                          const cycleDay = loginBonus?.cycleDay ?? 0;
                          const isDone = cycleDay > day;
                          const isToday = cycleDay === day;
                          const DayIcon = day === 7 ? Crown : day >= 5 ? Gem : day >= 3 ? Gift : Coins;
                          return (
                            <div
                              key={`login-bonus-day-${day}`}
                              className={`p-1.5 sm:p-2.5 rounded-xl border flex flex-col items-center justify-between text-center transition-all duration-300 ${
                                isToday
                                  ? 'bg-gradient-to-b from-amber-500/25 to-yellow-500/10 border-amber-400 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                                  : isDone
                                  ? 'bg-gradient-to-b from-amber-500/15 to-yellow-500/5 border-amber-500/50 text-amber-300'
                                  : 'bg-slate-900/40 border-slate-800 text-slate-500 opacity-60'
                              }`}
                            >
                              <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider block">
                                {formatStr(t.loginBonus_day, { day })}
                              </span>
                              {isDone || isToday ? (
                                <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 my-0.5 text-emerald-400" />
                              ) : (
                                <DayIcon className="w-4 h-4 sm:w-5 sm:h-5 my-0.5" />
                              )}
                              <span className="text-[9px] sm:text-[10px] font-mono font-black text-amber-400">
                                {reward >= 1000 ? `${reward / 1000}K` : reward}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Season reward banner: shown while last season's
                    reward is unclaimed, then as a claimed note. */}
                {lobbyMode === 'host' && actionType === 'menu' && !isGuest && seasonInfo && (seasonInfo.unclaimedTotal > 0 || seasonClaimedCoins > 0) && (
                  <div className="pt-4 border-t border-slate-800/80">
                    <div className="bg-slate-950/70 border border-amber-500/40 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-500 flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
                          <Trophy className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-xs sm:text-sm font-black text-white">
                          {seasonInfo.unclaimedTotal > 0
                            ? formatStr(t.season_rewardReady, { coins: seasonInfo.unclaimedTotal.toLocaleString('en-US') })
                            : formatStr(t.season_claimed, { coins: seasonClaimedCoins.toLocaleString('en-US') })}
                        </span>
                      </div>
                      {seasonInfo.unclaimedTotal > 0 && (
                        <button
                          type="button"
                          onClick={handleClaimSeasonReward}
                          disabled={seasonClaiming}
                          className="px-4 py-2 btn-accent font-black text-[11px] uppercase tracking-wider rounded-xl shadow-md cursor-pointer active:scale-95 transition disabled:opacity-50 shrink-0"
                        >
                          {t.season_claim}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Search Bar (Only shown when browsing game grid in host mode) */}
                {lobbyMode === 'host' && actionType === 'menu' && (
                  <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col md:flex-row items-center justify-end gap-4">
                    {/* Live Search Input */}
                    <div className="relative w-full md:w-72">
                      <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-500" />
                      <input
                        type="text"
                        placeholder={t.game_searchPlaceholder}
                        value={gameSearchQuery}
                        onChange={(e) => setGameSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-8 py-2 bg-slate-900/90 border border-slate-750 focus:border-indigo-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition"
                      />
                      {gameSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setGameSearchQuery('')}
                          className="absolute right-2.5 top-2.5 text-slate-500 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {lobbyMode === 'join' ? (
                /* Directly render the Join Room Form - No need for Game Grid or back button */
                <div className="max-w-2xl mx-auto animate-fade-in space-y-6">
                  <div className="bg-slate-950/80 border border-slate-800/80 backdrop-blur-2xl rounded-[2.5rem] p-6 sm:p-10 shadow-2xl relative overflow-hidden space-y-8">
                    {/* Glowing effect inside setting panel */}
                    <div className="absolute -top-40 -left-40 w-80 h-80 bg-blue-500/10 blur-[100px] rounded-full pointer-events-none" />

                    <div className="text-center pb-4 border-b border-slate-800/80">
                      <span className="text-[9px] font-black uppercase tracking-widest text-indigo-400 bg-indigo-950/60 border border-indigo-900/60 px-3 py-1 rounded-full">
                        {t.room_onlineBadge}
                      </span>
                      <h2 className="text-2xl font-black text-white uppercase tracking-wider font-display mt-2">
                        {t.room_enterCode}
                      </h2>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                        {t.room_enterCodeDesc}
                      </p>
                    </div>

                    <form onSubmit={handleJoin} className="space-y-6">
                      {!isGuest && (
                        <div className="bg-slate-900/70 p-3.5 rounded-2xl border border-slate-800 flex items-center justify-between">
                          <span className="text-xs text-slate-400 font-medium">{t.room_playingAs}</span>
                          <span className="text-sm font-bold text-indigo-300 flex items-center gap-1.5">
                            <UserCheck className="w-4 h-4" /> {userProfile?.username || t.common_player}
                          </span>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-2 tracking-wider">
                          {t.room_codeLabel}
                        </label>
                        <input
                          type="text"
                          required
                          placeholder={t.room_codeExample}
                          value={roomCode}
                          onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                          className="w-full px-4 py-4 bg-slate-900 border border-slate-750 rounded-2xl focus:bg-slate-950 outline-none transition-all font-black tracking-widest text-center text-xl text-emerald-400 placeholder:text-slate-500 placeholder:tracking-normal placeholder:text-sm uppercase font-mono shadow-inner"
                          maxLength={6}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading || checkingRoom || !(isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim()) || !(roomCode || '').trim()}
                        className="w-full py-4 btn-accent font-black rounded-2xl shadow-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all text-xs uppercase tracking-wider hover:scale-[1.01] active:scale-[0.99]"
                      >
                        {checkingRoom || isLoading ? t.room_verifying : t.room_claimJoin}
                      </button>
                    </form>
                  </div>
                </div>
              ) : actionType === 'menu' ? (
                <div className="space-y-6 animate-fade-in">
                  {/* Quick match panel: pick a game + match type and
                      the server finds opponents automatically.
                      Casual is free; ranked moves the rating. */}
                  <div className="bg-slate-950/80 border border-indigo-500/30 backdrop-blur-2xl rounded-[2rem] p-4 sm:p-5 shadow-2xl relative overflow-hidden">
                    <div className="absolute -top-24 -right-24 w-56 h-56 bg-indigo-500/10 blur-[80px] rounded-full pointer-events-none" />
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center gap-4">
                      <div className="min-w-0 lg:max-w-xs">
                        <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                          <Zap className="w-4 h-4 text-amber-400" /> {t.quickMatch_title}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-bold leading-snug mt-1">{t.quickMatch_desc}</p>
                        <p className="text-[11px] text-slate-500 font-bold leading-snug mt-1">
                          {matchMode === 'ranked' ? t.matchMode_rankedDesc : t.quickMatch_casualFree}
                        </p>
                        {matchMode === 'ranked' && userProfile && (() => {
                          const myRating = ratingForGame(userProfile.ratings, gameType);
                          const tier = getRatingTier(myRating);
                          return (
                            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300 mt-2">
                              <span>{t.rating_yourCurrent}（{gameName(t, gameType)}）</span>
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-black ${tier.chipClass}`}>
                                {ratingTierLabel(tier, t)}<span className="font-mono">{myRating}</span>
                              </span>
                            </div>
                          );
                        })()}
                        {matchMode === 'ranked' && seasonInfo && (
                          <p className="text-[11px] text-amber-300 font-bold mt-2">
                            {seasonLabel}
                            <span className="text-slate-400 font-medium">
                              {' · '}{formatStr(t.season_daysLeft, { days: seasonInfo.daysLeft })}
                            </span>
                          </p>
                        )}
                        {qmError && <p className="text-[11px] text-rose-400 font-bold mt-2">{qmError}</p>}
                      </div>
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-center">
                        <div className="space-y-2">
                          <select
                            value={gameType}
                            onChange={(e) => { playMenuClickSound(); setGameType(e.target.value as any); }}
                            className="w-full px-3.5 py-2.5 bg-slate-900/90 border border-slate-750 focus:border-indigo-500 rounded-xl text-xs font-bold text-white outline-none cursor-pointer"
                            aria-label={t.quickMatch_title}
                          >
                            {['ludo','snakes','bingo','chess','shogi','mahjong','checkers','quoridor','go','reversi','gomoku','connect4','xox','find','word','memory','dots','sos'].map((id) => (
                              <option key={id} value={id}>{gameName(t, id)}</option>
                            ))}
                          </select>
                          <div className="grid grid-cols-2 gap-2 bg-slate-950/90 p-1.5 rounded-2xl border border-slate-800" role="group" aria-label={t.matchMode_label}>
                            <button
                              type="button"
                              onClick={() => { playMenuClickSound(); setMatchMode('casual'); }}
                              className={`py-2.5 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${matchMode === 'casual' ? 'btn-accent shadow-md font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900/60'}`}
                            >
                              <span className="inline-flex items-center justify-center gap-1.5"><Coins className="w-4 h-4" /> {t.matchMode_casual}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { playMenuClickSound(); setMatchMode('ranked'); }}
                              className={`py-2.5 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${matchMode === 'ranked' ? 'btn-accent shadow-md font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900/60'}`}
                            >
                              <span className="inline-flex items-center justify-center gap-1.5"><Trophy className="w-4 h-4" /> {t.matchMode_ranked}</span>
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={startQuickMatch}
                          disabled={isGuest || qmSearching}
                          className="px-6 py-4 btn-accent font-black rounded-2xl shadow-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all text-xs uppercase tracking-wider hover:scale-[1.02] active:scale-[0.98] inline-flex items-center justify-center gap-2"
                        >
                          <Zap className="w-4 h-4" /> {t.quickMatch_search}
                        </button>
                      </div>
                    </div>
                  </div>
                  {/* Grid of Games */}
                  <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3 sm:gap-4 lg:gap-5 w-full">
                    {[
                      { id: 'ludo', label: gameName(t, 'ludo'), icon: Dices, players: '1-4P', desc: t.game_descLudo },
                      { id: 'snakes', label: gameName(t, 'snakes'), icon: Worm, players: '1-4P', desc: t.game_descSnakes },
                      { id: 'bingo', label: gameName(t, 'bingo'), icon: CircleDot, players: '1-4P', desc: t.game_descBingo },

                      { id: 'chess', label: gameName(t, 'chess'), icon: Crown, players: '1-2P', desc: t.game_descChess },
                      { id: 'shogi', label: gameName(t, 'shogi'), icon: ShogiPieceIcon, players: '1-2P', desc: t.game_descShogi },
                      { id: 'mahjong', label: gameName(t, 'mahjong'), icon: MahjongTileIcon, players: '1-4P', desc: t.game_descMahjong },
                      { id: 'checkers', label: gameName(t, 'checkers'), icon: Flag, players: '1-2P', desc: t.game_descCheckers },
                      { id: 'quoridor', label: gameName(t, 'quoridor'), icon: BrickWall, players: '1-2P', desc: t.game_descQuoridor },
                      { id: 'go', label: gameName(t, 'go'), icon: Circle, players: '1-2P', desc: t.game_descGo },
                      { id: 'reversi', label: gameName(t, 'reversi'), icon: Circle, players: '1-2P', desc: t.game_descReversi },
                      { id: 'gomoku', label: gameName(t, 'gomoku'), icon: Circle, players: '1-2P', desc: t.game_descGomoku },
                      { id: 'connect4', label: gameName(t, 'connect4'), icon: Circle, players: '1-2P', desc: t.game_descConnect4 },
                      { id: 'xox', label: gameName(t, 'xox'), icon: X, players: '1-2P', desc: t.game_descXox },

                      { id: 'find', label: gameName(t, 'find'), icon: Search, players: '1-4P', desc: t.game_descFind },
                      { id: 'word', label: gameName(t, 'word'), icon: Type, players: '1-4P', desc: t.game_descWord },
                      { id: 'memory', label: gameName(t, 'memory'), icon: Brain, players: '1-4P', desc: t.game_descMemory },
                      { id: 'dots', label: gameName(t, 'dots'), icon: Grid2x2, players: '1-4P', desc: t.game_descDots },
                      { id: 'sos', label: gameName(t, 'sos'), icon: Type, players: '1-4P', desc: t.game_descSos },
                    ]
                      .filter((b) => {
                        if (gameSearchQuery.trim()) {
                          const q = gameSearchQuery.toLowerCase();
                          return b.label.toLowerCase().includes(q) || b.desc.toLowerCase().includes(q);
                        }
                        return true;
                      })
                      .map((board) => (
                        <div key={board.id} className="flex flex-col items-center gap-2 w-full group select-none">
                          <div className="w-full aspect-square relative rounded-3xl overflow-hidden p-0.5 bg-gradient-to-br from-slate-800/80 via-slate-900/60 to-slate-950/80 group-hover:from-indigo-500 group-hover:via-purple-500 group-hover:to-pink-500 transition-all duration-300 shadow-lg group-hover:shadow-indigo-500/20 group-hover:-translate-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                resumeAudioContext();
                                playMenuClickSound();
                                setGameType(board.id as any);
                                setActionType('create');
                              }}
                              className="w-full h-full bg-slate-950/90 group-hover:bg-slate-950/70 rounded-[22px] transition-all duration-300 cursor-pointer relative active:scale-95 overflow-hidden flex items-center justify-center p-0"
                            >
                              <GameImage id={board.id} label={board.label} icon={board.icon} />
                              
                              {/* Overlay badges */}
                              <div className="absolute top-2 left-2 flex items-center gap-1 z-10 pointer-events-none">
                                <span className="text-[8px] font-black uppercase tracking-wider bg-slate-950/85 border border-slate-700/80 text-indigo-300 px-1.5 py-0.5 rounded-md shadow-md">
                                  {board.players}
                                </span>
                              </div>
                            </button>

                            {/* Game Info Trigger */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                resumeAudioContext();
                                playNotificationSound();
                                setInfoGameType(board.id as any);
                              }}
                              className="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-950/85 hover:bg-indigo-600 border border-white/10 hover:border-indigo-400 flex items-center justify-center text-slate-300 hover:text-white transition-all duration-200 cursor-pointer shadow-lg active:scale-90 opacity-80 group-hover:opacity-100 z-10"
                              title={formatStr(t.game_howToPlay, { game: board.label })}
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="w-full text-center px-0.5">
                            <span className="text-xs font-black uppercase tracking-wider text-slate-200 group-hover:text-white transition-colors block truncate drop-shadow-sm">
                              {board.label}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                /* Lobby Setting Screen - Beautiful Translucent Panel directly on background */
                <div className="max-w-3xl mx-auto animate-fade-in space-y-6">
                  {/* Back button to Games Grid */}
                  <button
                    type="button"
                    onClick={handleBackToMenu}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-800 hover:border-slate-700 bg-slate-900/60 text-xs font-bold text-slate-300 hover:text-white transition cursor-pointer hover:scale-105 active:scale-95 shadow-md"
                  >
                    <ArrowLeft className="w-4 h-4" /> {t.common_backToGames}
                  </button>

                  <div className="room-create-card bg-slate-950/90 border border-slate-800/90 rounded-[2.5rem] p-6 sm:p-10 relative overflow-hidden space-y-8">
                    {/* Glowing background ambient lights */}
                    <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-500/15 blur-[120px] rounded-full pointer-events-none" />
                    <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-amber-500/10 blur-[120px] rounded-full pointer-events-none" />

                    {/* Header Game Badge Card */}
                    <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
                      <div className="flex items-center gap-3.5">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 p-0.5 shadow-lg shadow-indigo-600/30 flex items-center justify-center shrink-0">
                          <div className="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center">
                            {(() => { const GameTypeIcon = gameTypeIcon(gameType); return <GameTypeIcon className="w-6 h-6 text-white" />; })()}
                          </div>
                        </div>
                        <div>
                          <span className="badge-solid text-[11px] font-black tracking-wider text-white bg-indigo-600 border border-indigo-500 px-3 py-1 rounded-full inline-block">
                            {formatStr(t.room_arenaSetup, { game: gameName(t, gameType) })}
                          </span>
                          <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wider font-display mt-1">
                            {t.room_setupTitle}
                          </h2>
                        </div>
                      </div>

                      {/* Turn Timer & Player Limit Info */}
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-400" /> {t.room_turnTimer}
                        </span>
                        <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-indigo-400" /> {t.room_playersRange}
                        </span>
                      </div>
                    </div>

                    {/* Conditional render of inner sub-forms */}
                    {actionType === 'create' && (
                      <form onSubmit={handleCreate} className="space-y-7 relative z-10">

                        {!isGuest && (
                          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-inner">
                            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">{t.room_hostPlayer}</span>
                            <span className="text-xs font-black text-white flex items-center gap-2 bg-indigo-600 border border-indigo-500/40 px-3 py-1 rounded-xl">
                              <UserCheck className="w-4 h-4 text-white" /> {userProfile?.username || t.common_player}
                            </span>
                          </div>
                        )}

                        {/* MATCH TYPE: casual (entry fee, rating fixed) vs ranked (rating moves, no fee, no bots) */}
                        <div className="space-y-2.5">
                          <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                            <Swords className="w-4 h-4 text-indigo-400" /> {t.matchMode_label}
                          </label>
                          <div className="grid grid-cols-2 gap-2 bg-slate-950/90 p-1.5 rounded-2xl border border-slate-800" role="group" aria-label={t.matchMode_label}>
                            <button
                              type="button"
                              onClick={() => { playMenuClickSound(); setMatchMode('casual'); }}
                              className={`py-2.5 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${matchMode === 'casual' ? 'btn-accent shadow-md font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900/60'}`}
                            >
                              <span className="inline-flex items-center justify-center gap-1.5"><Coins className="w-4 h-4" /> {t.matchMode_casual}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { playMenuClickSound(); setMatchMode('ranked'); }}
                              className={`py-2.5 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${matchMode === 'ranked' ? 'btn-accent shadow-md font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900/60'}`}
                            >
                              <span className="inline-flex items-center justify-center gap-1.5"><Trophy className="w-4 h-4" /> {t.matchMode_ranked}</span>
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-400 font-bold leading-snug">
                            {matchMode === 'ranked' ? t.matchMode_rankedDesc : t.matchMode_casualDesc}
                          </p>
                          {matchMode === 'ranked' && userProfile && (() => {
                            const played = typeof userProfile.ratings?.[gameType] === 'number';
                            const myRating = ratingForGame(userProfile.ratings, gameType);
                            const tier = getRatingTier(myRating);
                            return (
                              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300">
                                <span>{t.rating_yourCurrent}（{gameName(t, gameType)}）</span>
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-black ${tier.chipClass}`}>
                                  {ratingTierLabel(tier, t)}<span className="font-mono">{myRating}</span>
                                </span>
                                {!played && <span className="text-slate-500">{t.rating_unplayedInitial}</span>}
                              </div>
                            );
                          })()}
                        </div>

                        {/* STAKES & CHIPS SELECTOR (casual only — ranked has no entry fee) */}
                        {matchMode === 'casual' && (
                        <div className="space-y-3.5">
                          <div className="flex items-center justify-between">
                            <label className="block text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1.5"><Ticket className="w-4 h-4 text-amber-400" /> {t.room_selectStake}</span>
                            </label>
                            <span className="text-[10px] font-mono font-bold text-amber-400">
                              {formatStr(t.room_selectedStake, { amount: formatCoins(entryFeeType === 'preset' ? selectedEntryFee : (typeof customEntryFee === 'number' ? customEntryFee : 500)) })}
                            </span>
                          </div>

                          {/* Preset / Custom Tab Switcher */}
                          <div className="grid grid-cols-2 gap-2 bg-slate-950/90 p-1.5 rounded-2xl border border-slate-800">
                            <button
                              type="button"
                              onClick={() => { playMenuClickSound(); setEntryFeeType('preset'); }}
                              className={`py-2.5 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${
                                entryFeeType === 'preset'
                                  ? 'btn-accent shadow-md font-black'
                                  : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                              }`}
                            >
                              <span className="inline-flex items-center justify-center gap-1.5"><Dices className="w-4 h-4" /> {t.room_casinoChips}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { playMenuClickSound(); setEntryFeeType('custom'); }}
                              className={`py-2.5 rounded-xl text-xs uppercase font-black tracking-wider transition-all cursor-pointer ${
                                entryFeeType === 'custom'
                                  ? 'btn-accent shadow-md font-black'
                                  : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                              }`}
                            >
                              <span className="inline-flex items-center justify-center gap-1.5"><Pencil className="w-4 h-4" /> {t.room_customBet}</span>
                            </button>
                          </div>

                          {/* 3D Casino Chips Selection Grid */}
                          {entryFeeType === 'preset' ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                              {PRESET_ENTRY_FEES.map((fee, idx) => {
                                const isSelected = selectedEntryFee === fee;
                                const tierColor = idx === 0
                                  ? 'from-emerald-600 to-teal-800 border-emerald-400'
                                  : idx === 1
                                  ? 'from-amber-700 to-amber-900 border-amber-600'
                                  : idx <= 3
                                  ? 'from-yellow-600 to-amber-700 border-yellow-500'
                                  : idx <= 5
                                  ? 'from-emerald-600 to-teal-800 border-emerald-400'
                                  : idx <= 7
                                  ? 'from-rose-600 to-pink-800 border-rose-400'
                                  : 'from-purple-600 to-indigo-900 border-purple-400';

                                return (
                                  <button
                                    key={`fee-${fee}`}
                                    type="button"
                                    onClick={() => {
                                      resumeAudioContext();
                                      playMenuClickSound();
                                      setSelectedEntryFee(fee);
                                    }}
                                    className={`relative p-3 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-1 group active:scale-95 ${
                                      isSelected
                                        ? 'btn-accent border-white/20 shadow-md ring-2 ring-white/30 scale-[1.02]'
                                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-700 hover:bg-slate-800'
                                    }`}
                                  >
                                    <div className={`w-8 h-8 rounded-full bg-gradient-to-tr ${tierColor} border flex items-center justify-center shadow-md`}>
                                      <NjMoneyIcon className="w-4 h-4 text-white" />
                                    </div>
                                    <span className={`text-xs font-black font-mono tracking-wider ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                                      {formatCoins(fee)}
                                    </span>
                                    <span className="text-[8px] font-black uppercase tracking-widest text-slate-500 group-hover:text-slate-400">
                                      {fee === 0 ? t.room_tierFree : fee >= 1000000 ? t.room_tierHighRoller : fee >= 10000 ? t.room_tierProStake : t.room_tierStandard}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (() => {
                            const maxCoins = userProfile ? (userProfile.coins !== undefined ? userProfile.coins : 5000) : guestCoins;
                            return (
                              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
                                    <NjMoneyIcon className="w-5 h-5 text-amber-400" />
                                  </div>
                                  <input
                                    type="number"
                                    min={0}
                                    max={maxCoins}
                                    value={customEntryFee}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === '') {
                                        setCustomEntryFee('');
                                      } else {
                                        const parsed = parseInt(val);
                                        if (!isNaN(parsed)) {
                                          setCustomEntryFee(Math.min(maxCoins, parsed));
                                        }
                                      }
                                    }}
                                    onBlur={() => {
                                      if (customEntryFee !== '' && customEntryFee < 0) {
                                        setCustomEntryFee(0);
                                      }
                                    }}
                                    placeholder={t.room_betPlaceholder}
                                    className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:border-amber-500 outline-none transition-all font-black text-amber-400 text-sm font-mono"
                                  />
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                                    {formatStr(t.room_minMax, { min: 0, max: formatCoins(maxCoins) })}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => { playMenuClickSound(); setCustomEntryFee(0); }}
                                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-black text-slate-300 uppercase cursor-pointer"
                                    >
                                      {t.room_min}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => { playMenuClickSound(); setCustomEntryFee(Math.max(0, Math.floor(maxCoins / 2))); }}
                                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-black text-slate-300 uppercase cursor-pointer"
                                    >
                                      50%
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => { playMenuClickSound(); setCustomEntryFee(maxCoins); }}
                                      className="px-2.5 py-1 rounded-lg btn-accent border border-white/20 text-[10px] font-black uppercase cursor-pointer"
                                    >
                                      {t.room_max}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })()}

                          {/* Live Potential Prize HUD */}
                          <div className="prize-pool-card bg-gradient-to-r from-emerald-950/40 via-slate-900 to-indigo-950/40 border border-emerald-500/30 rounded-2xl p-3.5 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                                <Trophy className="w-3.5 h-3.5 text-amber-400" /> {t.room_prizePool}
                              </span>
                            </div>
                            <span className="text-xs sm:text-sm font-black font-mono text-emerald-400 flex items-center gap-1">
                              <NjMoneyIcon className="w-4 h-4 shrink-0" />
                              <span>
                                {formatCoins((entryFeeType === 'preset' ? selectedEntryFee : (typeof customEntryFee === 'number' ? customEntryFee : 500)) * 2)} NJ
                              </span>
                            </span>
                          </div>
                        </div>
                        )}

                        {/* Match Custom Rules */}
                        {gameType === 'ludo' && (
                          <div className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800/90 space-y-4 animate-fade-in">
                            <h3 className="text-xs uppercase tracking-wider font-black text-indigo-300 flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5"><SettingsIcon className="w-4 h-4 text-indigo-300" /> {t.room_ludoRules}</span>
                            </h3>
                            
                            <div className="flex flex-row items-center justify-between gap-3 pt-1">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs font-bold text-slate-200">{t.room_requireSix}</span>
                                <span className="text-[10px] text-slate-500">{t.room_requireSixDesc}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setRequireSixToOpen(!requireSixToOpen)}
                                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 focus:outline-none shrink-0 ${
                                  requireSixToOpen ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]' : 'bg-slate-700'
                                }`}
                              >
                                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${requireSixToOpen ? 'translate-x-6' : 'translate-x-0'}`} />
                              </button>
                            </div>

                            <div className="flex flex-row items-center justify-between gap-3">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs font-bold text-slate-200">{t.room_doubleToken}</span>
                                <span className="text-[10px] text-slate-500">{t.room_doubleTokenDesc}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setDoubleTokenSafeBlock(!doubleTokenSafeBlock)}
                                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 focus:outline-none shrink-0 ${
                                  doubleTokenSafeBlock ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]' : 'bg-slate-700'
                                }`}
                              >
                                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${doubleTokenSafeBlock ? 'translate-x-6' : 'translate-x-0'}`} />
                              </button>
                            </div>

                            <div className="flex flex-row items-center justify-between gap-3">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs font-bold text-slate-200">{t.requireKill}</span>
                                <span className="text-[10px] text-slate-500">{t.room_requireKillDesc}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setRequireKillToEnterHome(!requireKillToEnterHome)}
                                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 focus:outline-none shrink-0 ${
                                  requireKillToEnterHome ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]' : 'bg-slate-700'
                                }`}
                              >
                                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${requireKillToEnterHome ? 'translate-x-6' : 'translate-x-0'}`} />
                              </button>
                            </div>

                            <div className="flex flex-row items-center justify-between gap-3">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs font-bold text-slate-200">{t.oneCoinOutside}</span>
                                <span className="text-[10px] text-slate-500">{t.room_oneCoinDesc}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setOneCoinOutside(!oneCoinOutside)}
                                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 focus:outline-none shrink-0 ${
                                  oneCoinOutside ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]' : 'bg-slate-700'
                                }`}
                              >
                                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${oneCoinOutside ? 'translate-x-6' : 'translate-x-0'}`} />
                              </button>
                            </div>
                          </div>
                        )}

                        {gameType === 'snakes' && (
                          <div className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800/90 space-y-4 animate-fade-in">
                            <h3 className="text-xs uppercase tracking-wider font-black text-teal-300 flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5"><Worm className="w-4 h-4 text-teal-300" /> {t.room_snakesRules}</span>
                            </h3>
                            
                            <div className="flex flex-row items-center justify-between gap-3 pt-1">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs font-bold text-slate-200">{t.rollAfterSix}</span>
                                <span className="text-[10px] text-slate-500">{t.room_rollSixDesc}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSnakeRollAfterSix(!snakeRollAfterSix)}
                                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-300 focus:outline-none shrink-0 ${
                                  snakeRollAfterSix ? 'btn-accent shadow-md' : 'bg-slate-700'
                                }`}
                              >
                                <div className={`w-5 h-5 rounded-full bg-white transition-transform duration-300 ${snakeRollAfterSix ? 'translate-x-6' : 'translate-x-0'}`} />
                              </button>
                            </div>
                          </div>
                        )}

                        {gameType === 'go' && (
                          <div className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800/90 space-y-4 animate-fade-in">
                            <h3 className="text-xs uppercase tracking-wider font-black text-amber-300 flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5"><Circle className="w-4 h-4 text-amber-300" /> {t.room_goRules}</span>
                            </h3>

                            <div className="flex flex-row items-center justify-between gap-3 pt-1">
                              <span className="text-xs font-bold text-slate-200">{t.room_goBoardSize}</span>
                              <div className="flex gap-1" role="group" aria-label={t.room_goBoardSize}>
                                {([9, 19] as const).map((size) => (
                                  <button
                                    key={size}
                                    type="button"
                                    onClick={() => { playMenuClickSound(); setGoBoardSize(size); }}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer active:scale-95 ${
                                      goBoardSize === size
                                        ? 'btn-accent shadow-md'
                                        : 'bg-slate-800 text-slate-200 hover:text-white border border-slate-600'
                                    }`}
                                  >
                                    {size === 9 ? t.room_go9 : t.room_go19}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={isLoading || !(isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim())}
                          className="w-full py-4.5 btn-accent font-black rounded-2xl shadow-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99]"
                        >
                          <span className="inline-flex items-center gap-2">{isLoading ? t.room_booting : (<><Zap className="w-4 h-4" /> {t.room_createTable}</>)}</span>
                        </button>

                        {/* v1.4.5: bot difficulty for solo quick play — applies to every bot in the room */}
                        <div className="flex items-center justify-between gap-2 px-1">
                          <span className="text-xs font-black text-slate-200 flex items-center gap-1.5 uppercase tracking-wider">
                            <Bot className="w-4 h-4 text-indigo-300" /> {t.difficulty_label}
                          </span>
                          <div className="flex gap-1" role="group" aria-label={t.difficulty_label}>
                            {(['easy', 'normal', 'hard'] as BotDifficulty[]).map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => setSoloDifficulty(d)}
                                disabled={soloLoading || isLoading}
                                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 ${
                                  soloDifficulty === d
                                    ? 'btn-accent shadow-md'
                                    : 'bg-slate-800 text-slate-200 hover:text-white border border-slate-600'
                                }`}
                              >
                                {d === 'easy' ? t.difficulty_easy : d === 'normal' ? t.difficulty_normal : t.difficulty_hard}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* v1.4.0: solo quick play — free room, bots fill the seats, auto-start */}
                        <button
                          type="button"
                          onClick={handlePlaySolo}
                          disabled={soloLoading || isLoading || !(isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim())}
                          className="w-full py-4 rounded-2xl border border-indigo-500/40 bg-indigo-600/15 hover:bg-indigo-600/30 text-indigo-200 hover:text-white font-black text-sm uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99]"
                        >
                          <span className="inline-flex items-center gap-2">{soloLoading ? t.solo_starting : (<><Bot className="w-4 h-4" /> {t.solo_playAlone} · {t.solo_vsBot}</>)}</span>
                        </button>
                        <p className="text-center text-[10px] text-slate-500 font-bold">{t.solo_freeExpOnly}</p>
                      </form>
                    )}

                  </div>
                </div>
              )}
            </motion.div>
          )}


        </AnimatePresence>

      </main>

      {/* PREMIUM CYBER-DOCK NAVIGATION FOOTER (MOBILE ONLY - HIDDEN ON DESKTOP) */}
      {!isGuest && (
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 pb-safe bg-slate-950/95 border-t border-slate-800/80 shadow-[0_-5px_25px_rgba(0,0,0,0.8)] flex justify-center w-full rounded-none">
        <div className="w-full max-w-md mx-auto relative group rounded-none px-1 py-1">
          <div className="flex items-center w-full select-none justify-around relative z-20">
            {[
              { id: 'leaderboard', label: t.stats, img: '/footerimage/leaderboard.png' },
              { id: 'store', label: t.shop, img: '/footerimage/shop.png' },
              { id: 'table', label: t.play, img: '/footerimage/home.png', isCenter: true },
              { id: 'friends', label: t.friends, img: '/footerimage/friends.png' },
              { id: 'achievements', label: t.achievementsQuests, img: '/footerimage/task.png' },
            ].map((tab) => {
              const isActive = currentTab === tab.id || (tab.id === 'table' && currentTab === 'login' && !isGuest);
              const isCenter = tab.isCenter;

              if (isCenter) {
                return (
                  <motion.button
                    key={tab.id}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => {
                      resumeAudioContext();
                      playMenuClickSound();
                      setCurrentTab(tab.id as any);
                    }}
                    className="relative flex items-center justify-center cursor-pointer p-0.5 shrink-0"
                    title={tab.label}
                  >
                    {/* Stylish Circle Badge ONLY for Home / Play */}
                    <div className={`relative flex items-center justify-center w-[72px] h-[72px] rounded-full transition-all duration-300 border-2 ${
                      isActive
                        ? 'btn-accent border-white/20 shadow-lg ring-2 ring-white/30'
                        : 'bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 border-indigo-500/50 shadow-[0_0_14px_rgba(99,102,241,0.35)] hover:border-amber-400/80 hover:shadow-[0_0_18px_rgba(245,158,11,0.4)]'
                    }`}>
                      {/* Inner Circle Ring */}
                      <div className="absolute inset-1 rounded-full border border-white/25 pointer-events-none" />
                      <img 
                        src={tab.img} 
                        alt={tab.label} 
                        className={`w-[48px] h-[48px] object-contain transition-transform duration-300 ${
                          isActive ? 'scale-110 drop-shadow-[0_0_8px_rgba(255,255,255,0.9)]' : 'scale-100 opacity-90 hover:scale-105'
                        }`} 
                      />
                    </div>
                  </motion.button>
                );
              }

              return (
                <motion.button
                  key={tab.id}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    resumeAudioContext();
                    playMenuClickSound();
                    setCurrentTab(tab.id as any);
                  }}
                  className={`flex items-center justify-center w-[64px] h-[64px] rounded-2xl transition-all duration-300 relative cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-indigo-500/20 border border-indigo-500/40 shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                      : 'bg-transparent hover:bg-white/[0.05] border border-transparent'
                  }`}
                  title={tab.label}
                >
                  <img 
                    src={tab.img} 
                    alt={tab.label} 
                    className={`w-[56px] h-[56px] object-contain transition-transform duration-300 ${
                      isActive
                        ? 'scale-110 drop-shadow-[0_0_10px_rgba(168,85,247,0.8)] opacity-100'
                        : 'scale-100 opacity-85 hover:opacity-100'
                    }`} 
                  />
                  {tab.id === 'achievements' && renderQuestNavBadge('top-0.5 right-0.5')}
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
      )}

      {/* GAME INFO MODAL (POP-UP) */}
      {infoGameType && (
        <GameInfoModal gameType={infoGameType} onClose={() => setInfoGameType(null)} />
      )}

      {/* NOTIFICATIONS MODAL (POP-UP) */}
      <AnimatePresence>
        {showNotificationsDropdown && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl overflow-hidden text-white"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    {t.inboxNotifications}
                  </h3>
                  {notifications.filter(n => !n.isRead).length > 0 && (
                    <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                      {formatStr(t.notif_newCount, { count: notifications.filter(n => !n.isRead).length })}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllNotifications}
                      className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider bg-rose-500/10 border border-rose-500/30 text-rose-400 hover:bg-rose-500/20 rounded-xl transition-all duration-200 cursor-pointer flex items-center gap-1 shadow-sm active:scale-95 select-none"
                      title={t.notif_clearAllTitle}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{t.notif_clearAll}</span>
                    </button>
                  )}
                  <button
                    onClick={() => setShowNotificationsDropdown(false)}
                    className="p-1.5 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition cursor-pointer select-none"
                    title={t.common_closeModal}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Status messages for actions inside modal */}
              {friendSuccess && (
                <div className="mb-4 p-3 bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 rounded-2xl text-[10px] font-bold text-center leading-normal animate-pulse">
                  {friendSuccess}
                </div>
              )}
              {friendError && (
                <div className="mb-4 p-3 bg-rose-500/15 border border-rose-500/35 text-rose-400 rounded-2xl text-[10px] font-bold text-center leading-normal animate-pulse">
                  {friendError}
                </div>
              )}

              {/* Content body */}
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center text-slate-500">
                  <div className="p-4 bg-slate-950 rounded-full border border-slate-800 mb-3">
                    <Bell className="w-8 h-8 text-slate-600" />
                  </div>
                  <p className="text-sm italic">
                    {t.notif_empty}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                  {notifications.map((notif) => (
                    <div 
                      key={`notif-${notif.id}`}
                      className={`p-4 rounded-2xl flex flex-col gap-3 transition-all relative ${
                        (!notif.status || notif.status === 'pending') && !notif.isRead 
                          ? 'bg-indigo-950/30 border border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.1)]' 
                          : 'bg-slate-950/40 border border-slate-850'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 pr-6">
                        {notif.type === 'friend_request' ? (
                          <div className="text-xs">
                            <span className="font-extrabold capitalize text-indigo-400">{notif.fromUsername}</span>
                            <span className="text-slate-300 font-medium">{t.notif_friendRequest}</span>
                          </div>
                        ) : notif.type === 'gift' ? (
                          <div className="text-xs w-full">
                            <div className="flex items-center gap-1.5 text-pink-400 font-extrabold text-[10px] uppercase tracking-widest mb-1.5">
                              <span className="inline-flex items-center gap-1.5"><Gift className="w-3.5 h-3.5" /> {t.notif_giftReceived}</span>
                            </div>
                            <span className="font-extrabold capitalize text-indigo-400">{notif.fromUsername}</span>
                            <span className="text-slate-300 font-medium">{t.notif_giftSent}</span>
                            <span className="text-yellow-400 font-black font-mono inline-flex items-center gap-1"><NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />{(notif.amount || 0).toLocaleString()} NJ</span>
                            {notif.message && (
                              <div className="text-slate-400 italic text-[11px] mt-2 px-3 py-2 bg-slate-950 border border-slate-900 rounded-xl leading-relaxed break-words">
                                "{notif.message}"
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-xs">
                            <span className="font-extrabold capitalize text-indigo-400">{notif.fromUsername}</span>
                            <span className="text-slate-300 font-medium">{t.notif_invitedBoard}</span>
                            <div className="text-yellow-400 font-bold tracking-widest mt-2 uppercase text-xs font-mono bg-slate-950 py-1.5 px-3 rounded-xl border border-slate-800 text-center shadow-inner">
                              {notif.roomId}
                            </div>
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 absolute top-3.5 right-3">
                          {(!notif.status || notif.status === 'pending') && !notif.isRead && (
                            <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSingleNotification(notif.id, e)}
                            className="p-1 hover:bg-rose-950/40 border border-transparent hover:border-rose-900/50 text-slate-500 hover:text-rose-400 rounded-lg transition-all cursor-pointer"
                            title={t.notif_delete}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      
                      {/* v1.2.4: 'read' requests are still actionable — the
                          bell marks notifications read on open, which must
                          not hide the Accept/Reject buttons. */}
                      {!notif.status || notif.status === 'pending' || notif.status === 'read' ? (
                        <div className="flex gap-2.5 mt-1">
                          {notif.type === 'gift' ? (
                            <button
                              type="button"
                              onClick={() => handleAcceptInvite(notif)}
                              className="flex-grow py-2 px-3 btn-accent font-black text-[10px] uppercase tracking-wider rounded-xl shadow-lg active:scale-95 transition-all cursor-pointer"
                            >
                              {t.notif_giftThanks}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleAcceptInvite(notif)}
                                className="flex-grow py-2 px-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[10px] uppercase tracking-wider rounded-xl shadow-lg hover:shadow-indigo-500/20 active:scale-95 transition-all cursor-pointer"
                              >
                                {notif.type === 'friend_request' ? t.notif_acceptConnection : t.notif_acceptPlay}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectInvite(notif)}
                                className="py-2 px-3 bg-slate-950 hover:bg-rose-950/30 border border-slate-800 hover:border-rose-900/50 text-slate-400 hover:text-rose-400 font-black text-[10px] uppercase tracking-wider rounded-xl active:scale-95 transition-all cursor-pointer"
                              >
                                {t.reject}
                              </button>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between mt-1 pt-2 border-t border-slate-900">
                          <span className="text-[9px] font-black uppercase text-slate-500 tracking-wider">{t.notif_statusHistory}</span>
                          <span className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border ${
                            notif.status === 'accepted' 
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          }`}>
                            {notif.status === 'accepted' ? (notif.type === 'gift' ? (<span className="inline-flex items-center gap-1"><Check className="w-3 h-3" /> {t.notif_received}</span>) : (<span className="inline-flex items-center gap-1"><Check className="w-3 h-3" /> {t.notif_accepted}</span>)) : (<span className="inline-flex items-center gap-1"><X className="w-3 h-3" /> {t.notif_rejected}</span>)}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      

      {/* 3. PROFILE USERNAME & FRIENDS EDIT MODAL (POP-UP) */}
      <AnimatePresence>
        {showEditProfileModal && userProfile && (
          <ProfileModal
            showProfileModal={showEditProfileModal}
            setShowProfileModal={setShowEditProfileModal}
            clickedProfile={userProfile}
            userId={currentUser?.uid || userProfile?.uid}
            currentUsername={userProfile?.username}
            friends={friends}
            initialTab={profileModalTab}
            onFriendAdded={async () => {
              const activeUid = currentUser?.uid || userProfile?.uid;
              if (activeUid) {
                try {
                  const list = await getFriendsList(activeUid);
                  setFriends(list);
                } catch (e) {
                  console.error(e);
                }
              }
            }}
          />
        )}
      </AnimatePresence>
      

      {/* INVITATION OPTION PROMPT MODAL */}
      <AnimatePresence>
        {showInvitePrompt && invitePromptData && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowInvitePrompt(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 pb-24 sm:pb-6 shadow-2xl overflow-hidden text-white font-sans text-center"
            >
              <div className="absolute -top-12 -left-12 w-32 h-32 rounded-full bg-emerald-500/10 blur-xl pointer-events-none" />
              <div className="absolute -bottom-12 -right-12 w-32 h-32 rounded-full bg-indigo-500/10 blur-xl pointer-events-none" />

              <button
                type="button"
                className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                onClick={() => setShowInvitePrompt(false)}
              >
                <X className="w-5 h-5" />
              </button>

              <div className="mb-5 flex flex-col items-center">
                <div className="p-3 bg-emerald-500/10 rounded-2xl border border-emerald-500/20 text-emerald-400 mb-3">
                  <Gamepad2 className="w-8 h-8 animate-bounce" />
                </div>
                <h3 className="text-lg font-black tracking-wide text-white uppercase">
                  {t.invite_title}
                </h3>
                <p className="text-xs text-slate-400 mt-2 max-w-[280px] mx-auto leading-relaxed">
                  {t.invite_descBefore}<span className="text-emerald-400 font-extrabold font-mono tracking-wider">{invitePromptData.cleanCode}</span>{t.invite_descAfter}
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowInvitePrompt(false);
                    const actualUserName = isGuest ? (userName || '').trim() : (userProfile?.username || userName || '').trim();
                    onJoinRoom(actualUserName || t.common_player, invitePromptData.cleanCode, invitePromptData.defaultAvailable);
                  }}
                  className="py-3.5 btn-accent rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer shadow-lg active:scale-97 transition-all flex items-center justify-center gap-2"
                >
                  <Gamepad2 className="w-4 h-4" /> {t.invite_goToGame}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowInvitePrompt(false);
                    setPendingMode('join');
                    setOccupiedColors(invitePromptData.occupied);
                    setSelectedColor(invitePromptData.defaultAvailable);
                    setShowColorSelection(true);
                  }}
                  className="py-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-indigo-500 text-slate-200 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer active:scale-97 transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeftRight className="w-4 h-4" /> {t.invite_selectColor}
                </button>

                <button
                  type="button"
                  onClick={() => setShowInvitePrompt(false)}
                  className="py-2 text-[11px] text-slate-500 hover:text-slate-300 hover:underline font-bold uppercase transition"
                >
                  {t.cancel}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. COLOR SELECTION & ROOM CREATION POP-UP MODAL */}
      <AnimatePresence>
        {showColorSelection && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowColorSelection(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl overflow-hidden text-white font-sans"
            >
              <div className="absolute -top-12 -left-12 w-32 h-32 rounded-full bg-indigo-500/10 blur-xl pointer-events-none" />
              <div className="absolute -bottom-12 -right-12 w-32 h-32 rounded-full bg-amber-500/10 blur-xl pointer-events-none" />

              <button
                type="button"
                className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                onClick={() => setShowColorSelection(false)}
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center mb-5">
                <span className="text-[10px] font-black uppercase text-indigo-400 tracking-widest bg-indigo-950/50 border border-indigo-900 px-3 py-1 rounded-full">
                  {t.room_step2}
                </span>
                <h3 className="text-lg font-black tracking-wide text-white mt-3 uppercase">
                  {t.room_selectColor}
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-[240px] mx-auto leading-relaxed">
                  {pendingMode === 'create'
                    ? t.room_pickColor
                    : t.room_claimFaction}
                </p>
              </div>

              {pendingMode === 'join' && roomMatchMode === 'ranked' && (
                <div className="mb-5 bg-slate-950/60 p-3.5 rounded-2xl border border-amber-500/40 shadow-inner text-center">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-amber-400">
                    <Trophy className="w-4 h-4" /> {t.matchMode_ranked}
                  </span>
                  <p className="text-center text-[10px] text-slate-400 font-bold mt-1.5 leading-snug">
                    {t.matchMode_rankedDesc}
                  </p>
                </div>
              )}
              {pendingMode === 'join' && roomMatchMode !== 'ranked' && roomEntryFee !== undefined && (
                <div className="mb-5 bg-slate-950/60 p-3.5 rounded-2xl border border-yellow-500/25 shadow-inner">
                  <div className="flex items-center gap-1.5 mb-1 justify-center text-yellow-500">
                    <NjMoneyIcon className="w-4 h-4 shrink-0" />
                    <span className="text-[9px] font-black uppercase tracking-widest">
                      {t.room_stakesAtStake}
                    </span>
                  </div>
                  <p className="text-center text-xs leading-relaxed text-slate-200">
                    {t.room_stakesPrefix}<strong className="text-rose-400 font-extrabold capitalize">{roomHostName || t.common_anotherPlayer}</strong>{t.room_stakesMid}<strong className="text-yellow-400 font-mono font-black text-sm inline-flex items-center gap-1"><NjMoneyIcon className="w-4 h-4 shrink-0" /> {roomEntryFee}</strong>{t.room_stakesSuffix}
                  </p>
                  <p className="text-center text-[9px] text-slate-400 uppercase font-bold mt-2 leading-snug">
                    {t.room_likeToJoin}
                  </p>
                  <p className="text-center text-[8px] text-slate-500 font-medium mt-1 uppercase tracking-wider">
                    {t.room_hostDifferent}
                  </p>
                </div>
              )}

              {/* Grid of Color Blocks */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                {(() => {
                  const isChessGame = (pendingMode === 'create' ? gameType : joiningGameType) === 'chess';
                  const listCols = ['red', 'green', 'yellow', 'blue'];
                  return (listCols as Color[]).map((col) => {
                    const isOccupied = occupiedColors.includes(col);
                    const isSelected = selectedColor === col;

                    let colBg = 'bg-red-950/20 border-red-900/40 text-red-400 hover:bg-red-950/30';
                    let ringGlow = 'ring-4 ring-red-500/50 scale-103 shadow-[0_0_20px_rgba(239,68,68,0.5)]';
                    if (isSelected) {
                      colBg = 'bg-red-600 border-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.4)]';
                    }

                    if (col === 'green') {
                      colBg = 'bg-emerald-950/20 border-emerald-900/40 text-emerald-400 hover:bg-emerald-950/30';
                      if (isSelected) {
                        colBg = 'bg-emerald-600 border-emerald-500 text-white shadow-[0_0_15px_rgba(34,197,94,0.4)]';
                      }
                      ringGlow = 'ring-4 ring-emerald-500/50 scale-103 shadow-[0_0_20px_rgba(34,197,94,0.5)]';
                    } else if (col === 'yellow') {
                      colBg = 'bg-yellow-950/20 border-yellow-900/40 text-yellow-400 hover:bg-yellow-950/30';
                      if (isSelected) {
                        colBg = 'bg-yellow-500 border-yellow-400 text-yellow-950 shadow-[0_0_15px_rgba(234,179,8,0.4)]';
                      }
                      ringGlow = 'ring-4 ring-yellow-400/50 scale-103 shadow-[0_0_20px_rgba(234,179,8,0.5)]';
                    } else if (col === 'blue') {
                      colBg = 'bg-blue-950/20 border-blue-900/40 text-blue-400 hover:bg-blue-950/30';
                      if (isSelected) {
                        colBg = 'bg-blue-600 border-blue-500 text-white shadow-[0_0_15px_rgba(59,130,246,0.4)]';
                      }
                      ringGlow = 'ring-4 ring-blue-500/50 scale-103 shadow-[0_0_20px_rgba(59,130,246,0.5)]';
                    }
                    return (
                    <button
                      key={`col-${col}`}
                      type="button"
                      disabled={isOccupied}
                      onClick={() => setSelectedColor(col)}
                      className={`relative flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-300 select-none
                        ${colBg}
                        ${isOccupied 
                          ? 'opacity-20 cursor-not-allowed filter grayscale bg-slate-800 border-slate-700 text-slate-500 shadow-none' 
                          : 'cursor-pointer hover:brightness-105 active:scale-95'
                        }
                        ${isSelected && !isOccupied ? ringGlow : 'ring-0'}
                      `}
                    >
                      <AnimatePresence>
                        {isSelected && !isOccupied && (
                          <motion.div
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.5, opacity: 0 }}
                            className="absolute -top-1.5 -right-1.5 bg-slate-900 rounded-full p-0.5 pointer-events-none"
                          >
                            <CheckCircle2 className={`w-5 h-5 ${col === 'yellow' ? 'text-yellow-400' : 'text-emerald-400'} fill-slate-900`} />
                          </motion.div>
                        )}
                        {isOccupied && (
                          <div className="absolute inset-0 bg-slate-950/60 rounded-2xl flex flex-col items-center justify-center gap-1">
                            <Lock className="w-4 h-4 text-red-500" />
                            <span className="text-[8px] font-black uppercase tracking-wider text-red-400">{t.common_locked}</span>
                          </div>
                        )}
                      </AnimatePresence>

                      <span className="text-base font-black capitalize tracking-wide select-none">
                        {col === 'red' ? t.color_red : col === 'green' ? t.color_green : col === 'yellow' ? t.color_yellow : t.color_blue}
                      </span>
                      <span className="text-[9px] font-black tracking-widest mt-1 opacity-80 select-none text-slate-400">
                        {isOccupied ? t.room_taken : t.room_select}
                      </span>
                    </button>
                  );
                });
              })()}
              </div>

              {/* Action Confirmation Buttons */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowColorSelection(false)}
                  className="w-1/3 py-3 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white font-bold rounded-xl transition cursor-pointer text-xs uppercase"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmColorSelection}
                  className="w-2/3 py-3 btn-accent font-bold rounded-xl shadow-lg active:scale-[0.98] transition cursor-pointer text-xs uppercase tracking-wider"
                >
                  {t.room_confirmPlay}
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. DELETE FRIEND CONFIRMATION MODAL */}
      <AnimatePresence>
        {showDeleteFriendWarning && friendToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDeleteFriendWarning(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm shadow-none border-none outline-none"
            />

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 15 }}
              className="relative w-full max-w-sm bg-slate-900 border-2 border-red-500/20 rounded-3xl p-6 shadow-2xl overflow-hidden text-white font-sans"
            >
              <div className="text-center mb-5">
                <div className="w-12 h-12 bg-red-500/10 border border-red-500/30 rounded-full flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle className="w-6 h-6 text-red-500 animate-pulse" />
                </div>
                <h3 className="text-base font-black tracking-wide text-white uppercase">
                  {t.friend_deleteTitle}
                </h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  {t.friend_deletePrefix}<span className="text-red-400 font-bold capitalize">{friendToDelete.username}</span>{t.friend_deleteSuffix}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowDeleteFriendWarning(false)}
                  className="w-1/2 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white font-bold rounded-xl transition cursor-pointer text-xs uppercase"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={confirmRemoveFriend}
                  disabled={friendsLoading}
                  className="w-1/2 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold rounded-xl shadow-lg transition cursor-pointer text-xs uppercase disabled:opacity-50"
                >
                  {friendsLoading ? t.common_removing : t.common_delete}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. LOGOUT CONFIRMATION MODAL */}
      <AnimatePresence>
        {showLogoutWarning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLogoutWarning(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm shadow-none border-none outline-none"
            />

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 15 }}
              className="relative w-full max-w-sm bg-slate-900 border border-indigo-500/20 rounded-3xl p-6 shadow-2xl overflow-hidden text-white font-sans"
            >
              <div className="text-center mb-5">
                <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/30 rounded-full flex items-center justify-center mx-auto mb-3">
                  <LogOut className="w-5 h-5 text-indigo-400 animate-pulse" />
                </div>
                <h3 className="text-base font-black tracking-wide text-white uppercase">
                  {t.auth_logoutTitle}
                </h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  {t.auth_logoutDesc}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogoutWarning(false)}
                  className="w-1/2 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white font-bold rounded-xl transition cursor-pointer text-xs uppercase"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={confirmLogout}
                  className="w-1/2 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition cursor-pointer text-xs uppercase"
                >
                  {t.logOut}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* OTHER USER PROFILE POPUP MODAL (Touch outside click to close) */}
      <AnimatePresence>
        {friendProfileModalOpen && selectedFriendProfile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFriendProfileModalOpen(false)} // Touch outside click to close!
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            />

            {/* Content card */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-slate-900 border border-slate-750/80 rounded-3xl p-6 shadow-2xl overflow-hidden text-white font-sans overflow-y-auto max-h-[90vh] custom-scrollbar"
            >
              {/* Close Button */}
              <button
                onClick={() => setFriendProfileModalOpen(false)}
                className="absolute top-4 right-4 p-1 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {/* User Header */}
              <div className="text-center pb-5 border-b border-slate-800">
                <div className="relative w-16 h-16 mx-auto mb-3">
                  <div className="w-full h-full rounded-full bg-slate-850 border-2 border-indigo-500 flex items-center justify-center text-2xl uppercase font-black text-indigo-300 overflow-hidden">
                    {selectedFriendProfile.photoURL ? (
                      <img loading="lazy" src={selectedFriendProfile.photoURL} alt={t.common_profile} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      (selectedFriendProfile.username || 'P').charAt(0)
                    )}
                  </div>
                  {/* Online/Offline Badge (v1.2.12: offline is gray, not red) */}
                  <span 
                    className={`absolute bottom-0 right-0 w-4 h-4 rounded-full ring-2 ring-slate-900 block ${
                      selectedFriendProfile.isPlaying
                        ? 'bg-amber-500 animate-pulse'
                        : (selectedFriendProfile.lastActive && Date.now() - selectedFriendProfile.lastActive < 120000)
                          ? 'bg-green-500 animate-pulse'
                          : 'bg-slate-500'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-center gap-2">
                  <h3 className="text-lg font-black tracking-wide text-white capitalize font-display">
                    {selectedFriendProfile.username}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(selectedFriendProfile.username);
                      setCopiedUsername(selectedFriendProfile.username);
                      setTimeout(() => setCopiedUsername(null), 1500);
                    }}
                    className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition cursor-pointer flex items-center gap-1 bg-slate-950/60 border border-slate-800"
                    title={t.profile_copyUsername}
                  >
                    {copiedUsername === selectedFriendProfile.username ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Status text indicator */}
                <div className="mt-1 flex items-center justify-center gap-1.5">
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                    selectedFriendProfile.isPlaying 
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      : (selectedFriendProfile.lastActive && Date.now() - selectedFriendProfile.lastActive < 120000)
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      selectedFriendProfile.isPlaying 
                        ? 'bg-amber-500 animate-pulse'
                        : (selectedFriendProfile.lastActive && Date.now() - selectedFriendProfile.lastActive < 120000)
                          ? 'bg-emerald-500 animate-pulse'
                          : 'bg-slate-500'
                    }`} />
                    {selectedFriendProfile.isPlaying ? t.profile_inGame : (selectedFriendProfile.lastActive && Date.now() - selectedFriendProfile.lastActive < 120000) ? t.friend_online : t.friend_offline}
                  </span>
                </div>

                {/* Last online */}
                {(() => {
                  const when = formatLastSeen(t, selectedFriendProfile.lastSeenAt ?? selectedFriendProfile.lastActive);
                  if (!when) return null;
                  return (
                    <div className="mt-1.5 text-[11px] font-bold text-slate-400">
                      {formatStr(t.profile_lastOnline, { when })}
                    </div>
                  );
                })()}

                {/* Active Player Badge display */}
                {(() => {
                  const friendBadge = getActivePlayerBadge(selectedFriendProfile.gamesPlayed ?? 0, selectedFriendProfile.selectedBadgeKey);
                  return (
                    <div className="mt-1.5 flex items-center justify-center gap-1.5">
                      <span className={`text-[10px] bg-slate-900/90 px-2.5 py-0.5 rounded-full font-extrabold tracking-wider uppercase border border-slate-800 ${friendBadge.colorClass} flex items-center gap-1.5 shadow-sm`}>
                        <img src={friendBadge.icon} alt={badgeDisplayLabel(friendBadge.label, t)} className="w-3.5 h-3.5 object-contain" />
                        <span>{selectedFriendProfile.titleSelected || badgeDisplayLabel(friendBadge.label, t)}</span>
                      </span>
                    </div>
                  );
                })()}

                {/* Level Display */}
                {(() => {
                  const friendLevelInfo = getPlayerLevel(selectedFriendProfile.exp ?? 0);
                  return (
                    <div className="mt-2 flex items-center justify-center gap-2">
                      <span className="text-[11px] font-mono font-black text-white bg-indigo-600 border border-indigo-500/40 px-2 py-0.5 rounded-md">
                        {formatStr(t.common_level, { level: friendLevelInfo.level })}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold">
                        {selectedFriendProfile.exp ?? 0} EXP
                      </span>
                    </div>
                  );
                })()}

                {/* Country Location */}
                {selectedFriendProfile.countryFlag && (
                  <div className="mt-2 flex items-center justify-center gap-1 text-xs text-slate-300 font-bold">
                    <FlagIcon code={selectedFriendProfile.countryFlag} className="w-5 h-4 object-cover rounded-[2px]" />
                    <span>{selectedFriendProfile.countryName}</span>
                  </div>
                )}

                {/* Touch click UID Copy Block with clipboard */}
                <div className="mt-3 inline-flex items-center gap-1.5 bg-slate-950/60 border border-slate-850 px-3 py-1.5 rounded-xl">
                  <span className="text-[9px] font-mono text-slate-400 tracking-wider">
                    UID: {selectedFriendProfile.uid}
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(selectedFriendProfile.uid);
                      setCopiedUid(selectedFriendProfile.uid);
                      setTimeout(() => setCopiedUid(null), 1500);
                    }}
                    className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition cursor-pointer"
                    title={t.profile_copyUserId}
                  >
                    {copiedUid === selectedFriendProfile.uid ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Bio Section */}
              <div className="py-3 border-b border-slate-800 text-center">
                <p className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">{t.profile_aboutPlayer}</p>
                <p className="text-xs text-slate-300 italic px-4 leading-normal">
                  {selectedFriendProfile.bio || t.profile_noBio}
                </p>
              </div>

              {/* Stats details grids */}
              {(() => {
                const sPlayed = selectedFriendProfile.gamesPlayed ?? 0;
                const sWins = selectedFriendProfile.wins ?? 0;
                const sLosses = selectedFriendProfile.losses ?? (sPlayed > sWins ? sPlayed - sWins : 0);
                const sWinRate = sPlayed > 0 ? ((sWins / sPlayed) * 100).toFixed(1) : '0.0';
                return (
                  <div className="py-3 space-y-2 border-b border-slate-800">
                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-yellow-500" /> {t.profile_performance}
                    </span>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-850">
                        <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block">{t.common_played}</span>
                        <span className="text-xs font-black text-white mt-0.5 block">{sPlayed}</span>
                      </div>
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-850">
                        <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block">{t.common_wins}</span>
                        <span className="text-xs font-black text-emerald-400 mt-0.5 block">{sWins}</span>
                      </div>
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-850">
                        <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block">{t.common_losses}</span>
                        <span className="text-xs font-black text-rose-400 mt-0.5 block">{sLosses}</span>
                      </div>
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-850">
                        <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block">{t.lobby_winRate}</span>
                        <span className="text-xs font-black text-indigo-300 mt-0.5 block">{sWinRate}%</span>
                      </div>
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-850">
                        <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider block">NJ Money</span>
                        <span className="text-xs font-black text-yellow-400 mt-0.5 block flex items-center justify-center gap-1">
                          <NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{formatCoins(selectedFriendProfile.coins ?? 500)}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}



              {/* Achievement Badges section */}
              <div className="space-y-2 pb-5 border-b border-slate-800 pt-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-400" /> {t.profile_specialBadges}
                  </h4>
                  <span className="text-[8px] font-mono text-slate-500 font-bold uppercase">
                    {formatStr(t.profile_badgesUnlocked, { unlocked: ALL_BADGES_LIST.filter(b => (selectedFriendProfile.gamesPlayed ?? 0) >= b.gamesRequired).length, total: ALL_BADGES_LIST.length })}
                  </span>
                </div>
                
                <div className="flex flex-wrap gap-2 justify-center py-2.5 px-2 rounded-xl bg-slate-950/50 border border-slate-900">
                  {ALL_BADGES_LIST.map((b) => {
                    const isUnlocked = (selectedFriendProfile.gamesPlayed ?? 0) >= b.gamesRequired;
                    const isSelected = selectedFriendProfile.selectedBadgeKey === b.key || (!selectedFriendProfile.selectedBadgeKey && b.key === 'rookie');
                    
                    return (
                      <div 
                        key={`friend-shelf-${b.key}`} 
                        className="relative group cursor-help"
                      >
                        <BadgeSvg 
                          badgeKey={b.key} 
                          size={28} 
                          isUnlocked={isUnlocked} 
                          isSelected={isSelected} 
                        />
                        
                        {/* Hover Tooltip */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:flex flex-col items-center pointer-events-none z-50 whitespace-nowrap">
                          <div className="bg-slate-955 border border-slate-800 text-[10px] font-bold text-white px-2.5 py-1.5 rounded-xl shadow-2xl flex flex-col items-center gap-0.5">
                            <span className="text-indigo-300 font-black">{badgeDisplayLabel(b.label, t)}</span>
                            <span className="text-[8px] text-slate-455">
                              {b.gamesRequired === 0 ? t.badge_joinedRookie : formatStr(t.badge_requiresMatches, { count: b.gamesRequired })}
                            </span>
                            {isSelected && (
                              <span className="text-[6px] bg-indigo-500 text-white px-1.5 py-0.5 rounded-full uppercase mt-1 font-black tracking-wide">
                                {t.badge_equipped}
                              </span>
                            )}
                          </div>
                          <div className="w-1.5 h-1.5 bg-slate-955 border-r border-b border-slate-800 rotate-45 -mt-1" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Friend Request Section */}
              {(() => {
                const myUid = userProfile?.uid || currentUser?.uid;
                if (!isGuest && myUid && myUid !== selectedFriendProfile.uid) {
                  return (
                    <div className="pb-4 border-b border-slate-800 pt-4">
                      {friends.some(f => f.uid === selectedFriendProfile.uid) ? (
                        <div className="flex items-center justify-center gap-2 bg-emerald-500/10 border border-emerald-500/30 p-2.5 rounded-xl">
                          <span className="text-emerald-400 font-bold text-xs flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> {t.friend_connected}
                          </span>
                        </div>
                      ) : sentRequestUids[selectedFriendProfile.uid] ? (
                        <div className="flex items-center justify-center gap-2 bg-indigo-500/10 border border-indigo-500/30 p-2.5 rounded-xl">
                          <span className="text-indigo-400 font-bold text-xs flex items-center justify-center gap-1.5">
                            <Mail className="w-3.5 h-3.5" /> {t.friend_requestPending}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={friendsLoading}
                          onClick={async () => {
                            const myUsername = userProfile?.username || currentUser?.displayName || t.common_player;
                            setFriendsLoading(true);
                            try {
                              await sendFriendRequest(myUid, myUsername, selectedFriendProfile.uid);
                              setSentRequestUids(prev => ({ ...prev, [selectedFriendProfile.uid]: true }));
                              playMessageChime();
                            } catch (err: any) {
                              console.error("Failed to send friend request:", err);
                            } finally {
                              setFriendsLoading(false);
                            }
                          }}
                          className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 disabled:opacity-55 text-white font-extrabold rounded-xl transition cursor-pointer text-xs uppercase shadow-md flex items-center justify-center gap-1.5"
                        >
                          {friendsLoading ? (
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            (<span className="inline-flex items-center gap-1.5"><Plus className="w-4 h-4" /> {t.friend_sendRequest}</span>)
                          )}
                        </button>
                      )}
                    </div>
                  );
                }
                return null;
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>



      {/* REWARD MODAL */}
      <AnimatePresence>
        {celebrationReward && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCelebrationReward(null)}
              className="absolute inset-0 bg-slate-950/90 backdrop-blur-md"
            />

            <motion.div
              initial={{ scale: 0.85, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: 30 }}
              className="relative w-full max-w-md bg-gradient-to-b from-slate-900 via-indigo-950 to-purple-950 border-2 border-pink-500/40 rounded-[2.5rem] p-8 shadow-[0_0_50px_rgba(244,63,94,0.3)] overflow-hidden text-center text-white font-sans"
            >
              <div className="w-20 h-20 mx-auto bg-gradient-to-tr from-yellow-400 via-amber-500 to-rose-500 rounded-full flex items-center justify-center shadow-xl shadow-yellow-500/20 mb-6 border-4 border-yellow-300">
                <Trophy className="w-10 h-10 text-white" />
              </div>

              <h3 className="text-3xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-100 via-slate-200 to-indigo-300 uppercase">
                {t.reward_unlocked}
              </h3>
              
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mt-1">
                {celebrationReward.name}
              </p>

              <div className="my-8 space-y-4">
                {/* Gold Coins earned */}
                <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-inner">
                  <span className="text-slate-400 font-extrabold text-xs uppercase tracking-wider">NJ Money</span>
                  <span className="text-2xl font-black text-yellow-400 font-mono flex items-center gap-1.5">
                    <NjMoneyIcon className="w-6 h-6 shrink-0" />
                    <span>+{celebrationReward.coins.toLocaleString()}</span>
                  </span>
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setCelebrationReward(null)}
                className="w-full py-4 btn-accent active:scale-95 font-black tracking-widest rounded-2xl shadow-lg cursor-pointer text-sm uppercase transition-all"
              >
                {t.reward_awesome}
              </motion.button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* LEVEL UP CELEBRATION MODAL */}
      <LevelUpModal
        isOpen={!!levelUpData?.isOpen}
        oldLevel={levelUpData?.oldLevel || 1}
        newLevel={levelUpData?.newLevel || 2}
        bonusCoins={levelUpData?.bonusCoins || 1000}
        onClaim={handleLevelUpClaim}
        onClose={() => setLevelUpData(null)}
      />

      {/* SELECT GAME BOARD POP-UP MODAL */}
      <AnimatePresence>
        {showBoardSelectionPopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowBoardSelectionPopup(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl p-6 pb-24 sm:pb-6 shadow-2xl overflow-hidden text-white font-sans max-h-[85vh] overflow-y-auto"
            >
              <div className="absolute -top-12 -left-12 w-32 h-32 rounded-full bg-indigo-500/10 blur-xl pointer-events-none" />
              <div className="absolute -bottom-12 -right-12 w-32 h-32 rounded-full bg-amber-500/10 blur-xl pointer-events-none" />

              <button
                type="button"
                className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                onClick={() => setShowBoardSelectionPopup(false)}
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center mb-5">
                <span className="text-[10px] font-black uppercase text-indigo-400 tracking-widest bg-indigo-950/50 border border-indigo-900/60 px-3 py-1 rounded-full">
                  {t.room_step1}
                </span>
                <h3 className="text-xl font-black tracking-wide text-white mt-3 uppercase font-display">
                  {t.game_selectBoard}
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-[320px] mx-auto leading-relaxed">
                  {t.game_selectBoardDesc}
                </p>
              </div>

              {/* Grid of Game Options */}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 mb-6 max-w-4xl mx-auto">
                {[
                  { id: 'xox', label: gameName(t, 'xox'), icon: X, desc: t.game_descXoxAlt },
                  { id: 'chess', label: gameName(t, 'chess'), icon: Crown, desc: t.game_descChess },
                  { id: 'shogi', label: gameName(t, 'shogi'), icon: ShogiPieceIcon, desc: t.game_descShogi },
                  { id: 'checkers', label: gameName(t, 'checkers'), icon: Flag, desc: t.game_descCheckersAlt },
                  { id: 'reversi', label: gameName(t, 'reversi'), icon: Circle, desc: t.game_descReversiAlt },
                  { id: 'dots', label: gameName(t, 'dots'), icon: Grid2x2, desc: t.game_descDots },
                  { id: 'gomoku', label: gameName(t, 'gomoku'), icon: Circle, desc: t.game_descGomokuAlt },
                  { id: 'memory', label: gameName(t, 'memory'), icon: Brain, desc: t.game_descMemoryAlt },
                  { id: 'bingo', label: gameName(t, 'bingo'), icon: CircleDot, desc: t.game_descBingoAlt },
                  { id: 'find', label: gameName(t, 'find'), icon: Search, desc: t.game_descFindAlt },
                  { id: 'ludo', label: gameName(t, 'ludo'), icon: Dices, desc: t.game_descLudo },
                  { id: 'connect4', label: gameName(t, 'connect4'), icon: Circle, desc: t.game_descConnect4 },
                  { id: 'snakes', label: gameName(t, 'snakes'), icon: Worm, desc: t.game_descSnakes },
                  { id: 'go', label: gameName(t, 'go'), icon: Circle, desc: t.game_descGoAlt },
                  { id: 'word', label: gameName(t, 'word'), icon: Type, desc: t.game_descWord },
                  { id: 'quoridor', label: gameName(t, 'quoridor'), icon: BrickWall, desc: t.game_descQuoridor },
                  { id: 'sos', label: gameName(t, 'sos'), icon: Type, desc: t.game_descSosAlt },
                  { id: 'mahjong', label: gameName(t, 'mahjong'), icon: MahjongTileIcon, desc: t.game_descMahjongAlt }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      resumeAudioContext();
                      playMenuClickSound();
                      setGameType(item.id as any);
                      setSelectedEntryFee(500);
                      setCustomEntryFee(500);
                      setEntryFeeType('preset');
                      setShowBoardSelectionPopup(false);
                      setActionType('create');
                    }}
                                      className="flex flex-col items-center p-2 transition-transform duration-300 cursor-pointer active:scale-95 group text-center"
                  >
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[1.5rem] overflow-hidden mb-2 group-hover:-translate-y-2 transition-all duration-300 flex items-center justify-center">
                      <GameImage 
                        id={item.id} 
                        label={item.label} 
                        icon={item.icon} 
                        className="w-full h-full relative overflow-hidden flex items-center justify-center rounded-[1.5rem]"
                        imgClassName="w-full h-full object-cover scale-[1.5] group-hover:scale-[1.6] transition-all duration-300 drop-shadow-[0_10px_20px_rgba(0,0,0,0.4)]"
                      />
                    </div>
                    <span className="text-[10px] sm:text-[11px] font-black text-slate-300 group-hover:text-white transition-colors uppercase tracking-widest block mb-1 drop-shadow-sm">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowBoardSelectionPopup(false)}
                  className="px-6 py-2 border border-slate-700 hover:bg-slate-800 text-slate-400 hover:text-white font-extrabold rounded-xl transition-all text-[11px] uppercase tracking-wider cursor-pointer"
                >
                  {t.cancel}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {floatingCoins.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden">
          <AnimatePresence>
            {floatingCoins.map((coin) => (
              <motion.div
                key={coin.id}
                initial={{ x: coin.startX, y: coin.startY, scale: 0, opacity: 1 }}
                animate={{ 
                  x: [coin.startX, coin.startX + (Math.random() - 0.5) * 150, coin.endX],
                  y: [coin.startY, coin.startY - 150 - Math.random() * 80, coin.endY],
                  scale: [0, 1.8, 0.5],
                  opacity: [1, 1, 0]
                }}
                transition={{ duration: 0.8 + Math.random() * 0.4, ease: "easeInOut", times: [0, 0.4, 1] }}
                className="absolute top-0 left-0 text-3xl drop-shadow-[0_0_15px_rgba(250,204,21,0.8)]"
              >
                <NjMoneyIcon className="w-8 h-8 drop-shadow-[0_0_15px_rgba(250,204,21,0.8)]" />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* QUICK MATCH WAITING / MATCHED MODAL */}
      <AnimatePresence>
        {qmSearching && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md"
          >
            <div className="relative w-full max-w-sm bg-slate-950 border border-indigo-500/30 rounded-3xl p-6 shadow-2xl text-center space-y-4">
              {qmStatus?.status === 'matched' ? (
                <>
                  <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                  <h3 className="text-lg font-black text-white uppercase tracking-wider">{t.quickMatch_found}</h3>
                  <div className="space-y-2 text-left">
                    {(qmStatus.players ?? []).map((pl) => {
                      const tier = getRatingTier(pl.rating);
                      return (
                        <div key={pl.uid} className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${pl.isYou ? 'border-indigo-500/50 bg-indigo-500/10' : 'border-slate-800 bg-slate-900/70'}`}>
                          <span className="text-sm font-bold text-white truncate">{pl.name}</span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-black shrink-0 ${tier.chipClass}`}>
                            {ratingTierLabel(tier, t)}<span className="font-mono">{pl.rating}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-400 font-bold">{t.quickMatch_starting}</p>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 mx-auto rounded-full border-4 border-slate-800 border-t-indigo-400 animate-spin" />
                  <h3 className="text-lg font-black text-white uppercase tracking-wider">{t.quickMatch_searching}</h3>
                  <p className="text-xs text-slate-400 font-bold">
                    {gameName(t, qmStatus?.gameType ?? gameType)} ・ {(qmStatus?.matchMode ?? matchMode) === 'ranked' ? t.matchMode_ranked : t.matchMode_casual}
                  </p>
                  <div className="flex items-center justify-center gap-4 text-sm font-black text-slate-200">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-400" />
                      {formatStr(t.quickMatch_players, { count: Math.min(qmStatus?.queued ?? 1, qmStatus?.needed ?? 2), needed: qmStatus?.needed ?? 2 })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-amber-400" />
                      {formatStr(t.quickMatch_elapsed, { seconds: qmElapsed })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={cancelQuickMatch}
                    className="w-full py-3 rounded-2xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-black text-xs uppercase tracking-wider cursor-pointer transition active:scale-[0.98]"
                  >
                    {t.cancel}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DAILY LUCKY SPIN MODAL */}
      <DailySpinModal
        isOpen={showDailySpin}
        onClose={() => setShowDailySpin(false)}
        userId={userProfile?.uid}
        onCoinsAwarded={(newTotal) => {
          if (userProfile) {
            setUserProfile(prev => prev ? { ...prev, coins: newTotal } : null);
          } else {
            setGuestCoins(newTotal);
          }
        }}
      />

      {/* ADMIN CONSOLE MODAL (v1.1) */}
      <AnimatePresence>
        {isAdmin && showAdminModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-hidden"
          >
            <div className="relative w-full max-w-7xl max-h-[92vh] flex flex-col bg-slate-950 border border-indigo-500/30 rounded-3xl p-3 sm:p-6 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-800 shrink-0">
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-rose-400" />
                  <span className="text-sm sm:text-base font-black text-white uppercase tracking-wider">
                    {t.admin_consoleTitle}
                  </span>
                </div>
                <button
                  onClick={() => setShowAdminModal(false)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs uppercase rounded-xl border border-slate-700 cursor-pointer transition active:scale-95 flex items-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" /> {t.common_close}
                </button>
              </div>
              <div className="flex-1 overflow-y-auto pr-1">
                <AdminConsole />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default Lobbies;
