import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Trophy, Zap, ShieldCheck, ChevronRight, X, PartyPopper, ArrowRight } from 'lucide-react';
import { playLuckyWinFanfareSound, triggerClaimSound } from '../../../services/audio';
import { NjMoneyIcon } from '../Core/NjMoneyIcon';
import { useLanguage, formatStr, type Translations } from '../../../lib/i18n';

interface LevelUpModalProps {
  isOpen: boolean;
  oldLevel: number;
  newLevel: number;
  bonusCoins?: number;
  onClaim?: (bonusCoins: number) => void;
  onClose: () => void;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({
  isOpen,
  oldLevel,
  newLevel,
  bonusCoins = 1000,
  onClaim,
  onClose
}) => {
  const { t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(10);
  const hasClaimedRef = useRef<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      playLuckyWinFanfareSound();
      setTimeLeft(10);
      hasClaimedRef.current = false;
    }
  }, [isOpen]);

  const handleClaim = () => {
    if (hasClaimedRef.current) return;
    hasClaimedRef.current = true;
    triggerClaimSound();
    if (onClaim) {
      onClaim(bonusCoins);
    }
    onClose();
  };

  // 10-second auto-close timer
  useEffect(() => {
    if (!isOpen) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!hasClaimedRef.current) {
            hasClaimedRef.current = true;
            triggerClaimSound();
            if (onClaim) {
              onClaim(bonusCoins);
            }
            onClose();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, bonusCoins, onClaim, onClose]);

  // Canvas particle confetti effect
  useEffect(() => {
    if (!isOpen) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Particle colors
    const colors = ['#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6', '#10b981', '#f43f5e', '#fbbf24', '#38bdf8'];

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      rotation: number;
      vRot: number;
      shape: 'circle' | 'square' | 'star';
      opacity: number;
      gravity: number;
      drag: number;
    }

    const particles: Particle[] = [];
    const particleCount = 120;

    // Create particles from center explosion point
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 12 + 4;
      particles.push({
        x: width / 2,
        y: height / 2 - 50,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        shape: Math.random() > 0.6 ? 'star' : Math.random() > 0.3 ? 'square' : 'circle',
        opacity: 1,
        gravity: 0.15,
        drag: 0.98
      });
    }

    const drawStar = (ctx: CanvasRenderingContext2D, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        ctx.lineTo(Math.cos((18 + i * 72) * Math.PI / 180) * r, -Math.sin((18 + i * 72) * Math.PI / 180) * r);
        ctx.lineTo(Math.cos((54 + i * 72) * Math.PI / 180) * (r / 2), -Math.sin((54 + i * 72) * Math.PI / 180) * (r / 2));
      }
      ctx.closePath();
      ctx.fill();
    };

    let startTime = Date.now();

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const elapsed = Date.now() - startTime;

      particles.forEach((p) => {
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        if (elapsed > 2000) {
          p.opacity = Math.max(0, p.opacity - 0.015);
        }

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'star') {
          drawStar(ctx, p.size);
        } else if (p.shape === 'square') {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      });

      if (elapsed < 4000) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [isOpen]);

  const getLevelTierTitle = (lvl: number, t: Translations) => {
    if (lvl >= 50) return { title: t.levelup_tierLegendary, color: 'text-amber-300', bg: 'from-amber-500 to-yellow-600' };
    if (lvl >= 30) return { title: t.levelup_tierSupreme, color: 'text-purple-300', bg: 'from-purple-600 to-pink-600' };
    if (lvl >= 20) return { title: t.levelup_tierDiamond, color: 'text-cyan-300', bg: 'from-cyan-500 to-blue-600' };
    if (lvl >= 10) return { title: t.levelup_tierGold, color: 'text-yellow-300', bg: 'from-amber-500 to-yellow-500' };
    if (lvl >= 5) return { title: t.levelup_tierSilver, color: 'text-slate-200', bg: 'from-slate-400 to-slate-600' };
    return { title: t.levelup_tierBronze, color: 'text-orange-300', bg: 'from-amber-700 to-orange-800' };
  };

  const tier = getLevelTierTitle(newLevel, t);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          {/* Confetti Canvas */}
          <canvas
            ref={canvasRef}
            className="fixed inset-0 pointer-events-none z-[130]"
          />

          {/* Backdrop with rotating rays effect */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center overflow-hidden"
            onClick={handleClaim}
          >
            {/* Rotating sunburst radial rays */}
            <div className="absolute w-[800px] h-[800px] opacity-20 animate-[spin_20s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0_15deg,rgba(245,158,11,0.5)_15deg_30deg,transparent_30deg_45deg,rgba(236,72,153,0.5)_45deg_60deg,transparent_60deg_75deg,rgba(139,92,246,0.5)_75deg_90deg,transparent_90deg)] rounded-full pointer-events-none" />
          </motion.div>

          {/* Main Card Container */}
          <motion.div
            initial={{ scale: 0.7, opacity: 0, y: 50 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 30 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className="relative w-full max-w-md bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 border-2 border-yellow-500/50 rounded-[36px] p-6 sm:p-8 shadow-[0_0_80px_rgba(245,158,11,0.35)] text-center text-white font-sans overflow-hidden z-[140]"
          >
            {/* Top-Right Close Button */}
            <button
              onClick={handleClaim}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-800/80 border border-slate-700/80 text-slate-300 hover:text-white hover:bg-slate-700 transition-all cursor-pointer z-50 shadow-md"
              title={t.common_close}
            >
              <X className="w-5 h-5" />
            </button>

            {/* Background Ambient Glows */}
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-72 h-72 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

            {/* Sparkles Floating */}
            <div className="flex justify-between items-center mb-2 px-4 pr-10">
              <Sparkles className="w-6 h-6 text-yellow-400 animate-pulse" />
              <span className="text-[10px] uppercase font-black tracking-[0.3em] text-yellow-400/90 bg-yellow-500/10 border border-yellow-500/20 px-3 py-1 rounded-full shadow-sm">
                {t.levelup_threshold}
              </span>
              <Sparkles className="w-6 h-6 text-yellow-400 animate-pulse" />
            </div>

            {/* Animated Header Banner */}
            <motion.div
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="mb-4"
            >
              <h2 className="text-3xl sm:text-4xl font-black tracking-wider bg-gradient-to-r from-amber-700 via-amber-600 to-yellow-600 bg-clip-text text-transparent uppercase drop-shadow-sm italic">
                {t.levelup_title}
              </h2>
              <div className="mt-2 text-xs sm:text-sm font-bold text-slate-100 bg-amber-500/15 border border-amber-500/30 px-3.5 py-2 rounded-2xl inline-flex items-center gap-1.5 shadow-sm">
                <PartyPopper className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{t.levelup_congrats}</span>
                <span className="text-yellow-400 font-black">{formatStr(t.levelup_level, { n: oldLevel })}</span>
                <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-emerald-400 font-black">{formatStr(t.levelup_level, { n: newLevel })}</span>
              </div>
            </motion.div>

            {/* Level Transition Visual Badge */}
            <div className="relative my-5 flex items-center justify-center gap-4">
              {/* Old Level */}
              <div className="flex flex-col items-center opacity-60 scale-90">
                <span className="text-[10px] uppercase font-black text-slate-400 mb-1">{t.levelup_previous}</span>
                <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center font-mono text-xl font-black text-slate-300 shadow-inner">
                  {oldLevel}
                </div>
              </div>

              {/* Arrow Indicator */}
              <motion.div
                animate={{ x: [0, 5, 0] }}
                transition={{ repeat: Infinity, duration: 1.2 }}
                className="text-amber-400 flex items-center justify-center"
              >
                <ChevronRight className="w-8 h-8" />
              </motion.div>

              {/* New Level Highlight Shield */}
              <motion.div
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1.15, rotate: 0 }}
                transition={{ type: 'spring', damping: 12, stiffness: 200, delay: 0.2 }}
                className="relative flex flex-col items-center"
              >
                {/* Glowing ring behind new level */}
                <div className="absolute inset-0 bg-yellow-500/40 blur-xl rounded-full animate-ping pointer-events-none" />

                <span className="text-[10px] uppercase font-black text-amber-400 mb-1 tracking-wider">{t.levelup_newLevel}</span>
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 p-0.5 shadow-[0_0_30px_rgba(245,158,11,0.6)]">
                  <div className="w-full h-full rounded-[22px] bg-slate-950 flex flex-col items-center justify-center border border-amber-300/40">
                    <Trophy className="w-5 h-5 text-yellow-400 mb-0.5" />
                    <span className="font-mono text-2xl font-black text-white leading-none">
                      {newLevel}
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Title Tier Ribbon */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r ${tier.bg} border border-white/20 text-xs font-black uppercase tracking-wider text-white shadow-lg mb-5`}
            >
              <ShieldCheck className="w-4 h-4 text-white" />
              <span>{tier.title}</span>
            </motion.div>

            {/* Rewards Card Breakdown */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3 mb-5 shadow-inner text-left"
            >
              <div className="text-[10px] uppercase font-black text-slate-400 tracking-wider flex items-center gap-1.5 mb-1">
                <Zap className="w-3.5 h-3.5 text-yellow-400" /> {t.levelup_rewardsTitle}
              </div>

              <div className="flex justify-center">
                <div className="p-3 bg-slate-900/90 border border-amber-500/30 rounded-xl flex items-center justify-between w-full max-w-xs">
                  <div className="flex items-center gap-2.5">
                    <NjMoneyIcon className="w-6 h-6 shrink-0" />
                    <div>
                      <div className="text-[9px] uppercase font-black text-slate-400">{t.levelup_bonusLabel}</div>
                      <div className="text-sm font-mono font-black text-yellow-400">+{bonusCoins.toLocaleString()} NJ</div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Action Claim Button */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleClaim}
              className="w-full py-3.5 bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:brightness-110 text-black font-black tracking-widest rounded-2xl shadow-xl shadow-amber-500/25 cursor-pointer text-sm uppercase transition-all flex items-center justify-center gap-2 border border-yellow-300/50"
            >
              <Sparkles className="w-4 h-4 fill-slate-950" />
              <span>{t.levelup_claimClose}</span>
            </motion.button>

            {/* Auto Close Timer Progress Bar */}
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-col items-center gap-1.5">
              <div className="flex items-center justify-between w-full text-[11px] font-bold text-slate-400 px-1">
                <span>{t.levelup_autoClose}</span>
                <span className="font-mono text-yellow-400 font-black">{timeLeft}s</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800/80 rounded-full overflow-hidden border border-slate-700/50">
                <div 
                  className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-1000 ease-linear rounded-full"
                  style={{ width: `${(timeLeft / 10) * 100}%` }}
                />
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

