import React, { useState } from 'react';
import { Color, GameState } from '../../types';
import { getCheckersValidMoves } from './CheckersLogic';
import { playCheckersMoveSound, playChessCaptureSound } from "../../services/audio";
import { Crown } from 'lucide-react';
import { CHECKERS_SQUARE_COLORS } from '../../store/boardThemes';

interface CheckersProps {
  gameState: GameState;
  playingColor: Color | null;
  onCheckersMove?: (fromIndex: number, toIndex: number) => void;
  canMove: boolean;
  // v1.4.14: equipped board skin key (from Board.tsx). Square colours
  // follow it, like chess.
  boardTheme?: string;
}

export function CheckersBoardComponent({ gameState, playingColor, onCheckersMove, canMove, boardTheme }: CheckersProps) {
  const squareColors = CHECKERS_SQUARE_COLORS[boardTheme || 'classic'] || CHECKERS_SQUARE_COLORS.classic;
  const [selectedCheckersIndex, setSelectedCheckersIndex] = useState<number | null>(null);

  const checkersBoard = gameState.checkersBoard || Array(64).fill(null);
  
  const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);
  const bottomColor = activeColors[0] || 'red'; 
  
  const myCheckersColor = playingColor;
  const isTurn = canMove && !gameState.winner && myCheckersColor !== null;

  const handleCheckersCellClick = (idx: number) => {
    if (!isTurn || !myCheckersColor) return;
    
    const piece = checkersBoard[idx];
    if (selectedCheckersIndex === null) {
      if (piece && piece.startsWith(myCheckersColor)) {
        playCheckersMoveSound();
        setSelectedCheckersIndex(idx);
      }
    } else {
      if (selectedCheckersIndex === idx) {
        setSelectedCheckersIndex(null);
      } else {
        const validMoves = getCheckersValidMoves(selectedCheckersIndex, checkersBoard, bottomColor);
        if (validMoves.includes(idx)) {
          // Check if this move was a capture jump (distance > 1 cell)
          const fromRow = Math.floor(selectedCheckersIndex / 8);
          const toRow = Math.floor(idx / 8);
          if (Math.abs(fromRow - toRow) === 2) {
            playChessCaptureSound();
          } else {
            playCheckersMoveSound();
          }

          if (onCheckersMove) {
            onCheckersMove(selectedCheckersIndex, idx);
          }
          setSelectedCheckersIndex(null);
        } else if (piece && piece.startsWith(myCheckersColor)) {
          playCheckersMoveSound();
          setSelectedCheckersIndex(idx);
        } else {
          setSelectedCheckersIndex(null);
        }
      }
    }
  };

  const selectedCheckersValidMoves = selectedCheckersIndex !== null ? getCheckersValidMoves(selectedCheckersIndex, checkersBoard, bottomColor) : [];
  const isTopPlayer = playingColor !== null && playingColor !== bottomColor;

  return (
    <div className="w-full h-full max-w-[620px] aspect-square mx-auto relative select-none rounded-2xl overflow-hidden border-[4px] border-amber-950/90 shadow-[0_20px_50px_rgba(0,0,0,0.9)] bg-[#2b1810]">
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full" style={{ transform: isTopPlayer ? 'rotate(180deg)' : undefined }}>
        {checkersBoard.map((piece, idx) => {
          const row = Math.floor(idx / 8);
          const col = idx % 8;
          const isLight = (row + col) % 2 === 0;
          const isSelected = selectedCheckersIndex === idx;
          const isValidMove = selectedCheckersValidMoves.includes(idx);
          
          let pieceColorClass = '';
          let isKing = false;
          if (piece) {
            const [pColor, pType] = piece.split('_');
            if (pType === 'k') isKing = true;
            if (pColor === 'red') pieceColorClass = 'bg-gradient-to-br from-red-500 to-red-700 border-red-400 shadow-[0_4px_10px_rgba(239,68,68,0.5)]';
            else if (pColor === 'blue') pieceColorClass = 'bg-gradient-to-br from-blue-500 to-blue-700 border-blue-400 shadow-[0_4px_10px_rgba(59,130,246,0.5)]';
            else if (pColor === 'green') pieceColorClass = 'bg-gradient-to-br from-emerald-500 to-emerald-700 border-emerald-400 shadow-[0_4px_10px_rgba(16,185,129,0.5)]';
            else if (pColor === 'yellow') pieceColorClass = 'bg-gradient-to-br from-amber-400 to-amber-600 border-yellow-300 shadow-[0_4px_10px_rgba(245,158,11,0.5)]';
          }
          
          return (
            <div
              key={`checkers-cell-${idx}`}
              className={`w-full h-full flex items-center justify-center relative transition-colors cursor-pointer ${
                isSelected ? 'ring-4 ring-yellow-400 z-20' : ''
              }`}
              style={{
                backgroundColor: isLight ? squareColors.light : squareColors.dark,
                boxShadow: isSelected ? 'inset 0 0 0 100px rgba(251,191,36,0.5)' : undefined,
              }}
              onClick={() => handleCheckersCellClick(idx)}
            >
              {/* Valid move target dots */}
              {isValidMove && (
                <div className="absolute inset-0 m-auto w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,1)] z-10 animate-pulse pointer-events-none" />
              )}

              {/* 3D Checkers Token */}
              {piece && (
                <div 
                  className={`w-[82%] h-[82%] rounded-full border-[3px] flex items-center justify-center relative z-10 transition-transform duration-200 ${pieceColorClass} ${
                    isSelected ? 'scale-110 -translate-y-1' : 'hover:scale-105'
                  }`}
                  style={{ transform: isTopPlayer ? 'rotate(180deg)' : undefined }}
                >
                  <div className="w-[68%] h-[68%] rounded-full border-2 border-white/30 flex items-center justify-center shadow-inner">
                    {isKing && (
                      <Crown className="w-5 h-5 text-yellow-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] animate-pulse" />
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default CheckersBoardComponent;
