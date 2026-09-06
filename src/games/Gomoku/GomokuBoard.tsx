import React from 'react';
import { playGomokuMoveSound } from "../../services/audio";
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Color } from '../../types';

interface GomokuProps {
  gameState: GameState;
  myColor: Color | null;
  onGomokuMove?: (idx: number) => void;
  timeLeft?: number;
}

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

export default function GomokuGame({ gameState, myColor, onGomokuMove, timeLeft }: GomokuProps) {
  const board = gameState.gomokuBoard || Array(225).fill(null);
  const isTurn = gameState.turn === myColor && !gameState.winner && gameState.status === 'playing';
  
  let winningPattern: number[] = [];
  if (gameState.winner) {
    winningPattern = getGomokuWinningPattern(board, gameState.winner);
  }

  return (
    <div className="relative w-full h-full aspect-square border-4 border-[#5c3a21] bg-[#d9b88c] shadow-2xl rounded-2xl p-1 select-none overflow-hidden flex items-center justify-center">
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
              className={`w-full h-full relative flex items-center justify-center z-10 border border-[#5c3a21]/30 ${isClickable ? 'hover:bg-black/10 cursor-pointer' : ''}`}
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
