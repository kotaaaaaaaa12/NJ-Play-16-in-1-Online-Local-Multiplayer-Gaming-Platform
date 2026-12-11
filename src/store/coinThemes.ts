import type { Translations } from '../lib/i18n';

interface CoinSkin {
  key: string;
  name: string;
  nameKey: keyof Translations;
  price: number;
  desc: string;
  previewClass: string;
}

export const COIN_SKINS_LIST: CoinSkin[] = [
  { key: 'classic', name: 'Standard Gloss', nameKey: 'product_coin_classic', price: 0, desc: 'Classic vibrant tokens with glossy acrylic border overlays', previewClass: 'bg-slate-900 border-slate-700 text-slate-300' },
  { key: 'golden', name: 'Solid Oro Gold', nameKey: 'product_coin_golden', price: 600, desc: 'Heavy 24K gold-embossed medallion tokens for champion players', previewClass: 'bg-gradient-to-tr from-amber-500 to-yellow-300 border-yellow-400 text-black shadow-[0_0_15px_rgba(245,158,11,0.5)]' },
  { key: 'shield', name: 'Holo Power Shield', nameKey: 'product_coin_shield', price: 500, desc: 'Holographic energy shield borders with futuristic matrix runes', previewClass: 'bg-slate-900 border-cyan-400 text-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.5)]' },
  { key: 'cosmic', name: 'Galactic Nebula Core', nameKey: 'product_coin_cosmic', price: 800, desc: 'Animated celestial stars orbit inside a miniature galaxy singularity', previewClass: 'bg-gradient-to-tr from-indigo-950 to-purple-800 border-purple-500 text-fuchsia-100 shadow-[0_0_15px_rgba(168,85,247,0.5)]' },
  { key: 'diamond', name: 'Flawless Diamond', nameKey: 'product_coin_diamond', price: 1000, desc: 'Crystal-clear luxury cut gemstone with brilliant spectral reflections', previewClass: 'bg-gradient-to-tr from-slate-100 to-cyan-100 border-cyan-300 text-cyan-700 shadow-[0_0_20px_rgba(6,182,212,0.6)]' },
  { key: 'dragon', name: 'Dragon Soul Orb', nameKey: 'product_coin_dragon', price: 900, desc: 'Smoldering crimson dragon eye sealed in volcanic glass', previewClass: 'bg-gradient-to-tr from-rose-950 to-red-600 border-orange-500 text-orange-200 shadow-[0_0_15px_rgba(249,115,22,0.6)]' }
];
