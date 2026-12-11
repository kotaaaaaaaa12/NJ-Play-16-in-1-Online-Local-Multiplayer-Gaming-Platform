import React from 'react';
import { Star, Gem, Crown, Heart, Sparkle, Zap, Settings, Snowflake, Flame, TreePine } from 'lucide-react';
import { Color } from '../../../types';

export const COIN_SKIN_MAP = {
  classic: {
    red: "bg-red-500 border-red-800",
    green: "bg-green-500 border-green-800",
    yellow: "bg-yellow-400 border-yellow-700",
    blue: "bg-blue-500 border-blue-800",
  },
  golden: {
    red: "bg-gradient-to-tr from-yellow-600 via-yellow-400 to-yellow-200 border-yellow-700",
    green: "bg-gradient-to-tr from-yellow-600 via-yellow-400 to-yellow-200 border-yellow-700",
    yellow: "bg-gradient-to-tr from-yellow-600 via-yellow-400 to-yellow-200 border-yellow-700",
    blue: "bg-gradient-to-tr from-yellow-600 via-yellow-400 to-yellow-200 border-yellow-700",
  },
  shield: {
    red: "bg-slate-300 border-slate-600",
    green: "bg-slate-300 border-slate-600",
    yellow: "bg-slate-300 border-slate-600",
    blue: "bg-slate-300 border-slate-600",
  },
  cosmic: {
    red: "bg-indigo-900 border-fuchsia-500",
    green: "bg-indigo-900 border-fuchsia-500",
    yellow: "bg-indigo-900 border-fuchsia-500",
    blue: "bg-indigo-900 border-fuchsia-500",
  },
  diamond: {
    red: "bg-gradient-to-tr from-cyan-200 via-white to-blue-300 border-cyan-400",
    green: "bg-gradient-to-tr from-cyan-200 via-white to-blue-300 border-cyan-400",
    yellow: "bg-gradient-to-tr from-cyan-200 via-white to-blue-300 border-cyan-400",
    blue: "bg-gradient-to-tr from-cyan-200 via-white to-blue-300 border-cyan-400",
  },
  dragon: {
    red: "bg-gradient-to-tr from-rose-950 via-red-600 to-orange-500 border-orange-500",
    green: "bg-gradient-to-tr from-rose-950 via-red-600 to-orange-500 border-orange-500",
    yellow: "bg-gradient-to-tr from-rose-950 via-red-600 to-orange-500 border-orange-500",
    blue: "bg-gradient-to-tr from-rose-950 via-red-600 to-orange-500 border-orange-500",
  },
  ruby: {
    red: "bg-rose-600 border-rose-900",
    green: "bg-rose-600 border-rose-900",
    yellow: "bg-rose-600 border-rose-900",
    blue: "bg-rose-600 border-rose-900",
  },
  sapphire: {
    red: "bg-cyan-600 border-cyan-900",
    green: "bg-cyan-600 border-cyan-900",
    yellow: "bg-cyan-600 border-cyan-900",
    blue: "bg-cyan-600 border-cyan-900",
  },
  emerald: {
    red: "bg-emerald-500 border-emerald-900",
    green: "bg-emerald-500 border-emerald-900",
    yellow: "bg-emerald-500 border-emerald-900",
    blue: "bg-emerald-500 border-emerald-900",
  },
  obsidian: {
    red: "bg-stone-900 border-stone-700",
    green: "bg-stone-900 border-stone-700",
    yellow: "bg-stone-900 border-stone-700",
    blue: "bg-stone-900 border-stone-700",
  },
  pearl: {
    red: "bg-slate-100 border-slate-300",
    green: "bg-slate-100 border-slate-300",
    yellow: "bg-slate-100 border-slate-300",
    blue: "bg-slate-100 border-slate-300",
  },
  cyber: {
    red: "bg-black border-cyan-400",
    green: "bg-black border-cyan-400",
    yellow: "bg-black border-cyan-400",
    blue: "bg-black border-cyan-400",
  },
  copper: {
    red: "bg-orange-700 border-orange-950",
    green: "bg-orange-700 border-orange-950",
    yellow: "bg-orange-700 border-orange-950",
    blue: "bg-orange-700 border-orange-950",
  },
  quartz: {
    red: "bg-pink-300 border-pink-500",
    green: "bg-pink-300 border-pink-500",
    yellow: "bg-pink-300 border-pink-500",
    blue: "bg-pink-300 border-pink-500",
  },
  ice: {
    red: "bg-sky-200 border-sky-400",
    green: "bg-sky-200 border-sky-400",
    yellow: "bg-sky-200 border-sky-400",
    blue: "bg-sky-200 border-sky-400",
  },
  plasma: {
    red: "bg-yellow-300 border-orange-500",
    green: "bg-yellow-300 border-orange-500",
    yellow: "bg-yellow-300 border-orange-500",
    blue: "bg-yellow-300 border-orange-500",
  },
  wood: {
    red: "bg-amber-800 border-amber-950",
    green: "bg-amber-800 border-amber-950",
    yellow: "bg-amber-800 border-amber-950",
    blue: "bg-amber-800 border-amber-950",
  },
};

