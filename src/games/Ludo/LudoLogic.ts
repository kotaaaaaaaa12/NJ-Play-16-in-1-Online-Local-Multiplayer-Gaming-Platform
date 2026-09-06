import { Color } from '../../types';

// Outer circular loop path coordinates (52 tiles, starting clockwise from top-left arm)
export const outerPath: { x: number; y: number }[] = [
  { x: 0, y: 6 },  // 0
  { x: 1, y: 6 },  // 1
  { x: 2, y: 6 },  // 2 (Safe star)
  { x: 3, y: 6 },  // 3
  { x: 4, y: 6 },  // 4
  { x: 5, y: 6 },  // 5
  
  { x: 6, y: 5 },  // 6
  { x: 6, y: 4 },  // 7
  { x: 6, y: 3 },  // 8
  { x: 6, y: 2 },  // 9
  { x: 6, y: 1 },  // 10 (Green start)
  { x: 6, y: 0 },  // 11
  
  { x: 7, y: 0 },  // 12
  
  { x: 8, y: 0 },  // 13
  { x: 8, y: 1 },  // 14 (Yellow start)
  { x: 8, y: 2 },  // 15 (Safe star)
  { x: 8, y: 3 },  // 16
  { x: 8, y: 4 },  // 17
  { x: 8, y: 5 },  // 18
  
  { x: 9, y: 6 },  // 19
  { x: 10, y: 6 }, // 20
  { x: 11, y: 6 }, // 21
  { x: 12, y: 6 }, // 22
  { x: 13, y: 6 }, // 23
  { x: 14, y: 6 }, // 24
  
  { x: 14, y: 7 }, // 25
  
  { x: 14, y: 8 }, // 26
  { x: 13, y: 8 }, // 27 (Blue start)
  { x: 12, y: 8 }, // 28 (Safe star)
  { x: 11, y: 8 }, // 29
  { x: 10, y: 8 }, // 30
  { x: 9, y: 8 },  // 31
  
  { x: 8, y: 9 },  // 32
  { x: 8, y: 10 }, // 33
  { x: 8, y: 11 }, // 34
  { x: 8, y: 12 }, // 35
  { x: 8, y: 13 }, // 36
  { x: 8, y: 14 }, // 37
  
  { x: 7, y: 14 }, // 38
  
  { x: 6, y: 14 }, // 39
  { x: 6, y: 13 }, // 40 (Red start)
  { x: 6, y: 12 }, // 41 (Safe star)
  { x: 6, y: 11 }, // 42
  { x: 6, y: 10 }, // 43
  { x: 6, y: 9 },  // 44
  
  { x: 5, y: 8 },  // 45
  { x: 4, y: 8 },  // 46
  { x: 3, y: 8 },  // 47
  { x: 2, y: 8 },  // 48
  { x: 1, y: 8 },  // 49
  { x: 0, y: 8 },  // 50
  
  { x: 0, y: 7 }   // 51
];

// Map of start indices on the outer path
export const startIndexMap: Partial<Record<Color, number>> = {
  green: 1,
  yellow: 14,
  blue: 27,
  red: 40,
};

// Safe squares on the board (cannot be captured here)
export const safeCoordinates: { x: number; y: number }[] = [
  { x: 6, y: 13 }, // Red start
  { x: 1, y: 6 },  // Green start
  { x: 8, y: 1 },  // Yellow start
  { x: 13, y: 8 }, // Blue start
  { x: 2, y: 8 },  // Star Left (Bottom of green left arm)
  { x: 6, y: 2 },  // Star Top (Left of yellow top arm)
  { x: 12, y: 6 }, // Star Right (Top of blue right arm)
  { x: 8, y: 12 }, // Star Bottom (Right of red bottom arm)
];

export function isSafeCell(x: number, y: number): boolean {
  return safeCoordinates.some(cell => cell.x === x && cell.y === y);
}

