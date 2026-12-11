import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, Trophy, Clock, Coins, PartyPopper } from 'lucide-react';
import * as confettiModule from 'canvas-confetti';
const confetti = (confettiModule as any).default || confettiModule;
import { playMenuClickSound, playWheelTickSound, playLuckyWinFanfareSound } from '../../../services/audio';
import { safeStorage } from '../../../services/storage';
import { dailySpin } from '../../../services/d1Client';
import { useLanguage, formatStr, type Translations } from '../../../lib/i18n';

interface DailySpinModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | null;
  onCoinsAwarded?: (newTotal: number) => void;
}

interface Sector {
  label: string;
  subtext: string;
  coins: number;
  color: string;
  textColor: string;
  isJackpot?: boolean;
}

const getSectors = (t: Translations): Sector[] => [
  { label: '100', subtext: t.spin_sectorCoins, coins: 100, color: '#3b82f6', textColor: '#ffffff' },
  { label: '250', subtext: t.spin_sectorCoins, coins: 250, color: '#8b5cf6', textColor: '#ffffff' },
  { label: '50', subtext: t.spin_sectorCoins, coins: 50, color: '#06b6d4', textColor: '#ffffff' },
  { label: '500', subtext: t.spin_sectorCoins, coins: 500, color: '#ec4899', textColor: '#ffffff' },
  { label: '200', subtext: t.spin_sectorCoins, coins: 200, color: '#10b981', textColor: '#ffffff' },
  { label: '1,000', subtext: t.spin_sectorJackpot, coins: 1000, color: '#f59e0b', textColor: '#0f172a', isJackpot: true },
  { label: '300', subtext: t.spin_sectorMystery, coins: 300, color: '#a855f7', textColor: '#ffffff' },
  { label: '150', subtext: t.spin_sectorCoins, coins: 150, color: '#f97316', textColor: '#ffffff' },
];

const SPIN_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 Hours

