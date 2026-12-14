import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Color } from '../../types';
import { playGomokuMoveSound } from "../../services/audio";
import { Compass, BrickWall } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { themedSkinTokens } from '../../store/boardThemes';

interface QuoridorProps {
  gameState: GameState;
  myColor: Color | null;
  onQuoridorMove?: (action: { type: 'move' | 'wall'; position: number; wallDir?: 'h' | 'v'; wallX?: number; wallY?: number }) => void;
  actionMode?: 'move' | 'wall_h' | 'wall_v';
  setActionMode?: (mode: 'move' | 'wall_h' | 'wall_v') => void;
  boardTheme?: string;
}

export default function QuoridorBoard({ gameState, myColor, onQuoridorMove, actionMode: propActionMode, setActionMode: propSetActionMode, boardTheme }: QuoridorProps) {
  const skin = themedSkinTokens(boardTheme);
  const { t } = useLanguage();
  // Pawns representation: position is 0 to 80 (9x9 grid, row = floor(pos/9), col = pos%9)
  const pawns = gameState.quoridorPawns || { red: 76, blue: 4, green: 36, yellow: 44 };
  const walls = gameState.quoridorWalls || [];
  const wallsLeft = gameState.quoridorWallsLeft || { red: 10, green: 10, yellow: 10, blue: 10 };
  const isTurn = (gameState.isOffline || gameState.turn === myColor) && !gameState.winner && gameState.status === 'playing';

  const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c as Color] !== null);
  const isTwoPlayer = activeColors.length === 2;

  // Toggle mode: 'move' (default) or 'wall_h' (horizontal wall) or 'wall_v' (vertical wall)
  const [localActionMode, setLocalActionMode] = useState<'move' | 'wall_h' | 'wall_v'>('move');
  const actionMode = propActionMode !== undefined ? propActionMode : localActionMode;
  const setActionMode = propSetActionMode !== undefined ? propSetActionMode : setLocalActionMode;

  // Find pawn position for a given color
  const getPawnPos = (c: Color): number => pawns[c] ?? -1;

  // Render player colors
  const playerColors = ['red', 'green', 'yellow', 'blue'] as Color[];

  // Helper to check if a specific wall blocks movement between tile A and tile B (adjacent indices)
  const isPathBlockedByWall = (idxA: number, idxB: number, customWalls = walls): boolean => {
    const rA = Math.floor(idxA / 9);
    const cA = idxA % 9;
    const rB = Math.floor(idxB / 9);
    const cB = idxB % 9;

    const minR = Math.min(rA, rB);
    const minC = Math.min(cA, cB);

    // If movement is horizontal (same row, adjacent columns)
    if (rA === rB && Math.abs(cA - cB) === 1) {
      // Check for vertical walls blocking this column boundary
      // A vertical wall at column gap C and row gap R blocks transition between (R, C) and (R, C+1)
      // and (R+1, C) and (R+1, C+1).
      return customWalls.some(w => w.dir === 'v' && w.x === minC && (w.y === rA || w.y === rA - 1));
    }

    // If movement is vertical (same column, adjacent rows)
    if (cA === cB && Math.abs(rA - rB) === 1) {
      // Check for horizontal walls blocking this row boundary
      // A horizontal wall at row gap R and column gap C blocks transition between (R, C) and (R+1, C)
      // and (R, C+1) and (R+1, C+1).
      return customWalls.some(w => w.dir === 'h' && w.y === minR && (w.x === cA || w.x === cA - 1));
    }

    return false;
  };

  // BFS pathfinder to ensure the "No Trapping" rule is respected
  const hasPathToGoal = (startPos: number, color: Color, customWalls: typeof walls): boolean => {
    const visited = new Set<number>();
    const queue: number[] = [startPos];
    visited.add(startPos);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const r = Math.floor(curr / 9);
      const c = curr % 9;

      // Check if goal row/column is reached
      if (isTwoPlayer) {
        if (color === activeColors[0] && r === 0) return true;
        if (color === activeColors[1] && r === 8) return true;
      } else {
        if (color === 'red' && r === 0) return true;
        if (color === 'yellow' && r === 8) return true;
        if (color === 'green' && c === 8) return true;
        if (color === 'blue' && c === 0) return true;
      }

      // Neighbors
      const neighbors = [
        { r: r - 1, c, idx: (r - 1) * 9 + c }, // Up
        { r: r + 1, c, idx: (r + 1) * 9 + c }, // Down
        { r, c: c - 1, idx: r * 9 + (c - 1) }, // Left
        { r, c: c + 1, idx: r * 9 + (c + 1) }  // Right
      ];

      for (const n of neighbors) {
        if (n.r >= 0 && n.r < 9 && n.c >= 0 && n.c < 9) {
          if (!visited.has(n.idx)) {
            if (!isPathBlockedByWall(curr, n.idx, customWalls)) {
              visited.add(n.idx);
              queue.push(n.idx);
            }
          }
        }
      }
    }

    return false;
  };

  const wouldWallTrapAnyPlayer = (x: number, y: number, dir: 'h' | 'v'): boolean => {
    // Construct candidate walls list including the temporary new wall
    const candidateWalls = [...walls, { x, y, dir, color: 'red' as Color }];

    for (const col of playerColors) {
      if (gameState.players[col]) {
        const startPos = getPawnPos(col);
        if (startPos !== -1) {
          if (!hasPathToGoal(startPos, col, candidateWalls)) {
            return true; // Someone is trapped!
          }
        }
      }
    }
    return false;
  };

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Get valid pawn moves for current player's pawn pos
  const getValidMoves = (pos: number): number[] => {
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    const candidates: number[] = [];

    // Neighbors
    const neighbors = [
      { r: r - 1, c, idx: (r - 1) * 9 + c }, // Up
      { r: r + 1, c, idx: (r + 1) * 9 + c }, // Down
      { r, c: c - 1, idx: r * 9 + (c - 1) }, // Left
      { r, c: c + 1, idx: r * 9 + (c + 1) }  // Right
    ];

    for (const n of neighbors) {
      if (n.r >= 0 && n.r < 9 && n.c >= 0 && n.c < 9) {
        // Check wall block
        if (!isPathBlockedByWall(pos, n.idx)) {
          // Check if occupied by another pawn (Quoridor jump rule)
          const isOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === n.idx);
          if (isOccupied) {
            // Calculate jump position in same direction
            const dr = n.r - r;
            const dc = n.c - c;
            const jr = n.r + dr;
            const jc = n.c + dc;
            const jIdx = jr * 9 + jc;
            
            // Check straight jump blockages
            const isStraightBlocked = jr < 0 || jr >= 9 || jc < 0 || jc >= 9 || isPathBlockedByWall(n.idx, jIdx);
            const isStraightOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === jIdx);
            
            if (!isStraightBlocked && !isStraightOccupied) {
              candidates.push(jIdx);
            } else {
              // Diagonal jump options: left/right of the opponent's tile relative to movement direction
              if (dr === 0) {
                // Moving horizontally, side moves are vertical
                const upR = n.r - 1;
                const upIdx = upR * 9 + n.c;
                const isUpOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === upIdx);
                if (upR >= 0 && !isPathBlockedByWall(n.idx, upIdx) && !isUpOccupied) {
                  candidates.push(upIdx);
                }
                const downR = n.r + 1;
                const downIdx = downR * 9 + n.c;
                const isDownOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === downIdx);
                if (downR < 9 && !isPathBlockedByWall(n.idx, downIdx) && !isDownOccupied) {
                  candidates.push(downIdx);
                }
              } else {
                // Moving vertically, side moves are horizontal
                const leftC = n.c - 1;
                const leftIdx = n.r * 9 + leftC;
                const isLeftOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === leftIdx);
                if (leftC >= 0 && !isPathBlockedByWall(n.idx, leftIdx) && !isLeftOccupied) {
                  candidates.push(leftIdx);
                }
                const rightC = n.c + 1;
                const rightIdx = n.r * 9 + rightC;
                const isRightOccupied = playerColors.some(col => gameState.players[col] && getPawnPos(col) === rightIdx);
                if (rightC < 9 && !isPathBlockedByWall(n.idx, rightIdx) && !isRightOccupied) {
                  candidates.push(rightIdx);
                }
              }
            }
          } else {
            candidates.push(n.idx);
          }
        }
      }
    }

    return candidates;
  };

  const activeColor = gameState.isOffline ? gameState.turn : myColor;
  const myPawnPos = activeColor ? getPawnPos(activeColor) : -1;
  const validMoves = myPawnPos !== -1 && isTurn ? getValidMoves(myPawnPos) : [];

  const handleTileClick = (idx: number) => {
    if (!isTurn || actionMode !== 'move') return;
    if (validMoves.includes(idx)) {
      playGomokuMoveSound();
      onQuoridorMove?.({ type: 'move', position: idx });
    }
  };

  const handleWallClick = (x: number, y: number, dir: 'h' | 'v') => {
    if (!isTurn || actionMode === 'move') return;
    const activeColor = gameState.isOffline ? gameState.turn : myColor;
    if (!activeColor) return;
    if ((wallsLeft[activeColor] ?? 0) <= 0) return;

    // Check if slot is occupied
    // A wall at (x, y) dir blocks. Overlaps are forbidden.
    const isOccupied = walls.some(w => {
      if (w.x === x && w.y === y) return true; // Exact match
      if (dir === 'h') {
        if (w.dir === 'h' && Math.abs(w.x - x) < 2 && w.y === y) return true; // Overlap horizontal
        if (w.dir === 'v' && w.x === x && w.y === y) return true; // Cross overlap
      } else {
        if (w.dir === 'v' && Math.abs(w.y - y) < 2 && w.x === x) return true; // Overlap vertical
        if (w.dir === 'h' && w.y === y && w.x === x) return true; // Cross overlap
      }
      return false;
    });

    if (isOccupied) return;

    // "No Trapping" rule: a placed wall must not completely trap any player on the board
    if (wouldWallTrapAnyPlayer(x, y, dir)) {
      setErrorMsg(t.game_quoridorNoTrapping);
      const trapTimer = setTimeout(() => setErrorMsg(null), 3500);
      return () => clearTimeout(trapTimer);
    }

    playGomokuMoveSound();
    onQuoridorMove?.({ type: 'wall', position: -1, wallDir: dir, wallX: x, wallY: y });
  };

  const localPerspectiveColor = gameState.isOffline ? gameState.turn : myColor;
  let quoridorBoardRotation = 0;

  if (isTwoPlayer) {
    if (localPerspectiveColor === activeColors[1]) {
      quoridorBoardRotation = 180;
    } else {
      quoridorBoardRotation = 0;
    }
  } else {
    if (localPerspectiveColor === 'yellow') {
      quoridorBoardRotation = 180;
    } else if (localPerspectiveColor === 'green') {
      quoridorBoardRotation = 270;
    } else if (localPerspectiveColor === 'blue') {
      quoridorBoardRotation = 90;
    }
  }

  return (
    <div
      className={`w-full h-full relative flex flex-col items-center justify-center p-2 sm:p-4 rounded-3xl border shadow-2xl overflow-hidden backdrop-blur-sm select-none ${skin ? '' : 'bg-slate-900/60 border-slate-800/80'}`}
      style={skin ? {
        backgroundColor: skin.surface, borderColor: skin.border,
        '--skin-surface': skin.surface, '--skin-alt': skin.surfaceAlt, '--skin-hover': skin.surfaceHover,
        '--skin-border': skin.border, '--skin-accent': skin.accent, '--skin-muted': skin.textMuted,
      } as React.CSSProperties : undefined}
    >
      
      {/* Error notification banner for "No Trapping" violation */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="absolute top-4 left-4 right-4 bg-rose-950/95 border-2 border-rose-500/80 text-rose-200 text-xs sm:text-sm font-bold p-3 rounded-2xl flex items-center gap-2 shadow-2xl z-50 text-center justify-center backdrop-blur-md"
          >
            <BrickWall className="w-4 h-4 text-rose-300 shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Board Layout Outer */}
      <div className={`relative w-full max-w-md aspect-square rounded-2xl border-4 shadow-xl p-3 flex items-center justify-center select-none overflow-hidden ${skin ? 'bg-[var(--skin-alt)] border-[var(--skin-border)]' : 'bg-[#110d21] border-[#3e3465]'}`}>
        
        {/* Underlay glow */}
        {!skin && <div className="absolute inset-0 bg-gradient-to-tr from-indigo-950/20 via-slate-950/50 to-slate-900/10 pointer-events-none" />}

        {/* Dynamic Goal Target Lines & Indicators */}
        {(() => {
          const getLineClasses = (color: Color, position: 'top' | 'bottom' | 'left' | 'right') => {
            const base = position === 'top' || position === 'bottom'
              ? `absolute ${position}-1 left-3 right-3 h-1 bg-gradient-to-r rounded-full z-20 pointer-events-none animate-pulse`
              : `absolute ${position}-1 top-3 bottom-3 w-1 bg-gradient-to-b rounded-full z-20 pointer-events-none animate-pulse`;
            
            if (color === 'red') return `${base} from-transparent via-rose-500 to-transparent shadow-[0_0_12px_rgba(244,63,94,0.8)]`;
            if (color === 'blue') return `${base} from-transparent via-blue-500 to-transparent shadow-[0_0_12px_rgba(59,130,246,0.8)]`;
            if (color === 'green') return `${base} from-transparent via-emerald-500 to-transparent shadow-[0_0_12px_rgba(16,185,129,0.8)]`;
            if (color === 'yellow') return `${base} from-transparent via-amber-400 to-transparent shadow-[0_0_12px_rgba(245,158,11,0.8)]`;
            return base;
          };

          if (isTwoPlayer) {
            return (
              <>
                <div className={getLineClasses(activeColors[0], 'top')} />
                <div className={getLineClasses(activeColors[1], 'bottom')} />
              </>
            );
          }

          return (
            <>
              {gameState.players.red && <div className={getLineClasses('red', 'top')} />}
              {gameState.players.yellow && <div className={getLineClasses('yellow', 'bottom')} />}
              {gameState.players.green && <div className={getLineClasses('green', 'right')} />}
              {gameState.players.blue && <div className={getLineClasses('blue', 'left')} />}
            </>
          );
        })()}

        {/* 9x9 Grid of Tiles & Wall Gaps */}
        <div 
          className="w-full h-full relative grid gap-1.5 z-10"
          style={{
            gridTemplateColumns: 'repeat(9, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(9, minmax(0, 1fr))',
            transform: quoridorBoardRotation ? `rotate(${quoridorBoardRotation}deg)` : undefined,
          }}
        >
          {Array(81).fill(null).map((_, idx) => {
            const r = Math.floor(idx / 9);
            const c = idx % 9;
            
            // Check which pawn is on this tile
            const pawnColor = playerColors.find(col => gameState.players[col] && getPawnPos(col) === idx);
            const isClickable = isTurn && actionMode === 'move' && validMoves.includes(idx);

            return (
              <button
                key={`tile-${idx}`}
                type="button"
                onClick={() => handleTileClick(idx)}
                disabled={!isClickable}
                className={`w-full h-full rounded-md sm:rounded-lg relative flex items-center justify-center transition-all ${
                  isClickable
                    ? (skin
                        ? 'bg-[color-mix(in_srgb,var(--skin-accent)_18%,transparent)] border-2 border-dashed border-[var(--skin-accent)] hover:bg-[var(--skin-hover)] cursor-pointer active:scale-95 z-20'
                        : 'bg-indigo-950/50 border-2 border-dashed border-indigo-500/80 hover:bg-indigo-900/60 hover:border-indigo-400 cursor-pointer active:scale-95 z-20 shadow-[0_0_12px_rgba(99,102,241,0.2)]')
                    : (skin
                        ? 'bg-[var(--skin-surface)] border border-[var(--skin-border)]'
                        : 'bg-slate-900/80 border border-slate-800')
                }`}
              >
                {/* Visual coordinate guide (subtle star at absolute center 4,4) */}
                {!pawnColor && r === 4 && c === 4 && (
                  <Compass className={`w-4 h-4 ${skin ? 'text-[var(--skin-muted)] opacity-40' : 'text-slate-800/40'}`} />
                )}

                {/* Render active pawn token */}
                <AnimatePresence>
                  {pawnColor && (
                    <motion.div
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      style={{ transform: quoridorBoardRotation ? `rotate(-${quoridorBoardRotation}deg)` : undefined }}
                      className={`w-[75%] h-[75%] rounded-full shadow-lg border-2 border-white/20 relative flex items-center justify-center ${
                        pawnColor === 'red' ? 'bg-gradient-to-br from-rose-400 via-rose-500 to-rose-600' :
                        pawnColor === 'green' ? 'bg-gradient-to-br from-emerald-400 via-emerald-500 to-emerald-600' :
                        pawnColor === 'yellow' ? 'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-slate-950' :
                        'bg-gradient-to-br from-blue-400 via-blue-500 to-blue-600'
                      }`}
                    >
                      {/* Gloss shine */}
                      <div className="absolute top-[10%] left-[15%] w-[30%] h-[15%] rounded-full bg-white/20 blur-[0.5px]" />
                      
                      {/* Mini pawn hat design */}
                      <span className="w-2.5 h-2.5 rounded-full bg-white/40 shadow-sm" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </button>
            );
          })}

          {/* WALL INTERACTIVE GAP OVERLAYS */}
          {/* We lay down wall-clicking buttons on top of gaps */}
          {isTurn && actionMode !== 'move' && (
            <div className="absolute inset-0 pointer-events-none z-30">
              {/* Horizontal wall placement slots: 8 cols, 8 rows */}
              {actionMode === 'wall_h' && Array(64).fill(null).map((_, i) => {
                const wx = i % 8;
                const wy = Math.floor(i / 8);
                
                // Position calculations relative to grid dimensions
                const left = `${(wx / 9) * 100}%`;
                const top = `${((wy + 1) / 9) * 100 - 1.25}%`;
                const width = `${(2 / 9) * 100 - 1}%`;

                return (
                  <button
                    key={`wall-slot-h-${i}`}
                    type="button"
                    onClick={() => handleWallClick(wx, wy, 'h')}
                    className={`absolute h-3 border-t border-b border-dashed hover:border-solid transition-all cursor-pointer pointer-events-auto rounded-full shadow-inner ${skin
                      ? 'bg-[color-mix(in_srgb,var(--skin-accent)_12%,transparent)] border-[var(--skin-accent)] hover:bg-[var(--skin-accent)]'
                      : 'bg-indigo-500/10 border-indigo-400/30 hover:bg-indigo-500/80 hover:border-indigo-300'}`}
                    style={{ left, top, width }}
                  />
                );
              })}

              {/* Vertical wall placement slots: 8 cols, 8 rows */}
              {actionMode === 'wall_v' && Array(64).fill(null).map((_, i) => {
                const wx = i % 8;
                const wy = Math.floor(i / 8);
                
                // Position calculations relative to grid dimensions
                const left = `${((wx + 1) / 9) * 100 - 1.25}%`;
                const top = `${(wy / 9) * 100}%`;
                const height = `${(2 / 9) * 100 - 1}%`;

                return (
                  <button
                    key={`wall-slot-v-${i}`}
                    type="button"
                    onClick={() => handleWallClick(wx, wy, 'v')}
                    className={`absolute w-3 border-l border-r border-dashed hover:border-solid transition-all cursor-pointer pointer-events-auto rounded-full shadow-inner ${skin
                      ? 'bg-[color-mix(in_srgb,var(--skin-accent)_12%,transparent)] border-[var(--skin-accent)] hover:bg-[var(--skin-accent)]'
                      : 'bg-indigo-500/10 border-indigo-400/30 hover:bg-indigo-500/80 hover:border-indigo-300'}`}
                    style={{ left, top, height }}
                  />
                );
              })}
            </div>
          )}

          {/* RENDER PLACED WALL SEGMENTS */}
          <div className="absolute inset-0 pointer-events-none z-20">
            {walls.map((w, idx) => {
              const left = w.dir === 'h' 
                ? `${(w.x / 9) * 100}%` 
                : `${((w.x + 1) / 9) * 100 - 1.5}%`;
              const top = w.dir === 'h' 
                ? `${((w.y + 1) / 9) * 100 - 1.5}%` 
                : `${(w.y / 9) * 100}%`;
              const width = w.dir === 'h' 
                ? `${(2 / 9) * 100 - 1}%` 
                : '10px';
              const height = w.dir === 'h' 
                ? '10px' 
                : `${(2 / 9) * 100 - 1}%`;

              return (
                <motion.div
                  key={`placed-wall-${idx}`}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className={`absolute rounded-full shadow-md border border-white/10 ${
                    w.color === 'red' ? 'bg-gradient-to-r from-rose-500 to-rose-600 shadow-rose-500/25' :
                    w.color === 'green' ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 shadow-emerald-500/25' :
                    w.color === 'yellow' ? 'bg-gradient-to-r from-amber-400 to-amber-500 shadow-amber-400/25' :
                    'bg-gradient-to-r from-blue-500 to-blue-600 shadow-blue-500/25'
                  }`}
                  style={{ left, top, width, height }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
