import React from 'react';
import { playConnect4MoveSound } from "../../services/audio";
import { Color, GameState } from '../../types';
import { themedSkinTokens } from '../../store/boardThemes';

interface Connect4Props {
  gameState: GameState;
  myColor: Color | null;
  onConnect4Move?: (colIndex: number) => void;
  timeLeft?: number;
  boardTheme?: string;
}

export function getConnect4WinningPattern(board: (string | null)[], color: string): number[] {
  // Horizontal check
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      const p = [r * 7 + c, r * 7 + c + 1, r * 7 + c + 2, r * 7 + c + 3];
      if (p.every(idx => board[idx] === color)) return p;
    }
  }
  // Vertical check
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 7; c++) {
      const p = [r * 7 + c, (r + 1) * 7 + c, (r + 2) * 7 + c, (r + 3) * 7 + c];
      if (p.every(idx => board[idx] === color)) return p;
    }
  }
  // Diagonal (down-right) check
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const p = [r * 7 + c, (r + 1) * 7 + c + 1, (r + 2) * 7 + c + 2, (r + 3) * 7 + c + 3];
      if (p.every(idx => board[idx] === color)) return p;
    }
  }
  // Diagonal (up-right) check
  for (let r = 3; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      const p = [r * 7 + c, (r - 1) * 7 + c + 1, (r - 2) * 7 + c + 2, (r - 3) * 7 + c + 3];
      if (p.every(idx => board[idx] === color)) return p;
    }
  }
  return [];
}

export function Connect4Game({ gameState, myColor, onConnect4Move, timeLeft, boardTheme }: Connect4Props) {
  const skin = themedSkinTokens(boardTheme);
  const connect4Board = gameState.connect4Board || Array(42).fill(null);
  const isTurn = gameState.turn === myColor && !gameState.winner;

  const handleColClick = (colIdx: number) => {
    if (isTurn && onConnect4Move) {
      onConnect4Move(colIdx);
    }
  };

  // Find winning pattern of length 4 to highlight
  let winningPattern: number[] = [];
  if (gameState.winner) {
    winningPattern = getConnect4WinningPattern(connect4Board, gameState.winner);
  }

  return (
    <div className={`w-full h-full aspect-square relative select-none rounded-2xl p-4 flex flex-col justify-between overflow-hidden animate-fade-in ${skin ? '' : 'bg-slate-950'}`} style={skin ? { backgroundColor: skin.surface } : undefined}>
      

      {/* 6 rows x 7 cols grid inside a styled cabinet */}
      <div className={`flex-1 border-4 rounded-3xl p-3 flex flex-col justify-between shadow-2xl relative ${skin ? '' : 'bg-indigo-900/60 border-indigo-700'}`} style={skin ? { backgroundColor: skin.deep, borderColor: skin.border } : undefined}>
        
        {/* Column overlay triggers for easy hover/clicking */}
        <div className="absolute inset-3 grid grid-cols-7 gap-1 z-20">
          {Array(7).fill(null).map((_, colIdx) => {
            // Find lowest empty cell in this col to show hover drop helper
            let lowestEmptyRow = -1;
            for (let r = 5; r >= 0; r--) {
              if (connect4Board[r * 7 + colIdx] === null) {
                lowestEmptyRow = r;
                break;
              }
            }

            const canDrop = isTurn && lowestEmptyRow !== -1;

            return (
              <button
                key={`col-trigger-${colIdx}`}
                type="button"
                onClick={() => handleColClick(colIdx)}
                disabled={!canDrop}
                style={skin ? { '--skin-accent': skin.accent } as React.CSSProperties : undefined}
                className={`w-full h-full rounded-xl transition-all duration-200 group flex flex-col justify-start items-center p-2 relative ${
                  canDrop ? (skin ? 'hover:bg-[color-mix(in_srgb,var(--skin-accent)_18%,transparent)] cursor-pointer' : 'hover:bg-indigo-500/10 cursor-pointer') : 'cursor-default'
                }`}
              >
                {/* Drop arrow on hover */}
                {canDrop && (
                  <span className="text-xs text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity animate-bounce absolute -top-1">
                    ▼
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Actual grid cells with circles cut out */}
        <div className="grid grid-cols-7 grid-rows-6 gap-2 flex-1 z-10">
          {connect4Board.map((val, idx) => {
            let cellColorClass = skin ? 'border shadow-inner' : 'bg-slate-950 border border-slate-900 shadow-inner';
            if (val === 'red') cellColorClass = 'bg-gradient-to-br from-red-400 to-red-600 border border-red-700 shadow-[0_0_12px_rgba(239,68,68,0.7)]';
            else if (val === 'blue') cellColorClass = 'bg-gradient-to-br from-blue-400 to-blue-600 border border-blue-700 shadow-[0_0_12px_rgba(59,130,246,0.7)]';
            else if (val === 'green') cellColorClass = 'bg-gradient-to-br from-green-400 to-green-600 border border-green-700 shadow-[0_0_12px_rgba(16,185,129,0.7)]';
            else if (val === 'yellow') cellColorClass = 'bg-gradient-to-br from-yellow-300 to-yellow-500 border border-yellow-600 shadow-[0_0_12px_rgba(234,179,8,0.7)]';

            // Check if cell is part of winning connection and should dim others
            const hasWinnerDeclared = !!gameState.winner;
            const isPartOfWin = winningPattern.includes(idx);
            const shouldDim = hasWinnerDeclared && !isPartOfWin;

            return (
              <div
                key={`c4-cell-${idx}`}
                className="w-full h-full flex items-center justify-center p-0.5"
              >
                <div
                  className={`w-full h-full rounded-full border p-0.5 transition-all duration-300 ${
                    skin
                      ? (isPartOfWin
                          ? 'ring-4 ring-yellow-400 animate-pulse scale-[1.08] shadow-[0_0_20px_rgba(234,179,8,0.6)]'
                          : '')
                      : `border-indigo-950 ${isPartOfWin
                          ? 'bg-indigo-950 ring-4 ring-yellow-400 animate-pulse scale-[1.08] shadow-[0_0_20px_rgba(234,179,8,0.6)]'
                          : 'bg-indigo-950/40'}`
                  } ${shouldDim ? 'opacity-20 saturate-50 blur-[0.5px] scale-[0.92]' : ''}`}
                  style={skin ? { backgroundColor: skin.surfaceAlt, borderColor: skin.border } : undefined}
                >
                  {/* Disc token */}
                  <div className={`w-full h-full rounded-full transition-all duration-300 ${cellColorClass}`} style={skin && !val ? { backgroundColor: skin.surface, borderColor: skin.border } : undefined} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
