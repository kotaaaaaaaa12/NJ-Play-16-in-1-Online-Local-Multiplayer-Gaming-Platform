import { Color } from '../../types';

export function getCheckersValidMoves(fromIndex: number, board: (string | null)[], bottomColor: Color): number[] {
  const pieceStr = board[fromIndex];
  if (!pieceStr) return [];

  const parts = pieceStr.split('_');
  const pieceColor = parts[0] as Color;
  const pieceType = parts[1]; // 'p' (pawn/normal) or 'k' (king)

  const validMoves: number[] = [];
  const fromRow = Math.floor(fromIndex / 8);
  const fromCol = fromIndex % 8;

  const isKing = pieceType === 'k';

  // Movement directions
  // bottomColor pieces move "upwards" (row decreases: -1)
  // topColor (non-bottomColor) pieces move "downwards" (row increases: 1)
  const directions: [number, number][] = [];

  if (pieceColor === bottomColor || isKing) {
    directions.push([-1, -1], [-1, 1]);
  }
  if (pieceColor !== bottomColor || isKing) {
    directions.push([1, -1], [1, 1]);
  }

  for (const [dr, dc] of directions) {
    // 1. Single diagonal step
    const nextRow = fromRow + dr;
    const nextCol = fromCol + dc;
    if (nextRow >= 0 && nextRow < 8 && nextCol >= 0 && nextCol < 8) {
      const targetIdx = nextRow * 8 + nextCol;
      if (board[targetIdx] === null) {
        validMoves.push(targetIdx);
      }
    }

    // 2. Jump/capture step
    const jumpRow = fromRow + 2 * dr;
    const jumpCol = fromCol + 2 * dc;
    if (jumpRow >= 0 && jumpRow < 8 && jumpCol >= 0 && jumpCol < 8) {
      const targetIdx = jumpRow * 8 + jumpCol;
      const midRow = fromRow + dr;
      const midCol = fromCol + dc;
      const midIdx = midRow * 8 + midCol;

      const midPiece = board[midIdx];
      if (midPiece !== null && board[targetIdx] === null) {
        const midColor = midPiece.split('_')[0];
        if (midColor !== pieceColor) {
          validMoves.push(targetIdx);
        }
      }
    }
  }

  return validMoves;
}

export function getRandomCheckersMove(board: (string | null)[], myColor: Color, bottomColor: Color): { fromIndex: number, toIndex: number } | null {
  const allMoves: { fromIndex: number, toIndex: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (piece && piece.startsWith(myColor)) {
      const moves = getCheckersValidMoves(i, board, bottomColor);
      for (const m of moves) {
        allMoves.push({ fromIndex: i, toIndex: m });
      }
    }
  }
  if (allMoves.length === 0) return null;
  return allMoves[Math.floor(Math.random() * allMoves.length)];
}
