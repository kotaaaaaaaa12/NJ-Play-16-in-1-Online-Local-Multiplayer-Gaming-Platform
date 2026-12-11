import type { Translations } from '../lib/i18n';

interface DiceSkin {
  key: string;
  name: string;
  nameKey: keyof Translations;
  price: number;
  desc: string;
  previewClass: string;
}

export const DICE_SKINS_LIST: DiceSkin[] = [
  {
    key: 'classic',
    name: 'Classic Wood',
    nameKey: 'product_dice_classic',
    price: 0,
    desc: 'Original polished Ludo wooden dice with authentic lacquer finish.',
    previewClass: 'bg-slate-900 border-slate-700 text-slate-300'
  },
  {
    key: 'golden',
    name: 'Imperial Gold',
    nameKey: 'product_dice_golden',
    price: 500,
    desc: 'Pure gold-plated cube with reflective metallic sheen and white pips.',
    previewClass: 'bg-gradient-to-tr from-amber-500 to-yellow-300 border-yellow-400 text-black shadow-[0_0_15px_rgba(245,158,11,0.5)]'
  },
  {
    key: 'laser',
    name: 'Cyber Neon',
    nameKey: 'product_dice_laser',
    price: 650,
    desc: 'Midnight obsidian casing infused with pulsing electric cyan neon lines.',
    previewClass: 'bg-slate-950 border-cyan-400 text-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.6)]'
  },
  {
    key: 'cosmic',
    name: 'Galactic Nebula',
    nameKey: 'product_dice_cosmic',
    price: 800,
    desc: 'Forged from stardust with deep cosmic purple nebula swirls and pink pips.',
    previewClass: 'bg-gradient-to-tr from-indigo-950 via-purple-900 to-fuchsia-800 border-fuchsia-400 text-fuchsia-300 shadow-[0_0_15px_rgba(217,70,239,0.5)]'
  },
  {
    key: 'crimson',
    name: 'Dragon Fire Ruby',
    nameKey: 'product_dice_crimson',
    price: 900,
    desc: 'Smoldering crimson dragon scale cube that blazes with volcanic ember.',
    previewClass: 'bg-gradient-to-tr from-rose-950 via-red-900 to-orange-700 border-orange-500 text-orange-200 shadow-[0_0_15px_rgba(249,115,22,0.6)]'
  },
  {
    key: 'emerald',
    name: 'Matrix Emerald',
    nameKey: 'product_dice_emerald',
    price: 1000,
    desc: 'Glowing radioactive emerald crystal with high-tech matrix lines.',
    previewClass: 'bg-gradient-to-br from-emerald-950 via-emerald-800 to-green-600 border-emerald-400 text-emerald-200 shadow-[0_0_15px_rgba(16,185,129,0.6)]'
  },
  {
    key: 'sapphire',
    name: 'Deep Ice Sapphire',
    nameKey: 'product_dice_sapphire',
    price: 1100,
    desc: 'Carved from an ancient glacial iceberg with crystal-blue illumination.',
    previewClass: 'bg-gradient-to-tr from-blue-950 via-cyan-900 to-sky-600 border-cyan-300 text-cyan-100 shadow-[0_0_15px_rgba(6,182,212,0.6)]'
  },
  {
    key: 'amethyst',
    name: 'Royal Amethyst',
    nameKey: 'product_dice_amethyst',
    price: 1200,
    desc: 'Mystic royal purple quartz infused with shimmering arcane enchantments.',
    previewClass: 'bg-gradient-to-tr from-purple-950 via-fuchsia-900 to-purple-600 border-fuchsia-400 text-purple-200 shadow-[0_0_15px_rgba(168,85,247,0.6)]'
  },
  {
    key: 'lava',
    name: 'Infernal Magma',
    nameKey: 'product_dice_lava',
    price: 1350,
    desc: 'Molten magma cracks pulsing with fiery molten rock energy.',
    previewClass: 'bg-gradient-to-br from-neutral-950 to-red-950 border-orange-500 text-orange-400 shadow-[0_0_15px_rgba(234,88,12,0.7)]'
  },
  {
    key: 'void',
    name: 'Dark Void Obsidian',
    nameKey: 'product_dice_void',
    price: 1500,
    desc: 'Singularity black hole cube absorbing all ambient light with stealth gray pips.',
    previewClass: 'bg-black border-neutral-700 text-neutral-400 shadow-[0_0_15px_rgba(255,255,255,0.15)]'
  },
  {
    key: 'ghost',
    name: 'Spectral Phantom',
    nameKey: 'product_dice_ghost',
    price: 1600,
    desc: 'Translucent ethereal frost glass with ghostly shimmering aura.',
    previewClass: 'bg-slate-100/90 border-white text-slate-700 shadow-[0_0_20px_rgba(255,255,255,0.8)]'
  },
  {
    key: 'iron',
    name: 'Blacksmith Forged Iron',
    nameKey: 'product_dice_iron',
    price: 450,
    desc: 'Heavy industrial battle-worn steel with engraved rivets.',
    previewClass: 'bg-gradient-to-br from-slate-700 to-neutral-800 border-slate-400 text-slate-200'
  },
  {
    key: 'toxic',
    name: 'Bio-Toxic Sludge',
    nameKey: 'product_dice_toxic',
    price: 600,
    desc: 'Hazardous bio-weapon cube leaking neon-green acid.',
    previewClass: 'bg-gradient-to-tr from-green-950 to-lime-600 border-lime-400 text-lime-100 shadow-[0_0_15px_rgba(132,204,22,0.6)]'
  },
  {
    key: 'bone',
    name: 'Ancient Rune Bone',
    nameKey: 'product_dice_bone',
    price: 750,
    desc: 'Polished fossil ivory with carved runic symbols.',
    previewClass: 'bg-[#e3dac9] border-[#8f7b60] text-[#5c4d3c]'
  }
];
