
import { useGameMoves } from '../hooks/useGameMoves';
import { useState, useEffect, useRef } from "react";
import { useLanguage, formatStr } from "../lib/i18n";
import { motion, AnimatePresence } from "motion/react";
import { generateRandomAnimalWords } from '../games/WordFinder/WordFinderLogic';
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
  changeRoomGameType,
  generateWordGrid,
  processMatchRewards,
  patchRoom,
} from "../services/network";
import { getChessValidMoves, checkConnect4Win, getChessTurnColor, makeChessMoveFromIndices, isChessGameOver, getChessWinner, getRandomChessMove, getChessEndReason } from "../games/Chess/ChessLogic";
import { getCheckersValidMoves, getRandomCheckersMove } from "../games/Checkers/CheckersLogic";
import { isSafeCell, playerPaths, getTokenCoordinate } from "../games/Ludo/LudoLogic";
import { checkGoMove } from "../games/Go/GoLogic";
import { checkNewSOSLines, isSOSBoardFull, calculateSOSWinner } from "../games/SOS/SOSLogic";
import {
  ensureSignedIn,
  getSessionUser,
  notifyBalanceChanged,
  getGlobalSettings,
  getFriendsList,
  subscribeNotifications,
  updateNotificationStatus,
  GameInviteNotification,
  getFriendlyErrorMessage,
  acceptFriendRequest,
  playBotMove,
  fetchRoom,
  startRoom,
} from "../services/d1Client";

function getQuoridorAutoMoves(gameState: any, color: any): number[] {
  const pawns = gameState.quoridorPawns || { red: 76, blue: 4, green: 36, yellow: 44 };
  const walls = gameState.quoridorWalls || [];
  const playerColors = ['red', 'green', 'yellow', 'blue'] as any[];
  const getPawnPos = (c: any): number => pawns[c] ?? -1;

  const isPathBlockedByWall = (idxA: number, idxB: number): boolean => {
    const rA = Math.floor(idxA / 9);
    const cA = idxA % 9;
    const rB = Math.floor(idxB / 9);
    const cB = idxB % 9;
    const minR = Math.min(rA, rB);
    const minC = Math.min(cA, cB);
    if (rA === rB && Math.abs(cA - cB) === 1) {
      return walls.some((w: any) => w.dir === 'v' && w.x === minC && (w.y === rA || w.y === rA - 1));
    }
    if (cA === cB && Math.abs(rA - rB) === 1) {
      return walls.some((w: any) => w.dir === 'h' && w.y === minR && (w.x === cA || w.x === cA - 1));
    }
    return false;
  };

  const myPawnPos = getPawnPos(color);
  const candidates: number[] = [];
  if (myPawnPos !== -1) {
    const r = Math.floor(myPawnPos / 9);
    const c = myPawnPos % 9;
    const neighbors = [
      { r: r - 1, c, idx: (r - 1) * 9 + c },
      { r: r + 1, c, idx: (r + 1) * 9 + c },
      { r, c: c - 1, idx: r * 9 + (c - 1) },
      { r, c: c + 1, idx: r * 9 + (c + 1) }
    ];
    for (const n of neighbors) {
      if (n.r >= 0 && n.r < 9 && n.c >= 0 && n.c < 9) {
        if (!isPathBlockedByWall(myPawnPos, n.idx)) {
          const isOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === n.idx);
          if (isOccupied) {
            const dr = n.r - r;
            const dc = n.c - c;
            const jr = n.r + dr;
            const jc = n.c + dc;
            const jIdx = jr * 9 + jc;
            const isStraightBlocked = jr < 0 || jr >= 9 || jc < 0 || jc >= 9 || isPathBlockedByWall(n.idx, jIdx);
            const isStraightOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === jIdx);
            if (!isStraightBlocked && !isStraightOccupied) {
              candidates.push(jIdx);
            } else {
              if (dr === 0) {
                const upR = n.r - 1;
                const upIdx = upR * 9 + n.c;
                const isUpOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === upIdx);
                if (upR >= 0 && !isPathBlockedByWall(n.idx, upIdx) && !isUpOccupied) candidates.push(upIdx);
                const downR = n.r + 1;
                const downIdx = downR * 9 + n.c;
                const isDownOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === downIdx);
                if (downR < 9 && !isPathBlockedByWall(n.idx, downIdx) && !isDownOccupied) candidates.push(downIdx);
              } else {
                const leftC = n.c - 1;
                const leftIdx = n.r * 9 + leftC;
                const isLeftOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === leftIdx);
                if (leftC >= 0 && !isPathBlockedByWall(n.idx, leftIdx) && !isLeftOccupied) candidates.push(leftIdx);
                const rightC = n.c + 1;
                const rightIdx = n.r * 9 + rightC;
                const isRightOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === rightIdx);
                if (rightC < 9 && !isPathBlockedByWall(n.idx, rightIdx) && !isRightOccupied) candidates.push(rightIdx);
              }
            }
          } else {
            candidates.push(n.idx);
          }
        }
      }
    }
  }
  return candidates;
}

export interface LiveToast {
  id: string;
  fromUsername: string;
  roomId: string;
  type: 'invite' | 'friend_request';
  notifId: string;
  fullNotif: GameInviteNotification;
}
import { safeStorage } from "../services/storage";
import { Lobbies } from "../components/common/Views/Lobbies";
import { AnimatedBackground } from "../components/common/Layout/AnimatedBackground";
import { Board } from "../components/common/Core/Board";
import { Dice } from "../components/common/Core/Dice";
import { Settings } from "../components/common/Features/Settings";
import { ProfileModal } from "../components/common/Modals/ProfileModal";
import { PermissionChecker } from "../components/common/System/PermissionChecker";
import { GameInfoModal } from "../components/common/Modals/GameInfoModal";
import { AdminControlsModal } from "../components/common/Admin/AdminControlsModal";
import { Color, GameState, Player } from "../types";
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
  playNotificationSound,
  playMessageChime,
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
  Volume2,
  VolumeX,
  ArrowLeftRight,
  Settings as SettingsIcon,
  ShieldAlert,
  X,
  Smile,
  HelpCircle,
  Info,
} from "lucide-react";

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


// How long a flying reaction sticker stays on screen, counted from
// when this client first OBSERVES it (optimistic send, or the poll
// that first carries it) — not from the sender's timestamp. The old
// "timestamp + 1.2s" window was almost always already over by the
// time the 1s poll delivered the reaction, so stickers were
// effectively invisible to sender and receiver alike.
export const REACTION_DISPLAY_MS = 2500;
// On the first observation batch after entering a room, a reaction
// whose timestamp is long past is stale state left in the room (sent
// before we joined / reloaded), not a fresh send: mark it seen
// without showing it. Later batches are not
// stale-checked — a new key appearing mid-game is a fresh send by
// definition, whatever the sender's clock says.
const REACTION_STALE_MS = 15000;

export interface VisibleReaction {
  key: string;
  targetColor: Color;
  stickerId: string;
  emoji: string;
  senderColor?: Color;
  imageUrl?: string;
  timestamp: number;
}

