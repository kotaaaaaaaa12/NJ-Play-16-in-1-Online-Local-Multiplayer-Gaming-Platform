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
