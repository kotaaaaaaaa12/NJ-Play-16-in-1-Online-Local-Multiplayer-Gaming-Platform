
import { useGameMoves } from '../hooks/useGameMoves';
import { useState, useEffect, useRef } from "react";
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
} from "../services/network";
import { getChessValidMoves, checkConnect4Win, getChessTurnColor, makeChessMoveFromIndices, isChessGameOver, getChessWinner, getRandomChessMove, getChessEndReason } from "../games/Chess/ChessLogic";
import { getCheckersValidMoves, getRandomCheckersMove } from "../games/Checkers/CheckersLogic";
import { isSafeCell, playerPaths, getTokenCoordinate } from "../games/Ludo/LudoLogic";
import { checkGoMove } from "../games/Go/GoLogic";
import { checkNewSOSLines, isSOSBoardFull, calculateSOSWinner } from "../games/SOS/SOSLogic";
import {
  ensureSignedIn,
  auth,
  getFriendsList,
  sendGameInvite,
  subscribeNotifications,
  removeNotification,
  updateNotificationStatus,
  GameInviteNotification,
  db,
  getFriendlyErrorMessage,
  getPlayerBadge,
  getActivePlayerBadge,
  getUserProfile,
  getPlayerLevel,
  getVictoryChaseRewards,
  updateUserSettings,
  acceptFriendRequest,
} from "../services/firebase";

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
import { doc, getDoc, deleteDoc, updateDoc, onSnapshot } from "../services/localClient";
import { safeStorage } from "../services/storage";
import { Lobbies } from "../components/common/Views/Lobbies";
import { AnimatedBackground } from "../components/common/Layout/AnimatedBackground";
import { adminGetGlobalSettings } from "../services/firebase";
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
  playFunnySound,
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

import crySticker from "../assets/sticker/cry.png";
import laughSticker from "../assets/sticker/laugh.png";
import coolSticker from "../assets/sticker/cool.png";
import shockSticker from "../assets/sticker/shock.png";
import angrySticker from "../assets/sticker/angry.png";
import splatSticker from "../assets/sticker/splat.png";
import chickenSticker from "../assets/sticker/chicken.png";
import honkSticker from "../assets/sticker/honk.png";

const STICKER_IMGS: Record<string, string> = {
  cry: crySticker,
  laugh: laughSticker,
  cool: coolSticker,
  shock: shockSticker,
  angry: angrySticker,
  splat: splatSticker,
  chicken: chickenSticker,
  honk: honkSticker,
};

const EMOJI_LIST = [
  { stickerId: "laugh", emoji: "🤣", label: "LOL" },
  { stickerId: "angry", emoji: "🤬", label: "MAD" },
  { stickerId: "cry", emoji: "😭", label: "SAD" },
  { stickerId: "shock", emoji: "😲", label: "OMG" },
  { stickerId: "cool", emoji: "😎", label: "COOL" },
  { stickerId: "honk", emoji: "🤡", label: "HONK" },
  { stickerId: "splat", emoji: "💥", label: "FART" },
  { stickerId: "chicken", emoji: "🐔", label: "CLUCK" },
];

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


