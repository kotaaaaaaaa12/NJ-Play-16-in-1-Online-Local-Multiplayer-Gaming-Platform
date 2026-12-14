import React, { useState, useEffect } from 'react';
import { playMemoryMoveSound, playMoveSound } from "../../services/audio";
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Color } from '../../types';
import { useLanguage } from '../../lib/i18n';
import { themedSkinTokens } from '../../store/boardThemes';
import {
  Brain, Eye,
  Apple, Banana, Cherry, Citrus, Grape, Pizza, IceCreamCone, Candy,
  Cookie, CakeSlice, Popcorn, Sandwich, Carrot, Croissant, Donut,
  IceCreamBowl, Leaf, Smile, Star, Heart, Music, Trophy, Gamepad2, Coffee,
} from 'lucide-react';

interface MemoryProps {
  gameState: GameState;
  myColor: Color | null;
  onMemoryMove?: (idx: number) => void;
  timeLeft?: number;
  showMemoryHints?: boolean;
  boardTheme?: string;
}

const CARD_ICONS = [
  Apple, Banana, Cherry, Citrus, Grape, Pizza, IceCreamCone, Candy,
  Cookie, CakeSlice, Popcorn, Sandwich, Carrot, Croissant, Donut,
  IceCreamBowl, Leaf, Smile, Star, Heart, Music, Trophy, Gamepad2, Coffee,
];

export default function MemoryGame({ gameState, myColor, onMemoryMove, timeLeft, showMemoryHints, boardTheme }: MemoryProps) {
  const skin = themedSkinTokens(boardTheme);
  const { t } = useLanguage();
  const cards = gameState.memoryCards || [];
  const revealed = gameState.memoryRevealed || [];
  const flipped = gameState.memoryFlipped || [];
  const isTurn = gameState.turn === myColor && !gameState.winner && gameState.status === 'playing';

  // 10-Second Start-of-Game Memorization Preview (v1.4.24: anchored to
  // the server timestamp memoryPreviewEndsAt — reloading mid-game shows
  // only the remaining time, never a fresh 10s).
  const previewEndsAt = gameState.memoryPreviewEndsAt ?? 0;
  const [previewSec, setPreviewSec] = useState<number>(() =>
    Math.max(0, Math.ceil((previewEndsAt - Date.now()) / 1000)),
  );
  const isPreview = previewSec > 0 && gameState.status === 'playing' && !gameState.winner;

  useEffect(() => {
    const tick = () =>
      setPreviewSec(Math.max(0, Math.ceil((previewEndsAt - Date.now()) / 1000)));
    tick();
    if (previewEndsAt <= Date.now()) return;
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [previewEndsAt]);

  return (
    <div className={`w-full h-full relative flex flex-col items-center justify-center p-1 sm:p-4 rounded-2xl overflow-hidden select-none ${skin ? '' : 'bg-slate-950'}`} style={skin ? { backgroundColor: skin.surface } : undefined}>
      
      {/* 10-SECOND MEMORIZE PREVIEW BANNER */}
      <AnimatePresence>
        {isPreview && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="w-full max-w-lg mb-2 px-4 py-2 bg-gradient-to-r from-amber-600 via-purple-600 to-indigo-600 rounded-2xl border-2 border-amber-400/80 shadow-[0_0_25px_rgba(251,191,36,0.5)] flex items-center justify-between text-white z-30"
          >
            <div className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-amber-300 animate-pulse" />
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-200">
                  {t.game_memoryMemorizeAll}
                </span>
                <span className="text-[9px] sm:text-[10px] text-amber-100/80 font-bold uppercase tracking-widest">
                  {t.game_memoryCardsWillHide}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1 bg-black/40 rounded-xl border border-amber-400/50 shadow-inner">
              <Eye className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-mono font-black text-sm sm:text-base text-amber-300">
                {previewSec}s
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6x6 MEMORY BOARD */}
      <div className={`relative z-10 w-full flex-1 min-h-0 max-w-xl p-2 sm:p-3 rounded-2xl shadow-2xl border flex items-center justify-center ${skin ? '' : 'bg-slate-900/90 border-slate-800'}`} style={skin ? { backgroundColor: skin.surfaceAlt, borderColor: skin.border } : undefined}>
        <div className="w-full h-full grid grid-cols-6 grid-rows-6 gap-1.5 sm:gap-2">
          {cards.map((cardVal, idx) => {
            const isRevealed = revealed[idx];
            const isFlipped = flipped.includes(idx);
            const isVisible = isPreview || isRevealed || isFlipped || showMemoryHints;
            const isClickable = !isPreview && isTurn && !isRevealed && !isFlipped && flipped.length < 2;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (isClickable) {
                    playMemoryMoveSound();
                    onMemoryMove?.(idx);
                  }
                }}
                disabled={!isClickable}
                className={`relative w-full h-full rounded-lg sm:rounded-xl transition-all duration-300 ${
                  isClickable 
                    ? 'cursor-pointer hover:scale-105 active:scale-95 shadow-md' 
                    : 'cursor-default'
                }`}
              >
                {isVisible ? (
                  /* REVEALED ICON FACE */
                  <div className={`w-full h-full rounded-lg sm:rounded-xl flex items-center justify-center transition-all ${
                    isRevealed
                      ? 'bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 border-2 border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.5)]'
                      : isPreview
                        ? 'bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 border border-indigo-500/50 shadow-inner'
                        : 'bg-gradient-to-br from-amber-100 via-white to-amber-50 border-2 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.6)]'
                  }`}>
                    {(() => {
                      const Icon = CARD_ICONS[cardVal] ?? Apple;
                      const iconColor = isRevealed
                        ? 'text-emerald-300'
                        : isPreview
                          ? 'text-indigo-300'
                          : 'text-amber-600';
                      return (
                        <Icon className={`w-6 h-6 xs:w-7 xs:h-7 sm:w-8 sm:h-8 ${iconColor} drop-shadow-md select-none`} />
                      );
                    })()}
                  </div>
                ) : (
                  /* HIDDEN BACK FACE */
                  <div
                    className={`w-full h-full rounded-lg sm:rounded-xl border flex items-center justify-center shadow-lg ${skin ? '' : 'bg-gradient-to-br from-indigo-700 via-purple-700 to-indigo-900 border-indigo-400/40 hover:border-indigo-300'}`}
                    style={skin ? { background: `linear-gradient(135deg, ${skin.accent}, ${skin.deep})`, borderColor: skin.border } : undefined}
                  >
                    <span className="font-black text-sm sm:text-xl select-none font-mono" style={{ color: skin ? skin.accentText : '#ffffff', opacity: 0.4 }}>?</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
