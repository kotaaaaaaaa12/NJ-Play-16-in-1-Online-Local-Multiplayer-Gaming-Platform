import React, { useState, useEffect, useRef } from 'react';
import { TokenRenderer, COIN_SKIN_MAP } from './TokenRenderer';
const ChessBoardComponent = React.lazy(() => import('../../../games/Chess/ChessBoard').then(m => ({ default: m.ChessBoardComponent })));
const ShogiBoardComponent = React.lazy(() => import('../../../games/Shogi/ShogiBoard').then(m => ({ default: m.ShogiBoardComponent })));
const CheckersBoardComponent = React.lazy(() => import('../../../games/Checkers/CheckersBoard').then(m => ({ default: m.CheckersBoardComponent })));

import { motion, AnimatePresence } from 'motion/react';
import { Color, Player, GameState } from '../../../types';
import type { ShogiMovePayload } from '../../../games/Shogi/ShogiLogic';
import type { MahjongMovePayload } from '../../../games/Mahjong/MahjongLogic';
import { 
  getTokenCoordinate, 
  isSafeCell, 
  playerPaths,
  baseYardSpots
} from "../../../games/Ludo/LudoLogic";
import { getLudoHasKilled } from "../../../services/network";
import { Star, Medal } from 'lucide-react';
import { safeStorage } from "../../../services/storage";
import { useLanguage } from "../../../lib/i18n";
import { playChessMoveSound, playCheckersMoveSound } from "../../../services/audio";
const XoxGame = React.lazy(() => import('../../../games/XOX/XOXBoard').then(m => ({ default: m.XoxGame })));
const Connect4Game = React.lazy(() => import('../../../games/Connect4/Connect4Board').then(m => ({ default: m.Connect4Game })));
const ReversiGame = React.lazy(() => import('../../../games/Reversi/ReversiBoard'));
const GomokuGame = React.lazy(() => import('../../../games/Gomoku/GomokuBoard'));
const MemoryGame = React.lazy(() => import('../../../games/Memory/MemoryBoard'));
const DotsGame = React.lazy(() => import('../../../games/DotsAndBoxes/DotsAndBoxesBoard'));
const BingoBoard = React.lazy(() => import('../../../games/Bingo/BingoBoard').then(m => ({ default: m.BingoBoard })));
const FindBoard = React.lazy(() => import('../../../games/FindNumber/FindNumberBoard').then(m => ({ default: m.FindBoard })));
const GoBoard = React.lazy(() => import('../../../games/Go/GoBoard'));
const WordFinderBoard = React.lazy(() => import('../../../games/WordFinder/WordFinderBoard'));
const QuoridorBoard = React.lazy(() => import('../../../games/Quoridor/QuoridorBoard'));
const SOSBoard = React.lazy(() => import('../../../games/SOS/SOSBoard').then(m => ({ default: m.SOSBoard })));
const MahjongBoard = React.lazy(() => import('../../../games/Mahjong/MahjongBoard'));
import { playLadderSound, playSnakeSound, playMoveSound, stopMoveSound, stopLadderSound, stopSnakeSound, stopAllSnakesSounds } from "../../../services/audio";

interface BoardProps {
  roomId?: string;
  gameState: GameState;
  myColor: Color | null;
  onMoveToken: (color: Color, tokenId: number) => void;
  onXoxMove?: (index: number) => void;
  onChessMove?: (fromIndex: number, toIndex: number, promotionPiece?: 'q' | 'r' | 'b' | 'n') => void;
  onShogiMove?: (move: ShogiMovePayload) => void;
  onConnect4Move?: (colIndex: number) => void;
  onCheckersMove?: (fromIndex: number, toIndex: number) => void;
  onReversiMove?: (idx: number) => void;
  onGomokuMove?: (idx: number) => void;
  onMemoryMove?: (idx: number) => void;
  onDotsMove?: (isHorizontal: boolean, idx: number) => void;
  onBingoMove?: (num: number) => void;
  onFindMove?: (num: number) => void;
  onGoMove?: (idx: number) => void;
  onGoPass?: () => void;
  onWordFind?: (word: string, cellIndices: number[]) => void;
  onQuoridorMove?: (action: any) => void;
  onSOSMove?: (idx: number, letter: 'S' | 'O') => void;
  onMahjongMove?: (move: MahjongMovePayload) => void;
  sosSelectedLetter?: 'S' | 'O';
  dotsLineMode?: 'h' | 'v';
  quoridorActionMode?: 'move' | 'wall_h' | 'wall_v';
  setQuoridorActionMode?: (mode: 'move' | 'wall_h' | 'wall_v') => void;
  showMemoryHints?: boolean;
  canMove: boolean;
  timeLeft?: number;
  isDiceSpinning?: boolean;
  boardTheme?: string;
  globalSettings?: any;
  isAdmin?: boolean;
}

