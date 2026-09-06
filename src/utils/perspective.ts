import { Color } from '../types';

export type PositionSlot = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

/**
 * Returns the mapping of position slots (topLeft, topRight, bottomLeft, bottomRight)
 * to player colors for the given local player color.
 *
 * Default layout:
 *   TopLeft: GREEN
 *   TopRight: YELLOW
 *   BottomLeft: RED
 *   BottomRight: BLUE
 *
 * Examples according to specification:
 * - If local player is RED (or null/offline/spectator):
 *     TopLeft: GREEN | TopRight: YELLOW | BottomLeft: RED (You) | BottomRight: BLUE
 * - If local player is BLUE:
 *     TopLeft: GREEN | TopRight: YELLOW | BottomLeft: RED | BottomRight: BLUE (You)
 * - If local player is GREEN:
 *     TopLeft: RED | TopRight: YELLOW | BottomLeft: GREEN (You) | BottomRight: BLUE
 * - If local player is YELLOW:
 *     TopLeft: GREEN | TopRight: RED | BottomLeft: BLUE | BottomRight: YELLOW (You)
 */
export function getSeatingMap(localColor?: Color | null): Record<PositionSlot, Color> {
  if (localColor === 'green') {
    return {
      bottomLeft: 'green',
      topLeft: 'yellow',
      topRight: 'blue',
      bottomRight: 'red',
    };
  }
  if (localColor === 'yellow') {
    return {
      bottomLeft: 'yellow',
      topLeft: 'blue',
      topRight: 'red',
      bottomRight: 'green',
    };
  }
  if (localColor === 'blue') {
    return {
      bottomLeft: 'blue',
      topLeft: 'red',
      topRight: 'green',
      bottomRight: 'yellow',
    };
  }
  // Default (red or null / offline / spectator)
  return {
    bottomLeft: 'red',
    topLeft: 'green',
    topRight: 'yellow',
    bottomRight: 'blue',
  };
}

/**
 * Returns badge center coordinates for floating emoji / reaction animations based on seating layout.
 */
export function getBadgeCenters(localColor?: Color | null): Record<Color, { x: string; y: string }> {
  const seating = getSeatingMap(localColor);
  const slotCoords: Record<PositionSlot, { x: string; y: string }> = {
    topLeft: { x: "10%", y: "-5%" },
    topRight: { x: "90%", y: "-5%" },
    bottomLeft: { x: "10%", y: "105%" },
    bottomRight: { x: "90%", y: "105%" },
  };

  const result: Record<Color, { x: string; y: string }> = {
    green: slotCoords.topLeft,
    yellow: slotCoords.topRight,
    red: slotCoords.bottomLeft,
    blue: slotCoords.bottomRight,
  };

  (Object.keys(seating) as PositionSlot[]).forEach((slot) => {
    const color = seating[slot];
    result[color] = slotCoords[slot];
  });

  return result;
}
