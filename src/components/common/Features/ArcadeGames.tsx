import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Gamepad2, 
  ArrowLeft, 
  RefreshCw, 
  User, 
  Cpu, 
  Check, 
  HelpCircle, 
  Trophy, 
  Zap, 
  ChevronRight, 
  Dice5, 
  Sparkles, 
  Volume2,
  Bot,
  Rocket,
  Crown,
  TrendingUp,
  Worm,
  PartyPopper,
  Handshake
} from 'lucide-react';
import { playMenuClickSound, playNotificationSound } from "../../../services/audio";
import { useLanguage, formatStr, gameName } from '../../../lib/i18n';

// Types for the Games Arcade
type GameType = 'menu' | 'snakes' | 'xox';

// --- SNAKES & LADDERS CONSTANTS ---
interface PathItem {
  start: number;
  end: number;
  type: 'snake' | 'ladder';
  color: string;
}

const BOARD_PATHS: PathItem[] = [
  // Ladders (Upwards) - Greenish / Teal
  { start: 4, end: 14, type: 'ladder', color: '#10b981' },
  { start: 9, end: 31, type: 'ladder', color: '#10b981' },
  { start: 20, end: 38, type: 'ladder', color: '#10b981' },
  { start: 28, end: 84, type: 'ladder', color: '#059669' },
  { start: 40, end: 59, type: 'ladder', color: '#10b981' },
  { start: 51, end: 67, type: 'ladder', color: '#10b981' },
  { start: 63, end: 81, type: 'ladder', color: '#059669' },
  { start: 71, end: 91, type: 'ladder', color: '#10b981' },
  // Snakes (Downwards) - Rose / Crimson
  { start: 17, end: 7, type: 'snake', color: '#f43f5e' },
  { start: 54, end: 34, type: 'snake', color: '#f43f5e' },
  { start: 62, end: 19, type: 'snake', color: '#e11d48' },
  { start: 64, end: 60, type: 'snake', color: '#f43f5e' },
  { start: 87, end: 24, type: 'snake', color: '#be123c' },
  { start: 93, end: 73, type: 'snake', color: '#f43f5e' },
  { start: 95, end: 75, type: 'snake', color: '#f43f5e' },
  { start: 99, end: 78, type: 'snake', color: '#be123c' },
];

interface SnakePlayer {
  id: number;
  name: string;
  color: string;
  position: number; // 1 to 100
  isComputer: boolean;
}

// Helper to convert tile ID (1-100) to grid coordinates (0-9 for row/col)
// 1 is bottom-left, 100 is top-left
function getTileCoords(tile: number) {
  const zeroBased = tile - 1;
  const row = 9 - Math.floor(zeroBased / 10);
  const colInRow = zeroBased % 10;
  // Boustrophedon / Serpentine ordering: even rows (from bottom, where row 9 is bottom row) 
  // are left-to-right, odd rows are right-to-left.
  const isRightToLeft = (9 - row) % 2 === 1;
  const col = isRightToLeft ? 9 - colInRow : colInRow;
  return { row, col };
}

