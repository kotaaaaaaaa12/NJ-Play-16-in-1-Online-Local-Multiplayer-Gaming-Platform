import React, { useState } from 'react';
import { playDotsMoveSound } from "../../services/audio";
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Color } from '../../types';
import { themedSkinTokens } from '../../store/boardThemes';

interface DotsProps {
  gameState: GameState;
  myColor: Color | null;
  onDotsMove?: (isHorizontal: boolean, idx: number) => void;
  timeLeft?: number;
  lineMode?: 'h' | 'v';
  boardTheme?: string;
}

export default function DotsGame({ gameState, myColor, onDotsMove, timeLeft, lineMode = 'h', boardTheme }: DotsProps) {
  const skin = themedSkinTokens(boardTheme);
  const h = gameState.dotsHorizontal || Array(30).fill(null);
  const v = gameState.dotsVertical || Array(30).fill(null);
  const boxes = gameState.dotsBoxes || Array(25).fill(null);
  const scores = gameState.dotsScores || { red: 0, green: 0, yellow: 0, blue: 0 };
    const isTurn = gameState.turn === myColor && !gameState.winner && gameState.status === 'playing';

  return (
    <div className="w-full h-full relative flex flex-col items-center justify-center p-2 gap-4 overflow-y-auto">
      {/* Board */}
      <div className={`relative z-10 w-full h-full aspect-square p-4 rounded-2xl ${skin ? '' : 'bg-[#d9b88c]'}`} style={skin ? { backgroundColor: skin.surface } : undefined}>
        <div className="w-full h-full relative">
          
          {/* Boxes */}
          <div className="absolute inset-0 grid grid-cols-5 grid-rows-5 pointer-events-none p-1 sm:p-1.5">
            {boxes.map((box, idx) => (
              <div key={`box-${idx}`} className="w-full h-full p-1">
                <AnimatePresence>
                  {box && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className={`w-full h-full rounded flex items-center justify-center font-black text-sm sm:text-2xl text-white/90 ${
                        box === 'red' ? 'bg-red-500/80 shadow-[0_0_15px_rgba(239,68,68,0.5)]' :
                        box === 'green' ? 'bg-emerald-500/80 shadow-[0_0_15px_rgba(16,185,129,0.5)]' :
                        box === 'blue' ? 'bg-blue-500/80 shadow-[0_0_15px_rgba(59,130,246,0.5)]' :
                        'bg-yellow-500/80 shadow-[0_0_15px_rgba(234,179,8,0.5)]'
                      }`}
                    >
                      {box.toUpperCase().charAt(0)}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>

          {/* Dots and Lines Grid */}
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none z-30">
            {Array.from({ length: 6 }).map((_, r) => (
              <div key={`row-${r}`} className="flex justify-between items-center w-full relative h-2 sm:h-3">
                {Array.from({ length: 6 }).map((_, c) => (
                  <div key={`dot-${r}-${c}`} className={`w-2 h-2 sm:w-3 sm:h-3 rounded-full relative ${skin ? '' : 'bg-slate-600'}`} style={skin ? { backgroundColor: skin.accent } : undefined} />
                ))}
              </div>
            ))}
          </div>
          
          {/* Horizontal Lines */}
          <div className="absolute inset-0 flex flex-col justify-between z-20 pointer-events-none">
            {Array.from({ length: 6 }).map((_, r) => (
              <div key={`h-row-${r}`} className="flex justify-between w-full h-2 sm:h-3 items-center px-1 sm:px-1.5 relative">
                {Array.from({ length: 5 }).map((_, c) => {
                  const idx = r * 5 + c;
                  const isClickable = isTurn && !h[idx] && lineMode === 'h';
                  return (
                    <button
                      key={`h-${idx}`}
                      onClick={() => isClickable && onDotsMove?.(true, idx)}
                      disabled={!isClickable && !h[idx]}
                      className={`h-6 sm:h-8 flex-1 mx-0.5 relative group ${!h[idx] && isClickable ? (skin ? 'hover:bg-[var(--skin-line)]' : 'hover:bg-slate-700/50') : ''} rounded-full transition-colors ${lineMode === 'h' ? 'pointer-events-auto' : 'pointer-events-none'}`}
                      style={skin ? { '--skin-line': skin.line } as React.CSSProperties : undefined}
                    >
                      {isClickable && <div className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 sm:h-3 bg-transparent rounded-full ${skin ? 'group-hover:bg-[var(--skin-line)]' : 'group-hover:bg-slate-700/50'}`} />}
                      {h[idx] && <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 sm:h-3 rounded-full origin-left ${h[idx] === 'red' ? 'bg-red-500' : h[idx] === 'green' ? 'bg-emerald-500' : h[idx] === 'blue' ? 'bg-blue-500' : h[idx] === 'yellow' ? 'bg-yellow-500' : 'bg-slate-500'}`} />}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          
          
          {/* Vertical Lines */}
          <div className="absolute inset-0 flex justify-between z-20 py-1 sm:py-1.5 pointer-events-none">
            {Array.from({ length: 6 }).map((_, c) => (
              <div key={`v-col-${c}`} className="flex flex-col justify-between h-full w-2 sm:w-3 items-center relative">
                {Array.from({ length: 5 }).map((_, r) => {
                  const idx = c * 5 + r;
                  const isClickable = isTurn && !v[idx] && lineMode === 'v';
                  return (
                    <button
                      key={`v-${idx}`}
                      onClick={() => isClickable && onDotsMove?.(false, idx)}
                      disabled={!isClickable && !v[idx]}
                      className={`w-6 sm:w-8 flex-1 my-0.5 relative group ${!v[idx] && isClickable ? (skin ? 'hover:bg-[var(--skin-line)]' : 'hover:bg-slate-700/50') : ''} rounded-full transition-colors ${lineMode === 'v' ? 'pointer-events-auto' : 'pointer-events-none'}`}
                      style={skin ? { '--skin-line': skin.line } as React.CSSProperties : undefined}
                    >
                      {isClickable && <div className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-2 sm:w-3 bg-transparent rounded-full ${skin ? 'group-hover:bg-[var(--skin-line)]' : 'group-hover:bg-slate-700/50'}`} />}
                      {v[idx] && <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-2 sm:w-3 rounded-full origin-top ${v[idx] === 'red' ? 'bg-red-500' : v[idx] === 'green' ? 'bg-emerald-500' : v[idx] === 'blue' ? 'bg-blue-500' : v[idx] === 'yellow' ? 'bg-yellow-500' : 'bg-slate-500'}`} />}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
