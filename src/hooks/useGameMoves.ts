import React from 'react';

import { GameState, Color } from '../types';
import { 
  makeXoxMove, SNAKES_LADDERS, makeChessMove, makeConnect4Move, 
  makeReversiMove, makeGomokuMove, makeMemoryMove, 
  makeFindMove, makeBingoMove, makeDotsMove, makeCheckersMove, makeShogiMove,
  getReversiLegalMoves, getNextTurn
} from "../services/network";
import { getChessValidMoves, isChessGameOver, makeChessMoveFromIndices, checkConnect4Win, getChessTurnColor, getChessWinner, getChessEndReason } from "../games/Chess/ChessLogic";
import { makeShogiMoveFromPayload, getShogiTurnColor, isShogiGameOver, getShogiWinner, getShogiEndReason } from "../games/Shogi/ShogiLogic";
import type { ShogiMovePayload } from "../games/Shogi/ShogiLogic";
import { getCheckersValidMoves } from "../games/Checkers/CheckersLogic";
import { checkGoMove, hasAnyGoLegalMove, calculateGoWinnerAndScore } from "../games/Go/GoLogic";
import { calculateWordFinderWinner, generateRandomAnimalWords, generateWordGrid, isValidWordLine } from '../games/WordFinder/WordFinderLogic';
 // Need to export these if they aren't
import { getPlayerPath, baseYardSpots, isSafeCell, getTokenCoordinate } from "../games/Ludo/LudoLogic";
import { resumeAudioContext } from "../services/audio";

