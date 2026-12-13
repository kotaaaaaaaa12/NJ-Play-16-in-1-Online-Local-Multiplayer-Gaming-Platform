import React, { useState } from 'react';
import { 
  Volume2, 
  VolumeX, 
  Music, 
  Settings as SettingsIcon, 
  MessageSquare, 
  Hand, 
  Gamepad2, 
  X, 
  LogOut, 
  Globe, 
  Shield, 
  Sliders, 
  Zap, 
  Copy, 
  Check, 
  Trash2, 
  Bell, 
  Sparkles,
  Info,
  Radio
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FlagIcon } from '../FlagIcon';
import { setLanguage, useLanguage } from '../../../lib/i18n';
import { playDiceRollSound, playNotificationSound, playMenuClickSound } from '../../../services/audio';
import { safeStorage } from '../../../services/storage';

interface SettingsProps {
  showSettings: boolean;
  muted: boolean;
  setMuted: (val: boolean) => void;
  setLocalMuted: (val: boolean) => void;
  volumeLevel: number;
  setVolume: (val: number) => void;
  setLocalVolumeLevel: (val: number) => void;
  soundSettings: { music: boolean; game: boolean; sticker: boolean; ui: boolean };
  updateSoundConfig: (key: 'music' | 'game' | 'sticker' | 'ui', val: boolean) => void;
  userId: string | null;
  isAdmin?: boolean;
  showForceDicePanel?: boolean;
  setShowForceDicePanel?: (val: boolean) => void;
  onClose?: () => void;
  onLogout?: () => void;
}

