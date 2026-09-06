import { Color } from '../../types';

export interface SOSLine {
  startIdx: number;
  midIdx: number;
  endIdx: number;
  color: Color;
}

/**
 * Scans the 10x10 grid to find all S-O-S triplets.
 * Any triplet that is not already in existingLines is considered a new line
 * and credited to the active player's color.
 */
export function checkNewSOSLines(
  board: ('S' | 'O' | null)[],
  existingLines: SOSLine[],
  activeColor: Color
): { newLines: SOSLine[]; allLines: SOSLine[] } {
  const size = 10;
  const currentLines: { startIdx: number; midIdx: number; endIdx: number }[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx1 = r * size + c;

      // 1. Horizontal (r, c) -> (r, c+1) -> (r, c+2)
      if (c <= size - 3) {
        const idx2 = r * size + (c + 1);
        const idx3 = r * size + (c + 2);
        if (board[idx1] === 'S' && board[idx2] === 'O' && board[idx3] === 'S') {
          currentLines.push({ startIdx: idx1, midIdx: idx2, endIdx: idx3 });
        }
      }

      // 2. Vertical (r, c) -> (r+1, c) -> (r+2, c)
      if (r <= size - 3) {
        const idx2 = (r + 1) * size + c;
        const idx3 = (r + 2) * size + c;
        if (board[idx1] === 'S' && board[idx2] === 'O' && board[idx3] === 'S') {
          currentLines.push({ startIdx: idx1, midIdx: idx2, endIdx: idx3 });
        }
      }

      // 3. Diagonal Down-Right (r, c) -> (r+1, c+1) -> (r+2, c+2)
      if (r <= size - 3 && c <= size - 3) {
        const idx2 = (r + 1) * size + (c + 1);
        const idx3 = (r + 2) * size + (c + 2);
        if (board[idx1] === 'S' && board[idx2] === 'O' && board[idx3] === 'S') {
          currentLines.push({ startIdx: idx1, midIdx: idx2, endIdx: idx3 });
        }
      }

      // 4. Diagonal Down-Left (r, c) -> (r+1, c-1) -> (r+2, c-2)
      if (r <= size - 3 && c >= 2) {
        const idx2 = (r + 1) * size + (c - 1);
        const idx3 = (r + 2) * size + (c - 2);
        if (board[idx1] === 'S' && board[idx2] === 'O' && board[idx3] === 'S') {
          currentLines.push({ startIdx: idx1, midIdx: idx2, endIdx: idx3 });
        }
      }
    }
  }

  // Find lines that are NOT in existingLines
  const existingSet = new Set(
    existingLines.map(line => `${line.startIdx}-${line.midIdx}-${line.endIdx}`)
  );

  const newLines: SOSLine[] = [];
  const updatedAllLines = [...existingLines];

  for (const line of currentLines) {
    const key = `${line.startIdx}-${line.midIdx}-${line.endIdx}`;
    if (!existingSet.has(key)) {
      const newLineObj: SOSLine = {
        startIdx: line.startIdx,
        midIdx: line.midIdx,
        endIdx: line.endIdx,
        color: activeColor,
      };
      newLines.push(newLineObj);
      updatedAllLines.push(newLineObj);
    }
  }

  return {
    newLines,
    allLines: updatedAllLines,
  };
}

/**
 * Checks if the board is completely full.
 */
export function isSOSBoardFull(board: ('S' | 'O' | null)[]): boolean {
  return board.every(cell => cell !== null);
}

/**
 * Calculates the winner and final rankings when the SOS game is finished.
 */
export function calculateSOSWinner(
  scores: Record<Color, number>,
  players: Record<Color, any>
): { winner: Color | null; winners: Color[] } {
  const activeColors = Object.keys(players).filter(
    c => players[c as Color] !== null
  ) as Color[];

  // Sort colors by score descending
  const sortedColors = [...activeColors].sort(
    (a, b) => (scores[b] || 0) - (scores[a] || 0)
  );

  if (sortedColors.length === 0) {
    return { winner: null, winners: [] };
  }

  const maxScore = scores[sortedColors[0]] || 0;
  // Check if there is a tie for the highest score
  const topPlayers = sortedColors.filter(c => (scores[c] || 0) === maxScore);

  if (topPlayers.length === 1 && maxScore > 0) {
    return {
      winner: topPlayers[0],
      winners: sortedColors,
    };
  } else {
    // It's a draw/tie if top score is 0 or multiple players share top score
    return {
      winner: null, // no single clear winner
      winners: sortedColors,
    };
  }
}
