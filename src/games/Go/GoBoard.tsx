import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Color } from '../../types';
import { playGomokuMoveSound } from "../../services/audio";
import { getGoNeighbors, checkGoMove, hasAnyGoLegalMove } from './GoLogic';

interface GoBoardProps {
  gameState: GameState;
  myColor: Color | null;
  onGoMove?: (idx: number) => void;
  onGoPass?: () => void;
  timeLeft?: number;
  // v1.4.15: equipped board skin key (from Board.tsx, which tracks
  // boardThemeSelected with live sync). Board colours follow it.
  boardTheme?: string;
}

// v1.4.15: board colours per board skin. Classic keeps the original
// wood palette exactly; stones are never recoloured.
const GO_BOARD_COLORS: Record<string, { board: string; border: string; grain: string; line: string; hoshi: string; hover: string }> = {
  classic:   { board: '#e8be89', border: '#734a22', grain: '#deb179', line: 'rgba(102,62,24,0.45)', hoshi: '#4a2e12', hover: 'rgba(74,46,18,0.15)' },
  marble:    { board: '#f5efe3', border: '#c2a36b', grain: '#e7dcc3', line: 'rgba(169,138,82,0.55)', hoshi: '#8a6d3b', hover: 'rgba(138,109,59,0.15)' },
  cyberpunk: { board: '#0a0f1e', border: '#164e63', grain: '#0f2e3d', line: 'rgba(34,211,238,0.4)', hoshi: '#22d3ee', hover: 'rgba(34,211,238,0.15)' },
  cosmic:    { board: '#2e2157', border: '#5b4b8a', grain: '#453373', line: 'rgba(196,181,253,0.4)', hoshi: '#c4b5fd', hover: 'rgba(196,181,253,0.18)' },
  diamond:   { board: '#eaf6fa', border: '#8fc3d9', grain: '#d9eef5', line: 'rgba(111,168,191,0.55)', hoshi: '#4a7c94', hover: 'rgba(74,124,148,0.15)' },
  crimson:   { board: '#2a0810', border: '#8a2432', grain: '#3a0a12', line: 'rgba(251,113,133,0.35)', hoshi: '#fb7185', hover: 'rgba(251,113,133,0.15)' },
  emerald:   { board: '#d1fae5', border: '#047857', grain: '#a7f3d0', line: 'rgba(4,120,87,0.45)', hoshi: '#065f46', hover: 'rgba(4,120,87,0.15)' },
};