export function useMainGameLogic() {
  const lastAttemptedUpdatedAtRef = useRef<number>(0);
  const lastAttemptTimeRef = useRef<number>(0);
  const [authEmail, setAuthEmail] = useState<string>(
    auth.currentUser?.email || "",
  );

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      if (user?.email) setAuthEmail(user.email);
      else setAuthEmail("");
    });
    return () => unsub();
  }, []);

  const isAdmin = Boolean(
    (
      safeStorage.getItem("ludo_custom_auth_email") ||
      authEmail ||
      auth.currentUser?.email ||
      ""
    )?.trim().toLowerCase() === "anpv100@gmail.com"
  );
  const [userId, setUserId] = useState<string | null>(() => {
    return safeStorage.getItem("ludo_active_user_id") || safeStorage.getItem("ludo_custom_auth_uid") || null;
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
    key: "music" | "game" | "sticker" | "ui",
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

  const [activeReactTargetColor, setActiveReactTargetColor] =
    useState<Color | null>(null);
  const [isDiceSpinning, setIsDiceSpinning] = useState(false);
  const lastProcessedUpdatedAtRef = useRef<number | null>(null);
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
    let t = activeThemeTemplate;
    if (t === "light") t = "light-clean";
    else if (t === "cyber") t = "cyber-neon";
    else if (t === "glass") t = "glass-ui";
    else if (t === "royal") t = "royal-gold";
    else if (t === "wooden") t = "wooden-walnut";
    document.documentElement.setAttribute("data-theme", t || "default");
  }, [activeThemeTemplate]);

  useEffect(() => {
    const settingsDocRef = doc(db, 'system', 'global_settings');
    const unsub = onSnapshot(settingsDocRef, (snapshot) => {
      if (snapshot.exists()) {
        const settings = snapshot.data();
        setGlobalSettings(settings);
        if (settings?.pageTheme) {
          setPageTheme(settings.pageTheme);
        }
      }
    }, (error) => {
      console.error("Error listening to global settings:", error);
    });

    const handleGlobalSettingsChanged = () => {
      getDoc(settingsDocRef).then((snapshot) => {
        if (snapshot.exists()) {
          setGlobalSettings(snapshot.data());
        }
      });
    };
    window.addEventListener(
      "globalAdminSettingsChanged",
      handleGlobalSettingsChanged,
    );
    return () => {
      unsub();
      window.removeEventListener(
        "globalAdminSettingsChanged",
        handleGlobalSettingsChanged,
      );
    };
  }, []);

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
      const isDelayedGame = (gameState.gameType === "xox" || gameState.gameType === "connect4") && gameState.winner;
      if (isDelayedGame) {
        const timer = setTimeout(() => {
          setShowResultsScreen(true);
        }, 3000);
        return () => clearTimeout(timer);
      } else {
        setShowResultsScreen(true);
      }
    } else if (gameState?.status === "playing") {
      setShowResultsScreen(false);
    }
  }, [gameState?.status, gameState?.gameType, gameState?.winner]);

  const lastReactionTimesRef = useRef<Record<Color, number>>({
    red: 0,
    green: 0,
    yellow: 0,
    blue: 0,
  });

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

  useEffect(() => {
    if (!userId || !gameState) {
      setNotifications([]);
      setActiveToasts([]);
      isFirstNotifLoadRef.current = true;
      return;
    }
    const unsub = subscribeNotifications(
      userId,
      (list) => {
        const pendingItems = list.filter(item => item.status === 'pending');
        
        if (!isFirstNotifLoadRef.current) {
          // Play sound and trigger beautiful floating banner if a new pending invite arrived
          pendingItems.forEach(item => {
            if (!knownNotifIdsRef.current.has(item.id)) {
              playNotificationSound();
              
              const newToastId = Math.random().toString(36).substring(2, 9);
              setActiveToasts(prev => [
                ...prev,
                {
                  id: newToastId,
                  fromUsername: item.fromUsername,
                  roomId: item.roomId || '',
                  type: item.type,
                  notifId: item.id,
                  fullNotif: item
                }
              ]);

              // Trigger system notification
              import('../services/push').then(({ sendNativeNotification }) => {
                const gameName = item.gameName || 'a game';
                let notifTitle = 'NJ Play 🎲';
                let notifBody = `Your friend ${item.fromUsername} is online and inviting you to play ${gameName}!`;
                if (item.type === 'gift') {
                  notifTitle = 'Gift Received 🎁';
                  notifBody = `${item.fromUsername} sent you ${item.amount ? item.amount.toLocaleString() : ''} coins!`;
                } else if (item.type === 'friend_request') {
                  notifTitle = 'Friend Request 👥';
                  notifBody = `${item.fromUsername} sent you a friend request.`;
                }
                sendNativeNotification(notifTitle, notifBody, {
                  roomId: item.roomId,
                  gameName: item.gameName,
                  type: item.type
                });
              }).catch(console.warn);

              // Automatically dismiss toast after 15 seconds
              setTimeout(() => {
                setActiveToasts(prev => prev.filter(t => t.id !== newToastId));
              }, 15000);
            }
          });
        } else {
          isFirstNotifLoadRef.current = false;
        }

        // Keep track of current notification IDs
        const currentIds = new Set<string>();
        list.forEach(item => currentIds.add(item.id));
        knownNotifIdsRef.current = currentIds;

        setNotifications(list);
      },
      (err) => {
        console.error("Error subscribing to invites inside App.tsx:", err);
      },
    );
    return () => {
      unsub();
      isFirstNotifLoadRef.current = true;
    };
  }, [userId, !!gameState]);

  const handleAcceptInvite = async (notif: GameInviteNotification) => {
    try {
      if (!userId) return;

      if (notif.type === 'friend_request') {
        const myUsername = safeStorage.getItem("ludo_custom_auth_username") || "Player";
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

      const myUsername = safeStorage.getItem("ludo_custom_auth_username") || "Player";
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

  useEffect(() => {
    if (!userId) {
      setFriends([]);
      return;
    }
    getFriendsList(userId)
      .then((list) => setFriends(list))
      .catch((err) => console.error("Error loading friends in App", err));
  }, [userId, activeRoomId]);

  const prevGameStateRef = useRef<GameState | null>(null);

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
      newState.lastAction === "Game has been restarted!" &&
      oldState.lastAction !== "Game has been restarted!";

    if (startedFromLobby || startedFromFinish || restartedMidGame) {
      if (newState.gameType !== 'snakes') {
        playGameStartSound();
      }
    }

    // 1. Detect New Reactions / Stickers
    if (newState.reactions) {
      const colorsList: Color[] = ["red", "green", "yellow", "blue"];
      colorsList.forEach((col) => {
        const activeReaction = newState.reactions?.[col];
        if (
          activeReaction &&
          activeReaction.timestamp > (lastReactionTimesRef.current[col] || 0)
        ) {
          lastReactionTimesRef.current[col] = activeReaction.timestamp;
          playFunnySound(activeReaction.stickerId);
        }
      });
    }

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

  // Authenticated user check on boot
  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      const customUid = safeStorage.getItem("ludo_custom_auth_uid");
      if (user && !user.isAnonymous) {
        setUserId(user.uid);
        setIsLoading(false);
      } else if (customUid) {
        setUserId(customUid);
        setIsLoading(false);
      } else {
        const uid = await ensureSignedIn();
        const customUuid = safeStorage.getItem("ludo_custom_auth_uid");
        setUserId(customUuid || uid);
        setIsLoading(false);
      }
    });
    return () => unsubscribe();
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
        setGameState(prev => prev ? { ...prev, rewardsProcessed: true } : prev);
        const currentUid = auth.currentUser?.uid || safeStorage.getItem("ludo_custom_auth_uid") || userId;
        if (currentUid) {
          (async () => {
            try {
              const profile = await getUserProfile(currentUid);
              if (profile) {
                const joinedColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);
                const totalPlayersCount = joinedColors.length;
                const matchWinners = gameState.winners && gameState.winners.length > 0 ? [...gameState.winners] : (gameState.winner ? [gameState.winner] : []);
                joinedColors.forEach(c => { if (!matchWinners.includes(c)) matchWinners.push(c); });
                const isDraw = Boolean(gameState.isDraw || (!gameState.winner && (!gameState.winners || gameState.winners.length === 0)));
                const myColorInOffline = (Object.keys(gameState.players).find(c => gameState.players[c as Color]?.id === currentUid) as Color) || 'red';
                const myRankIdx = Math.max(0, matchWinners.indexOf(myColorInOffline));
                const rewards = getVictoryChaseRewards(totalPlayersCount, myRankIdx, gameState.entryFee || 500, isDraw);
                const isWinner = myRankIdx === 0 && !isDraw;

                const curCoins = profile.coins ?? 500;
                const curExp = profile.exp ?? 0;
                const curGames = profile.gamesPlayed ?? 0;
                const curWins = profile.wins ?? 0;

                const newCoins = Math.max(0, curCoins + rewards.coins);
                const newExp = curExp + rewards.exp;
                const newLevel = getPlayerLevel(newExp).level;

                await updateUserSettings(currentUid, {
                  coins: newCoins,
                  exp: newExp,
                  level: newLevel,
                  gamesPlayed: curGames + 1,
                  wins: curWins + (isWinner ? 1 : 0),
                  totalMatches: (profile.totalMatches ?? curGames) + 1,
                  totalWins: (profile.totalWins ?? curWins) + (isWinner ? 1 : 0),
                });
              }
            } catch (err) {
              console.error("Error updating offline rewards:", err);
            }
          })();
        }
      }
    }
  }, [gameState?.status, gameState?.roomId, gameState?.rewardsProcessed, gameState?.isOffline, userId]);

  // Subscribe to room updates in real time once joined
  useEffect(() => {
    if (!activeRoomId) return;

    const unsubscribe = subscribeToRoom(
      activeRoomId,
      (newState) => {
        if (newState) {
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
              if (p && (!p.id || p.id.startsWith('guest_') || (currentUid && p.id === currentUid) || p.isLeft)) {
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
                setError("You were kicked from the room.");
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
            setError("Room is no longer active.");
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

  // Handle auto-passing of turn (REMOVED to save Firestore quota)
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
        name: p.name || `Player ${idx + 1}`,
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
      lastAction: `Local pass-and-play ${gameType === 'snakes' ? 'Snakes & Ladders' : gameType === 'xox' ? 'Tic-Tac-Toe' : gameType === 'checkers' ? 'Checkers' : gameType === 'reversi' ? 'Reversi' : gameType === 'gomoku' ? 'Gomoku' : gameType === 'memory' ? 'Memory' : gameType === 'connect4' ? 'Connect4' : gameType === 'chess' ? 'Chess' : gameType === 'find' ? 'Find Number' : gameType === 'sos' ? 'SOS' : 'Ludo'} match started!`, 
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
        lastAction: `${color.toUpperCase()} rolled a ${val}!`,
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
      actionLabel = `${color.toUpperCase()} rolled three 6s in a row! Turn passed to ${nextT.toUpperCase()}.`;
    } else {
      actionLabel = `${color.toUpperCase()} rolled a ${gameState.diceValue} (no possible moves). Turn passed to ${nextT.toUpperCase()}.`;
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
        lastAction: "Match reset! Pass and Play rematch has officially begun.",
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
      );
      if (id) {
        setMyColor(color); // Host gets chosen color
        setActiveRoomId(id);
      } else {
        setError("Failed to create game room.");
      }
    } catch (err: any) {
      if (err instanceof Error && err.message.includes("Insufficient Coins")) {
        setError(err.message);
      } else {
        setError("Connection failed. Please retry.");
      }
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
        setError(res.error);
      } else if (res.color) {
        setMyColor(res.color);
        setActiveRoomId(res.roomId || code);
      }
    } catch (err) {
      setError("Connection failure.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartGame = async () => {
    resumeAudioContext();
    if (!gameState) return;
    try {
      await startGame(gameState.roomId);
    } catch (e) {
      setError("Could not start game.");
    }
  };

  const handleChangeGameType = async (newGameType: import('../types').GameType) => {
    resumeAudioContext();
    if (!gameState || !gameState.roomId) return;
    try {
      await changeRoomGameType(gameState.roomId, newGameType);
    } catch (e) {
      setError("Could not change lobby game type.");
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
      const dbRef = doc(db, "rooms", gameState.roomId);
      await updateDoc(dbRef, {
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
          const { updateDoc, doc } = await import('../services/localClient');
          await updateDoc(doc(null, 'rooms', gameState.roomId), { turn: getNextTurn(color, updatedPlayers, gameState.winners || []) });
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
      const dbRef = doc(db, "rooms", gameState.roomId);
      await updateDoc(dbRef, {
        players: updatedPlayers,
        [`players.${color}.isPaused`]: nextPaused,
        updatedAt: Date.now(),
      });
    } catch (err) {
      console.error("Failed to toggle pause:", err);
    }
  };


  const {
    handleXoxMove, handleChessMove, handleConnect4Move,
    handleReversiMove, handleGomokuMove, handleMemoryMove,
    handleFindMove, handleBingoMove, handleDotsMove,
    handleCheckersMove, handleOfflineMoveToken,
    handleGoMove, handleGoPass, handleWordMove, handleQuoridorMove,
    handleSOSMove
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
        drawReason: 'Mutual Agreement',
        lastAction: `Draw agreed.`,
        updatedAt: Date.now()
      });
      return;
    }

    try {
      const newGameState = {
        ...gameState,
        drawOffer: myColor,
        lastAction: `${myColor.toUpperCase()} offered a draw.`,
        updatedAt: Date.now()
      };
      const { updateDoc, doc } = await import('../services/localClient');
      await updateDoc(doc(null, 'rooms', gameState.roomId), newGameState as any);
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
        drawReason: 'Mutual Agreement',
        drawOffer: null,
        lastAction: `Draw request accepted.`,
        updatedAt: Date.now()
      };
      const { updateDoc, doc } = await import('../services/localClient');
      await updateDoc(doc(null, 'rooms', gameState.roomId), newGameState as any);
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
        lastAction: `${myColor.toUpperCase()} declined the draw request.`,
        updatedAt: Date.now()
      };
      const { updateDoc, doc } = await import('../services/localClient');
      await updateDoc(doc(null, 'rooms', gameState.roomId), newGameState as any);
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
      }
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleRequestSwap = async (targetColor: Color, targetName: string) => {
    if (!gameState || !myColor) return;
    const myName = gameState.players[myColor]?.name || "Someone";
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
  ) => {
    const sender = myColor || gameState?.currentTurn || "green";
    const now = Date.now();

    // Play high quality reaction MP3 sound locally instantly!
    playFunnySound(stickerId);

    // Block the real-time listener from starting a duplicate play echo on sender's browser
    lastReactionTimesRef.current[targetColor] = now + 10000;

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
            },
          },
        };
      });
    } else if (gameState?.roomId) {
      sendReaction(gameState.roomId, targetColor, sender, stickerId, emoji);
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
        const board = gameState.goBoard || Array(81).fill(null);
        const legalMoves: number[] = [];
        for (let i = 0; i < 81; i++) {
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
        const target = gameState.findTargetNumber || 1;
        const grid = gameState.findGrid || [];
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
        const board = gameState.goBoard || Array(81).fill(null);
        const legalMoves: number[] = [];
        for (let i = 0; i < 81; i++) {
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
        const target = gameState.findTargetNumber || 1;
        const grid = gameState.findGrid || [];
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
          lastAction: `${turnColor.toUpperCase()}'s turn expired. Passed to ${nextT.toUpperCase()}.`,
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
      const turnKey = `${gameState.turn}_${gameState.hasRolled}_${gameState.status}_${gameState.diceValue ?? 0}`;
      if (prevTurnKeyRef.current !== turnKey) {
        prevTurnKeyRef.current = turnKey;
        setTimeLeft(20);
        hasTriggeredExpiryRef.current = false;
      }
    } else {
      setTimeLeft(20);
      hasTriggeredExpiryRef.current = false;
    }
  }, [gameState?.turn, gameState?.hasRolled, gameState?.status, gameState?.winner, gameState?.diceValue, isNoTimerGame]);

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
    }, 1200);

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
    isHost,
    myColor
  ]);

  const handleAddBot = async (targetColor?: Color) => {
    if (!activeRoomId) return;
    try {
      const { addBotToRoom } = await import("../services/network");
      const res = await addBotToRoom(activeRoomId, targetColor);
      if (res.error) {
        setError(res.error);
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
    lastAttemptedUpdatedAtRef, authEmail, setAuthEmail, isAdmin, userId, setUserId, gameState, setGameState, myColor, setMyColor, activeRoomId, setActiveRoomId, isLoading, setIsLoading, error, setError, copiedCode, setCopiedCode, copiedLink, setCopiedLink, showResultsScreen, setShowResultsScreen, timeLeft, setTimeLeft, dotsLineMode, setDotsLineMode, showLeaveWarning, setShowLeaveWarning, confirmDialog, setConfirmDialog, friends, setFriends, sentInvites, setSentInvites, volumeLevel, setLocalVolumeLevel, muted, setLocalMuted, soundSettings, setLocalSoundSettings, updateSoundConfig, showSettings, setShowSettings, showAdminControls, setShowAdminControls, showGameRules, setShowGameRules, showForceDicePanel, setShowForceDicePanel, clickedProfile, setClickedProfile, showProfileModal, setShowProfileModal, isDrawCooldown, setIsDrawCooldown, showMemoryHints, setShowMemoryHints, isOnline, setIsOnline, selectedDiceSkin, setSelectedDiceSkin, activeReactTargetColor, setActiveReactTargetColor, isDiceSpinning, setIsDiceSpinning, lastProcessedUpdatedAtRef, pageTheme, setPageTheme, globalSettings, setGlobalSettings, lastDiceValues, setLastDiceValues, lastReactionTimesRef, notifications, setNotifications, showNotificationsDropdown, setShowNotificationsDropdown, prevGameStateRef, handleStartOfflineGame, handleOfflineRollDice, handleOfflinePassTurn, handleOfflineRestart, handleCreateRoom, handleJoinRoom, handleStartGame, handleChangeGameType, handleToggleBusy, handleAdminTogglePause, handleTogglePause, handleRollDice, handleDrawRequest, handleAcceptDraw, handleDeclineDraw, handleMoveToken, handleRestart, handleRequestSwap, handleAcceptSwap, handleRejectSwap, handleLeaveRoom, handleLeaveClick, handleCopyCodeOnly, handleCopyLink, handlePlayReaction, getActivePlayersList, isMyTurn, isHost, activePlayers, triggerAutoRollAndMove, triggerAutoMove, triggerAutoPassNonDiceGame, handleOfflineAutoPlay, prevTurnRef, prevRolledRef, renderAdminMemoryPeek,
    activeToasts, setActiveToasts, handleAcceptInvite, handleRejectInvite,
    handleCheckersMove, handleChessMove, handleXoxMove, handleConnect4Move, handleReversiMove, handleGomokuMove, handleMemoryMove, handleDotsMove, handleBingoMove, handleFindMove,
    handleGoMove, handleGoPass, handleWordMove, handleQuoridorMove, handleSOSMove,
    handleAddBot, handleRemoveBot, handleSendQuickChat
  };
}
