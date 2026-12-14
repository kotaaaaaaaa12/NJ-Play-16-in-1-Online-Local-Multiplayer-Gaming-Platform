import type { Translations } from '../lib/i18n';

interface BoardSkin {
  key: string;
  name: string;
  nameKey: keyof Translations;
  price: number;
  desc: string;
  previewClass: string;
}

export const BOARD_SKINS_LIST: BoardSkin[] = [
  {
    key: 'classic',
    name: 'Default Cyber Canvas',
    nameKey: 'product_board_classic',
    price: 0,
    desc: 'The original crisp NJ Play arcade board with high-contrast color quadrants.',
    previewClass: 'bg-slate-900 border-slate-700 text-slate-300',
  },
  {
    key: 'marble',
    name: 'Royal Roman Marble',
    nameKey: 'product_board_marble',
    price: 600,
    desc: 'Carrara white marble with gold leaf filigree and polished brass trims.',
    previewClass: 'bg-white border-yellow-500 text-[#0f172a] shadow-[0_0_15px_rgba(234,179,8,0.3)]',
  },
  {
    key: 'cyberpunk',
    name: 'Neon Tokyo Grid',
    nameKey: 'product_board_cyberpunk',
    price: 800,
    desc: 'Dark synthwave grid with radiant electric cyan & magenta neon pathways.',
    previewClass: 'bg-black border-cyan-400 text-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.5)]',
  },
  {
    key: 'cosmic',
    name: 'Astral Deep Space',
    nameKey: 'product_board_cosmic',
    price: 1000,
    desc: 'Swirling deep space galaxy with orbiting stellar dust and purple nebulae.',
    previewClass: 'bg-indigo-950 border-fuchsia-500 text-fuchsia-300 shadow-[0_0_20px_rgba(217,70,239,0.5)]',
  },
  {
    key: 'diamond',
    name: 'Diamond Platinum Elite',
    nameKey: 'product_board_diamond',
    price: 1500,
    desc: 'Ultra-luxury diamond facets with platinum bezels and crystalline reflections.',
    previewClass: 'bg-gradient-to-tr from-slate-100 to-cyan-100 border-cyan-300 text-cyan-800 shadow-[0_0_25px_rgba(6,182,212,0.6)]',
  },
  {
    key: 'crimson',
    name: 'Crimson Dragon Arena',
    nameKey: 'product_board_crimson',
    price: 1200,
    desc: 'Volcanic obsidian battleground with glowing red dragon runes and ember tracks.',
    previewClass: 'bg-neutral-950 border-rose-600 text-rose-300 shadow-[0_0_20px_rgba(225,29,72,0.5)]',
  },
  {
    key: 'emerald',
    name: 'Enchanted Emerald Forest',
    nameKey: 'product_board_emerald',
    price: 1100,
    desc: 'Deep mystic jade forest floor adorned with glowing fairy light pathways.',
    previewClass: 'bg-emerald-950 border-emerald-400 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.5)]',
  }
];

// v1.4.14: checkers square colours per board skin. Board.tsx passes
// the equipped skin key down as a prop; before this the squares were
// hard-coded in CheckersBoard and never changed with the skin (only
// the border around the board did). Classic keeps the original
// colours. Chess/shogi boards are handled separately with board
// images (lichess/lishogi), not skin colours.
export interface SquareColors {
  light: string;
  dark: string;
}

const THEMED_SQUARE_COLORS: Record<string, SquareColors> = {
  marble: { light: '#F5EFE3', dark: '#C2A36B' },
  cyberpunk: { light: '#164E63', dark: '#0A0F1E' },
  cosmic: { light: '#5B4B8A', dark: '#2E2157' },
  diamond: { light: '#F4FAFC', dark: '#8FC3D9' },
  crimson: { light: '#8A2432', dark: '#20060B' },
  emerald: { light: '#D1FAE5', dark: '#047857' },
};

export const CHECKERS_SQUARE_COLORS: Record<string, SquareColors> = {
  classic: { light: '#d2b48c', dark: '#3a2012' },
  ...THEMED_SQUARE_COLORS,
};