// Note: This hook is quite large but separates game logic from App.tsx
import { getFriendlyErrorMessage } from "../services/d1Client";
import { playMoveSound, playCaptureSound, playHomeSound } from "../services/audio";
export function useGameMoves(
  gameState: GameState | null,
  myColor: Color | null,
  activeRoomId: string | null,
  setGameState: React.Dispatch<React.SetStateAction<GameState | null>>,
  setError: (err: string) => void,
  setMyColor: React.Dispatch<React.SetStateAction<Color | null>>,
  globalSettings?: any
) {

  const handleXoxMove = async (cellIndex: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;

    if (gameState.isOffline) {
      const xoxBoard = [...(gameState.xoxBoard || Array(9).fill(null))];
      if (xoxBoard[cellIndex] !== null) return;
      xoxBoard[cellIndex] = gameState.turn;

      const winPatterns = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
      ];
      let hasWon = false;
      for (const pattern of winPatterns) {
        const [a, b, c] = pattern;
        if (xoxBoard[a] && xoxBoard[a] === xoxBoard[b] && xoxBoard[a] === xoxBoard[c]) {
          hasWon = true;
          break;
        }
      }

      const isDraw = !hasWon && !xoxBoard.includes(null);
      const isGameOver = hasWon || isDraw;
      const finalWinner = hasWon ? gameState.turn : null;

      let nextT = getNextTurn(
        gameState.turn,
        gameState.players,
        gameState.winners || []
      );
      if (gameState.gameType === 'chess' || gameState.gameType === 'checkers') {
        const activeColors = (['red', 'green', 'yellow', 'blue'] as import('../types').Color[]).filter(c => gameState.players[c as Color] !== null);
        const bottomColor = activeColors[0] || 'red';
        const topColor = activeColors[1] || 'blue';
        nextT = gameState.turn === bottomColor ? topColor : bottomColor;
      }

      setMyColor(nextT);
      setGameState(prev => {
        if (!prev) return null;
        return {
          ...prev,
          xoxBoard,
          status: isGameOver ? "finished" : "playing",
          winner: finalWinner,
          turn: nextT,
          updatedAt: Date.now()
        };
      });
      return;
    }

    try {
      await makeXoxMove(gameState.roomId, myColor, cellIndex);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleChessMove = async (fromIndex: number, toIndex: number, promotionPiece?: 'q' | 'r' | 'b' | 'n') => {
    if (!gameState || !myColor || gameState.status === 'finished') return;

    if (gameState.isOffline) {
      // Simulate Chess Move Locally
      if (!gameState.chessFen) return;
      
      const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c as Color] !== null);
      const bottomColor = activeColors[0] || 'red'; // White
      const topColor = activeColors[1] || 'blue'; // Black
      
      const currentChessTurn = getChessTurnColor(gameState.chessFen);
      if ((currentChessTurn === 'w' && myColor !== bottomColor) || (currentChessTurn === 'b' && myColor !== topColor)) {
        return; // Not their turn
      }

      const validMoves = getChessValidMoves(fromIndex, gameState.chessFen);
      if (!validMoves.includes(toIndex)) return;

      const moveRes = makeChessMoveFromIndices(gameState.chessFen, fromIndex, toIndex, promotionPiece || 'q');
      if (!moveRes) return;
      const newFen = moveRes.newFen;

      let isGameOver = isChessGameOver(newFen);
      let chessWinner = getChessWinner(newFen);
      
      let hasWon = false;
      let isDraw = false;
      let finalWinner = gameState.winner;
      let winReason = gameState.winReason || null;
      let drawReason = gameState.drawReason || null;

      if (isGameOver) {
        const endReason = getChessEndReason(newFen);
        if (chessWinner === 'w') {
          hasWon = true;
          finalWinner = bottomColor;
          winReason = endReason || 'Checkmate';
        } else if (chessWinner === 'b') {
          hasWon = true;
          finalWinner = topColor;
          winReason = endReason || 'Checkmate';
        } else {
          isDraw = true;
          drawReason = endReason || 'Draw';
        }
      }

      let gameStatus: import("../types").GameState["status"] = gameState.status;
      const updatedWinners = [...(gameState.winners || [])];
      if (hasWon && finalWinner) {
        gameStatus = 'finished';
        updatedWinners.push(finalWinner);
      } else if (isDraw) {
        gameStatus = 'finished';
      }

      const nextT = getNextTurn(myColor, gameState.players, updatedWinners);

      setGameState({
        ...gameState,
        chessFen: newFen,
        chessLastMove: { from: fromIndex, to: toIndex },
        turn: nextT,
        status: gameStatus,
        winner: finalWinner,
        winners: updatedWinners,
        winReason: winReason,
        drawReason: drawReason,
        lastAction: `${myColor.toUpperCase()} made a move in Chess${moveRes.isCapture ? ' (Capture)' : ''}${moveRes.isCheck ? ' (CHECK!)' : ''}.`,
        updatedAt: Date.now()
      });
      return;
    }

    try {
      await makeChessMove(gameState.roomId, myColor, fromIndex, toIndex, promotionPiece);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleShogiMove = async (move: ShogiMovePayload) => {
    if (!gameState || !myColor || gameState.status === 'finished') return;

    if (gameState.isOffline) {
      // Simulate Shogi Move Locally
      if (!gameState.shogiSfen) return;

      const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c as Color] !== null);
      const bottomColor = activeColors[0] || 'red'; // Sente
      const topColor = activeColors[1] || 'blue'; // Gote

      const currentShogiTurn = getShogiTurnColor(gameState.shogiSfen);
      if ((currentShogiTurn === 'b' && myColor !== bottomColor) || (currentShogiTurn === 'w' && myColor !== topColor)) {
        return; // Not their turn
      }

      const moveRes = makeShogiMoveFromPayload(gameState.shogiSfen, move);
      if (!moveRes) return;
      const newSfen = moveRes.newSfen;

      let isGameOver = isShogiGameOver(newSfen);
      let shogiWinner = getShogiWinner(newSfen);

      let hasWon = false;
      let isDraw = false;
      let finalWinner = gameState.winner;
      let winReason = gameState.winReason || null;
      let drawReason = gameState.drawReason || null;

      if (isGameOver) {
        const endReason = getShogiEndReason(newSfen);
        if (shogiWinner === 'b') {
          hasWon = true;
          finalWinner = bottomColor;
          winReason = endReason || 'Checkmate';
        } else if (shogiWinner === 'w') {
          hasWon = true;
          finalWinner = topColor;
          winReason = endReason || 'Checkmate';
        } else {
          isDraw = true;
          drawReason = endReason || 'Draw';
        }
      }

      let gameStatus: import("../types").GameState["status"] = gameState.status;
      const updatedWinners = [...(gameState.winners || [])];
      if (hasWon && finalWinner) {
        gameStatus = 'finished';
        updatedWinners.push(finalWinner);
      } else if (isDraw) {
        gameStatus = 'finished';
      }

      const nextT = getNextTurn(myColor, gameState.players, updatedWinners);

      setGameState({
        ...gameState,
        shogiSfen: newSfen,
        shogiLastMove: 'from' in move ? { from: move.from, to: move.to } : { from: '', to: move.to },
        turn: nextT,
        status: gameStatus,
        winner: finalWinner,
        winners: updatedWinners,
        winReason: winReason,
        drawReason: drawReason,
        lastAction: `${myColor.toUpperCase()} made a move in Shogi${moveRes.isCapture ? ' (Capture)' : ''}${moveRes.isCheck ? ' (CHECK!)' : ''}.`,
        updatedAt: Date.now()
      });
      return;
    }

    try {
      await makeShogiMove(gameState.roomId, myColor, move);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleConnect4Move = async (colIndex: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;
    if (gameState.isOffline) {
      const connect4Board = [...(gameState.connect4Board || Array(42).fill(null))];
      let targetRow = -1;
      for (let r = 5; r >= 0; r--) {
        if (connect4Board[r * 7 + colIndex] === null) {
          targetRow = r;
          break;
        }
      }
      if (targetRow === -1) return;
      const targetIndex = targetRow * 7 + colIndex;
      connect4Board[targetIndex] = myColor;

      const hasWon = checkConnect4Win(connect4Board, myColor);
      let isDraw = false;
      if (!hasWon && connect4Board.every(cell => cell !== null)) {
        isDraw = true;
      }

      const updatedWinners: Color[] = [];
      if (hasWon) {
        const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color] !== null) as Color[];
        const otherColors = activeColors.filter(c => c !== myColor);
        updatedWinners.push(myColor, ...otherColors);
      } else if (isDraw) {
        const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color] !== null) as Color[];
        updatedWinners.push(...activeColors);
      }

      const nextT = (hasWon || isDraw) 
        ? myColor 
        : getNextTurn(myColor, gameState.players, gameState.winners || []);

      setMyColor(nextT);
      setGameState(prev => {
        if (!prev) return null;
        return {
          ...prev,
          connect4Board,
          turn: nextT,
          winner: hasWon ? myColor : null,
          winners: (hasWon || isDraw) ? updatedWinners : (prev.winners || []),
          status: (hasWon || isDraw) ? 'finished' : 'playing',
          lastAction: hasWon 
            ? `${myColor.toUpperCase()} got 4-in-a-row and won the connect 4 match!` 
            : (isDraw ? `The Connect 4 match ended in a draw!` : `${myColor.toUpperCase()} dropped a chip in column ${colIndex + 1}`),
          updatedAt: Date.now()
        };
      });
      return;
    }
    try {
      await makeConnect4Move(gameState.roomId, myColor, colIndex);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleReversiMove = async (idx: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;
    
    if (gameState.isOffline) {
      const board = [...(gameState.reversiBoard || Array(64).fill(null))];
      if (board[idx] !== null) return;
      
      const opponentColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c as Color] !== null && c !== myColor);
      const opColor = opponentColors[0];
      
      // Simple logic: flip in all 8 directions
      const dirs = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
      let flippedAny = false;
      
      const r = Math.floor(idx / 8);
      const c = idx % 8;
      
      for (let [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        let toFlip = [];
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const nidx = nr * 8 + nc;
          if (board[nidx] === opColor) {
            toFlip.push(nidx);
          } else if (board[nidx] === myColor) {
            if (toFlip.length > 0) {
              toFlip.forEach(i => { board[i] = myColor; });
              flippedAny = true;
            }
            break;
          } else {
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      
      if (!flippedAny) return; // Invalid move
      
      board[idx] = myColor;
      
      // Check win
      let myC = 0, opC = 0, empty = 0;
      board.forEach(c => {
        if (c === myColor) myC++;
        else if (c === opColor) opC++;
        else empty++;
      });
      
      let gameStatus = gameState.status;
      let finalWinner = gameState.winner;
      const updatedWinners = [...(gameState.winners || [])];
      
      if (empty === 0 || myC === 0 || opC === 0) {
        gameStatus = 'finished';
        if (myC > opC) { finalWinner = myColor; updatedWinners.push(myColor); }
        else if (opC > myC) { finalWinner = opColor; updatedWinners.push(opColor); }
      }
      
      const nextT = getNextTurn(myColor, gameState.players, updatedWinners);
      setGameState({
        ...gameState,
        reversiBoard: board,
        turn: nextT,
        status: gameStatus,
        winner: finalWinner,
        winners: updatedWinners,
        lastAction: `${myColor.toUpperCase()} made a move in Reversi.`,
      });
    } else {
      const { makeReversiMove } = await import("../services/network");
      await makeReversiMove(gameState.roomId, myColor, idx);
    }
  };

  // Reversi pass: only legal when the player has no legal moves. Online the
  // server enforces this (worker/src/games/reversi.ts); offline we mirror
  // the rule and end the game by disc count if the next player also has
  // no legal moves.
  const handleReversiPass = async () => {
    resumeAudioContext();
    if (!gameState || !myColor) return;

    if (gameState.isOffline) {
      const board = gameState.reversiBoard || Array(64).fill(null);
      const nextT = getNextTurn(myColor, gameState.players, gameState.winners || []);
      if (getReversiLegalMoves(board, nextT).length === 0) {
        const counts: Record<string, number> = {};
        board.forEach((c) => { if (c) counts[c] = (counts[c] || 0) + 1; });
        const ranked = (Object.keys(gameState.players).filter((c) => gameState.players[c as Color]) as Color[])
          .sort((a, b) => (counts[b] || 0) - (counts[a] || 0));
        const top = counts[ranked[0]] || 0;
        const winners = ranked.filter((c) => (counts[c] || 0) === top);
        setGameState({
          ...gameState,
          status: 'finished',
          winner: winners.length === 1 ? winners[0] : null,
          winners,
          lastAction: `${myColor.toUpperCase()} passed with no legal moves. Game over.`,
        });
      } else {
        setGameState({
          ...gameState,
          turn: nextT,
          lastAction: `${myColor.toUpperCase()} passed (no legal moves).`,
        });
      }
    } else {
      const { makeReversiPass } = await import("../services/network");
      await makeReversiPass(gameState.roomId, myColor);
    }
  };

  const handleGomokuMove = async (idx: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;
    
    if (gameState.isOffline) {
      const board = [...(gameState.gomokuBoard || Array(225).fill(null))];
      if (board[idx] !== null) return;
      board[idx] = myColor;
      
      // Check win (5 in a row)
      const r = Math.floor(idx / 15);
      const c = idx % 15;
      const dirs = [[1,0], [0,1], [1,1], [1,-1]];
      let hasWon = false;
      
      for (let [dr, dc] of dirs) {
        let count = 1;
        for (let step = 1; step <= 4; step++) {
          let nr = r + dr * step, nc = c + dc * step;
          if (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && board[nr * 15 + nc] === myColor) count++;
          else break;
        }
        for (let step = 1; step <= 4; step++) {
          let nr = r - dr * step, nc = c - dc * step;
          if (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && board[nr * 15 + nc] === myColor) count++;
          else break;
        }
        if (count >= 5) {
          hasWon = true;
          break;
        }
      }
      
      let gameStatus = gameState.status;
      let finalWinner = gameState.winner;
      const updatedWinners: Color[] = [];
      
      if (hasWon) {
        gameStatus = 'finished';
        finalWinner = myColor;
        
        const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color] !== null) as Color[];
        const otherColors = activeColors.filter(c => c !== myColor);
        updatedWinners.push(myColor, ...otherColors);
      } else {
        const boardFull = board.every(cell => cell !== null);
        if (boardFull) {
          gameStatus = 'finished';
          const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color] !== null) as Color[];
          updatedWinners.push(...activeColors);
        }
      }
      
      const nextT = getNextTurn(myColor, gameState.players, updatedWinners);
      setGameState({
        ...gameState,
        gomokuBoard: board,
        turn: nextT,
        status: gameStatus,
        winner: finalWinner,
        winners: (gameStatus === 'finished') ? updatedWinners : (gameState.winners || []),
        lastAction: hasWon 
          ? `${myColor.toUpperCase()} won the Gomoku match!` 
          : `${myColor.toUpperCase()} placed a stone in Gomoku.`,
      });
    } else {
      const { makeGomokuMove } = await import("../services/network");
      await makeGomokuMove(gameState.roomId, myColor, idx);
    }
  };

  const handleMemoryMove = async (idx: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;
    
    if (gameState.isOffline) {
      const flipped = [...(gameState.memoryFlipped || [])];
      let revealed = [...(gameState.memoryRevealed || Array(36).fill(false))];
      const scores = { ...(gameState.memoryScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
      const cards = gameState.memoryCards || [];
      
      if (revealed[idx] || flipped.includes(idx)) return;
      
      let newFlipped = [...flipped];
      let nextTurn = gameState.turn;
      let hasWon = false;
      let isMismatch = false;
      
      if (newFlipped.length >= 2) {
        newFlipped = [idx];
      } else {
        newFlipped.push(idx);
        if (newFlipped.length === 2) {
          if (cards[newFlipped[0]] === cards[newFlipped[1]]) {
            // MATCH!
            revealed[newFlipped[0]] = true;
            revealed[newFlipped[1]] = true;
            scores[myColor] = (scores[myColor] || 0) + 1;
            newFlipped = [];
            nextTurn = myColor;
          } else {
            // MISMATCH!
            isMismatch = true;
            const updatedWinners = [...(gameState.winners || [])];
            nextTurn = getNextTurn(myColor, gameState.players, updatedWinners);
          }
        }
      }
      
      if (revealed.every(r => r)) {
        hasWon = true;
      }
      
      let gameStatus = gameState.status;
      let finalWinner = gameState.winner;
      const updatedWinners = [...(gameState.winners || [])];
      
      if (hasWon) {
        gameStatus = 'finished';
        let sortedPlayers = (Object.keys(gameState.players) as Color[]).filter(c => gameState.players[c as Color] !== null);
        sortedPlayers.sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
        finalWinner = sortedPlayers[0];
        updatedWinners.splice(0, updatedWinners.length, ...sortedPlayers);
      }
      
      setGameState({
        ...gameState,
        memoryFlipped: newFlipped,
        memoryRevealed: revealed,
        memoryScores: scores,
        turn: isMismatch ? myColor : nextTurn,
        status: gameStatus,
        winner: finalWinner,
        winners: updatedWinners,
        lastAction: `${myColor.toUpperCase()} flipped a card.`,
      });

      if (isMismatch && !hasWon) {
        setTimeout(() => {
          setGameState(prev => {
            if (!prev || prev.status !== 'playing' || prev.winner) return prev;
            const freshWinners = [...(prev.winners || [])];
            const freshNextTurn = getNextTurn(myColor, prev.players, freshWinners);
            setMyColor(freshNextTurn);
            return {
              ...prev,
              memoryFlipped: [],
              turn: freshNextTurn,
              lastAction: `${myColor.toUpperCase()}'s turn ended. Passed to ${freshNextTurn.toUpperCase()}.`,
              updatedAt: Date.now()
            };
          });
        }, 1200);
      }
    } else {
      const { makeMemoryMove } = await import("../services/network");
      await makeMemoryMove(gameState.roomId, myColor, idx);
    }
  };

  const handleFindMove = async (num: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;
    
    if (gameState.isOffline) {
      if (gameState.status !== 'playing' || gameState.winner) return;
      if (String(gameState.findCurrentNumber) !== String(num)) return;
      if (gameState.findClaimed && (gameState.findClaimed[num] || gameState.findClaimed[String(num)])) return;

      const newScores = { ...(gameState.findScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
      newScores[myColor] = (newScores[myColor] || 0) + 1;

      const newClaimed = { ...(gameState.findClaimed || {}) };
      newClaimed[String(num)] = myColor;

      const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color]) as Color[];
      let targetScore = 20;
      if (activeColors.length === 2) targetScore = 20;
      else if (activeColors.length === 3) targetScore = 15;
      else if (activeColors.length === 4) targetScore = 10;

      let isWin = newScores[myColor] >= targetScore;
      let nextCurrentNumber = null;

      if (!isWin) {
        const available = Array.from({ length: 100 }, (_, i) => i + 1).filter(n => !newClaimed[String(n)]);
        if (available.length > 0) {
          nextCurrentNumber = available[Math.floor(Math.random() * available.length)];
        } else {
          isWin = true;
        }
      }
      
      const rankedWinners = [...activeColors].sort((a, b) => (newScores[b] || 0) - (newScores[a] || 0));

      let finalWinner = null;
      if (rankedWinners.length > 0) {
        const highestScore = newScores[rankedWinners[0]] || 0;
        const tiesForFirst = rankedWinners.filter(c => (newScores[c] || 0) === highestScore);
        if (tiesForFirst.length === 1) {
          finalWinner = tiesForFirst[0];
        }
      }

      setGameState({
        ...gameState,
        findScores: newScores,
        findClaimed: newClaimed,
        findCurrentNumber: nextCurrentNumber,
        status: isWin ? 'finished' : 'playing',
        winner: isWin ? finalWinner : null,
        winners: isWin ? rankedWinners : [],
        updatedAt: Date.now()
      });
    } else {
      await import("../services/network").then(m => m.makeFindMove(gameState.roomId, myColor, num));
    }
  };

  const handleBingoMove = async (num: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;
    
    if (gameState.isOffline) {
      if (gameState.status !== 'playing' || gameState.winner) return;
      if (gameState.bingoDrawn && gameState.bingoDrawn.includes(num)) return;

      const newDrawn = [...(gameState.bingoDrawn || []), num];
      
      // Calculate scores
      const newScores = { red: 0, green: 0, yellow: 0, blue: 0 };
      const lines = [
        [0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17, 18, 19], [20, 21, 22, 23, 24],
        [0, 5, 10, 15, 20], [1, 6, 11, 16, 21], [2, 7, 12, 17, 22], [3, 8, 13, 18, 23], [4, 9, 14, 19, 24],
        [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]
      ];

      let isWin = false;
      let newWinner = null;
      const updatedWinners = [...(gameState.winners || [])];

      Object.keys(gameState.bingoCards || {}).forEach((c) => {
        const board = gameState.bingoCards[c];
        let score = 0;
        lines.forEach(line => {
          if (line.every(i => newDrawn.includes(board[i]))) {
            score++;
          }
        });
        newScores[c] = score;
        if (score >= 5 && !updatedWinners.includes(c as Color)) {
          isWin = true;
          if (!newWinner) newWinner = c as Color;
          updatedWinners.push(c as Color);
        }
      });

      let nextTurn = myColor;
      const finalWinners: Color[] = [];
      if (isWin) {
        const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color] !== null) as Color[];
        const rankedWinners = [...activeColors].sort((a, b) => (newScores[b] || 0) - (newScores[a] || 0));
        const finalWinner = newWinner || myColor;
        const otherRanked = rankedWinners.filter(c => c !== finalWinner);
        finalWinners.push(finalWinner, ...otherRanked);
      } else {
        nextTurn = getNextTurn(myColor, gameState.players, updatedWinners);
      }

      setGameState({
        ...gameState,
        bingoDrawn: newDrawn,
        bingoScores: newScores,
        status: isWin ? 'finished' : 'playing',
        winner: newWinner || gameState.winner,
        winners: isWin ? finalWinners : (gameState.winners || []),
        updatedAt: Date.now(),
        turn: nextTurn
      });
    } else {
      await import("../services/network").then(m => m.makeBingoMove(gameState.roomId, myColor, num));
    }
  };

  const handleDotsMove = async (isHorizontal: boolean, idx: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;
    
    if (gameState.isOffline) {
      const h = [...(gameState.dotsHorizontal || Array(30).fill(false))];
      const v = [...(gameState.dotsVertical || Array(30).fill(false))];
      const boxes = [...(gameState.dotsBoxes || Array(25).fill(null))];
      const scores = { ...(gameState.dotsScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
      
      if (isHorizontal) {
        if (h[idx]) return;
        h[idx] = myColor;
      } else {
        if (v[idx]) return;
        v[idx] = myColor;
      }
      
      let boxCompleted = false;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const boxIdx = r * 5 + c;
          if (!boxes[boxIdx]) {
            const topIdx = r * 5 + c;
            const botIdx = (r + 1) * 5 + c;
            const leftIdx = c * 5 + r;
            const rightIdx = (c + 1) * 5 + r;
            
            // Wait! The indices in the network for vertical lines were c*5+r? Wait, my previous code for vertical lines in makeDotsMove:
            // "const leftIdx = c * 6 + r" - Oh wait, vertical lines array size is 30.
            // 6 columns of vertical lines, each column has 5 lines.
            // c * 5 + r -> c goes 0 to 5, r goes 0 to 4.
            // So leftIdx = c * 5 + r. rightIdx = (c + 1) * 5 + r.
            if (h[topIdx] && h[botIdx] && v[leftIdx] && v[rightIdx]) {
              boxes[boxIdx] = myColor;
              scores[myColor]++;
              boxCompleted = true;
            }
          }
        }
      }
      
      let nextTurn = gameState.turn;
      const updatedWinners = [...(gameState.winners || [])];
      
      if (!boxCompleted) {
        nextTurn = getNextTurn(myColor, gameState.players, updatedWinners);
      }
      
      let gameStatus = gameState.status;
      let finalWinner = gameState.winner;
      
      if (boxes.every(b => b !== null)) {
        gameStatus = 'finished';
        let sortedPlayers = (Object.keys(gameState.players) as Color[]).filter(c => gameState.players[c as Color] !== null);
        sortedPlayers.sort((a, b) => scores[b] - scores[a]);
        finalWinner = sortedPlayers[0];
        updatedWinners.splice(0, updatedWinners.length, ...sortedPlayers);
      }
      
      setGameState({
        ...gameState,
        dotsHorizontal: h,
        dotsVertical: v,
        dotsBoxes: boxes,
        dotsScores: scores,
        turn: nextTurn,
        status: gameStatus,
        winner: finalWinner,
        winners: updatedWinners,
        lastAction: `${myColor.toUpperCase()} drew a line.`,
      });
    } else {
      const { makeDotsMove } = await import("../services/network");
      await makeDotsMove(gameState.roomId, myColor, isHorizontal, idx);
    }
  };

  const handleCheckersMove = async (fromIndex: number, toIndex: number) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;
    
    if (gameState.isOffline) {
      // Simulate Checkers move locally
      const checkersBoard = [...(gameState.checkersBoard || Array(64).fill(null))];
      const piece = checkersBoard[fromIndex];
      if (!piece || !piece.startsWith(myColor)) return;
  
      const activeC = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c as Color] !== null);
    const bottomC = activeC[0] || 'red';
    const validMoves = getCheckersValidMoves(fromIndex, checkersBoard, bottomC);
      if (!validMoves.includes(toIndex)) return;
  
      checkersBoard[toIndex] = piece;
      checkersBoard[fromIndex] = null;
  
      let row = Math.floor(toIndex / 8);
      // King promotion
      const isTop = myColor === (activeC[1] || 'blue');
      if ((isTop && row === 7) || (!isTop && row === 0)) {
        if (!checkersBoard[toIndex]!.endsWith('_k')) {
          checkersBoard[toIndex] = `${myColor}_k`;
        }
      }
  
      // Capture logic
      if (Math.abs(fromIndex - toIndex) > 13) { // it's a jump
        const captureIdx = fromIndex + Math.floor((toIndex - fromIndex) / 2);
        checkersBoard[captureIdx] = null;
      }
  
      // Check win
      const opponentColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c as Color] !== null && c !== myColor);
      const opColor = opponentColors[0];
      let opPieces = 0;
      for (let cell of checkersBoard) {
        if (cell && cell.startsWith(opColor)) {
          opPieces++;
        }
      }
  
      let hasWon = opPieces === 0;
      let gameStatus: 'waiting' | 'playing' | 'finished' = gameState.status;
      let finalWinner = gameState.winner;
      const updatedWinners = [...(gameState.winners || [])];
  
      if (hasWon) {
        gameStatus = 'finished';
        finalWinner = myColor;
        updatedWinners.push(myColor);
      }
  
      const nextT = getNextTurn(myColor, gameState.players, updatedWinners);
      setGameState(prev => {
        if (!prev) return null;
        return {
          ...prev,
          checkersBoard,
          turn: nextT,
          status: gameStatus,
          winner: finalWinner,
          winners: updatedWinners,
          lastAction: `${myColor.toUpperCase()} made a move in Checkers.`,
          updatedAt: Date.now()
        };
      });
      return;
    }

    try {
      await makeCheckersMove(gameState.roomId, myColor, fromIndex, toIndex);
    } catch (e) {
      console.error(e);
      setError(getFriendlyErrorMessage(e));
    }
  };

  const handleOfflineMoveToken = (color: Color, tokenId: number) => {
    if (!gameState || gameState.turn !== color || !gameState.hasRolled) return;
    if (gameState.players[color]?.isPaused) return;

    if (gameState.gameType === 'snakes') {
      const tokens = JSON.parse(JSON.stringify(gameState.tokens));
      const currentTokens = tokens[color];
      const oldStep = currentTokens[tokenId] ?? -1;
      const dice = gameState.diceValue;

      let newStep = oldStep === -1 ? dice : oldStep + dice;
      if (newStep > 100) return; // cannot move beyond 100

      let extraActionMsg = '';
      if (SNAKES_LADDERS[newStep]) {
        const stepped = SNAKES_LADDERS[newStep];
        if (stepped > newStep) {
          extraActionMsg = ` and climbed a ladder to ${stepped}!`;
        } else {
          extraActionMsg = ` and was swallowed by a snake down to ${stepped}!`;
        }
        newStep = stepped;
      }

      tokens[color][tokenId] = newStep;

      // Check if finished (reached 100)
      const activeColorFinished = newStep === 100;
      const updatedWinners = [...(gameState.winners || [])];
      if (activeColorFinished && !updatedWinners.includes(color)) {
        updatedWinners.push(color);
      }

      const joinedColors = (["red", "green", "yellow", "blue"] as Color[]).filter(
        (c) => gameState.players[c as Color] !== null,
      );
      const totalPlayersCount = joinedColors.length;

      let gameStatus = gameState.status;
      let finalWinner = gameState.winner;

      const finishThreshold = Math.max(1, totalPlayersCount - 1);
      if (updatedWinners.length >= finishThreshold) {
        gameStatus = "finished";
        finalWinner = updatedWinners[0] || color;
      }

      const isSnakeSixExtra = oldStep === -1 || !!gameState.snakeRollAfterSix;
      const extraTurnAwarded = (dice === 6 ? isSnakeSixExtra : false) || activeColorFinished;

      let nextTurnColor: Color;
      if (activeColorFinished) {
        nextTurnColor = getNextTurn(color, gameState.players, updatedWinners);
      } else {
        nextTurnColor = extraTurnAwarded ? color : getNextTurn(color, gameState.players, updatedWinners);
      }

      const extraTurnText = extraTurnAwarded && !activeColorFinished ? " (Gained extra turn!)" : "";
      const keepStreak = nextTurnColor === color;

      setMyColor(nextTurnColor);

      setGameState((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          tokens,
          turn: nextTurnColor,
          hasRolled: false,
          winner: finalWinner,
          winners: updatedWinners,
          status: gameStatus,
          consecutiveSixes: keepStreak ? prev.consecutiveSixes || 0 : 0,
          lastAction: `${color.toUpperCase()} moved token to position ${newStep}${extraActionMsg}${extraTurnText}.`,
          updatedAt: Date.now(),
        };
      });
      return;
    }

    const tokens = JSON.parse(JSON.stringify(gameState.tokens));
    const currentTokens = tokens[color];
    const oldStep = currentTokens[tokenId];
    const dice = gameState.diceValue;

    const hasKilled = gameState.players[color]?.hasKilled;
    const isLooping = !!(gameState.requireKillToEnterHome && !hasKilled);

    // Checks
    const canOpen = gameState.requireSixToOpen
      ? dice === 6
      : dice === 6 || dice === 1;
    if (oldStep === -1 && !canOpen) return;
    if (oldStep === 56) return;
    if (!isLooping && oldStep + dice > 56) return;

    // Slide/Move token
    const newStep = oldStep === -1 ? 0 : oldStep + dice;
    tokens[color][tokenId] = newStep;

    // Audio step cue triggers
    playMoveSound();

    const getCoord = (col: Color, tId: number, st: number) => {
      const pLooping = !!(
        gameState.requireKillToEnterHome && !gameState.players[col]?.hasKilled
      );
      return getTokenCoordinate(col, tId, st, pLooping);
    };

    // Helper to evaluate blockade
    const isOpponentDoubleBlock = (
      oppCol: Color,
      coord: { x: number; y: number },
      tObj: any,
    ) => {
      if (!gameState.doubleTokenSafeBlock) return false;
      const oppTs = tObj[oppCol] || [];
      let countOnSpot = 0;
      for (let i = 0; i < 4; i++) {
        const st = oppTs[i];
        const oppLooping = !!(
          gameState.requireKillToEnterHome &&
          !gameState.players[oppCol]?.hasKilled
        );
        const isOnOuter = (st >= 0 && st <= 50) || (oppLooping && st > 50);
        if (isOnOuter) {
          const c = getCoord(oppCol, i, st);
          if (c && c.x === coord.x && c.y === coord.y) {
            countOnSpot++;
          }
        }
      }
      return countOnSpot >= 2;
    };

    // Check collision for capture
    let captureOccurred = false;
    let captureMsg = "";

    const amIOnOuter =
      (newStep >= 0 && newStep <= 50) || (isLooping && newStep > 50);

    if (amIOnOuter) {
      const myCoord = getCoord(color, tokenId, newStep);
      const checkSafe = isSafeCell(myCoord.x, myCoord.y);

      // Trigger capture if cell is not designated safe
      if (!checkSafe) {
        const opposingColors = ["red", "green", "yellow", "blue"].filter(
          (c) => c !== color,
        ) as Color[];

        for (const oppColor of opposingColors) {
          if (!gameState.players[oppColor]) continue;

          // Check if blockade exists
          if (isOpponentDoubleBlock(oppColor, myCoord, tokens)) {
            continue;
          }

          const oppTokens = [...tokens[oppColor]];
          let oppModified = false;

          for (let oppTokenId = 0; oppTokenId < 4; oppTokenId++) {
            const oppStep = oppTokens[oppTokenId];
            const oppLooping = !!(
              gameState.requireKillToEnterHome &&
              !gameState.players[oppColor]?.hasKilled
            );
            const oppOnOuter =
              (oppStep >= 0 && oppStep <= 50) || (oppLooping && oppStep > 50);

            if (oppOnOuter) {
              const oppCoord = getCoord(oppColor, oppTokenId, oppStep);
              if (oppCoord.x === myCoord.x && oppCoord.y === myCoord.y) {
                // Return to base!
                oppTokens[oppTokenId] = -1;
                oppModified = true;
                captureOccurred = true;
                captureMsg = `, capturing ${oppColor.toUpperCase()}'s token!`;

                // Play funny capture sound effect to delight players
                playCaptureSound();
              }
            }
          }
          if (oppModified) {
            tokens[oppColor] = oppTokens;
          }
        }
      }
    }

    // Play home run sound if token enters home base!
    const gotHomeOnThisTurn = oldStep < 56 && newStep === 56;
    if (gotHomeOnThisTurn) {
      playHomeSound();
    }

    // Check color has completed all paths
    const activeColorFinished = tokens[color].every(
      (step: number) => step === 56,
    );
    const updatedWinners = [...(gameState.winners || [])];
    if (activeColorFinished && !updatedWinners.includes(color)) {
      updatedWinners.push(color);
    }

    const joinedColors = (["red", "green", "yellow", "blue"] as Color[]).filter(
      (c) => gameState.players[c as Color] !== null,
    );
    const totalPlayersCount = joinedColors.length;

    let gameStatus = gameState.status;
    let finalWinner = gameState.winner;

    const finishThreshold = Math.max(1, totalPlayersCount - 1);
    if (updatedWinners.length >= finishThreshold) {
      gameStatus = "finished";
      finalWinner = updatedWinners[0] || color;
    }

    // Determine turn succession
    const extraTurnAwarded = dice === 6 || captureOccurred || gotHomeOnThisTurn;

    let nextTurnColor: Color;
    if (activeColorFinished) {
      nextTurnColor = getNextTurn(color, gameState.players, updatedWinners);
    } else {
      nextTurnColor = extraTurnAwarded
        ? color
        : getNextTurn(color, gameState.players, updatedWinners);
    }

    const extraTurnText =
      extraTurnAwarded && !activeColorFinished ? " (Gained extra turn!)" : "";
    const keepStreak = nextTurnColor === color;

    // Reactively change virtual current user targeting
    setMyColor(nextTurnColor);

    setGameState((prev) => {
      if (!prev) return null;
      const players = { ...prev.players };
      if (captureOccurred && players[color]) {
        players[color] = { ...players[color]!, hasKilled: true };
      }
      return {
        ...prev,
        tokens,
        players,
        turn: nextTurnColor,
        hasRolled: false,
        winner: finalWinner,
        winners: updatedWinners,
        status: gameStatus,
        consecutiveSixes: keepStreak ? prev.consecutiveSixes || 0 : 0,
        lastAction: `${color.toUpperCase()} moved token ${tokenId + 1} to position ${newStep}${captureMsg}${extraTurnText}.`,
        updatedAt: Date.now(),
      };
    });
  };

  const handleGoMove = async (idx: number) => {
    resumeAudioContext();
    if (!gameState) return;

    if (gameState.isOffline) {
      const activeColor = gameState.turn;
      const board = [...(gameState.goBoard || Array(81).fill(null))];
      if (board[idx] !== null) return;

      const { captures, isSuicide } = checkGoMove(board, idx, activeColor);
      if (isSuicide) return;

      board[idx] = activeColor;
      const currentCaptures = { ...(gameState.goCaptures || { red: 0, green: 0, yellow: 0, blue: 0 }) };
      for (const s of captures) {
        board[s] = null;
      }
      currentCaptures[activeColor] = (currentCaptures[activeColor] || 0) + captures.size;

      const nextT = getNextTurn(activeColor, gameState.players, gameState.winners || []);
      const boardIsFull = board.every(c => c !== null);
      const nextPlayerHasMoves = hasAnyGoLegalMove(board, nextT);

      if (boardIsFull || !nextPlayerHasMoves) {
        const { winner, scores, lastAction } = calculateGoWinnerAndScore(board, currentCaptures, gameState.players);
        const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color] !== null) as Color[];
        const rankedWinners = [...activeColors].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));

        setGameState({
          ...gameState,
          goBoard: board,
          goCaptures: currentCaptures,
          goPassCount: 0,
          status: 'finished',
          winner: winner === 'draw' ? null : winner,
          winners: rankedWinners,
          lastAction,
        });
      } else {
        setGameState({
          ...gameState,
          goBoard: board,
          goCaptures: currentCaptures,
          goPassCount: 0,
          turn: nextT,
          lastAction: `${activeColor.toUpperCase()} placed a Go stone at intersection ${idx}.`,
        });
      }
    } else {
      if (!myColor) return;
      const { makeGoMove } = await import("../services/network");
      await makeGoMove(gameState.roomId, myColor, idx);
    }
  };

  const handleGoPass = async () => {
    resumeAudioContext();
    if (!gameState) return;

    if (gameState.isOffline) {
      const activeColor = gameState.turn;
      const nextT = getNextTurn(activeColor, gameState.players, gameState.winners || []);
      const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color]) as Color[];
      const newPassCount = (gameState.goPassCount || 0) + 1;

      if (newPassCount >= activeColors.length) {
        const board = gameState.goBoard || Array(81).fill(null);
        const captures = gameState.goCaptures || { red: 0, green: 0, yellow: 0, blue: 0 };
        const { winner, scores, lastAction } = calculateGoWinnerAndScore(board, captures, gameState.players);
        const rankedWinners = [...activeColors].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));

        setGameState({
          ...gameState,
          goPassCount: newPassCount,
          status: 'finished',
          winner: winner === 'draw' ? null : winner,
          winners: rankedWinners,
          lastAction,
        });
      } else {
        setGameState({
          ...gameState,
          turn: nextT,
          goPassCount: newPassCount,
          lastAction: `${activeColor.toUpperCase()} passed their turn in Go.`,
        });
      }
    } else {
      if (!myColor) return;
      const { makeGoPass } = await import("../services/network");
      await makeGoPass(gameState.roomId, myColor);
    }
  };

  const handleWordMove = async (word: string, cellIndices: number[]) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;

    if (gameState.isOffline) {
      const currentTarget = gameState.wordCurrentWord;
      if (!currentTarget || word.toUpperCase() !== currentTarget.toUpperCase()) return;

      const grid = gameState.wordGrid || [];
      if (!isValidWordLine(cellIndices, grid, currentTarget)) return;

      const wordList = gameState.wordList || [];
      const wordFound = { ...(gameState.wordFound || {}) };
      const wordScores = { ...(gameState.wordScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };

      if (wordFound[currentTarget]) return;

      wordFound[currentTarget] = myColor;
      wordScores[myColor] = (wordScores[myColor] || 0) + 1;

      const wordClaimedCells = { ...(gameState.wordClaimedCells || {}) };
      if (cellIndices && Array.isArray(cellIndices)) {
        cellIndices.forEach(idx => {
          wordClaimedCells[String(idx)] = myColor;
        });
      }

      const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color] !== null) as Color[];
      let targetScore = 5;
      if (activeColors.length === 2) targetScore = 15;
      else if (activeColors.length === 3) targetScore = 10;
      else if (activeColors.length === 4) targetScore = 5;
      else if (activeColors.length < 2) targetScore = 15;

      const hasPlayerReachedTarget = Object.values(wordScores).some(score => score >= targetScore);

      const nextUnfound = wordList.find(w => !wordFound[w]);

      let gameStatus = gameState.status;
      let finalWinner = gameState.winner;
      const updatedWinners: Color[] = [];
      let gameOverActionMsg = '';

      const shouldFinish = hasPlayerReachedTarget;

      let nextUnfoundWord = nextUnfound;
      let currentGrid = gameState.wordGrid;
      let currentWordList = wordList;
      let currentWordFound = wordFound;
      let currentWordClaimedCells = wordClaimedCells;
      let actionMessage = `${myColor.toUpperCase()} found the word "${currentTarget}" (+1 pt)!`;

      if (shouldFinish) {
        gameStatus = 'finished';
        const { winner, winners, lastAction: gameOverMsg } = calculateWordFinderWinner(wordScores as Record<Color, number>, gameState.players);
        finalWinner = winner === 'draw' ? null : winner;
        gameOverActionMsg = gameOverMsg;
        winners.forEach(w => {
          if (!updatedWinners.includes(w)) {
            updatedWinners.push(w);
          }
        });
      } else if (!nextUnfound) {
        // Regenerate!
        const newWordList = generateRandomAnimalWords();
        currentWordList = newWordList;
        currentGrid = generateWordGrid(newWordList);
        currentWordFound = {};
        currentWordClaimedCells = {};
        nextUnfoundWord = newWordList[0];
        actionMessage = `${myColor.toUpperCase()} found the last word! A new word grid has been generated! Keep playing to reach ${targetScore} points!`;
      }

      const nextT = getNextTurn(myColor, gameState.players, updatedWinners);

      setGameState({
        ...gameState,
        wordFound: currentWordFound,
        wordScores,
        wordGrid: currentGrid,
        wordList: currentWordList,
        wordCurrentWord: nextUnfoundWord || null,
        wordClaimedCells: currentWordClaimedCells,
        status: gameStatus,
        winner: finalWinner,
        winners: updatedWinners,
        turn: gameStatus === 'finished' ? gameState.turn : nextT,
        lastAction: gameStatus === 'finished'
          ? gameOverActionMsg
          : `${actionMessage} Turn passes to ${nextT.toUpperCase()}`,
      });
    } else {
      const { makeWordFindMove } = await import("../services/network");
      await makeWordFindMove(gameState.roomId, myColor, word, cellIndices);
    }
  };

  const handleQuoridorMove = async (action: { type: 'move' | 'wall'; position: number; wallDir?: 'h' | 'v'; wallX?: number; wallY?: number }) => {
    resumeAudioContext();
    if (!gameState || !myColor) return;

    if (gameState.isOffline) {
      const pawns = { ...(gameState.quoridorPawns || { red: 76, blue: 4, green: 36, yellow: 44 }) };
      const walls = [...(gameState.quoridorWalls || [])];
      const wallsLeft = { ...(gameState.quoridorWallsLeft || { red: 10, green: 10, yellow: 10, blue: 10 }) };

      let lastActionMsg = '';

      if (action.type === 'move') {
        pawns[myColor] = action.position;
        lastActionMsg = `${myColor.toUpperCase()} moved their pawn to tile ${action.position}.`;
      } else if (action.type === 'wall') {
        if ((wallsLeft[myColor] || 0) <= 0) return;
        walls.push({
          x: action.wallX!,
          y: action.wallY!,
          dir: action.wallDir!,
          color: myColor
        });
        wallsLeft[myColor] = (wallsLeft[myColor] || 0) - 1;
        lastActionMsg = `${myColor.toUpperCase()} placed a ${action.wallDir === 'h' ? 'horizontal' : 'vertical'} wall at (${action.wallX}, ${action.wallY}).`;
      }

      const activeColors = (['red', 'green', 'yellow', 'blue'] as Color[]).filter(c => gameState.players[c as Color] !== null);
      const isTwoPlayer = activeColors.length === 2;

      let hasWon = false;
      const myPawn = pawns[myColor];
      const r = Math.floor(myPawn / 9);
      const c = myPawn % 9;

      if (isTwoPlayer) {
        if (myColor === activeColors[0] && r === 0) hasWon = true;
        if (myColor === activeColors[1] && r === 8) hasWon = true;
      } else {
        if (myColor === 'red' && r === 0) hasWon = true;
        if (myColor === 'yellow' && r === 8) hasWon = true;
        if (myColor === 'green' && c === 8) hasWon = true;
        if (myColor === 'blue' && c === 0) hasWon = true;
      }

      let gameStatus = gameState.status;
      let finalWinner = gameState.winner;
      const updatedWinners: Color[] = [];

      const getQuoridorDistance = (pColor: Color, pIdx: number) => {
        const pr = Math.floor(pIdx / 9);
        const pc = pIdx % 9;
        if (isTwoPlayer) {
          if (pColor === activeColors[0]) return pr;
          if (pColor === activeColors[1]) return 8 - pr;
        } else {
          if (pColor === 'red') return pr;
          if (pColor === 'yellow') return 8 - pr;
          if (pColor === 'green') return 8 - pc;
          if (pColor === 'blue') return pc;
        }
        return 9;
      };

      if (hasWon) {
        gameStatus = 'finished';
        finalWinner = myColor;
        
        const activeColors = Object.keys(gameState.players).filter(c => gameState.players[c as Color] !== null) as Color[];
        const otherColors = activeColors.filter(c => c !== myColor);
        otherColors.sort((a, b) => getQuoridorDistance(a, pawns[a]) - getQuoridorDistance(b, pawns[b]));
        updatedWinners.push(myColor, ...otherColors);
      }

      const nextT = getNextTurn(myColor, gameState.players, updatedWinners);
      setGameState({
        ...gameState,
        quoridorPawns: pawns,
        quoridorWalls: walls,
        quoridorWallsLeft: wallsLeft,
        turn: nextT,
        status: gameStatus,
        winner: finalWinner,
        winners: (gameStatus === 'finished') ? updatedWinners : (gameState.winners || []),
        lastAction: lastActionMsg,
      });
    } else {
      const { makeQuoridorMove } = await import("../services/network");
      await makeQuoridorMove(gameState.roomId, myColor, action);
    }
  };

  const handleSOSMove = async (idx: number, letter: 'S' | 'O') => {
    resumeAudioContext();
    if (!gameState || !myColor) return;

    if (gameState.isOffline) {
      const board = [...(gameState.sosBoard || Array(100).fill(null))];
      if (board[idx] !== null) return;

      board[idx] = letter;

      const { checkNewSOSLines, isSOSBoardFull, calculateSOSWinner } = await import('../games/SOS/SOSLogic');

      const existingLines = gameState.sosLines || [];
      const { newLines, allLines } = checkNewSOSLines(board, existingLines, myColor);

      const scores = { ...(gameState.sosScores || { red: 0, green: 0, yellow: 0, blue: 0 }) };
      
      if (newLines.length > 0) {
        scores[myColor] = (scores[myColor] || 0) + newLines.length;
      }

      const isFull = isSOSBoardFull(board);
      let gameStatus = gameState.status;
      let finalWinner = gameState.winner;
      let updatedWinners: Color[] = gameState.winners || [];

      if (isFull) {
        gameStatus = 'finished';
        const result = calculateSOSWinner(scores, gameState.players);
        finalWinner = result.winner;
        updatedWinners = result.winners;
      }

      const nextT = newLines.length > 0 
        ? myColor 
        : getNextTurn(myColor, gameState.players, updatedWinners);

      let actionMsg = `${myColor.toUpperCase()} placed "${letter}" at cell ${idx + 1}.`;
      if (newLines.length > 0) {
        actionMsg += ` Created ${newLines.length} SOS (+${newLines.length} pt${newLines.length > 1 ? 's' : ''})! Keeps turn.`;
      } else {
        actionMsg += ` Turn passes to ${nextT.toUpperCase()}.`;
      }

      if (isFull) {
        actionMsg = `Board is full! SOS game over. ${finalWinner ? `${finalWinner.toUpperCase()} wins with ${scores[finalWinner]} SOS!` : "It's a tie!"}`;
      }

      setGameState({
        ...gameState,
        sosBoard: board,
        sosScores: scores,
        sosLines: allLines,
        turn: nextT,
        status: gameStatus,
        winner: finalWinner,
        winners: updatedWinners,
        lastAction: actionMsg,
      });
    } else {
      const { makeSOSMove } = await import("../services/network");
      await makeSOSMove(gameState.roomId, myColor, idx, letter);
    }
  };

  const handleMahjongMove = async (move: import("../games/Mahjong/MahjongLogic").MahjongMovePayload) => {
    resumeAudioContext();
    if (!gameState || gameState.isOffline) return;
    const { makeMahjongMove } = await import("../services/network");
    await makeMahjongMove(gameState.roomId, move);
  };

  return {
    handleXoxMove, handleChessMove, handleShogiMove, handleConnect4Move, 
    handleReversiMove, handleReversiPass, handleGomokuMove, handleMemoryMove, 
    handleFindMove, handleBingoMove, handleDotsMove, 
    handleCheckersMove, handleOfflineMoveToken,
    handleGoMove, handleGoPass, handleWordMove, handleQuoridorMove,
    handleSOSMove, handleMahjongMove
  };
}
