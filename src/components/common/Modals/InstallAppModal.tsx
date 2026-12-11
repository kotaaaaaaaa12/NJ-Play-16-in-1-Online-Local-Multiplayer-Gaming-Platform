import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Download, Share, PlusSquare, Smartphone, Monitor, CheckCircle, Zap } from 'lucide-react';
import { playMenuClickSound } from '../../../services/audio';
import { useLanguage } from '../../../lib/i18n';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  deferredPrompt?: any;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
  deferredPrompt,
}) => {
  const { t } = useLanguage();
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installedSuccessfully, setInstalledSuccessfully] = useState(false);

  useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    const isInStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    setIsStandalone(isInStandalone);
  }, []);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    playMenuClickSound();
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setInstalledSuccessfully(true);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 15 }}
        className="relative w-full max-w-md bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 border border-indigo-500/40 rounded-3xl p-5 sm:p-6 shadow-[0_0_50px_rgba(99,102,241,0.25)] flex flex-col overflow-hidden"
      >
        {/* Close Button */}
        <button
          onClick={() => {
            playMenuClickSound();
            onClose();
          }}
          className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer z-20"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Title with App Logo */}
        <div className="flex items-center gap-3.5 mb-4 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 p-0.5 shadow-lg shadow-indigo-500/30 flex items-center justify-center overflow-hidden shrink-0">
            <img src="/njplay.png" alt="NJ Play Logo" className="w-full h-full object-cover rounded-[14px]" />
          </div>
          <div>
            <span className="text-[10px] font-black tracking-widest text-indigo-400 uppercase bg-indigo-500/10 border border-indigo-500/30 px-2.5 py-0.5 rounded-full inline-block mb-1">
              PWA WEB APP
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              {t.install_title}
            </h2>
          </div>
        </div>

        {/* App benefits */}
        <div className="grid grid-cols-2 gap-2 my-2">
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-2.5 text-center">
            <span className="text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1"><Zap className="w-3.5 h-3.5 text-amber-400" /> {t.install_instantLaunch}</span>
            <span className="text-[10px] text-slate-400">{t.install_zeroLatency}</span>
          </div>
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-2.5 text-center">
            <span className="text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1"><Smartphone className="w-3.5 h-3.5 text-indigo-400" /> {t.install_fullscreen}</span>
            <span className="text-[10px] text-slate-400">{t.install_noBorders}</span>
          </div>
        </div>

        {/* INSTRUCTIONS OR DIRECT BUTTON */}
        <div className="mt-3 space-y-3">
          {installedSuccessfully || isStandalone ? (
            <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-center flex flex-col items-center">
              <CheckCircle className="w-8 h-8 text-emerald-400 mb-1" />
              <span className="text-sm font-black text-white">{t.install_installedTitle}</span>
              <span className="text-xs text-emerald-300">{t.install_installedDesc}</span>
            </div>
          ) : isIOS ? (
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-4 space-y-2.5 text-xs text-slate-300">
              <div className="font-bold text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-indigo-400" />
                <span>{t.install_iosTitle}</span>
              </div>
              <ol className="space-y-2 list-decimal list-inside pl-1 text-[11px]">
                <li className="leading-relaxed">
                  {t.install_iosStep1a} <strong className="text-indigo-300 inline-flex items-center gap-1 mx-1"><Share className="w-3.5 h-3.5" /> {t.install_shareBtn}</strong> {t.install_iosStep1b}
                </li>
                <li className="leading-relaxed">
                  {t.install_iosStep2a} <strong className="text-amber-300 inline-flex items-center gap-1 mx-1"><PlusSquare className="w-3.5 h-3.5" /> {t.install_addHome}</strong>{t.install_iosStep2b}
                </li>
                <li className="leading-relaxed">
                  {t.install_iosStep3a} <strong className="text-emerald-400 mx-1">{t.install_addBtn}</strong> {t.install_iosStep3b}
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-300 text-center">
                {t.install_prompt}
              </p>
              <button
                onClick={handleInstallClick}
                className="w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 shadow-lg shadow-indigo-600/30 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                {t.install_installNow}
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
export default InstallAppModal;
