import React from 'react';
import { GameState, Color } from '../../types';
import { motion } from 'motion/react';
import { playDotsMoveSound } from "../../services/audio";
import { themedSkinTokens } from '../../store/boardThemes';

interface SOSBoardProps {
  gameState: GameState;
  assignedColor: Color | null;
  roomId: string;
  onSOSMove?: (idx: number, letter: 'S' | 'O') => void;
  selectedLetter?: 'S' | 'O';
  boardTheme?: string;
}

export const SOSBoard: React.FC<SOSBoardProps> = ({
  gameState,
  assignedColor,
  roomId,
  onSOSMove,
  selectedLetter = 'S',
  boardTheme,
}) => {
  const skin = themedSkinTokens(boardTheme);
  const isPlaying = gameState.status === 'playing';
  const myColor = assignedColor || gameState.turn;
  const isMyTurn = gameState.turn === myColor && isPlaying;

  const board = gameState.sosBoard || Array(100).fill(null);
  const lines = gameState.sosLines || [];
  const scores = gameState.sosScores || { red: 0, green: 0, yellow: 0, blue: 0 };

  const handleCellClick = (idx: number) => {
    if (!isPlaying) return;
    if (!isMyTurn) return;
    if (board[idx] !== null) return;

    playDotsMoveSound();
    if (onSOSMove) {
      onSOSMove(idx, selectedLetter);
    }
  };

  const getColorHex = (c: Color) => {
    switch (c) {
      case 'red': return '#ef4444';
      case 'green': return '#10b981';
      case 'yellow': return '#f59e0b';
      case 'blue': return '#3b82f6';
      default: return '#cccccc';
    }
  };

  return (
    <div
      className={`relative w-full h-full aspect-square rounded-2xl border shadow-2xl p-2 md:p-3 overflow-hidden select-none ${skin ? '' : 'bg-slate-950 border-slate-800/80'}`}
      style={skin ? {
        backgroundColor: skin.surface, borderColor: skin.border,
        '--skin-alt': skin.surfaceAlt, '--skin-hover': skin.surfaceHover, '--skin-border': skin.border,
      } as React.CSSProperties : undefined}
      id="sos-board-container"
    >
      {/* Subtle grid lines background overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500/5 via-transparent to-transparent pointer-events-none" />

      <div className="relative w-full h-full">
        {/* SVG overlay to draw completed S-O-S lines BEHIND text */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-0"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {lines.map((line, i) => {
            const size = 10;
            const rStart = Math.floor(line.startIdx / size);
            const cStart = line.startIdx % size;
            const rEnd = Math.floor(line.endIdx / size);
            const cEnd = line.endIdx % size;

            // Percentage points inside our 100x100 SVG space
            const x1 = cStart * 10 + 5;
            const y1 = rStart * 10 + 5;
            const x2 = cEnd * 10 + 5;
            const y2 = rEnd * 10 + 5;

            const colorHex = getColorHex(line.color);

            return (
              <g key={`sos-line-group-${i}`}>
                {/* Glow backdrop line */}
                <motion.line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={colorHex}
                  strokeWidth="3.2"
                  strokeOpacity="0.4"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
                {/* Core bright line */}
                <motion.line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={colorHex}
                  strokeWidth="1.8"
                  strokeOpacity="0.95"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              </g>
            );
          })}
        </svg>

        {/* 10x10 Grid of cells */}
        <div className="grid grid-cols-10 grid-rows-10 gap-1 w-full h-full relative z-10">
          {board.map((cell, idx) => {
            const isClickable = isMyTurn && cell === null;
            return (
              <button
                key={idx}
                id={`sos-cell-${idx}`}
                disabled={!isClickable}
                onClick={() => handleCellClick(idx)}
                className={`w-full h-full rounded flex items-center justify-center font-black text-xs sm:text-sm md:text-base transition-all duration-150 relative ${
                  skin
                    ? (cell !== null
                        ? 'bg-[var(--skin-alt)] border border-[var(--skin-border)] cursor-not-allowed scale-95'
                        : isClickable
                        ? 'bg-[var(--skin-alt)] border border-[var(--skin-border)] hover:bg-[var(--skin-hover)] cursor-pointer active:scale-95'
                        : 'bg-[var(--skin-alt)] border border-[var(--skin-border)] cursor-not-allowed opacity-60')
                    : (cell !== null
                        ? 'bg-slate-900/40 border border-slate-800/60 text-white cursor-not-allowed scale-95 backdrop-blur-[1px]'
                        : isClickable
                        ? 'bg-slate-900/30 border border-slate-850 hover:bg-slate-800/60 hover:border-slate-700 cursor-pointer active:scale-95'
                        : 'bg-slate-950/10 border border-slate-900/40 cursor-not-allowed')
                }`}
              >
                {cell && (
                  <span className={`relative z-20 font-black text-sm sm:text-base md:text-lg select-none ${
                    cell === 'S'
                      ? (skin?.isLight ? 'text-indigo-700' : 'text-indigo-400 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]')
                      : (skin?.isLight ? 'text-amber-700' : 'text-amber-400 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]')
                  }`}>
                    {cell}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