export const DailySpinModal: React.FC<DailySpinModalProps> = ({
  isOpen,
  onClose,
  userId,
  onCoinsAwarded,
}) => {
  const { t } = useLanguage();
  const SECTORS = getSectors(t);
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [wonPrize, setWonPrize] = useState<Sector | null>(null);
  const [timeLeftStr, setTimeLeftStr] = useState<string>('');
  const [canSpin, setCanSpin] = useState<boolean>(true);
  const wheelRef = useRef<HTMLDivElement>(null);

  // Check cooldown status
  useEffect(() => {
    const checkCooldown = () => {
      const lastSpinStr = safeStorage.getItem('nj_daily_spin_last_time');
      if (lastSpinStr) {
        const lastSpin = parseInt(lastSpinStr, 10);
        const now = Date.now();
        const diff = now - lastSpin;
        if (diff < SPIN_COOLDOWN_MS) {
          setCanSpin(false);
          const remaining = SPIN_COOLDOWN_MS - diff;
          const hours = Math.floor(remaining / (1000 * 60 * 60));
          const mins = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
          const secs = Math.floor((remaining % (1000 * 60)) / 1000);
          setTimeLeftStr(`${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
          return;
        }
      }
      setCanSpin(true);
      setTimeLeftStr('');
    };

    checkCooldown();
    const interval = setInterval(checkCooldown, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSpin = async () => {
    if (isSpinning || !canSpin) return;
    playMenuClickSound();
    setIsSpinning(true);
    setWonPrize(null);

    // v1.2: the server picks the prize and enforces the 24h cooldown, so
    // the prize can't be faked client-side. Fall back to a local pick only
    // for guests (no account to credit).
    let randomIndex = Math.floor(Math.random() * SECTORS.length);
    let serverCoins: number | null = null;
    if (userId) {
      try {
        const res = await dailySpin();
        randomIndex = res.sectorIndex;
        serverCoins = res.coins;
      } catch (e: any) {
        setIsSpinning(false);
        if (e?.status === 429) {
          setCanSpin(false);
          alert(t.spin_cooldownAlert);
        }
        return;
      }
    }
    const selectedSector = SECTORS[randomIndex];

    // The pointer sits at the top of the wheel, which is 270deg in SVG
    // coordinates (0deg = 3 o'clock, clockwise). Sector i is centred at
    // i*45 + 22.5deg, so the wheel must stop at 270 - (i*45 + 22.5).
    // (The old formula used 360 - ... instead of 270 - ..., landing the
    // pointer exactly 2 sectors / 90deg off the announced prize.)
    const numSectors = SECTORS.length;
    const sectorAngle = 360 / numSectors;
    const targetAngle = (270 - (randomIndex * sectorAngle + sectorAngle / 2) + 360) % 360;
    const fullSpins = 360 * 6;
    const delta = (targetAngle - (rotation % 360) + 360) % 360;
    const finalRotation = rotation + fullSpins + delta;

    setRotation(finalRotation);

    // Spin duration is 4.5s
    setTimeout(async () => {
      setIsSpinning(false);
      setWonPrize(selectedSector);
      safeStorage.setItem('nj_daily_spin_last_time', Date.now().toString());
      setCanSpin(false);

      // Play victory sound & confetti
      playLuckyWinFanfareSound();
      try {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#f59e0b', '#ec4899', '#3b82f6', '#10b981', '#ffffff'],
        });
      } catch {}

      // v1.2: the server already credited the prize. Tell the lobby the
      // new balance so the profile updates.
      if (serverCoins !== null && onCoinsAwarded) {
        try {
          const { getSessionUser, invalidateSessionUser } = await import('../../../services/d1Client');
          invalidateSessionUser();
          const me = await getSessionUser();
          if (me) onCoinsAwarded(me.coins);
        } catch {
          // profile refresh is best-effort; the coins are already credited
        }
      }
    }, 4600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.85, y: 20 }}
        className="relative w-full max-w-md bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 border border-amber-500/40 rounded-3xl p-5 sm:p-6 shadow-[0_0_50px_rgba(245,158,11,0.25)] flex flex-col items-center overflow-hidden"
      >
        {/* Glow backdrop behind header */}
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 bg-amber-500/20 blur-3xl rounded-full pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={() => {
            if (!isSpinning) {
              playMenuClickSound();
              onClose();
            }
          }}
          disabled={isSpinning}
          className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer z-20 disabled:opacity-40"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Title */}
        <div className="text-center mb-3 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-black tracking-widest uppercase mb-1.5 shadow-inner">
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
            {t.spin_freeReward}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-700 via-amber-600 to-yellow-600 tracking-tight drop-shadow">
            {t.spin_title}
          </h2>
          <p className="text-xs text-slate-400 font-medium mt-0.5">
            {t.spin_subtitle}
          </p>
        </div>

        {/* SPIN WHEEL CONTAINER */}
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 my-2 flex items-center justify-center">
          {/* Outer Gold Rim with decorative studs */}
          <div className="absolute inset-0 rounded-full border-8 border-amber-500/80 shadow-[0_0_25px_rgba(245,158,11,0.5),inset_0_0_15px_rgba(0,0,0,0.8)] bg-slate-950 p-1">
            {/* 12 Outer glowing bulb studs */}
            {Array.from({ length: 12 }).map((_, i) => {
              const angle = (i * 360) / 12;
              return (
                <div
                  key={i}
                  className="absolute w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_0_6px_#fde047] -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${50 + 47 * Math.cos((angle * Math.PI) / 180)}%`,
                    top: `${50 + 47 * Math.sin((angle * Math.PI) / 180)}%`,
                  }}
                />
              );
            })}
          </div>

          {/* Top Indicator Arrow */}
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]">
            <div className="w-5 h-7 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 shadow-lg border border-yellow-200"
                 style={{ clipPath: 'polygon(50% 100%, 0 0, 100% 0)' }} />
          </div>

          {/* ROTATING SVG WHEEL */}
          <div
            ref={wheelRef}
            className="relative w-full h-full rounded-full overflow-hidden transition-transform duration-[4500ms]"
            style={{
              transform: `rotate(${rotation}deg)`,
              transitionTimingFunction: 'cubic-bezier(0.12, 0.85, 0.15, 1.0)',
            }}
          >
            <svg viewBox="0 0 200 200" className="w-full h-full">
              {SECTORS.map((sector, i) => {
                const angle = 360 / SECTORS.length;
                const startAngle = i * angle;
                const endAngle = (i + 1) * angle;
                const r = 98;
                const cx = 100;
                const cy = 100;

                const x1 = cx + r * Math.cos((startAngle * Math.PI) / 180);
                const y1 = cy + r * Math.sin((startAngle * Math.PI) / 180);
                const x2 = cx + r * Math.cos((endAngle * Math.PI) / 180);
                const y2 = cy + r * Math.sin((endAngle * Math.PI) / 180);

                const pathData = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
                const textAngle = startAngle + angle / 2;
                const textR = 64;
                const tx = cx + textR * Math.cos((textAngle * Math.PI) / 180);
                const ty = cy + textR * Math.sin((textAngle * Math.PI) / 180);

                return (
                  <g key={i}>
                    <path
                      d={pathData}
                      fill={sector.color}
                      stroke="#1e293b"
                      strokeWidth="1.5"
                    />
                    <text
                      x={tx}
                      y={ty}
                      fill={sector.textColor}
                      fontSize="9"
                      fontWeight="900"
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${textAngle + 90}, ${tx}, ${ty})`}
                      className="select-none font-mono"
                    >
                      {sector.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Center Hub / NJ Medallion */}
          <div className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-gradient-to-tr from-amber-600 via-yellow-400 to-amber-300 border-4 border-slate-950 shadow-[0_0_15px_rgba(0,0,0,0.9)] flex items-center justify-center z-20 pointer-events-none">
            <span className="font-black text-black text-sm tracking-tighter drop-shadow">
              NJ
            </span>
          </div>
        </div>

        {/* PRIZE WON NOTIFICATION */}
        <AnimatePresence>
          {wonPrize && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="my-2 p-3 rounded-2xl bg-amber-500/20 border border-amber-400/50 text-center w-full shadow-lg"
            >
              <span className="text-[11px] font-black text-amber-300 uppercase tracking-widest flex items-center justify-center gap-1.5">
                <PartyPopper className="w-4 h-4" />
                {t.spin_youWon}
                <PartyPopper className="w-4 h-4" />
              </span>
              <div className="flex items-center justify-center gap-1.5 mt-1">
                <Coins className="w-5 h-5 text-amber-400" />
                <span className="text-xl font-black text-white font-mono">
                  {formatStr(t.spin_wonCoins, { coins: wonPrize.coins })}
                </span>
              </div>
              <p className="text-[10px] font-bold text-slate-400 mt-1">{t.spin_credited}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ACTION BUTTON / COOLDOWN TIMER */}
        <div className="w-full mt-3 flex flex-col items-center gap-2">
          {canSpin ? (
            <button
              onClick={handleSpin}
              disabled={isSpinning}
              className="w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider text-black bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 hover:from-amber-300 hover:to-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.5)] active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Sparkles className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
              {isSpinning ? t.spin_spinning : t.spin_spinFree}
            </button>
          ) : (
            <div className="w-full py-3 rounded-2xl bg-slate-800/60 border border-slate-700 text-center flex flex-col items-center justify-center">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold">
                <Clock className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                <span>{t.spin_nextIn}</span>
              </div>
              <span className="font-mono text-base font-black text-amber-400 mt-0.5 tracking-wider">
                {timeLeftStr || '24:00:00'}
              </span>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
export default DailySpinModal;
