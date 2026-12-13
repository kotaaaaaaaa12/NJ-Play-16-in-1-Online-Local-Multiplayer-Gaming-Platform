import React, { useState, useEffect } from 'react';
import { safeStorage } from '../../services/storage';
import {
  SHOGI_PRESET_DEFAULT,
  shogiPresetPieceSrc,
} from '../../store/shogiPresets';
import {
  SHOGI_BOARD_PRESET_DEFAULT,
  shogiBoardPresetByKey,
  shogiBoardPresetSrc,
} from '../../store/shogiBoardPresets';
import { Color, GameState } from '../../types';
import {
  SHOGI_INITIAL_SFEN,
  getShogiValidMoves,
  getShogiValidDrops,
  getShogiBoardFromSfen,
  getShogiHandsFromSfen,
  isShogiKingInCheck,
  isShogiGameOver,
  getShogiWinner,
  getShogiEndReason,
  getShogiTurnColor,
  canShogiPromote,
  mustShogiPromote,
  shogiIndexToUsi,
  type ShogiMovePayload,
  type ShogiDropKind,
  type ShogiHandCounts,
} from './ShogiLogic';
import {
  playChessMoveSound,
  playChessCaptureSound,
  playChessCheckSound,
  playChessCheckmateSound,
  playDrawSound,
} from "../../services/audio";
import { motion, AnimatePresence } from 'motion/react';
import { Award, Sparkles, Flame, Crown } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

interface ShogiProps {
  gameState: GameState;
  playingColor: Color | null;
  onShogiMove?: (move: ShogiMovePayload) => void;
  canMove: boolean;
  timeLeft?: number;
}

// Piece art lives in public/shogi/presets/<key>/ (v1.3.6; the 'default'
// Classic Wood set is presets/default/, same 0*/1* layout as the lishogi
// sets). shogiPresetPieceSrc resolves every preset the same way.
// Unpromoted kind -> promoted kind (for the promotion prompt).
const SHOGI_PROMOTED_KIND: Record<string, string> = {
  FU: 'TO', KY: 'NY', KE: 'NK', GI: 'NG', KA: 'UM', HI: 'RY',
};

function pieceImage(piece: string, preset: string): { src: string; isGote: boolean } {
  const [side, kind] = piece.split('_');
  const isGote = side === 'gote';
  // v1.3.6: every preset resolves through shogiPresetPieceSrc (no fallback —
  // the function falls back to 'default' itself for unknown keys).
  return { src: shogiPresetPieceSrc(preset, kind, isGote), isGote };
}

// Hand display order: Rook, Bishop, Gold, Silver, Knight, Lance, Pawn.
const HAND_ORDER: { kind: ShogiDropKind; kanji: string }[] = [
  { kind: 'R', kanji: '飛' },
  { kind: 'B', kanji: '角' },
  { kind: 'G', kanji: '金' },
  { kind: 'S', kanji: '銀' },
  { kind: 'N', kanji: '桂' },
  { kind: 'L', kanji: '香' },
  { kind: 'P', kanji: '歩' },
];

const RANK_KANJI = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HAND_KIND_TO_RAW: Record<ShogiDropKind, keyof ShogiHandCounts> = {
  R: 'HI', B: 'KA', G: 'KI', S: 'GI', N: 'KE', L: 'KY', P: 'FU',
};

