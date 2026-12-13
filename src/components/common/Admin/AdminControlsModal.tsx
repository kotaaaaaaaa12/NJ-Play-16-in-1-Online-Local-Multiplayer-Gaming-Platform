import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Color, GameState } from '../../../types';
import { X, ShieldAlert, UserX, UserCheck, PauseCircle, PlayCircle, Eye, EyeOff, Gamepad } from 'lucide-react';
import { useLanguage, formatStr } from '../../../lib/i18n';

interface AdminControlsModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  onToggleAdminPause: (color: Color | null, isPaused: boolean) => void;
  showForceDicePanel?: boolean;
  setShowForceDicePanel?: (val: boolean) => void;
  showMemoryHints?: boolean;
  setShowMemoryHints?: (val: boolean) => void;
  globalSettings?: any;
  onUpdateGlobalSettings?: (settings: any) => Promise<void>;
}

export function AdminControlsModal({
  isOpen,
  onClose,
  gameState,
  onToggleAdminPause,
  showForceDicePanel,
  setShowForceDicePanel,
  showMemoryHints,
  setShowMemoryHints,
  globalSettings,
  onUpdateGlobalSettings
}: AdminControlsModalProps) {
  const { t } = useLanguage();
  if (!isOpen) return null;

  const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);

  // v1.4.13: lobby-scope on the root div so the admin modal follows
  // the active app theme in the game screen too (game root has no
  // lobby-scope).
  return (
    <div 
      className="lobby-scope fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[15000] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="bg-slate-900 border border-slate-700 rounded-3xl p-6 w-full max-w-md shadow-2xl relative select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="absolute top-4 right-4 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-full p-2 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

          <div className="flex items-center gap-3 mb-6 border-b border-slate-800 pb-4">
            <ShieldAlert className="w-6 h-6 text-rose-500" />
            <h2 className="text-xl font-black text-slate-100 uppercase tracking-wider">{t.admin_controlsTitle}</h2>
          </div>

          <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-1">
            {/* Global Pause */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50">
              <h3 className="text-sm font-bold text-slate-300 mb-2 uppercase tracking-wider">{t.admin_globalGameState}</h3>
              {gameState.adminPaused ? (
                <button
                  onClick={() => onToggleAdminPause(null, false)}
                  className="w-full py-3 bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/30 font-bold rounded-xl shadow flex items-center justify-center gap-2 active:scale-95 transition-all"
                >
                  <PlayCircle className="w-5 h-5" />
                  {t.admin_resumeAll}
                </button>
              ) : (
                <button
                  onClick={() => onToggleAdminPause(null, true)}
                  className="w-full py-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold rounded-xl shadow flex items-center justify-center gap-2 active:scale-95 transition-all"
                >
                  <PauseCircle className="w-5 h-5" />
                  {t.admin_forcePauseAll}
                </button>
              )}
            </div>

            {/* Individual Pause */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50">
              <h3 className="text-sm font-bold text-slate-300 mb-3 uppercase tracking-wider">{t.admin_pausePlayer}</h3>
              <div className="space-y-2">
                {activeColors.map(color => {
                  const p = gameState.players[color];
                  if (!p) return null;
                  const isPaused = p.adminPaused;
                  
                  return (
                    <div key={color} className="flex items-center justify-between p-3 bg-slate-800 rounded-xl border border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full bg-${color}-500`} style={{ backgroundColor: color === 'yellow' ? '#eab308' : undefined }} />
                        <span className="text-sm font-bold text-slate-200 capitalize">{p.name}</span>
                      </div>
                      
                      {isPaused ? (
                        <button
                          onClick={() => onToggleAdminPause(color, false)}
                          className="px-3 py-1.5 bg-green-500/20 text-green-400 hover:bg-green-500/30 border border-green-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1 active:scale-95"
                        >
                          <UserCheck className="w-3.5 h-3.5" /> {t.admin_unpause}
                        </button>
                      ) : (
                        <button
                          onClick={() => onToggleAdminPause(color, true)}
                          className="px-3 py-1.5 bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 rounded-lg text-xs font-bold transition-all flex items-center gap-1 active:scale-95"
                        >
                          <UserX className="w-3.5 h-3.5" /> {t.admin_pause}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Admin Game Helpers */}
            <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700/50 space-y-3">
              <h3 className="text-sm font-bold text-slate-300 mb-1 uppercase tracking-wider">{t.admin_gameHelpers}</h3>
              
              {/* Force Dice Control Toggle (only for ludo or snakes) */}
              {(gameState.gameType === 'ludo' || gameState.gameType === 'snakes') && setShowForceDicePanel ? (
                <button
                  type="button"
                  onClick={() => setShowForceDicePanel(!showForceDicePanel)}
                  className={`w-full p-3 rounded-xl border transition-all cursor-pointer font-bold text-xs flex items-center justify-between ${
                    showForceDicePanel
                      ? 'bg-amber-950/30 border-amber-500/50 text-amber-300 hover:bg-amber-950/55'
                      : 'bg-slate-900/50 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Gamepad className="w-4 h-4 text-amber-400" /> {t.admin_forceDicePanel}
                  </span>
                  <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                    showForceDicePanel 
                      ? "bg-amber-400/10 text-amber-400 border-amber-400/20" 
                      : "bg-slate-950/60 text-slate-400 border-slate-800"
                  }`}>
                    {showForceDicePanel ? t.admin_opened : t.admin_closed}
                  </span>
                </button>
              ) : (gameState.gameType === 'ludo' || gameState.gameType === 'snakes') ? (
                <p className="text-[10px] text-slate-500 italic">{t.admin_diceControllerInit}</p>
              ) : null}

              {/* Memory Match Admin Watch Peek Toggle (only for memory match) */}
              {gameState.gameType === 'memory' && setShowMemoryHints ? (
                <button
                  type="button"
                  onClick={() => setShowMemoryHints(!showMemoryHints)}
                  className={`w-full p-3 rounded-xl border transition-all cursor-pointer font-bold text-xs flex items-center justify-between ${
                    showMemoryHints
                      ? 'bg-indigo-950/30 border-indigo-500/50 text-indigo-300 hover:bg-indigo-950/55'
                      : 'bg-slate-900/50 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {showMemoryHints ? <Eye className="w-4 h-4 text-indigo-400" /> : <EyeOff className="w-4 h-4 text-slate-400" />}
                    {t.admin_memoryWatch}
                  </span>
                  <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                    showMemoryHints 
                      ? "bg-indigo-400/10 text-indigo-400 border-indigo-400/20" 
                      : "bg-slate-950/60 text-slate-400 border-slate-800"
                  }`}>
                    {showMemoryHints ? t.admin_active : t.admin_inactive}
                  </span>
                </button>
              ) : gameState.gameType === 'memory' ? (
                <p className="text-[10px] text-slate-500 italic">{t.admin_memoryPeekInit}</p>
              ) : null}

              {/* Find Number Admin Helper Toggle (only for find game) */}
              {gameState.gameType === 'find' && onUpdateGlobalSettings && (
                <button
                  type="button"
                  onClick={() => onUpdateGlobalSettings({
                    ...globalSettings,
                    findNumberAdminHelper: !globalSettings?.findNumberAdminHelper
                  })}
                  className={`w-full p-3 rounded-xl border transition-all cursor-pointer font-bold text-xs flex items-center justify-between ${
                    globalSettings?.findNumberAdminHelper
                      ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-300 hover:bg-emerald-950/55'
                      : 'bg-slate-900/50 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Eye className={`w-4 h-4 ${globalSettings?.findNumberAdminHelper ? 'text-emerald-400 animate-pulse' : 'text-slate-400'}`} />
                    {t.admin_findNumberHelper}
                  </span>
                  <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                    globalSettings?.findNumberAdminHelper 
                      ? "bg-emerald-400/10 text-emerald-400 border-emerald-400/20" 
                      : "bg-slate-950/60 text-slate-400 border-slate-800"
                  }`}>
                    {globalSettings?.findNumberAdminHelper ? t.admin_on : t.admin_off}
                  </span>
                </button>
              )}

              {gameState.gameType !== 'ludo' && gameState.gameType !== 'snakes' && gameState.gameType !== 'memory' && gameState.gameType !== 'find' && (
                <p className="text-xs text-slate-400 italic">{formatStr(t.admin_noHelpersForGame, { game: gameState.gameType || t.admin_thisGame })}</p>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }
