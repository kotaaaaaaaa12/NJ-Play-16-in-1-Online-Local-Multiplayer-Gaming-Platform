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
}

export default function GoBoard({ gameState, myColor, onGoMove, onGoPass, timeLeft }: GoBoardProps) {
  const board = gameState.goBoard || Array(81).fill(null);
  const captures = gameState.goCaptures || { red: 0, green: 0, yellow: 0, blue: 0 };
  const isTurn = (gameState.isOffline || gameState.turn === myColor) && !gameState.winner && gameState.status === 'playing';
  const activeColors = Object.keys(gameState.players || {}).filter(c => gameState.players[c as Color]) as Color[];

  // Hoshi (Star points) on a 9x9 board:
  // (2,2) = 20, (2,6) = 24, (4,4) = 40, (6,2) = 56, (6,6) = 60
  const starPoints = [20, 24, 40, 56, 60];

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
    <div className="relative w-full h-full aspect-square bg-[#e8be89] rounded-2xl border-4 border-[#734a22] shadow-[0_15px_30px_rgba(0,0,0,0.5)] p-4 flex items-center justify-center overflow-hidden select-none">
      
      {/* Draw Wood Grain Ring & Grid */}
      <div className="absolute inset-0 bg-[#deb179] opacity-40 mix-blend-overlay pointer-events-none" />
      
      {/* Background Grid Lines */}
      <div className="absolute inset-4 flex flex-col justify-between pointer-events-none z-0">
        {Array(9).fill(null).map((_, r) => (
          <div key={`row-line-${r}`} className="w-full h-[1.5px] bg-[#663e18]/45" />
        ))}
      </div>
      <div className="absolute inset-4 flex justify-between pointer-events-none z-0">
        {Array(9).fill(null).map((_, c) => (
          <div key={`col-line-${c}`} className="w-[1.5px] h-full bg-[#663e18]/45" />
        ))}
      </div>

      {/* Star Points (Hoshi) */}
      <div className="absolute inset-4 pointer-events-none z-0">
        {starPoints.map((idx) => {
          const r = Math.floor(idx / 9);
          const c = idx % 9;
          return (
            <div 
              key={`hoshi-${idx}`}
              className="absolute w-2 h-2 -ml-1 -mt-1 bg-[#4a2e12] rounded-full"
              style={{
                top: `${(r / 8) * 100}%`,
                left: `${(c / 8) * 100}%`
              }}
            />
          );
        })}
      </div>

      {/* Interactive Intersections layer */}
      <div className="absolute inset-2 grid grid-cols-9 grid-rows-9 z-10" style={{ gridTemplateColumns: 'repeat(9, 1fr)', gridTemplateRows: 'repeat(9, 1fr)' }}>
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
                    ? 'hover:bg-[#4a2e12]/15 cursor-pointer group active:scale-90 z-20' 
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
