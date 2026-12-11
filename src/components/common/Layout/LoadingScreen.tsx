import React, { useState, useEffect } from 'react';
import { Gamepad2, Sparkles, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../../lib/i18n';

interface LoadingScreenProps {
  message?: string;
  subMessage?: string;
  minDurationMs?: number;
  onFinished?: () => void;
}


export function LoadingScreen({
  message,
  subMessage,
  minDurationMs = 1800,
  onFinished
}: LoadingScreenProps) {
  const { t } = useLanguage();
  const displayMessage = message ?? t.common_loadingRealm;
  const LOADING_STEPS = [
    t.loading_step1,
    t.loading_step2,
    t.loading_step3,
    t.loading_step4,
    t.loading_step5,
    t.loading_step6,
  ];
  const [progress, setProgress] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const startTime = Date.now();
    const intervalTime = 30; // update every 30ms

    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const rawRatio = elapsed / minDurationMs;

      // Logarithmic curve for realistic feel
      let nextProgress = Math.min(100, Math.floor(Math.pow(Math.min(rawRatio, 1), 0.8) * 100));

      setProgress(nextProgress);

      // Cycle status message steps based on progress
      const currentStep = Math.min(
        LOADING_STEPS.length - 1,
        Math.floor((nextProgress / 100) * LOADING_STEPS.length)
      );
      setStepIndex(currentStep);

      if (elapsed >= minDurationMs && nextProgress >= 100) {
        clearInterval(timer);
        if (onFinished) {
          setTimeout(onFinished, 150);
        }
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [minDurationMs, onFinished]);

  return (
    <div className="lobby-scope fixed inset-0 z-50 flex items-center justify-center bg-slate-950 text-white font-sans overflow-hidden select-none">
      {/* Background radial glow accents */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none animate-pulse" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-purple-600/15 rounded-full blur-[90px] pointer-events-none" />

      {/* Main Glassmorphic Card */}
      <div className="relative z-10 max-w-sm sm:max-w-md w-full mx-4 p-8 rounded-3xl bg-slate-900/80 border border-slate-800/80 backdrop-blur-2xl shadow-[0_0_50px_rgba(79,70,229,0.2)] flex flex-col items-center text-center">
        
        {/* Animated Icon Ring */}
        <div className="relative mb-6">
          <div className="absolute -inset-2 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl blur-lg opacity-60 animate-pulse" />
          <div className="relative w-20 h-20 rounded-2xl bg-slate-950 border border-indigo-500/40 flex items-center justify-center shadow-inner">
            <Gamepad2 className="w-10 h-10 text-indigo-400 animate-bounce" />
          </div>
          <div className="absolute -bottom-1 -right-1 bg-indigo-500 p-1.5 rounded-full text-black shadow-md">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Title */}
        <h2 className="text-xl sm:text-2xl font-black tracking-wider uppercase bg-gradient-to-r from-white via-slate-200 to-indigo-300 bg-clip-text text-transparent mb-1">
          {displayMessage}
        </h2>

        {/* Subtitle / Step description */}
        <p className="text-xs sm:text-sm text-indigo-300/80 font-medium mb-8 h-5 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 inline" />
          <span>{subMessage || LOADING_STEPS[stepIndex]}</span>
        </p>

        {/* Progress Bar Container */}
        <div className="w-full bg-slate-950 border border-slate-800/90 rounded-2xl p-1.5 shadow-inner relative overflow-hidden mb-3">
          {/* Progress Fill */}
          <div
            className="h-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-all duration-150 ease-out relative overflow-hidden shadow-[0_0_12px_rgba(168,85,247,0.6)]"
            style={{ width: `${Math.max(4, progress)}%` }}
          >
            {/* Shimmer Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]" />
          </div>
        </div>

        {/* Percentage Counter & Status */}
        <div className="w-full flex items-center justify-between text-xs font-mono font-bold px-1">
          <span className="text-slate-400 tracking-wider">{t.loading_systemLoading}</span>
          <span className="text-indigo-400 text-sm font-extrabold tracking-widest">{progress}%</span>
        </div>
      </div>
    </div>
  );
}
