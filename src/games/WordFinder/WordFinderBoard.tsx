import React, { useState, useEffect } from 'react';
import { GameState, Color } from '../../types';
import { playGomokuMoveSound } from "../../services/audio";
import { isValidLinePrefix, isValidWordLine } from './WordFinderLogic';
import { PenLine } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { themedSkinTokens } from '../../store/boardThemes';

interface WordFinderProps {
  gameState: GameState;
  myColor: Color | null;
  onWordFind?: (word: string, cellIndices: number[]) => void;
  boardTheme?: string;
}

export default function WordFinderBoard({ gameState, myColor, onWordFind, boardTheme }: WordFinderProps) {
  const skin = themedSkinTokens(boardTheme);
  const { t } = useLanguage();
  const grid = gameState.wordGrid || Array(100).fill('A');
  const wordsToFind = gameState.wordList || [];
  const wordFound = gameState.wordFound || {};
  const isTurn = !gameState.winner && gameState.status === 'playing' && !!myColor;

  const currentTargetWord = gameState.wordCurrentWord || 'LUDO';

  // Local state for currently selected indices to spell a word
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);

  useEffect(() => {
    setSelectedIndices([]);
  }, [currentTargetWord]);

  const handleCellClick = (idx: number) => {
    if (!isTurn) return;
    
    // Play sound on click
    playGomokuMoveSound();

    let newIndices: number[];
    if (selectedIndices.includes(idx)) {
      // If clicked, remove it and all subsequent selections (undo step)
      const foundIdx = selectedIndices.indexOf(idx);
      newIndices = selectedIndices.slice(0, foundIdx);
    } else {
      const candidate = [...selectedIndices, idx];
      if (candidate.length > currentTargetWord.length || !isValidLinePrefix(candidate)) {
        // Exceeded length or not a straight contiguous line: start a new selection from here
        newIndices = [idx];
      } else {
        newIndices = candidate;
      }
    }

    setSelectedIndices(newIndices);

    // Build current word string from selected indices
    const currentSpelled = newIndices.map(i => grid[i]).join('').toUpperCase();
    
    // Check if it matches the current target word and forms a valid straight line
    if (currentSpelled === currentTargetWord.toUpperCase() && isValidWordLine(newIndices, grid, currentTargetWord)) {
      // Automatically submit word!
      onWordFind?.(currentTargetWord, newIndices);
      setSelectedIndices([]);
    }
  };


  const claimedCells = gameState.wordClaimedCells || {};
  const currentSpelled = selectedIndices.map(i => grid[i]).join('').toUpperCase();

  return (
    <div
      className={`w-full h-full relative flex flex-col items-center justify-start p-1 sm:p-2 select-none rounded-2xl gap-1 sm:gap-2 ${skin ? '' : 'bg-slate-900/20'}`}
      style={skin ? {
        backgroundColor: skin.surface,
        '--skin-surface': skin.surface, '--skin-alt': skin.surfaceAlt, '--skin-hover': skin.surfaceHover,
        '--skin-border': skin.border, '--skin-accent': skin.accent,
        '--skin-accent-text': skin.accentText, '--skin-text': skin.text, '--skin-muted': skin.textMuted,
      } as React.CSSProperties : undefined}
    >
      
      {/* 1. Target Word & Spelling State Card */}
      <div className={`w-full border rounded-xl sm:rounded-2xl py-1 sm:py-1.5 px-2 flex flex-col items-center justify-center gap-1 shadow-inner relative overflow-hidden shrink-0 ${skin ? 'bg-[var(--skin-alt)] border-[var(--skin-border)]' : 'bg-slate-950/75 border-slate-850/80'}`}>
        {/* Subtle glass reflection & radial backglow */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />

        {/* Target Header & active spelling side-by-side on mobile to save vertical space */}
        {selectedIndices.length > 0 && (
          <div className="w-full flex items-center justify-center px-1.5 text-[8px] xs:text-[9px] sm:text-xs font-mono font-black text-indigo-400 uppercase tracking-wider">
            <span className="text-emerald-400 font-black animate-pulse flex items-center gap-1">
              <PenLine className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>{t.game_wordSpelling}</span>
              <span className="font-mono bg-emerald-500/10 border border-emerald-500/20 px-1 py-0.5 rounded text-emerald-300 tracking-wider">
                {currentSpelled}
              </span>
            </span>
          </div>
        )}

        {/* Compact high-contrast Target Word Character Boxes */}
        <div className="flex items-center justify-center gap-0.5 xs:gap-1 max-w-full overflow-x-auto no-scrollbar py-0.5">
          {currentTargetWord.split('').map((char, index) => {
            const hasSpelled = index < selectedIndices.length;
            const spelledChar = hasSpelled ? currentSpelled[index] : '';
            return (
              <div 
                key={`target-char-${index}`}
                className={`w-5 h-5 xs:w-6 xs:h-6 sm:w-8 sm:h-8 rounded flex items-center justify-center font-black text-xs sm:text-sm md:text-base border transition-all duration-300 transform ${
                  hasSpelled
                    ? (skin
                        ? 'bg-[var(--skin-accent)] border-[var(--skin-border)] text-[var(--skin-accent-text)] scale-105'
                        : 'bg-gradient-to-br from-indigo-500 to-violet-600 border-indigo-400 text-white shadow-[0_0_8px_rgba(99,102,241,0.5)] scale-105')
                    : (skin
                        ? 'bg-[var(--skin-surface)] border-[var(--skin-border)] text-[var(--skin-muted)] font-mono'
                        : 'bg-slate-900/90 border-slate-800/80 text-slate-450 font-mono')
                }`}
              >
                {hasSpelled ? spelledChar : char}
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. 10x10 Word Grid Container (Takes up exactly 100% of the remaining vertical space) */}
      <div className={`flex-1 w-full min-h-0 border rounded-xl sm:rounded-2xl shadow-xl p-1 select-none overflow-hidden flex items-center justify-center relative shrink-0 ${skin ? 'bg-[var(--skin-surface)] border-[var(--skin-border)]' : 'bg-slate-950 border-slate-850'}`}>
        
        {/* Subtle grid background */}
        <div className={`absolute inset-0 ${skin ? 'bg-[var(--skin-surface)]' : 'bg-slate-950'}`} />
        
        {/* Letter tiles - Absolutely positioned and exactly matching inner bounds */}
        <div className="absolute inset-1 grid grid-cols-10 grid-rows-10 gap-0.5 xs:gap-1 z-10" style={{ gridTemplateColumns: 'repeat(10, 1fr)', gridTemplateRows: 'repeat(10, 1fr)' }}>
          {grid.map((letter, idx) => {
            const isSelected = selectedIndices.includes(idx);
            const selectionOrder = selectedIndices.indexOf(idx);
            const claimedColor = claimedCells[idx] || claimedCells[String(idx)];
            const isClaimed = !!claimedColor;

            let cellBgClass = "";
            if (isSelected) {
              cellBgClass = myColor === 'red' ? 'bg-gradient-to-br from-rose-500 to-rose-600 border-rose-400 text-white shadow-[0_0_10px_rgba(244,63,94,0.5)] scale-105' :
                            myColor === 'green' ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-emerald-400 text-white shadow-[0_0_10px_rgba(16,185,129,0.5)] scale-105' :
                            myColor === 'yellow' ? 'bg-gradient-to-br from-amber-400 to-amber-500 border-amber-300 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.5)] scale-105' :
                            'bg-gradient-to-br from-blue-500 to-blue-600 border-blue-400 text-white shadow-[0_0_10px_rgba(59,130,246,0.5)] scale-105';
            } else if (isClaimed) {
              cellBgClass = claimedColor === 'red' ? 'bg-rose-500/30 border border-rose-500/50 text-rose-300' :
                            claimedColor === 'green' ? 'bg-emerald-500/30 border border-emerald-500/50 text-emerald-300' :
                            claimedColor === 'yellow' ? 'bg-amber-400/30 border border-amber-400/50 text-amber-300' :
                            'bg-blue-500/30 border border-blue-500/50 text-blue-300';
            } else {
              cellBgClass = skin
                ? 'bg-[var(--skin-alt)] border border-[var(--skin-border)] text-[var(--skin-text)] hover:border-[var(--skin-accent)] hover:bg-[var(--skin-hover)] cursor-pointer active:scale-95'
                : 'bg-slate-900/90 border border-slate-850/60 text-slate-300 hover:border-indigo-500/30 hover:bg-slate-850 cursor-pointer active:scale-95';
            }
            
            return (
              <button
                key={`word-tile-${idx}`}
                type="button"
                onClick={() => handleCellClick(idx)}
                className={`w-full h-full min-h-0 min-w-0 p-0 m-0 leading-none rounded font-black text-center flex items-center justify-center transition-all relative text-[9px] xs:text-[10px] sm:text-xs md:text-sm lg:text-base ${cellBgClass}`}
              >
                {letter}

                {/* Draw selection order count bubble */}
                {isSelected && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-slate-950 text-white text-[8px] font-black flex items-center justify-center border border-slate-800 shadow-sm animate-scale-in">
                    {selectionOrder + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

    </div>
  );
}