export function Settings({
  showSettings,
  muted,
  setMuted,
  setLocalMuted,
  volumeLevel,
  setVolume,
  setLocalVolumeLevel,
  soundSettings,
  updateSoundConfig,
  userId,
  isAdmin,
  onClose,
  onLogout
}: SettingsProps) {
  const [activeTab, setActiveTab] = useState<'audio' | 'gameplay' | 'language' | 'account'>('audio');
  const [copiedUid, setCopiedUid] = useState(false);
  const [clearedCache, setClearedCache] = useState(false);
  const { lang: currentLang, t } = useLanguage();

  // Language code -> flag country code (en uses GB, ar uses SA).
  // v1.2.18: only languages with actual translation data are listed —
  // es/fr/de/tr/hi had no translations, so picking one silently reverted
  // to English on reload; ph/bn had translations but were missing here.
  const LANG_FLAG_CODE: Record<string, string> = {
    en: 'gb',
    ja: 'jp',
    ar: 'sa',
    ph: 'ph',
    bn: 'bd',
  };

  const LANGUAGES = [
    { code: 'en', label: 'English', flag: '🇬🇧' },
    { code: 'ja', label: '日本語', flag: '🇯🇵' },
    { code: 'ar', label: 'العربية', flag: '🇸🇦' },
    { code: 'ph', label: 'Filipino', flag: '🇵🇭' },
    { code: 'bn', label: 'বাংলা', flag: '🇧🇩' },
  ];

  const handleTestSound = () => {
    playDiceRollSound();
  };

  const handleClearLocalCache = () => {
    try {
      window.sessionStorage.clear();
      setClearedCache(true);
      setTimeout(() => setClearedCache(false), 2500);
    } catch (e) {}
  };

  if (!showSettings) return null;

  // v1.4.13: lobby-scope on the root div so the modal follows the
  // active app theme in the game screen too (the game branch root has
  // no lobby-scope, so without this the panel stayed dark slate while
  // the lobby showed the same modal frosted/light). No board inside.
  return (
    <div className="lobby-scope fixed inset-0 z-[50000] flex items-center justify-center p-2 sm:p-6 bg-slate-950/90 backdrop-blur-2xl overflow-y-auto">
      {/* Background click to dismiss */}
      <div onClick={onClose} className="fixed inset-0 pointer-events-auto" />

      {/* FULL-PAGE IMMERSIVE SETTINGS CENTER CARD */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 15 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative w-full max-w-3xl bg-slate-900/95 border border-indigo-500/30 rounded-[2.5rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] overflow-hidden text-white font-sans z-10 max-h-[92vh] flex flex-col pointer-events-auto"
      >
        {/* HEADER BAR */}
        <div className="relative p-6 sm:p-8 bg-gradient-to-r from-slate-950 via-indigo-950 to-purple-950 border-b border-indigo-500/20 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 border border-indigo-400 p-0.5 flex items-center justify-center shadow-lg shadow-indigo-950/50">
              <SettingsIcon className="w-6 h-6 text-white animate-spin-slow" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 font-mono flex items-center gap-1">
                <Radio className="w-2.5 h-2.5 text-indigo-400 animate-pulse" /> {t.settings_preferences}
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wider font-display">
                {t.settings}
              </h2>
            </div>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-2xl bg-slate-950/60 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition-all cursor-pointer active:scale-90"
              title={t.settings_closeTitle}
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* CATEGORY TABS */}
        <div className="flex items-center gap-2 p-3 sm:p-4 bg-slate-950/60 border-b border-slate-800/80 overflow-x-auto scrollbar-thin shrink-0">
          {[
            { id: 'audio', label: t.settings_tabSound, icon: Volume2 },
            { id: 'gameplay', label: t.settings_tabGameplay, icon: Gamepad2 },
            { id: 'language', label: t.languageLabel, icon: Globe },
            { id: 'account', label: t.settings_tabAccount, icon: Shield },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playMenuClickSound();
                  setActiveTab(tab.id as any);
                }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all duration-300 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'btn-accent shadow-md border border-white/20'
                    : 'bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* SCROLLABLE CONTENT BODY */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 scrollbar-thin">
          
          {/* TAB 1: AUDIO & SOUND FX */}
          {activeTab === 'audio' && (
            <div className="space-y-6 max-w-xl mx-auto">
              {/* MASTER VOLUME CONTROLLER */}
              <div className="bg-slate-950/80 border border-slate-800 p-5 rounded-3xl space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-indigo-300 flex items-center gap-2">
                    <Volume2 className="w-4 h-4" /> {t.volume}
                  </span>
                  <span className="text-xs font-mono font-black text-amber-400">
                    {muted ? t.settings_muted : `${Math.round(volumeLevel * 100)}%`}
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <button
                    onClick={() => {
                      const nextMute = !muted;
                      setMuted(nextMute);
                      setLocalMuted(nextMute);
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer hover:scale-105 active:scale-95 flex items-center justify-center shrink-0 ${
                      muted 
                        ? 'bg-rose-950/60 text-rose-400 border-rose-900/60' 
                        : 'bg-indigo-950/60 text-indigo-400 border-indigo-900/60'
                    }`}
                    title={muted ? t.settings_unmuteTitle : t.settings_muteTitle}
                  >
                    {muted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-indigo-400" />}
                  </button>

                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={muted ? 0 : volumeLevel}
                    onChange={(e) => {
                      const newVol = parseFloat(e.target.value);
                      setVolume(newVol);
                      setLocalVolumeLevel(newVol);
                      if (newVol > 0 && muted) {
                        setMuted(false);
                        setLocalMuted(false);
                      }
                    }}
                    className="w-full h-2.5 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    style={{ accentColor: '#6366f1' }}
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    onClick={handleTestSound}
                    className="px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl text-xs font-bold uppercase transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t.settings_testSound}</span>
                  </button>
                </div>
              </div>

              {/* INDIVIDUAL SOUND CHANNELS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Background Music */}
                <button
                  onClick={() => updateSoundConfig('music', !soundSettings.music)}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer ${
                    soundSettings.music 
                      ? 'btn-accent border-white/20' 
                      : 'bg-slate-950/60 border-slate-850 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Music className="w-5 h-5" />
                    <div className="text-left">
                      <span className="text-xs font-black uppercase tracking-wider block">{t.music}</span>
                      <span className="text-[10px] text-slate-400">{t.settings_musicDesc}</span>
                    </div>
                  </div>
                  <div className={`w-3.5 h-3.5 rounded-full ${soundSettings.music ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]' : 'bg-slate-700'}`} />
                </button>

                {/* Game SFX */}
                <button
                  onClick={() => updateSoundConfig('game', !soundSettings.game)}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer ${
                    soundSettings.game 
                      ? 'bg-indigo-950/30 border-indigo-500/40 text-indigo-400' 
                      : 'bg-slate-950/60 border-slate-850 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Gamepad2 className="w-5 h-5" />
                    <div className="text-left">
                      <span className="text-xs font-black uppercase tracking-wider block">{t.gameSfx}</span>
                      <span className="text-[10px] text-slate-400">{t.settings_gameDesc}</span>
                    </div>
                  </div>
                  <div className={`w-3.5 h-3.5 rounded-full ${soundSettings.game ? 'bg-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.8)]' : 'bg-slate-700'}`} />
                </button>

                {/* Reactions */}
                <button
                  onClick={() => updateSoundConfig('sticker', !soundSettings.sticker)}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer ${
                    soundSettings.sticker 
                      ? 'btn-accent border-white/20' 
                      : 'bg-slate-950/60 border-slate-850 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <MessageSquare className="w-5 h-5" />
                    <div className="text-left">
                      <span className="text-xs font-black uppercase tracking-wider block">{t.reactions}</span>
                      <span className="text-[10px] text-slate-400">{t.settings_reactionsDesc}</span>
                    </div>
                  </div>
                  <div className={`w-3.5 h-3.5 rounded-full ${soundSettings.sticker ? 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.8)]' : 'bg-slate-700'}`} />
                </button>

                {/* UI Click FX */}
                <button
                  onClick={() => updateSoundConfig('ui', !soundSettings.ui)}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer ${
                    soundSettings.ui 
                      ? 'btn-accent border-white/20' 
                      : 'bg-slate-950/60 border-slate-850 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Hand className="w-5 h-5" />
                    <div className="text-left">
                      <span className="text-xs font-black uppercase tracking-wider block">{t.touchUi}</span>
                      <span className="text-[10px] text-slate-400">{t.settings_uiDesc}</span>
                    </div>
                  </div>
                  <div className={`w-3.5 h-3.5 rounded-full ${soundSettings.ui ? 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]' : 'bg-slate-700'}`} />
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: GAMEPLAY PREFERENCES */}
          {activeTab === 'gameplay' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="bg-slate-950/80 border border-slate-800 p-5 rounded-3xl space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-indigo-300">
                  {t.settings_perfTitle}
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {t.settings_perfDesc}
                </p>
                <div className="pt-2">
                  <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 px-3 py-1 rounded-full inline-flex items-center gap-1.5">
                    <Check className="w-3 h-3" /> {t.settings_fpsBadge}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: LANGUAGE SELECTOR */}
          {activeTab === 'language' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <h4 className="text-xs font-black uppercase tracking-wider text-indigo-300">
                {t.settings_chooseLang}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {LANGUAGES.map((lang) => {
                  const isSelected = currentLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      onClick={() => {
                        setLanguage(lang.code as any);
                        window.location.reload();
                      }}
                      className={`p-4 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                        isSelected 
                          ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-lg' 
                          : 'bg-slate-950/60 border-slate-850 hover:border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <FlagIcon code={LANG_FLAG_CODE[lang.code] ?? lang.code} className="w-6 h-4 object-cover rounded-[2px] shrink-0" />
                        <span className="text-xs font-black">{lang.label}</span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: ACCOUNT & DEVICE */}
          {activeTab === 'account' && (
            <div className="space-y-4 max-w-xl mx-auto">
              {/* UID Capsule */}
              {userId && (
                <div className="bg-slate-950/80 border border-slate-800 p-5 rounded-3xl space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{t.settings_uidLabel}</span>
                  <div className="flex items-center justify-between bg-slate-900 p-3 rounded-2xl border border-slate-800">
                    <span className="text-xs font-mono font-bold text-slate-300 truncate max-w-xs">{userId}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(userId);
                        setCopiedUid(true);
                        setTimeout(() => setCopiedUid(false), 1500);
                      }}
                      className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
                      title={t.common_copyUid}
                    >
                      {copiedUid ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Local Storage Flush */}
              <div className="bg-slate-950/80 border border-slate-800 p-5 rounded-3xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-slate-200 block">{t.settings_cacheTitle}</span>
                  <span className="text-[10px] text-slate-400">{t.settings_cacheDesc}</span>
                </div>
                <button
                  onClick={handleClearLocalCache}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-750 text-slate-300 text-xs font-bold rounded-xl uppercase transition cursor-pointer"
                >
                  {clearedCache ? t.settings_cleared : t.settings_flushCache}
                </button>
              </div>

              {/* Logout Action */}
              {onLogout && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onClose) onClose();
                      onLogout();
                    }}
                    className="w-full py-3.5 px-4 bg-rose-500/10 hover:bg-rose-500/20 hover:text-white border border-rose-500/30 text-rose-400 font-black text-xs uppercase tracking-wider rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.logOut}</span>
                  </button>
                </div>
              )}
            </div>
          )}

        </div>
      </motion.div>
    </div>
  );
}

export default Settings;