const THEME_MAP = {
  classic: {
    board: 'bg-white border-4 border-slate-800',
    cell: 'bg-slate-50 border border-slate-200 text-slate-800',
    greenYard: 'bg-green-600 border-slate-800',
    greenYardInner: 'bg-green-50 border-green-500',
    yellowYard: 'bg-yellow-500 border-slate-800',
    yellowYardInner: 'bg-yellow-50 border-yellow-500',
    redYard: 'bg-red-600 border-slate-800',
    redYardInner: 'bg-red-50 border-red-500',
    blueYard: 'bg-blue-600 border-slate-800',
    blueYardInner: 'bg-blue-50 border-blue-600',
    safe: 'bg-slate-50 hover:bg-slate-100 border border-slate-300',
    greenHome: 'bg-green-500 border border-green-400',
    yellowHome: 'bg-yellow-400 border border-yellow-300',
    redHome: 'bg-red-500 border border-red-400',
    blueHome: 'bg-blue-500 border border-blue-400',
    homeFillGreen: '#2ecc71',
    homeFillYellow: '#f1c40f',
    homeFillBlue: '#3498db',
    homeFillRed: '#e74c3c',
  },
  retro: {
    board: 'bg-[#efe6da] border-4 border-[#bca890] shadow-xl',
    cell: 'bg-[#f4efe1] border border-[#e2d5c5] text-amber-900',
    greenYard: 'bg-[#cddbca] border-emerald-900/30',
    greenYardInner: 'bg-[#e4ece2] border-[#7da172]',
    yellowYard: 'bg-[#edd9bc] border-amber-800/30',
    yellowYardInner: 'bg-[#faf2e4] border-[#cf9e59]',
    redYard: 'bg-[#e7cdcd] border-red-900/30',
    redYardInner: 'bg-[#faeaea] border-[#bc7878]',
    blueYard: 'bg-[#cfdbe7] border-blue-900/30',
    blueYardInner: 'bg-[#ebf2f8] border-[#7292af]',
    safe: 'bg-[#efe6da] hover:bg-[#e6d9c6] border border-[#d2c0ab]',
    greenHome: 'bg-emerald-800/80 border border-emerald-700/50',
    yellowHome: 'bg-amber-700/80 border border-amber-600/50',
    redHome: 'bg-red-850/80 border border-red-700/50',
    blueHome: 'bg-blue-800/80 border border-blue-700/50',
    homeFillGreen: '#387053',
    homeFillYellow: '#cf9e59',
    homeFillBlue: '#4a719c',
    homeFillRed: '#bc5a5a',
  },
  cyberpunk: {
    board: 'bg-[#0b0617] border-4 border-fuchsia-500 shadow-[0_0_25px_rgba(240,75,180,0.4)]',
    cell: 'bg-[#0f0a1c] border border-fuchsia-500/10 text-fuchsia-400',
    greenYard: 'bg-emerald-950/95 border-emerald-500/30',
    greenYardInner: 'bg-emerald-950/40 border-emerald-600',
    yellowYard: 'bg-[#3b2302] border-amber-500/30',
    yellowYardInner: 'bg-[#3b2302]/40 border-amber-500',
    redYard: 'bg-fuchsia-950/95 border-fuchsia-500/30',
    redYardInner: 'bg-fuchsia-950/40 border-fuchsia-600',
    blueYard: 'bg-cyan-950/95 border-cyan-500/30',
    blueYardInner: 'bg-cyan-950/40 border-cyan-600',
    safe: 'bg-[#150e26] border border-cyan-500/30 hover:bg-[#1f1538]',
    greenHome: 'bg-emerald-600/90 border border-emerald-400/50 shadow-[inset_0_0_8px_rgba(16,185,129,0.5)]',
    yellowHome: 'bg-amber-400/90 border border-amber-300/50 shadow-[inset_0_0_8px_rgba(245,158,11,0.5)]',
    redHome: 'bg-fuchsia-600/90 border border-fuchsia-400/50 shadow-[inset_0_0_8px_rgba(240,75,180,0.5)]',
    blueHome: 'bg-cyan-500/90 border border-cyan-400/50 shadow-[inset_0_0_8px_rgba(6,182,212,0.5)]',
    homeFillGreen: '#10b981',
    homeFillYellow: '#f59e0b',
    homeFillBlue: '#06b6d4',
    homeFillRed: '#d946ef',
  },
  cosmic: {
    board: 'bg-[#03010b] border-4 border-indigo-500 shadow-[0_0_25px_rgba(99,102,241,0.4)]',
    cell: 'bg-[#02010a] border border-indigo-900/40 text-indigo-300',
    greenYard: 'bg-teal-950/95 border-teal-500/30',
    greenYardInner: 'bg-teal-950/40 border-teal-600',
    yellowYard: 'bg-[#291e03] border-yellow-500/30',
    yellowYardInner: 'bg-[#291e03]/40 border-yellow-500',
    redYard: 'bg-rose-950/95 border-rose-500/30',
    redYardInner: 'bg-rose-950/40 border-rose-600',
    blueYard: 'bg-[#151c3a] border-indigo-500/30',
    blueYardInner: 'bg-[#151c3a]/45 border-indigo-600',
    safe: 'bg-[#08051a] border border-indigo-500/30 hover:bg-[#0f0933]',
    greenHome: 'bg-teal-700/80 border border-teal-500/50',
    yellowHome: 'bg-yellow-600/80 border border-yellow-500/50',
    redHome: 'bg-rose-700/80 border border-rose-500/50',
    blueHome: 'bg-indigo-700/80 border border-indigo-500/50',
    homeFillGreen: '#14b8a6',
    homeFillYellow: '#fbbf24',
    homeFillBlue: '#4f46e5',
    homeFillRed: '#f43f5e',
  },
  diamond: {
    board: 'bg-gradient-to-tr from-slate-100 via-sky-50 to-cyan-100 border-4 border-cyan-400 shadow-[0_0_30px_rgba(6,182,212,0.6)]',
    cell: 'bg-white/90 border border-cyan-200 text-cyan-900',
    greenYard: 'bg-emerald-100 border-emerald-400/60 shadow-inner',
    greenYardInner: 'bg-white border-emerald-500',
    yellowYard: 'bg-amber-100 border-yellow-400/60 shadow-inner',
    yellowYardInner: 'bg-white border-yellow-500',
    redYard: 'bg-rose-100 border-rose-400/60 shadow-inner',
    redYardInner: 'bg-white border-rose-500',
    blueYard: 'bg-cyan-100 border-cyan-400/60 shadow-inner',
    blueYardInner: 'bg-white border-cyan-500',
    safe: 'bg-cyan-50 hover:bg-cyan-100 border border-cyan-300',
    greenHome: 'bg-emerald-500 border border-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.5)]',
    yellowHome: 'bg-amber-400 border border-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.5)]',
    redHome: 'bg-rose-500 border border-rose-300 shadow-[0_0_10px_rgba(244,63,94,0.5)]',
    blueHome: 'bg-cyan-500 border border-cyan-200 shadow-[0_0_10px_rgba(6,182,212,0.5)]',
    homeFillGreen: '#10b981',
    homeFillYellow: '#f59e0b',
    homeFillBlue: '#06b6d4',
    homeFillRed: '#f43f5e',
  },
  crimson: {
    board: 'bg-[#140206] border-4 border-rose-600 shadow-[0_0_30px_rgba(225,29,72,0.6)]',
    cell: 'bg-[#1f050b] border border-rose-900/40 text-rose-300',
    greenYard: 'bg-emerald-950/90 border-emerald-600/40 shadow-inner',
    greenYardInner: 'bg-[#0f2414] border-emerald-500',
    yellowYard: 'bg-amber-950/90 border-amber-600/40 shadow-inner',
    yellowYardInner: 'bg-[#291e03] border-amber-500',
    redYard: 'bg-rose-950/90 border-rose-500/60 shadow-inner',
    redYardInner: 'bg-[#2b0710] border-rose-500',
    blueYard: 'bg-cyan-950/90 border-cyan-600/40 shadow-inner',
    blueYardInner: 'bg-[#071927] border-cyan-500',
    safe: 'bg-[#260810] hover:bg-[#3b0d19] border border-rose-600/40',
    greenHome: 'bg-emerald-600 border border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.6)]',
    yellowHome: 'bg-amber-500 border border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.6)]',
    redHome: 'bg-rose-600 border border-rose-400 shadow-[0_0_15px_rgba(225,29,72,0.8)]',
    blueHome: 'bg-cyan-600 border border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.6)]',
    homeFillGreen: '#10b981',
    homeFillYellow: '#f59e0b',
    homeFillBlue: '#06b6d4',
    homeFillRed: '#e11d48',
  },
  emerald: {
    board: 'bg-[#02180d] border-4 border-emerald-500 shadow-[0_0_30px_rgba(16,185,129,0.6)]',
    cell: 'bg-[#032414] border border-emerald-800/40 text-emerald-300',
    greenYard: 'bg-emerald-950/90 border-emerald-500/60 shadow-inner',
    greenYardInner: 'bg-[#053b20] border-emerald-400',
    yellowYard: 'bg-amber-950/90 border-amber-600/40 shadow-inner',
    yellowYardInner: 'bg-[#291e03] border-amber-500',
    redYard: 'bg-rose-950/90 border-rose-600/40 shadow-inner',
    redYardInner: 'bg-[#2b0710] border-rose-500',
    blueYard: 'bg-cyan-950/90 border-cyan-600/40 shadow-inner',
    blueYardInner: 'bg-[#071927] border-cyan-500',
    safe: 'bg-[#05331b] hover:bg-[#074726] border border-emerald-500/40',
    greenHome: 'bg-emerald-500 border border-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.8)]',
    yellowHome: 'bg-amber-400 border border-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.5)]',
    redHome: 'bg-rose-600 border border-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.5)]',
    blueHome: 'bg-cyan-500 border border-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.5)]',
    homeFillGreen: '#10b981',
    homeFillYellow: '#f59e0b',
    homeFillBlue: '#06b6d4',
    homeFillRed: '#f43f5e',
  },
  marble: {
    board: 'bg-slate-200 border-4 border-slate-400 shadow-lg',
    cell: 'bg-[#f0f2f5] border border-slate-300 text-slate-800',
    greenYard: 'bg-slate-300 border-slate-400/50',
    greenYardInner: 'bg-slate-100 border-slate-400',
    yellowYard: 'bg-slate-300 border-slate-400/50',
    yellowYardInner: 'bg-slate-100 border-slate-400',
    redYard: 'bg-slate-300 border-slate-400/50',
    redYardInner: 'bg-slate-100 border-slate-400',
    blueYard: 'bg-slate-300 border-slate-400/50',
    blueYardInner: 'bg-slate-100 border-slate-400',
    safe: 'bg-slate-200 hover:bg-slate-300 border border-slate-400',
    greenHome: 'bg-emerald-600 border border-emerald-500',
    yellowHome: 'bg-amber-500 border border-amber-400',
    redHome: 'bg-rose-600 border border-rose-500',
    blueHome: 'bg-blue-600 border border-blue-500',
    homeFillGreen: '#10b981',
    homeFillYellow: '#f59e0b',
    homeFillBlue: '#2563eb',
    homeFillRed: '#e11d48',
  },
  forest: {
    board: 'bg-[#1a3621] border-4 border-[#2d5a27] shadow-lg',
    cell: 'bg-[#132617] border border-[#234329] text-emerald-400',
    greenYard: 'bg-green-900/80 border-green-500/50',
    greenYardInner: 'bg-[#0f2414] border-[#2d5a27]',
    yellowYard: 'bg-emerald-900/80 border-emerald-500/50',
    yellowYardInner: 'bg-[#0f2414] border-emerald-600',
    redYard: 'bg-[#2b1f14] border-[#8b4513]/50',
    redYardInner: 'bg-[#140f0a] border-[#8b4513]',
    blueYard: 'bg-teal-900/80 border-teal-500/50',
    blueYardInner: 'bg-[#0a1f1f] border-[#20b2aa]',
    safe: 'bg-[#142d1b] border border-green-500/30 hover:bg-[#1a3d25]',
    greenHome: 'bg-green-700/80 border border-green-500/50',
    yellowHome: 'bg-emerald-700/80 border border-emerald-500/50',
    redHome: 'bg-amber-800/80 border border-amber-700/50',
    blueHome: 'bg-teal-700/80 border border-teal-600/50',
    homeFillGreen: '#15803d',
    homeFillYellow: '#047857',
    homeFillBlue: '#0f766e',
    homeFillRed: '#a16207',
  },
  lava: {
    board: 'bg-[#1a0500] border-4 border-[#ff4500] shadow-[0_0_20px_rgba(255,69,0,0.5)]',
    cell: 'bg-[#0f0300] border border-red-900/40 text-orange-500',
    greenYard: 'bg-orange-950/80 border-orange-500/50',
    greenYardInner: 'bg-[#1a0500]/60 border-[#ff4500]',
    yellowYard: 'bg-red-955/80 border-red-500/50',
    yellowYardInner: 'bg-[#1a0500]/60 border-red-600',
    redYard: 'bg-[#3d0c02] border-orange-600/50',
    redYardInner: 'bg-[#1a0500]/60 border-[#ff4500]',
    blueYard: 'bg-amber-955/80 border-amber-500/50',
    blueYardInner: 'bg-[#1a0500]/60 border-[#ff8c00]',
    safe: 'bg-[#1f0904] border border-red-500/40 hover:bg-[#2e0e06]',
    greenHome: 'bg-orange-600 border border-orange-500',
    yellowHome: 'bg-red-600 border border-red-500',
    redHome: 'bg-amber-600 border border-amber-500',
    blueHome: 'bg-orange-700 border border-orange-600',
    homeFillGreen: '#ea580c',
    homeFillYellow: '#dc2626',
    homeFillBlue: '#c2410c',
    homeFillRed: '#d97706',
  },
  ocean: {
    board: 'bg-[#011426] border-4 border-blue-500 shadow-[0_0_20px_rgba(0,116,217,0.4)]',
    cell: 'bg-[#011426] border border-blue-900/40 text-cyan-400',
    greenYard: 'bg-blue-950/80 border-blue-500/35',
    greenYardInner: 'bg-[#011426]/60 border-blue-500',
    yellowYard: 'bg-cyan-950/80 border-cyan-500/35',
    yellowYardInner: 'bg-[#011426]/60 border-cyan-500',
    redYard: 'bg-[#01101f] border-indigo-900/40',
    redYardInner: 'bg-[#011426]/60 border-indigo-500',
    blueYard: 'bg-teal-955/80 border-teal-500/35',
    blueYardInner: 'bg-[#011426]/60 border-teal-500',
    safe: 'bg-[#021f3a] border border-blue-500/30 hover:bg-[#032a4e]',
    greenHome: 'bg-blue-600 border border-blue-500',
    yellowHome: 'bg-cyan-600 border border-cyan-500',
    redHome: 'bg-indigo-600 border border-indigo-500',
    blueHome: 'bg-teal-600 border border-teal-500',
    homeFillGreen: '#2563eb',
    homeFillYellow: '#0891b2',
    homeFillBlue: '#0d9488',
    homeFillRed: '#4f46e5',
  },
  desert: {
    board: 'bg-[#faf0e1] border-4 border-[#bca890] shadow-md',
    cell: 'bg-[#faf0e1] border border-amber-900/20 text-amber-800',
    greenYard: 'bg-amber-100/80 border-amber-900/25',
    greenYardInner: 'bg-[#faf0e1]/80 border-amber-500',
    yellowYard: 'bg-yellow-100/80 border-yellow-900/25',
    yellowYardInner: 'bg-[#faf0e1]/80 border-yellow-500',
    redYard: 'bg-orange-100/80 border-orange-900/25',
    redYardInner: 'bg-[#faf0e1]/80 border-orange-500',
    blueYard: 'bg-amber-200/80 border-amber-900/25',
    blueYardInner: 'bg-[#faf0e1]/80 border-amber-600',
    safe: 'bg-[#f0e2cf] border border-amber-950/20 hover:bg-[#e6d5c0]',
    greenHome: 'bg-amber-600 border border-amber-500',
    yellowHome: 'bg-yellow-600 border border-yellow-500',
    redHome: 'bg-orange-600 border border-orange-500',
    blueHome: 'bg-amber-700 border border-amber-600',
    homeFillGreen: '#d97706',
    homeFillYellow: '#ca8a04',
    homeFillBlue: '#b45309',
    homeFillRed: '#ea580c',
  },
  candy: {
    board: 'bg-[#fff0f2] border-4 border-pink-300 shadow-lg',
    cell: 'bg-[#fff0f2] border border-pink-205 text-pink-500',
    greenYard: 'bg-green-100/90 border-green-300',
    greenYardInner: 'bg-[#fff0f2]/60 border-green-400',
    yellowYard: 'bg-yellow-100/90 border-yellow-300',
    yellowYardInner: 'bg-[#fff0f2]/60 border-yellow-400',
    redYard: 'bg-pink-100/90 border-pink-300',
    redYardInner: 'bg-[#fff0f2]/60 border-pink-400',
    blueYard: 'bg-blue-100/90 border-blue-300',
    blueYardInner: 'bg-[#fff0f2]/60 border-blue-400',
    safe: 'bg-[#ffe4e8] border border-pink-300/40 hover:bg-[#ffd1d8]',
    greenHome: 'bg-green-400 border border-green-300',
    yellowHome: 'bg-yellow-400 border border-yellow-300',
    redHome: 'bg-pink-400 border border-pink-300',
    blueHome: 'bg-blue-400 border border-blue-300',
    homeFillGreen: '#4ade80',
    homeFillYellow: '#facc15',
    homeFillBlue: '#60a5fa',
    homeFillRed: '#f472b6',
  },
  pirate: {
    board: 'bg-[#e6d0b3] border-4 border-[#8b4513] shadow-lg',
    cell: 'bg-[#e6d0b3] border border-[#b89570] text-[#5c4033]',
    greenYard: 'bg-[#cdaf87] border-[#8b4513]/40',
    greenYardInner: 'bg-[#e6d0b3]/70 border-[#8b4513]',
    yellowYard: 'bg-[#cdaf87] border-[#8b4513]/40',
    yellowYardInner: 'bg-[#e6d0b3]/70 border-[#8b4513]',
    redYard: 'bg-[#cdaf87] border-[#8b4513]/40',
    redYardInner: 'bg-[#e6d0b3]/70 border-[#8b4513]',
    blueYard: 'bg-[#cdaf87] border-[#8b4513]/40',
    blueYardInner: 'bg-[#e6d0b3]/70 border-[#8b4513]',
    safe: 'bg-[#dbbe9e] border border-[#8b4513]/30 hover:bg-[#cca884]',
    greenHome: 'bg-[#4a5d4e] border border-[#303d33]',
    yellowHome: 'bg-[#cf9e59] border border-[#8b4513]',
    redHome: 'bg-[#bc5a5a] border border-[#803333]',
    blueHome: 'bg-[#4a719c] border border-[#334e6b]',
    homeFillGreen: '#2e3d30',
    homeFillYellow: '#a16207',
    homeFillBlue: '#1e3a5f',
    homeFillRed: '#7f1d1d',
  },
  gothic: {
    board: 'bg-[#110d14] border-4 border-[#30223b] shadow-2xl',
    cell: 'bg-[#110d14] border border-[#30223b] text-purple-400',
    greenYard: 'bg-purple-950/80 border-[#30223b]',
    greenYardInner: 'bg-[#110d14]/70 border-purple-800',
    yellowYard: 'bg-purple-950/80 border-[#30223b]',
    yellowYardInner: 'bg-[#110d14]/70 border-purple-800',
    redYard: 'bg-purple-950/80 border-[#30223b]',
    redYardInner: 'bg-[#110d14]/70 border-purple-800',
    blueYard: 'bg-purple-950/80 border-[#30223b]',
    blueYardInner: 'bg-[#110d14]/70 border-purple-800',
    safe: 'bg-[#1b1522] border border-[#4c345e]/40 hover:bg-[#251d2f]',
    greenHome: 'bg-purple-900 border border-purple-800',
    yellowHome: 'bg-indigo-900 border border-indigo-800',
    redHome: 'bg-rose-955 border border-rose-900',
    blueHome: 'bg-violet-955 border border-violet-900',
    homeFillGreen: '#581c87',
    homeFillYellow: '#311042',
    homeFillBlue: '#2e1065',
    homeFillRed: '#4c0519',
  },
  steampunk: {
    board: 'bg-[#241a15] border-4 border-[#4d3a31] shadow-xl',
    cell: 'bg-[#241a15] border border-[#4d3a31] text-yellow-600',
    greenYard: 'bg-[#3b2a21] border-[#4d3a31]',
    greenYardInner: 'bg-[#241a15]/70 border-yellow-700',
    yellowYard: 'bg-[#3b2a21] border-[#4d3a31]',
    yellowYardInner: 'bg-[#241a15]/70 border-yellow-700',
    redYard: 'bg-[#3b2a21] border-[#4d3a31]',
    redYardInner: 'bg-[#241a15]/70 border-yellow-700',
    blueYard: 'bg-[#3b2a21] border-[#4d3a31]',
    blueYardInner: 'bg-[#241a15]/70 border-yellow-700',
    safe: 'bg-[#2f221b] border border-[#4d3a31]/50 hover:bg-[#3a2a21]',
    greenHome: 'bg-amber-800 border border-amber-700',
    yellowHome: 'bg-yellow-700 border border-yellow-650',
    redHome: 'bg-orange-800 border border-orange-700',
    blueHome: 'bg-amber-900 border border-amber-850',
    homeFillGreen: '#78350f',
    homeFillYellow: '#854d0e',
    homeFillBlue: '#713f12',
    homeFillRed: '#ea580c',
  },
  'wooden-oak': {
    board: 'bg-[#4a2f1b] border-4 border-[#8b5a2b]',
    cell: 'bg-[#5c3d25]/60 border border-[#8b5a2b]/30 text-[#ffebcd]',
    greenYard: 'bg-[#2b3a1a]/80 border-[#8b5a2b]/40',
    greenYardInner: 'bg-[#4a2f1b]/70 border-emerald-600',
    yellowYard: 'bg-[#4a3a10]/80 border-[#8b5a2b]/40',
    yellowYardInner: 'bg-[#4a2f1b]/70 border-yellow-600',
    redYard: 'bg-[#3b1c1c]/80 border-[#8b5a2b]/40',
    redYardInner: 'bg-[#4a2f1b]/70 border-rose-750',
    blueYard: 'bg-[#1a2c3a]/80 border-[#8b5a2b]/40',
    blueYardInner: 'bg-[#4a2f1b]/70 border-blue-600',
    safe: 'bg-[#4e3522] border border-[#ffd39b]/40 hover:bg-[#5c3d25]',
    greenHome: 'bg-emerald-800/80 border border-emerald-650',
    yellowHome: 'bg-yellow-700/80 border border-yellow-650',
    redHome: 'bg-rose-800/80 border border-rose-650',
    blueHome: 'bg-blue-800/80 border border-blue-650',
    homeFillGreen: '#10b981',
    homeFillYellow: '#eab308',
    homeFillBlue: '#3b82f6',
    homeFillRed: '#ef4444',
  },
  'wooden-walnut': {
    board: 'bg-[#2b190f] border-4 border-[#50311e]',
    cell: 'bg-[#362013]/60 border border-[#50311e]/30 text-[#eeddc5]',
    greenYard: 'bg-[#1b2612]/80 border-[#50311e]/40',
    greenYardInner: 'bg-[#2b190f]/70 border-emerald-800',
    yellowYard: 'bg-[#2b220d]/80 border-[#50311e]/40',
    yellowYardInner: 'bg-[#2b190f]/70 border-yellow-800',
    redYard: 'bg-[#261212]/80 border-[#50311e]/40',
    redYardInner: 'bg-[#2b190f]/70 border-rose-800',
    blueYard: 'bg-[#121c26]/80 border-[#50311e]/40',
    blueYardInner: 'bg-[#2b190f]/70 border-blue-800',
    safe: 'bg-[#301c10] border border-[#8b5a2b]/40 hover:bg-[#362013]',
    greenHome: 'bg-emerald-900 border border-emerald-800',
    yellowHome: 'bg-amber-900 border border-amber-800',
    redHome: 'bg-rose-950 border border-rose-900',
    blueHome: 'bg-blue-950 border border-blue-900',
    homeFillGreen: '#047857',
    homeFillYellow: '#b45309',
    homeFillBlue: '#1d4ed8',
    homeFillRed: '#be123c',
  },
  'wooden-mahogany': {
    board: 'bg-[#3b1414] border-4 border-[#732222]',
    cell: 'bg-[#4a1a1a]/60 border border-[#732222]/30 text-[#faebd7]',
    greenYard: 'bg-[#1c2e1c]/80 border-[#732222]/40',
    greenYardInner: 'bg-[#3b1414]/70 border-emerald-800',
    yellowYard: 'bg-[#3a2f1c]/80 border-[#732222]/40',
    yellowYardInner: 'bg-[#3b1414]/70 border-yellow-850',
    redYard: 'bg-[#2e0e0e]/80 border-[#732222]/40',
    redYardInner: 'bg-[#3b1414]/70 border-red-900',
    blueYard: 'bg-[#1c243a]/80 border-[#732222]/40',
    blueYardInner: 'bg-[#3b1414]/70 border-indigo-850',
    safe: 'bg-[#431616] border border-[#ff6b6b]/40 hover:bg-[#4a1a1a]',
    greenHome: 'bg-emerald-900 border border-emerald-850',
    yellowHome: 'bg-amber-850 border border-amber-900',
    redHome: 'bg-rose-950 border border-rose-900',
    blueHome: 'bg-indigo-950 border border-indigo-900',
    homeFillGreen: '#064e3b',
    homeFillYellow: '#78350f',
    homeFillBlue: '#1e1b4b',
    homeFillRed: '#4c0519',
  },
  'wooden-pine': {
    board: 'bg-[#553e25] border-4 border-[#8b7355]',
    cell: 'bg-[#664b2d]/60 border border-[#8b7355]/30 text-[#fffdd0]',
    greenYard: 'bg-[#3b4a2e]/80 border-[#8b7355]/40',
    greenYardInner: 'bg-[#553e25]/70 border-emerald-600',
    yellowYard: 'bg-[#4f4323]/80 border-[#8b7355]/40',
    yellowYardInner: 'bg-[#553e25]/70 border-yellow-600',
    redYard: 'bg-[#4a2e2e]/80 border-[#8b7355]/40',
    redYardInner: 'bg-[#553e25]/70 border-rose-600',
    blueYard: 'bg-[#2e3b4a]/80 border-[#8b7355]/40',
    blueYardInner: 'bg-[#553e25]/70 border-blue-600',
    safe: 'bg-[#5f472e] border border-[#ffdead]/45 hover:bg-[#664b2d]',
    greenHome: 'bg-emerald-800 border border-emerald-600',
    yellowHome: 'bg-yellow-750 border border-yellow-600',
    redHome: 'bg-rose-800 border border-rose-600',
    blueHome: 'bg-blue-800 border border-blue-600',
    homeFillGreen: '#15803d',
    homeFillYellow: '#a16207',
    homeFillBlue: '#1d4ed8',
    homeFillRed: '#b91c1c',
  },
  'wooden-ebony': {
    board: 'bg-[#1a1919] border-4 border-[#333232]',
    cell: 'bg-[#262525]/60 border border-[#333232]/30 text-[#e5e5e5]',
    greenYard: 'bg-[#151a15]/80 border-[#333232]/40',
    greenYardInner: 'bg-[#1a1919]/70 border-emerald-900',
    yellowYard: 'bg-[#1a1813]/80 border-[#333232]/40',
    yellowYardInner: 'bg-[#1a1919]/70 border-yellow-900',
    redYard: 'bg-[#1a1313]/80 border-[#333232]/40',
    redYardInner: 'bg-[#1a1919]/70 border-rose-955',
    blueYard: 'bg-[#13171a]/80 border-[#333232]/40',
    blueYardInner: 'bg-[#1a1919]/70 border-blue-900',
    safe: 'bg-[#222121] border border-[#8c8c8c]/45 hover:bg-[#262525]',
    greenHome: 'bg-emerald-950 border border-emerald-900',
    yellowHome: 'bg-yellow-950 border border-yellow-900',
    redHome: 'bg-rose-955 border border-rose-900',
    blueHome: 'bg-blue-955 border border-blue-900',
    homeFillGreen: '#022c22',
    homeFillYellow: '#422006',
    homeFillBlue: '#172554',
    homeFillRed: '#450a0a',
  },
};