export function ArcadeGames() {
  const { t } = useLanguage();
  const [activeGame, setActiveGame] = useState<GameType>('menu');

  // Audio trigger helpers
  const triggerSound = (type: 'click' | 'win' | 'dice' | 'snake' | 'ladder') => {
    try {
      if (type === 'click') {
        playMenuClickSound();
      } else {
        playNotificationSound();
      }
    } catch (e) {
      // Audio fallback
    }
  };

  return (
    <div className="w-full bg-slate-900/60 border border-slate-800/80 rounded-3xl p-4 sm:p-6 shadow-2xl relative overflow-hidden backdrop-blur-md">
      {/* Visual Ambient Light glow effect */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col gap-5">
        {/* Header Title Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white tracking-wide uppercase font-sans">
                {t.arcade_title}
              </h2>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest font-mono">
                {activeGame === 'menu' ? t.arcade_subtitleMenu : activeGame === 'snakes' ? t.game_arcade_snakes_classic : t.game_arcade_xox_multi}
              </p>
            </div>
          </div>

          {activeGame !== 'menu' && (
            <button
              onClick={() => {
                triggerSound('click');
                setActiveGame('menu');
              }}
              className="px-3.5 py-1.5 bg-slate-800/80 hover:bg-slate-700/80 hover:text-white text-slate-300 rounded-xl border border-slate-700/50 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all duration-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> {t.arcade_back}
            </button>
          )}
        </div>

        {/* Dynamic Inner Screens */}
        <AnimatePresence mode="wait">
          {activeGame === 'menu' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2"
            >
              {/* Game 1: Snakes and Ladders Card */}
              <div 
                onClick={() => {
                  triggerSound('click');
                  setActiveGame('snakes');
                }}
                className="group relative p-6 rounded-3xl bg-slate-950/45 border border-slate-850 hover:border-emerald-500/50 transition-all duration-300 cursor-pointer flex flex-col gap-4 overflow-hidden shadow-lg hover:shadow-emerald-500/5"
              >
                {/* Background Grid Pattern */}
                <div className="absolute inset-0 bg-[radial-gradient(#10b981_0.5px,transparent_0.5px)] [background-size:12px_12px] opacity-5 group-hover:opacity-10 transition-opacity" />
                <div className="absolute top-0 right-0 h-1/2 w-1/3 bg-gradient-to-bl from-emerald-500/10 to-transparent blur-xl pointer-events-none" />

                <div className="flex items-start justify-between relative z-10">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform duration-300">
                    <TrendingUp className="w-6 h-6 text-emerald-400" />
                  </div>
                  <span className="text-[9px] font-mono font-extrabold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                    {t.arcade_snakesPlayers}
                  </span>
                </div>

                <div className="space-y-1 relative z-10">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider font-sans group-hover:text-emerald-300 transition-colors">
                    {gameName(t, 'snakes')}
                  </h3>
                  <p className="text-xs text-slate-400 font-medium leading-relaxed">
                    {t.arcade_snakesDesc}
                  </p>
                </div>

                <div className="mt-auto pt-3 border-t border-slate-900 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-500 group-hover:text-emerald-400 transition-colors relative z-10 font-mono">
                  <span>{t.arcade_launch}</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Game 2: XOX (Tic-Tac-Toe) Card */}
              <div 
                onClick={() => {
                  triggerSound('click');
                  setActiveGame('xox');
                }}
                className="group relative p-6 rounded-3xl bg-slate-950/45 border border-slate-850 hover:border-indigo-500/50 transition-all duration-300 cursor-pointer flex flex-col gap-4 overflow-hidden shadow-lg hover:shadow-indigo-500/5"
              >
                {/* Background Grid Pattern */}
                <div className="absolute inset-0 bg-[radial-gradient(#6366f1_0.5px,transparent_0.5px)] [background-size:12px_12px] opacity-5 group-hover:opacity-10 transition-opacity" />
                <div className="absolute top-0 right-0 h-1/2 w-1/3 bg-gradient-to-bl from-indigo-500/10 to-transparent blur-xl pointer-events-none" />

                <div className="flex items-start justify-between relative z-10">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform duration-300">
                    <span className="text-2xl font-black font-sans text-indigo-400">XOX</span>
                  </div>
                  <span className="text-[9px] font-mono font-extrabold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                    {t.arcade_xoxPlayers}
                  </span>
                </div>

                <div className="space-y-1 relative z-10">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider font-sans group-hover:text-indigo-300 transition-colors">
                    {t.game_arcade_xox_glow}
                  </h3>
                  <p className="text-xs text-slate-400 font-medium leading-relaxed">
                    {t.arcade_xoxDesc}
                  </p>
                </div>

                <div className="mt-auto pt-3 border-t border-slate-900 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-500 group-hover:text-indigo-400 transition-colors relative z-10 font-mono">
                  <span>{t.arcade_launch}</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </motion.div>
          )}

          {activeGame === 'snakes' && <SnakesGame triggerSound={triggerSound} />}
          {activeGame === 'xox' && <XoxGame triggerSound={triggerSound} />}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ==========================================
// --- SNAKES & LADDERS SUB-COMPONENT ---
// ==========================================
function SnakesGame({ triggerSound }: { triggerSound: (t: any) => void }) {
  const { t } = useLanguage();
  const [isPlaying, setIsPlaying] = useState(false);
  const [players, setPlayers] = useState<SnakePlayer[]>([
    { id: 1, name: formatStr(t.arcade_playerName, { n: 1 }), color: '#3b82f6', position: 1, isComputer: false },
    { id: 2, name: t.arcade_computerBot, color: '#ef4444', position: 1, isComputer: true },
  ]);
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0);
  const [diceVal, setDiceVal] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [winner, setWinner] = useState<SnakePlayer | null>(null);
  const [gameLog, setGameLog] = useState<string[]>([t.arcade_logWelcome]);
  
  // Custom Board Setup State
  const [numPlayers, setNumPlayers] = useState(2);
  const [botCount, setBotCount] = useState(1);

  const containerRef = useRef<HTMLDivElement>(null);
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 });

  // Monitor board resizing to correctly draw snakes/ladders connection lines
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setBoardSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [isPlaying]);

  // Handle setting up game
  const handleStartGame = () => {
    triggerSound('click');
    const pList: SnakePlayer[] = [];
    const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b']; // Blue, Red, Green, Yellow
    
    // Build player list
    for (let i = 0; i < numPlayers; i++) {
      const isBot = i >= (numPlayers - botCount);
      pList.push({
        id: i + 1,
        name: isBot ? formatStr(t.arcade_aiBotName, { n: i + 1 - (numPlayers - botCount) }) : formatStr(t.arcade_playerName, { n: i + 1 }),
        color: colors[i % colors.length],
        position: 1,
        isComputer: isBot,
      });
    }

    setPlayers(pList);
    setCurrentPlayerIdx(0);
    setDiceVal(null);
    setWinner(null);
    setGameLog([t.arcade_logStarted]);
    setIsPlaying(true);
  };

  // Turn logic trigger for AI or Human
  const activePlayer = players[currentPlayerIdx];

  useEffect(() => {
    if (!isPlaying || winner || isRolling) return;

    if (activePlayer.isComputer) {
      // Trigger auto roll for computer with slight delay
      const timer = setTimeout(() => {
        rollDice();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, currentPlayerIdx, winner, isRolling]);

  // Main roll dice function
  const rollDice = () => {
    if (isRolling || winner) return;
    setIsRolling(true);
    triggerSound('dice');

    let rollCount = 0;
    const interval = setInterval(() => {
      setDiceVal(Math.floor(Math.random() * 6) + 1);
      rollCount++;
      if (rollCount > 8) {
        clearInterval(interval);
        finalizeRoll();
      }
    }, 100);
  };

  const finalizeRoll = () => {
    const roll = Math.floor(Math.random() * 6) + 1;
    setDiceVal(roll);
    setIsRolling(false);

    setPlayers((prevPlayers) => {
      const nextPlayers = [...prevPlayers];
      const p = { ...nextPlayers[currentPlayerIdx] };
      const startPos = p.position;
      let newPos = startPos + roll;

      if (newPos > 100) {
        // Must roll exact to reach 100
        setGameLog(prev => [formatStr(t.arcade_logExact, { name: p.name, roll }), ...prev]);
        nextTurn();
        return prevPlayers;
      }

      p.position = newPos;
      let logMsg = formatStr(t.arcade_logMoved, { name: p.name, roll, tile: newPos });

      // Check for Snakes or Ladders
      const pathHit = BOARD_PATHS.find(path => path.start === newPos);
      if (pathHit) {
        p.position = pathHit.end;
        if (pathHit.type === 'ladder') {
          triggerSound('ladder');
          logMsg += formatStr(t.arcade_logLadder, { tile: pathHit.end });
        } else {
          triggerSound('snake');
          logMsg += formatStr(t.arcade_logSnake, { tile: pathHit.end });
        }
      }

      nextPlayers[currentPlayerIdx] = p;
      setGameLog(prev => [logMsg, ...prev]);

      // Win check
      if (p.position === 100) {
        setWinner(p);
        triggerSound('win');
      } else {
        nextTurn();
      }

      return nextPlayers;
    });
  };

  const nextTurn = () => {
    setCurrentPlayerIdx((prev) => (prev + 1) % players.length);
  };

  // Render path overlay lines using SVG
  const renderSVGLines = () => {
    if (boardSize.width === 0 || boardSize.height === 0) return null;

    return (
      <svg 
        className="absolute inset-0 pointer-events-none z-15"
        style={{ width: '100%', height: '100%' }}
      >
        <defs>
          {/* Arrow / Marker styles */}
          <marker id="ladder-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="snake-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
          </marker>
        </defs>

        {BOARD_PATHS.map((path, idx) => {
          const startCoords = getTileCoords(path.start);
          const endCoords = getTileCoords(path.end);

          // Find exact center center positions for these coordinate cells
          const cellWidth = boardSize.width / 10;
          const cellHeight = boardSize.height / 10;

          const startX = startCoords.col * cellWidth + cellWidth / 2;
          const startY = startCoords.row * cellHeight + cellHeight / 2;
          const endX = endCoords.col * cellWidth + cellWidth / 2;
          const endY = endCoords.row * cellHeight + cellHeight / 2;

          const isLadder = path.type === 'ladder';

          return (
            <g key={`path-${idx}`}>
              {/* Core connection indicator line */}
              <line
                x1={startX}
                y1={startY}
                x2={endX}
                y2={endY}
                stroke={path.color}
                strokeWidth={isLadder ? "3" : "4"}
                strokeDasharray={isLadder ? "2,4" : "none"}
                strokeLinecap="round"
                className={isLadder ? "animate-pulse" : ""}
                opacity="0.65"
                markerEnd={isLadder ? "url(#ladder-arrow)" : "url(#snake-arrow)"}
              />
              {/* Connection points */}
              <circle cx={startX} cy={startY} r="3.5" fill={path.color} opacity="0.9" />
              <circle cx={endX} cy={endY} r="3.5" fill={path.color} opacity="0.9" />
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5 pt-2">
      {/* Configuration Pre-Game setup view */}
      {!isPlaying ? (
        <div className="w-full max-w-md mx-auto bg-slate-950/50 p-6 rounded-3xl border border-slate-800/80 space-y-5 text-left">
          <div className="space-y-1">
            <h3 className="text-sm font-black text-white uppercase tracking-wider">
              <Gamepad2 className="w-4 h-4 text-emerald-400 inline-block align-[-2px] mr-1.5" />{t.arcade_snakesSetup}
            </h3>
            <p className="text-xs text-slate-400 font-medium">
              {t.arcade_snakesSetupDesc}
            </p>
          </div>

          <div className="space-y-4">
            {/* Total players picker */}
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black tracking-wider text-slate-400 block font-mono">
                {t.arcade_numPlayers}
              </label>
              <div className="flex gap-2">
                {[2, 3, 4].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      triggerSound('click');
                      setNumPlayers(num);
                      if (botCount >= num) {
                        setBotCount(num - 1);
                      }
                    }}
                    className={`flex-1 p-3 rounded-2xl border text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      numPlayers === num
                        ? 'bg-emerald-505/20 border-emerald-500 text-emerald-400'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {formatStr(t.arcade_playersBtn, { n: num })}
                  </button>
                ))}
              </div>
            </div>

            {/* AI Bots count picker */}
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black tracking-wider text-slate-400 block font-mono">
                {t.arcade_botOpponents}
              </label>
              <div className="flex gap-2">
                {Array.from({ length: numPlayers }, (_, i) => i).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      triggerSound('click');
                      setBotCount(count);
                    }}
                    className={`flex-1 p-3 rounded-2xl border text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      botCount === count
                        ? 'bg-indigo-505/20 border-indigo-500 text-indigo-400'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {count === 0 ? t.arcade_noBots : count === 1 ? t.arcade_oneBot : formatStr(t.arcade_nBots, { n: count })}
                  </button>
                ))}
              </div>
            </div>

            {/* Confirm Start Button */}
            <button
              onClick={handleStartGame}
              className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-black rounded-2xl text-xs font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] cursor-pointer text-center"
            >
              <Rocket className="w-4 h-4 inline-block align-[-2px] mr-1.5" />{t.arcade_startRace}
            </button>
          </div>
        </div>
      ) : (
        /* ACTIVE GAME BOARD & CONTROLS VIEW */
        <>
          {/* LEFT COLUMN: The 10x10 snakes & ladders gameboard */}
          <div className="flex-1 flex flex-col items-center gap-3">
            <div 
              ref={containerRef}
              className="w-full aspect-square max-w-[480px] bg-slate-950 border-2 border-slate-800/80 rounded-2xl relative overflow-hidden select-none grid grid-cols-10 grid-rows-10"
            >
              {/* Background grid tiles rendering */}
              {Array.from({ length: 100 }, (_, index) => {
                const tileNum = 100 - index;
                // Get grid coordinates
                const { row, col } = getTileCoords(tileNum);
                
                // Color formatting (checkerboard pattern)
                const isEven = (row + col) % 2 === 0;
                const tileBg = isEven ? 'bg-slate-900/85' : 'bg-slate-950/95';

                // Check for start/end paths
                const hasLadderStart = BOARD_PATHS.some(p => p.start === tileNum && p.type === 'ladder');
                const hasLadderEnd = BOARD_PATHS.some(p => p.end === tileNum && p.type === 'ladder');
                const hasSnakeStart = BOARD_PATHS.some(p => p.start === tileNum && p.type === 'snake');
                const hasSnakeEnd = BOARD_PATHS.some(p => p.end === tileNum && p.type === 'snake');

                // Players currently occupying this tile
                const playersHere = players.filter(p => p.position === tileNum);

                return (
                  <div
                    key={`tile-${tileNum}`}
                    className={`relative border-[0.5px] border-slate-800/35 flex flex-col items-center justify-center ${tileBg}`}
                    style={{
                      gridRowStart: row + 1,
                      gridColumnStart: col + 1,
                    }}
                  >
                    {/* Tile number print */}
                    <span className="absolute top-1 left-1 text-[8px] font-bold text-slate-600 font-mono">
                      {tileNum}
                    </span>

                    {/* Cute decorations/highlights */}
                    {tileNum === 1 && (
                      <span className="text-[7px] text-emerald-400 font-black absolute bottom-1 left-1 font-mono uppercase tracking-tighter">
                        {t.arcade_startTile}
                      </span>
                    )}
                    {tileNum === 100 && (
                      <span className="text-[7px] text-amber-400 font-black absolute bottom-1 right-1 font-mono uppercase tracking-tighter animate-pulse">
                        <Crown className="w-2 h-2 inline-block align-[-1px] text-amber-400" /> {t.arcade_goalTile}
                      </span>
                    )}

                    {/* Small symbol hints inside the cell */}
                    {hasLadderStart && <span className="absolute bottom-1 right-1 text-[8px] flex" title={t.arcade_ladderStart}><TrendingUp className="w-2 h-2 text-emerald-400" /></span>}
                    {hasSnakeStart && <span className="absolute top-1 right-1 text-[8px] flex" title={t.arcade_snakeStart}><Worm className="w-2 h-2 text-rose-400" /></span>}

                    {/* Rendering player pieces inside this tile */}
                    <div className="flex flex-wrap gap-0.5 justify-center items-center p-1 relative z-20">
                      <AnimatePresence>
                        {playersHere.map((p) => (
                          <motion.div
                            key={p.id}
                            initial={{ scale: 0, y: 5 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0 }}
                            className="w-3 h-3 xs:w-4 xs:h-4 rounded-full border border-white/40 shadow-md flex items-center justify-center relative group"
                            style={{ backgroundColor: p.color }}
                            title={p.name}
                          >
                            <span className="text-[6px] xs:text-[7px] text-white font-black">
                              {p.isComputer ? <Bot className="w-2 h-2 text-white" /> : p.id}
                            </span>
                            {/* Piece floating ring */}
                            <div className="absolute inset-0 rounded-full border border-white/20 animate-ping opacity-45 pointer-events-none" />
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  </div>
                );
              })}

              {/* Dynamic Overlay Connection Lines for snakes and ladders */}
              {renderSVGLines()}
            </div>

            {/* Bottom mini legend */}
            <div className="flex items-center gap-4 text-[9px] font-mono font-bold uppercase text-slate-500">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" /> {t.arcade_legendLadders}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-rose-500 rounded-full" /> {t.arcade_legendSnakes}
              </span>
            </div>
          </div>

          {/* RIGHT COLUMN: Active HUD controller & Turn log details */}
          <div className="w-full lg:w-72 bg-slate-950/50 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-4 text-left">
            
            {/* Active turn details */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider font-mono">
                  {t.arcade_currentTurn}
                </span>
                <span className="text-[8px] uppercase font-black px-1.5 py-0.5 bg-slate-900 border border-slate-800 rounded-md font-mono text-slate-400">
                  {formatStr(t.arcade_playerOf, { cur: currentPlayerIdx + 1, total: players.length })}
                </span>
              </div>

              {/* Dynamic Turn Box */}
              <div 
                className="p-3 rounded-xl border flex items-center justify-between transition-all"
                style={{ borderColor: `${activePlayer.color}35`, backgroundColor: `${activePlayer.color}05` }}
              >
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-black" style={{ backgroundColor: activePlayer.color }}>
                    {activePlayer.isComputer ? <Bot className="w-3.5 h-3.5 text-white" /> : activePlayer.id}
                  </div>
                  <div>
                    <span className="text-xs font-black text-white block capitalize">
                      {activePlayer.name}
                    </span>
                    <span className="text-[9px] text-slate-400 block font-mono">
                      {t.arcade_tilePosition} <strong className="text-white">{activePlayer.position}</strong>
                    </span>
                  </div>
                </div>

                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
                  {activePlayer.isComputer ? t.arcade_aiBot : t.arcade_human}
                </div>
              </div>

              {/* Dice Roller trigger module */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-900 flex flex-col items-center justify-center gap-3 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/40 to-transparent pointer-events-none" />
                
                {/* Visual dice rendering */}
                <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-2xl text-white shadow-lg relative">
                  {isRolling ? (
                    <motion.div
                      animate={{ rotate: 360, scale: [1, 1.15, 1] }}
                      transition={{ duration: 0.6, repeat: Infinity, ease: 'linear' }}
                      className="text-indigo-400"
                    >
                      <Dice5 className="w-8 h-8" />
                    </motion.div>
                  ) : (
                    <span className="font-extrabold font-mono text-3xl text-emerald-400">
                      {diceVal !== null ? diceVal : '?'}
                    </span>
                  )}
                </div>

                {/* Roll Dice Button */}
                <button
                  type="button"
                  disabled={isRolling || activePlayer.isComputer || !!winner}
                  onClick={rollDice}
                  className={`w-full py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                    isRolling || !!winner
                      ? 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                      : activePlayer.isComputer
                        ? 'bg-slate-900 border border-slate-800 text-indigo-400/50 cursor-not-allowed'
                        : 'bg-indigo-600 hover:bg-indigo-500 border border-indigo-500 text-white cursor-pointer active:scale-[0.98]'
                  }`}
                >
                  <Dice5 className="w-4 h-4" />
                  {isRolling ? t.arcade_rolling : activePlayer.isComputer ? t.arcade_botThinking : t.arcade_rollDice}
                </button>
              </div>
            </div>

            {/* Winner banner overlay if game finishes */}
            {winner && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-emerald-950/60 border border-emerald-500/30 p-3 rounded-xl flex flex-col gap-2 text-center"
              >
                <div className="flex items-center justify-center gap-1.5"><Trophy className="w-5 h-5 text-amber-400" /><Crown className="w-5 h-5 text-yellow-300" /><PartyPopper className="w-5 h-5 text-pink-400" /></div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block font-mono">
                    {t.arcade_winnerTitle}
                  </span>
                  <span className="text-xs font-black text-white block capitalize">
                    {formatStr(t.arcade_winnerText, { name: winner.name })}
                  </span>
                </div>
                <button
                  onClick={() => {
                    triggerSound('click');
                    setIsPlaying(false);
                  }}
                  className="w-full mt-1 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-lg text-[9px] font-black uppercase tracking-wider transition-all"
                >
                  {t.arcade_newRace}
                </button>
              </motion.div>
            )}

            {/* Game Logs Feed list */}
            <div className="flex-1 flex flex-col gap-2 min-h-[140px] max-h-[160px] overflow-hidden">
              <span className="text-[9px] uppercase font-black text-slate-500 tracking-wider font-mono">
                {t.arcade_eventLogs}
              </span>
              <div className="flex-1 overflow-y-auto bg-slate-950 p-2.5 rounded-xl border border-slate-900 font-mono text-[9px] leading-relaxed text-slate-400 space-y-1.5 scrollbar-thin">
                {gameLog.map((log, idx) => (
                  <div key={`log-${idx}`} className="border-b border-slate-900 pb-1 last:border-0">
                    {log}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ==========================================
// --- XOX / TIC-TAC-TOE SUB-COMPONENT ---
// ==========================================
type XoxMode = 'pvp' | 'ai';
type XoxDifficulty = 'easy' | 'medium' | 'hard';

function XoxGame({ triggerSound }: { triggerSound: (t: any) => void }) {
  const { t } = useLanguage();
  const [isPlaying, setIsPlaying] = useState(false);
  const [mode, setMode] = useState<XoxMode>('pvp');
  const [difficulty, setDifficulty] = useState<XoxDifficulty>('medium');

  // Game Board States
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [isXNext, setIsXNext] = useState(true); // Player X always starts
  const [winningLine, setWinningLine] = useState<number[] | null>(null);
  const [winnerSymbol, setWinnerSymbol] = useState<string | null>(null); // 'X', 'O', or 'DRAW'
  
  // Scoring / Wins tallies
  const [scores, setScores] = useState({ x: 0, o: 0, draws: 0 });

  // Start the setup game
  const handleStartGame = () => {
    triggerSound('click');
    setBoard(Array(9).fill(null));
    setIsXNext(true);
    setWinningLine(null);
    setWinnerSymbol(null);
    setIsPlaying(true);
  };

  // Check board state for win rules
  const checkWinner = (grid: (string | null)[]) => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
      [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
      [0, 4, 8], [2, 4, 6]             // Diagonals
    ];

    for (const line of lines) {
      const [a, b, c] = line;
      if (grid[a] && grid[a] === grid[b] && grid[a] === grid[c]) {
        return { winner: grid[a], line };
      }
    }

    if (grid.every(cell => cell !== null)) {
      return { winner: 'DRAW', line: null };
    }

    return null;
  };

  // Bot implementation turn selection (Minimax engine for Hard)
  useEffect(() => {
    if (!isPlaying || winnerSymbol || isXNext) return;
    if (mode !== 'ai') return;

    // Trigger AI play with delay
    const timer = setTimeout(() => {
      makeBotMove();
    }, 800);

    return () => clearTimeout(timer);
  }, [isPlaying, isXNext, winnerSymbol, mode]);

  const makeBotMove = () => {
    const availableIndices: number[] = [];
    board.forEach((cell, idx) => {
      if (cell === null) availableIndices.push(idx);
    });

    if (availableIndices.length === 0) return;

    let targetIdx = -1;

    if (difficulty === 'easy') {
      // Choose random cell
      const random = Math.floor(Math.random() * availableIndices.length);
      targetIdx = availableIndices[random];
    } else if (difficulty === 'medium') {
      // 50% chance block or win, 50% random
      if (Math.random() > 0.5) {
        targetIdx = getBestMove(board, 'O'); // Find smart move
      }
      if (targetIdx === -1) {
        const random = Math.floor(Math.random() * availableIndices.length);
        targetIdx = availableIndices[random];
      }
    } else {
      // HARD (Perfect minimax search)
      targetIdx = getBestMove(board, 'O');
    }

    if (targetIdx !== -1) {
      handleCellClick(targetIdx, true);
    }
  };

  // Minimax minimax helper functions
  const getBestMove = (grid: (string | null)[], currentTurn: string): number => {
    // 1. Check if we can win immediately
    for (let i = 0; i < 9; i++) {
      if (grid[i] === null) {
        const copy = [...grid];
        copy[i] = currentTurn;
        const winCheck = checkWinner(copy);
        if (winCheck && winCheck.winner === currentTurn) {
          return i;
        }
      }
    }

    // 2. Check if we need to block opponent win
    const opponent = currentTurn === 'O' ? 'X' : 'O';
    for (let i = 0; i < 9; i++) {
      if (grid[i] === null) {
        const copy = [...grid];
        copy[i] = opponent;
        const winCheck = checkWinner(copy);
        if (winCheck && winCheck.winner === opponent) {
          return i;
        }
      }
    }

    // 3. Fallback priority positioning
    // Center cell (4)
    if (grid[4] === null) return 4;

    // Corners (0, 2, 6, 8)
    const corners = [0, 2, 6, 8];
    const emptyCorners = corners.filter(idx => grid[idx] === null);
    if (emptyCorners.length > 0) {
      return emptyCorners[Math.floor(Math.random() * emptyCorners.length)];
    }

    // Edges
    const edges = [1, 3, 5, 7];
    const emptyEdges = edges.filter(idx => grid[idx] === null);
    if (emptyEdges.length > 0) {
      return emptyEdges[Math.floor(Math.random() * emptyEdges.length)];
    }

    return -1;
  };

  // Handle Cell selection
  const handleCellClick = (index: number, isBotBypass = false) => {
    if (board[index] || winnerSymbol) return;
    if (mode === 'ai' && !isXNext && !isBotBypass) return; // Prevent human playing as O in AI mode

    triggerSound('click');

    const nextBoard = [...board];
    const activeSymbol = isXNext ? 'X' : 'O';
    nextBoard[index] = activeSymbol;
    setBoard(nextBoard);

    // Evaluate game
    const result = checkWinner(nextBoard);
    if (result) {
      if (result.winner === 'DRAW') {
        setWinnerSymbol('DRAW');
        setScores(prev => ({ ...prev, draws: prev.draws + 1 }));
        triggerSound('snake'); // tie notification
      } else {
        setWinnerSymbol(result.winner);
        setWinningLine(result.line);
        triggerSound('win');
        if (result.winner === 'X') {
          setScores(prev => ({ ...prev, x: prev.x + 1 }));
        } else {
          setScores(prev => ({ ...prev, o: prev.o + 1 }));
        }
      }
    } else {
      setIsXNext(!isXNext);
    }
  };

  const handleResetScores = () => {
    triggerSound('click');
    setScores({ x: 0, o: 0, draws: 0 });
    handleStartGame();
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5 pt-2">
      {/* Configuration Pre-Game setup view */}
      {!isPlaying ? (
        <div className="w-full max-w-md mx-auto bg-slate-950/50 p-6 rounded-3xl border border-slate-800/80 space-y-5 text-left">
          <div className="space-y-1">
            <h3 className="text-sm font-black text-white uppercase tracking-wider">
              <Gamepad2 className="w-4 h-4 text-indigo-400 inline-block align-[-2px] mr-1.5" />{t.arcade_xoxSetup}
            </h3>
            <p className="text-xs text-slate-400 font-medium">
              {t.arcade_xoxSetupDesc}
            </p>
          </div>

          <div className="space-y-4">
            {/* Play Mode picker */}
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black tracking-wider text-slate-400 block font-mono">
                {t.arcade_selectMode}
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerSound('click');
                    setMode('pvp');
                  }}
                  className={`flex-1 p-3.5 rounded-2xl border text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center gap-1 ${
                    mode === 'pvp'
                      ? 'bg-indigo-505/20 border-indigo-500 text-indigo-400'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <User className="w-4 h-4" />
                  <span>{t.arcade_passPlay}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerSound('click');
                    setMode('ai');
                  }}
                  className={`flex-1 p-3.5 rounded-2xl border text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center gap-1 ${
                    mode === 'ai'
                      ? 'bg-indigo-505/20 border-indigo-500 text-indigo-400'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <Cpu className="w-4 h-4" />
                  <span>{t.arcade_vsAi}</span>
                </button>
              </div>
            </div>

            {/* AI Difficulty Picker (Shown only in VS Computer mode) */}
            {mode === 'ai' && (
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-black tracking-wider text-slate-400 block font-mono">
                  {t.arcade_botLevel}
                </label>
                <div className="flex gap-2">
                  {(['easy', 'medium', 'hard'] as XoxDifficulty[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => {
                        triggerSound('click');
                        setDifficulty(level);
                      }}
                      className={`flex-1 py-2.5 rounded-xl border text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                        difficulty === level
                          ? 'bg-amber-450/20 border-amber-500 text-amber-400'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      {level === 'easy' ? t.arcade_diffEasy : level === 'medium' ? t.arcade_diffMedium : t.arcade_diffHard}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Confirm Launch Button */}
            <button
              onClick={handleStartGame}
              className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(99,102,241,0.3)] cursor-pointer text-center"
            >
              <Rocket className="w-4 h-4 inline-block align-[-2px] mr-1.5" />{t.arcade_launchArena}
            </button>
          </div>
        </div>
      ) : (
        /* ACTIVE GAMEPLAY HUD */
        <>
          {/* LEFT PANEL: 3x3 Grid of Board */}
          <div className="flex-1 flex flex-col items-center justify-center p-2 relative">
            <div className="grid grid-cols-3 gap-3 w-full max-w-[320px] aspect-square bg-slate-950 p-4 rounded-3xl border border-slate-800/80 shadow-2xl relative">
              {board.map((cell, idx) => {
                const isWinningCell = winningLine?.includes(idx);
                return (
                  <button
                    key={`cell-${idx}`}
                    type="button"
                    disabled={!!cell || !!winnerSymbol || (mode === 'ai' && !isXNext)}
                    onClick={() => handleCellClick(idx)}
                    className={`rounded-2xl border transition-all duration-200 cursor-pointer flex items-center justify-center relative overflow-hidden select-none active:scale-95 ${
                      isWinningCell
                        ? 'bg-emerald-950/40 border-emerald-500 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.25)]'
                        : cell === 'X'
                          ? 'bg-indigo-950/20 border-indigo-500/40 text-indigo-400'
                          : cell === 'O'
                            ? 'bg-rose-950/20 border-rose-500/40 text-rose-400'
                            : 'bg-slate-900 border-slate-800/80 hover:border-slate-700 hover:bg-slate-850/50'
                    }`}
                  >
                    <AnimatePresence>
                      {cell && (
                        <motion.span
                          initial={{ scale: 0, rotate: -45 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0 }}
                          className="text-4xl font-extrabold font-sans tracking-wide select-none pointer-events-none"
                        >
                          {cell}
                        </motion.span>
                      )}
                    </AnimatePresence>

                    {/* Fancy dynamic border flare on hover */}
                    {!cell && !winnerSymbol && (
                      <div className="absolute inset-0 bg-white/5 opacity-0 hover:opacity-100 transition-opacity" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT PANEL: HUD Scores & Turn display controls */}
          <div className="w-full lg:w-72 bg-slate-950/50 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-4 text-left">
            
            <div className="space-y-4">
              {/* Leader stats counters */}
              <div>
                <span className="text-[10px] uppercase font-black text-slate-500 tracking-wider font-mono block mb-2">
                  {t.arcade_sessionScores}
                </span>
                <div className="grid grid-cols-3 gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-900 text-center font-mono text-[10px]">
                  <div>
                    <span className="text-slate-400 block text-[8px] uppercase">{t.arcade_xWins}</span>
                    <strong className="text-indigo-400 text-xs font-black">{scores.x}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[8px] uppercase">{t.arcade_draws}</span>
                    <strong className="text-slate-300 text-xs font-black">{scores.draws}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[8px] uppercase">{t.arcade_oWins}</span>
                    <strong className="text-rose-400 text-xs font-black">{scores.o}</strong>
                  </div>
                </div>
              </div>

              {/* Next turn tracker */}
              {!winnerSymbol && (
                <div className="p-3 bg-slate-900/60 border border-slate-850 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block font-mono">
                      {t.arcade_activePlayer}
                    </span>
                    <span className="text-xs font-extrabold text-white block">
                      {isXNext ? t.arcade_playerXYou : mode === 'ai' ? t.arcade_computerBot : t.arcade_playerO}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full animate-ping ${isXNext ? 'bg-indigo-400' : 'bg-rose-400'}`} />
                    <span className={`text-sm font-black uppercase font-mono ${isXNext ? 'text-indigo-400' : 'text-rose-400'}`}>
                      {isXNext ? 'X' : 'O'}
                    </span>
                  </div>
                </div>
              )}

              {/* End status notification banner */}
              {winnerSymbol && (
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className={`p-4 rounded-xl border text-center space-y-2 relative overflow-hidden ${
                    winnerSymbol === 'DRAW'
                      ? 'bg-slate-900 border-slate-700'
                      : winnerSymbol === 'X'
                        ? 'bg-indigo-950/40 border-indigo-500/30'
                        : 'bg-rose-950/40 border-rose-500/30'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    {winnerSymbol === 'DRAW' ? (
                      <><Handshake className="w-5 h-5 text-slate-300" /><Handshake className="w-5 h-5 text-slate-300" /></>
                    ) : (
                      <><Trophy className="w-5 h-5 text-amber-400" /><PartyPopper className="w-5 h-5 text-pink-400" /><Crown className="w-5 h-5 text-yellow-300" /></>
                    )}
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-black tracking-wider text-slate-400 font-mono block">
                      {t.arcade_roundConcluded}
                    </span>
                    <span className="text-xs font-extrabold text-white block">
                      {winnerSymbol === 'DRAW' ? t.arcade_drawResult : formatStr(t.arcade_winResult, { symbol: winnerSymbol })}
                    </span>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleStartGame}
                      className="flex-1 py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all"
                    >
                      {t.arcade_playAgain}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerSound('click');
                        setIsPlaying(false);
                      }}
                      className="flex-1 py-2 bg-indigo-650 hover:bg-indigo-505 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all"
                    >
                      {t.arcade_exitArena}
                    </button>
                  </div>
                </motion.div>
              )}
            </div>

            {/* General Control Options */}
            <div className="space-y-2 pt-2 border-t border-slate-900">
              <button
                type="button"
                onClick={handleStartGame}
                className="w-full py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer text-slate-300 hover:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" /> {t.arcade_resetBoard}
              </button>
              <button
                type="button"
                onClick={handleResetScores}
                className="w-full py-2 hover:bg-red-500/15 border border-transparent hover:border-red-500/20 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer text-slate-500 hover:text-red-400"
              >
                {t.arcade_clearStats}
              </button>
            </div>

          </div>
        </>
      )}
    </div>
  );
}