export function ShogiBoardComponent({ gameState, playingColor, onShogiMove, canMove, timeLeft }: ShogiProps) {
  const { t } = useLanguage();
  const [selectedShogiIndex, setSelectedShogiIndex] = useState<number | null>(null);
  const [selectedHandKind, setSelectedHandKind] = useState<ShogiDropKind | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: number; to: number } | null>(null);

  // v1.3.5: shogi piece preset — 'default' is the code-generated set, now
  // in public/shogi/presets/default/ like every other set (v1.3.6).
  // The equipped preset lives in localStorage (set by the shop) and syncs
  // from the server profile on lobby boot, like the other skins.
  const [piecePreset, setPiecePreset] = useState(() => safeStorage.getItem('shogiPieceSetSelected') || SHOGI_PRESET_DEFAULT);
  useEffect(() => {
    const syncPreset = () => setPiecePreset(safeStorage.getItem('shogiPieceSetSelected') || SHOGI_PRESET_DEFAULT);
    syncPreset();
    window.addEventListener('storage', syncPreset);
    window.addEventListener('shogiPieceSetChanged', syncPreset);
    return () => {
      window.removeEventListener('storage', syncPreset);
      window.removeEventListener('shogiPieceSetChanged', syncPreset);
    };
  }, []);

  // v1.4.16: shogi board preset (lishogi board art / colour boards).
  // Same localStorage + event sync as the piece preset; 'default' keeps
  // the code-rendered wood board.
  const [boardPreset, setBoardPreset] = useState(() => safeStorage.getItem('shogiBoardPresetSelected') || SHOGI_BOARD_PRESET_DEFAULT);
  useEffect(() => {
    const syncBoard = () => setBoardPreset(safeStorage.getItem('shogiBoardPresetSelected') || SHOGI_BOARD_PRESET_DEFAULT);
    syncBoard();
    window.addEventListener('storage', syncBoard);
    window.addEventListener('shogiBoardPresetChanged', syncBoard);
    return () => {
      window.removeEventListener('storage', syncBoard);
      window.removeEventListener('shogiBoardPresetChanged', syncBoard);
    };
  }, []);
  const boardPresetInfo = shogiBoardPresetByKey(boardPreset);
  const boardImage = shogiBoardPresetSrc(boardPreset);
  const isDefaultBoard = boardPresetInfo.key === SHOGI_BOARD_PRESET_DEFAULT;

  // GameState gains `shogiSfen` from the server side; fall back to the start position.
  const sfen =
    gameState.shogiSfen || SHOGI_INITIAL_SFEN;
  const shogiBoard = getShogiBoardFromSfen(sfen);
  const hands = getShogiHandsFromSfen(sfen);

  const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c] !== null);
  const bottomColor: Color = activeColors[0] || 'red'; // Sente (first player)
  const topColor: Color = activeColors[1] || 'blue'; // Gote (second player)

  const myShogiSide = playingColor === bottomColor ? 'sente' : (playingColor === topColor ? 'gote' : null);
  const turnColor = getShogiTurnColor(sfen);
  const isMyTurn =
    myShogiSide !== null &&
    ((turnColor === 'b' && myShogiSide === 'sente') || (turnColor === 'w' && myShogiSide === 'gote'));
  const isTurn = canMove && !gameState.winner && myShogiSide !== null && isMyTurn;
  const isGotePlayer = myShogiSide === 'gote';

  // Check and game over states
  const checkStatus = isShogiKingInCheck(sfen);
  const isGameOver = isShogiGameOver(sfen);
  const winner = getShogiWinner(sfen);
  const endReason = getShogiEndReason(sfen);

  // Optional last-move highlight (server may send USI squares).
  const lastMove = gameState.shogiLastMove;
  const lastMoveIndices = lastMove
    ? [lastMove.from, lastMove.to].map((sq) => {
        if (!sq || sq.length < 2) return -1;
        const x = parseInt(sq[0], 10);
        const y = 'abcdefghi'.indexOf(sq[1]) + 1;
        if (Number.isNaN(x) || x < 1 || x > 9 || y < 1 || y > 9) return -1;
        return (y - 1) * 9 + (9 - x);
      })
    : [];

  // Sound triggers on state changes
  useEffect(() => {
    if (checkStatus.inCheck && !isGameOver) {
      playChessCheckSound();
    } else if (isGameOver) {
      if (endReason === 'Stalemate') {
        playDrawSound();
      } else {
        playChessCheckmateSound();
      }
    }
  }, [sfen, isGameOver, winner, checkStatus.inCheck, endReason]);

  const clearSelection = () => {
    setSelectedShogiIndex(null);
    setSelectedHandKind(null);
  };

  const sendBoardMove = (from: number, to: number, promote?: boolean) => {
    const targetPiece = shogiBoard[to];
    if (targetPiece) {
      playChessCaptureSound();
    } else {
      playChessMoveSound();
    }
    if (onShogiMove) {
      onShogiMove({ from: shogiIndexToUsi(from), to: shogiIndexToUsi(to), promote });
    }
    clearSelection();
  };

  const sendDrop = (kind: ShogiDropKind, to: number) => {
    playChessMoveSound();
    if (onShogiMove) {
      onShogiMove({ drop: kind, to: shogiIndexToUsi(to) });
    }
    clearSelection();
  };

  const handleShogiCellClick = (idx: number) => {
    if (!isTurn || !myShogiSide || isGameOver) return;

    const piece = shogiBoard[idx];
    const myPrefix = `${myShogiSide}_`;

    // A hand piece is armed: tap a highlighted square to drop it.
    if (selectedHandKind !== null) {
      const validDrops = getShogiValidDrops(selectedHandKind, sfen);
      if (validDrops.includes(idx)) {
        sendDrop(selectedHandKind, idx);
        return;
      }
      // Tapping one of my own board pieces switches to moving it.
      if (piece && piece.startsWith(myPrefix)) {
        playChessMoveSound();
        setSelectedHandKind(null);
        setSelectedShogiIndex(idx);
        return;
      }
      setSelectedHandKind(null);
      return;
    }

    if (selectedShogiIndex === null) {
      if (piece && piece.startsWith(myPrefix)) {
        playChessMoveSound();
        setSelectedShogiIndex(idx);
      }
    } else {
      if (selectedShogiIndex === idx) {
        setSelectedShogiIndex(null);
      } else {
        const validMoves = getShogiValidMoves(selectedShogiIndex, sfen);
        if (validMoves.includes(idx)) {
          // Promotion choice (only when promotion is optional, not forced).
          if (canShogiPromote(sfen, selectedShogiIndex, idx) && !mustShogiPromote(sfen, selectedShogiIndex, idx)) {
            setPendingPromotion({ from: selectedShogiIndex, to: idx });
            setSelectedShogiIndex(null);
            return;
          }
          const promote = mustShogiPromote(sfen, selectedShogiIndex, idx) ? true : undefined;
          sendBoardMove(selectedShogiIndex, idx, promote);
        } else if (piece && piece.startsWith(myPrefix)) {
          playChessMoveSound();
          setSelectedShogiIndex(idx);
        } else {
          setSelectedShogiIndex(null);
        }
      }
    }
  };

  const handleHandClick = (kind: ShogiDropKind, count: number) => {
    if (!isTurn || !myShogiSide || isGameOver) return;
    if (count <= 0) return;
    playChessMoveSound();
    if (selectedHandKind === kind) {
      setSelectedHandKind(null);
    } else {
      setSelectedShogiIndex(null);
      setSelectedHandKind(kind);
    }
  };

  const handleSelectPromotion = (promote: boolean) => {
    if (!pendingPromotion) return;
    playChessCaptureSound();
    if (onShogiMove) {
      onShogiMove({
        from: shogiIndexToUsi(pendingPromotion.from),
        to: shogiIndexToUsi(pendingPromotion.to),
        promote: promote ? true : undefined,
      });
    }
    setPendingPromotion(null);
  };

  const selectedValidMoves = selectedShogiIndex !== null ? getShogiValidMoves(selectedShogiIndex, sfen) : [];
  const selectedValidDrops = selectedHandKind !== null ? getShogiValidDrops(selectedHandKind, sfen) : [];
  const validTargets = selectedShogiIndex !== null ? selectedValidMoves : selectedValidDrops;

  // Hands: my hand at the bottom, opponent's at the top (spectators see gote on top, sente below).
  const myHand: ShogiHandCounts | null = myShogiSide ? hands[myShogiSide] : null;
  const oppSide = myShogiSide === 'sente' ? 'gote' : myShogiSide === 'gote' ? 'sente' : 'gote';
  const oppHand: ShogiHandCounts = hands[oppSide];
  const bottomHand: ShogiHandCounts = myHand ?? hands.sente;
  const bottomHandSide = myHand ? myShogiSide! : 'sente';
  const topHandSide = oppSide;

  const renderHand = (hand: ShogiHandCounts, side: 'sente' | 'gote', interactive: boolean) => {
    const isMyHand = interactive && myShogiSide === side;
    return (
      <div className="w-full flex items-center justify-center gap-1.5 sm:gap-2 py-1.5 px-1">
        <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-amber-200/70 shrink-0">
          {side === 'sente' ? t.shogi_sente : t.shogi_gote}
        </span>
        <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-slate-400 shrink-0">{t.shogi_handPieces}</span>
        <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-center">
          {HAND_ORDER.map(({ kind, kanji }) => {
            const count = hand[HAND_KIND_TO_RAW[kind]] || 0;
            const isSelected = isMyHand && selectedHandKind === kind;
            const hasPiece = count > 0;
            const rawKind = HAND_KIND_TO_RAW[kind];
            // v1.3.5: preset art per side; the default set uses the
            // code-generated files. Hand rotation: the default file always
            // points up, so the old rule rotates when exactly one of
            // (hand is gote) / (viewer is gote) holds. A preset's 1* file
            // already points down (gote-oriented), so for presets the hand
            // only needs rotating when the viewer is gote — the hands sit
            // outside the board grid, which the gote viewer sees rotated.
            const imgSrc = shogiPresetPieceSrc(piecePreset, rawKind, side === 'gote');
            const imgRotated = piecePreset === SHOGI_PRESET_DEFAULT
              ? (side === 'gote') !== isGotePlayer
              : isGotePlayer;
            return (
              <button
                key={`${side}-hand-${kind}`}
                onClick={() => isMyHand && handleHandClick(kind, count)}
                disabled={!isMyHand || !hasPiece}
                className={`relative w-8 h-9 sm:w-9 sm:h-10 flex items-center justify-center rounded-md transition-all duration-150 ${
                  isSelected
                    ? 'bg-amber-300/60 ring-2 ring-yellow-300 scale-110 shadow-[0_0_14px_rgba(250,204,21,0.7)]'
                    : hasPiece
                      ? isMyHand
                        ? 'bg-transparent hover:bg-amber-200/30 cursor-pointer active:scale-95'
                        : 'bg-transparent'
                      : 'bg-slate-800/60 border border-slate-700/60 cursor-default'
                }`}
                title={hasPiece ? `${kanji} × ${count}` : kanji}
              >
                {hasPiece ? (
                  <img
                    src={imgSrc}
                    alt={kanji}
                    draggable={false}
                    className="w-[92%] h-[92%] object-contain pointer-events-none"
                    style={{
                      filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.4))',
                      transform: imgRotated ? 'rotate(180deg)' : undefined,
                    }}
                  />
                ) : (
                  <span className="font-serif font-black leading-none text-lg sm:text-xl text-slate-600">
                    {kanji}
                  </span>
                )}
                {count > 1 && (
                  <span className="absolute -bottom-1 -right-1 min-w-[16px] h-4 px-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-black flex items-center justify-center shadow">
                    ×{count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full max-w-[620px] mx-auto relative select-none flex flex-col justify-center items-center p-1 sm:p-2 font-sans">

      {/* OPPONENT HAND */}
      <div className="w-full rounded-xl bg-slate-900/80 border border-slate-700/60 shadow-lg mb-1.5">
        {renderHand(oppHand, topHandSide, false)}
      </div>

      {/* SHOGI BOARD WRAPPER */}
      <div
        className="w-full aspect-square relative rounded-2xl overflow-hidden border-[4px] border-amber-950/90 shadow-[0_20px_50px_rgba(0,0,0,0.9)] bg-[#7c4a21]"
        style={!isDefaultBoard && !boardImage && boardPresetInfo.lineColor ? { backgroundColor: boardPresetInfo.lineColor } : undefined}
      >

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
              <span>{t.shogi_check}</span>
            </motion.div>
          )}

          {isGameOver && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center"
            >
              {endReason === 'Stalemate' ? (
                <>
                  <Award className="w-14 h-14 text-cyan-400 mb-2 animate-bounce" />
                  <h3 className="text-2xl font-black text-white uppercase tracking-wider font-display">
                    {t.shogi_stalemate}
                  </h3>
                  <p className="text-xs text-slate-300 font-bold uppercase tracking-widest mt-1">
                    {winner === 'b' ? t.shogi_senteWins : t.shogi_goteWins}
                  </p>
                </>
              ) : (
                <>
                  <Crown className="w-16 h-16 text-yellow-400 mb-2 animate-bounce drop-shadow-[0_0_20px_rgba(250,204,21,0.8)]" />
                  <h3 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-500 uppercase tracking-widest font-display">
                    {t.shogi_checkmate}
                  </h3>
                  <p className="text-sm text-slate-200 font-black uppercase tracking-wider mt-1">
                    {winner === 'b' ? t.shogi_senteWins : t.shogi_goteWins}
                  </p>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* 81 SHOGI CELLS */}
        <div
          className={`grid grid-cols-9 grid-rows-9 w-full h-full ${boardPresetInfo.checkered ? 'gap-0' : 'gap-px'}`}
          style={{
            transform: isGotePlayer ? 'rotate(180deg)' : undefined,
            // v1.4.16: board image sits on the grid itself so it rotates
            // with the cells for the gote player; cells go transparent
            // and draw their own grid lines (see cell boxShadow below).
            ...(boardImage ? {
              backgroundImage: `url(${boardImage})`,
              backgroundSize: '100% 100%',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            } : {}),
          }}
        >
          {shogiBoard.map((piece, idx) => {
            const row = Math.floor(idx / 9);
            const col = idx % 9;
            const isSelected = selectedShogiIndex === idx;
            const isValidTarget = validTargets.includes(idx);
            const isLastMove = lastMoveIndices.includes(idx);
            const isKingCheckSquare = checkStatus.inCheck && checkStatus.kingIndex === idx;
            const hasEnemyPiece = piece && !piece.startsWith(myShogiSide ? `${myShogiSide}_` : '___');
            const info = piece ? pieceImage(piece, piecePreset) : null;

            return (
              <div
                key={`shogi-sq-${idx}`}
                onClick={() => handleShogiCellClick(idx)}
                className={`w-full h-full flex items-center justify-center relative cursor-pointer select-none transition-colors duration-150 ${
                  isDefaultBoard ? 'bg-[#f0d9a0]' : ''
                } ${
                  isSelected ? `${isDefaultBoard ? 'bg-[#F7EC74]' : ''} z-20` : ''
                } ${
                  isLastMove && !isSelected && isDefaultBoard ? 'bg-[#e3c878]' : ''
                } ${
                  isKingCheckSquare ? `${isDefaultBoard ? 'bg-rose-500/80' : 'bg-rose-500/70'} shadow-[inset_0_0_20px_rgba(225,29,72,1)] animate-pulse z-20` : ''
                }`}
                style={isDefaultBoard ? undefined : {
                  // Colour boards paint the cell; image boards stay
                  // transparent over the grid background. Highlights are
                  // inset overlays so the board art/colour shows through.
                  backgroundColor: isKingCheckSquare ? undefined : (boardImage ? 'transparent' : (boardPresetInfo.checkered && (row + col) % 2 === 0 ? boardPresetInfo.boardColorAlt : boardPresetInfo.boardColor)),
                  boxShadow: [
                    boardImage ? `inset 0 0 0 1px ${boardPresetInfo.gridLineColor ?? 'rgba(0,0,0,0.55)'}` : '',
                    isSelected ? 'inset 0 0 0 100px rgba(247,236,116,0.65)' : '',
                    isLastMove && !isSelected ? 'inset 0 0 0 100px rgba(227,200,120,0.55)' : '',
                    isKingCheckSquare ? 'inset 0 0 20px rgba(225,29,72,1)' : '',
                  ].filter(Boolean).join(', ') || undefined,
                }}
              >
                {/* FILE & RANK LABELS */}
                {row === 0 && (
                  <span
                    className="absolute top-0 left-0 right-0 text-center text-[8px] sm:text-[9px] font-mono font-black text-[#8a6a35] pointer-events-none"
                    style={{
                      transform: isGotePlayer ? 'rotate(180deg)' : undefined,
                      ...(isDefaultBoard ? {} : { color: boardPresetInfo.labelColor, textShadow: '0 0 3px rgba(255,255,255,0.55), 0 0 3px rgba(0,0,0,0.45)' }),
                    }}
                  >
                    {9 - col}
                  </span>
                )}
                {col === 8 && (
                  <span
                    className="absolute right-0.5 top-1/2 -translate-y-1/2 text-[8px] sm:text-[9px] font-serif font-black text-[#8a6a35] pointer-events-none"
                    style={{
                      transform: isGotePlayer ? 'rotate(180deg)' : undefined,
                      ...(isDefaultBoard ? {} : { color: boardPresetInfo.labelColor, textShadow: '0 0 3px rgba(255,255,255,0.55), 0 0 3px rgba(0,0,0,0.45)' }),
                    }}
                  >
                    {RANK_KANJI[row]}
                  </span>
                )}

                {/* VALID MOVE / DROP TARGET OVERLAYS */}
                {isValidTarget && !hasEnemyPiece && (
                  <div className="absolute w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-slate-900/30 ring-2 ring-slate-900/40 z-10 pointer-events-none" />
                )}
                {isValidTarget && hasEnemyPiece && (
                  <div className="absolute inset-1 rounded-full border-[3px] border-rose-500/80 bg-rose-500/20 z-10 pointer-events-none animate-pulse" />
                )}

                {/* SHOGI PIECE IMAGE. Default set (presets/default/): its
                    1* files are identical copies of the 0* files, so the whole
                    image still rotates 180deg for gote pieces, so the pentagon
                    points toward the owner and the opponent's kanji reads upside-down
                    from the viewer — authentic shogi behavior (Shogi Wars / 81Dojo).
                    When the gote player views the board the whole grid is rotated
                    180deg, so each player sees their own pieces upright.
                    v1.3.5: a lishogi preset's 1* files are already gote-oriented
                    (tip down), so preset pieces get NO extra rotation — the 1*
                    file + the grid rotation handle both viewpoints. */}
                {info && (
                  <img
                    src={info.src}
                    alt=""
                    draggable={false}
                    className={`w-[88%] h-[88%] object-contain select-none relative z-10 transition-transform duration-200 pointer-events-none ${
                      isSelected ? 'scale-110 -translate-y-0.5' : 'hover:scale-105'
                    }`}
                    style={{
                      filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.45))',
                      transform: info.isGote && piecePreset === SHOGI_PRESET_DEFAULT ? 'rotate(180deg)' : undefined,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* PROMOTION MODAL */}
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
                  <Sparkles className="w-4 h-4" /> {t.shogi_promotePrompt}
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {(() => {
                    const piece = shogiBoard[pendingPromotion.from];
                    const kind = piece ? piece.split('_')[1] : 'FU';
                    const promotedKind = SHOGI_PROMOTED_KIND[kind] || kind;
                    const isGoteMover = myShogiSide === 'gote';
                    // v1.3.5: preset art for the mover's side. The prompt shows
                    // the piece upright to the viewer — a preset's 1* file points
                    // down, so it is rotated back for the gote viewer.
                    const promotedSrc = shogiPresetPieceSrc(piecePreset, promotedKind, isGoteMover);
                    const plainSrc = shogiPresetPieceSrc(piecePreset, kind, isGoteMover);
                    const promptRotate = piecePreset !== SHOGI_PRESET_DEFAULT && isGoteMover ? 'rotate(180deg)' : undefined;
                    return (
                      <>
                        <button
                          onClick={() => handleSelectPromotion(true)}
                          className="p-3 bg-slate-950 hover:bg-amber-500/20 border border-slate-800 hover:border-amber-500/50 rounded-2xl transition flex flex-col items-center gap-1 cursor-pointer active:scale-95 shadow-md"
                        >
                          <img src={promotedSrc} alt="" draggable={false} className="w-12 h-[54px] object-contain pointer-events-none" style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.45))', transform: promptRotate }} />
                          <span className="text-[10px] font-black uppercase text-slate-300">{t.shogi_promote}</span>
                        </button>
                        <button
                          onClick={() => handleSelectPromotion(false)}
                          className="p-3 bg-slate-950 hover:bg-amber-500/20 border border-slate-800 hover:border-amber-500/50 rounded-2xl transition flex flex-col items-center gap-1 cursor-pointer active:scale-95 shadow-md"
                        >
                          <img src={plainSrc} alt="" draggable={false} className="w-12 h-[54px] object-contain pointer-events-none" style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.45))', transform: promptRotate }} />
                          <span className="text-[10px] font-black uppercase text-slate-300">{t.shogi_noPromote}</span>
                        </button>
                      </>
                    );
                  })()}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* MY HAND */}
      <div className="w-full rounded-xl bg-slate-900/80 border border-indigo-500/40 shadow-lg mt-1.5">
        {renderHand(bottomHand, bottomHandSide, true)}
      </div>

    </div>
  );
}

export default ShogiBoardComponent;