export const BORDER_THEME_MAP = {
  'classic': {
    wrapper: 'border-4 sm:border-[12px] border-slate-800 bg-slate-900 shadow-2xl rounded-2xl sm:rounded-3xl p-0.5 sm:p-1',
  },
  'wooden-oak': {
    wrapper: 'border-4 sm:border-[14px] border-[#8b5a2b] bg-[#4a2f1b] shadow-[inset_0_0_15px_rgba(0,0,0,0.6),0_10px_25px_-5px_rgba(0,0,0,0.8)] rounded-2xl sm:rounded-3xl p-0.5 sm:p-1.5',
  },
  'wooden-walnut': {
    wrapper: 'border-4 sm:border-[14px] border-[#50311e] bg-[#2b190f] shadow-[inset_0_0_15px_rgba(0,0,0,0.6),0_10px_25px_-5px_rgba(0,0,0,0.8)] rounded-2xl sm:rounded-3xl p-0.5 sm:p-1.5',
  },
  'wooden-mahogany': {
    wrapper: 'border-4 sm:border-[14px] border-[#732222] bg-[#3b1414] shadow-[inset_0_0_15px_rgba(0,0,0,0.6),0_10px_25px_-5px_rgba(0,0,0,0.8)] rounded-2xl sm:rounded-3xl p-0.5 sm:p-1.5',
  },
  'wooden-pine': {
    wrapper: 'border-4 sm:border-[14px] border-[#8b7355] bg-[#553e25] shadow-[inset_0_0_15px_rgba(0,0,0,0.6),0_10px_25px_-5px_rgba(0,0,0,0.8)] rounded-2xl sm:rounded-3xl p-0.5 sm:p-1.5',
  },
  'wooden-ebony': {
    wrapper: 'border-4 sm:border-[14px] border-[#333232] bg-[#1a1919] shadow-[inset_0_0_15px_rgba(0,0,0,0.6),0_10px_25px_-5px_rgba(0,0,0,0.8)] rounded-2xl sm:rounded-3xl p-0.5 sm:p-1.5',
  }
};