export default function GoBoard({ gameState, myColor, onGoMove, onGoPass, timeLeft, boardTheme }: GoBoardProps) {
  const colors = GO_BOARD_COLORS[boardTheme || 'classic'] || GO_BOARD_COLORS.classic;
  const board = gameState.goBoard || Array((gameState.goBoardSize === 19 ? 19 : 9) ** 2).fill(null);
  // v1.4.25: 9 or 19, derived from the board array length.
  const N = Math.round(Math.sqrt(board.length)) || 9;
  const captures = gameState.goCaptures || { red: 0, green: 0, yellow: 0, blue: 0 };
  const isTurn = (gameState.isOffline || gameState.turn === myColor) && !gameState.winner && gameState.status === 'playing';
  const activeColors = Object.keys(gameState.players || {}).filter(c => gameState.players[c as Color]) as Color[];

  // Hoshi (star points) as [row, col] pairs.
  const starPoints: [number, number][] = N === 19
    ? [[3, 3], [3, 9], [3, 15], [9, 3], [9, 9], [9, 15], [15, 3], [15, 9], [15, 15]]
    : [[2, 2], [2, 6], [4, 4], [6, 2], [6, 6]];

  const handleCellClick = (idx: number) => {
    if (!isTurn || board[idx] !== null) return;
    
    // Check if move is valid (not suicide)
    const { isSuicide } = checkGoMove(board, idx, myColor as Color);
    if (isSuicide) {
      // Suicide is forbidden
      return;
    }

    playGomokuMoveSound();
    onGoMove?.(idx);
  };

  return (
    <div
      className="relative w-full h-full aspect-square bg-[var(--go-board)] rounded-2xl border-4 border-[var(--go-border)] shadow-[0_15px_30px_rgba(0,0,0,0.5)] overflow-hidden select-none"
      style={{
        '--go-board': colors.board,
        '--go-border': colors.border,
        '--go-grain': colors.grain,
        '--go-line': colors.line,
        '--go-hoshi': colors.hoshi,
        '--go-hover': colors.hover,
      } as React.CSSProperties}
    >
      
      {/* Draw Wood Grain Ring & Grid */}
      <div className="absolute inset-0 bg-[var(--go-grain)] opacity-40 mix-blend-overlay pointer-events-none" />
      
      {/* Background Grid Lines + Star Points (Hoshi).
          The layer is inset by half a cell on every side, so the
          justify-between lines land exactly on the cell centres of the
          inset-0 intersection grid below. */}
      <div
        className="absolute pointer-events-none z-0"
        style={{ inset: `${50 / N}%` }}
      >
        <div className="absolute inset-0 flex flex-col justify-between">
          {Array(N).fill(null).map((_, r) => (
            <div key={`row-line-${r}`} className="w-full h-[1.5px] bg-[var(--go-line)]" />
          ))}
        </div>
        <div className="absolute inset-0 flex justify-between">
          {Array(N).fill(null).map((_, c) => (
            <div key={`col-line-${c}`} className="w-[1.5px] h-full bg-[var(--go-line)]" />
          ))}
        </div>
        {starPoints.map(([r, c]) => (
          <div
            key={`hoshi-${r}-${c}`}
            className="absolute w-2 h-2 -ml-1 -mt-1 bg-[var(--go-hoshi)] rounded-full"
            style={{
              top: `${(r / (N - 1)) * 100}%`,
              left: `${(c / (N - 1)) * 100}%`,
            }}
          />
        ))}
      </div>

      {/* Interactive Intersections layer */}
      <div className="absolute inset-0 grid z-10" style={{ gridTemplateColumns: `repeat(${N}, 1fr)`, gridTemplateRows: `repeat(${N}, 1fr)` }}>
        {board.map((cell, idx) => {
          const { isSuicide } = isTurn && cell === null ? checkGoMove(board, idx, myColor as Color) : { isSuicide: false };
          const isClickable = isTurn && cell === null && !isSuicide;
          
          return (
            <div 
              key={`go-cell-${idx}`}
              className="w-full h-full relative flex items-center justify-center"
            >
              {/* Clicking Area */}
              <button
                type="button"
                onClick={() => handleCellClick(idx)}
                disabled={!isClickable}
                className={`absolute w-full h-full rounded-full flex items-center justify-center transition-all ${
                  isClickable 
                    ? 'hover:bg-[var(--go-hover)] cursor-pointer group active:scale-90 z-20' 
                    : 'cursor-default'
                }`}
              >
                {/* Hover previews */}
                {isClickable && (
                  <div className={`w-[70%] h-[70%] rounded-full opacity-0 group-hover:opacity-40 transition-opacity border-2 border-dashed ${
                    myColor === 'red' ? 'bg-rose-500 border-rose-300' :
                    myColor === 'green' ? 'bg-emerald-500 border-emerald-300' :
                    myColor === 'yellow' ? 'bg-amber-400 border-amber-200' :
                    'bg-blue-500 border-blue-300'
                  }`} />
                )}
              </button>

              {/* Placed stone */}
              <AnimatePresence>
                {cell && (
                  <motion.div
                    initial={{ scale: 0, rotate: -20, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className={`w-[78%] h-[78%] rounded-full shadow-[0_4px_8px_rgba(0,0,0,0.35)] border-t border-white/20 border-b border-black/45 relative z-10 ${
                      cell === 'red' ? 'bg-gradient-to-br from-rose-400 via-rose-500 to-rose-600' :
                      cell === 'green' ? 'bg-gradient-to-br from-emerald-400 via-emerald-500 to-emerald-600' :
                      cell === 'yellow' ? 'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500' :
                      'bg-gradient-to-br from-blue-400 via-blue-500 to-blue-600'
                    }`}
                  >
                    {/* Realistic stone gloss */}
                    <div className="absolute top-[10%] left-[15%] w-[35%] h-[20%] rounded-full bg-white/25 blur-[1px]" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
