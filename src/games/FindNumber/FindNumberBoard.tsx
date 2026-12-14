import React, { useState, useEffect } from 'react';
import { GameState, Color } from '../../types';
import { motion, AnimatePresence } from 'motion/react';
import { makeFindMove } from "../../services/network";
import { playDotsMoveSound } from "../../services/audio";
import { useLanguage } from '../../lib/i18n';
import { themedSkinTokens } from '../../store/boardThemes';

interface FindBoardProps {
  gameState: GameState;
  assignedColor: Color | null;
  roomId: string;
  onFindMove?: (num: number) => void;
  hideTargetDisplay?: boolean;
  showAdminHelper?: boolean;
  boardTheme?: string;
}

export const FindBoard: React.FC<FindBoardProps> = ({ 
  gameState, 
  assignedColor, 
  roomId, 
  onFindMove,
  hideTargetDisplay = false,
  showAdminHelper = false,
  boardTheme
}) => {
  const skin = themedSkinTokens(boardTheme);
  const isPlaying = gameState.status === 'playing';
  const { t } = useLanguage();
  const currentNumber = gameState.findCurrentNumber;
  const board = gameState.findBoard || [];
  const claimed = gameState.findClaimed || {};

  const [popupNumber, setPopupNumber] = useState<number | null>(null);
  const [showPopup, setShowPopup] = useState(false);

  useEffect(() => {
    if (currentNumber !== undefined && currentNumber !== null) {
      setPopupNumber(currentNumber);
      setShowPopup(true);
      const timer = setTimeout(() => {
        setShowPopup(false);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [currentNumber]);

  console.log("claimed:", claimed);
  console.log("FindBoard claimed object:", claimed);
  const handlePick = async (num: number) => {
    if (!isPlaying || !assignedColor) return;
    if (String(num) !== String(currentNumber)) return;
    playDotsMoveSound();
    if (onFindMove) {
      onFindMove(num);
    } else {
      await makeFindMove(roomId, assignedColor, num);
    }
  };

  const getColorClass = (c: Color | undefined) => {
    switch (c) {
      case 'red': return 'bg-red-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.8)]';
      case 'green': return 'bg-green-500 text-white shadow-[0_0_10px_rgba(34,197,94,0.8)]';
      case 'yellow': return 'bg-yellow-400 text-slate-900 shadow-[0_0_10px_rgba(250,204,21,0.8)]';
      case 'blue': return 'bg-blue-500 text-white shadow-[0_0_10px_rgba(59,130,246,0.8)]';
      default: return 'bg-slate-700 text-slate-200 hover:bg-slate-600 hover:scale-110 cursor-pointer shadow-md';
    }
  };

  return (
    <div className={`flex flex-col items-center justify-center w-full select-none relative ${hideTargetDisplay ? 'h-full p-2' : 'max-w-4xl mx-auto p-2 sm:p-4 pb-32'}`}>
      
      {/* Target Number Pop-up Overlay */}
      <AnimatePresence>
        {showPopup && popupNumber !== null && (
          <motion.div
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.4 }}
            transition={{ type: "spring", damping: 12, stiffness: 220 }}
            className="absolute inset-0 flex items-center justify-center z-[100] pointer-events-none"
          >
            <div className="bg-slate-950/95 border-4 border-emerald-500/90 rounded-[32px] px-8 py-6 flex flex-col items-center justify-center shadow-[0_0_60px_rgba(16,185,129,0.6)] backdrop-blur-md">
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em] mb-2">{t.game_findNewTargetNumber}</span>
              <span className="text-6xl sm:text-7xl font-black text-white drop-shadow-[0_0_20px_rgba(52,211,153,0.9)] animate-bounce select-none">
                {popupNumber}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Target Number Display (only if not hidden) */}
      {!hideTargetDisplay && (
        <div className="mb-4 sm:mb-8 flex flex-col items-center gap-2">
          <motion.div 
            key={currentNumber}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.5 }}
            className="w-20 h-20 sm:w-32 sm:h-32 rounded-2xl sm:rounded-3xl flex items-center justify-center text-4xl sm:text-6xl font-black shadow-[0_0_40px_rgba(16,185,129,0.3)] bg-emerald-600 text-white border-4 border-emerald-400"
          >
            {currentNumber ?? '--'}
          </motion.div>
        </div>
      )}

      {/* Grid */}
      <div
        className={`grid grid-cols-10 gap-0.5 sm:gap-1 p-2 sm:p-4 rounded-2xl w-full aspect-square ${skin ? '' : 'bg-[#d9b88c]'} ${hideTargetDisplay ? 'h-full max-h-full' : 'max-w-md sm:max-w-2xl mx-auto'}`}
        style={skin ? {
          backgroundColor: skin.surface,
          '--skin-alt': skin.surfaceAlt, '--skin-hover': skin.surfaceHover,
          '--skin-text': skin.text, '--skin-muted': skin.textMuted,
        } as React.CSSProperties : undefined}
      >
        {board.map((num, idx) => {
          const ownerColor = claimed[num] || claimed[String(num)];
          const isClaimed = !!ownerColor;
          const isTarget = String(num) === String(currentNumber);
          const showCheat = showAdminHelper && isTarget && !isClaimed;
          
          let cellStyle = "";
          if (isClaimed) {
            cellStyle = getColorClass(ownerColor as Color);
          } else if (isPlaying) {
            if (showCheat) {
              // Dim cement color style: subtle grey-slate bg with elegant border and dim text, pulsing lightly
              cellStyle = "bg-slate-500/40 border-2 border-slate-400/50 text-slate-100 hover:bg-slate-500/60 cursor-pointer shadow-[0_0_15px_rgba(148,163,184,0.4)] animate-pulse";
            } else {
              cellStyle = skin
                ? "bg-[var(--skin-alt)] text-[var(--skin-text)] hover:bg-[var(--skin-hover)] cursor-pointer shadow-sm"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer shadow-sm";
            }
          } else {
            cellStyle = skin
              ? "bg-[var(--skin-alt)] text-[var(--skin-muted)] cursor-default"
              : "bg-slate-800 text-slate-400 cursor-default";
          }
          
          return (
            <div
              key={idx}
              onClick={() => { if (isPlaying && !isClaimed && isTarget) handlePick(num); }}
              className={`relative aspect-square w-full h-full flex items-center justify-center text-[10px] sm:text-sm font-black rounded transition-all duration-300 ${cellStyle}`}
            >
              {num}
            </div>
          );
        })}
      </div>
    </div>
  );
};
