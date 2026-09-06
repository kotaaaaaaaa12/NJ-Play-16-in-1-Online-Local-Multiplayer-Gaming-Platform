import { Chess } from 'chess.js';
import { Color, GameState } from '../../types';

export function getChessValidMoves(fromIndex: number, fen: string): number[] {
  try {
    const chess = new Chess(fen);
    const row = 7 - Math.floor(fromIndex / 8); // chess.js rank 1 is bottom (idx 56-63), rank 8 is top (idx 0-7)
    const col = fromIndex % 8;
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const square = `${files[col]}${row + 1}` as any;
    
    const moves = chess.moves({ square, verbose: true });
    
    return moves.map(m => {
      const targetCol = files.indexOf(m.to[0]);
      const targetRow = parseInt(m.to[1], 10) - 1;
      return (7 - targetRow) * 8 + targetCol;
    });
  } catch (e) {
    return [];
  }
}

export function isPawnPromotionMove(fen: string, fromIndex: number, toIndex: number): boolean {
  try {
    const chess = new Chess(fen);
    const fromRow = 7 - Math.floor(fromIndex / 8);
    const fromCol = fromIndex % 8;
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const fromSquare = `${files[fromCol]}${fromRow + 1}`;
    
    const toRow = 7 - Math.floor(toIndex / 8);
    const piece = chess.get(fromSquare as any);
    
    if (piece && piece.type === 'p') {
      if ((piece.color === 'w' && toRow === 7) || (piece.color === 'b' && toRow === 0)) {
        return true;
      }
    }
    return false;
  } catch (e) {
    return false;
  }
}

export function makeChessMoveFromIndices(
  fen: string, 
  fromIndex: number, 
  toIndex: number, 
  promotionPiece: 'q' | 'r' | 'b' | 'n' = 'q'
): { newFen: string, isCapture: boolean, isCheck: boolean, isCheckmate: boolean, isDraw: boolean, capturedPiece?: string } | null {
  try {
    const chess = new Chess(fen);
    
    const fromRow = 7 - Math.floor(fromIndex / 8);
    const fromCol = fromIndex % 8;
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const fromSquare = `${files[fromCol]}${fromRow + 1}`;
    
    const toRow = 7 - Math.floor(toIndex / 8);
    const toCol = toIndex % 8;
    const toSquare = `${files[toCol]}${toRow + 1}`;
    
    const piece = chess.get(fromSquare as any);
    let promotion = undefined;
    if (piece && piece.type === 'p' && (toRow === 0 || toRow === 7)) {
      promotion = promotionPiece;
    }
    
    const targetPieceBefore = chess.get(toSquare as any);
    
    const move = chess.move({
      from: fromSquare,
      to: toSquare,
      promotion
    });
    
    if (move) {
      const isCapture = Boolean(move.captured || targetPieceBefore);
      const isCheck = chess.inCheck();
      const isCheckmate = chess.isCheckmate();
      const isDraw = chess.isDraw();
      return {
        newFen: chess.fen(),
        isCapture,
        isCheck,
        isCheckmate,
        isDraw,
        capturedPiece: move.captured ? `${move.color === 'w' ? 'black' : 'white'}_${move.captured}` : undefined
      };
    }
    return null;
  } catch (e) {
    return null;
  }
}

export function getChessBoardFromFen(fen: string): (string | null)[] {
  try {
    const chess = new Chess(fen);
    const board: (string | null)[] = Array(64).fill(null);
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const square = `${files[c]}${8 - r}` as any;
        const piece = chess.get(square);
        if (piece) {
          const color = piece.color === 'w' ? 'white' : 'black';
          board[r * 8 + c] = `${color}_${piece.type}`;
        }
      }
    }
    return board;
  } catch (e) {
    return Array(64).fill(null);
  }
}

export function isKingInCheck(fen: string): { inCheck: boolean; kingIndex: number | null; turnColor: 'w' | 'b' } {
  try {
    const chess = new Chess(fen);
    const inCheck = chess.inCheck();
    const turnColor = chess.turn();
    if (!inCheck) return { inCheck: false, kingIndex: null, turnColor };

    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const square = `${files[c]}${8 - r}` as any;
        const piece = chess.get(square);
        if (piece && piece.type === 'k' && piece.color === turnColor) {
          return { inCheck: true, kingIndex: r * 8 + c, turnColor };
        }
      }
    }
    return { inCheck: true, kingIndex: null, turnColor };
  } catch (e) {
    return { inCheck: false, kingIndex: null, turnColor: 'w' };
  }
}

