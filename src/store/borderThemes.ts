import type { Translations } from '../lib/i18n';

interface BorderSkin {
  key: string;
  name: string;
  nameKey: keyof Translations;
  price: number;
  desc: string;
  previewClass: string;
  colors?: { bg: string; border: string };
}

export const BORDER_SKINS_LIST: BorderSkin[] = [
  {
    key: 'classic',
    name: 'Classic Border Frame',
    nameKey: 'product_border_classic',
    price: 0,
    desc: 'The original default game frame.',
    previewClass: 'bg-slate-900 border-slate-700 text-slate-300',
    colors: { bg: '#0f172a', border: '#1e293b' }
  },
  {
    key: 'wooden-oak',
    name: 'Classic Oak Wood',
    nameKey: 'product_border_wooden_oak',
    price: 1500,
    desc: 'Warm honey-gold oak timber theme with golden brass borders.',
    previewClass: 'bg-[#4a2f1b] border-[#8b5a2b] text-[#ffebcd]',
    colors: { bg: '#4a2f1b', border: '#8b5a2b' }
  },
  {
    key: 'wooden-walnut',
    name: 'Dark Walnut Wood',
    nameKey: 'product_border_wooden_walnut',
    price: 1800,
    desc: 'Rich deep chocolate walnut timber theme with premium copper borders.',
    previewClass: 'bg-[#2b190f] border-[#50311e] text-[#eeddc5]',
    colors: { bg: '#2b190f', border: '#50311e' }
  },
  {
    key: 'wooden-mahogany',
    name: 'Royal Mahogany',
    nameKey: 'product_border_wooden_mahogany',
    price: 2200,
    desc: 'Regal reddish-brown mahogany wood theme with gold boundaries.',
    previewClass: 'bg-[#3b1414] border-[#732222] text-[#faebd7]',
    colors: { bg: '#3b1414', border: '#732222' }
  },
  {
    key: 'wooden-pine',
    name: 'Rustic Pine Wood',
    nameKey: 'product_border_wooden_pine',
    price: 2500,
    desc: 'Cozy honey-amber forest pine timber theme with soft wooden boundaries.',
    previewClass: 'bg-[#553e25] border-[#8b7355] text-[#fffdd0]',
    colors: { bg: '#553e25', border: '#8b7355' }
  },
  {
    key: 'wooden-ebony',
    name: 'Ebony Timber',
    nameKey: 'product_border_wooden_ebony',
    price: 3000,
    desc: 'Mystical charcoal-black polished ebony wood theme with dark boundaries.',
    previewClass: 'bg-[#1a1919] border-[#333232] text-[#e5e5e5]',
    colors: { bg: '#1a1919', border: '#333232' }
  },
];
