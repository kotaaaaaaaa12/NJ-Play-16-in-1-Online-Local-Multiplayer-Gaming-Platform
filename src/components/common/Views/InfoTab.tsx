import React, { useState } from 'react';
import { 
  BookOpen, Trophy, Shield, Star, DollarSign, Award, Target, HelpCircle, 
  Users, Smartphone, Laptop, Music, Sparkles, ShoppingBag, Settings, Flame,
  Sprout, Swords, Brain, Crown, Wand, Gem, Zap, Globe, Lock, Wifi, Palette,
  Dices, Coins, Check, ArrowRight, Scale
} from 'lucide-react';
import { NjMoneyIcon } from '../Core/NjMoneyIcon';

export function InfoTab() {
  const [activeSubTab, setActiveSubTab] = useState<'rules' | 'economy' | 'social' | 'custom' | 'platforms'>('rules');

  const subTabs = [
    { id: 'rules' as const, label: 'Game Rules & Strategy', icon: Target, color: 'text-emerald-400 border-emerald-500/30' },
    { id: 'economy' as const, label: 'Economy & Levels', icon: DollarSign, color: 'text-amber-400 border-amber-500/30' },
    { id: 'social' as const, label: 'Friends & Social Lobby', icon: Users, color: 'text-indigo-400 border-indigo-500/30' },
    { id: 'custom' as const, label: 'Skins & Customization', icon: ShoppingBag, color: 'text-pink-400 border-pink-500/30' },
    { id: 'platforms' as const, label: 'Desktop & APK Guide', icon: Smartphone, color: 'text-cyan-400 border-cyan-500/30' },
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
                Ultimate Ludo King Guide
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Learn the deep rules, mechanics, progression system, and how to export native clients.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-slate-950/60 border border-slate-800 px-4 py-2 rounded-2xl">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-[11px] font-black uppercase text-slate-300">Version 2.4 (Stable Release)</span>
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
                <Target className="w-4 h-4" /> Core Rules & Gameplay
              </h3>
              <ul className="text-xs text-slate-300 space-y-3.5 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">01.</span>
                  <span><strong>Releasing Tokens:</strong> Roll a <strong className="text-emerald-400">6</strong> to deploy a token from the start yard to the active board path.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">02.</span>
                  <span><strong>Consecutive Rolls:</strong> A roll of <strong className="text-white">6</strong> gives you a free extra turn. Beware: Rolling three consecutive <strong className="text-red-400">6s</strong> triggers a penalty, wasting your entire turn!</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">03.</span>
                  <span><strong>Combat & Capturing:</strong> Land directly on an opponent's token to capture it, instantly sending it back to their start yard. Capturing grants you an immediate bonus roll!</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">04.</span>
                  <span><strong>Safe Zones:</strong> Board spaces marked with stars (including the starting spaces of each player) are secure sanctuaries. Tokens on star spaces cannot be captured.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">05.</span>
                  <span><strong>Blockade Tactics:</strong> If you position two of your own tokens on the same space, they form a solid barrier. Opposing tokens cannot leap over or land on this blockade unless they roll an exact path or also possess a block.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold mt-0.5">06.</span>
                  <span><strong>Victory Path:</strong> Guide all four of your tokens through the full color track, up the home pathway, and into the center home zone to win the crown.</span>
                </li>
              </ul>
            </div>

            {/* Strategic Tips */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Flame className="w-4 h-4 text-orange-400" /> Pro Strategies
              </h3>
              <div className="text-xs text-slate-300 space-y-4 leading-relaxed">
                <div className="bg-slate-950/50 p-3.5 border border-slate-800 rounded-xl">
                  <span className="font-bold text-white block mb-1"><Shield className="w-3.5 h-3.5 text-cyan-400 inline-block align-[-2px] mr-1.5" />The Safe Zone Anchor</span>
                  Leave a token parked on a safe star zone near the opponent's path entrance. It acts as an unavoidable hazard that forces opponents to play defensively.
                </div>
                
                <div className="bg-slate-950/50 p-3.5 border border-slate-800 rounded-xl">
                  <span className="font-bold text-white block mb-1"><Scale className="w-3.5 h-3.5 text-indigo-300 inline-block align-[-2px] mr-1.5" />Balanced Distribution</span>
                  Instead of rushing one token all the way home, move multiple tokens out to maintain a solid board presence. This lets you seize opportunities or construct blockades easily.
                </div>

                <div className="bg-slate-950/50 p-3.5 border border-slate-800 rounded-xl">
                  <span className="font-bold text-white block mb-1"><Flame className="w-3.5 h-3.5 text-orange-400 inline-block align-[-2px] mr-1.5" />Blockade Choking</span>
                  Build blockades right before your home path entrance to prevent fast-running opponent tokens from sliding past you or sneaking in.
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
                <DollarSign className="w-4 h-4" /> Gold Coins & Rewards
              </h3>
              <ul className="text-xs text-slate-300 space-y-3 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold mt-0.5">•</span>
                  <span><strong>Customizing Items:</strong> Gold coins are the premium currency used to purchase board skins, dice patterns, and custom tokens in the Skins Shop.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold mt-0.5">•</span>
                  <span><strong>Earning in Lobbies:</strong> Join public tables with entry fees. The winner of the game takes home the aggregate coin pot minus minor lobby fees!</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold mt-0.5">•</span>
                  <span><strong>NJ Money Gift System:</strong> Open any registered friend's profile from the Lobbies interface to send them a gift! Presets let you instantly transfer <strong>100, 500, or 1,000 NJ Money</strong> to their wallet.</span>
                </li>
              </ul>
            </div>

            {/* Level and experience points */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Award className="w-4 h-4" /> Levels & Ranks
              </h3>
              <ul className="text-xs text-slate-300 space-y-3 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>XP Accumulation:</strong> Earn experience points (XP) dynamically as you play matches.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>Winning Bonus:</strong> Slaying the competition grants a whopping <strong>+100 XP</strong> per victory.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>Participation Reward:</strong> Even if you lose a hard-fought battle, you receive <strong>+20 XP</strong> for completing the game.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>Level Up Boundary:</strong> Each level requires <strong>150 XP</strong>. Every time you level up, you gain bragging rights and level-locked skin store items.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold mt-0.5">•</span>
                  <span><strong>Ranks by Matches Played:</strong> Ranks represent your cumulative experience:</span>
                </li>
              </ul>

              <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-800/50 max-h-[160px] overflow-y-auto scrollbar-thin pr-1">
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-emerald-500">ROOKIE</div>
                    <div className="text-[9px] text-slate-500">0 Games Played</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Star className="w-4 h-4 text-teal-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-teal-400">SKILLED</div>
                    <div className="text-[9px] text-slate-500 font-mono">10 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Swords className="w-4 h-4 text-indigo-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-indigo-400">PRO</div>
                    <div className="text-[9px] text-slate-500 font-mono">25 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <span className="flex gap-0.5 shrink-0"><Star className="w-4 h-4 text-blue-400" /><Star className="w-4 h-4 text-blue-400" /></span>
                  <div>
                    <div className="font-extrabold text-[10px] text-blue-400">VETERAN</div>
                    <div className="text-[9px] text-slate-500 font-mono">50 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Brain className="w-4 h-4 text-purple-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-purple-400">EXPERT</div>
                    <div className="text-[9px] text-slate-500 font-mono">100 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <span className="flex gap-0.5 shrink-0"><Star className="w-4 h-4 text-pink-400" /><Star className="w-4 h-4 text-pink-400" /><Star className="w-4 h-4 text-pink-400" /></span>
                  <div>
                    <div className="font-extrabold text-[10px] text-pink-400">WARRIOR</div>
                    <div className="text-[9px] text-slate-500 font-mono">200 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-cyan-400">ELITE</div>
                    <div className="text-[9px] text-slate-500 font-mono">350 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-yellow-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-yellow-400">KNIGHT</div>
                    <div className="text-[9px] text-slate-500 font-mono">500 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-500 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-orange-500 font-black">CHAMPION</div>
                    <div className="text-[9px] text-slate-500 font-mono">750 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-amber-500 font-black">MASTER</div>
                    <div className="text-[9px] text-slate-500 font-mono">1,000 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Wand className="w-4 h-4 text-violet-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-violet-400 font-black">GRANDMASTER</div>
                    <div className="text-[9px] text-slate-500 font-mono">2,000 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Gem className="w-4 h-4 text-cyan-300 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-cyan-300 font-black">LEGENDARY</div>
                    <div className="text-[9px] text-slate-500 font-mono">3,500 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-fuchsia-400 font-black">COSMIC EMPEROR</div>
                    <div className="text-[9px] text-slate-500 font-mono">5,000 Games</div>
                  </div>
                </div>
                <div className="bg-slate-950/60 p-2 border border-slate-800 rounded-xl flex items-center gap-2">
                  <Zap className="w-4 h-4 text-yellow-300 shrink-0" />
                  <div>
                    <div className="font-extrabold text-[10px] text-yellow-300 font-black">SUPREME GOD</div>
                    <div className="text-[9px] text-slate-500 font-mono font-bold text-yellow-400/80">10,000 Games</div>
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
                <Users className="w-4 h-4" /> Friends System
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Connect with players around the globe. Logged-in players can access the <strong>Friends Tab</strong> to build an interactive community:
              </p>
              <ul className="text-xs text-slate-300 space-y-3 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong>Search & Invite:</strong> Use the friend search box to find users instantly by their username or email. Send a request with one click.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong>Friend Status Indicator:</strong> See instantly if your friends are <strong><span className="inline-block w-2.5 h-2.5 rounded-full bg-slate-400 align-middle" /> Offline</strong>, <strong><span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 align-middle" /> Online (Idle)</strong>, or <strong><Swords className="w-3 h-3 text-indigo-400 inline-block align-middle" /> In-Match</strong>.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong>Direct Profiler:</strong> Click any friend's name to view their complete gaming stats card (Win/Loss ratio, total coins, active badges, current levels).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold">•</span>
                  <span><strong>Interactive Gifting:</strong> Send free gold coins daily from your surplus to support your friends' custom store purchases.</span>
                </li>
              </ul>
            </div>

            {/* Multiplayer lobbing */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Trophy className="w-4 h-4" /> Lobbies & Game Modes
              </h3>
              <div className="text-xs text-slate-300 space-y-3">
                <div className="bg-slate-950/40 p-3 border border-slate-800/60 rounded-xl">
                  <span className="font-bold text-white block"><Globe className="w-3.5 h-3.5 text-sky-400 inline-block align-[-2px] mr-1.5" />Public Live Rooms</span>
                  Host a room with customizable player counts (2, 3, or 4 players) and toggle between stakes to allow anyone in the global lobby list to join your table.
                </div>
                
                <div className="bg-slate-950/40 p-3 border border-slate-800/60 rounded-xl">
                  <span className="font-bold text-white block"><Lock className="w-3.5 h-3.5 text-amber-400 inline-block align-[-2px] mr-1.5" />Private Code Matchmaking</span>
                  Toggle on the private match option to lock your room. Share your unique auto-generated Room Code with friends via instant messengers. Only players entering the correct code can join!
                </div>

                <div className="bg-slate-950/40 p-3 border border-slate-800/60 rounded-xl">
                  <span className="font-bold text-white block"><Wifi className="w-3.5 h-3.5 text-emerald-400 inline-block align-[-2px] mr-1.5" />Offline Local Party Mode</span>
                  No internet? Select the Offline Pass-and-Play mode to play on a single screen. Set individual usernames, colors, and pass the device around!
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
                <ShoppingBag className="w-4 h-4" /> Skins Store Catalog
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Personalize your matches by acquiring beautiful themes from the shop! Simply click <strong>Skins Shop</strong> in the header and browse three categories:
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center bg-slate-950/60 border border-slate-800 p-2.5 rounded-xl">
                  <div>
                    <span className="font-bold text-white"><Palette className="w-3.5 h-3.5 text-pink-400 inline-block align-[-2px] mr-1.5" />Board Skins</span>
                    <span className="text-[10px] text-slate-500 block">Classic, Neon Purple, Wooden Classic, Cosmic Space, Desert Sands</span>
                  </div>
                  <span className="text-[10px] bg-indigo-950 text-indigo-400 font-extrabold px-2 py-1 rounded">500 - 1500 NJ Money</span>
                </div>

                <div className="flex justify-between items-center bg-slate-950/60 border border-slate-800 p-2.5 rounded-xl">
                  <div>
                    <span className="font-bold text-white"><Dices className="w-3.5 h-3.5 text-indigo-400 inline-block align-[-2px] mr-1.5" />Dice Skins</span>
                    <span className="text-[10px] text-slate-500 block">Classic White, Golden Royal, Cosmic Glow, Fireball Red, Diamond Crystal</span>
                  </div>
                  <span className="text-[10px] bg-pink-950 text-pink-400 font-extrabold px-2 py-1 rounded">250 - 1000 NJ Money</span>
                </div>

                <div className="flex justify-between items-center bg-slate-950/60 border border-slate-800 p-2.5 rounded-xl">
                  <div>
                    <span className="font-bold text-white"><Coins className="w-3.5 h-3.5 text-amber-400 inline-block align-[-2px] mr-1.5" />Token Shapes</span>
                    <span className="text-[10px] text-slate-500 block">Standard Circle, Shield Crest, Star Jewel, Heart Shape, Diamond Gem</span>
                  </div>
                  <span className="text-[10px] bg-amber-950 text-amber-400 font-extrabold px-2 py-1 rounded">300 - 800 NJ Money</span>
                </div>
              </div>
            </div>

            {/* How to equip skins */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-pink-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Settings className="w-4 h-4 text-pink-400" /> Equipping Your Cosmetics
              </h3>
              <ul className="text-xs text-slate-300 space-y-3 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-pink-400 font-bold">•</span>
                  <span><strong>Auto-Equip on Buy:</strong> Purchased items will immediately trigger a choice to equip them.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400 font-bold">•</span>
                  <span><strong>Profile Inventory:</strong> Open your own profile statistics page by clicking your avatar in the upper right. Scroll down to your Inventory panel to see your unlocked collection!</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400 font-bold">•</span>
                  <span><strong>Equipping items:</strong> Just click any unlocked skin card in your inventory. A green checkmark <strong><Check className="w-3 h-3 text-emerald-400 inline-block align-middle" /> Equipped</strong> indicator will activate.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-pink-400 font-bold">•</span>
                  <span><strong>Universal Application:</strong> Equipped skins are applied universally, meaning your custom board theme, dice animations, and token icons will show up in both <strong>Online Arena</strong> matches and <strong>Offline Pass & Play</strong> games!</span>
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
                <Laptop className="w-4 h-4 text-cyan-400" /> Cloudflare Hosting
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                NJ Play runs on Cloudflare Workers with a D1 database:
              </p>
              <div className="bg-slate-950 p-4 border border-slate-800 rounded-xl font-mono text-[10px] text-slate-300 leading-normal space-y-2">
                <div>
                  <span className="text-slate-500"># 1. Install Node.js dependencies</span>
                  <div className="text-cyan-400">npm install</div>
                </div>
                <div>
                  <span className="text-slate-500"># 2. Run local development server</span>
                  <div className="text-cyan-400">npm run dev</div>
                </div>
                <div>
                  <span className="text-slate-500"># 3. Access in any browser</span>
                  <div className="text-cyan-400">http://localhost:5173</div>
                </div>
                <div>
                  <span className="text-slate-500"># 4. Build for standalone production</span>
                  <div className="text-cyan-400">npm run build &amp;&amp; npm run preview</div>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                All accounts, coins, skins, and 16 multiplayer arcade games run on Cloudflare Workers + D1.
              </p>
            </div>

            {/* Mobile PWA instructions */}
            <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-cyan-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
                <Smartphone className="w-4 h-4 text-cyan-400" /> Mobile Web App / PWA
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                NJ Play is fully responsive and installable as a Progressive Web App (PWA) on iOS, Android, and Desktop:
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
                  <div className="text-cyan-400">Click install icon in the address bar</div>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Enjoy full-screen, ultra-low latency multiplayer games with touch gestures, responsive board views, and instant real-time synchronization.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* FAQs section */}
      <div className="bg-slate-900 border border-slate-800/60 rounded-3xl p-6 shadow-xl space-y-4" id="faqs">
        <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-800 pb-3">
          <HelpCircle className="w-4.5 h-4.5 text-indigo-400" /> Frequently Asked Questions
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
          <div className="bg-slate-950/30 p-4 rounded-2xl border border-slate-800/40">
            <span className="font-extrabold text-white block mb-1">Q: I lost connection mid-game! Can I reconnect?</span>
            <span>A: Yes! Our local server preserves the room state in real-time. Simply refresh your page, make sure you are logged into the same account, and you will see an "Active Game Detected" or simply enter the same room code to resume play!</span>
          </div>

          <div className="bg-slate-950/30 p-4 rounded-2xl border border-slate-800/40">
            <span className="font-extrabold text-white block mb-1">Q: Do other players see my equipped skins?</span>
            <span>A: Absolutely. When playing in a Public or Private room, your board skin, custom-colored tiles, special dice designs, and unique token icons are broadcasted real-time to all spectators and opponents.</span>
          </div>

          <div className="bg-slate-950/30 p-4 rounded-2xl border border-slate-800/40">
            <span className="font-extrabold text-white block mb-1">Q: How can I change my profile avatar?</span>
            <span>A: Click your profile icon in the top header. You can change your nickname, select from dozens of retro/cyber avatars, or purchase higher-tier titles with gold coins to custom craft your identity!</span>
          </div>

          <div className="bg-slate-950/30 p-4 rounded-2xl border border-slate-800/40">
            <span className="font-extrabold text-white block mb-1">Q: Is the dice roll truly fair?</span>
            <span>A: Yes. The dice roll uses standard cryptographically secure pseudo-random number generation (PRNG) directly through JavaScript's local math libraries combined with server seed calculations to ensure 100% fair roll probability.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
