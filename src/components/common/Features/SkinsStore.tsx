import { Check, Dices, Coins, Palette, TreePine, Sparkles, RotateCcw, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { UserProfile } from "../../../services/d1Client";
import { formatCoins } from '../../../utils/gameUtils';
import { NjMoneyIcon } from '../Core/NjMoneyIcon';
import { DICE_SKINS_LIST } from '../../../store/diceThemes';
import { COIN_SKINS_LIST } from '../../../store/coinThemes';
import { BOARD_SKINS_LIST } from '../../../store/boardThemes';
import { BORDER_SKINS_LIST } from '../../../store/borderThemes';
import { LIQUID_GLASS_WALLPAPERS, customWallpaperGradient, getLiquidGlassWallpaper, setLiquidGlassWallpaper, type ResolvedWallpaper } from '../../../store/liquidGlassWallpapers';

interface SkinsStoreProps {
  userProfile: UserProfile | null;
  guestCoins: number;
  ownedDiceSkins: string[];
  ownedCoinSkins: string[];
  ownedBoardSkins: string[];
  ownedBorderSkins?: string[];
  ownedThemeTemplates?: string[];
  activeDiceSkin: string;
  activeCoinSkin: string;
  activeBoardSkin: string;
  activeBorderSkin?: string;
  activeThemeTemplate?: string;
  handlePurchaseItem: (skinKey: string, price: number, type: 'dice' | 'coin' | 'board' | 'boarder' | 'theme') => void;
  handleEquipItem: (skinKey: string, type: 'dice' | 'coin' | 'board' | 'boarder' | 'theme') => void;
  handleResetSkins: () => void;
  globalSettings?: any;
}

type CategoryType = 'dice' | 'coin' | 'board' | 'boarder' | 'theme';

export function SkinsStore({
  userProfile,
  guestCoins,
  ownedDiceSkins,
  ownedCoinSkins,
  ownedBoardSkins,
  ownedBorderSkins = ['classic'],
  ownedThemeTemplates = ['default'],
  activeDiceSkin,
  activeCoinSkin,
  activeBoardSkin,
  activeBorderSkin = 'classic',
  activeThemeTemplate = 'default',
  handlePurchaseItem,
  handleEquipItem,
  handleResetSkins,
  globalSettings = {}
}: SkinsStoreProps) {

  const [activeCategory, setActiveCategory] = useState<CategoryType>('dice');

  // v1.2.21: Liquid Glass wallpaper picker state. Refreshed whenever the
  // active theme changes so the picker shows the stored choice when it
  // appears (the shop can stay mounted while themes are equipped).
  const [lgWallpaper, setLgWallpaperState] = useState<ResolvedWallpaper>(() => getLiquidGlassWallpaper());
  useEffect(() => { setLgWallpaperState(getLiquidGlassWallpaper()); }, [activeThemeTemplate]);
  const handleWallpaperPick = (key: string, customHex?: string) => {
    setLiquidGlassWallpaper(key, customHex);
    setLgWallpaperState(getLiquidGlassWallpaper());
  };

  const getPrice = (type: string, key: string, defaultPrice: number) => {
    const custom = globalSettings?.storePrices?.[`${type}_${key}`];
    if (typeof custom === 'number') return custom;
    return defaultPrice;
  };

  const dynamicDiceSkins = DICE_SKINS_LIST.map(skin => ({
    ...skin,
    uniqueKey: `dice-${skin.key}`,
    price: getPrice('dice', skin.key, skin.price)
  }));

  const dynamicCoinSkins = COIN_SKINS_LIST.map(skin => ({
    ...skin,
    uniqueKey: `coin-${skin.key}`,
    price: getPrice('coin', skin.key, skin.price)
  }));

  const dynamicBoardSkins = BOARD_SKINS_LIST.map(skin => ({
    ...skin,
    uniqueKey: `board-${skin.key}`,
    price: getPrice('board', skin.key, skin.price)
  }));

  const dynamicBorderSkins = BORDER_SKINS_LIST.map(skin => ({
    ...skin,
    uniqueKey: `boarder-${skin.key}`,
    price: getPrice('boarder', skin.key, skin.price)
  }));

  const dynamicThemeTemplates = [
    {
      key: 'default',
      name: 'Frosted Teal Theme',
      desc: 'The new frosted-glass look: soft mint backdrop, translucent white panels and a teal accent.',
      price: 0,
      // v1.2.14: explicit colors — slate classes would be palette-inverted
      // inside the lobby and render the swatch wrong.
      previewClass: 'bg-[#E0F2F1] border-white text-[#0f766e]'
    },
    {
      key: 'light',
      name: 'Clean Light Theme',
      desc: 'Bright minimal interface with excellent readability. Changes the entire application overlay.',
      price: 10000,
      previewClass: 'bg-white border-[#e2e8f0] text-[#0f172a]'
    },
    {
      key: 'glass',
      name: 'Glass UI Theme',
      desc: 'Saturated frosted teal — the reference look turned up. Changes the entire application overlay.',
      price: 15000,
      previewClass: 'bg-[#5eead4] border-white text-[#134e4a]'
    },
    {
      key: 'cyber',
      name: 'Cyber Neon Theme',
      desc: 'Dark gaming interface illuminated with electric cyan lighting. Changes the entire application overlay.',
      price: 20000,
      previewClass: 'bg-black border-cyan-500 text-cyan-300'
    },
    {
      key: 'royal',
      name: 'Royal Gold Theme',
      desc: 'Luxury black interface decorated with gold accents. Changes the entire application overlay.',
      price: 25000,
      previewClass: 'bg-neutral-950 border-yellow-500 text-yellow-300'
    },
    {
      key: 'wooden-oak',
      name: 'Classic Oak Wood Theme',
      desc: 'Warm honey-gold oak timber theme with golden brass borders and custom serif fonts. Changes the entire application overlay.',
      price: 30000,
      previewClass: 'bg-[#4a2f1b] border-[#8b5a2b] text-[#ffebcd]'
    },
    {
      key: 'wooden-walnut',
      name: 'Dark Walnut Wood Theme',
      desc: 'Rich deep chocolate walnut timber theme with premium copper borders and custom serif fonts. Changes the entire application overlay.',
      price: 35000,
      previewClass: 'bg-[#2b190f] border-[#50311e] text-[#eeddc5]'
    },
    {
      key: 'wooden-mahogany',
      name: 'Royal Mahogany Theme',
      desc: 'Regal reddish-brown mahogany wood theme with gold boundaries and custom serif fonts. Changes the entire application overlay.',
      price: 40000,
      previewClass: 'bg-[#3b1414] border-[#732222] text-[#faebd7]'
    },
    {
      key: 'wooden-pine',
      name: 'Rustic Pine Wood Theme',
      desc: 'Cozy honey-amber forest pine timber theme with soft wooden boundaries and custom serif fonts. Changes the entire application overlay.',
      price: 45000,
      previewClass: 'bg-[#553e25] border-[#8b7355] text-[#fffdd0]'
    },
    {
      key: 'wooden-ebony',
      name: 'Ebony Timber Theme',
      desc: 'Mystical charcoal-black polished ebony wood theme with dark boundaries and custom serif fonts. Changes the entire application overlay.',
      price: 50000,
      previewClass: 'bg-[#1a1919] border-[#333232] text-[#e5e5e5]'
    },
    {
      key: 'liquid-glass',
      name: 'Liquid Glass Theme',
      desc: "Apple's iOS 26 Liquid Glass: ultra-translucent panels floating over a vivid wallpaper, with specular highlights and a rippling glow. Changes the entire application overlay.",
      price: 60000,
      previewClass: 'bg-gradient-to-br from-violet-500 via-fuchsia-400 to-cyan-400 border-white text-white'
    }
  ].map(skin => ({
    ...skin,
    uniqueKey: `theme-${skin.key}`,
    price: getPrice('theme', skin.key, skin.price)
  }));

  const currentCoins = userProfile ? (userProfile.coins !== undefined ? userProfile.coins : 500) : guestCoins;

  // Get the active list based on category
  const getActiveItems = () => {
    switch(activeCategory) {
      case 'dice':
        return dynamicDiceSkins.map(item => ({
          ...item,
          isOwned: ownedDiceSkins.includes(item.key),
          isEquipped: activeDiceSkin === item.key,
          type: 'dice' as const,
          colorClass: 'indigo',
          borderColor: 'border-indigo-500/20',
          hoverColor: 'hover:border-indigo-500/30 hover:shadow-[0_0_15px_rgba(99,102,241,0.15)]',
          equippedBg: 'bg-indigo-600 text-white',
          equippedText: 'text-indigo-200',
          buttonBg: 'bg-indigo-500/10 hover:bg-indigo-500/25',
          buttonHover: 'hover:bg-indigo-600',
          buttonBorder: 'border-indigo-500/30',
          buttonText: 'text-indigo-300'
        }));
      case 'coin':
        return dynamicCoinSkins.map(item => ({
          ...item,
          isOwned: ownedCoinSkins.includes(item.key),
          isEquipped: activeCoinSkin === item.key,
          type: 'coin' as const,
          colorClass: 'rose',
          borderColor: 'border-rose-500/20',
          hoverColor: 'hover:border-rose-500/30 hover:shadow-[0_0_15px_rgba(244,63,94,0.15)]',
          equippedBg: 'bg-rose-650 text-white',
          equippedText: 'text-rose-200',
          buttonBg: 'bg-rose-500/10 hover:bg-rose-500/25',
          buttonHover: 'hover:bg-rose-550',
          buttonBorder: 'border-rose-500/30',
          buttonText: 'text-rose-300'
        }));
      case 'board':
        return dynamicBoardSkins.map(item => ({
          ...item,
          isOwned: ownedBoardSkins.includes(item.key),
          isEquipped: activeBoardSkin === item.key,
          type: 'board' as const,
          colorClass: 'emerald',
          borderColor: 'border-emerald-500/20',
          hoverColor: 'hover:border-emerald-500/30 hover:shadow-[0_0_15px_rgba(16,185,129,0.15)]',
          equippedBg: 'bg-emerald-650 text-white',
          equippedText: 'text-emerald-200',
          buttonBg: 'bg-emerald-500/10 hover:bg-emerald-500/25',
          buttonHover: 'hover:bg-emerald-550',
          buttonBorder: 'border-emerald-500/30',
          buttonText: 'text-emerald-300'
        }));
      case 'boarder':
        return dynamicBorderSkins.map(item => ({
          ...item,
          isOwned: ownedBorderSkins.includes(item.key) || item.key === 'classic',
          isEquipped: activeBorderSkin === item.key,
          type: 'boarder' as const,
          colorClass: 'amber',
          borderColor: 'border-amber-500/20',
          hoverColor: 'hover:border-amber-500/30 hover:shadow-[0_0_15px_rgba(245,158,11,0.15)]',
          equippedBg: 'bg-amber-650 text-white',
          equippedText: 'text-amber-200',
          buttonBg: 'bg-amber-500/10 hover:bg-amber-500/25',
          buttonHover: 'hover:bg-amber-550',
          buttonBorder: 'border-amber-500/30',
          buttonText: 'text-amber-300'
        }));
      case 'theme':
        return dynamicThemeTemplates.map(item => ({
          ...item,
          isOwned: ownedThemeTemplates.includes(item.key) || item.key === 'default',
          isEquipped: activeThemeTemplate === item.key,
          type: 'theme' as const,
          colorClass: 'fuchsia',
          borderColor: 'border-fuchsia-500/20',
          hoverColor: 'hover:border-fuchsia-500/30 hover:shadow-[0_0_15px_rgba(217,70,239,0.15)]',
          equippedBg: 'bg-fuchsia-650 text-white',
          equippedText: 'text-fuchsia-200',
          buttonBg: 'bg-fuchsia-500/10 hover:bg-fuchsia-500/25',
          buttonHover: 'hover:bg-fuchsia-550',
          buttonBorder: 'border-fuchsia-500/30',
          buttonText: 'text-fuchsia-300'
        }));
    }
  };

  const activeItems = getActiveItems();

  // Get category title and icon
  const getCategoryInfo = () => {
    switch(activeCategory) {
      case 'dice':
        return { title: 'Premium Dice Themes', icon: Dices as LucideIcon, color: 'indigo' };
      case 'coin':
        return { title: 'Metallic Token Themes', icon: Coins as LucideIcon, color: 'rose' };
      case 'board':
        return { title: 'Client Board Themes', icon: Palette as LucideIcon, color: 'emerald' };
      case 'boarder':
        return { title: 'Premium Border Themes', icon: TreePine as LucideIcon, color: 'amber' };
      case 'theme':
        return { title: 'Web Page App Themes', icon: Sparkles as LucideIcon, color: 'fuchsia' };
    }
  };

  const categoryInfo = getCategoryInfo();
  const CategoryIcon = categoryInfo.icon;

  return (
    <div className="bg-slate-950/75 backdrop-blur-xl rounded-3xl border border-slate-900 overflow-hidden shadow-2xl p-4 sm:p-6 lg:p-8 select-none w-full max-w-[1750px] mx-auto space-y-8 animate-fade-in font-sans">
      
      {/* Premium Header Banner */}
      <div className="relative p-6 text-center select-none bg-gradient-to-tr from-slate-950 via-slate-950 to-slate-900 border border-slate-900 rounded-2xl overflow-hidden shadow-inner">
        <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-indigo-500 via-rose-500 to-emerald-500" />
        <span className="text-[9px] font-black uppercase tracking-widest text-amber-400 bg-amber-950/40 border border-amber-900/60 px-4 py-1.5 rounded-full mb-3 inline-block">
          NJLUDO PREMIUM SKIN SHOP
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-widest flex items-center justify-center gap-1.5 font-display">
          Customize Your Battle Themes
        </h2>
        <p className="text-xs text-slate-400 mt-1 max-w-xl mx-auto leading-relaxed">
          Unlock and equip premium 3D dice themes, luxury high-contrast tokens, and stunning game board layouts to make your matches uniquely yours.
        </p>
      </div>

      {/* Balance Indicator & Reset Button Container */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-2xl mx-auto">
        {/* Balance Indicator card */}
        <div className="flex items-center justify-between p-4 bg-slate-900/50 border border-slate-850 rounded-2xl w-full sm:w-80 shadow-md">
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Your NJ Money Balance</span>
          <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 px-3 py-1.5 rounded-xl">
            <NjMoneyIcon className="w-5 h-5 shrink-0" />
            <span className="text-sm font-black font-mono tracking-wider">
              {formatCoins(currentCoins)} NJ
            </span>
          </div>
        </div>

        {/* Reset Customizations to Default Button */}
        <button
          onClick={handleResetSkins}
          className="flex items-center justify-center gap-2 px-5 py-4 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 hover:border-rose-500/50 text-rose-300 hover:text-white rounded-2xl w-full sm:w-auto text-xs font-black uppercase tracking-widest shadow-md transition-all duration-300 active:scale-95 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /><span>Reset All to Default</span>
        </button>
      </div>

      {/* Desktop Layout (md and up): Left-side category buttons, right-side items list */}
      <div className="hidden md:grid md:grid-cols-4 gap-6 items-start">
        {/* Left side category panel */}
        <div className="col-span-1 space-y-2.5 sticky top-4 bg-slate-900/25 border border-slate-900/60 p-4 rounded-2xl">
          <span className="text-[9px] font-black uppercase text-slate-500 tracking-widest block mb-1">SHOP DIRECTORY</span>
          
          <button
            onClick={() => setActiveCategory('dice')}
            className={`w-full text-left px-4 py-3.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 border cursor-pointer ${
              activeCategory === 'dice'
                ? 'bg-indigo-950/40 border-indigo-500 text-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.2)]'
                : 'bg-slate-900/60 border-slate-850 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-1.5"><Dices className="w-4 h-4" /> Dice Themes</span>
          </button>
          
          <button
            onClick={() => setActiveCategory('coin')}
            className={`w-full text-left px-4 py-3.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 border cursor-pointer flex items-center justify-between ${
              activeCategory === 'coin'
                ? 'bg-rose-950/40 border-rose-500 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.2)]'
                : 'bg-slate-900/60 border-slate-850 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-1.5"><Coins className="w-4 h-4" /> Token Themes</span>
          </button>
          
          <button
            onClick={() => setActiveCategory('board')}
            className={`w-full text-left px-4 py-3.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 border cursor-pointer ${
              activeCategory === 'board'
                ? 'bg-emerald-950/40 border-emerald-500 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                : 'bg-slate-900/60 border-slate-850 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-1.5"><Palette className="w-4 h-4" /> Board Themes</span>
          </button>

          <button
            onClick={() => setActiveCategory('boarder')}
            className={`w-full text-left px-4 py-3.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 border cursor-pointer ${
              activeCategory === 'boarder'
                ? 'bg-amber-950/40 border-amber-500 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                : 'bg-slate-900/60 border-slate-850 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-1.5"><TreePine className="w-4 h-4" /> Boarder Themes</span>
          </button>

          <button
            onClick={() => setActiveCategory('theme')}
            className={`w-full text-left px-4 py-3.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 border cursor-pointer ${
              activeCategory === 'theme'
                ? 'bg-fuchsia-950/40 border-fuchsia-500 text-fuchsia-300 shadow-[0_0_12px_rgba(217,70,239,0.2)]'
                : 'bg-slate-900/60 border-slate-850 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <span className="flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> App Themes</span>
          </button>
          
          <div className="mt-4 p-3 bg-slate-950/40 border border-slate-900 rounded-xl">
            <p className="text-[9px] text-slate-500 font-bold uppercase text-center leading-relaxed">
              {activeCategory === 'dice' && 'Unlock high roller 3D dice rolling animations'}
              {activeCategory === 'coin' && 'Equip exclusive status tokens to flex in game'}
              {activeCategory === 'board' && 'Customize the board visual aesthetics'}
              {activeCategory === 'boarder' && 'Premium heavy timber borders and golden frames'}
              {activeCategory === 'theme' && 'Equip gorgeous overlays that restyle the entire app'}
            </p>
          </div>
        </div>

        {/* Right side item grid list */}
        <div className="col-span-3 space-y-4 bg-slate-900/20 border border-slate-900 p-5 rounded-2xl min-h-[320px]">
          <div className="flex justify-between items-center pb-2 border-b border-slate-900">
            <h3 className={`text-xs font-black uppercase tracking-widest pl-2 border-l-4 ${
              activeCategory === 'dice' ? 'text-indigo-400 border-indigo-500' :
              activeCategory === 'coin' ? 'text-rose-400 border-rose-500' :
              activeCategory === 'board' ? 'text-emerald-400 border-emerald-500' :
              activeCategory === 'boarder' ? 'text-amber-400 border-amber-500' : 'text-fuchsia-400 border-fuchsia-500'
            }`}>
              <CategoryIcon className="w-4 h-4 inline-block align-[-2px] mr-1.5" />{categoryInfo.title}
            </h3>
            {(activeCategory === 'board' || activeCategory === 'boarder') && (
              <p className="text-[9px] text-slate-500 font-extrabold uppercase bg-slate-950 px-2 py-1 rounded">Local-Only View</p>
            )}
          </div>
          
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {activeItems.map(item => (
              <div 
                key={item.uniqueKey} 
                className={`flex items-center justify-between p-4 bg-slate-900/90 border border-slate-850/80 rounded-2xl ${item.borderColor} ${item.hoverColor} transition-all duration-300 w-full shadow-sm`}
              >
                <div className="flex items-center gap-3.5 overflow-hidden">
                  <div 
                    className={`theme-preview w-9 h-9 rounded-2xl shrink-0 border border-slate-750/70 shadow-inner flex items-center justify-center font-bold text-xs ${item.previewClass}`} 
                    style={(item as any).colors ? { backgroundColor: ((item as any).colors).bg, borderColor: ((item as any).colors).border } : undefined}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-xs font-extrabold uppercase text-slate-200 tracking-wide truncate">
                        {item.name}
                      </h4>
                      {item.isEquipped && (
                        <span className={`shrink-0 text-[7px] ${item.equippedBg} px-2 py-0.5 rounded-md font-black uppercase tracking-wider`}>
                          ACTIVE
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="shrink-0 ml-4 flex items-center">
                  {item.isEquipped ? (
                    <button disabled className="px-3 py-2 bg-slate-950 text-slate-500 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-1 border border-slate-900">
                      <Check className="w-3.5 h-3.5" /> Equipped
                    </button>
                  ) : item.isOwned ? (
                    <button
                      onClick={() => handleEquipItem(item.key, item.type)}
                      className={`px-4 py-2 ${item.buttonBg} ${item.buttonBorder} ${item.buttonText} hover:bg-slate-950 hover:border-slate-750 hover:text-white border rounded-xl text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer select-none`}
                    >
                      Equip
                    </button>
                  ) : (
                    <button
                      onClick={() => handlePurchaseItem(item.key, item.price, item.type)}
                      className="px-4 py-2 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-black font-black rounded-xl text-[9px] uppercase tracking-widest shadow-lg cursor-pointer transition select-none flex items-center gap-1 border border-amber-400/30 active:scale-[0.98]"
                    >
                      <span>Unlock</span>
                      <NjMoneyIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatCoins(item.price)}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile Layout (less than md): Top category selector buttons, bottom item list */}
      <div className="md:hidden space-y-5">
        {/* Horizontal Category buttons on top */}
        <div className="flex items-center min-w-0 gap-0.5 overflow-x-auto scrollbar-none sm:grid sm:grid-cols-5 sm:gap-1 bg-slate-900/40 p-1 border border-slate-900 rounded-2xl">
          <button
            onClick={() => setActiveCategory('dice')}
            className={`py-2 px-1.5 min-w-[62px] shrink-0 sm:px-0 sm:min-w-0 sm:shrink rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-wider text-center transition-all border cursor-pointer ${
              activeCategory === 'dice'
                ? 'bg-indigo-950/45 border-indigo-500/40 text-indigo-300 shadow-sm'
                : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Dices className="w-3.5 h-3.5 inline-block align-[-2px] mr-1" /> Dice
          </button>
          
          <button
            onClick={() => setActiveCategory('coin')}
            className={`py-2 px-1.5 min-w-[62px] shrink-0 sm:px-0 sm:min-w-0 sm:shrink rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-wider text-center transition-all border cursor-pointer ${
              activeCategory === 'coin'
                ? 'bg-rose-950/45 border-rose-500/40 text-rose-300 shadow-sm'
                : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Coins className="w-3.5 h-3.5 inline-block align-[-2px] mr-1" /> Token
          </button>
          
          <button
            onClick={() => setActiveCategory('board')}
            className={`py-2 px-1.5 min-w-[62px] shrink-0 sm:px-0 sm:min-w-0 sm:shrink rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-wider text-center transition-all border cursor-pointer ${
              activeCategory === 'board'
                ? 'bg-emerald-950/45 border-emerald-500/40 text-emerald-300 shadow-sm'
                : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Palette className="w-3.5 h-3.5 inline-block align-[-2px] mr-1" /> Board
          </button>

          <button
            onClick={() => setActiveCategory('boarder')}
            className={`py-2 px-1.5 min-w-[62px] shrink-0 sm:px-0 sm:min-w-0 sm:shrink rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-wider text-center transition-all border cursor-pointer ${
              activeCategory === 'boarder'
                ? 'bg-amber-950/45 border-amber-500/40 text-amber-300 shadow-sm'
                : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <TreePine className="w-3.5 h-3.5 inline-block align-[-2px] mr-1" /> Frame
          </button>

          <button
            onClick={() => setActiveCategory('theme')}
            className={`py-2 px-1.5 min-w-[62px] shrink-0 sm:px-0 sm:min-w-0 sm:shrink rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-wider text-center transition-all border cursor-pointer ${
              activeCategory === 'theme'
                ? 'bg-fuchsia-950/45 border-fuchsia-500/40 text-fuchsia-300 shadow-sm'
                : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 inline-block align-[-2px] mr-1" /> Theme
          </button>
        </div>

        {/* Items rendered below */}
        <div className="space-y-4 bg-slate-900/20 border border-slate-900 p-4 rounded-2xl">
          <div className="flex justify-between items-center pb-1.5 border-b border-slate-900">
            <h3 className={`text-[11px] font-black uppercase tracking-wider pl-2 border-l-4 ${
              activeCategory === 'dice' ? 'text-indigo-400 border-indigo-500' :
              activeCategory === 'coin' ? 'text-rose-400 border-rose-500' :
              activeCategory === 'board' ? 'text-emerald-400 border-emerald-500' :
              activeCategory === 'boarder' ? 'text-amber-400 border-amber-500' : 'text-fuchsia-400 border-fuchsia-500'
            }`}>
              <CategoryIcon className="w-4 h-4 inline-block align-[-2px] mr-1.5" />{categoryInfo.title}
            </h3>
          </div>
          
          {(activeCategory === 'board' || activeCategory === 'boarder') && (
            <p className="text-[8px] text-slate-500 font-bold uppercase mt-1">Board & Border themes are locally visual only to you.</p>
          )}
          
          <div className="space-y-2">
            {activeItems.map(item => (
              <div 
                key={item.uniqueKey} 
                className={`flex items-center justify-between p-3 bg-slate-900 border border-slate-850/60 rounded-xl ${item.borderColor} ${item.hoverColor} transition-all duration-300 w-full`}
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div 
                    className={`theme-preview w-6 h-6 rounded-lg shrink-0 border border-slate-750/75 shadow-inner flex items-center justify-center font-bold text-[10px] ${item.previewClass}`} 
                    style={(item as any).colors ? { backgroundColor: ((item as any).colors).bg, borderColor: ((item as any).colors).border } : undefined}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-[10px] font-black uppercase text-slate-200 truncate tracking-wide">
                        {item.name}
                      </h4>
                    </div>
                    {item.isEquipped && (
                      <span className={`inline-block mt-0.5 text-[5.5px] ${item.equippedBg} px-1.5 py-0.5 rounded font-black uppercase tracking-wider`}>
                        ACTIVE
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="shrink-0 ml-2 flex items-center">
                  {item.isEquipped ? (
                    <button disabled className="px-2 py-1.5 bg-slate-950 text-slate-550 rounded-lg text-[7px] font-black uppercase tracking-wider flex items-center gap-0.5 border border-slate-900">
                      <Check className="w-2.5 h-2.5" /> Equipped
                    </button>
                  ) : item.isOwned ? (
                    <button
                      onClick={() => handleEquipItem(item.key, item.type)}
                      className={`px-3 py-1.5 ${item.buttonBg} ${item.buttonBorder} ${item.buttonText} hover:bg-slate-950 border rounded-lg text-[7px] font-black uppercase tracking-wider transition cursor-pointer select-none`}
                    >
                      Equip
                    </button>
                  ) : (
                    <button
                      onClick={() => handlePurchaseItem(item.key, item.price, item.type)}
                      className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-black font-black rounded-lg text-[7px] uppercase tracking-wider shadow cursor-pointer transition select-none flex items-center gap-1 border border-amber-400/30"
                    >
                      <span>Unlock</span>
                      <NjMoneyIcon className="w-3 h-3 shrink-0" />
                      <span>{formatCoins(item.price)}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* v1.2.21: Liquid Glass wallpaper picker — only when Liquid Glass is
          the active theme, since it is the only theme with a choosable
          backdrop. Applies instantly (no reload); stored per device. */}
      {activeCategory === 'theme' && activeThemeTemplate === 'liquid-glass' && (
        <div className="mt-5 bg-slate-900/40 border border-fuchsia-500/30 rounded-2xl p-4 sm:p-5">
          <h3 className="text-xs font-black uppercase tracking-widest text-fuchsia-300 flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Liquid Glass Wallpaper
          </h3>
          <p className="text-[11px] text-slate-400 mt-1">The panels are glass — pick the colour behind them. Applies instantly, Liquid Glass only.</p>
          <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 mt-3">
            {LIQUID_GLASS_WALLPAPERS.map((w) => {
              const selected = lgWallpaper.key === w.key;
              return (
                <button
                  key={w.key}
                  onClick={() => handleWallpaperPick(w.key)}
                  className={`rounded-xl text-left cursor-pointer transition-all ${selected ? 'ring-2 ring-fuchsia-400' : 'hover:ring-1 hover:ring-slate-500'}`}
                >
                  <span className={`block h-10 rounded-xl border ${w.previewClass} ${selected ? 'border-white' : 'border-slate-700'}`} />
                  <span className="flex items-center gap-1 mt-1 text-[10px] font-bold text-slate-300">
                    {selected && <Check className="w-3 h-3 text-emerald-400" />}
                    {w.name}
                  </span>
                </button>
              );
            })}
            <label className={`rounded-xl text-left cursor-pointer transition-all ${lgWallpaper.key === 'custom' ? 'ring-2 ring-fuchsia-400' : 'hover:ring-1 hover:ring-slate-500'}`}>
              <span
                className="block h-10 rounded-xl border border-slate-700"
                style={{ background: lgWallpaper.customHex ? customWallpaperGradient(lgWallpaper.customHex) : 'linear-gradient(135deg,#f472b6,#a78bfa,#22d3ee)' }}
              />
              <span className="flex items-center gap-1 mt-1 text-[10px] font-bold text-slate-300">
                {lgWallpaper.key === 'custom' && <Check className="w-3 h-3 text-emerald-400" />}
                Custom
              </span>
              <input
                type="color"
                aria-label="Pick a custom wallpaper colour"
                value={lgWallpaper.customHex ?? '#8b5cf6'}
                onChange={(e) => handleWallpaperPick('custom', e.target.value)}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      )}

    </div>
  );
}
