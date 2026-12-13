import React, { useState, useEffect } from 'react';
import { Color, GameState } from '../../types';
import { 
  getChessValidMoves, 
  getChessBoardFromFen, 
  isKingInCheck, 
  isPawnPromotionMove,
  isChessGameOver,
  getChessWinner,
  getChessEndReason
} from './ChessLogic';
import { 
  playChessMoveSound, 
  playChessCaptureSound, 
  playChessCheckSound, 
  playChessCheckmateSound, 
  playDrawSound 
} from "../../services/audio";
import { motion, AnimatePresence } from 'motion/react';
import { Award, Sparkles, Flame, Crown, Clock } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { safeStorage } from '../../services/storage';
import { chessPresetPieceSrc, CHESS_PRESET_DEFAULT } from '../../store/chessPresets';
import { chessBoardPresetSrc, CHESS_BOARD_PRESET_DEFAULT } from '../../store/chessBoardPresets';

interface ChessProps {
  gameState: GameState;
  playingColor: Color | null;
  onChessMove?: (fromIndex: number, toIndex: number, promotionPiece?: 'q' | 'r' | 'b' | 'n') => void;
  canMove: boolean;
  timeLeft?: number;
}

// Chess piece SVGs come from the equipped preset via chessPresetPieceSrc
// (every set lives in public/chess/presets/<key>/<w|b><K|Q|R|B|N|P>.svg,
// including the free default Cburnett in presets/default/).

