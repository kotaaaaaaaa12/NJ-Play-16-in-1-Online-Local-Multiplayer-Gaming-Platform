import { Color } from '../../types';

export const ANIMAL_POOL = [
  'LION', 'TIGER', 'ZEBRA', 'PANDA', 'KOALA', 'LEMUR', 'COYOTE', 'WOLF',
  'BEAR', 'RABBIT', 'BEAVER', 'DEER', 'MOOSE', 'OTTER', 'BADGER', 'FOX',
  'SHEEP', 'GOAT', 'CAMEL', 'LLAMA', 'HORSE', 'DONKEY', 'MONKEY', 'GIBBON',
  'GORILLA', 'CHIMP', 'EAGLE', 'HAWK', 'FALCON', 'HERON', 'SWAN', 'DUCK',
  'OWL', 'PARROT', 'FROG', 'TOAD', 'TURTLE', 'LIZARD', 'SNAKE', 'SHARK',
  'DOLPHIN', 'WHALE', 'SEAL', 'WALRUS', 'OCTOPUS', 'CRAB', 'LOBSTER', 'SHRIMP'
];

// Pick 10 random animal names
export function generateRandomAnimalWords(): string[] {
  const shuffled = [...ANIMAL_POOL].sort(() => 0.5 - Math.random());
  const words = shuffled.slice(0, 10);
  // Ensure we sort them so larger words get placed first to minimize overlaps/failures in grid generation
  return words.sort((a, b) => b.length - a.length);
}

// Generate the 10x10 grid of characters containing the given word list
export function generateWordGrid(words: string[]): string[] {
  const size = 10;
  const grid = Array(100).fill('');

  for (const word of words) {
    let placed = false;
    let attempts = 0;
    while (!placed && attempts < 150) {
      attempts++;
      const dirX = Math.floor(Math.random() * 3) - 1;
      const dirY = Math.floor(Math.random() * 3) - 1;
      if (dirX === 0 && dirY === 0) continue;

      const startX = Math.floor(Math.random() * size);
      const startY = Math.floor(Math.random() * size);

      let x = startX;
      let y = startY;
      let possible = true;

      for (let i = 0; i < word.length; i++) {
        if (x < 0 || x >= size || y < 0 || y >= size) {
          possible = false;
          break;
        }
        const existing = grid[y * size + x];
        if (existing !== '' && existing !== word[i]) {
          possible = false;
          break;
        }
        x += dirX;
        y += dirY;
      }

      if (possible) {
        x = startX;
        y = startY;
        for (let i = 0; i < word.length; i++) {
          grid[y * size + x] = word[i];
          x += dirX;
          y += dirY;
        }
        placed = true;
      }
    }
  }

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < 100; i++) {
    if (grid[i] === '') {
      grid[i] = letters[Math.floor(Math.random() * letters.length)];
    }
  }
  return grid;
}

// Score and winner calculation handling draws and score details
export function calculateWordFinderWinner(
  wordScores: Record<Color, number>,
  players: any
): { winner: Color | 'draw'; winners: Color[]; lastAction: string } {
  const activeColors = Object.keys(players).filter(c => players[c as Color]) as Color[];
  if (activeColors.length === 0) {
    return { winner: 'draw', winners: [], lastAction: "No active players." };
  }

  // Sort ALL active players by score descending to get absolute rankings
  const rankedWinners = [...activeColors].sort((a, b) => {
    const scoreA = wordScores[a] || 0;
    const scoreB = wordScores[b] || 0;
    return scoreB - scoreA;
  });

  const maxScore = wordScores[rankedWinners[0]] || 0;
  const tiesForFirst = rankedWinners.filter(c => (wordScores[c] || 0) === maxScore);

  const scoreDetails = activeColors
    .map(c => {
      const name = players[c]?.name || c.toUpperCase();
      return `${name}: ${wordScores[c] || 0} pts`;
    })
    .join(', ');

  if (tiesForFirst.length === 1) {
    const w = tiesForFirst[0];
    const name = players[w]?.name || w.toUpperCase();
    return {
      winner: w,
      winners: rankedWinners,
      lastAction: `Game Over! ${name} wins with ${maxScore} points! Scores: ${scoreDetails}`
    };
  } else if (tiesForFirst.length > 1) {
    return {
      winner: 'draw',
      winners: rankedWinners,
      lastAction: `Game Over! It's a TIE between ${tiesForFirst.map(c => players[c]?.name || c.toUpperCase()).join(' & ')} with ${maxScore} points! Scores: ${scoreDetails}`
    };
  } else {
    return {
      winner: 'draw',
      winners: rankedWinners,
      lastAction: `Game Over! Draw game. Scores: ${scoreDetails}`
    };
  }
}

// Check if a list of indices forms a straight contiguous line prefix on a 10x10 grid
export function isValidLinePrefix(indices: number[]): boolean {
  if (indices.length <= 1) return true;
  const size = 10;
  const x0 = indices[0] % size;
  const y0 = Math.floor(indices[0] / size);

  const x1 = indices[1] % size;
  const y1 = Math.floor(indices[1] / size);

  const dx = x1 - x0;
  const dy = y1 - y0;

  // Step must be adjacent (1 cell away in any direction, and not both 0)
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) {
    return false;
  }

  for (let i = 1; i < indices.length; i++) {
    const xi = indices[i] % size;
    const yi = Math.floor(indices[i] / size);

    const expectedX = x0 + i * dx;
    const expectedY = y0 + i * dy;

    if (xi !== expectedX || yi !== expectedY) {
      return false;
    }
  }
  return true;
}

// Check if a list of indices forms a valid straight contiguous line spelling the target word
export function isValidWordLine(indices: number[], grid: string[], targetWord: string): boolean {
  if (!indices || !Array.isArray(indices) || indices.length !== targetWord.length) {
    return false;
  }

  // Check if spelled word matches the target word
  const spelled = indices.map(idx => grid[idx]).join('').toUpperCase();
  if (spelled !== targetWord.toUpperCase()) {
    return false;
  }

  return isValidLinePrefix(indices);
}

