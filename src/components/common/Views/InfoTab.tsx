import React, { useState } from 'react';
import { 
  BookOpen, Trophy, Shield, Star, DollarSign, Award, Target, HelpCircle, 
  Users, Smartphone, Laptop, Music, Sparkles, ShoppingBag, Settings, Flame,
  Sprout, Swords, Brain, Crown, Wand, Gem, Zap, Globe, Lock, Wifi, Palette,
  Dices, Coins, Check, ArrowRight, Scale
} from 'lucide-react';
import { NjMoneyIcon } from '../Core/NjMoneyIcon';
import { useLanguage, formatStr } from '../../../lib/i18n';
import { GAME_COUNT } from '../../../types';

export function InfoTab() {
  const { t } = useLanguage();
  const [activeSubTab, setActiveSubTab] = useState<'rules' | 'economy' | 'social' | 'custom' | 'platforms'>('rules');

  const subTabs = [
    { id: 'rules' as const, label: t.info_tabRules, icon: Target, color: 'text-emerald-400 border-emerald-500/30' },
    { id: 'economy' as const, label: t.info_tabEconomy, icon: DollarSign, color: 'text-amber-400 border-amber-500/30' },
    { id: 'social' as const, label: t.info_tabSocial, icon: Users, color: 'text-indigo-400 border-indigo-500/30' },
    { id: 'custom' as const, label: t.info_tabCustom, icon: ShoppingBag, color: 'text-pink-400 border-pink-500/30' },
    { id: 'platforms' as const, label: t.info_tabPlatforms, icon: Smartphone, color: 'text-cyan-400 border-cyan-500/30' },
  ];

  return (
    <div className="w-full max-w-[1750px] mx-auto space-y-6 pb-24 px-2" id="info-tab-root">
      {/* Header card */}
      <div className="bg-slate-900 border border-indigo-950/40 rounded-3xl p-6 shadow-2xl relative overflow-hidden" id="info-tab-header">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-80 h-80 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-center md:justify-between gap-4">
          <div className="flex items-center gap-4 text-center md:text-left flex-col md:flex-row">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-950/50">
              <BookOpen className="w-9 h-9 text-white animate-pulse" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-white uppercase tracking-widest font-display">
                {t.info_title}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {t.info_subtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-slate-950/60 border border-slate-800 px-4 py-2 rounded-2xl">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-[11px] font-black uppercase text-slate-300">{t.info_version}</span>
          </div>
        </div>

        {/* Dynamic subtabs selector */}
        <div className="flex flex-wrap gap-2 mt-8 border-t border-slate-800/60 pt-6">
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  isSelected 
                    ? 'bg-slate-800 border border-indigo-500/30 text-white shadow-lg' 
                    : 'bg-slate-950/30 hover:bg-slate-950/60 border border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${tab.color}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtab content display */}
      <div className="space-y-6" id="info-tab-content">
        {activeSubTab === 'rules' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            {/* Ludo Game Rules */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Target className="w-4 h-4" /> {t.info_rulesHeading}
              </h3>
              <ul className="text-xs text-slate-300 space-y-3.5 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">01.</span>
                  <span><strong>{t.info_rules1Title}</strong> {t.info_rules1Pre} <strong className="text-emerald-400">6</strong> {t.info_rules1Post}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">02.</span>
                  <span><strong>{t.info_rules2Title}</strong> {t.info_rules2Pre} <strong className="text-white">6</strong> {t.info_rules2Mid} <strong className="text-red-400">{t.info_rules2SixPlural}</strong> {t.info_rules2Post}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">03.</span>
                  <span><strong>{t.info_rules3Title}</strong> {t.info_rules3Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">04.</span>
                  <span><strong>{t.info_rules4Title}</strong> {t.info_rules4Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">05.</span>
                  <span><strong>{t.info_rules5Title}</strong> {t.info_rules5Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">06.</span>
                  <span><strong>{t.info_rules6Title}</strong> {t.info_rules6Body}</span>
                </li>
              </ul>
            </div>

            {/* Strategic Tips */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Flame className="w-4 h-4 text-orange-400" /> {t.info_strategiesHeading}
              </h3>
              <div className="text-xs text-slate-300 space-y-4 leading-relaxed">
                <div className="bg-slate-950/50 p-3.5 border border-slate-800 rounded-xl">
                  <span className="font-bold text-white block mb-1"><Shield className="w-3.5 h-3.5 text-cyan-400 inline-block align-[-2px] mr-1.5" />{t.info_strategy1Title}</span>
                  {t.info_strategy1Body}
                </div>
                
                <div className="bg-slate-950/50 p-3.5 border border-slate-800 rounded-xl">
                  <span className="font-bold text-white block mb-1"><Scale className="w-3.5 h-3.5 text-indigo-300 inline-block align-[-2px] mr-1.5" />{t.info_strategy2Title}</span>
                  {t.info_strategy2Body}
                </div>

                <div className="bg-slate-950/50 p-3.5 border border-slate-800 rounded-xl">
                  <span className="font-bold text-white block mb-1"><Flame className="w-3.5 h-3.5 text-orange-400 inline-block align-[-2px] mr-1.5" />{t.info_strategy3Title}</span>
                  {t.info_strategy3Body}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'economy' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            {/* Coins */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-amber-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <DollarSign className="w-4 h-4" /> {t.info_economyHeading}
              </h3>
              <ul className="text-xs text-slate-300 space-y-3 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold mt-0.5">•</span>
                  <span><strong>{t.info_eco1Title}</strong> {t.info_eco1Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold mt-0.5">•</span>
                  <span><strong>{t.info_eco2Title}</strong> {t.info_eco2Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold mt-0.5">•</span>
                  <span><strong>{t.info_eco3Title}</strong> {t.info_eco3Pre} <strong>100, 500, or 1,000 NJ Money</strong> {t.info_eco3Post}</span>
                </li>
              </ul>
            </div>

            {/* Level and experience points */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Award className="w-4 h-4" /> {t.info_levelsHeading}
              </h3>
              <ul className="text-xs text-slate-300 space-y-3 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>{t.info_lvl1Title}</strong> {t.info_lvl1Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>{t.info_lvl2Title}</strong> {t.info_lvl2Pre} <strong>+100 XP</strong> {t.info_lvl2Post}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>{t.info_lvl3Title}</strong> {t.info_lvl3Pre} <strong>+20 XP</strong> {t.info_lvl3Post}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>{t.info_lvl4Title}</strong> {t.info_lvl4Pre} <strong>150 XP</strong>{t.info_lvl4Post}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>{t.info_lvl5Title}</strong> {t.info_lvl5Body}</span>
                </li>
              </ul>

              <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-800/50 max-h-[160px] overflow-y-auto scrollbar-thin pr-1">
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-emerald-500">{t.info_rankRookie}</div>
                    <div className="text-[9px] text-slate-500">{t.info_rankGamesPlayed}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Star className="w-4 h-4 text-teal-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-teal-400">{t.info_rankSkilled}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: 10 })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Swords className="w-4 h-4 text-indigo-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-indigo-400">{t.info_rankPro}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: 25 })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <span className="flex gap-0.5 shrink-0"><Star className="w-4 h-4 text-blue-400" /><Star className="w-4 h-4 text-blue-400" /></span>
                  <div>
                    <div className="font-extrabold text-[10px] text-blue-400">{t.info_rankVeteran}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: 50 })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Brain className="w-4 h-4 text-purple-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-purple-400">{t.info_rankExpert}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: 100 })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <span className="flex gap-0.5 shrink-0"><Star className="w-4 h-4 text-pink-400" /><Star className="w-4 h-4 text-pink-400" /><Star className="w-4 h-4 text-pink-400" /></span>
                  <div>
                    <div className="font-extrabold text-[10px] text-pink-400">{t.info_rankWarrior}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: 200 })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-cyan-400">{t.info_rankElite}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: 350 })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-yellow-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-yellow-400">{t.info_rankKnight}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: 500 })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-500 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-orange-500 font-black">{t.info_rankChampion}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: 750 })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-amber-500 font-black">{t.info_rankMaster}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: '1,000' })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Wand className="w-4 h-4 text-violet-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-violet-400 font-black">{t.info_rankGrandmaster}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: '2,000' })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Gem className="w-4 h-4 text-cyan-300 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-cyan-300 font-black">{t.info_rankLegendary}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: '3,500' })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-fuchsia-400 font-black">{t.info_rankCosmicEmperor}</div>
                    <div className="text-[9px] text-slate-500 font-mono">{formatStr(t.info_rankGames, { count: '5,000' })}</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Zap className="w-4 h-4 text-yellow-300 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-yellow-300 font-black">{t.info_rankSupremeGod}</div>
                    <div className="text-[9px] text-slate-500 font-mono font-bold text-yellow-400/80">{formatStr(t.info_rankGames, { count: '10,000' })}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'social' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            {/* Friends list and interactions */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Users className="w-4 h-4" /> {t.info_socialHeading}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t.info_socialIntroPre} <strong>{t.info_friendsTab}</strong>{t.info_socialIntroPost}
              </p>
              <ul className="text-xs text-slate-300 space-y-3 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong>{t.info_soc1Title}</strong> {t.info_soc1Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong>{t.info_soc2Title}</strong> {t.info_soc2Pre} <strong><span className="inline-block w-2.5 h-2.5 rounded-full bg-slate-400 align-middle" /> {t.info_statusOffline}</strong>{t.info_soc2Mid1}<strong><span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 align-middle" /> {t.info_statusOnline}</strong>{t.info_soc2Mid2}<strong><Swords className="w-3 h-3 text-indigo-400 inline-block align-middle" /> {t.info_statusInMatch}</strong>{t.info_soc2Post}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong>{t.info_soc3Title}</strong> {t.info_soc3Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong>{t.info_soc4Title}</strong> {t.info_soc4Body}</span>
                </li>
              </ul>
            </div>

            {/* Multiplayer lobbing */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Trophy className="w-4 h-4" /> {t.info_lobbiesHeading}
              </h3>
              <div className="text-xs text-slate-300 space-y-3">
                <div className="bg-slate-950/40 p-3 border border-slate-800/60 rounded-xl">
                  <span className="font-bold text-white block"><Globe className="w-3.5 h-3.5 text-sky-400 inline-block align-[-2px] mr-1.5" />{t.info_lobby1Title}</span>
                  {t.info_lobby1Body}
                </div>
                
                <div className="bg-slate-950/40 p-3 border border-slate-800/60 rounded-xl">
                  <span className="font-bold text-white block"><Lock className="w-3.5 h-3.5 text-amber-400 inline-block align-[-2px] mr-1.5" />{t.info_lobby2Title}</span>
                  {t.info_lobby2Body}
                </div>

                <div className="bg-slate-950/40 p-3 border border-slate-800/60 rounded-xl">
                  <span className="font-bold text-white block"><Wifi className="w-3.5 h-3.5 text-emerald-400 inline-block align-[-2px] mr-1.5" />{t.info_lobby3Title}</span>
                  {t.info_lobby3Body}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'custom' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            {/* Board and Dice Skins */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-pink-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <ShoppingBag className="w-4 h-4" /> {t.info_customHeading}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t.info_customIntroPre} <strong>{t.info_skinsShop}</strong>{t.info_customIntroPost}
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center bg-slate-950/60 border border-slate-800 p-2.5 rounded-xl">
                  <div>
                    <span className="font-bold text-white"><Palette className="w-3.5 h-3.5 text-pink-400 inline-block align-[-2px] mr-1.5" />{t.info_skinBoard}</span>
                    <span className="text-[10px] text-slate-500 block">Classic, Neon Purple, Wooden Classic, Cosmic Space, Desert Sands</span>
                  </div>
                  <span className="text-[10px] bg-indigo-950 text-indigo-400 font-extrabold px-2 py-1 rounded">500 - 1500 NJ Money</span>
                </div>

                <div className="flex justify-between items-center bg-slate-950/60 border border-slate-800 p-2.5 rounded-xl">
                  <div>
                    <span className="font-bold text-white"><Dices className="w-3.5 h-3.5 text-indigo-400 inline-block align-[-2px] mr-1.5" />{t.info_skinDice}</span>
                    <span className="text-[10px] text-slate-500 block">Classic White, Golden Royal, Cosmic Glow, Fireball Red, Diamond Crystal</span>
                  </div>
                  <span className="text-[10px] bg-pink-950 text-pink-400 font-extrabold px-2 py-1 rounded">250 - 1000 NJ Money</span>
                </div>

                <div className="flex justify-between items-center bg-slate-950/60 border border-slate-800 p-2.5 rounded-xl">
                  <div>
                    <span className="font-bold text-white"><Coins className="w-3.5 h-3.5 text-amber-400 inline-block align-[-2px] mr-1.5" />{t.info_skinTokens}</span>
                    <span className="text-[10px] text-slate-500 block">Standard Circle, Shield Crest, Star Jewel, Heart Shape, Diamond Gem</span>
                  </div>
                  <span className="text-[10px] bg-amber-950 text-amber-400 font-extrabold px-2 py-1 rounded">300 - 800 NJ Money</span>
                </div>
              </div>
            </div>

            {/* How to equip skins */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-pink-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Settings className="w-4 h-4 text-pink-400" /> {t.info_equipHeading}
              </h3>
              <ul className="text-xs text-slate-300 space-y-3 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-pink-400 font-bold">•</span>
                  <span><strong>{t.info_eq1Title}</strong> {t.info_eq1Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400 font-bold">•</span>
                  <span><strong>{t.info_eq2Title}</strong> {t.info_eq2Body}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400 font-bold">•</span>
                  <span><strong>{t.info_eq3Title}</strong> {t.info_eq3Pre} <strong><Check className="w-3 h-3 text-emerald-400 inline-block align-middle" /> {t.info_equipped}</strong>{t.info_eq3Post}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400 font-bold">•</span>
                  <span><strong>{t.info_eq4Title}</strong> {t.info_eq4Pre} <strong>{t.info_onlineArena}</strong>{t.info_eq4Mid}<strong>{t.info_offlinePassPlay}</strong>{t.info_eq4Post}</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {activeSubTab === 'platforms' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            {/* Local hosting instructions */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-cyan-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Laptop className="w-4 h-4 text-cyan-400" /> {t.info_cloudflareHeading}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t.info_cloudflareIntro}
              </p>
              <div className="bg-slate-950 p-4 border border-slate-800 rounded-xl font-mono text-[10px] text-slate-300 leading-normal space-y-2">
                <div>
                  <span className="text-slate-500">{t.info_cfStep1}</span>
                  <div className="text-cyan-400">npm install</div>
                </div>
                <div>
                  <span className="text-slate-500">{t.info_cfStep2}</span>
                  <div className="text-cyan-400">npm run dev</div>
                </div>
                <div>
                  <span className="text-slate-500">{t.info_cfStep3}</span>
                  <div className="text-cyan-400">http://localhost:5173</div>
                </div>
                <div>
                  <span className="text-slate-500">{t.info_cfStep4}</span>
                  <div className="text-cyan-400">npm run build &amp;&amp; npm run preview</div>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {formatStr(t.info_cfNote, { n: GAME_COUNT })}
              </p>
            </div>

            {/* Mobile PWA instructions */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-cyan-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Smartphone className="w-4 h-4 text-cyan-400" /> {t.info_pwaHeading}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t.info_pwaIntro}
              </p>
              <div className="bg-slate-950 p-4 border border-slate-800 rounded-xl font-mono text-[10px] text-slate-300 leading-normal space-y-2">
                <div>
                  <span className="text-slate-500"># iOS Safari:</span>
                  <div className="text-cyan-400">Tap Share <ArrowRight className="w-3 h-3 inline-block align-middle" /> "Add to Home Screen"</div>
                </div>
                <div>
                  <span className="text-slate-500"># Android Chrome:</span>
                  <div className="text-indigo-400">Tap Menu (⋮) <ArrowRight className="w-3 h-3 inline-block align-middle" /> "Install App" / "Add to Home screen"</div>
                </div>
                <div>
                  <span className="text-slate-500"># Desktop Chrome / Edge:</span>
                  <div className="text-cyan-400">{t.info_pwaDesktop}</div>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {t.info_pwaNote}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* FAQs section */}
      <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4" id="faqs">
        <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
          <HelpCircle className="w-4.5 h-4.5 text-indigo-400" /> {t.info_faqHeading}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
          <div className="bg-slate-950/30 p-4 rounded-2xl border border-slate-800/40">
            <span className="font-extrabold text-white block mb-1">{t.info_faq1Q}</span>
            <span>{t.info_faq1A}</span>
          </div>

          <div className="bg-slate-950/30 p-4 rounded-2xl border border-slate-800/40">
            <span className="font-extrabold text-white block mb-1">{t.info_faq2Q}</span>
            <span>{t.info_faq2A}</span>
          </div>

          <div className="bg-slate-950/30 p-4 rounded-2xl border border-slate-800/40">
            <span className="font-extrabold text-white block mb-1">{t.info_faq3Q}</span>
            <span>{t.info_faq3A}</span>
          </div>

          <div className="bg-slate-950/30 p-4 rounded-2xl border border-slate-800/40">
            <span className="font-extrabold text-white block mb-1">{t.info_faq4Q}</span>
            <span>{t.info_faq4A}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