interface TokenRendererProps {
  coinSkin: string;
  tokenBg: string;
}

export function TokenRenderer({ coinSkin, tokenBg }: TokenRendererProps) {
  return (
    <>
      {coinSkin === 'classic' && (
        <>
          <div className={`absolute inset-0 rounded-tl-full rounded-tr-full rounded-bl-full rounded-br-none rotate-45 border-[5px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-white opacity-85 shadow-inner" />
          </div>
        </>
      )}

      {coinSkin === 'golden' && (
        <>
          {/* 8-pointed star octagram shape */}
          <div className={`absolute inset-0 rounded-lg rotate-0 border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className={`absolute inset-0 rounded-lg rotate-45 border-[4px] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Star className="w-3 h-3 md:w-3.5 md:h-3.5 text-yellow-100" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'shield' && (
        <>
          {/* Hexagonal Shield */}
          <div className={`absolute inset-0 rounded-tl-full rounded-tr-full rounded-b-xl border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <div className="w-2 h-2 rounded-sm bg-cyan-100/90 rotate-45 border border-cyan-400/80 shadow-md" />
          </div>
        </>
      )}

      {coinSkin === 'cosmic' && (
        <>
          {/* Saturn Planet Orbit */}
          <div className={`absolute inset-1 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="absolute inset-y-2.5 -inset-x-1.5 rounded-full border border-fuchsia-300/80 transform rotate-[25deg] pointer-events-none" />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <div className="w-1.5 h-1.5 rounded-full bg-pink-100/95 animate-pulse" />
          </div>
        </>
      )}

      {coinSkin === 'diamond' && (
        <>
          {/* Flawless Diamond Cut */}
          <div className={`absolute inset-0.5 rotate-45 rounded-md border-[4px] shadow-[0_0_15px_rgba(6,182,212,0.6)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Gem className="w-3.5 h-3.5 md:w-4 md:h-4 text-cyan-600 drop-shadow" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'dragon' && (
        <>
          {/* Dragon Soul Orb */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_0_15px_rgba(249,115,22,0.7)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Crown className="w-3.5 h-3.5 md:w-4 md:h-4 text-orange-200 animate-pulse" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'ruby' && (
        <>
          {/* Ruby Heart */}
          <div className={`absolute inset-0.5 rounded-t-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} style={{ borderRadius: '50% 50% 0 0' }} />
          <div className={`absolute inset-0.5 rounded-b-full border-[4px] ${tokenBg}`} style={{ borderRadius: '0 0 50% 50%' }} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Heart className="w-3.5 h-3.5 md:w-4 md:h-4 text-rose-300" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'sapphire' && (
        <>
          {/* Sapphire Diamond */}
          <div className={`absolute inset-0.5 rotate-45 border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Gem className="w-3 h-3 md:w-3.5 md:h-3.5 text-cyan-200" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'emerald' && (
        <>
          {/* Emerald Star */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Sparkle className="w-3 h-3 md:w-3.5 md:h-3.5 text-emerald-200" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'obsidian' && (
        <>
          {/* Volcanic Obsidian Circle */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shadow-inner border border-red-400" />
          </div>
        </>
      )}

      {coinSkin === 'pearl' && (
        <>
          {/* Pearl Iridescent Sphere */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <div className="w-2.5 h-2.5 rounded-full bg-white opacity-90 shadow-[inset_0_1px_3px_rgba(0,0,0,0.2)]" />
          </div>
        </>
      )}

      {coinSkin === 'cyber' && (
        <>
          {/* Cyber Ring */}
          <div className={`absolute inset-0.5 rounded-md rotate-45 border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Zap className="w-3 h-3 md:w-3.5 md:h-3.5 text-cyan-300 animate-pulse" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'copper' && (
        <>
          {/* Copper Gear */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full animate-spin" style={{ animationDuration: '8s' }}>
            <Settings className="w-3 h-3 md:w-3.5 md:h-3.5 text-amber-200" />
          </div>
        </>
      )}

      {coinSkin === 'quartz' && (
        <>
          {/* Quartz Sparkle */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Heart className="w-3 h-3 md:w-3.5 md:h-3.5 text-pink-200" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'ice' && (
        <>
          {/* Snowflake */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Snowflake className="w-3 h-3 md:w-3.5 md:h-3.5 text-sky-200" />
          </div>
        </>
      )}

      {coinSkin === 'plasma' && (
        <>
          {/* Plasma Core */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <Flame className="w-3 h-3 md:w-3.5 md:h-3.5 text-yellow-100 animate-pulse" fill="currentColor" />
          </div>
        </>
      )}

      {coinSkin === 'wood' && (
        <>
          {/* Wood Ring */}
          <div className={`absolute inset-0.5 rounded-full border-[4px] shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${tokenBg}`} />
          <div className="relative z-10 flex items-center justify-center w-full h-full">
            <TreePine className="w-3 h-3 md:w-3.5 md:h-3.5 text-amber-700" />
          </div>
        </>
      )}
    </>
  );
}
