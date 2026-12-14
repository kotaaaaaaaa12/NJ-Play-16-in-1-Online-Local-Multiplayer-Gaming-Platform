import React, { useState } from 'react';
import { GameState, Color } from '../../types';
import { motion, AnimatePresence } from 'motion/react';
import { makeBingoMove } from "../../services/network";
import { playDotsMoveSound } from "../../services/audio";
import { useLanguage } from '../../lib/i18n';
import { themedSkinTokens } from '../../store/boardThemes';

interface BingoBoardProps {
  gameState: GameState;
  assignedColor: Color | null;
  roomId: string;
  onBingoMove?: (num: number) => void;
  boardTheme?: string;
}

export const BingoBoard: React.FC<BingoBoardProps> = ({ gameState, assignedColor, roomId, onBingoMove, boardTheme }) => {
  const skin = themedSkinTokens(boardTheme);
  const { t } = useLanguage();
  const isMyTurn = assignedColor && gameState.turn === assignedColor && gameState.status === 'playing';
  const myCard = (assignedColor && gameState.bingoCards) ? gameState.bingoCards[assignedColor] : null;
  const drawnNumbers = gameState.bingoDrawn || [];

  const handlePickNumber = async (num: number) => {
    if (!isMyTurn || drawnNumbers.includes(num)) return;
    playDotsMoveSound(); // Play a sound for picking
    if (onBingoMove) {
      onBingoMove(num);
    } else {
      await makeBingoMove(roomId, assignedColor, num);
    }
  };

  if (!myCard) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-white h-full">
        <h3 className="text-xl font-bold mb-2">{t.board_bingoSpectating}</h3>
        <p className="text-sm text-slate-400">{t.board_bingoJoinToGetCard}</p>
      </div>
    );
  }

  

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-3xl mx-auto select-none p-2 h-full">
      
      

      {/* Grid */}
      <div className={`grid grid-cols-5 gap-1 sm:gap-2 p-4 rounded-2xl w-full max-w-md mx-auto aspect-square ${skin ? '' : 'bg-[#d9b88c]'}`} style={skin ? { backgroundColor: skin.surface } : undefined}>
        <AnimatePresence>
          {myCard.map((num, idx) => {
            const isDrawn = drawnNumbers.includes(num);
            const canPick = isMyTurn && !isDrawn;
            
            return (
              <motion.button
                key={idx}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: (idx % 5 + Math.floor(idx / 5)) * 0.02 }}
                onClick={() => handlePickNumber(num)}
                disabled={!canPick && !isDrawn}
                className={`relative w-full h-full flex items-center justify-center text-sm sm:text-2xl font-black rounded transition-all duration-300 ${
                  skin
                    ? (isDrawn
                        ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-text)] shadow-inner scale-95'
                        : canPick
                          ? 'bg-[var(--skin-alt)] text-[var(--skin-text)] hover:bg-[var(--skin-hover)] hover:scale-110 cursor-pointer shadow-md'
                          : 'bg-[var(--skin-alt)] text-[var(--skin-muted)] cursor-default opacity-70')
                    : (isDrawn
                        ? 'bg-indigo-600 text-white shadow-inner scale-95'
                        : canPick
                          ? 'bg-slate-700 text-slate-200 hover:bg-slate-600 hover:scale-110 cursor-pointer shadow-md'
                          : 'bg-slate-900 text-slate-500 cursor-default')
                }`}
                style={skin ? {
                  '--skin-accent': skin.accent, '--skin-accent-text': skin.accentText,
                  '--skin-alt': skin.surfaceAlt, '--skin-hover': skin.surfaceHover,
                  '--skin-text': skin.text, '--skin-muted': skin.textMuted,
                } as React.CSSProperties : undefined}
              >
                {num}
                {isDrawn && (
                  <motion.div 
                    initial={{ scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    className="absolute inset-0 bg-black/20 rounded flex items-center justify-center"
                  >
                    <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full shadow-[0_0_8px_rgba(250,204,21,0.8)]" />
                  </motion.div>
                )}
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>
      
      </div>
  );
};