function BoardInner({
  roomId = "", 
  gameState, 
  myColor, 
  onMoveToken, 
  onXoxMove,
  onChessMove,
  onShogiMove,
  onConnect4Move,
  onCheckersMove,
  onReversiMove,
  onGomokuMove,
  onMemoryMove,
  onDotsMove,
  onBingoMove,
  onFindMove,
  onGoMove,
  onGoPass,
  onWordFind,
  onQuoridorMove,
  onSOSMove,
  onMahjongMove,
  sosSelectedLetter,
  showMemoryHints,
  canMove, 
  timeLeft, 
  isDiceSpinning = false,
  dotsLineMode = 'h',
  quoridorActionMode,
  setQuoridorActionMode,
  globalSettings,
  isAdmin: propIsAdmin
}: BoardProps) {
  // `tr` (not `t`): this file already uses `t` for board theme objects.
  const { t: tr } = useLanguage();
  // D1 v1: no admin-by-email; admin comes from the session (always false in v1).
  const isAdmin = propIsAdmin ?? false;

  const [theme, setTheme] = useState(() => safeStorage.getItem('boardThemeSelected') || 'classic');
  const [borderTheme, setBorderTheme] = useState(() => safeStorage.getItem('borderThemeSelected') || 'classic');
  const [localCoinSkin, setLocalCoinSkin] = useState(() => safeStorage.getItem('coinSkinSelected') || 'classic');

  // `square=false` for mahjong: its square table plus hand/action
  // area below is taller than the board width, so the wrapper must
  // not force the usual square board box.
  const wrapWithBorder = (content: React.ReactNode, square = true) => {
    const borderObj = BORDER_THEME_MAP[borderTheme as keyof typeof BORDER_THEME_MAP] || BORDER_THEME_MAP.classic;
    return (
      <div
        className={`w-full ${square ? 'h-full aspect-square' : ''} relative select-none transition-all duration-300 game-board-wrapper ${borderObj.wrapper}`}
        data-border-theme={borderTheme}
      >
        {content}
      </div>
    );
  };
  const [selectedChessIndex, setSelectedChessIndex] = useState<number | null>(null);
  const [selectedCheckersIndex, setSelectedCheckersIndex] = useState<number | null>(null);

  const [wordPopupWord, setWordPopupWord] = useState<string | null>(null);
  const [showWordPopup, setShowWordPopup] = useState(false);

  useEffect(() => {
    if (gameState.gameType === 'word' && gameState.wordCurrentWord) {
      setWordPopupWord(gameState.wordCurrentWord);
      setShowWordPopup(true);
      const timer = setTimeout(() => {
        setShowWordPopup(false);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [gameState.wordCurrentWord, gameState.gameType]);
  
  const [capturedIndex, setCapturedIndex] = useState<number | null>(null);
  const prevCheckersBoardRef = useRef<(string | null)[] | null>(null);

  useEffect(() => {
    if (gameState.gameType === 'checkers' && gameState.checkersBoard) {
      const currentBoard = gameState.checkersBoard;
      const prevBoard = prevCheckersBoardRef.current;
      if (prevBoard && prevBoard.length === 64 && currentBoard.length === 64) {
        let movedToIdx = -1;
        for (let i = 0; i < 64; i++) {
          if (prevBoard[i] === null && currentBoard[i] !== null) {
            movedToIdx = i;
          }
        }
        if (movedToIdx !== -1) {
          const becameNull: number[] = [];
          for (let i = 0; i < 64; i++) {
            if (prevBoard[i] !== null && currentBoard[i] === null) {
              becameNull.push(i);
            }
          }
          if (becameNull.length === 2) {
            const captured = becameNull.find(idx => idx !== movedToIdx);
            if (captured !== undefined) {
              setCapturedIndex(captured);
              setTimeout(() => setCapturedIndex(null), 500);
            }
          }
        }
      }
      prevCheckersBoardRef.current = currentBoard;
    } else {
      prevCheckersBoardRef.current = null;
    }
  }, [gameState.checkersBoard, gameState.gameType]);

  useEffect(() => {
    const handleThemeChange = () => {
      const selected = safeStorage.getItem('boardThemeSelected') || 'classic';
      setTheme(selected);
      document.documentElement.setAttribute("data-board-theme", selected);
    };
    const handleBorderThemeChange = () => {
      const selected = safeStorage.getItem('borderThemeSelected') || 'classic';
      setBorderTheme(selected);
      document.documentElement.setAttribute("data-border-theme", selected);
    };
    const handleCoinSkinChange = () => {
      const selected = safeStorage.getItem('coinSkinSelected') || 'classic';
      setLocalCoinSkin(selected);
    };
    handleThemeChange();
    handleBorderThemeChange();
    handleCoinSkinChange();
    window.addEventListener('storage', handleThemeChange);
    window.addEventListener('storage', handleBorderThemeChange);
    window.addEventListener('storage', handleCoinSkinChange);
    window.addEventListener('boardThemeChanged', handleThemeChange);
    window.addEventListener('borderThemeChanged', handleBorderThemeChange);
    window.addEventListener('coinSkinChanged', handleCoinSkinChange);
    return () => {
      window.removeEventListener('storage', handleThemeChange);
      window.removeEventListener('storage', handleBorderThemeChange);
      window.removeEventListener('storage', handleCoinSkinChange);
      window.removeEventListener('boardThemeChanged', handleThemeChange);
      window.removeEventListener('borderThemeChanged', handleBorderThemeChange);
      window.removeEventListener('coinSkinChanged', handleCoinSkinChange);
    };
  }, []);

  // Store the actual animating positions of tokens locally
  const [visualSteps, setVisualSteps] = useState<Record<Color, number[]>>({
    red: [-1, -1, -1, -1],
    green: [-1, -1, -1, -1],
    yellow: [-1, -1, -1, -1],
    blue: [-1, -1, -1, -1]
  });

  const [snakesVisualPositions, setSnakesVisualPositions] = useState<Record<Color, number>>({
    red: gameState.gameType === 'snakes' ? (gameState.tokens?.red?.[0] ?? 1) : -1,
    green: gameState.gameType === 'snakes' ? (gameState.tokens?.green?.[0] ?? 1) : -1,
    yellow: gameState.gameType === 'snakes' ? (gameState.tokens?.yellow?.[0] ?? 1) : -1,
    blue: gameState.gameType === 'snakes' ? (gameState.tokens?.blue?.[0] ?? 1) : -1
  });

  const [climbingColors, setClimbingColors] = useState<Record<Color, boolean>>({
    red: false,
    green: false,
    yellow: false,
    blue: false
  });

  const snakesAnimators = useRef<Record<Color, NodeJS.Timeout | null>>({
    red: null,
    green: null,
    yellow: null,
    blue: null
  });

  const snakesVisualPositionsRef = useRef(snakesVisualPositions);
  useEffect(() => {
    snakesVisualPositionsRef.current = snakesVisualPositions;
  }, [snakesVisualPositions]);

  const lastProcessedTargetRef = useRef<Record<Color, number>>({
    red: gameState.gameType === 'snakes' ? (gameState.tokens?.red?.[0] ?? 1) : -1,
    green: gameState.gameType === 'snakes' ? (gameState.tokens?.green?.[0] ?? 1) : -1,
    yellow: gameState.gameType === 'snakes' ? (gameState.tokens?.yellow?.[0] ?? 1) : -1,
    blue: gameState.gameType === 'snakes' ? (gameState.tokens?.blue?.[0] ?? 1) : -1
  });

  // Synchronize Snakes & Ladders tokens step-by-step
  useEffect(() => {
    if (gameState.gameType !== 'snakes' || !gameState.tokens) return;

    const colors: Color[] = ['red', 'green', 'yellow', 'blue'];
    colors.forEach(color => {
      const targetArr = gameState.tokens[color];
      if (!targetArr) return;
      const target = targetArr[0] ?? -1;

      if (lastProcessedTargetRef.current[color] === target) return;
      lastProcessedTargetRef.current[color] = target;

      const current = snakesVisualPositionsRef.current[color];

      if (current !== target) {
        if (snakesAnimators.current[color]) {
          clearInterval(snakesAnimators.current[color]!);
          snakesAnimators.current[color] = null;
        }

        if (target === -1 || current === -1) {
          setSnakesVisualPositions(prev => ({ ...prev, [color]: target }));
        } else {
          const laddersList = [
            { from: 4, to: 14 },
            { from: 9, to: 31 },
            { from: 20, to: 38 },
            { from: 28, to: 84 },
            { from: 40, to: 59 },
            { from: 51, to: 67 },
            { from: 63, to: 81 },
            { from: 71, to: 91 },
          ];
          const snakesList = [
            { from: 17, to: 7 },
            { from: 54, to: 34 },
            { from: 62, to: 19 },
            { from: 64, to: 60 },
            { from: 87, to: 24 },
            { from: 93, to: 73 },
            { from: 95, to: 75 },
            { from: 99, to: 78 },
          ];

          // Determine where they rolled from and landed normally BEFORE any slide
          const diceValue = gameState.diceValue || 1;
          const normalLanding = current + diceValue;

          const matchedLadder = laddersList.find(l => l.from === normalLanding && l.to === target);
          const matchedSnake = snakesList.find(s => s.from === normalLanding && s.to === target);

          const walkingGoal = matchedLadder ? matchedLadder.from : (matchedSnake ? matchedSnake.from : target);

          if (current === walkingGoal) {
            if (matchedLadder) {
              setClimbingColors(prev => ({ ...prev, [color]: true }));
              playLadderSound();
              setSnakesVisualPositions(prev => ({ ...prev, [color]: target }));
              setTimeout(() => {
                stopLadderSound();
                setClimbingColors(prev => ({ ...prev, [color]: false }));
              }, 1000);
            } else if (matchedSnake) {
              setClimbingColors(prev => ({ ...prev, [color]: true }));
              playSnakeSound();
              setSnakesVisualPositions(prev => ({ ...prev, [color]: target }));
              setTimeout(() => {
                stopSnakeSound();
                setClimbingColors(prev => ({ ...prev, [color]: false }));
              }, 1000);
            } else {
              setSnakesVisualPositions(prev => ({ ...prev, [color]: target }));
            }
          } else if (current < walkingGoal) {
            let tempPos = current;
            snakesAnimators.current[color] = setInterval(() => {
              if (tempPos < walkingGoal) {
                tempPos++;
                playMoveSound();
                setSnakesVisualPositions(prev => ({ ...prev, [color]: tempPos }));
              } else {
                clearInterval(snakesAnimators.current[color]!);
                snakesAnimators.current[color] = null;
                stopMoveSound(); // Immediately stop movement sound when reaching head/bottom

                if (matchedLadder) {
                  setClimbingColors(prev => ({ ...prev, [color]: true }));
                  playLadderSound();
                  setSnakesVisualPositions(prev => ({ ...prev, [color]: target }));
                  setTimeout(() => {
                    stopLadderSound();
                    setClimbingColors(prev => ({ ...prev, [color]: false }));
                  }, 1000);
                } else if (matchedSnake) {
                  setClimbingColors(prev => ({ ...prev, [color]: true }));
                  playSnakeSound();
                  setSnakesVisualPositions(prev => ({ ...prev, [color]: target }));
                  setTimeout(() => {
                    stopSnakeSound();
                    setClimbingColors(prev => ({ ...prev, [color]: false }));
                  }, 1000);
                }
              }
            }, 180);
          } else {
            setSnakesVisualPositions(prev => ({ ...prev, [color]: target }));
          }
        }
      }
    });

    return () => {
      colors.forEach(color => {
        if (snakesAnimators.current[color]) {
          clearInterval(snakesAnimators.current[color]!);
          snakesAnimators.current[color] = null;
        }
      });
      stopAllSnakesSounds();
    };
  }, [gameState.tokens, gameState.gameType]);

  const animators = useRef<Record<string, NodeJS.Timeout | null>>({});

  // Synchronize synced state into local visualization state with step-by-step increments
  useEffect(() => {
    const colors: Color[] = ['red', 'green', 'yellow', 'blue'];
    
    colors.forEach(color => {
      const targetSteps = gameState.tokens?.[color];
      if (!targetSteps) return; // Guard against missing tokens definition
      const currentVisualSteps = [...(visualSteps[color] || [-1, -1, -1, -1])];
      let updated = false;

      for (let i = 0; i < 4; i++) {
        const target = targetSteps[i];
        const current = currentVisualSteps[i];

        if (target !== undefined && current !== target) {
          updated = true;
          const key = `${color}-${i}`;
          
          // Clear any active animator for this specific token
          if (animators.current[key]) {
            clearInterval(animators.current[key]!);
            animators.current[key] = null;
          }

          // If captured (knocked back to yard) or teleported to start, snap immediately
          if (target === -1 || current === -1) {
            currentVisualSteps[i] = target;
          } else if (current < target) {
            // Animate forward step-by-step
            let tempStep = current;
            animators.current[key] = setInterval(() => {
              if (tempStep < target) {
                tempStep++;
                setVisualSteps(prev => {
                  const nextTokenArr = [...prev[color]];
                  nextTokenArr[i] = tempStep;
                  return { ...prev, [color]: nextTokenArr };
                });
              } else {
                if (animators.current[key]) {
                  clearInterval(animators.current[key]!);
                  animators.current[key] = null;
                }
              }
            }, 160); // 160ms per tile hop for realistic speed
          } else {
            // Fallback: if target represents retreat, snap instantly
            currentVisualSteps[i] = target;
          }
        }
      }

      if (updated) {
        setVisualSteps(prev => ({
          ...prev,
          [color]: currentVisualSteps
        }));
      }
    });

    // Cleanup animators on unmount
    return () => {
      Object.keys(animators.current).forEach(key => {
        if (animators.current[key]) {
          clearInterval(animators.current[key]!);
        }
      });
    };
  }, [gameState.tokens]);

  // Group tokens sitting on the exact same coordinate for offsetting
  const getTokenLayoutOffsets = () => {
    const coordsMap: Record<string, { color: Color; id: number }[]> = {};

    const colors: Color[] = ['red', 'green', 'yellow', 'blue'];
    colors.forEach(color => {
      visualSteps[color].forEach((step, id) => {
        // Skip tokens currently in base yard (-1) or fully finished home (56) - they don't pack-cluster
        if (step > -1 && step < 56) {
          // Evaluate looping if required rules are enabled
          const hasKilled = getLudoHasKilled(gameState, color);
          const isLooping = gameState?.requireKillToEnterHome && !hasKilled;

          const coord = getTokenCoordinate(color, id, step, isLooping);
          const key = `${coord.x},${coord.y}`;
          if (!coordsMap[key]) {
            coordsMap[key] = [];
          }
          coordsMap[key].push({ color, id });
        }
      });
    });

    return coordsMap;
  };

  const tokenOverlapGroups = getTokenLayoutOffsets();

  // Compute offset factor for grouped tokens inside a cell
  const getGroupOffset = (color: Color, id: number, coordX: number, coordY: number) => {
    const step = visualSteps[color]?.[id] ?? -1;

    if (step === 56) {
      // Compute specialized home token offsets so they touch symmetrically like a star without space between them
      const finishedTokenIds = visualSteps[color]
        ?.map((s, idx) => s === 56 ? idx : -1)
        .filter(idx => idx !== -1) ?? [];
      const count = finishedTokenIds.length;
      const indexInGroup = finishedTokenIds.indexOf(id);

      let dx = 0;
      let dy = 0;
      let scale = 0.70;
      let rotate = 0;

      if (count === 1) {
        dx = 0;
        dy = 0;
        scale = 0.70;
        rotate = 0;
      } else if (count === 2) {
        dx = indexInGroup === 0 ? -3.5 : 3.5;
        dy = indexInGroup === 0 ? -3.5 : 3.5;
        scale = 0.65;
        rotate = indexInGroup === 0 ? -15 : 15;
      } else if (count === 3) {
        if (indexInGroup === 0) {
          dx = 0;
          dy = -4.5;
          rotate = -120;
        } else if (indexInGroup === 1) {
          dx = 4.0;
          dy = 2.5;
          rotate = 0;
        } else {
          dx = -4.0;
          dy = 2.5;
          rotate = 120;
        }
        scale = 0.60;
      } else if (count === 4) {
        if (indexInGroup === 0) {
          dx = 0;
          dy = -4.5;
          rotate = -90;
        } else if (indexInGroup === 1) {
          dx = 4.5;
          dy = 0;
          rotate = 0;
        } else if (indexInGroup === 2) {
          dx = 0;
          dy = 4.5;
          rotate = 90;
        } else {
          dx = -4.5;
          dy = 0;
          rotate = 180;
        }
        scale = 0.55;
      }
      return { dx, dy, scale, rotate };
    }

    const key = `${coordX},${coordY}`;
    const group = tokenOverlapGroups[key];
    const isTrack = step > -1 && step < 56;

    if (!isTrack) {
      // In the yard base - make it full size and nicely centered on yard spot
      return { dx: 0, dy: 0, scale: 0.95 };
    }

    if (!group || group.length <= 1) {
      // Single token on a track square -> make it clear and prominent
      return { dx: 0, dy: 0, scale: 0.70 };
    }

    const indexInGroup = group.findIndex(item => item.color === color && item.id === id);
    const count = group.length;

    let dx = 0;
    let dy = 0;
    let scale = 0.52;

    if (count === 2) {
      // Slanted overlap so they touch and the top coin partially covers the bottom coin
      dx = indexInGroup === 0 ? -4 : 4;
      dy = indexInGroup === 0 ? -4 : 4;
      scale = 0.60;
    } else if (count === 3) {
      // Compact triangular touch cluster
      if (indexInGroup === 0) {
        dx = 0;
        dy = -5;
      } else if (indexInGroup === 1) {
        dx = -5;
        dy = 4;
      } else {
        dx = 5;
        dy = 4;
      }
      scale = 0.54;
    } else if (count === 4) {
      // Exactly 2 up, 2 down, centered in the box
      dx = (indexInGroup % 2 === 0) ? -5 : 5;
      dy = (indexInGroup < 2) ? -5 : 5;
      scale = 0.48;
    } else if (count === 5) {
      // Symmetrical 5-star configuration
      if (indexInGroup === 0) { dx = -6; dy = -6; }
      else if (indexInGroup === 1) { dx = 6; dy = -6; }
      else if (indexInGroup === 2) { dx = 0; dy = 0; }
      else if (indexInGroup === 3) { dx = -6; dy = 6; }
      else { dx = 6; dy = 6; }
      scale = 0.44;
    } else {
      // 6 or more: 2 up, 2 center, 2 down showing half of the back ones
      const cols = 2;
      const row = Math.floor(indexInGroup / cols);
      const col = indexInGroup % cols;
      const totalRows = Math.ceil(count / cols);
      
      if (totalRows <= 3) {
        // Row 0 (up): -6, Row 1 (center): 0, Row 2 (down): 6
        dy = -6 + row * 6;
      } else {
        const rowSpacing = 12 / (totalRows - 1);
        dy = -6 + row * rowSpacing;
      }
      dx = col === 0 ? -5 : 5;
      scale = Math.max(0.32, 0.44 - (count - 6) * 0.02);
    }

    return { dx, dy, scale };
  };

  // Determine if a specific token option can move
  const canMoveThisToken = (color: Color, tokenId: number): boolean => {
    if (!canMove || myColor !== color || gameState.turn !== color || !gameState.hasRolled) {
      return false;
    }
    const step = gameState.tokens?.[color]?.[tokenId];
    if (step === undefined) return false;
    const dice = gameState.diceValue;

    const canOpen = gameState.requireSixToOpen ? (dice === 6) : (dice === 6 || dice === 1);
    if (step === -1 && !canOpen) return false;
    if (step === 56) return false;
    
    const hasKilled = getLudoHasKilled(gameState, color);
    const isLooping = !!(gameState.requireKillToEnterHome && !hasKilled);
    if (!isLooping && step + dice > 56) return false;

    return true;
  };

  const handleTokenClick = (color: Color, tokenId: number) => {
    if (isDiceSpinning) return; // Prevent early tap moves during visual rolling spin
    if (canMoveThisToken(color, tokenId)) {
      onMoveToken(color, tokenId);
    }
  };

  // Render individual cells on our 15x15 board with theme support
  const renderTrackCells = () => {
    const cells: React.ReactNode[] = [];
    const t = THEME_MAP[theme as keyof typeof THEME_MAP] || THEME_MAP.classic;

    // Outer grid rendering coordinate loop
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        // Skip yard blocks and center block (placed as single elements)
        if (r < 6 && c < 6) continue;
        if (r < 6 && c > 8) continue;
        if (r > 8 && c < 6) continue;
        if (r > 8 && c > 8) continue;
        if (r >= 6 && r <= 8 && c >= 6 && c <= 8) continue;

        // Base cell styling depending on theme selection
        let cellClass = t.cell;
        let icon: React.ReactNode = null;

        // Red Home track / Start
        if (r >= 9 && r <= 13 && c === 7) {
          cellClass = t.redHome;
        } else if (r === 13 && c === 6) {
          cellClass = `${t.redHome} z-10`;
          icon = <Star className="w-4 h-4 text-white fill-white animate-pulse" />;
        }
        // Green Home track / Start
        else if (c >= 1 && c <= 5 && r === 7) {
          cellClass = t.greenHome;
        } else if (r === 6 && c === 1) {
          cellClass = `${t.greenHome} z-10`;
          icon = <Star className="w-4 h-4 text-white fill-white animate-pulse" />;
        }
        // Yellow Home track / Start
        else if (r >= 1 && r <= 5 && c === 7) {
          cellClass = t.yellowHome;
        } else if (r === 1 && c === 8) {
          cellClass = `${t.yellowHome} z-10`;
          icon = <Star className="w-4 h-4 text-white fill-white animate-pulse" />;
        }
        // Blue Home track / Start
        else if (c >= 9 && c <= 13 && r === 7) {
          cellClass = t.blueHome;
        } else if (r === 8 && c === 13) {
          cellClass = `${t.blueHome} z-10`;
          icon = <Star className="w-4 h-4 text-white fill-white animate-pulse" />;
        }
        
        // Other Safe space stars
        if (isSafeCell(c, r) && !((r===13 && c===6) || (r===6 && c===1) || (r===1 && c===8) || (r===8 && c===13))) {
          cellClass = t.safe;
          const starColor = theme === 'cyberpunk' ? 'text-cyan-450' : theme === 'cosmic' ? 'text-indigo-400' : 'text-amber-500/80';
          icon = <Star className={`w-4 h-4 ${starColor} fill-none stroke-[1.5]`} />;
        }

        cells.push(
          <div
            key={`cell-${r}-${c}`}
            className={`flex items-center justify-center relative transition-all duration-300 ${cellClass}`}
            style={{
              gridRowStart: r + 1,
              gridColumnStart: c + 1,
            }}
          >
            {icon}
            {/* Small subtle coordinate helper for builders, invisible but structured */}
            <span className="hidden text-[7px] text-gray-400 absolute bottom-0 right-0">{c},{r}</span>
          </div>
        );
      }
    }
    return cells;
  };

  const renderYardWinnerOverlay = (color: Color) => {
    const winnersList = gameState.winners || [];
    const winnerIdx = winnersList.indexOf(color);
    if (winnerIdx === -1) return null;

    let medalColor = 'text-yellow-400';
    let badgeText = tr.game_winner1st;
    let badgeBg = 'from-amber-400 to-yellow-500 text-slate-950';
    let ringColor = 'border-yellow-300 shadow-yellow-500/30';

    if (winnerIdx === 1) {
      medalColor = 'text-slate-300';
      badgeText = tr.game_winner2nd;
      badgeBg = 'from-slate-350 to-slate-200 text-slate-950';
      ringColor = 'border-slate-300 shadow-slate-400/30';
    } else if (winnerIdx === 2) {
      medalColor = 'text-amber-600';
      badgeText = tr.game_winner3rd;
      badgeBg = 'from-amber-600 to-amber-700 text-white';
      ringColor = 'border-amber-600 shadow-amber-900/30';
    }

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="absolute inset-[3px] z-[35] backdrop-blur-md bg-slate-950/65 rounded-[22px] flex flex-col items-center justify-center gap-1.5 md:gap-3 p-3 text-center border border-white/15 shadow-2xl"
      >
        <motion.span 
          animate={{ scale: [1, 1.15, 1], rotate: [0, 8, -8, 0] }}
          transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
          className="filter drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)] select-none"
        >
          <Medal className={`w-9 h-9 md:w-12 md:h-12 lg:w-14 lg:h-14 ${medalColor}`} fill="currentColor" />
        </motion.span>
        
        <div className={`px-2.5 py-1 md:px-4 md:py-1.5 rounded-full bg-gradient-to-r ${badgeBg} border ${ringColor} text-[10px] md:text-sm shadow-lg tracking-wider uppercase font-black`}>
          {badgeText}
        </div>
      </motion.div>
    );
  };

  const t = THEME_MAP[theme as keyof typeof THEME_MAP] || THEME_MAP.classic;
  const greenHomeFill = t.homeFillGreen;
  const yellowHomeFill = t.homeFillYellow;
  const blueHomeFill = t.homeFillBlue;
  const redHomeFill = t.homeFillRed;

  // Render Snakes & Ladders Board
  if (gameState.gameType === 'snakes') {
    // v1.4.15: cell colours follow the equipped board skin. Classic
    // (and unknown keys) keep the original hard-coded classes below
    // untouched; themed skins use CSS vars + inline border/text.
    // Start/finish cells and the snake/ladder artwork never change.
    const SNAKES_SKIN_CELLS: Record<string, { cells: { bg: string; hover: string; border: string; text: string }[]; number: string; container: string }> = {
      marble: {
        cells: [
          { bg: 'rgba(245,239,227,0.85)', hover: 'rgba(255,252,245,0.95)', border: '#c2a36b', text: '#6b5320' },
          { bg: 'rgba(231,220,195,0.85)', hover: 'rgba(245,239,227,0.95)', border: '#b08d4f', text: '#6b5320' },
          { bg: 'rgba(239,230,210,0.85)', hover: 'rgba(250,245,233,0.95)', border: '#c2a36b', text: '#6b5320' },
          { bg: 'rgba(222,205,170,0.85)', hover: 'rgba(236,224,196,0.95)', border: '#a98a52', text: '#5d4718' },
        ],
        number: '#8a6d3b', container: 'rgba(231,220,195,0.35)',
      },
      cyberpunk: {
        cells: [
          { bg: 'rgba(10,15,30,0.85)', hover: 'rgba(18,28,52,0.95)', border: '#164e63', text: '#a5f3fc' },
          { bg: 'rgba(15,46,61,0.85)', hover: 'rgba(22,78,99,0.95)', border: '#155e75', text: '#a5f3fc' },
          { bg: 'rgba(8,30,45,0.85)', hover: 'rgba(14,52,74,0.95)', border: '#164e63', text: '#a5f3fc' },
          { bg: 'rgba(5,20,35,0.85)', hover: 'rgba(10,38,58,0.95)', border: '#0e3a4d', text: '#a5f3fc' },
        ],
        number: '#67e8f9', container: 'rgba(5,8,15,0.5)',
      },
      cosmic: {
        cells: [
          { bg: 'rgba(46,33,87,0.85)', hover: 'rgba(62,46,112,0.95)', border: '#5b4b8a', text: '#ddd6fe' },
          { bg: 'rgba(69,51,115,0.85)', hover: 'rgba(91,75,138,0.95)', border: '#6d5ba8', text: '#ddd6fe' },
          { bg: 'rgba(36,26,70,0.85)', hover: 'rgba(50,38,92,0.95)', border: '#4a3a75', text: '#ddd6fe' },
          { bg: 'rgba(91,75,138,0.7)', hover: 'rgba(110,92,160,0.9)', border: '#7a68b5', text: '#ede9fe' },
        ],
        number: '#c4b5fd', container: 'rgba(23,15,51,0.5)',
      },
      diamond: {
        cells: [
          { bg: 'rgba(234,246,250,0.9)', hover: 'rgba(255,255,255,0.98)', border: '#8fc3d9', text: '#2c5a70' },
          { bg: 'rgba(217,238,245,0.9)', hover: 'rgba(240,250,253,0.98)', border: '#7ab3cc', text: '#2c5a70' },
          { bg: 'rgba(200,230,242,0.9)', hover: 'rgba(226,243,250,0.98)', border: '#8fc3d9', text: '#2c5a70' },
          { bg: 'rgba(240,250,253,0.9)', hover: 'rgba(255,255,255,0.98)', border: '#a8d4e6', text: '#2c5a70' },
        ],
        number: '#4a7c94', container: 'rgba(217,238,245,0.35)',
      },
      crimson: {
        cells: [
          { bg: 'rgba(42,8,16,0.85)', hover: 'rgba(62,12,24,0.95)', border: '#8a2432', text: '#fecdd3' },
          { bg: 'rgba(58,10,18,0.85)', hover: 'rgba(80,16,28,0.95)', border: '#9c2b3c', text: '#fecdd3' },
          { bg: 'rgba(32,6,11,0.85)', hover: 'rgba(48,10,18,0.95)', border: '#701c29', text: '#fecdd3' },
          { bg: 'rgba(80,18,30,0.8)', hover: 'rgba(105,26,40,0.92)', border: '#a83244', text: '#ffe4e6' },
        ],
        number: '#fda4af', container: 'rgba(23,4,9,0.5)',
      },
      emerald: {
        cells: [
          { bg: 'rgba(209,250,229,0.9)', hover: 'rgba(236,253,245,0.98)', border: '#047857', text: '#065f46' },
          { bg: 'rgba(167,243,208,0.85)', hover: 'rgba(209,250,229,0.95)', border: '#059669', text: '#065f46' },
          { bg: 'rgba(187,247,214,0.9)', hover: 'rgba(220,252,231,0.98)', border: '#047857', text: '#065f46' },
          { bg: 'rgba(110,231,183,0.55)', hover: 'rgba(167,243,208,0.8)', border: '#10b981', text: '#064e3b' },
        ],
        number: '#047857', container: 'rgba(209,250,229,0.3)',
      },
    };
    const snakesSkin = SNAKES_SKIN_CELLS[theme] || null;
    const cells = [];
    for (let N = 100; N >= 1; N--) {
      const rowFromBottom = Math.floor((N - 1) / 10);
      const isEvenRow = rowFromBottom % 2 === 0;
      const col = isEvenRow ? (N - 1) % 10 : 9 - ((N - 1) % 10);
      const row = 9 - rowFromBottom;

      const isStart = N === 1;
      const isEnd = N === 100;
      const diagonalIndex = (row + col) % 4;

      let cellStyleClass = '';
      let cellStyle: React.CSSProperties = {
        gridRowStart: row + 1,
        gridColumnStart: col + 1,
      };
      if (snakesSkin) {
        const c = snakesSkin.cells[diagonalIndex];
        cellStyleClass = 'bg-[var(--sn-bg)] hover:bg-[var(--sn-hover)]';
        cellStyle = {
          ...cellStyle,
          '--sn-bg': c.bg,
          '--sn-hover': c.hover,
          borderColor: c.border,
          color: c.text,
        } as React.CSSProperties;
      } else if (diagonalIndex === 0) {
        cellStyleClass = 'bg-[#181124]/75 border-[#2f1f44] text-purple-200 hover:bg-[#201730]/90';
      } else if (diagonalIndex === 1) {
        cellStyleClass = 'bg-[#0b1b20]/75 border-[#15343f] text-teal-200 hover:bg-[#10272e]/90';
      } else if (diagonalIndex === 2) {
        cellStyleClass = 'bg-[#091522]/75 border-[#132840] text-blue-200 hover:bg-[#0f2134]/90';
      } else {
        cellStyleClass = 'bg-[#221510]/75 border-[#442b20] text-amber-200 hover:bg-[#2c1b14]/90';
      }

      if (isStart) {
        cellStyleClass = 'bg-gradient-to-br from-emerald-950/90 to-teal-900/60 border-2 border-emerald-400 text-emerald-200 font-black shadow-[inset_0_0_12px_rgba(16,185,129,0.3)]';
        cellStyle = { gridRowStart: row + 1, gridColumnStart: col + 1 };
      }
      if (isEnd) {
        cellStyleClass = 'bg-gradient-to-br from-indigo-950/90 to-purple-900/60 border-2 border-indigo-400 text-indigo-200 font-black shadow-[inset_0_0_12px_rgba(99,102,241,0.3)]';
        cellStyle = { gridRowStart: row + 1, gridColumnStart: col + 1 };
      }

      cells.push(
        <div
          key={`snakes-cell-${N}`}
          className={`flex flex-col items-center justify-between p-1 relative transition-all duration-300 border ${cellStyleClass}`}
          style={cellStyle}
        >
          <span
            className={`text-[10px] font-extrabold select-none self-start leading-none ${snakesSkin && !isStart && !isEnd ? '' : 'text-slate-400/90'}`}
            style={snakesSkin && !isStart && !isEnd ? { color: snakesSkin.number } : undefined}
          >{N}</span>
          {isStart && <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest leading-none mt-0.5">{tr.game_snakesStart}</span>}
          {isEnd && <span className="text-[8px] font-black text-indigo-400 uppercase tracking-widest leading-none mt-0.5 animate-pulse">{tr.game_snakesFinish}</span>}
        </div>
      );
    }

    const getSnakesCoordinate = (num: number, color?: Color) => {
      if (num === -1) {
        if (color === 'red') return { x: -6, y: 106 };
        if (color === 'green') return { x: -6, y: -6 };
        if (color === 'yellow') return { x: 106, y: -6 };
        if (color === 'blue') return { x: 106, y: 106 };
        return { x: -6, y: 106 };
      }
      const rowFromBottom = Math.floor((num - 1) / 10);
      const isEvenRow = rowFromBottom % 2 === 0;
      const col = isEvenRow ? (num - 1) % 10 : 9 - ((num - 1) % 10);
      const row = 9 - rowFromBottom;
      return {
        x: col * 10 + 5,
        y: row * 10 + 5
      };
    };

    const laddersList = [
      { from: 4, to: 14 },
      { from: 9, to: 31 },
      { from: 20, to: 38 },
      { from: 28, to: 84 },
      { from: 40, to: 59 },
      { from: 51, to: 67 },
      { from: 63, to: 81 },
      { from: 71, to: 91 },
    ];

    const snakesList = [
      { from: 17, to: 7 },
      { from: 54, to: 34 },
      { from: 62, to: 19 },
      { from: 64, to: 60 },
      { from: 87, to: 24 },
      { from: 93, to: 73 },
      { from: 95, to: 75 },
      { from: 99, to: 78 },
    ];

    return wrapWithBorder(
      <div
        className={`w-full h-full relative select-none rounded-2xl p-4 overflow-hidden ${snakesSkin ? '' : 'bg-slate-950/40'}`}
        style={snakesSkin ? { backgroundColor: snakesSkin.container } : undefined}
      >
        {/* Board grid area takes 100% of vertical space */}
        <div className="relative w-full h-full">
          <div 
            className="w-full h-full grid relative"
            style={{
              gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(10, minmax(0, 1fr))'
            }}
          >
            {cells}

            <svg className="absolute inset-0 w-full h-full pointer-events-none z-10" viewBox="0 0 100 100">
              <defs>
                <linearGradient id="snakeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f43f5e" />
                  <stop offset="40%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#991b1b" />
                </linearGradient>
                <linearGradient id="ladderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>
                <filter id="glow" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="0.6" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {laddersList.map((ladder, idx) => {
                const start = getSnakesCoordinate(ladder.from);
                const end = getSnakesCoordinate(ladder.to);
                const dx = end.x - start.x;
                const dy = end.y - start.y;
                const len = Math.sqrt(dx*dx + dy*dy);
                const ux = dx / len;
                const uy = dy / len;
                const px = -uy * 2.2;
                const py = ux * 2.2;

                return (
                  <g key={`ladder-${idx}`}>
                    {/* Left Rail shadow */}
                    <line 
                      x1={start.x - px} y1={start.y - py} x2={end.x - px} y2={end.y - py} 
                      stroke="rgba(0, 0, 0, 0.45)" strokeWidth="1.2" strokeLinecap="round"
                      className="translate-x-[0.3px] translate-y-[0.3px]"
                    />
                    {/* Right Rail shadow */}
                    <line 
                      x1={start.x + px} y1={start.y + py} x2={end.x + px} y2={end.y + py} 
                      stroke="rgba(0, 0, 0, 0.45)" strokeWidth="1.2" strokeLinecap="round"
                      className="translate-x-[0.3px] translate-y-[0.3px]"
                    />
                    {/* Left Rail */}
                    <line 
                      x1={start.x - px} y1={start.y - py} x2={end.x - px} y2={end.y - py} 
                      stroke="url(#ladderGrad)" strokeWidth="1.0" strokeLinecap="round"
                    />
                    {/* Right Rail */}
                    <line 
                      x1={start.x + px} y1={start.y + py} x2={end.x + px} y2={end.y + py} 
                      stroke="url(#ladderGrad)" strokeWidth="1.0" strokeLinecap="round"
                    />
                    {/* Shiny inner lines */}
                    <line 
                      x1={start.x - px} y1={start.y - py} x2={end.x - px} y2={end.y - py} 
                      stroke="#a7f3d0" strokeWidth="0.3" strokeLinecap="round"
                      className="opacity-70"
                    />
                    <line 
                      x1={start.x + px} y1={start.y + py} x2={end.x + px} y2={end.y + py} 
                      stroke="#a7f3d0" strokeWidth="0.3" strokeLinecap="round"
                      className="opacity-70"
                    />
                    {/* Rungs */}
                    {Array.from({ length: 8 }).map((_, rIdx) => {
                      const tVal = (rIdx + 1) / 9;
                      const rx = start.x + dx * tVal;
                      const ry = start.y + dy * tVal;
                      return (
                        <g key={`rung-group-${idx}-${rIdx}`}>
                          <line
                            x1={rx - px} y1={ry - py} x2={rx + px} y2={ry + py}
                            stroke="rgba(0,0,0,0.3)" strokeWidth="0.8"
                            className="translate-x-[0.2px] translate-y-[0.2px]"
                          />
                          <line
                            x1={rx - px} y1={ry - py} x2={rx + px} y2={ry + py}
                            stroke="#34d399" strokeWidth="0.7" strokeLinecap="round"
                          />
                          <line
                            x1={rx - px} y1={ry - py} x2={rx + px} y2={ry + py}
                            stroke="#a7f3d0" strokeWidth="0.2" strokeLinecap="round"
                            className="opacity-75"
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {snakesList.map((snake, idx) => {
                const start = getSnakesCoordinate(snake.from);
                const end = getSnakesCoordinate(snake.to);
                
                const dx = end.x - start.x;
                const dy = end.y - start.y;
                const len = Math.sqrt(dx*dx + dy*dy);
                const ux = dx / len;
                const uy = dy / len;
                const px = -uy;
                const py = ux;

                const cp1x = start.x + dx * 0.33 + px * (len * 0.14);
                const cp1y = start.y + dy * 0.33 + py * (len * 0.14);
                const cp2x = start.x + dx * 0.66 - px * (len * 0.14);
                const cp2y = start.y + dy * 0.66 - py * (len * 0.14);

                const tx = cp1x - start.x;
                const ty = cp1y - start.y;
                const tlen = Math.sqrt(tx*tx + ty*ty);
                const tux = tx / tlen;
                const tuy = ty / tlen;
                const tpx = -tuy;
                const tpy = tux;

                return (
                  <g key={`snake-${idx}`}>
                    <path 
                      d={`M ${start.x} ${start.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${end.x} ${end.y}`}
                      fill="none" stroke="#dc2626" strokeWidth="3.2" strokeLinecap="round"
                      className="opacity-30"
                      filter="url(#glow)"
                    />
                    <path 
                      d={`M ${start.x} ${start.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${end.x} ${end.y}`}
                      fill="none" stroke="url(#snakeGrad)" strokeWidth="2.5" strokeLinecap="round"
                      className="opacity-95"
                    />
                    <path 
                      d={`M ${start.x} ${start.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${end.x} ${end.y}`}
                      fill="none" stroke="#fee2e2" strokeWidth="0.6" strokeLinecap="round"
                      strokeDasharray="1.2 1.5"
                      className="opacity-80"
                    />
                    <circle cx={start.x} cy={start.y} r="1.8" fill="#ef4444" />
                    <circle cx={start.x + tux * 0.6 + tpx * 0.6} cy={start.y + tuy * 0.6 + tpy * 0.6} r="0.45" fill="#fef08a" />
                    <circle cx={start.x + tux * 0.6 + tpx * 0.6} cy={start.y + tuy * 0.6 + tpy * 0.6} r="0.18" fill="#000" />
                    <circle cx={start.x + tux * 0.6 - tpx * 0.6} cy={start.y + tuy * 0.6 - tpy * 0.6} r="0.45" fill="#fef08a" />
                    <circle cx={start.x + tux * 0.6 - tpx * 0.6} cy={start.y + tuy * 0.6 - tpy * 0.6} r="0.18" fill="#000" />
                    <path
                      d={`M ${start.x + tux * 1.8} ${start.y + tuy * 1.8} L ${start.x + tux * 2.8} ${start.y + tuy * 2.8} M ${start.x + tux * 2.8} ${start.y + tuy * 2.8} L ${start.x + tux * 3.3 + tpx * 0.4} ${start.y + tuy * 3.3 + tpy * 0.4} M ${start.x + tux * 2.8} ${start.y + tuy * 2.8} L ${start.x + tux * 3.3 - tpx * 0.4} ${start.y + tuy * 3.3 - tpy * 0.4}`}
                      stroke="#ef4444" strokeWidth="0.4" strokeLinecap="round" fill="none"
                    />
                  </g>
                );
              })}
            </svg>

            <AnimatePresence>
              {(['red', 'green', 'yellow', 'blue'] as Color[]).map((color) => {
                const p = gameState.players[color];
                if (!p || p.isLeft) return null;

                const position = snakesVisualPositions[color];
                if (position <= 0) return null; // do not show on board if in tray

                const coord = getSnakesCoordinate(position, color);
                const isTurn = gameState.turn === color && !gameState.winner;
                const movable = isTurn && canMove && gameState.hasRolled && 
                  (position === -1 ? gameState.diceValue === 6 : (position + gameState.diceValue <= 100));

                const activeCoinSkin = p.coinSkin || localCoinSkin || 'classic';
                const skinKey = (activeCoinSkin in COIN_SKIN_MAP) ? activeCoinSkin as keyof typeof COIN_SKIN_MAP : 'classic';
                const tokenBg = COIN_SKIN_MAP[skinKey][color];

                const allSpotsOnSameTile = (['red', 'green', 'yellow', 'blue'] as Color[])
                  .filter(c => gameState.players[c] && !gameState.players[c]?.isLeft && snakesVisualPositions[c] === position);
                const indexOnTile = allSpotsOnSameTile.indexOf(color);
                const countOnTile = allSpotsOnSameTile.length;

                const isClassic = skinKey === 'classic';
                const tokenWidth = 6.5; 
                const tokenHeight = 6.5;

                const leftPos = coord.x - (tokenWidth / 2);
                const topPos = isClassic ? (coord.y - tokenHeight) : (coord.y - (tokenHeight / 2));

                let dx = 0;
                let dy = 0;
                let scaleFactor = 1.0;

                if (countOnTile === 2) {
                  dx = indexOnTile === 0 ? -1.8 : 1.8;
                  dy = 0;
                  scaleFactor = 0.85;
                } else if (countOnTile === 3) {
                  if (indexOnTile === 0) {
                    dx = 0;
                    dy = -1.8;
                  } else if (indexOnTile === 1) {
                    dx = -1.8;
                    dy = 1.2;
                  } else {
                    dx = 1.8;
                    dy = 1.2;
                  }
                  scaleFactor = 0.75;
                } else if (countOnTile === 4) {
                  // Symmetrical cross/star pattern exactly like Ludo
                  if (indexOnTile === 0) {
                    dx = 0;
                    dy = -2.5; // Top
                  } else if (indexOnTile === 1) {
                    dx = 2.5;
                    dy = 0; // Right
                  } else if (indexOnTile === 2) {
                    dx = 0;
                    dy = 2.5; // Bottom
                  } else {
                    dx = -2.5;
                    dy = 0; // Left
                  }
                  scaleFactor = 0.70;
                }

                return (
                  <motion.div
                    key={`snakes-token-${color}`}
                    className="absolute z-30 flex items-center justify-center cursor-pointer pointer-events-auto select-none"
                    style={{
                      width: `${tokenWidth}%`,
                      height: `${tokenHeight}%`,
                    }}
                    animate={{
                      left: `${leftPos}%`,
                      top: `${topPos}%`,
                      translateX: `${(dx / tokenWidth) * 100}%`,
                      translateY: `${(dy / tokenHeight) * 100}%`,
                      scale: movable ? 1.25 * scaleFactor : 1.0 * scaleFactor,
                      y: movable ? [0, -6, 0] : 0,
                    }}
                    transition={{
                      left: climbingColors[color] 
                        ? { type: 'tween', duration: 1.0, ease: 'easeInOut' }
                        : { type: 'spring', stiffness: 220, damping: 18 },
                      top: climbingColors[color]
                        ? { type: 'tween', duration: 1.0, ease: 'easeInOut' }
                        : { type: 'spring', stiffness: 220, damping: 18 },
                      translateX: { type: 'spring', stiffness: 220, damping: 18 },
                      translateY: { type: 'spring', stiffness: 220, damping: 18 },
                      scale: { duration: 0.2 },
                      y: movable ? { repeat: Infinity, duration: 0.8, ease: 'easeInOut' } : undefined
                    }}
                    onClick={() => {
                      if (movable) {
                        onMoveToken(color, 0);
                      }
                    }}
                  >
                    {movable && (
                      <motion.div
                        className={`absolute inset-[-1.5px] border-2 border-dashed rounded-full pointer-events-none opacity-90 ${
                          color === 'yellow' ? 'border-amber-400' : `border-${color}-500`
                        }`}
                        animate={{ rotate: 360 }}
                        transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                      />
                    )}
                    <div className="relative w-full h-full z-0"><TokenRenderer coinSkin={skinKey} tokenBg={tokenBg} /></div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
    );
  }

  const playingColor = gameState.isOffline ? gameState.turn : myColor;
  if (gameState.gameType === 'chess') { return wrapWithBorder(<React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-white text-xl animate-pulse">{tr.game_loadingGame}</div>}><ChessBoardComponent gameState={gameState} playingColor={playingColor} onChessMove={onChessMove} canMove={canMove} /></React.Suspense>); }
  // Render Shogi Board ('shogi' joins the GameType union in types.ts with the
  // server side; the cast keeps this compiling until then.)
  if (gameState.gameType === 'shogi') { return wrapWithBorder(<React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-white text-xl animate-pulse">{tr.game_loadingGame}</div>}><ShogiBoardComponent gameState={gameState} playingColor={playingColor} onShogiMove={onShogiMove} canMove={canMove} /></React.Suspense>); }
  // Render Checkers Board
  if (gameState.gameType === 'checkers') { return wrapWithBorder(<React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-white text-xl animate-pulse">{tr.game_loadingGame}</div>}><CheckersBoardComponent gameState={gameState} playingColor={playingColor} onCheckersMove={onCheckersMove} canMove={canMove} boardTheme={theme} /></React.Suspense>); }
  // Render Reversi Board
  if (gameState.gameType === 'reversi') {
    return wrapWithBorder(
      <ReversiGame
        gameState={gameState}
        myColor={myColor}
        onReversiMove={onReversiMove}
        timeLeft={timeLeft}
        boardTheme={theme}
      />
    );
  }

  // Render Gomoku Board
  if (gameState.gameType === 'gomoku') {
    return wrapWithBorder(
      <GomokuGame
        gameState={gameState}
        myColor={myColor}
        onGomokuMove={onGomokuMove}
        timeLeft={timeLeft}
        boardTheme={theme}
      />
    );
  }

  // Render Memory Board
  if (gameState.gameType === 'memory') {
    return wrapWithBorder(
      <MemoryGame
        gameState={gameState}
        myColor={myColor}
        onMemoryMove={onMemoryMove}
        timeLeft={timeLeft}
        showMemoryHints={showMemoryHints}
        boardTheme={theme}
      />
    );
  }


  // Render Dots and Boxes Board
  if (gameState.gameType === 'dots') {
    return wrapWithBorder(
      <DotsGame
        gameState={gameState}
        myColor={myColor}
        onDotsMove={onDotsMove}
        timeLeft={timeLeft}
        lineMode={dotsLineMode}
        boardTheme={theme}
      />
    );
  }

  // Render Connect 4 Board
  if (gameState.gameType === 'connect4') {
    return wrapWithBorder(
      <Connect4Game
        gameState={gameState}
        myColor={myColor}
        onConnect4Move={onConnect4Move}
        timeLeft={timeLeft}
        boardTheme={theme}
      />
    );
  }

  // Render XOX Board
  if (gameState.gameType === 'xox') {
    return wrapWithBorder(
      <XoxGame
        gameState={gameState}
        myColor={myColor}
        onXoxMove={onXoxMove}
        timeLeft={timeLeft}
        boardTheme={theme}
      />
    );
  }

  // Render Bingo Board
  if (gameState.gameType === 'bingo') {
    return wrapWithBorder(
      <BingoBoard
        gameState={gameState}
        assignedColor={myColor}
        roomId={gameState.roomId}
        onBingoMove={onBingoMove}
        boardTheme={theme}
      />
    );
  }
  if (gameState.gameType === 'find') {
    return (
      <div className="w-full h-full relative flex flex-col items-center justify-center">
        {/* Floating / Pop-up Target Number Display at the top, outside the board wrapper */}
        <div className="absolute -top-[100px] xs:-top-[115px] sm:-top-[135px] md:-top-[150px] left-1/2 -translate-x-1/2 z-40 flex flex-col items-center select-none pointer-events-none">
          <span className="text-[9px] xs:text-[10px] sm:text-xs font-mono font-black text-emerald-400 bg-slate-950/90 border border-emerald-500/30 px-3 py-1 rounded-full uppercase tracking-widest shadow-md mb-2 flex items-center gap-1.5 backdrop-blur-sm animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
            {tr.game_findNumber}
          </span>
          
          <motion.div
            key={gameState.findCurrentNumber}
            initial={{ scale: 0.3, y: -25, rotate: -15, opacity: 0 }}
            animate={{ scale: 1.1, y: 0, rotate: 0, opacity: 1 }}
            transition={{ 
              type: "spring", 
              stiffness: 300, 
              damping: 15,
              mass: 0.8
            }}
            className="w-16 h-16 xs:w-20 xs:h-20 sm:w-24 sm:h-24 rounded-[24px] flex flex-col items-center justify-center font-black bg-slate-900 border-[6px] border-emerald-500 shadow-[0_0_40px_rgba(16,185,129,0.5)] text-emerald-400 relative overflow-hidden group select-none"
          >
            {/* Ambient neon radial glow */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-emerald-500/20 via-transparent to-transparent pointer-events-none" />
            
            <span className="text-2xl xs:text-3xl sm:text-4xl tracking-tight z-10 drop-shadow-[0_0_12px_rgba(52,211,153,0.6)]">
              {gameState.findCurrentNumber ?? '--'}
            </span>
            
            {/* Decorative subtle border light */}
            <div className="absolute inset-0 border border-white/10 rounded-[18px] pointer-events-none" />
          </motion.div>
        </div>

        {wrapWithBorder(
          <FindBoard
            gameState={gameState}
            assignedColor={myColor}
            roomId={gameState.roomId}
            onFindMove={onFindMove}
            hideTargetDisplay={true}
            showAdminHelper={isAdmin && !!globalSettings?.findNumberAdminHelper}
            boardTheme={theme}
          />
        )}
      </div>
    );
  }

  // Render Go Board
  if (gameState.gameType === 'go') {
    return wrapWithBorder(
      <GoBoard
        gameState={gameState}
        myColor={myColor}
        onGoMove={onGoMove}
        onGoPass={onGoPass}
        timeLeft={timeLeft}
        boardTheme={theme}
      />
    );
  }

  // Render Word Finder Board
  if (gameState.gameType === 'word') {
    const currentTargetWord = gameState.wordCurrentWord || 'LUDO';
    return (
      <div className="w-full h-full relative flex flex-col items-center justify-center">
        {/* Target Word Pop-up Overlay (OUTSIDE wrapWithBorder box!) */}
        <AnimatePresence>
          {showWordPopup && wordPopupWord && (
            <motion.div
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.4 }}
              transition={{ type: "spring", damping: 12, stiffness: 220 }}
              className="absolute inset-0 flex items-center justify-center z-[100] pointer-events-none"
            >
              <div className="bg-slate-950/95 border-4 border-indigo-500/90 rounded-[32px] px-8 py-6 flex flex-col items-center justify-center shadow-[0_0_60px_rgba(99,102,241,0.6)] backdrop-blur-md">
                <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em] mb-2">{tr.game_newTargetWord}</span>
                <span className="text-4xl sm:text-5xl font-black text-white drop-shadow-[0_0_20px_rgba(139,92,246,0.9)] animate-bounce select-none tracking-wider font-mono">
                  {wordPopupWord}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {wrapWithBorder(
          <WordFinderBoard
            gameState={gameState}
            myColor={myColor}
            onWordFind={onWordFind}
            boardTheme={theme}
          />
        )}
      </div>
    );
  }

  // Render Quoridor Board
  if (gameState.gameType === 'quoridor') {
    return wrapWithBorder(
      <QuoridorBoard
        gameState={gameState}
        myColor={myColor}
        onQuoridorMove={onQuoridorMove}
        actionMode={quoridorActionMode}
        setActionMode={setQuoridorActionMode}
        boardTheme={theme}
      />
    );
  }

  // Render SOS Board
  if (gameState.gameType === 'sos') {
    return wrapWithBorder(
      <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-white text-xl animate-pulse">{tr.game_loadingSos}</div>}>
        <SOSBoard
          gameState={gameState}
          assignedColor={myColor}
          roomId={roomId || ''}
          onSOSMove={onSOSMove}
          selectedLetter={sosSelectedLetter}
          boardTheme={theme}
        />
      </React.Suspense>
    );
  }

  // Render Mahjong Board (hanchan; server-masked state)
  if (gameState.gameType === 'mahjong') {
    return wrapWithBorder(
      <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-white text-xl animate-pulse">{tr.game_loadingGame}</div>}>
        <MahjongBoard
          gameState={gameState}
          myColor={myColor}
          onMahjongMove={onMahjongMove}
          timeLeft={timeLeft}
          boardTheme={theme}
        />
      </React.Suspense>,
      false,
    );
  }

  const borderObj = BORDER_THEME_MAP[borderTheme as keyof typeof BORDER_THEME_MAP] || BORDER_THEME_MAP.classic;

  const isLudo = !gameState.gameType || gameState.gameType === 'ludo';
  const localPerspectiveColor = gameState.isOffline ? null : myColor;
  let ludoBoardRotation = 0;
  if (isLudo) {
    if (localPerspectiveColor === 'green') {
      ludoBoardRotation = 270;
    } else if (localPerspectiveColor === 'yellow') {
      ludoBoardRotation = 180;
    } else if (localPerspectiveColor === 'blue') {
      ludoBoardRotation = 90;
    }
  }

  return (
    <div 
      className={`w-full h-full aspect-square relative select-none transition-all duration-300 game-board-wrapper ${borderObj.wrapper}`}
      data-border-theme={borderTheme}
    >
      
      {/* 15x15 Symmetrical game grid */}
      <div 
        className={`w-full h-full grid select-none overflow-hidden relative rounded-xl transition-all duration-300 ${t.board}`}
        style={{
          gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
          transform: ludoBoardRotation ? `rotate(${ludoBoardRotation}deg)` : undefined,
        }}
      >
        
        {/* GREEN PLAYER YARD (Top Left) */}
        <div 
          className={`border flex items-center justify-center p-3 relative transition-colors duration-300 ${t.greenYard}`}
          style={{ gridRow: '1/7', gridColumn: '1/7' }}
        >                     <div className={`w-full h-full rounded-2xl shadow-[inset_0_2px_5px_rgba(0,0,0,0.2)] border-[10px] transition-colors duration-300 ${t.greenYardInner}`} />
          {renderYardWinnerOverlay('green')}
        </div>

        {/* YELLOW PLAYER YARD (Top Right) */}
        <div 
          className={`border flex items-center justify-center p-3 relative transition-colors duration-300 ${t.yellowYard}`}
          style={{ gridRow: '1/7', gridColumn: '10/16' }}
        >
          <div className={`w-full h-full rounded-2xl shadow-[inset_0_2px_5px_rgba(0,0,0,0.2)] border-[10px] transition-colors duration-300 ${t.yellowYardInner}`} />
          {renderYardWinnerOverlay('yellow')}
        </div>

        {/* RED PLAYER YARD (Bottom Left) */}
        <div 
          className={`border flex items-center justify-center p-3 relative transition-colors duration-300 ${t.redYard}`}
          style={{ gridRow: '10/16', gridColumn: '1/7' }}
        >
          <div className={`w-full h-full rounded-2xl shadow-[inset_0_2px_5px_rgba(0,0,0,0.2)] border-[10px] transition-colors duration-300 ${t.redYardInner}`} />
          {renderYardWinnerOverlay('red')}
        </div>

        {/* BLUE PLAYER YARD (Bottom Right) */}
        <div 
          className={`border flex items-center justify-center p-3 relative transition-colors duration-300 ${t.blueYard}`}
          style={{ gridRow: '10/16', gridColumn: '10/16' }}
        >
          <div className={`w-full h-full rounded-2xl shadow-[inset_0_2px_5px_rgba(0,0,0,0.2)] border-[10px] transition-colors duration-300 ${t.blueYardInner}`} /> 
          {renderYardWinnerOverlay('blue')}
        </div>

        {/* Absolute starting pocket circles matching baseYardSpots */}
        {Object.entries(baseYardSpots)
          .map(([color, spots]) => {
            return spots.map((spot, idx) => (
              <div
                key={`yard-spot-${color}-${idx}`}
                className="absolute border border-solid border-black/10 rounded-full bg-transparent"
                style={{
                  width: 'calc(100% / 15)',
                  height: 'calc(100% / 15)',
                  left: `calc((${spot.x} * 100%) / 15)`,
                  top: `calc((${spot.y} * 100%) / 15)`,
                  transform: 'scale(0.8)',
                }}
              />
            ));
          })}

        {/* CENTER MEETING TRIANGLE (HOME POINT) */}
        <div 
          className="relative flex items-center justify-center bg-slate-900/10 overflow-hidden"
          style={{ gridRow: '7/10', gridColumn: '7/10' }}
        >
          {/* Symmetrical Intersection Lines */}
          <div className="absolute inset-0 flex items-center justify-center">
            {/* Green Left Triangle */}
            <svg className="absolute w-full h-full top-0 left-0" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points="0,0 50,50 0,100" fill={greenHomeFill} opacity="1" />
              {/* Yellow Top Triangle */}
              <polygon points="0,0 50,50 100,0" fill={yellowHomeFill} opacity="1" />
              {/* Blue Right Triangle */}
              <polygon points="100,0 50,50 100,100" fill={blueHomeFill} opacity="1" />
              {/* Red Bottom Triangle */}
              <polygon points="0,100 50,50 100,100" fill={redHomeFill} opacity="1" />
            </svg>
          </div>

        </div>

        {/* Individual path tiles */}
        {renderTrackCells()}

        {/* FLOATING ANIMATED TOKENS OVERLAY */}
        <AnimatePresence>
          {['red', 'green', 'yellow', 'blue']
            .filter(colorStr => {
              const p = gameState.players[colorStr as Color];
              return p && !p.isLeft;
            })
            .map(colorStr => {
              const color = colorStr as Color;
              const p = gameState.players[color];
              const isBot = Boolean(p?.isBot || p?.id?.startsWith('bot_'));
              const activeCoinSkin = isBot ? 'classic' : (myColor === color ? localCoinSkin : (p?.coinSkin || 'classic'));
              const skinKey = (activeCoinSkin in COIN_SKIN_MAP) ? (activeCoinSkin as keyof typeof COIN_SKIN_MAP) : 'classic';
              const tokenBg = COIN_SKIN_MAP[skinKey]?.[color] || COIN_SKIN_MAP.classic[color];

              return visualSteps[color].map((step, tokenId) => {
                const hasKilled = getLudoHasKilled(gameState, color);
                const isLooping = gameState.requireKillToEnterHome && !hasKilled;
                const coord = getTokenCoordinate(color, tokenId, step, isLooping);
                const isTurn = gameState.turn === color && !gameState.winner;
                const movable = canMoveThisToken(color, tokenId);
                const { dx, dy, scale, rotate } = getGroupOffset(color, tokenId, coord.x, coord.y);

                const isTrack = step > -1 && step < 56;
                const currentScale = movable ? scale * 1.25 : scale;

                return (
                  <motion.div
                    key={`${color}-token-${tokenId}`}
                    id={`${color}-token-${tokenId}`}
                    className="absolute z-30 flex items-center justify-center cursor-pointer touch-none pointer-events-auto select-none"
                    style={{
                      width: 'calc(100% / 15)',
                      height: 'calc(100% / 15)',
                      // Place exactly by percentages based on our grid units
                      left: `calc((${coord.x} * 100%) / 15)`,
                      top: `calc((${coord.y} * 100%) / 15)`,
                    }}
                    animate={{
                      translateX: dx,
                      translateY: dy,
                      scale: currentScale,
                      rotate: rotate || 0,
                      y: movable ? [0, -6, 0] : 0, 
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 220,
                      damping: 18,
                      y: movable ? { repeat: Infinity, duration: 0.8, ease: 'easeInOut' } : undefined
                    }}
                    onClick={() => handleTokenClick(color, tokenId)}
                  >
                    {/* Pulse highlighter if movable - rendered first so it is BEHIND the coin */}
                    {movable && (
                      <motion.div
                        className={`absolute inset-[-2px] border-2 border-dashed rounded-full pointer-events-none opacity-90 ${
                          color === 'yellow' ? 'border-amber-400' : `border-${color}-500`
                        }`}
                        animate={{ rotate: 360 }}
                        transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                      />
                    )}

                    <div 
                      className="relative w-full h-full flex items-center justify-center p-0.5"
                      style={{
                        transform: ludoBoardRotation ? `rotate(-${ludoBoardRotation}deg)` : undefined,
                      }}
                    >
                      <TokenRenderer coinSkin={skinKey} tokenBg={tokenBg} />
                    </div>
                  
                </motion.div>
              );
            });
          })}
        </AnimatePresence>

      </div>
    </div>
  );
}
// Memoized: MainGame re-renders every second for the turn timer
// (timeLeft), and the board subtree is the heaviest part of the game
// screen. Only mahjong displays timeLeft, so other games skip the
// per-second board re-render entirely. Callback props are recreated
// by the logic hook on every render; they only capture gameState /
// room / color, which are compared here, so ignoring their identity
// cannot go stale while those are unchanged.
export const Board = React.memo(BoardInner, (prev, next) =>
  prev.gameState === next.gameState &&
  prev.roomId === next.roomId &&
  prev.myColor === next.myColor &&
  prev.canMove === next.canMove &&
  prev.sosSelectedLetter === next.sosSelectedLetter &&
  prev.dotsLineMode === next.dotsLineMode &&
  prev.quoridorActionMode === next.quoridorActionMode &&
  prev.showMemoryHints === next.showMemoryHints &&
  prev.isDiceSpinning === next.isDiceSpinning &&
  prev.boardTheme === next.boardTheme &&
  prev.globalSettings === next.globalSettings &&
  prev.isAdmin === next.isAdmin &&
  (next.gameState?.gameType !== 'mahjong' || prev.timeLeft === next.timeLeft),
);
export default Board;
