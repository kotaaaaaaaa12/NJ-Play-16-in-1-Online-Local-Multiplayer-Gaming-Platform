import React from 'react';
import { playReversiMoveSound } from "../../services/audio";
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Color } from '../../types';

interface ReversiProps {
  gameState: GameState;
  myColor: Color | null;
  onReversiMove?: (idx: number) => void;
  timeLeft?: number;
}

export default function ReversiGame({ gameState, myColor, onReversiMove, timeLeft }: ReversiProps) {
  const board = gameState.reversiBoard || Array(64).fill(null);
  const isTurn = gameState.turn === myColor && !gameState.winner && gameState.status === 'playing';

  return (
    <div className="relative w-full h-full aspect-square bg-emerald-700 p-2 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.8)] border-4 border-emerald-900 select-none overflow-hidden flex items-center justify-center">
      <div className="w-full h-full grid grid-cols-8 grid-rows-8 gap-0.5 bg-emerald-950 rounded-xl overflow-hidden">
        {board.map((cell, idx) => {
          const isClickable = isTurn && cell === null;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => isClickable && onReversiMove?.(idx)}
              disabled={!isClickable}
              className={`w-full h-full bg-emerald-600 relative flex items-center justify-center ${isClickable ? 'hover:bg-emerald-500 cursor-pointer' : ''} transition-colors`}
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
