import React from 'react';
import { playReversiMoveSound } from "../../services/audio";
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Color } from '../../types';

interface ReversiProps {
  gameState: GameState;
  myColor: Color | null;
  onReversiMove?: (idx: number) => void;
  timeLeft?: number;
  // v1.4.15: equipped board skin key (from Board.tsx, which tracks
  // boardThemeSelected with live sync). Felt colours follow it.
  boardTheme?: string;
}

// v1.4.15: felt colours per board skin. Classic keeps the original
// emerald palette exactly; stones are never recoloured.
const REVERSI_FELT_COLORS: Record<string, { frame: string; frameBorder: string; gap: string; cell: string; hover: string }> = {
  classic:   { frame: '#047857', frameBorder: '#064e3b', gap: '#022c22', cell: '#059669', hover: '#10b981' },
  marble:    { frame: '#e7dcc3', frameBorder: '#c2a36b', gap: '#a98a52', cell: '#eadfc6', hover: '#f5efe3' },
  cyberpunk: { frame: '#0a0f1e', frameBorder: '#164e63', gap: '#05080f', cell: '#0f2e3d', hover: '#164e63' },
  cosmic:    { frame: '#2e2157', frameBorder: '#1e153f', gap: '#170f33', cell: '#453373', hover: '#5b4b8a' },
  diamond:   { frame: '#d9eef5', frameBorder: '#8fc3d9', gap: '#6fa8bf', cell: '#dceff6', hover: '#f4fafc' },
  crimson:   { frame: '#3a0a12', frameBorder: '#20060b', gap: '#170409', cell: '#5c1622', hover: '#8a2432' },
  emerald:   { frame: '#064e3b', frameBorder: '#065f46', gap: '#022c22', cell: '#10b981', hover: '#34d399' },
};

export default function ReversiGame({ gameState, myColor, onReversiMove, timeLeft, boardTheme }: ReversiProps) {
  const board = gameState.reversiBoard || Array(64).fill(null);
  const isTurn = gameState.turn === myColor && !gameState.winner && gameState.status === 'playing';
  const felt = REVERSI_FELT_COLORS[boardTheme || 'classic'] || REVERSI_FELT_COLORS.classic;

  return (
    <div
      className="relative w-full h-full aspect-square bg-[var(--rv-frame)] p-2 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.8)] border-4 border-[var(--rv-frame-border)] select-none overflow-hidden flex items-center justify-center"
      style={{
        '--rv-frame': felt.frame,
        '--rv-frame-border': felt.frameBorder,
        '--rv-gap': felt.gap,
        '--rv-cell': felt.cell,
        '--rv-hover': felt.hover,
      } as React.CSSProperties}
    >
      <div className="w-full h-full grid grid-cols-8 grid-rows-8 gap-0.5 bg-[var(--rv-gap)] rounded-xl overflow-hidden">
        {board.map((cell, idx) => {
          const isClickable = isTurn && cell === null;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => isClickable && onReversiMove?.(idx)}
              disabled={!isClickable}
              className={`w-full h-full bg-[var(--rv-cell)] relative flex items-center justify-center ${isClickable ? 'hover:bg-[var(--rv-hover)] cursor-pointer' : ''} transition-colors`}
            >
              <AnimatePresence>
                {cell && (
                  <motion.div
                    key={cell}
                    initial={{ scale: 0, rotateY: 180 }}
                    animate={{ scale: 1, rotateY: 0 }}
                    exit={{ scale: 0 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                    className={`w-[85%] h-[85%] rounded-full shadow-lg border-2 ${
                      cell === 'white' ? 'bg-slate-100 border-white' :
                      cell === 'black' ? 'bg-slate-900 border-slate-700' :
                      cell === 'red' ? 'bg-red-500 border-red-400' :
                      cell === 'blue' ? 'bg-blue-500 border-blue-400' :
                      cell === 'green' ? 'bg-green-500 border-green-400' :
                      'bg-yellow-500 border-yellow-400'
                    }`}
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
