import { Color } from '../../types';

// Helper to get neighbors on a Go grid (9x9 default, 19x19 since v1.4.25)
export function getGoNeighbors(idx: number, size: number = 9): number[] {
  const r = Math.floor(idx / size);
  const c = idx % size;
  const neighbors: number[] = [];
  if (r > 0) neighbors.push((r - 1) * size + c);
  if (r < size - 1) neighbors.push((r + 1) * size + c);
  if (c > 0) neighbors.push(r * size + (c - 1));
  if (c < size - 1) neighbors.push(r * size + (c + 1));
  return neighbors;
}

/** v1.4.25: board size derived from the board array (81 -> 9, 361 -> 19). */
export function goBoardSizeOf(board: (Color | null)[]): number {
  return Math.round(Math.sqrt(board.length)) || 9;
}

// Find a connected group of stones of same color
export function findGoGroup(board: (Color | null)[], startIdx: number): { stones: Set<number>; liberties: Set<number> } {
  const color = board[startIdx];
  if (!color) return { stones: new Set(), liberties: new Set() };

  const stones = new Set<number>([startIdx]);
  const liberties = new Set<number>();
  const queue = [startIdx];

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const neighbors = getGoNeighbors(curr, goBoardSizeOf(board));
    for (const n of neighbors) {
      if (board[n] === null) {
        liberties.add(n);
      } else if (board[n] === color && !stones.has(n)) {
        stones.add(n);
        queue.push(n);
      }
    }
  }

  return { stones, liberties };
}

// Function to calculate captured stones if player places a stone of 'color' at 'idx'
export function checkGoMove(board: (Color | null)[], idx: number, color: Color): { captures: Set<number>; isSuicide: boolean } {
  const tempBoard = [...board];
  tempBoard[idx] = color;

  const opponentCaptures = new Set<number>();
  
  // Check neighbors for opponent groups
  const neighbors = getGoNeighbors(idx, goBoardSizeOf(board));
  for (const n of neighbors) {
    const opColor = tempBoard[n];
    if (opColor && opColor !== color) {
      const group = findGoGroup(tempBoard, n);
      if (group.liberties.size === 0) {
        for (const s of group.stones) {
          opponentCaptures.add(s);
        }
      }
    }
  }

  // Remove captured opponent stones first
  for (const s of opponentCaptures) {
    tempBoard[s] = null;
  }

  // Check if player's own group has liberties now
  const ownGroup = findGoGroup(tempBoard, idx);
  const isSuicide = ownGroup.liberties.size === 0;

  return { captures: opponentCaptures, isSuicide };
}

// Check if a player has any legal moves left on the board
export function hasAnyGoLegalMove(board: (Color | null)[], color: Color): boolean {
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) {
      const { isSuicide } = checkGoMove(board, i, color);
      if (!isSuicide) {
        return true;
      }
    }
  }
  return false;
}

// Score calculation: Area scoring (stones + territory) + captured stones count
export function calculateGoWinnerAndScore(
  board: (Color | null)[],
  captures: Record<string, number>,
  players: any
): { winner: Color | 'draw'; scores: Record<Color, number>; lastAction: string } {
  const activeColors = Object.keys(players).filter(c => players[c as Color]) as Color[];
  if (activeColors.length === 0) {
    return { winner: 'draw', scores: {} as Record<Color, number>, lastAction: "No active players." };
  }

  // Count stones on board
  const stoneCounts: Record<Color, number> = { red: 0, green: 0, yellow: 0, blue: 0 };
  for (let i = 0; i < board.length; i++) {
    const color = board[i];
    if (color) {
      stoneCounts[color] = (stoneCounts[color] || 0) + 1;
    }
  }

  // Calculate territory using BFS for empty intersections
  const territoryScores: Record<Color, number> = { red: 0, green: 0, yellow: 0, blue: 0 };
  const visited = new Set<number>();

  for (let i = 0; i < board.length; i++) {
    if (board[i] === null && !visited.has(i)) {
      const region: number[] = [];
      const queue = [i];
      visited.add(i);
      let head = 0;
      const borderingColors = new Set<Color>();

      while (head < queue.length) {
        const curr = queue[head++];
        region.push(curr);
        const neighbors = getGoNeighbors(curr, goBoardSizeOf(board));
        for (const n of neighbors) {
          if (board[n] === null) {
            if (!visited.has(n)) {
              visited.add(n);
              queue.push(n);
            }
          } else if (board[n]) {
            borderingColors.add(board[n] as Color);
          }
        }
      }

      // If all bordering stones belong to exactly one active color
      const activeBorderingColors = Array.from(borderingColors).filter(c => activeColors.includes(c));
      if (activeBorderingColors.length === 1) {
        const uniqueColor = activeBorderingColors[0];
        territoryScores[uniqueColor] = (territoryScores[uniqueColor] || 0) + region.length;
      }
    }
  }

  // Total scores
  const finalScores: Record<Color, number> = { red: 0, green: 0, yellow: 0, blue: 0 };
  activeColors.forEach(c => {
    const stones = stoneCounts[c] || 0;
    const territory = territoryScores[c] || 0;
    const caps = captures[c] || 0;
    finalScores[c] = stones + territory + caps;
  });

  // Find max score
  let maxScore = -1;
  let winner: Color | 'draw' = 'draw';
  let isTie = false;

  for (const c of activeColors) {
    const score = finalScores[c];
    if (score > maxScore) {
      maxScore = score;
      winner = c;
      isTie = false;
    } else if (score === maxScore) {
      isTie = true;
    }
  }

  if (isTie) {
    winner = 'draw';
  }

  // Format details
  const scoreDetails = activeColors
    .map(c => {
      const name = players[c]?.name || c.toUpperCase();
      return `${name}: ${finalScores[c]} pts (Stones: ${stoneCounts[c]}, Terr: ${territoryScores[c]}, Caps: ${captures[c] || 0})`;
    })
    .join(', ');

  const lastAction = winner === 'draw'
    ? `Game Over! It's a DRAW. Scores: ${scoreDetails}`
    : `Game Over! ${players[winner]?.name || winner.toUpperCase()} wins! Scores: ${scoreDetails}`;

  return { winner, scores: finalScores, lastAction };
}
