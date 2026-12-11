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
}

export const LIQUID_GLASS_WALLPAPERS: LiquidGlassWallpaper[] = [
  {
    key: 'aurora',
    name: 'Aurora',
    nameKey: 'product_wallpaper_aurora',
    gradient: 'linear-gradient(135deg,#c084fc 0%,#f472b6 30%,#818cf8 60%,#22d3ee 100%)',
    orbs: ['bg-white', 'bg-fuchsia-300', 'bg-violet-300', 'bg-cyan-300'],
    previewClass: 'bg-gradient-to-br from-violet-500 via-fuchsia-400 to-cyan-400',
  },
  {
    key: 'sunset',
    name: 'Sunset',
    nameKey: 'product_wallpaper_sunset',
    gradient: 'linear-gradient(135deg,#fbbf24 0%,#f97316 35%,#ef4444 65%,#a855f7 100%)',
    orbs: ['bg-white', 'bg-amber-300', 'bg-orange-300', 'bg-rose-300'],
    previewClass: 'bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500',
  },
  {
    key: 'ocean',
    name: 'Ocean',
    nameKey: 'product_wallpaper_ocean',
    gradient: 'linear-gradient(135deg,#7dd3fc 0%,#38bdf8 35%,#3b82f6 65%,#14b8a6 100%)',
    orbs: ['bg-white', 'bg-sky-300', 'bg-cyan-300', 'bg-teal-300'],
    previewClass: 'bg-gradient-to-br from-sky-400 via-cyan-400 to-teal-400',
  },
  {
    key: 'forest',
    name: 'Forest',
    nameKey: 'product_wallpaper_forest',
    gradient: 'linear-gradient(135deg,#bef264 0%,#4ade80 35%,#2dd4bf 65%,#22c55e 100%)',
    orbs: ['bg-white', 'bg-lime-300', 'bg-emerald-300', 'bg-teal-300'],
    previewClass: 'bg-gradient-to-br from-lime-400 via-emerald-400 to-teal-500',
  },
  {
    key: 'candy',
    name: 'Candy',
    nameKey: 'product_wallpaper_candy',
    gradient: 'linear-gradient(135deg,#f9a8d4 0%,#f472b6 35%,#c084fc 65%,#fb7185 100%)',
    orbs: ['bg-white', 'bg-pink-300', 'bg-fuchsia-300', 'bg-rose-300'],
    previewClass: 'bg-gradient-to-br from-pink-400 via-fuchsia-400 to-rose-400',
  },
  {
    key: 'lavender',
    name: 'Lavender',
    nameKey: 'product_wallpaper_lavender',
    gradient: 'linear-gradient(135deg,#ddd6fe 0%,#a78bfa 35%,#818cf8 65%,#c084fc 100%)',
    orbs: ['bg-white', 'bg-violet-300', 'bg-indigo-300', 'bg-purple-300'],
    previewClass: 'bg-gradient-to-br from-violet-300 via-indigo-400 to-purple-400',
  },
];

export const DEFAULT_LIQUID_GLASS_WALLPAPER = 'aurora';
export const LG_WALLPAPER_KEY = 'liquidGlassWallpaper';
export const LG_WALLPAPER_CUSTOM_KEY = 'liquidGlassWallpaperCustom';
export const LG_WALLPAPER_EVENT = 'liquidGlassWallpaperChanged';

/** Mix a hex colour toward white (amount > 0) or black (amount < 0). */
export function mixHex(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const t = amount > 0 ? 255 : 0;
  const p = Math.abs(amount);
  const mix = (v: number) => Math.round(v + (t - v) * p);
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(mix(r))}${toHex(mix(g))}${toHex(mix(b))}`;
}

/** A gradient built from one custom colour: lighter → colour → darker. */
export function customWallpaperGradient(hex: string): string {
  return `linear-gradient(135deg,${mixHex(hex, 0.45)} 0%,${hex} 45%,${mixHex(hex, -0.35)} 100%)`;
}

export interface ResolvedWallpaper {
  key: string;
  name: string;
  nameKey: keyof Translations;
  gradient: string;
  orbs: [string, string, string, string];
  /** The custom hex when key === 'custom', else null. */
  customHex: string | null;
}

function readStored(): { key: string; customHex: string | null } {
  try {
    const key = localStorage.getItem(LG_WALLPAPER_KEY) || DEFAULT_LIQUID_GLASS_WALLPAPER;
    const customHex = localStorage.getItem(LG_WALLPAPER_CUSTOM_KEY);
    if (key === 'custom' && customHex && /^#[0-9a-f]{6}$/i.test(customHex)) {
      return { key, customHex };
    }
    if (LIQUID_GLASS_WALLPAPERS.some((w) => w.key === key)) {
      return { key, customHex: null };
    }
  } catch {
    // storage unavailable — fall through to the default
  }
  return { key: DEFAULT_LIQUID_GLASS_WALLPAPER, customHex: null };
}

export function getLiquidGlassWallpaper(): ResolvedWallpaper {
  const { key, customHex } = readStored();
  if (key === 'custom' && customHex) {
    return {
      key,
      name: 'Custom',
      nameKey: 'product_wallpaper_custom',
      gradient: customWallpaperGradient(customHex),
      // Soft white orbs: always harmonious with any custom colour.
      orbs: ['bg-white', 'bg-white', 'bg-slate-100', 'bg-slate-200'],
      customHex,
    };
  }
  const preset = LIQUID_GLASS_WALLPAPERS.find((w) => w.key === key)
    ?? LIQUID_GLASS_WALLPAPERS[0];
  return { ...preset, customHex: null };
}

/** Write --lg-wallpaper on <html> so the body gradient follows the choice. */
export function applyLiquidGlassWallpaper(): void {
  try {
    const { gradient } = getLiquidGlassWallpaper();
    document.documentElement.style.setProperty('--lg-wallpaper', gradient);
  } catch {
    // ignore — the CSS fallback (aurora) applies
  }
}

/** Save a preset or custom colour, apply it immediately, and notify listeners. */
export function setLiquidGlassWallpaper(key: string, customHex?: string): void {
  try {
    if (key === 'custom' && customHex && /^#[0-9a-f]{6}$/i.test(customHex)) {
      localStorage.setItem(LG_WALLPAPER_KEY, 'custom');
      localStorage.setItem(LG_WALLPAPER_CUSTOM_KEY, customHex);
    } else if (LIQUID_GLASS_WALLPAPERS.some((w) => w.key === key)) {
      localStorage.setItem(LG_WALLPAPER_KEY, key);
      localStorage.removeItem(LG_WALLPAPER_CUSTOM_KEY);
    } else {
      return;
    }
  } catch {
    return;
  }
  applyLiquidGlassWallpaper();
  window.dispatchEvent(new Event(LG_WALLPAPER_EVENT));
}