export function getCapturedPiecesAndScore(fen: string): {
  whiteCaptured: string[];
  blackCaptured: string[];
  whiteScore: number;
  blackScore: number;
  advantage: { leader: 'w' | 'b' | 'equal'; diff: number };
} {
  const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const STARTING_PIECES = ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

  try {
    const chess = new Chess(fen);
    const remainingWhite: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
    const remainingBlack: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };

    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    for (let r = 1; r <= 8; r++) {
      for (const f of files) {
        const piece = chess.get(`${f}${r}` as any);
        if (piece) {
          if (piece.color === 'w') remainingWhite[piece.type] = (remainingWhite[piece.type] || 0) + 1;
          else remainingBlack[piece.type] = (remainingBlack[piece.type] || 0) + 1;
        }
      }
    }

    const whiteCaptured: string[] = [];
    const blackCaptured: string[] = [];

    const startingCount: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
    for (const [type, count] of Object.entries(startingCount)) {
      const lostWhite = Math.max(0, count - (remainingWhite[type] || 0));
      const lostBlack = Math.max(0, count - (remainingBlack[type] || 0));

      for (let i = 0; i < lostBlack; i++) whiteCaptured.push(`black_${type}`);
      for (let i = 0; i < lostWhite; i++) blackCaptured.push(`white_${type}`);
    }

    let whitePoints = 0;
    let blackPoints = 0;
    Object.entries(remainingWhite).forEach(([type, count]) => { whitePoints += (PIECE_VALUES[type] || 0) * count; });
    Object.entries(remainingBlack).forEach(([type, count]) => { blackPoints += (PIECE_VALUES[type] || 0) * count; });

    const diff = Math.abs(whitePoints - blackPoints);
    const leader = whitePoints > blackPoints ? 'w' : (blackPoints > whitePoints ? 'b' : 'equal');

    return {
      whiteCaptured,
      blackCaptured,
      whiteScore: whitePoints,
      blackScore: blackPoints,
      advantage: { leader, diff }
    };
  } catch (e) {
    return {
      whiteCaptured: [],
      blackCaptured: [],
      whiteScore: 39,
      blackScore: 39,
      advantage: { leader: 'equal', diff: 0 }
    };
  }
}

export function isChessGameOver(fen: string): boolean {
  try {
    const chess = new Chess(fen);
    return chess.isGameOver();
  } catch (e) {
    return false;
  }
}

export function getChessWinner(fen: string): 'w' | 'b' | 'draw' | null {
  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      return chess.turn() === 'w' ? 'b' : 'w';
    }
    if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
      return 'draw';
    }
    return null;
  } catch (e) {
    return null;
  }
}

export function getChessTurnColor(fen: string): 'w' | 'b' {
  try {
    const chess = new Chess(fen);
    return chess.turn();
  } catch (e) {
    return 'w';
  }
}

export function getRandomChessMove(fen: string): { fromIndex: number, toIndex: number } | null {
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true });
    if (moves.length === 0) return null;
    const m = moves[Math.floor(Math.random() * moves.length)];
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const fromCol = files.indexOf(m.from[0]);
    const fromRow = parseInt(m.from[1], 10) - 1;
    const fromIndex = (7 - fromRow) * 8 + fromCol;

    const toCol = files.indexOf(m.to[0]);
    const toRow = parseInt(m.to[1], 10) - 1;
    const toIndex = (7 - toRow) * 8 + toCol;

    return { fromIndex, toIndex };
  } catch (e) {
    return null;
  }
}

export function getChessEndReason(fen: string): string | null {
  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) return 'Checkmate';
    if (chess.isStalemate()) return 'Stalemate';
    if (chess.isThreefoldRepetition()) return 'Threefold Repetition';
    if (chess.isInsufficientMaterial()) return 'Insufficient Material';
    if (chess.isDraw()) return '50-Move Rule';
    return null;
  } catch (e) {
    return null;
  }
}

export function checkConnect4Win(board: (string | null)[], color: string): boolean {
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      if (
        board[r * 7 + c] === color &&
        board[r * 7 + c + 1] === color &&
        board[r * 7 + c + 2] === color &&
        board[r * 7 + c + 3] === color
      ) return true;
    }
  }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 7; c++) {
      if (
        board[r * 7 + c] === color &&
        board[(r + 1) * 7 + c] === color &&
        board[(r + 2) * 7 + c] === color &&
        board[(r + 3) * 7 + c] === color
      ) return true;
    }
  }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      if (
        board[r * 7 + c] === color &&
        board[(r + 1) * 7 + c + 1] === color &&
        board[(r + 2) * 7 + c + 2] === color &&
        board[(r + 3) * 7 + c + 3] === color
      ) return true;
    }
  }
  for (let r = 3; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      if (
        board[r * 7 + c] === color &&
        board[(r - 1) * 7 + c + 1] === color &&
        board[(r - 2) * 7 + c + 2] === color &&
        board[(r - 3) * 7 + c + 3] === color
      ) return true;
    }
  }
  return false;
}
