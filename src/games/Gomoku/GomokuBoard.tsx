import React from 'react';
import { playGomokuMoveSound } from "../../services/audio";
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Color } from '../../types';

interface GomokuProps {
  gameState: GameState;
  myColor: Color | null;
  onGomokuMove?: (idx: number) => void;
  timeLeft?: number;
  // v1.4.15: equipped board skin key (from Board.tsx, which tracks
  // boardThemeSelected with live sync). Board colours follow it.
  boardTheme?: string;
}

// v1.4.15: board colours per board skin. Classic keeps the original
// wood palette exactly; stones are never recoloured.
const GOMOKU_BOARD_COLORS: Record<string, { board: string; border: string; line: string; hover: string }> = {
  classic:   { board: '#d9b88c', border: '#5c3a21', line: 'rgba(92,58,33,0.3)', hover: 'rgba(0,0,0,0.1)' },
  marble:    { board: '#f5efe3', border: '#c2a36b', line: 'rgba(169,138,82,0.45)', hover: 'rgba(138,109,59,0.12)' },
  cyberpunk: { board: '#0e1626', border: '#164e63', line: 'rgba(34,211,238,0.35)', hover: 'rgba(34,211,238,0.12)' },
  cosmic:    { board: '#2e2157', border: '#5b4b8a', line: 'rgba(196,181,253,0.35)', hover: 'rgba(196,181,253,0.14)' },
  diamond:   { board: '#eaf6fa', border: '#8fc3d9', line: 'rgba(111,168,191,0.5)', hover: 'rgba(74,124,148,0.12)' },
  crimson:   { board: '#2a0810', border: '#8a2432', line: 'rgba(251,113,133,0.3)', hover: 'rgba(251,113,133,0.12)' },
  emerald:   { board: '#d1fae5', border: '#047857', line: 'rgba(4,120,87,0.4)', hover: 'rgba(4,120,87,0.12)' },
};

export function getGomokuWinningPattern(board: (Color | null)[], color: Color): number[] {
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      const idx = r * 15 + c;
      if (board[idx] !== color) continue;
      
      // Horizontal
      if (c <= 10) {
        const p = [idx, idx + 1, idx + 2, idx + 3, idx + 4];
        if (p.every(i => board[i] === color)) return p;
      }
      // Vertical
      if (r <= 10) {
        const p = [idx, idx + 15, idx + 30, idx + 45, idx + 60];
        if (p.every(i => board[i] === color)) return p;
      }
      // Diagonal Down-Right
      if (r <= 10 && c <= 10) {
        const p = [idx, idx + 16, idx + 32, idx + 48, idx + 64];
        if (p.every(i => board[i] === color)) return p;
      }
      // Diagonal Down-Left
      if (r <= 10 && c >= 4) {
        const p = [idx, idx + 14, idx + 28, idx + 42, idx + 56];
        if (p.every(i => board[i] === color)) return p;
      }
    }
  }
  return [];
}

export default function GomokuGame({ gameState, myColor, onGomokuMove, timeLeft, boardTheme }: GomokuProps) {
  const board = gameState.gomokuBoard || Array(225).fill(null);
  const isTurn = gameState.turn === myColor && !gameState.winner && gameState.status === 'playing';
  const colors = GOMOKU_BOARD_COLORS[boardTheme || 'classic'] || GOMOKU_BOARD_COLORS.classic;
  
  let winningPattern: number[] = [];
  if (gameState.winner) {
    winningPattern = getGomokuWinningPattern(board, gameState.winner);
  }

  return (
    <div
      className="relative w-full h-full aspect-square border-4 border-[var(--gm-border)] bg-[var(--gm-board)] shadow-2xl rounded-2xl p-1 select-none overflow-hidden flex items-center justify-center"
      style={{
        '--gm-board': colors.board,
        '--gm-border': colors.border,
        '--gm-line': colors.line,
        '--gm-hover': colors.hover,
      } as React.CSSProperties}
    >
      {/* Playable squares */}
      <div className="w-full h-full grid grid-cols-15 grid-rows-15 rounded-xl overflow-hidden" style={{ gridTemplateColumns: 'repeat(15, 1fr)', gridTemplateRows: 'repeat(15, 1fr)' }}>
        {board.map((cell, idx) => {
          const isClickable = isTurn && cell === null;
          const hasWinnerDeclared = !!gameState.winner;
          const isPartOfWin = winningPattern.includes(idx);
          const shouldDim = hasWinnerDeclared && !isPartOfWin && cell !== null;
          
          return (
            <button
              key={idx}
              type="button"
              onClick={() => isClickable && onGomokuMove?.(idx)}
              disabled={!isClickable}
              className={`w-full h-full relative flex items-center justify-center z-10 border border-[var(--gm-line)] ${isClickable ? 'hover:bg-[var(--gm-hover)] cursor-pointer' : ''}`}
            >
              <AnimatePresence>
                {cell && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className={`w-[85%] h-[85%] rounded-full shadow-md border transition-all duration-300 ${
                      cell === 'white' ? 'bg-slate-100 border-white' :
                      cell === 'black' ? 'bg-slate-900 border-slate-700' :
                      cell === 'red' ? 'bg-red-500 border-red-700' :
                      cell === 'blue' ? 'bg-blue-500 border-blue-700' :
                      cell === 'green' ? 'bg-emerald-500 border-emerald-700' :
                      'bg-yellow-500 border-yellow-600'
                    } ${isPartOfWin ? 'ring-[3px] ring-yellow-400 animate-pulse scale-[1.1] shadow-[0_0_15px_rgba(234,179,8,0.7)] z-20' : ''} ${shouldDim ? 'opacity-30 saturate-50 scale-90' : ''}`}
                  />
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </div>
    </div>
  );
}