// v1.4.29: shared skin tokens for the boards that previously ignored
// the equipped board skin entirely (memory / dots / connect4 / xox /
// bingo / find / word / quoridor / sos / mahjong). Colours are aligned
// with the existing per-game palettes (checkers squares, go/gomoku
// boards, reversi felt, snakes cells). Games treat `classic` as "no
// skin" and keep their original hard-coded classes pixel-identical;
// only the six themed skins override via these tokens.
export interface BoardSkinTokens {
  /** Board background. */
  surface: string;
  /** Cell / inner panel background. */
  surfaceAlt: string;
  /** Hover background for interactive cells. */
  surfaceHover: string;
  /** Saturated frame / felt edge colour. */
  deep: string;
  border: string;
  line: string;
  /** Highlights: drawn cells, selection, card backs. */
  accent: string;
  /** Text on accent. */
  accentText: string;
  /** Main text on surface / surfaceAlt. */
  text: string;
  textMuted: string;
  isLight: boolean;
}

export const BOARD_SKIN_TOKENS: Record<string, BoardSkinTokens> = {
  classic: {
    surface: '#020617', surfaceAlt: '#0f172a', surfaceHover: '#1e293b',
    deep: '#312e81', border: '#1e293b', line: 'rgba(99,102,241,0.4)',
    accent: '#4f46e5', accentText: '#ffffff', text: '#e2e8f0',
    textMuted: '#94a3b8', isLight: false,
  },
  marble: {
    surface: '#f5efe3', surfaceAlt: '#e7dcc3', surfaceHover: '#fffcf5',
    deep: '#b08d4f', border: '#c2a36b', line: 'rgba(169,138,82,0.55)',
    accent: '#8a6d3b', accentText: '#fff8ec', text: '#4a3a1a',
    textMuted: '#8a6d3b', isLight: true,
  },
  cyberpunk: {
    surface: '#0a0f1e', surfaceAlt: '#0f2e3d', surfaceHover: '#164e63',
    deep: '#164e63', border: '#164e63', line: 'rgba(34,211,238,0.4)',
    accent: '#0891b2', accentText: '#ecfeff', text: '#a5f3fc',
    textMuted: '#67e8f9', isLight: false,
  },
  cosmic: {
    surface: '#2e2157', surfaceAlt: '#453373', surfaceHover: '#5b4b8a',
    deep: '#453373', border: '#5b4b8a', line: 'rgba(196,181,253,0.4)',
    accent: '#7c3aed', accentText: '#ede9fe', text: '#ddd6fe',
    textMuted: '#c4b5fd', isLight: false,
  },
  diamond: {
    surface: '#eaf6fa', surfaceAlt: '#d9eef5', surfaceHover: '#ffffff',
    deep: '#8fc3d9', border: '#8fc3d9', line: 'rgba(111,168,191,0.55)',
    accent: '#4a7c94', accentText: '#f4fafc', text: '#2c5a70',
    textMuted: '#4a7c94', isLight: true,
  },
  crimson: {
    surface: '#2a0810', surfaceAlt: '#3a0a12', surfaceHover: '#8a2432',
    deep: '#8a2432', border: '#8a2432', line: 'rgba(251,113,133,0.35)',
    accent: '#be123c', accentText: '#fff1f2', text: '#fecdd3',
    textMuted: '#fda4af', isLight: false,
  },
  emerald: {
    surface: '#d1fae5', surfaceAlt: '#a7f3d0', surfaceHover: '#ecfdf5',
    deep: '#065f46', border: '#047857', line: 'rgba(4,120,87,0.45)',
    accent: '#047857', accentText: '#ecfdf5', text: '#065f46',
    textMuted: '#047857', isLight: true,
  },
};

/**
 * Tokens for a themed skin, or null for classic/unknown — null means
 * "keep the board's original hard-coded colours".
 */
export function themedSkinTokens(boardTheme?: string): BoardSkinTokens | null {
  if (!boardTheme || boardTheme === 'classic') return null;
  return BOARD_SKIN_TOKENS[boardTheme] ?? null;
}
