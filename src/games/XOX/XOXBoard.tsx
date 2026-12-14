import { playXoxMoveSound } from "../../services/audio";
import React from 'react';
import { Color, GameState } from '../../types';
import { themedSkinTokens } from '../../store/boardThemes';

interface XoxProps {
  gameState: GameState;
  myColor: Color | null;
  onXoxMove?: (index: number) => void;
  timeLeft?: number;
  boardTheme?: string;
}

export function XoxGame({ gameState, myColor, onXoxMove, timeLeft, boardTheme }: XoxProps) {
  const skin = themedSkinTokens(boardTheme);
  const xoxBoard = gameState.xoxBoard || Array(9).fill(null);
  const isTurn = gameState.turn === myColor && !gameState.winner;

  const handleCellClick = (idx: number) => {
    if (isTurn && xoxBoard[idx] === null && onXoxMove) {
      playXoxMoveSound();
      onXoxMove(idx);
    }
  };

  // Find winning pattern to highlight
  let winningPattern: number[] = [];
  if (gameState.winner) {
    const winPatterns = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
      [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
      [0, 4, 8], [2, 4, 6]             // Diagonals
    ];
    for (const pattern of winPatterns) {
      if (
        xoxBoard[pattern[0]] === gameState.winner &&
        xoxBoard[pattern[1]] === gameState.winner &&
        xoxBoard[pattern[2]] === gameState.winner
      ) {
        winningPattern = pattern;
        break;
      }
    }
  }

  return (
    <div className={`w-full h-full aspect-square relative select-none rounded-2xl p-4 flex flex-col justify-between overflow-hidden ${skin ? '' : 'bg-[#02010a]'}`} style={skin ? { backgroundColor: skin.surface } : undefined}>

      <div className="grid grid-cols-3 grid-rows-3 gap-3 flex-1">
        {xoxBoard.map((val, idx) => {
          const isClickable = isTurn && val === null;
          const activeColors = (['red', 'green', 'yellow', 'blue', 'white', 'black'] as Color[]).filter(c => gameState.players[c] !== null);
          const xoxXPlayer = gameState.xoxXPlayer || activeColors[0] || 'red';
          const isXPlayer = val === xoxXPlayer;

          let marker = null;
          if (val) {
            const colorClasses: Record<string, string> = {
              red: 'text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]',
              blue: 'text-blue-500 drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]',
              green: 'text-green-500 drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]',
              yellow: 'text-yellow-500 drop-shadow-[0_0_8px_rgba(234,179,8,0.5)]',
              white: skin?.isLight ? 'text-slate-400 drop-shadow-[0_0_8px_rgba(100,116,139,0.6)]' : 'text-slate-100 drop-shadow-[0_0_8px_rgba(241,245,249,0.5)]',
              black: 'text-slate-400 drop-shadow-[0_0_8px_rgba(148,163,184,0.5)]'
            };
            const colorClass = colorClasses[val] || 'text-indigo-400';
            if (isXPlayer) {
              marker = <span className={`text-5xl font-black ${colorClass}`}>X</span>;
            } else {
              marker = <span className={`text-5xl font-black ${colorClass}`}>O</span>;
            }
          }

          // Highlight winning cells, dim other cells
          const hasWinnerDeclared = !!gameState.winner;
          const isPartOfWin = winningPattern.includes(idx);
          const shouldDim = hasWinnerDeclared && !isPartOfWin;

          return (
            <button
              key={`xox-cell-${idx}`}
              type="button"
              onClick={() => handleCellClick(idx)}
              disabled={!isClickable}
              className={`w-full h-full rounded-2xl border flex items-center justify-center transition-all duration-300 ${
                skin
                  ? (val === null
                      ? (isClickable
                          ? 'bg-[var(--skin-alt)] border-[var(--skin-line)] hover:bg-[var(--skin-hover)] hover:border-[var(--skin-accent)] cursor-pointer hover:scale-[1.02]'
                          : 'bg-[var(--skin-alt)] border-[var(--skin-border)] cursor-default opacity-80')
                      : isPartOfWin
                          ? 'bg-[var(--skin-hover)] border-yellow-400 ring-4 ring-yellow-400/50 scale-[1.03] shadow-[0_0_15px_rgba(234,179,8,0.5)]'
                          : 'bg-[var(--skin-alt)] border-[var(--skin-border)]')
                  : (val === null
                      ? (isClickable
                          ? 'bg-slate-900 border-indigo-500/40 hover:bg-indigo-950/30 hover:border-indigo-500 cursor-pointer hover:scale-[1.02]'
                          : 'bg-slate-900/60 border-slate-800/80 cursor-default')
                      : isPartOfWin
                          ? 'bg-indigo-950 border-yellow-400 ring-4 ring-yellow-400/50 scale-[1.03] shadow-[0_0_15px_rgba(234,179,8,0.5)]'
                          : 'bg-slate-900 border-indigo-900')
              } ${shouldDim ? 'opacity-20 saturate-50 blur-[0.5px] scale-[0.95]' : ''}`}
              style={skin ? {
                '--skin-alt': skin.surfaceAlt, '--skin-hover': skin.surfaceHover,
                '--skin-border': skin.border, '--skin-line': skin.line, '--skin-accent': skin.accent,
              } as React.CSSProperties : undefined}
            >
              {marker}
            </button>
          );
        })}
      </div>
    </div>
  );
}
