// Mahjong client helpers: parsing the server's majiang-core strings.
//
// Hand strings (Shoupai): concealed tiles grouped by suit
// ('m123p456s789z1122'), the drawn tile appended as its own token
// ('...z1122m5'), melds after commas ('...,s1-23,z222='), a trailing
// '*' when riichi is declared. Other players' concealed tiles arrive
// masked as '_' per tile. Meld (mianzi) strings put a direction
// marker after the called tile: '-' kamicha, '=' toimen, '+'
// shimocha; kakan appends the added tile after the marker
// ('m111-1'); ankan has no marker ('m1111').

export type MahjongMovePayload =
  | { type: 'discard'; pai: string; riichi?: boolean; tsumogiri?: boolean }
  | { type: 'tsumo' }
  | { type: 'kan'; mianzi: string }
  | { type: 'kyuushu' }
  | { type: 'claim'; action: 'ron' | 'pon' | 'kan' | 'chi' | 'pass'; mianzi?: string }
  | { type: 'nextRound' };

export interface ParsedMeld {
  raw: string;
  /** Tiles in display order (suit+digit ids). */
  tiles: string[];
  /** Index of the called tile (rendered sideways), -1 for ankan. */
  calledIndex: number;
  /** Kakan added tile, rendered stacked on the called tile. */
  addedTile: string | null;
  isKan: boolean;
}

export interface ParsedHand {
  /** Concealed tile ids ('_' entries when masked). */
  concealed: string[];
  /** The just-drawn tile, split out of `concealed` when known. */
  drawn: string | null;
  melds: ParsedMeld[];
  riichi: boolean;
  masked: boolean;
}

export function parseMeld(raw: string): ParsedMeld {
  const suit = raw[0];
  const tiles: string[] = [];
  let calledIndex = -1;
  let addedTile: string | null = null;
  let seenMarker = false;
  for (const ch of raw.slice(1)) {
    if (ch === '-' || ch === '=' || ch === '+') {
      seenMarker = true;
      calledIndex = tiles.length - 1;
    } else if (/\d/.test(ch)) {
      if (seenMarker && tiles.length >= 3) {
        // Kakan: the tile after the marker is the added one.
        addedTile = suit + ch;
      } else {
        tiles.push(suit + ch);
      }
    }
  }
  return {
    raw,
    tiles,
    calledIndex,
    addedTile,
    isKan: tiles.length === 4 || addedTile !== null,
  };
}

/**
 * Parse a Shoupai hand string. `drawnTile` (the viewer's own drawn
 * tile from state) is split out of the concealed tiles so the UI can
 * show it apart; it only splits when the hand really holds a drawn
 * tile (concealed count % 3 === 2) and the string ends with it.
 */
export function parseHand(handStr: string, drawnTile?: string | null): ParsedHand {
  const parts = (handStr || '').split(',');
  let concealedStr = parts[0] || '';
  const riichi = concealedStr.includes('*') || (handStr || '').endsWith('*');
  concealedStr = concealedStr.replace(/\*/g, '');
  const melds = parts.slice(1).filter(Boolean).map((m) => parseMeld(m.replace(/\*/g, '')));

  const concealed: string[] = [];
  let masked = false;
  const tokenRe = /([mpsz])(\d+)|(_+)/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(concealedStr)) !== null) {
    if (match[3]) {
      masked = true;
      for (let i = 0; i < match[3].length; i++) concealed.push('_');
    } else {
      for (const d of match[2]) concealed.push(match[1] + d);
    }
  }

  let drawn: string | null = null;
  if (
    drawnTile
    && !masked
    && concealed.length % 3 === 2
    && concealed[concealed.length - 1] === drawnTile
  ) {
    drawn = concealed.pop() as string;
  }
  return { concealed, drawn, melds, riichi, masked };
}

/** Tile id -> image path. Anything that is not a real tile id
    ('_', '', markers, 'z0', ...) falls back to the tile back so a
    bad value can never request a non-existent image (Kotaro saw
    broken-image '?' tiles on iPad, 2026-12-14). */
export function isTileId(pai: string): boolean {
  return /^[mps][0-9]$/.test(pai) || /^z[1-7]$/.test(pai);
}
export function tileImgSrc(pai: string): string {
  if (!isTileId(pai)) return '/mahjong/tiles/back.svg';
  return `/mahjong/tiles/${pai}.svg`;
}

/** Seat wind index 0=East .. 3=North for a seat given the dealer. */
export function seatWind(seat: number, dealer: number): number {
  return (seat - dealer + 4) % 4;
}

export const SEAT_COLORS = ['red', 'green', 'yellow', 'blue'] as const;