// Token base yard coordinates (spots where tokens sit when at index -1)
export const baseYardSpots: Partial<Record<Color, { x: number; y: number }[]>> = {
  green: [
    { x: 1.5, y: 1.5 },
    { x: 3.5, y: 1.5 },
    { x: 1.5, y: 3.5 },
    { x: 3.5, y: 3.5 }
  ],
  yellow: [
    { x: 10.5, y: 1.5 },
    { x: 12.5, y: 1.5 },
    { x: 10.5, y: 3.5 },
    { x: 12.5, y: 3.5 }
  ],
  blue: [
    { x: 10.5, y: 10.5 },
    { x: 12.5, y: 10.5 },
    { x: 10.5, y: 12.5 },
    { x: 12.5, y: 12.5 }
  ],
  red: [
    { x: 1.5, y: 10.5 },
    { x: 3.5, y: 10.5 },
    { x: 1.5, y: 12.5 },
    { x: 3.5, y: 12.5 }
  ]
};

// Returns the full 57-step coordinates path for a given player color.
// Index 0 is starting path tile, 50 is final round, 51-55 are home stretch, 56 is the final triangle.
export function getPlayerPath(color: Color): { x: number; y: number }[] {
  const path: { x: number; y: number }[] = [];
  let startIndex = 0;
  let homeRun: { x: number; y: number }[] = [];
  let finalHome = { x: 7, y: 7 };

  if (color === 'green') {
    startIndex = 1; // green starting tile on outer loop is index 1
    homeRun = [
      { x: 1, y: 7 },
      { x: 2, y: 7 },
      { x: 3, y: 7 },
      { x: 4, y: 7 },
      { x: 5, y: 7 }
    ];
    finalHome = { x: 6, y: 7 };
  } else if (color === 'yellow') {
    startIndex = 14; // yellow starting tile is index 14
    homeRun = [
      { x: 7, y: 1 },
      { x: 7, y: 2 },
      { x: 7, y: 3 },
      { x: 7, y: 4 },
      { x: 7, y: 5 }
    ];
    finalHome = { x: 7, y: 6 };
  } else if (color === 'blue') {
    startIndex = 27; // blue starting tile is index 27
    homeRun = [
      { x: 13, y: 7 },
      { x: 12, y: 7 },
      { x: 11, y: 7 },
      { x: 10, y: 7 },
      { x: 9, y: 7 }
    ];
    finalHome = { x: 8, y: 7 };
  } else if (color === 'red') {
    startIndex = 40; // red starting tile is index 40
    homeRun = [
      { x: 7, y: 13 },
      { x: 7, y: 12 },
      { x: 7, y: 11 },
      { x: 7, y: 10 },
      { x: 7, y: 9 }
    ];
    finalHome = { x: 7, y: 8 };
  }

  // Circle around exactly 51 outer track tiles
  for (let i = 0; i < 51; i++) {
    const idx = (startIndex + i) % 52;
    path.push(outerPath[idx]);
  }

  // Home run stretch (5 tiles)
  path.push(...homeRun);

  // Final center slot
  path.push(finalHome);

  return path;
}

// Full pre-cached color paths
export const playerPaths: Partial<Record<Color, { x: number; y: number }[]>> = {
  green: getPlayerPath('green'),
  yellow: getPlayerPath('yellow'),
  blue: getPlayerPath('blue'),
  red: getPlayerPath('red')
};

export function getStartIndex(color: Color): number {
  if (color === 'green') return 1;
  if (color === 'yellow') return 14;
  if (color === 'blue') return 27;
  if (color === 'red') return 40;
  return 0;
}

// Utility to get coordinate for a token
export function getTokenCoordinate(color: Color, tokenId: number, stepIndex: number, isLoopingFallback: boolean = false): { x: number; y: number } {
  if (stepIndex === undefined || stepIndex === null || isNaN(stepIndex)) {
    return baseYardSpots[color]?.[tokenId] || { x: 0, y: 0 };
  }
  if (stepIndex === -1) {
    return baseYardSpots[color]?.[tokenId] || { x: 0, y: 0 };
  }
  
  if (isLoopingFallback && stepIndex > 50) {
    const sIndex = getStartIndex(color);
    // stepIndex 51 should be tracking to the next tile in outerPath, not home stretch
    const outerIdx = (sIndex + stepIndex) % 52;
    return outerPath[outerIdx] || { x: 0, y: 0 };
  }

  // Clamp boundaries just in case
  const path = playerPaths[color];
  if (!path || path.length === 0) {
    return { x: 0, y: 0 };
  }
  const index = Math.min(Math.max(stepIndex, 0), path.length - 1);
  return path[index] || { x: 0, y: 0 };
}