export function useMainGameLogic() {
  const { t } = useLanguage();
  // Localized color names for lastAction feed strings.
  const colorName = (c: Color | string): string => {
    switch (c) {
      case 'red': return t.game_colorRed;
      case 'green': return t.game_colorGreen;
      case 'yellow': return t.game_colorYellow;
      case 'blue': return t.game_colorBlue;
      default: return String(c);
    }
  };
  const lastAttemptedUpdatedAtRef = useRef<number>(0);
  const lastAttemptTimeRef = useRef<number>(0);
  // Admin console (v1.1): is_admin comes from the session user (/me).
  // In-game admin controls (force dice, Memory peek, pause) are gated on it.
  const [isAdmin, setIsAdmin] = useState(false);
  const [userId, setUserId] = useState<string | null>(() => {
    return safeStorage.getItem("ludo_active_user_id") || null;
  });
  const [gameState, setGameState] = useState<GameState | null>(() => {
    try {
      const savedOffline = safeStorage.getItem("ludo_offline_game_state");
      if (savedOffline) {
        const parsed = JSON.parse(savedOffline);
        if (parsed && parsed.isOffline && parsed.status === 'playing') {
          return parsed;
        }
      }
    } catch {}
    return null;
  });
  const [myColor, setMyColor] = useState<Color | null>(() => {
    return (safeStorage.getItem("ludo_active_color") as Color) || null;
  });
  const [activeRoomId, setActiveRoomId] = useState<string | null>(() => {
    return safeStorage.getItem("ludo_active_room_id");
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showResultsScreen, setShowResultsScreen] = useState(false);
  const [timeLeft, setTimeLeft] = useState(20);
  const [dotsLineMode, setDotsLineMode] = useState<'h' | 'v'>('h');
  const [showLeaveWarning, setShowLeaveWarning] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: "", message: "", onConfirm: () => {} });
  const [friends, setFriends] = useState<any[]>([]);
  const [sentInvites, setSentInvites] = useState<Record<string, boolean>>({});
  const [volumeLevel, setLocalVolumeLevel] = useState(getVolume());
  const [muted, setLocalMuted] = useState(isMuted());
  const [soundSettings, setLocalSoundSettings] = useState(getSoundConfig());
  const updateSoundConfig = (
    key: "music" | "game" | "ui",
    val: boolean,
  ) => {
    setSoundConfig(key, val);
    setLocalSoundSettings({ ...getSoundConfig() });
  };
  const [showSettings, setShowSettings] = useState(false);
  const [showAdminControls, setShowAdminControls] = useState(false);
  const [showGameRules, setShowGameRules] = useState(false);
  const [showForceDicePanel, setShowForceDicePanel] = useState(true);
  const [clickedProfile, setClickedProfile] = useState<any | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isDrawCooldown, setIsDrawCooldown] = useState(false);
  const [showMemoryHints, setShowMemoryHints] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const [selectedDiceSkin, setSelectedDiceSkin] = useState<string>(
    () => safeStorage.getItem("diceSkinSelected") || "classic",
  );

  // v1.4.13: the dice skin was the one skin with no live sync here.
  // Board (board/border/coin) and Shogi/ChessBoard (piece presets)
  // all re-read storage on their *Changed events, and the app theme
  // has its listener just below — but selectedDiceSkin was only read
  // once at mount, so a dice skin equipped in the lobby after app
  // start stayed stale in-game (MainGame passes this state to <Dice>
  // as the fallback whenever the turn player's record has no skin).
  // The shop dispatches 'diceSkinChanged' on every equip/reset.
  useEffect(() => {
    const handleDiceSkinChanged = () => {
      setSelectedDiceSkin(safeStorage.getItem("diceSkinSelected") || "classic");
    };
    window.addEventListener("diceSkinChanged", handleDiceSkinChanged);
    return () => {
      window.removeEventListener("diceSkinChanged", handleDiceSkinChanged);
    };
  }, []);

  const [activeReactTargetColor, setActiveReactTargetColor] =
    useState<Color | null>(null);
  const [isDiceSpinning, setIsDiceSpinning] = useState(false);
  const lastProcessedUpdatedAtRef = useRef<number | null>(null);
  // v1.4.23: highest room version applied to the screen. Own-move
  // responses (nj-room-state event) and polls both check against it so a
  // slow poll can never overwrite a newer state.
  const lastAppliedRoomVersionRef = useRef<number>(-1);
  const prevHasRolledRef = useRef<boolean>(false);

  const [pageTheme, setPageTheme] = useState<string>("dark");
  const [globalSettings, setGlobalSettings] = useState<any>({});
  const [activeThemeTemplate, setActiveThemeTemplate] = useState<string>(
    () => safeStorage.getItem("themeTemplateSelected") || "default",
  );

  useEffect(() => {
    const handleThemeChanged = () => {
      const currentTheme =
        safeStorage.getItem("themeTemplateSelected") || "default";
      setActiveThemeTemplate(currentTheme);
    };
    window.addEventListener("themeTemplateChanged", handleThemeChanged);
    return () => {
      window.removeEventListener("themeTemplateChanged", handleThemeChanged);
    };
  }, []);

  useEffect(() => {
    let theme = activeThemeTemplate;
    if (theme === "light") theme = "light-clean";
    else if (theme === "cyber") theme = "cyber-neon";
    else if (theme === "glass") theme = "glass-ui";
    else if (theme === "royal") theme = "royal-gold";
    else if (theme === "wooden") theme = "wooden-walnut";
    document.documentElement.setAttribute("data-theme", theme || "default");
  }, [activeThemeTemplate]);

  // Track last dice value rolled for each color to prevent resetting/spinning when turn switches
  const [lastDiceValues, setLastDiceValues] = useState<Record<Color, number>>({
    red: 1,
    green: 1,
    yellow: 1,
    blue: 1,
  });

  // Lobby music control
  useEffect(() => {
    playLobbyMusic();
  }, [gameState]);

  useEffect(() => {
    const handleFirstInteraction = () => {
      resumeAudioContext();
      playLobbyMusic();
    };
    window.addEventListener("click", handleFirstInteraction);
    window.addEventListener("touchstart", handleFirstInteraction);
    return () => {
      window.removeEventListener("click", handleFirstInteraction);
      window.removeEventListener("touchstart", handleFirstInteraction);
    };
  }, []);

  useEffect(() => {
    if (gameState?.status === "finished") {
      // v1.2.2: the Worker just paid match rewards — drop the cached
      // session user so the lobby / results show the new balance.
      // notifyBalanceChanged also broadcasts nj-balance-refresh, which
      // covers finishes that arrive via polling (opponent's last move)
      // rather than our own mutation response.
      notifyBalanceChanged();
      const isDelayedGame = (gameState.gameType === "xox" || gameState.gameType === "connect4") && gameState.winner;
      if (isDelayedGame) {
        const timer = setTimeout(() => {
          setShowResultsScreen(true);
        }, 3000);
        return () => clearTimeout(timer);
      } else {
        setShowResultsScreen(true);
      }
    } else {
      // Any non-finished status hides the podium: 'playing' (restart) and
      // 'waiting' (left and joined another room). The old code only reset
      // on 'playing', so after one finished game the podium stayed up in
      // every new room until a page reload (Kotaro, 2026-12-11).
      setShowResultsScreen(false);
    }
  }, [gameState?.status, gameState?.gameType, gameState?.winner]);

  const lastReactionTimesRef = useRef<Record<Color, number>>({
    red: 0,
    green: 0,
    yellow: 0,
    blue: 0,
  });

  // Flying stickers currently on screen, one per target color. Kept
  // outside gameState so room polls (which may not carry our just-sent
  // reaction yet) can never erase the optimistic display.
  const [visibleReactions, setVisibleReactions] = useState<
    Partial<Record<Color, VisibleReaction>>
  >({});
  // Dedup keys `${targetColor}:${timestamp}` already shown (or judged
  // stale). The same reaction arriving on later polls is ignored, so
  // it does not re-fly. The sender records
  // its own key at send time and sends that exact timestamp to the
  // server, so the polled echo is recognised as the same reaction.
  const seenReactionKeysRef = useRef<Set<string>>(new Set());
  const reactionTimersRef = useRef<Partial<Record<Color, ReturnType<typeof setTimeout>>>>({});

  const showReaction = (
    targetColor: Color,
    reaction: { stickerId: string; emoji: string; senderColor?: Color; imageUrl?: string; timestamp: number },
    opts: { staleCheck?: boolean } = {},
  ) => {
    const key = `${targetColor}:${reaction.timestamp}`;
    if (seenReactionKeysRef.current.has(key)) return;
    seenReactionKeysRef.current.add(key);
    // Bound the set over a long session; oldest keys are the least
    // likely to be re-polled.
    if (seenReactionKeysRef.current.size > 200) {
      const oldest = seenReactionKeysRef.current.values().next().value;
      if (oldest !== undefined) seenReactionKeysRef.current.delete(oldest);
    }
    lastReactionTimesRef.current[targetColor] = Math.max(
      lastReactionTimesRef.current[targetColor] || 0,
      reaction.timestamp,
    );
    if (opts.staleCheck && Date.now() - reaction.timestamp > REACTION_STALE_MS) {
      return; // stale room state: seen, but not shown
    }
    setVisibleReactions((prev) => ({
      ...prev,
      [targetColor]: { ...reaction, key, targetColor },
    }));
    const existing = reactionTimersRef.current[targetColor];
    if (existing) clearTimeout(existing);
    reactionTimersRef.current[targetColor] = setTimeout(() => {
      setVisibleReactions((prev) => {
        if (prev[targetColor]?.key !== key) return prev;
        const next = { ...prev };
        delete next[targetColor];
        return next;
      });
    }, REACTION_DISPLAY_MS);
  };

  // Observe reactions arriving via polling / mutation responses.
  // First sighting flies; repeats are deduped in showReaction.
  const staleCheckedRoomsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const reactions = gameState?.reactions;
    if (!reactions) return;
    const roomKey = gameState?.roomId || "offline";
    const firstBatchInRoom = !staleCheckedRoomsRef.current.has(roomKey);
    staleCheckedRoomsRef.current.add(roomKey);
    (["red", "green", "yellow", "blue"] as Color[]).forEach((col) => {
      const r = reactions[col];
      if (r) showReaction(col, r, { staleCheck: firstBatchInRoom });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState?.reactions]);

  useEffect(() => () => {
    (Object.values(reactionTimersRef.current) as (ReturnType<typeof setTimeout> | undefined)[])
      .forEach((timer) => {
        if (timer) clearTimeout(timer);
      });
  }, []);

  // Real-time notifications state & listener
  const [notifications, setNotifications] = useState<GameInviteNotification[]>(
    [],
  );
  const [showNotificationsDropdown, setShowNotificationsDropdown] =
    useState(false);

  // Active real-time floating in-game toasts inside room
  const [activeToasts, setActiveToasts] = useState<LiveToast[]>([]);
  const knownNotifIdsRef = useRef<Set<string>>(new Set());
  const isFirstNotifLoadRef = useRef(true);

  // v1.2: subscribe to notifications while in a game — new invites and
  // friend requests pop up as floating toasts (first load is silent).
  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setActiveToasts([]);
      isFirstNotifLoadRef.current = true;
      return;
    }
    const unsubscribe = subscribeNotifications(userId, (list) => {
      setNotifications(list);
      if (isFirstNotifLoadRef.current) {
        knownNotifIdsRef.current = new Set(list.map((n) => n.id));
        isFirstNotifLoadRef.current = false;
        return;
      }
      // Gift coins are credited at send time — refresh the balance cache
      // so the lobby capsule is correct when we return.
      const freshGifts = list.filter((n) => n.type === 'gift' && !knownNotifIdsRef.current.has(n.id));
      if (freshGifts.length > 0) {
        freshGifts.forEach((n) => knownNotifIdsRef.current.add(n.id));
        notifyBalanceChanged();
      }
      const fresh = list.filter(
        (n) => n.status === 'pending'
          && (n.type === 'invite' || n.type === 'friend_request')
          && !knownNotifIdsRef.current.has(n.id),
      );
      if (fresh.length > 0) {
        knownNotifIdsRef.current = new Set(list.map((n) => n.id));
        playNotificationSound();
        setActiveToasts((prev) => [
          ...prev,
          ...fresh.map((n) => ({
            id: `toast-${n.id}`,
            fromUsername: n.fromUsername,
            roomId: n.roomId,
            type: n.type as 'invite' | 'friend_request',
            notifId: n.id,
            fullNotif: n,
          })),
        ]);
      }
    });
    return unsubscribe;
  }, [userId, !!gameState]);

  const handleAcceptInvite = async (notif: GameInviteNotification) => {
    try {
      if (!userId) return;

      if (notif.type === 'friend_request') {
        const myUsername = (await getSessionUser().catch(() => null))?.username || t.game_playerFallback;
        try {
          await acceptFriendRequest(
            userId,
            myUsername,
            notif.fromUid,
            notif.fromUsername,
            notif.id
          );
          // Reload friends catalog
          const list = await getFriendsList(userId);
          setFriends(list);
        } catch (err) {
          console.error("Accept friend request error:", err);
        }
        return;
      }

      // It's a game invite!
      const targetRoomId = notif.roomId.toUpperCase();
      
      // If we are currently in another room/game, let's leave it first
      if (activeRoomId) {
        try {
          await leaveRoom(activeRoomId, myColor || undefined);
        } catch (e) {
          console.error("Error leaving active room to join invited room:", e);
        }
      }

      const myUsername = (await getSessionUser().catch(() => null))?.username || t.game_playerFallback;
      await handleJoinRoom(myUsername, targetRoomId);
      await updateNotificationStatus(userId, notif.id, 'accepted');
    } catch (err) {
      console.error("Accept invite error:", err);
    }
  };

  const handleRejectInvite = async (notif: GameInviteNotification) => {
    try {
      if (!userId) return;
      await updateNotificationStatus(userId, notif.id, 'rejected');
    } catch (err) {
      console.error("Reject invite error:", err);
    }
  };

  // v1.2: load the friends list (used for invites + the in-game roster).
  useEffect(() => {
    if (!userId) {
      setFriends([]);
      return;
    }
    getFriendsList(userId)
      .then((list) => setFriends(list))
      .catch(() => {});
  }, [userId, activeRoomId]);

  const prevGameStateRef = useRef<GameState | null>(null);

  // v1.4.0: latest state for the turnless bot ticker below. The
  // ticker's setTimeout chain must survive the 1.5s room polls, so it
  // reads the state from this ref instead of closing over a snapshot
  // that goes stale (and would keep resetting a 3-8s word delay).
  const latestGameStateRef = useRef<GameState | null>(null);
  useEffect(() => {
    latestGameStateRef.current = gameState;
  });

  // State-driven sound effects trigger for all players on the board
  useEffect(() => {
    const oldState = prevGameStateRef.current;
    const newState = gameState;

    // Save current as previous for next comparison
    prevGameStateRef.current = gameState;

    if (!oldState || !newState) return;

    // 0. Detect Game/Match Start
    const startedFromLobby =
      oldState.status === "waiting" && newState.status === "playing";
    const startedFromFinish =
      oldState.status === "finished" && newState.status === "playing";
    const restartedMidGame =
      oldState.status === "playing" &&
      newState.status === "playing" &&
      newState.lastAction === t.game_matchReset &&
      oldState.lastAction !== t.game_matchReset;

    if (startedFromLobby || startedFromFinish || restartedMidGame) {
      if (newState.gameType !== 'snakes') {
        playGameStartSound();
      }
    }

    // Reactions / stickers are observed (shown once) by the
    // dedicated effect next to visibleReactions above.

    // 1. Detect Dice Roll
    const diceChanged = newState.diceValue !== oldState.diceValue;
    const rolledStatusChanged = newState.hasRolled && !oldState.hasRolled;
    if (diceChanged || rolledStatusChanged) {
      playDiceRollSound();
    }

    // 2. Detect Token Movements, Captures, or Reaching Home
    let hasPlayedCaptureSound = false;
    let hasPlayedHomeSound = false;
    let hasPlayedStartLaunchSound = false;
    let maxStepsDiff = 0;

    const colors: Color[] = ["red", "green", "yellow", "blue"];
    colors.forEach((col) => {
      const oldTokens = oldState.tokens?.[col];
      const newTokens = newState.tokens?.[col];
      if (!oldTokens || !newTokens) return;

      for (let i = 0; i < 4; i++) {
        const prev = oldTokens[i];
        const next = newTokens[i];
        if (prev !== undefined && next !== undefined && prev !== next) {
          if (next === -1 && prev > -1) {
            hasPlayedCaptureSound = true;
          } else if (next === 56 && prev < 56) {
            hasPlayedHomeSound = true;
          } else {
            // Check if final destination cell is a safe star cell
            const coord = playerPaths[col]?.[next];
            const isSafe = coord ? isSafeCell(coord.x, coord.y) : false;
            if (isSafe) {
              hasPlayedStartLaunchSound = true;
            } else {
              // Standard move - calculate step difference
              const stepsDiff = next - prev;
              if (stepsDiff > 0) {
                maxStepsDiff = Math.max(maxStepsDiff, stepsDiff);
              }
            }
          }
        }
      }
    });

    if (hasPlayedCaptureSound) {
      playCaptureSound();
    } else if (hasPlayedHomeSound) {
      playHomeSound();
    } else if (hasPlayedStartLaunchSound) {
      playStartLaunchSound();
    } else if (maxStepsDiff > 0 && gameState.gameType !== 'snakes') {
      playStepWalkingSound(maxStepsDiff);
    }
  }, [gameState]);

  // Session check on boot (D1 v1: HttpOnly cookie session, no guest mode).
  // Logged-out users see the login screen (Lobbies); never auto-enter as Guest.
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    getSessionUser()
      .then((me) => {
        if (cancelled) return;
        setUserId(me ? me.uid : null);
        setIsAdmin(me?.is_admin === true);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setUserId(null);
        setIsAdmin(false);
        setIsLoading(false);
      });
    // Global settings (Find Number admin helper etc.) — anyone logged in
    // can read them; only admins can write them via the console.
    getGlobalSettings()
      .then((s) => {
        if (!cancelled && s) setGlobalSettings(s);
      })
      .catch(() => {});
    const onGlobalSettingsChanged = () => {
      getGlobalSettings()
        .then((s) => {
          if (s) setGlobalSettings(s);
        })
        .catch(() => {});
    };
    window.addEventListener("globalAdminSettingsChanged", onGlobalSettingsChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("globalAdminSettingsChanged", onGlobalSettingsChanged);
    };
  }, []);

  // Persist offline game state to localStorage so it survives page reloads seamlessly
  useEffect(() => {
    if (gameState?.isOffline && gameState.status === 'playing') {
      try {
        safeStorage.setItem("ludo_offline_game_state", JSON.stringify(gameState));
      } catch {}
    } else if (!gameState || gameState.status === 'finished') {
      safeStorage.removeItem("ludo_offline_game_state");
    }
  }, [gameState]);

  // Persist user ID to localStorage
  useEffect(() => {
    if (userId) {
      safeStorage.setItem("ludo_active_user_id", userId);
    }
  }, [userId]);

  // Dynamically synchronize myColor to ensure it matches the actual color in players list
  useEffect(() => {
    if (gameState) {
      if (gameState.isOffline) {
        if (gameState.turn !== myColor) {
          setMyColor(gameState.turn);
        }
        return;
      }
      const currentUid = userId || safeStorage.getItem("ludo_active_user_id");
      const storedColor = (safeStorage.getItem("ludo_active_color") as Color);
      if (gameState.players) {
        let foundMyColor: Color | null = null;
        if (currentUid) {
          Object.keys(gameState.players).forEach((key) => {
            const p = gameState.players[key as Color];
            if (p && p.id === currentUid) {
              foundMyColor = key as Color;
            }
          });
        }
        if (!foundMyColor && storedColor && gameState.players[storedColor]) {
          foundMyColor = storedColor;
        }
        if (foundMyColor && foundMyColor !== myColor) {
          setMyColor(foundMyColor);
          safeStorage.setItem("ludo_active_color", foundMyColor);
        }
      }
    }
  }, [gameState, userId, myColor]);

  // Synchronize activeRoomId to localStorage to prevent losing current room during page refresh
  useEffect(() => {
    if (activeRoomId) {
      safeStorage.setItem("ludo_active_room_id", activeRoomId);
    } else {
      safeStorage.removeItem("ludo_active_room_id");
      safeStorage.removeItem("ludo_active_color");
    }
  }, [activeRoomId]);

  // Disconnect, pagehide, offline, and online listeners for active multiplayer matches
  useEffect(() => {
    if (!activeRoomId || !myColor || gameState?.isOffline || gameState?.status !== 'playing') return;

    const handleDisconnect = () => {
      import("../services/network").then(m => m.markPlayerDisconnected(activeRoomId, myColor)).catch(() => {});
    };

    const handleReconnect = () => {
      const activeUid = userId || safeStorage.getItem("ludo_active_user_id") || "";
      if (activeUid || myColor) {
        import("../services/network").then(m => m.reconnectPlayer(activeRoomId, activeUid, myColor || undefined)).catch(() => {});
      }
    };

    window.addEventListener("beforeunload", handleDisconnect);
    window.addEventListener("pagehide", handleDisconnect);
    window.addEventListener("offline", handleDisconnect);
    window.addEventListener("online", handleReconnect);

    return () => {
      window.removeEventListener("beforeunload", handleDisconnect);
      window.removeEventListener("pagehide", handleDisconnect);
      window.removeEventListener("offline", handleDisconnect);
      window.removeEventListener("online", handleReconnect);
    };
  }, [activeRoomId, myColor, userId, gameState?.isOffline, gameState?.status]);

  // Monitor offline / disconnected players for 60s reconnect timeout
  useEffect(() => {
    if (!gameState || gameState.isOffline || gameState.status !== 'playing' || gameState.winner || !gameState.roomId) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const players = gameState.players;
      if (!players) return;

      const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
      const disconnectedPlayers = colorsOrder.filter(c => {
        const p = players[c];
        return p && p.isLeft && !p.forfeited && p.leftAt && (now - p.leftAt >= 60000);
      });

      if (disconnectedPlayers.length === 0) return;

      // To prevent race conditions / duplicate writes, only the first active connected player triggers the timeout function
      const activeConnected = colorsOrder.filter(c => players[c] && !players[c]?.isLeft && !players[c]?.forfeited);
      const firstActiveColor = activeConnected[0];
      const firstActivePlayer = firstActiveColor ? players[firstActiveColor] : null;

      const isFirstActiveConnected = Boolean(
        userId && firstActivePlayer && firstActivePlayer.id === userId
      );

      if (isFirstActiveConnected) {
        disconnectedPlayers.forEach((discColor) => {
          import("../services/network").then(m => m.handleDisconnectTimeout(gameState.roomId, discColor)).catch(() => {});
        });
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [gameState?.status, gameState?.winner, gameState?.players, gameState?.roomId, gameState?.isOffline, userId]);



  // Skip turn if it is currently an offline player's turn in 3 or 4 player games
  // REMOVED: This was causing an endless write loop when all players are left. Auto-play handles this now.

  // Trigger confetti / fireworks when the match concludes
  useEffect(() => {
    let audioLoop: any = null;
    let interval: any;
    let myCanvas: HTMLCanvasElement | null = null;

    const isDraw = gameState?.status === "finished" && !gameState?.winner && (!gameState?.winners || gameState?.winners.length === 0);
    if (isDraw) {
      playDrawSound();
    } else if (gameState?.status === "finished" || gameState?.winner) {
      audioLoop = playFireworksSound(true);

      // Fire confetti celebration using canvas-confetti
      const defaults = {
        startVelocity: 30,
        spread: 360,
        ticks: 60,
        zIndex: 10000,
      };

      const fireConfetti = confetti;

      interval = setInterval(function () {
        const particleCount = 25; // Continuous celebration
        fireConfetti(
          Object.assign({}, defaults, {
            particleCount,
            origin: { x: Math.random(), y: Math.random() - 0.2 },
          }),
        );
      }, 250);
    }

    return () => {
      if (interval) clearInterval(interval);
      try {
        (confetti as any).reset();
      } catch (e) {}
      if (audioLoop) {
        audioLoop.pause();
        audioLoop.currentTime = 0;
      }
      if (myCanvas && myCanvas.parentNode) {
        myCanvas.parentNode.removeChild(myCanvas);
      }
    };
  }, [gameState?.status, gameState?.winner]);

  // Trigger match rewards processing on match end
  useEffect(() => {
    if (gameState?.status === "finished") {
      if (gameState.roomId && !gameState.rewardsProcessed && !gameState.isOffline) {
        processMatchRewards(gameState.roomId, gameState).catch((err) => {
          console.error("Error processing online match rewards:", err);
        });
      } else if (gameState.isOffline && !gameState.rewardsProcessed) {
        // D1 v1: offline matches no longer grant coins/EXP — there is no
        // server to credit them and profile settings are not available in v1.
        setGameState(prev => prev ? { ...prev, rewardsProcessed: true } : prev);
      }
    }
  }, [gameState?.status, gameState?.roomId, gameState?.rewardsProcessed, gameState?.isOffline, userId]);

  // Subscribe to room updates in real time once joined
  useEffect(() => {
    if (!activeRoomId) return;

    lastAppliedRoomVersionRef.current = -1;
    const unsubscribe = subscribeToRoom(
      activeRoomId,
      (newState, version) => {
        if (newState) {
          if (version !== undefined) {
            if (version <= lastAppliedRoomVersionRef.current) return;
            lastAppliedRoomVersionRef.current = version;
          }
          setGameState(newState);

          // Re-calculate my current client-side color in case I joined previously or reloaded
          if (newState.players) {
            const storedColor = (safeStorage.getItem("ludo_active_color") as Color) || myColor;
            const currentUid = userId || safeStorage.getItem("ludo_active_user_id");

            let foundMyColor: Color | null = null;

            // 1. Try finding by matching currentUid
            if (currentUid) {
              Object.keys(newState.players).forEach((key) => {
                const p = newState.players[key as Color];
                if (p && p.id === currentUid) {
                  foundMyColor = key as Color;
                }
              });
            }

            // 2. If not found by UID, check if storedColor exists in the room
            if (!foundMyColor && storedColor && newState.players[storedColor]) {
              const p = newState.players[storedColor];
              if (p && (!p.id || (currentUid && p.id === currentUid) || p.isLeft)) {
                foundMyColor = storedColor;
              }
            }

            if (foundMyColor) {
              setMyColor(foundMyColor);
              safeStorage.setItem("ludo_active_color", foundMyColor);

              // If player is marked as disconnected (e.g. after page reload or temporary network blip), automatically reconnect them!
              const myPlayer = newState.players[foundMyColor];
              if (myPlayer && myPlayer.isLeft && !myPlayer.forfeited && (currentUid || foundMyColor) && newState.status === 'playing') {
                import("../services/network").then(m => {
                  m.reconnectPlayer(activeRoomId, currentUid || myPlayer.id, foundMyColor!).catch(() => {});
                });
              }
            } else if (!newState.isOffline && currentUid) {
              // Only kick if user was explicitly banned from the room
              if (newState.bannedUsers?.includes(currentUid)) {
                setActiveRoomId(null);
                setMyColor(null);
                setGameState(null);
                setShowResultsScreen(false);
                safeStorage.removeItem("ludo_active_room_id");
                safeStorage.removeItem("ludo_active_color");
                setError(t.game_errorKicked);
                return;
              }
            }
          }
        } else {
          // Room was disbanded or deleted
          // If the game was already marked finished, preserve the current local gameState
          // so that the victory pod/scoreboard remains interactable until they click 'Main Menu'!
          setGameState((prev) => {
            if (prev && prev.status === "finished") {
              return prev;
            }
            // Normal cleanup
            setActiveRoomId(null);
            setMyColor(null);
            setShowResultsScreen(false);
            setError(t.game_errorRoomInactive);
            return null;
          });
        }
      },
      (err) => {
        console.error("Subscription error:", err);
        setError(getFriendlyErrorMessage(err));
      },
    );

    return () => unsubscribe();
  }, [activeRoomId, userId]);

  // v1.4.23: apply our own mutation responses immediately (move / dice /
  // patch / start / game-type), without waiting for the next poll.
  useEffect(() => {
    if (!activeRoomId) return;
    const onRoomState = (e: Event) => {
      const detail = (e as CustomEvent).detail as
        | { roomId: string; version: number; state: GameState }
        | undefined;
      if (!detail || detail.roomId !== activeRoomId) return;
      if (detail.version <= lastAppliedRoomVersionRef.current) return;
      lastAppliedRoomVersionRef.current = detail.version;
      setGameState(detail.state);
    };
    window.addEventListener("nj-room-state", onRoomState);
    return () => window.removeEventListener("nj-room-state", onRoomState);
  }, [activeRoomId]);

  // Synchronize 3D dice spinning time on all clients
  useEffect(() => {
    if (!gameState) return;
    if (!gameState.roomId && !gameState.isOffline) return;

    const becameRolled = !!gameState.hasRolled && !prevHasRolledRef.current;
    prevHasRolledRef.current = !!gameState.hasRolled;

    if (becameRolled) {
      setIsDiceSpinning(true);
      const spinTimer = setTimeout(() => {
        setIsDiceSpinning(false);
      }, 1500); // 1.5s visual spin
      return () => clearTimeout(spinTimer);
    } else if (!gameState.hasRolled) {
      setIsDiceSpinning(false);
    }
  }, [
    gameState?.hasRolled,
    gameState?.roomId,
    gameState?.isOffline,
  ]);

  // Synchronize lastDiceValues per player to keep their dice faces static when turns switch
  useEffect(() => {
    if (gameState && gameState.status === "playing") {
      const currentTurn = gameState.turn;
      const diceVal = gameState.diceValue;
      if (gameState.hasRolled && diceVal >= 1 && diceVal <= 6) {
        setLastDiceValues((prev) => ({
          ...prev,
          [currentTurn]: diceVal,
        }));
      }
    } else if (gameState?.status === "waiting") {
      setLastDiceValues({ red: 1, green: 1, yellow: 1, blue: 1 });
    }
  }, [
    gameState?.turn,
    gameState?.diceValue,
    gameState?.hasRolled,
    gameState?.status,
  ]);

  // Handle auto-passing of turn (REMOVED to save write quota)
  useEffect(() => {
    // Players must now pass turn manually if no moves are possible.
  }, []);

  // Start offline / pass & play local show match
  const handleStartOfflineGame = (
    playersInput: { name: string; color: Color }[],
    requireSixToOpen: boolean = true,
    doubleTokenSafeBlock: boolean = false,
    requireKillToEnterHome: boolean = false,
    oneCoinOutside: boolean = false,
    gameType: any = 'ludo',
  ) => {
    resumeAudioContext();
    if (gameType !== 'snakes') {
      playGameStartSound();
    }

    const initialPlayers: Record<Color, Player | null> = {
      red: null,
      green: null,
      yellow: null,
      blue: null,
      };
    const localDiceSkin = safeStorage.getItem("diceSkinSelected") || "classic";
    const localCoinSkin = safeStorage.getItem("coinSkinSelected") || "classic";

    playersInput.forEach((p, idx) => {
      initialPlayers[p.color] = {
        id: `offline-${p.color}`,
        name: p.name || formatStr(t.game_playerName, { n: idx + 1 }),
        color: p.color,
        isHost: idx === 0,
        diceSkin: localDiceSkin,
        coinSkin: localCoinSkin,
        hasKilled: false,
      };
    });

    const initialTokenState = gameType === 'snakes'
      ? [1, -1, -1, -1]
      : (oneCoinOutside ? [0, -1, -1, -1] : [-1, -1, -1, -1]);
        const initialTokens: Record<Color, number[]> = {
        red: playersInput.some((p) => p.color === "red") ? [...initialTokenState] : [-1, -1, -1, -1],
        green: playersInput.some((p) => p.color === "green") ? [...initialTokenState] : [-1, -1, -1, -1],
        yellow: playersInput.some((p) => p.color === "yellow") ? [...initialTokenState] : [-1, -1, -1, -1],
        blue: playersInput.some((p) => p.color === "blue") ? [...initialTokenState] : [-1, -1, -1, -1],
      };

    // Randomize first turn for offline play to ensure fairness
    const activeColors = playersInput.map((p) => p.color);
    const orderedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => playersInput.some(p => p.color === c));
    const bottomColor = orderedColors[0] || 'red';
    const topColor = orderedColors[1] || 'blue';

    let startingTurn = activeColors[Math.floor(Math.random() * activeColors.length)] || playersInput[0].color;
    if (gameType === 'chess' || gameType === 'checkers') {
      startingTurn = bottomColor; // White / Bottom Color always starts
    }

    
    const isReversi = gameType === 'reversi';
    const isGomoku = gameType === 'gomoku';
    const isMemory = gameType === 'memory';
    const isDots = gameType === 'dots';
    let reversiBoard = undefined;
    if (isReversi) {
      reversiBoard = Array(64).fill(null);
      const topC = topColor;
      const botC = bottomColor;
      reversiBoard[27] = botC; reversiBoard[28] = topC; reversiBoard[35] = topC; reversiBoard[36] = botC;
    }
    const memoryCards = [];
    if (isMemory) {
      for (let i = 0; i < 18; i++) { memoryCards.push(i, i); }
      for (let i = memoryCards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [memoryCards[i], memoryCards[j]] = [memoryCards[j], memoryCards[i]];
      }
    }

    const initialCheckersBoard = Array(64).fill(null);
    if (gameType === 'checkers') {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 === 1) {
            if (r < 3) {
              initialCheckersBoard[r * 8 + c] = topColor + '_p';
            } else if (r > 4) {
              initialCheckersBoard[r * 8 + c] = bottomColor + '_p';
            }
          }
        }
      }
    }

    const state: GameState = {
      roomId: "OFFLINE_MATCH",
      status: "playing",
      players: initialPlayers,
      turn: startingTurn,
      diceValue: 1,
      hasRolled: false,
      tokens: initialTokens,
      winner: null,
      winners: [],
      consecutiveSixes: 0,
      lastAction: formatStr(t.game_localMatchStarted, { game: gameType === 'snakes' ? 'Snakes & Ladders' : gameType === 'xox' ? 'Tic-Tac-Toe' : gameType === 'checkers' ? 'Checkers' : gameType === 'reversi' ? 'Reversi' : gameType === 'gomoku' ? 'Gomoku' : gameType === 'memory' ? 'Memory' : gameType === 'connect4' ? 'Connect4' : gameType === 'chess' ? 'Chess' : gameType === 'find' ? 'Find Number' : gameType === 'sos' ? 'SOS' : 'Ludo' }), 
      updatedAt: Date.now(),
      isOffline: true,
      requireSixToOpen,
      doubleTokenSafeBlock,
      requireKillToEnterHome,
      oneCoinOutside,
      gameType,
      xoxBoard: gameType === 'xox' ? Array(9).fill(null) : undefined,
      xoxXPlayer: gameType === 'xox' ? startingTurn : undefined,
      checkersBoard: gameType === 'checkers' ? initialCheckersBoard : undefined,
      reversiBoard: isReversi ? reversiBoard : undefined,
      gomokuBoard: isGomoku ? Array(225).fill(null) : undefined,
      memoryCards: isMemory ? memoryCards : undefined,
      memoryRevealed: isMemory ? Array(36).fill(false) : undefined,
      memoryFlipped: isMemory ? [] : undefined,
      memoryScores: isMemory ? { red: 0, green: 0, yellow: 0, blue: 0 } : undefined,
      memoryPreviewEndsAt: isMemory ? Date.now() + 10_000 : undefined,
            dotsHorizontal: isDots ? Array(30).fill(false) : undefined,
      dotsVertical: isDots ? Array(30).fill(false) : undefined,
      dotsBoxes: isDots ? Array(25).fill(null) : undefined,
      dotsScores: isDots ? { red: 0, green: 0, yellow: 0, blue: 0 } : undefined,
      bingoCards: gameType === 'bingo' ? (() => { 
        const obj = {};
        Object.keys(initialPlayers).forEach(c => {
          if (initialPlayers[c]) {
            const nums = Array.from({ length: 25 }, (_, i) => i + 1);
            for (let i = nums.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [nums[i], nums[j]] = [nums[j], nums[i]];
            }
            obj[c] = nums;
          }
        });
        return obj;
      })() : undefined,
      bingoScores: gameType === 'bingo' ? { red: 0, green: 0, yellow: 0, blue: 0 } : undefined,
      bingoDrawn: gameType === 'bingo' ? [] : undefined,
      findBoard: gameType === 'find' ? (() => {
        const nums = Array.from({ length: 100 }, (_, i) => i + 1);
        for (let i = nums.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [nums[i], nums[j]] = [nums[j], nums[i]];
        }
        return nums;
      })() : undefined,
      findCurrentNumber: gameType === 'find' ? Math.floor(Math.random() * 100) + 1 : undefined,
      findScores: gameType === 'find' ? { red: 0, green: 0, yellow: 0, blue: 0 } : undefined,
      findClaimed: gameType === 'find' ? {} : undefined,
      sosBoard: gameType === 'sos' ? Array(100).fill(null) : undefined,
      sosScores: gameType === 'sos' ? { red: 0, green: 0, yellow: 0, blue: 0 } : undefined,
      sosLines: gameType === 'sos' ? [] : undefined,
      quoridorPawns: gameType === 'quoridor' ? (() => {
        const sortedActive = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => activeColors.includes(c));
        return sortedActive.length === 2 
          ? { 
              [sortedActive[0]]: 76, 
              [sortedActive[1]]: 4, 
              ...((['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => !sortedActive.includes(c)).reduce((acc, c) => ({ ...acc, [c]: -1 }), {})) 
            }
          : { red: 76, yellow: 4, green: 36, blue: 44 };
      })() : undefined,
      quoridorWalls: gameType === 'quoridor' ? [] : undefined,
      quoridorWallsLeft: gameType === 'quoridor' ? { red: 10, green: 10, yellow: 10, blue: 10 } : undefined,
      ...(() => {
        if (gameType !== 'word') return {};
        const wl = generateRandomAnimalWords();
        return {
          wordGrid: generateWordGrid(wl),
          wordList: wl,
          wordFound: {},
          wordScores: { red: 0, green: 0, yellow: 0, blue: 0 },
          wordCurrentWord: wl[0],
          wordClaimedCells: {},
        };
      })(),
    };

    setMyColor(startingTurn); // Sync active turn local tracking color
    setLastDiceValues({ red: 1, green: 1, yellow: 1, blue: 1 });
    setGameState(state);
  };

  // Offline local roll dice
  const handleOfflineRollDice = () => {
    if (!gameState || gameState.status !== "playing" || gameState.hasRolled)
      return;
    if (gameState.players[gameState.turn]?.isPaused) return;

    // Play normal dice rolling audio feedback
    playDiceRollSound();

    const val = gameState.adminForcedValue || Math.floor(Math.random() * 6) + 1;
    const color = gameState.turn;
    const is6 = val === 6;
    const nextConsecSixes = is6 ? (gameState.consecutiveSixes || 0) + 1 : 0;

    setGameState((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        adminForcedValue: null,
        diceValue: val,
        hasRolled: true,
        consecutiveSixes: nextConsecSixes,
        lastAction: formatStr(t.game_rolledA, { color: colorName(color).toUpperCase(), val }),
        updatedAt: Date.now(),
      };
    });
  };

  // Offline local auto-pass turn
  const handleOfflinePassTurn = () => {
    if (!gameState || !gameState.hasRolled) return;
    const color = gameState.turn;
    const consec = gameState.consecutiveSixes || 0;
    const mustPassThreeSixes = consec >= 3;
    const nextT = getNextTurn(
      color,
      gameState.players,
      gameState.winners || [],
    );

    let actionLabel = "";
    if (mustPassThreeSixes) {
      actionLabel = formatStr(t.game_rolledThreeSixes, { color: colorName(color).toUpperCase(), next: colorName(nextT).toUpperCase() });
    } else {
      actionLabel = formatStr(t.game_rolledNoMoves, { color: colorName(color).toUpperCase(), val: gameState.diceValue, next: colorName(nextT).toUpperCase() });
    }

    // Pass turn -> change virtual current player
    setMyColor(nextT);

    setGameState((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        hasRolled: false,
        turn: nextT,
        consecutiveSixes: mustPassThreeSixes ? 0 : consec,
        lastAction: actionLabel,
        updatedAt: Date.now(),
      };
    });
  };

  // Offline local token movement logic (performs fully functional standard Ludo captures and goal runs)

  // Reset/Restart offline local arena
  const handleOfflineRestart = () => {
    setGameState((prev) => {
      if (!prev) return null;

      const initialTokenState = prev.gameType === 'snakes'
        ? [1, -1, -1, -1]
        : (prev.oneCoinOutside ? [0, -1, -1, -1] : [-1, -1, -1, -1]);
      const initialTokens: Record<Color, number[]> = {
        red: prev.players.red ? [...initialTokenState] : [-1, -1, -1, -1],
        green: prev.players.green ? [...initialTokenState] : [-1, -1, -1, -1],
        yellow: prev.players.yellow ? [...initialTokenState] : [-1, -1, -1, -1],
        blue: prev.players.blue ? [...initialTokenState] : [-1, -1, -1, -1],
      };

      const joinedColors = (
        ["red", "green", "yellow", "blue"] as Color[]
      ).filter((c) => prev.players[c] !== null);
      const startingTurn = joinedColors[0] || "red";

      // Reset color tracking
      setMyColor(startingTurn);
      setLastDiceValues({ red: 1, green: 1, yellow: 1, blue: 1 });

      const players = { ...prev.players };
      Object.keys(players).forEach((key) => {
        const p = players[key as Color];
        if (p) {
          players[key as Color] = { ...p, hasKilled: false };
        }
      });

      const isWord = prev.gameType === 'word';
      const shuffledWordList = isWord ? generateRandomAnimalWords() : null;

      return {
        ...prev,
        status: "playing",
        turn: startingTurn,
        diceValue: 1,
        hasRolled: false,
        tokens: initialTokens,
        players,
        winner: null,
        winners: [],
        consecutiveSixes: 0,
        lastAction: t.game_matchReset,
        updatedAt: Date.now(),
        wordGrid: isWord && shuffledWordList ? generateWordGrid(shuffledWordList) : prev.wordGrid,
        wordList: isWord ? shuffledWordList : prev.wordList,
        wordFound: isWord ? {} : prev.wordFound,
        wordScores: isWord ? { red: 0, green: 0, yellow: 0, blue: 0 } : prev.wordScores,
        wordCurrentWord: isWord && shuffledWordList ? shuffledWordList[0] : prev.wordCurrentWord,
        wordClaimedCells: isWord ? {} : prev.wordClaimedCells,
        sosBoard: prev.gameType === 'sos' ? Array(100).fill(null) : prev.sosBoard,
        sosScores: prev.gameType === 'sos' ? { red: 0, green: 0, yellow: 0, blue: 0 } : prev.sosScores,
        sosLines: prev.gameType === 'sos' ? [] : prev.sosLines,
        quoridorPawns: prev.gameType === 'quoridor' ? (
          joinedColors.length === 2
            ? {
                [joinedColors[0]]: 76,
                [joinedColors[1]]: 4,
                ...((['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => !joinedColors.includes(c)).reduce((acc, c) => ({ ...acc, [c]: -1 }), {}))
              }
            : { red: 76, yellow: 4, green: 36, blue: 44 }
        ) : prev.quoridorPawns,
        quoridorWalls: prev.gameType === 'quoridor' ? [] : prev.quoridorWalls,
        quoridorWallsLeft: prev.gameType === 'quoridor' ? { red: 10, green: 10, yellow: 10, blue: 10 } : prev.quoridorWallsLeft,
      };
    });
  };

  const handleCreateRoom = async (
    name: string,
    color: Color,
    roomName: string,
    entryFee: number,
    requireSixToOpen: boolean = false,
    doubleTokenSafeBlock: boolean = false,
    requireKillToEnterHome: boolean = false,
    oneCoinOutside: boolean = false,
    gameType: any = 'ludo',
    snakeRollAfterSix: boolean = false,
    goBoardSize?: 9 | 19,
    matchMode?: import("../types").MatchMode,
  ) => {
    resumeAudioContext();
    setIsLoading(true);
    setError(null);
    try {
      const activeUid = await ensureSignedIn();
      setUserId(activeUid);
      const id = await createRoom(
        name,
        color,
        roomName,
        entryFee,
        requireSixToOpen,
        doubleTokenSafeBlock,
        requireKillToEnterHome,
        oneCoinOutside,
        gameType,
        snakeRollAfterSix,
        undefined,
        goBoardSize,
        matchMode,
      );
      if (id) {
        setMyColor(color); // Host gets chosen color
        setActiveRoomId(id);
        return id;
      } else {
        setError(t.game_errorCreateRoom);
        return null;
      }
    } catch (err: any) {
      if (err instanceof Error && err.message.includes("Insufficient")) {
        setError(getFriendlyErrorMessage(err));
      } else {
        setError(t.game_errorConnectionRetry);
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinRoom = async (
    name: string,
    code: string,
    colorPref?: Color,
  ) => {
    resumeAudioContext();
    setIsLoading(true);
    setError(null);
    try {
      const activeUid = await ensureSignedIn();
      setUserId(activeUid);
      const res = await joinRoom(code, name, colorPref);
      if (res.error) {
        setError(getFriendlyErrorMessage(res.error));
      } else if (res.color) {
        setMyColor(res.color);
        setActiveRoomId(res.roomId || code);
      }
    } catch (err) {
      setError(t.game_errorConnection);
    } finally {
      setIsLoading(false);
    }
  };

  // Quick match: the server already created + started the room;
  // entering is just adopting the seat and room id (the room poll
  // then delivers the playing state like any other room).
  const handleQuickMatchMatched = (roomId: string, color: Color) => {
    resumeAudioContext();
    ensureSignedIn().then((uid) => setUserId(uid)).catch(() => {});
    setError(null);
    setMyColor(color);
    setActiveRoomId(roomId);
  };

  const handleStartGame = async () => {
    resumeAudioContext();
    if (!gameState) return;
    try {
      await startGame(gameState.roomId);
    } catch (e) {
      // Show the server's reason when there is one (v1.4.26 rematch
      // fee 402 names who cannot pay); generic message otherwise.
      const msg = getFriendlyErrorMessage(e);
      setError(msg && msg !== 'version conflict, retry' ? msg : t.game_errorStartGame);
    }
  };

  const handleChangeGameType = async (newGameType: import('../types').GameType) => {
    resumeAudioContext();
    if (!gameState || !gameState.roomId) return;
    try {
      await changeRoomGameType(gameState.roomId, newGameType);
    } catch (e) {
      setError(t.game_errorChangeGame);
    }
  };

  const handleToggleBusy = async (color: Color) => {
    resumeAudioContext();
    if (!gameState) return;

    const player = gameState.players[color];
    if (!player) return;

    const nextBusy = !player.isBusy;

    // Optimistic UI state update immediately
    setGameState((prev) => {
      if (!prev) return null;
      const updatedPlayers = { ...prev.players };
      if (updatedPlayers[color]) {
        updatedPlayers[color] = {
          ...updatedPlayers[color]!,
          isBusy: nextBusy,
        };
      }
      return { ...prev, players: updatedPlayers, updatedAt: Date.now() };
    });

    if (gameState.isOffline || !gameState.roomId) return;

    try {
      const updatedPlayers = { ...gameState.players };
      if (updatedPlayers[color]) {
        updatedPlayers[color] = {
          ...updatedPlayers[color]!,
          isBusy: nextBusy,
        };
      }
      await patchRoom(gameState.roomId, {
        players: updatedPlayers,
        [`players.${color}.isBusy`]: nextBusy,
        updatedAt: Date.now(),
      });
    } catch (err) {
      console.error("Failed to toggle busy:", err);
    }
  };

  const handleAdminTogglePause = async (color: Color | null, isPaused: boolean) => {
    resumeAudioContext();
    if (!gameState || !gameState.roomId) return;
    if (gameState.isOffline) {
      setGameState(prev => {
        if (!prev) return null;
        if (color) {
          const updatedPlayers = { ...prev.players };
          if (updatedPlayers[color]) {
            updatedPlayers[color] = { ...updatedPlayers[color], adminPaused: isPaused };
          }
          let nextTurnColor = prev.turn;
          if (isPaused && prev.turn === color && prev.status === 'playing' && !prev.winner) {
             nextTurnColor = getNextTurn(color, updatedPlayers, prev.winners || []);
          }
          return { ...prev, players: updatedPlayers, turn: nextTurnColor };
        } else {
          return { ...prev, adminPaused: isPaused };
        }
      });
    } else {
      const { toggleAdminPause } = await import("../services/network");
      await toggleAdminPause(gameState.roomId, color, isPaused);
      
      // Auto-skip turn if necessary
      if (color && isPaused && gameState.turn === color && gameState.status === 'playing' && !gameState.winner) {
          const updatedPlayers = { ...gameState.players };
          if (updatedPlayers[color]) {
             updatedPlayers[color] = { ...updatedPlayers[color], adminPaused: isPaused };
          }
          await patchRoom(gameState.roomId, { turn: getNextTurn(color, updatedPlayers, gameState.winners || []) });
      }
    }
  };

  const handleTogglePause = async (color: Color) => {
    resumeAudioContext();
    if (!gameState) return;

    const player = gameState.players[color];
    if (!player) return;

    const nextPaused = !player.isPaused;

    // Optimistic UI state update immediately
    setGameState((prev) => {
      if (!prev) return null;
      const updatedPlayers = { ...prev.players };
      if (updatedPlayers[color]) {
        updatedPlayers[color] = {
          ...updatedPlayers[color]!,
          isPaused: nextPaused,
        };
      }
      return {
        ...prev,
        players: updatedPlayers,
        updatedAt: Date.now(),
      };
    });

    if (gameState.isOffline || !gameState.roomId) return;

    try {
      const updatedPlayers = { ...gameState.players };
      if (updatedPlayers[color]) {
        updatedPlayers[color] = {
          ...updatedPlayers[color]!,
          isPaused: nextPaused,
        };
      }
      await patchRoom(gameState.roomId, {
        players: updatedPlayers,
        [`players.${color}.isPaused`]: nextPaused,
        updatedAt: Date.now(),
      });
    } catch (err) {
      console.error("Failed to toggle pause:", err);
    }
  };


  const {
    handleXoxMove, handleChessMove, handleShogiMove, handleConnect4Move,
    handleReversiMove, handleReversiPass, handleGomokuMove, handleMemoryMove,
    handleFindMove, handleBingoMove, handleDotsMove,
    handleCheckersMove, handleOfflineMoveToken,
    handleGoMove, handleGoPass, handleWordMove, handleQuoridorMove,
    handleSOSMove, handleMahjongMove
  } = useGameMoves(gameState, myColor, activeRoomId, setGameState, setError, setMyColor, globalSettings);

  const handleRollDice = async () => {
    resumeAudioContext();
    if (!gameState) return;
    if (gameState.isOffline) {
      handleOfflineRollDice();
      return;
    }
    if (!myColor) return;
    try {
      await rollDice(gameState.roomId, myColor);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };


  const handleDrawRequest = async () => {
    if (!gameState || !myColor || gameState.status === 'finished' || isDrawCooldown) return;
    
    setIsDrawCooldown(true);
    setTimeout(() => setIsDrawCooldown(false), 10000);

    if (gameState.isOffline) {
      // In offline mode, assume the other local player immediately accepts
      setGameState({
        ...gameState,
        status: 'finished',
        winner: null,
        winners: [],
        drawReason: t.game_drawReasonMutual,
        lastAction: t.game_drawAgreed,
        updatedAt: Date.now()
      });
      return;
    }

    try {
      const newGameState = {
        ...gameState,
        drawOffer: myColor,
        lastAction: formatStr(t.game_drawOfferedAction, { color: colorName(myColor).toUpperCase() }),
        updatedAt: Date.now()
      };
      await patchRoom(gameState.roomId, newGameState as any);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleAcceptDraw = async () => {
    if (!gameState || !myColor || gameState.status === 'finished') return;
    
    try {
      const newGameState = {
        ...gameState,
        status: 'finished',
        winner: null,
        winners: [],
        drawReason: t.game_drawReasonMutual,
        drawOffer: null,
        lastAction: t.game_drawAccepted,
        updatedAt: Date.now()
      };
      await patchRoom(gameState.roomId, newGameState as any);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleDeclineDraw = async () => {
    if (!gameState || !myColor || gameState.status === 'finished') return;
    
    try {
      const newGameState = {
        ...gameState,
        drawOffer: null,
        lastAction: formatStr(t.game_drawDeclinedAction, { color: colorName(myColor).toUpperCase() }),
        updatedAt: Date.now()
      };
      await patchRoom(gameState.roomId, newGameState as any);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleMoveToken = async (color: Color, tokenId: number) => {
    resumeAudioContext();
    if (!gameState) return;
    if (gameState.isOffline) {
      handleOfflineMoveToken(color, tokenId);
      return;
    }
    try {
      await moveToken(gameState.roomId, color, tokenId);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };




  const handleRestart = async () => {
    if (!gameState) return;
    setShowResultsScreen(false);
    if (gameState.isOffline) {
      handleOfflineRestart();
      return;
    }
    try {
      if (gameState.status === "finished") {
        await resetGame(gameState.roomId);
        // Play Again means a new match right away, not just back to the
        // waiting room. Bot-only rooms are already auto-started server-side
        // (v1.4.3), so only start when the room is still waiting (PvP).
        const { room } = await fetchRoom(gameState.roomId);
        if (room?.state?.status === "waiting") {
          await startRoom(gameState.roomId);
        }
      }
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  // Back to the room's waiting lobby: reset the finished room to 'waiting'
  // without starting a new match (host only; the LOBBY button in the podium).
  const handleBackToRoomLobby = async () => {
    if (!gameState || gameState.isOffline) return;
    setShowResultsScreen(false);
    try {
      if (gameState.status === "finished") {
        await resetGame(gameState.roomId);
      }
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleRequestSwap = async (targetColor: Color, targetName: string) => {
    if (!gameState || !myColor) return;
    const myName = gameState.players[myColor]?.name || t.game_someone;
    try {
      await requestColorSwap(
        gameState.roomId,
        myColor,
        targetColor,
        myName,
        targetName,
      );
    } catch (e) {
      console.error("Error asking for color exchange:", e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleAcceptSwap = async () => {
    if (!gameState) return;
    try {
      await acceptColorSwap(gameState.roomId);
    } catch (e) {
      console.error("Error accepting color exchange:", e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleRejectSwap = async () => {
    if (!gameState) return;
    try {
      await rejectColorSwap(gameState.roomId);
    } catch (e) {
      console.error("Error declining color exchange:", e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleLeaveRoom = async () => {
    // Close the victory podium immediately: leaving must not carry the
    // finished-game overlay into the next room (Kotaro, 2026-12-11).
    setShowResultsScreen(false);
    safeStorage.removeItem("ludo_offline_game_state");
    safeStorage.removeItem("ludo_active_room_id");
    safeStorage.removeItem("ludo_active_color");

    if (gameState?.isOffline) {
      setActiveRoomId(null);
      setGameState(null);
      setMyColor(null);
      setError(null);
      setShowLeaveWarning(false);
      return;
    }
    if (gameState && myColor) {
      try {
        await leaveRoom(gameState.roomId, myColor);
      } catch (e) {
        console.error("Error leaving room:", e);
        setError(getFriendlyErrorMessage(e));
      }
    }
    setActiveRoomId(null);
    setGameState(null);
    setMyColor(null);
    setError(null);
    setShowLeaveWarning(false);
  };

  const handleLeaveClick = () => {
    if (gameState && gameState.status === "playing") {
      setShowLeaveWarning(true);
    } else {
      handleLeaveRoom();
    }
  };

  const handleCopyCodeOnly = () => {
    if (!gameState?.roomId) return;
    const codeToShare = gameState.inviteCode || gameState.roomId;
    navigator.clipboard.writeText(codeToShare.toUpperCase());
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = () => {
    if (!gameState?.roomId) return;
    const codeToShare = gameState.inviteCode || gameState.roomId;
    const inviteLink = `${window.location.origin}/?join=${codeToShare.toUpperCase()}`;
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handlePlayReaction = (
    targetColor: Color,
    stickerId: string,
    emoji: string,
    imageUrl?: string,
  ) => {
    const sender = myColor || gameState?.currentTurn || "green";
    // Unique per target even on a double-tap within the same ms, so
    // the second send is not swallowed by the dedup set.
    let now = Date.now();
    while (seenReactionKeysRef.current.has(`${targetColor}:${now}`)) now += 1;

    // Optimistic display on the sender's screen right away. This
    // records the dedup key and lastReactionTimesRef[target], so
    // when the server echo comes back on a later poll (carrying this
    // same timestamp) it does not re-fly — and unlike the old
    // now+10000 block, a genuine reaction to the same target from
    // someone else still shows immediately after.
    showReaction(targetColor, {
      stickerId,
      emoji,
      senderColor: sender,
      imageUrl,
      timestamp: now,
    });

    if (gameState?.isOffline) {
      setGameState((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          reactions: {
            ...prev.reactions,
            [targetColor]: {
              stickerId,
              emoji,
              senderColor: sender,
              timestamp: now,
              ...(imageUrl ? { imageUrl } : {}),
            },
          },
        };
      });
    } else if (gameState?.roomId) {
      sendReaction(gameState.roomId, targetColor, sender, stickerId, emoji, imageUrl, now);
    }
  };

  // Check if player list has at least host
  const getActivePlayersList = () => {
    if (!gameState || !gameState.players) return [];
    return Object.keys(gameState.players)
      .map((key) => gameState.players[key as Color])
      .filter((p) => p !== null && p !== undefined) as any[];
  };

  const isMyTurn =
    gameState?.turn === myColor &&
    gameState?.status === "playing" &&
    !gameState?.winner &&
    !gameState?.players[myColor]?.isPaused &&
    !gameState?.adminPaused &&
    !gameState?.players[myColor]?.adminPaused;
  const isHost = myColor && gameState?.players?.[myColor]?.isHost;
  const activePlayers = getActivePlayersList();

  
  



  




  const triggerAutoRollAndMove = async () => {
    if (!gameState) return;
    try {
      await autoRollAndMove(gameState.roomId, gameState.turn);
    } catch (e) {
      console.error("Auto roll and move failed:", e);
    }
  };

  const triggerAutoMove = async () => {
    if (!gameState) return;
    try {
      await autoMoveToken(gameState.roomId, gameState.turn);
    } catch (e) {
      console.error("Auto move failed:", e);
    }
  };

  const triggerAutoPassNonDiceGame = async () => {
    if (!gameState) return;
    try {
      if (gameState.gameType === 'mahjong') {
        // Discard clock expired: tsumogiri if it is my discard turn.
        // Never auto-pass another seat (the server only accepts moves
        // from the acting seat) and never touch claim/roundEnd.
        const mj = gameState.mahjong;
        if (mj?.phase === 'discard' && mj.drawnTile && mj.myOptions?.discards?.includes(mj.drawnTile)) {
          const { makeMahjongMove } = await import("../services/network");
          await makeMahjongMove(gameState.roomId, { type: 'discard', pai: mj.drawnTile, tsumogiri: true });
        }
        return;
      }
      if (gameState.gameType === 'memory') {
        const flipped = gameState.memoryFlipped || [];
        const revealed = gameState.memoryRevealed || Array(36).fill(false);
        const unrevealed = revealed.map((val, idx) => val === false && !flipped.includes(idx) ? idx : -1).filter(idx => idx !== -1);
        if (unrevealed.length > 0) {
          const idx = unrevealed[Math.floor(Math.random() * unrevealed.length)];
          const { makeMemoryMove } = await import("../services/network");
          await makeMemoryMove(gameState.roomId, gameState.turn, idx);
          return;
        }
      } else if (gameState.gameType === 'dots') {
        const h = gameState.dotsHorizontal || Array(30).fill(null);
        const v = gameState.dotsVertical || Array(30).fill(null);
        const emptyH = h.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        const emptyV = v.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        if (emptyH.length > 0 || emptyV.length > 0) {
          const isH = emptyH.length > 0 && (emptyV.length === 0 || Math.random() > 0.5);
          const idx = isH ? emptyH[Math.floor(Math.random() * emptyH.length)] : emptyV[Math.floor(Math.random() * emptyV.length)];
          const { makeDotsMove } = await import("../services/network");
          await makeDotsMove(gameState.roomId, gameState.turn, isH, idx);
          return;
        }
      } else if (gameState.gameType === 'connect4') {
        const connect4Board = gameState.connect4Board || Array(42).fill(null);
        let availableCols = [];
        for (let col = 0; col < 7; col++) {
          if (connect4Board[col] === null) availableCols.push(col);
        }
        if (availableCols.length > 0) {
          const colIdx = availableCols[Math.floor(Math.random() * availableCols.length)];
          const { makeConnect4Move } = await import("../services/network");
          await makeConnect4Move(gameState.roomId, gameState.turn, colIdx);
          return;
        }
      } else if (gameState.gameType === 'gomoku') {
        const gomokuBoard = gameState.gomokuBoard || Array(225).fill(null);
        const emptyCells = gomokuBoard.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        if (emptyCells.length > 0) {
          const idx = emptyCells[Math.floor(Math.random() * emptyCells.length)];
          const { makeGomokuMove } = await import("../services/network");
          await makeGomokuMove(gameState.roomId, gameState.turn, idx);
          return;
        }
      } else if (gameState.gameType === 'xox') {
        const xoxBoard = gameState.xoxBoard || Array(9).fill(null);
        const emptyCells = xoxBoard.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        if (emptyCells.length > 0) {
          const idx = emptyCells[Math.floor(Math.random() * emptyCells.length)];
          const { makeXoxMove } = await import("../services/network");
          await makeXoxMove(gameState.roomId, gameState.turn, idx);
          return;
        }
      } else if (gameState.gameType === 'bingo') {
        const bingoCard = gameState.bingoCards?.[gameState.turn];
        if (bingoCard) {
          const drawn = gameState.bingoDrawn || [];
          const unpicked = bingoCard.filter(n => !drawn.includes(n));
          if (unpicked.length > 0) {
            const pick = unpicked[Math.floor(Math.random() * unpicked.length)];
            const { makeBingoMove } = await import("../services/network");
            await makeBingoMove(gameState.roomId, gameState.turn, pick);
            return;
          }
        }
      } else if (gameState.gameType === 'chess') {
        const move = getRandomChessMove(gameState.chessFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
        if (move) {
          const { makeChessMove } = await import("../services/network");
          await makeChessMove(gameState.roomId, gameState.turn, move.fromIndex, move.toIndex);
          return;
        }
      } else if (gameState.gameType === 'checkers') {
        const activeColors = (['red', 'green', 'yellow', 'blue'] as import('../types').Color[]).filter(c => gameState.players[c] !== null);
        const bottomColor = activeColors[0] || 'red';
        const move = getRandomCheckersMove(gameState.checkersBoard || Array(64).fill(null), gameState.turn, bottomColor);
        if (move) {
          const { makeCheckersMove } = await import("../services/network");
          await makeCheckersMove(gameState.roomId, gameState.turn, move.fromIndex, move.toIndex);
          return;
        }
      } else if (gameState.gameType === 'go') {
        const board = gameState.goBoard || Array((gameState.goBoardSize === 19 ? 19 : 9) ** 2).fill(null);
        const legalMoves: number[] = [];
        for (let i = 0; i < board.length; i++) {
          if (board[i] === null) {
            const { isSuicide } = checkGoMove(board, i, gameState.turn);
            if (!isSuicide) {
              legalMoves.push(i);
            }
          }
        }
        if (legalMoves.length > 0) {
          const idx = legalMoves[Math.floor(Math.random() * legalMoves.length)];
          const { makeGoMove } = await import("../services/network");
          await makeGoMove(gameState.roomId, gameState.turn, idx);
          return;
        } else {
          const { makeGoPass } = await import("../services/network");
          await makeGoPass(gameState.roomId, gameState.turn);
          return;
        }
      } else if (gameState.gameType === 'sos') {
        const board = gameState.sosBoard || Array(100).fill(null);
        const emptyCells = board.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        if (emptyCells.length > 0) {
          const idx = emptyCells[Math.floor(Math.random() * emptyCells.length)];
          const letter = Math.random() > 0.5 ? 'S' : 'O';
          const { makeSOSMove } = await import("../services/network");
          await makeSOSMove(gameState.roomId, gameState.turn, idx, letter);
          return;
        }
      } else if (gameState.gameType === 'quoridor') {
        const candidates = getQuoridorAutoMoves(gameState, gameState.turn);
        if (candidates.length > 0) {
          const pos = candidates[Math.floor(Math.random() * candidates.length)];
          const { makeQuoridorMove } = await import("../services/network");
          await makeQuoridorMove(gameState.roomId, gameState.turn, { type: 'move', position: pos });
          return;
        }
      } else if (gameState.gameType === 'reversi') {
        const board = gameState.reversiBoard || Array(64).fill(null);
        const opponentColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null && c !== gameState.turn);
        const opColor = opponentColors[0];
        const dirs = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        const legalMoves: number[] = [];
        for (let i = 0; i < 64; i++) {
          if (board[i] === null) {
            const r = Math.floor(i / 8);
            const c = i % 8;
            let isValid = false;
            for (let [dr, dc] of dirs) {
              let nr = r + dr;
              let nc = c + dc;
              let hasOpponent = false;
              while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                const nidx = nr * 8 + nc;
                if (board[nidx] === opColor) {
                  hasOpponent = true;
                } else if (board[nidx] === gameState.turn) {
                  if (hasOpponent) isValid = true;
                  break;
                } else {
                  break;
                }
                nr += dr;
                nc += dc;
              }
              if (isValid) break;
            }
            if (isValid) legalMoves.push(i);
          }
        }
        if (legalMoves.length > 0) {
          const idx = legalMoves[Math.floor(Math.random() * legalMoves.length)];
          const { makeReversiMove } = await import("../services/network");
          await makeReversiMove(gameState.roomId, gameState.turn, idx);
          return;
        }
      } else if (gameState.gameType === 'find') {
        const target = gameState.findCurrentNumber || 1;
        const grid = gameState.findBoard || [];
        if (grid.includes(target)) {
          const { makeFindMove } = await import("../services/network");
          await makeFindMove(gameState.roomId, gameState.turn, target);
          return;
        }
      }
      await autoPassTurnNonDice(gameState.roomId, gameState.turn);
    } catch (e) {
      console.error("Auto pass non-dice turn failed:", e);
    }
  };

  // Perform fully automated roll, move, or turn pass for offline local pass-and-play matches when time expires
  const handleOfflineAutoPlay = () => {
    if (!gameState || gameState.status !== "playing" || !gameState.isOffline)
      return;
    const turnColor = gameState.turn;

    if (gameState.gameType !== 'ludo' && gameState.gameType !== 'snakes') {
      if (gameState.gameType === 'dots') {
        const h = gameState.dotsHorizontal || Array(30).fill(null);
        const v = gameState.dotsVertical || Array(30).fill(null);
        const emptyH = h.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        const emptyV = v.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        if (emptyH.length > 0 || emptyV.length > 0) {
          const isH = emptyH.length > 0 && (emptyV.length === 0 || Math.random() > 0.5);
          const idx = isH ? emptyH[Math.floor(Math.random() * emptyH.length)] : emptyV[Math.floor(Math.random() * emptyV.length)];
          handleDotsMove(isH, idx);
          return;
        }
      } else if (gameState.gameType === 'gomoku') {
        const gomokuBoard = gameState.gomokuBoard || Array(225).fill(null);
        const emptyCells = gomokuBoard.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        if (emptyCells.length > 0) {
          const idx = emptyCells[Math.floor(Math.random() * emptyCells.length)];
          handleGomokuMove(idx);
          return;
        }
      } else if (gameState.gameType === 'xox') {
        const xoxBoard = gameState.xoxBoard || Array(9).fill(null);
        const emptyCells = xoxBoard.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        if (emptyCells.length > 0) {
          const idx = emptyCells[Math.floor(Math.random() * emptyCells.length)];
          handleXoxMove(idx);
          return;
        }
      } else if (gameState.gameType === 'chess') {
        const move = getRandomChessMove(gameState.chessFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
        if (move) {
          handleChessMove(move.fromIndex, move.toIndex);
          return;
        }
      } else if (gameState.gameType === 'checkers') {
        const activeColors = (['red', 'green', 'yellow', 'blue'] as import('../types').Color[]).filter(c => gameState.players[c] !== null);
        const bottomColor = activeColors[0] || 'red';
        const move = getRandomCheckersMove(gameState.checkersBoard || Array(64).fill(null), gameState.turn, bottomColor);
        if (move) {
          handleCheckersMove(move.fromIndex, move.toIndex);
          return;
        }
      } else if (gameState.gameType === 'go') {
        const board = gameState.goBoard || Array((gameState.goBoardSize === 19 ? 19 : 9) ** 2).fill(null);
        const legalMoves: number[] = [];
        for (let i = 0; i < board.length; i++) {
          if (board[i] === null) {
            const { isSuicide } = checkGoMove(board, i, turnColor);
            if (!isSuicide) {
              legalMoves.push(i);
            }
          }
        }
        if (legalMoves.length > 0) {
          const idx = legalMoves[Math.floor(Math.random() * legalMoves.length)];
          handleGoMove(idx);
        } else {
          handleGoPass();
        }
        return;
      } else if (gameState.gameType === 'sos') {
        const board = gameState.sosBoard || Array(100).fill(null);
        const emptyCells = board.map((val, idx) => val === null ? idx : -1).filter(idx => idx !== -1);
        if (emptyCells.length > 0) {
          const idx = emptyCells[Math.floor(Math.random() * emptyCells.length)];
          const letter = Math.random() > 0.5 ? 'S' : 'O';
          handleSOSMove(idx, letter);
          return;
        }
      } else if (gameState.gameType === 'quoridor') {
        const candidates = getQuoridorAutoMoves(gameState, turnColor);
        if (candidates.length > 0) {
          const pos = candidates[Math.floor(Math.random() * candidates.length)];
          handleQuoridorMove({ type: 'move', position: pos });
          return;
        }
      } else if (gameState.gameType === 'reversi') {
        const board = gameState.reversiBoard || Array(64).fill(null);
        const opponentColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null && c !== turnColor);
        const opColor = opponentColors[0];
        const dirs = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        const legalMoves: number[] = [];
        for (let i = 0; i < 64; i++) {
          if (board[i] === null) {
            const r = Math.floor(i / 8);
            const c = i % 8;
            let isValid = false;
            for (let [dr, dc] of dirs) {
              let nr = r + dr;
              let nc = c + dc;
              let hasOpponent = false;
              while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                const nidx = nr * 8 + nc;
                if (board[nidx] === opColor) {
                  hasOpponent = true;
                } else if (board[nidx] === turnColor) {
                  if (hasOpponent) isValid = true;
                  break;
                } else {
                  break;
                }
                nr += dr;
                nc += dc;
              }
              if (isValid) break;
            }
            if (isValid) legalMoves.push(i);
          }
        }
        if (legalMoves.length > 0) {
          const idx = legalMoves[Math.floor(Math.random() * legalMoves.length)];
          handleReversiMove(idx);
          return;
        }
      } else if (gameState.gameType === 'find') {
        const target = gameState.findCurrentNumber || 1;
        const grid = gameState.findBoard || [];
        if (grid.includes(target)) {
          handleFindMove(target);
          return;
        }
      }
      let nextT = getNextTurn(
        turnColor,
        gameState.players,
        gameState.winners || [],
      );
      if (gameState.gameType === 'chess' || gameState.gameType === 'checkers') {
        const activeColors = (['red', 'green', 'yellow', 'blue'] as import('../types').Color[]).filter(c => gameState.players[c] !== null);
        const bottomColor = activeColors[0] || 'red';
        const topColor = activeColors[1] || 'blue';
        nextT = turnColor === bottomColor ? topColor : bottomColor;
      }
      setMyColor(nextT);
      setGameState((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          turn: nextT,
          lastAction: formatStr(t.game_turnExpired, { color: colorName(turnColor).toUpperCase(), next: colorName(nextT).toUpperCase() }),
          updatedAt: Date.now()
        };
      });
      return;
    }

    if (!gameState.hasRolled) {
      handleOfflineRollDice();
    } else {
      const diceVal = gameState.diceValue;
      const myTokens = gameState.tokens?.[turnColor];
      if (!myTokens) return;

      const movableTokenIds: number[] = [];
      myTokens.forEach((step, idx) => {
        if (step === 56) return;
        if (step === -1 && diceVal !== 6) return;
        if (step + diceVal > 56) return;
        movableTokenIds.push(idx);
      });

      if (movableTokenIds.length > 0) {
        const randomTokenId =
          movableTokenIds[Math.floor(Math.random() * movableTokenIds.length)];
        handleOfflineMoveToken(turnColor, randomTokenId);
      } else {
        handleOfflinePassTurn();
      }
    }
  };

  // -------------------------------------------------------------
  // Robust 20-Second Turn Countdown Timer with Audio Alerts & Auto-Play
  // -------------------------------------------------------------
  const isNoTimerGame = ['find', 'word'].includes(gameState?.gameType || '');
  const hasTriggeredExpiryRef = useRef<boolean>(false);
  const prevTurnKeyRef = useRef<string>("");

  // 1. Reset timer to 20s whenever turn, roll status, or round changes
  useEffect(() => {
    if (gameState?.status === "playing" && !gameState.winner && !isNoTimerGame) {
      // v1.4.24: memory matches keep the turn, so include the revealed
      // count — each matched pair resets the 20s timer (Kotaro: chains
      // were dying to the clock).
      const memoryKey = gameState.gameType === 'memory'
        ? `_${(gameState.memoryRevealed || []).filter(Boolean).length}`
        : '';
      // Mahjong: the discard clock restarts on every phase/turn/river
      // change (claim and roundEnd phases don't run it — see below).
      const mahjongKey = gameState.gameType === 'mahjong' && gameState.mahjong
        ? `_mj${gameState.mahjong.phase}${gameState.mahjong.turn}_${gameState.mahjong.rivers.flat().length}_${gameState.mahjong.wallCount ?? 0}`
        : '';
      const turnKey = `${gameState.turn}_${gameState.hasRolled}_${gameState.status}_${gameState.diceValue ?? 0}${memoryKey}${mahjongKey}`;
      if (prevTurnKeyRef.current !== turnKey) {
        prevTurnKeyRef.current = turnKey;
        setTimeLeft(20);
        hasTriggeredExpiryRef.current = false;
      }
    } else {
      setTimeLeft(20);
      hasTriggeredExpiryRef.current = false;
    }
  }, [gameState?.turn, gameState?.hasRolled, gameState?.status, gameState?.winner, gameState?.diceValue, gameState?.memoryRevealed, gameState?.mahjong, isNoTimerGame]);

  // -------------------------------------------------------------
  // Automatic Quick Pass on No Moves (e.g. rolled non-6 with all tokens in base)
  // -------------------------------------------------------------
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing' || gameState.winner || !gameState.hasRolled) {
      return;
    }
    if (gameState.adminPaused || gameState.players?.[gameState.turn]?.isPaused) {
      return;
    }

    const isDiceGame = ['ludo', 'snakes'].includes(gameState.gameType || '');
    if (!isDiceGame) return;

    const currentTurnColor = gameState.turn;
    const tokens = gameState.tokens?.[currentTurnColor] || [];
    const diceVal = gameState.diceValue || 1;
    const consec = gameState.consecutiveSixes || 0;

    const canMove = consec < 3 && hasPossibleMoves(tokens, diceVal, gameState, currentTurnColor);

    if (!canMove) {
      // Allow players 1.2s to visually see the rolled dice & hear sound, then immediately pass turn!
      const autoPassTimer = setTimeout(() => {
        if (gameState.isOffline) {
          handleOfflinePassTurn();
        } else if (isMyTurn || isHost) {
          passTurn(gameState.roomId, currentTurnColor);
        }
      }, 1200);

      return () => clearTimeout(autoPassTimer);
    }
  }, [
    gameState?.status,
    gameState?.winner,
    gameState?.hasRolled,
    gameState?.diceValue,
    gameState?.turn,
    gameState?.tokens,
    gameState?.consecutiveSixes,
    gameState?.adminPaused,
    gameState?.players,
    gameState?.isOffline,
    gameState?.roomId,
    isMyTurn,
    isHost
  ]);

  // 2. Active 1-Second Countdown Interval
  useEffect(() => {
    if (!gameState || gameState.status !== "playing" || gameState.winner || gameState.adminPaused || isNoTimerGame) {
      return;
    }
    // Mahjong: only the discard phase runs the 20s clock. Claim
    // responses have their own 15s timer in MahjongBoard, and
    // roundEnd waits for a nextRound tap.
    if (gameState.gameType === 'mahjong' && gameState.mahjong?.phase !== 'discard') {
      return;
    }

    const currentTurnColor = gameState.turn;
    const isPaused = gameState.players?.[currentTurnColor]?.isPaused;
    if (isPaused) return;

    const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
    const activeConnected = colorsOrder.filter(
      c => gameState.players[c] && !gameState.players[c]?.isLeft && !gameState.players[c]?.forfeited
    );
    const isDesignatedHandler = Boolean(
      isHost || (activeConnected.length > 0 && activeConnected[0] === myColor)
    );
    const isTurnPlayerDisconnected = Boolean(gameState.players[currentTurnColor]?.isLeft);

    const timerInterval = setInterval(() => {
      setTimeLeft((prev) => {
        const nextVal = prev - 1;

        // Play alert warning sound when time is critical (10, 9, 8, 7, 6, 5, 4, 3, 2, 1)
        if (nextVal <= 10 && nextVal > 0 && (isMyTurn || gameState.isOffline)) {
          playTimingSound();
        }

        // When time expires (reaches 0 or grace period), trigger auto-action
        if (nextVal <= 0 && !hasTriggeredExpiryRef.current) {
          if (gameState.isOffline) {
            hasTriggeredExpiryRef.current = true;
            handleOfflineAutoPlay();
          } else if (isMyTurn) {
            hasTriggeredExpiryRef.current = true;
            if (gameState.gameType === 'ludo' || gameState.gameType === 'snakes') {
              if (!gameState.hasRolled) {
                triggerAutoRollAndMove();
              } else {
                triggerAutoMove();
              }
            } else {
              triggerAutoPassNonDiceGame();
            }
          } else if (isDesignatedHandler && (isTurnPlayerDisconnected || nextVal <= -2)) {
            // Opponent is AFK or disconnected: designated handler auto-advances the room!
            hasTriggeredExpiryRef.current = true;
            if (gameState.gameType === 'ludo' || gameState.gameType === 'snakes') {
              if (!gameState.hasRolled) {
                triggerAutoRollAndMove();
              } else {
                triggerAutoMove();
              }
            } else {
              triggerAutoPassNonDiceGame();
            }
          }
        }

        return Math.max(-5, nextVal);
      });
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [
    gameState?.status,
    gameState?.winner,
    gameState?.adminPaused,
    gameState?.turn,
    gameState?.hasRolled,
    gameState?.isOffline,
    gameState?.gameType,
    gameState?.roomId,
    gameState?.players,
    isMyTurn,
    isHost,
    isNoTimerGame,
    myColor
  ]);

  const prevTurnRef = useRef<Color | null>(null);
  const prevRolledRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (gameState?.status === "playing" && !gameState.winner) {
      const isTurnForThisDevice = gameState.isOffline || isMyTurn;
      if (isTurnForThisDevice) {
        const isNewTurnPlayer = prevTurnRef.current !== gameState.turn;
        const isBonusTurn =
          prevRolledRef.current === true && gameState.hasRolled === false;

        if (!gameState.hasRolled && (isNewTurnPlayer || isBonusTurn)) {
          playMyTurnSound();
        }
      }
      prevTurnRef.current = gameState.turn;
      prevRolledRef.current = gameState.hasRolled;
    } else {
      prevTurnRef.current = null;
      prevRolledRef.current = null;
    }
  }, [
    gameState?.turn,
    gameState?.status,
    gameState?.winner,
    isMyTurn,
    myColor,
    gameState?.hasRolled,
    gameState?.isOffline,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore key events if the user is typing in an input (like chat)
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === "Enter" || e.key === " ") {
        if (isMyTurn && !gameState?.hasRolled && !isDiceSpinning) {
          e.preventDefault(); // Prevent scrolling on Space
          handleRollDice();
        }
      }

      if (["1", "2", "3", "4"].includes(e.key)) {
        if (isMyTurn && gameState?.hasRolled && !isDiceSpinning && myColor) {
          e.preventDefault();
          const tokenId = parseInt(e.key, 10) - 1;
          handleMoveToken(myColor, tokenId);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isMyTurn,
    gameState?.hasRolled,
    isDiceSpinning,
    handleRollDice,
    handleMoveToken,
    myColor,
  ]);

  
  // Automated Smart Bot & Busy Mode turn execution
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing' || gameState.winner || gameState.adminPaused) {
      return;
    }
    const turnColor = gameState.turn;
    const currentP = gameState.players?.[turnColor];
    if (!currentP) return;

    if (currentP.isPaused || currentP.adminPaused) return;

    const isBot = Boolean(currentP.isBot || currentP.id?.startsWith('bot_'));
    const isBusy = Boolean(currentP.isBusy);

    if (!isBot && !isBusy) {
      return;
    }

    // In offline mode: auto-play if bot or busy
    if (gameState.isOffline) {
      const timer = setTimeout(() => {
        handleOfflineAutoPlay();
      }, 1200);
      return () => clearTimeout(timer);
    }

    if (!gameState.roomId) return;

    const isMyBusyTurn = Boolean(myColor === turnColor && isBusy);
    const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
    const activeConnected = colorsOrder.filter(
      c => gameState.players[c] && !gameState.players[c]?.isLeft && !gameState.players[c]?.forfeited && !gameState.players[c]?.isBot && !gameState.players[c]?.id?.startsWith('bot_')
    );
    const isDesignatedHandler = Boolean(
      isHost || (activeConnected.length > 0 && activeConnected[0] === myColor)
    );

    if (!isMyBusyTurn && !isDesignatedHandler) return;

    // v1.4.0: online bot moves are generated server-side via
    // POST /rooms/:id/bot-move — the client only triggers it. The
    // Worker picks and validates the move, so a handler can never rig
    // the bot's play. 403 (no longer the bot's turn) / 409 (version
    // moved on) are benign: the 1.5s poller refreshes the state, so
    // they are swallowed here. A busy human's turn still uses the old
    // client-side auto-play below; offline games are untouched above.
    // v1.4.24: memory preview — the server rejects flips until it ends,
    // so bot/auto moves wait it out instead of failing with no retry.
    const previewWait = Math.max(
      1200,
      (gameState.memoryPreviewEndsAt ?? 0) - Date.now() + 300,
    );
    if (isBot) {
      const roomId = gameState.roomId;
      const timer = setTimeout(() => {
        void (async () => {
          try {
            const { version } = await fetchRoom(roomId);
            await playBotMove(roomId, version);
          } catch {
            // Ignored — see above.
          }
        })();
      }, previewWait);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      if (gameState.gameType === 'ludo' || gameState.gameType === 'snakes') {
        if (!gameState.hasRolled) {
          triggerAutoRollAndMove();
        } else {
          triggerAutoMove();
        }
      } else {
        triggerAutoPassNonDiceGame();
      }
    }, previewWait);

    return () => clearTimeout(timer);
  }, [
    gameState?.turn,
    gameState?.hasRolled,
    gameState?.status,
    gameState?.winner,
    gameState?.adminPaused,
    gameState?.players,
    gameState?.isOffline,
    gameState?.roomId,
    gameState?.gameType,
    gameState?.mahjong?.phase,
    gameState?.mahjong?.turn,
    gameState?.updatedAt,
    isHost,
    myColor
  ]);

  // v1.4.0: turnless games (word / find) have no bot turn for the Bot
  // effect above to drive, so the designated handler (host, or the
  // first connected human — same rule as the Bot effect) ticks
  // /bot-move on an interval instead: word 3-8s random, find 1.2s
  // fixed. Only when a bot is actually in the room, and only online —
  // offline games keep their existing local auto-play. The chain reads
  // the latest state from latestGameStateRef so the 1.5s room polls
  // don't keep resetting the word delay; cleanup stops the chain on
  // unmount, game end, or room change.
  useEffect(() => {
    if (!gameState || gameState.isOffline || gameState.status !== 'playing' || gameState.winner || !gameState.roomId) return;
    if (gameState.gameType !== 'word' && gameState.gameType !== 'find') return;
    const roomId = gameState.roomId;
    const gameType = gameState.gameType;
    const colorsOrder: Color[] = ['red', 'green', 'yellow', 'blue'];
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = () => {
      if (stopped) return;
      const delay = gameType === 'word' ? 3000 + Math.random() * 5000 : 1200;
      timer = setTimeout(async () => {
        if (stopped) return;
        const s = latestGameStateRef.current;
        if (s && !s.isOffline && s.status === 'playing' && !s.winner && s.roomId === roomId) {
          const players = s.players;
          const hasBot = colorsOrder.some(c => players[c] && (players[c]?.isBot || players[c]?.id?.startsWith('bot_')));
          const activeConnected = colorsOrder.filter(
            c => players[c] && !players[c]?.isLeft && !players[c]?.forfeited && !players[c]?.isBot && !players[c]?.id?.startsWith('bot_')
          );
          const isDesignatedHandler = Boolean(
            isHost || (activeConnected.length > 0 && activeConnected[0] === myColor)
          );
          if (hasBot && isDesignatedHandler) {
            try {
              const { version } = await fetchRoom(roomId);
              if (!stopped) await playBotMove(roomId, version);
            } catch {
              // Bot has nothing to claim, or the version moved on —
              // the 1.5s poller refreshes the state. Ignored.
            }
          }
        }
        tick();
      }, delay);
    };
    tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [
    gameState?.status,
    gameState?.winner,
    gameState?.gameType,
    gameState?.roomId,
    gameState?.isOffline,
    isHost,
    myColor,
  ]);

  const handleAddBot = async (targetColor?: Color) => {
    if (!activeRoomId) return;
    try {
      const { addBotToRoom } = await import("../services/network");
      const res = await addBotToRoom(activeRoomId, targetColor);
      if (res.error) {
        setError(getFriendlyErrorMessage(res.error));
      }
    } catch (e: any) {
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleRemoveBot = async (color: Color) => {
    if (!activeRoomId || !color) return;
    try {
      const { removeBotFromRoom } = await import("../services/network");
      await removeBotFromRoom(activeRoomId, color);
    } catch (e: any) {
      setError(getFriendlyErrorMessage(e));
    }
  };

  // v1.4.5: host-only bot difficulty change in a waiting room. The
  // Worker enforces host-only + waiting-only; the error surfaces in
  // the same banner as the bot add/remove errors above.
  const handleChangeBotDifficulty = async (difficulty: import("../types").BotDifficulty) => {
    if (!activeRoomId) return;
    try {
      const { patchRoom } = await import("../services/network");
      await patchRoom(activeRoomId, { botDifficulty: difficulty });
    } catch (e: any) {
      setError(getFriendlyErrorMessage(e));
    }
  };

  // Ranked vs casual switch in a waiting room (host-only; the Worker
  // enforces host + waiting + free/no-bots for ranked).
  const handleChangeMatchMode = async (mode: import("../types").MatchMode) => {
    if (!activeRoomId) return;
    try {
      const { patchRoom } = await import("../services/network");
      await patchRoom(activeRoomId, { matchMode: mode });
    } catch (e: any) {
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleSendQuickChat = async (text: string, targetColor?: Color | null) => {
    if (!text) return;
    resumeAudioContext();
    playMessageChime();

    const sender = myColor || gameState?.turn || 'red';
    const now = Date.now();
    const chatObj = {
      text,
      senderColor: sender,
      targetColor: targetColor || null,
      timestamp: now,
    };

    // Optimistically update local state immediately
    setGameState(prev => prev ? ({ ...prev, quickChat: chatObj, updatedAt: now }) : null);

    if (gameState?.isOffline || !activeRoomId) return;

    try {
      const { sendQuickChatMessage } = await import("../services/network");
      await sendQuickChatMessage(activeRoomId, sender, text, targetColor);
    } catch (e: any) {
      console.error("Failed to send quick chat:", e);
    }
  };

  const renderAdminMemoryPeek = () => { return null; };

  return {
    lastAttemptedUpdatedAtRef, isAdmin, userId, setUserId, gameState, setGameState, myColor, setMyColor, activeRoomId, setActiveRoomId, isLoading, setIsLoading, error, setError, copiedCode, setCopiedCode, copiedLink, setCopiedLink, showResultsScreen, setShowResultsScreen, timeLeft, setTimeLeft, dotsLineMode, setDotsLineMode, showLeaveWarning, setShowLeaveWarning, confirmDialog, setConfirmDialog, friends, setFriends, sentInvites, setSentInvites, volumeLevel, setLocalVolumeLevel, muted, setLocalMuted, soundSettings, setLocalSoundSettings, updateSoundConfig, showSettings, setShowSettings, showAdminControls, setShowAdminControls, showGameRules, setShowGameRules, showForceDicePanel, setShowForceDicePanel, clickedProfile, setClickedProfile, showProfileModal, setShowProfileModal, isDrawCooldown, setIsDrawCooldown, showMemoryHints, setShowMemoryHints, isOnline, setIsOnline, selectedDiceSkin, setSelectedDiceSkin, activeReactTargetColor, setActiveReactTargetColor, isDiceSpinning, setIsDiceSpinning, lastProcessedUpdatedAtRef, pageTheme, setPageTheme, activeThemeTemplate, globalSettings, setGlobalSettings, lastDiceValues, setLastDiceValues, lastReactionTimesRef, visibleReactions, notifications, setNotifications, showNotificationsDropdown, setShowNotificationsDropdown, prevGameStateRef, handleStartOfflineGame, handleOfflineRollDice, handleOfflinePassTurn, handleOfflineRestart, handleCreateRoom, handleJoinRoom, handleQuickMatchMatched, handleStartGame, handleChangeGameType, handleToggleBusy, handleAdminTogglePause, handleTogglePause, handleRollDice, handleDrawRequest, handleAcceptDraw, handleDeclineDraw, handleMoveToken, handleRestart, handleBackToRoomLobby, handleRequestSwap, handleAcceptSwap, handleRejectSwap, handleLeaveRoom, handleLeaveClick, handleCopyCodeOnly, handleCopyLink, handlePlayReaction, getActivePlayersList, isMyTurn, isHost, activePlayers, triggerAutoRollAndMove, triggerAutoMove, triggerAutoPassNonDiceGame, handleOfflineAutoPlay, prevTurnRef, prevRolledRef, renderAdminMemoryPeek,
    activeToasts, setActiveToasts, handleAcceptInvite, handleRejectInvite,
    handleCheckersMove, handleChessMove, handleShogiMove, handleXoxMove, handleConnect4Move, handleReversiMove, handleReversiPass, handleGomokuMove, handleMemoryMove, handleDotsMove, handleBingoMove, handleFindMove,
    handleGoMove, handleGoPass, handleWordMove, handleQuoridorMove, handleSOSMove, handleMahjongMove,
    handleAddBot, handleRemoveBot, handleSendQuickChat, handleChangeBotDifficulty, handleChangeMatchMode
  };
}
