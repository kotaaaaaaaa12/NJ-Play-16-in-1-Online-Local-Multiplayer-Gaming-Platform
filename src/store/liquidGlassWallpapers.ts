// Liquid Glass wallpaper picker (v1.2.21).
// The Liquid Glass theme is translucent, so the colour behind the panels
// IS the theme. Only Liquid Glass gets a choosable wallpaper — every other
// theme keeps its fixed backdrop. The choice is stored in localStorage
// (per device, like the theme selection itself) and applied three ways:
//   1. index.html sets --lg-wallpaper before first paint (no flash),
//   2. src/index.css reads var(--lg-wallpaper) for the body gradient,
//   3. AnimatedBackground reads it for its base gradient + orb colours.
// Changes dispatch 'liquidGlassWallpaperChanged' so the background updates
// live without a reload.

import type { Translations } from '../lib/i18n';

export interface LiquidGlassWallpaper {
  key: string;
  name: string;
  nameKey: keyof Translations;
  /** CSS background for the body + AnimatedBackground base layer. */
  gradient: string;
  /** Orb colours for AnimatedBackground (Tailwind bg classes). */
  orbs: [string, string, string, string];
  /** Swatch shown in the picker. */
  previewClass: string;
  /** Accent colour for .btn-accent under Liquid Glass (v1.3.8). */
  accent: string;
}

export const LIQUID_GLASS_WALLPAPERS: LiquidGlassWallpaper[] = [
  {
    key: 'aurora',
    name: 'Aurora',
    nameKey: 'product_wallpaper_aurora',
    gradient: 'linear-gradient(135deg,#c084fc 0%,#f472b6 30%,#818cf8 60%,#22d3ee 100%)',
    orbs: ['bg-white', 'bg-fuchsia-300', 'bg-violet-300', 'bg-cyan-300'],
    previewClass: 'bg-gradient-to-br from-violet-500 via-fuchsia-400 to-cyan-400',
    accent: '#9333ea',
  },
  {
    key: 'sunset',
    name: 'Sunset',
    nameKey: 'product_wallpaper_sunset',
    gradient: 'linear-gradient(135deg,#fbbf24 0%,#f97316 35%,#ef4444 65%,#a855f7 100%)',
    orbs: ['bg-white', 'bg-amber-300', 'bg-orange-300', 'bg-rose-300'],
    previewClass: 'bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500',
    accent: '#ea580c',
  },
  {
    key: 'ocean',
    name: 'Ocean',
    nameKey: 'product_wallpaper_ocean',
    gradient: 'linear-gradient(135deg,#7dd3fc 0%,#38bdf8 35%,#3b82f6 65%,#14b8a6 100%)',
    orbs: ['bg-white', 'bg-sky-300', 'bg-cyan-300', 'bg-teal-300'],
    previewClass: 'bg-gradient-to-br from-sky-400 via-cyan-400 to-teal-400',
    accent: '#0284c7',
  },
  {
    key: 'forest',
    name: 'Forest',
    nameKey: 'product_wallpaper_forest',
    gradient: 'linear-gradient(135deg,#bef264 0%,#4ade80 35%,#2dd4bf 65%,#22c55e 100%)',
    orbs: ['bg-white', 'bg-lime-300', 'bg-emerald-300', 'bg-teal-300'],
    previewClass: 'bg-gradient-to-br from-lime-400 via-emerald-400 to-teal-500',
    accent: '#059669',
  },
  {
    key: 'candy',
    name: 'Candy',
    nameKey: 'product_wallpaper_candy',
    gradient: 'linear-gradient(135deg,#f9a8d4 0%,#f472b6 35%,#c084fc 65%,#fb7185 100%)',
    orbs: ['bg-white', 'bg-pink-300', 'bg-fuchsia-300', 'bg-rose-300'],
    previewClass: 'bg-gradient-to-br from-pink-400 via-fuchsia-400 to-rose-400',
    accent: '#db2777',
  },
  {
    key: 'lavender',
    name: 'Lavender',
    nameKey: 'product_wallpaper_lavender',
    gradient: 'linear-gradient(135deg,#ddd6fe 0%,#a78bfa 35%,#818cf8 65%,#c084fc 100%)',
    orbs: ['bg-white', 'bg-violet-300', 'bg-indigo-300', 'bg-purple-300'],
    previewClass: 'bg-gradient-to-br from-violet-300 via-indigo-400 to-purple-400',
    accent: '#7c3aed',
  },
];

export const DEFAULT_LIQUID_GLASS_WALLPAPER = 'aurora';
export const LG_WALLPAPER_KEY = 'liquidGlassWallpaper';
export const LG_WALLPAPER_EVENT = 'liquidGlassWallpaperChanged';

export interface ResolvedWallpaper {
  key: string;
  name: string;
  nameKey: keyof Translations;
  gradient: string;
  orbs: [string, string, string, string];
  /** Accent colour for .btn-accent under Liquid Glass (v1.3.8). */
  accent: string;
}

function readStored(): string {
  try {
    const key = localStorage.getItem(LG_WALLPAPER_KEY) || DEFAULT_LIQUID_GLASS_WALLPAPER;
    if (LIQUID_GLASS_WALLPAPERS.some((w) => w.key === key)) {
      return key;
    }
  } catch {
    // storage unavailable — fall through to the default
  }
  // Unknown key (incl. the removed 'custom') falls back to the default.
  return DEFAULT_LIQUID_GLASS_WALLPAPER;
}

export function getLiquidGlassWallpaper(): ResolvedWallpaper {
  const key = readStored();
  const preset = LIQUID_GLASS_WALLPAPERS.find((w) => w.key === key)
    ?? LIQUID_GLASS_WALLPAPERS[0];
  return { ...preset };
}

/** Write --lg-wallpaper / --lg-accent on <html> so the body gradient
    and the button accent follow the choice. */
export function applyLiquidGlassWallpaper(): void {
  try {
    const { gradient, accent } = getLiquidGlassWallpaper();
    document.documentElement.style.setProperty('--lg-wallpaper', gradient);
    document.documentElement.style.setProperty('--lg-accent', accent);
  } catch {
    // ignore — the CSS fallback (aurora) applies
  }
}

/** Save a preset, apply it immediately, and notify listeners. */
export function setLiquidGlassWallpaper(key: string): void {
  try {
    if (LIQUID_GLASS_WALLPAPERS.some((w) => w.key === key)) {
      localStorage.setItem(LG_WALLPAPER_KEY, key);
    } else {
      return;
    }
  } catch {
    return;
  }
  applyLiquidGlassWallpaper();
  window.dispatchEvent(new Event(LG_WALLPAPER_EVENT));
}