export function ChessBoardComponent({ gameState, playingColor, onChessMove, canMove, timeLeft }: ChessProps) {
  const { t } = useLanguage();
  const [selectedChessIndex, setSelectedChessIndex] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: number; to: number } | null>(null);

  // v1.3.9: chess piece preset — every set (including the free default
  // Cburnett) lives in public/chess/presets/<key>/.
  // The equipped preset lives in localStorage (set by the shop) and syncs
  // from the server profile on lobby boot, like the other skins
  // (same mechanism as ShogiBoard's shogiPieceSetSelected).
  // Chess pieces are never rotated (unlike shogi's gote pieces).
  const [piecePreset, setPiecePreset] = useState(() => safeStorage.getItem('chessPieceSetSelected') || CHESS_PRESET_DEFAULT);
  useEffect(() => {
    const syncPreset = () => setPiecePreset(safeStorage.getItem('chessPieceSetSelected') || CHESS_PRESET_DEFAULT);
    syncPreset();
    window.addEventListener('storage', syncPreset);
    window.addEventListener('chessPieceSetChanged', syncPreset);
    return () => {
      window.removeEventListener('storage', syncPreset);
      window.removeEventListener('chessPieceSetChanged', syncPreset);
    };
  }, []);

  // v1.4.16: chess board-image preset (lichess/lila art). Same
  // localStorage + event sync as the piece preset; 'default' keeps the
  // flat green/cream squares rendered in code.
  const [boardPreset, setBoardPreset] = useState(() => safeStorage.getItem('chessBoardPresetSelected') || CHESS_BOARD_PRESET_DEFAULT);
  useEffect(() => {
    const syncBoard = () => setBoardPreset(safeStorage.getItem('chessBoardPresetSelected') || CHESS_BOARD_PRESET_DEFAULT);
    syncBoard();
    window.addEventListener('storage', syncBoard);
    window.addEventListener('chessBoardPresetChanged', syncBoard);
    return () => {
      window.removeEventListener('storage', syncBoard);
      window.removeEventListener('chessBoardPresetChanged', syncBoard);
    };
  }, []);
  const boardImage = chessBoardPresetSrc(boardPreset);

  const fen = gameState.chessFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const chessBoard = getChessBoardFromFen(fen);
      
  const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);
  const bottomColor: Color = activeColors[0] || 'red'; // White
  const topColor: Color = activeColors[1] || 'blue'; // Black
      
  const myChessColor = playingColor === bottomColor ? 'white' : (playingColor === topColor ? 'black' : null);
  const isTurn = canMove && !gameState.winner && myChessColor !== null;
  const isBlackPlayer = myChessColor === 'black';

  // Check and game over states
  const checkStatus = isKingInCheck(fen);
  const isGameOver = isChessGameOver(fen);
  const winner = getChessWinner(fen);
  const endReason = getChessEndReason(fen);

  // v1.2.22: getChessEndReason returns English tokens (also written into
  // shared room state as winReason/drawReason) — map them for display.
  // Same tokens as MainGame's localizeDrawReason.
  const localizeEndReason = (reason: string | null): string => {
    switch (reason) {
      case 'Threefold Repetition': return t.game_drawReasonThreefold;
      case 'Insufficient Material': return t.game_drawReasonInsufficient;
      case '50-Move Rule': return t.game_drawReasonFiftyMove;
      case 'Stalemate': return t.game_chessStalemate;
      case 'Checkmate': return t.game_chessCheckmate;
      default: return reason || t.game_chessStalemate;
    }
  };

  const lastMove = gameState.chessLastMove;

  // Sound triggers on state changes
  useEffect(() => {
    if (checkStatus.inCheck && !isGameOver) {
      playChessCheckSound();
    } else if (isGameOver) {
      if (winner === 'draw') {
        playDrawSound();
      } else {
        playChessCheckmateSound();
      }
    }
  }, [fen, isGameOver, winner, checkStatus.inCheck]);

  const handleChessCellClick = (idx: number) => {
    if (!isTurn || !myChessColor || isGameOver) return;
    
    const piece = chessBoard[idx];
    if (selectedChessIndex === null) {
      if (piece && piece.startsWith(myChessColor)) {
        playChessMoveSound();
        setSelectedChessIndex(idx);
      }
    } else {
      if (selectedChessIndex === idx) {
        setSelectedChessIndex(null);
      } else {
        const validMoves = getChessValidMoves(selectedChessIndex, fen);
        if (validMoves.includes(idx)) {
          // Check for pawn promotion
          if (isPawnPromotionMove(fen, selectedChessIndex, idx)) {
            setPendingPromotion({ from: selectedChessIndex, to: idx });
            setSelectedChessIndex(null);
            return;
          }

          // Execute move
          const targetPiece = chessBoard[idx];
          if (targetPiece) {
            playChessCaptureSound();
          } else {
            playChessMoveSound();
          }

          if (onChessMove) {
            onChessMove(selectedChessIndex, idx, 'q');
          }
          setSelectedChessIndex(null);
        } else if (piece && piece.startsWith(myChessColor)) {
          playChessMoveSound();
          setSelectedChessIndex(idx);
        } else {
          setSelectedChessIndex(null);
        }
      }
    }
  };

  const handleSelectPromotion = (pieceType: 'q' | 'r' | 'b' | 'n') => {
    if (!pendingPromotion) return;
    playChessCaptureSound();
    if (onChessMove) {
      onChessMove(pendingPromotion.from, pendingPromotion.to, pieceType);
    }
    setPendingPromotion(null);
  };

  const selectedValidMoves = selectedChessIndex !== null ? getChessValidMoves(selectedChessIndex, fen) : [];
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  return (
    <div className="w-full h-full max-w-[620px] aspect-square mx-auto relative select-none flex flex-col justify-center items-center p-1 sm:p-2 font-sans">
      
      {/* CHESS BOARD WRAPPER */}
      <div className="w-full aspect-square relative rounded-2xl overflow-hidden border-[4px] border-amber-950/90 shadow-[0_20px_50px_rgba(0,0,0,0.9)] bg-[#2a1708]">
        
        {/* CHECK & CHECKMATE ALERT BANNER */}
        <AnimatePresence>
          {checkStatus.inCheck && !isGameOver && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-40 bg-gradient-to-r from-red-600 to-rose-600 text-white font-black text-xs uppercase tracking-widest px-4 py-1.5 rounded-full shadow-[0_0_20px_rgba(239,68,68,0.9)] border border-white/40 flex items-center gap-1.5 animate-pulse pointer-events-none"
            >
              <Flame className="w-4 h-4 text-amber-300" />
              <span>{t.game_chessCheck}</span>
            </motion.div>
          )}

          {isGameOver && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center"
            >
              {winner === 'draw' ? (
                <>
                  <Award className="w-14 h-14 text-cyan-400 mb-2 animate-bounce" />
                  <h3 className="text-2xl font-black text-white uppercase tracking-wider font-display">
                    {t.game_chessDraw}
                  </h3>
                  <p className="text-xs text-slate-300 font-bold uppercase tracking-widest mt-1">
                    {localizeEndReason(endReason)}
                  </p>
                </>
              ) : (
                <>
                  <Crown className="w-16 h-16 text-yellow-400 mb-2 animate-bounce drop-shadow-[0_0_20px_rgba(250,204,21,0.8)]" />
                  <h3 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-500 uppercase tracking-widest font-display">
                    {t.game_chessCheckmate}
                  </h3>
                  <p className="text-sm text-slate-200 font-black uppercase tracking-wider mt-1">
                    {winner === 'w' ? t.game_chessWhiteVictorious : t.game_chessBlackVictorious}
                  </p>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* 64 CHESS CELLS */}
        <div
          className="grid grid-cols-8 grid-rows-8 w-full h-full"
          style={{
            transform: isBlackPlayer ? 'rotate(180deg)' : undefined,
            // v1.4.16: board image sits on the grid itself so it rotates
            // with the cells for the black player; cells go transparent.
            ...(boardImage ? {
              backgroundImage: `url(${boardImage})`,
              backgroundSize: '100% 100%',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            } : {}),
          }}
        >
          {chessBoard.map((piece, idx) => {
            const row = Math.floor(idx / 8);
            const col = idx % 8;
            const isLight = (row + col) % 2 === 0;
            const isSelected = selectedChessIndex === idx;
            const isValidMove = selectedValidMoves.includes(idx);
            const isLastMove = lastMove && (lastMove.from === idx || lastMove.to === idx);
            const isKingCheckSquare = checkStatus.inCheck && checkStatus.kingIndex === idx;
            const hasEnemyPiece = piece && !piece.startsWith(myChessColor || '');
            const isWhitePiece = piece?.startsWith('white');

            const pieceSymbol = piece ? chessPresetPieceSrc(piecePreset, piece) : null;

            return (
              <div
                key={`chess-sq-${idx}`}
                onClick={() => handleChessCellClick(idx)}
                className={`w-full h-full flex items-center justify-center relative cursor-pointer select-none transition-colors duration-150 ${
                  boardImage ? 'bg-transparent' : (isLight ? 'bg-[#EEEED2]' : 'bg-[#769656]')
                } ${
                  isSelected ? `${boardImage ? 'bg-[#F7EC74]/70' : 'bg-[#F7EC74]'} ring-4 ring-yellow-400/90 z-20` : ''
                } ${
                  isLastMove && !isSelected ? (boardImage ? 'bg-[#CED767]/55' : 'bg-[#CED767]/80') : ''
                } ${
                  isKingCheckSquare ? `${boardImage ? 'bg-rose-600/70' : 'bg-rose-600/80'} shadow-[inset_0_0_20px_rgba(225,29,72,1)] animate-pulse z-20` : ''
                }`}
              >
                {/* RANK & FILE LABELS */}
                {col === 0 && (
                  <span
                    className={`absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-mono font-black ${
                      isLight ? 'text-[#769656]' : 'text-[#EEEED2]'
                    }`}
                    style={{ transform: isBlackPlayer ? 'rotate(180deg)' : undefined, textShadow: boardImage ? '0 0 3px rgba(0,0,0,0.7), 0 0 3px rgba(255,255,255,0.45)' : undefined }}
                  >
                    {8 - row}
                  </span>
                )}
                {row === 7 && (
                  <span
                    className={`absolute bottom-0.5 right-1 text-[8px] sm:text-[9px] font-mono font-black ${
                      isLight ? 'text-[#769656]' : 'text-[#EEEED2]'
                    }`}
                    style={{ transform: isBlackPlayer ? 'rotate(180deg)' : undefined, textShadow: boardImage ? '0 0 3px rgba(0,0,0,0.7), 0 0 3px rgba(255,255,255,0.45)' : undefined }}
                  >
                    {files[col]}
                  </span>
                )}

                {/* VALID MOVE TARGET OVERLAYS */}
                {isValidMove && !hasEnemyPiece && (
                  <div className="absolute w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-slate-900/30 ring-2 ring-slate-900/40 z-10 pointer-events-none" />
                )}
                {isValidMove && hasEnemyPiece && (
                  <div className="absolute inset-1 rounded-full border-[3.5px] border-rose-500/80 bg-rose-500/20 z-10 pointer-events-none animate-pulse" />
                )}

                {/* CHESS PIECE SVG */}
                {pieceSymbol && (
                  <img
                    src={pieceSymbol}
                    alt={piece ?? t.game_chessPiece}
                    draggable={false}
                    className={`w-[85%] h-[85%] object-contain select-none relative z-10 transition-transform duration-200 ${
                      isSelected ? 'scale-115 -translate-y-1' : 'hover:scale-105'
                    } ${
                      isWhitePiece
                        ? 'drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]'
                        : 'drop-shadow-[0_1px_3px_rgba(255,255,255,0.4)]'
                    }`}
                    style={{
                      transform: isBlackPlayer ? 'rotate(180deg)' : undefined,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* PAWN PROMOTION MODAL */}
        <AnimatePresence>
          {pendingPromotion && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-4"
            >
              <div className="bg-slate-900 border border-amber-500/40 rounded-3xl p-5 shadow-2xl text-center space-y-4 max-w-xs w-full">
                <h4 className="text-sm font-black uppercase tracking-wider text-amber-400 flex items-center justify-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> {t.game_chessPromotePawn}
                </h4>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { type: 'q', label: t.game_chessQueen },
                    { type: 'r', label: t.game_chessRook },
                    { type: 'b', label: t.game_chessBishop },
                    { type: 'n', label: t.game_chessKnight },
                  ].map((p) => {
                    const symKey = `${myChessColor}_${p.type}`;
                    const sym = chessPresetPieceSrc(piecePreset, symKey);
                    return (
                      <button
                        key={p.type}
                        onClick={() => handleSelectPromotion(p.type as any)}
                        className="p-3 bg-slate-950 hover:bg-amber-500/20 border border-slate-800 hover:border-amber-500/50 rounded-2xl transition flex flex-col items-center gap-1 cursor-pointer active:scale-95 shadow-md"
                      >
                        <img
                          src={sym}
                          alt={p.label}
                          draggable={false}
                          className="w-9 h-9 object-contain"
                        />
                        <span className="text-[9px] font-black uppercase text-slate-300">{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </div>
  );
}

export default ChessBoardComponent;
