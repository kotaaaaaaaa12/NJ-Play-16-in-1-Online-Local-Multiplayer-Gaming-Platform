import { useState, useEffect, useRef } from 'react';
import { Color } from '../../../types';
import { useLanguage } from '../../../lib/i18n';

interface DiceProps {
  value: number;
  isRolling: boolean; // keep for backward compatibility interface
  canRoll: boolean;
  onRoll: () => void;
  color: Color;
  hasRolled: boolean;
  updatedAt: number;
  timeLeft?: number;
  compact?: boolean;
  isActiveTurn?: boolean;
  diceSkin?: string;
}

export function Dice({ value, isRolling: propIsRolling, canRoll, onRoll, color, hasRolled, compact = false, isActiveTurn = true, diceSkin = 'classic' }: DiceProps) {
  const { t } = useLanguage();
  const [internalRolling, setInternalRolling] = useState(false);
  const [bounce, setBounce] = useState(false);
  const skin = diceSkin;

  const isRolling = propIsRolling || internalRolling;

  // Track continuous cumulative rotation degrees to prevent backwards snaps
  const [currentX, setCurrentX] = useState(0);
  const [currentY, setCurrentY] = useState(0);
  const [currentZ, setCurrentZ] = useState(0);

  const prevValueRef = useRef<number | null>(null);
  const prevHasRolledRef = useRef<boolean>(false);
  const prevIsRollingRef = useRef<boolean>(false);

  // Map numbers to target 3D angles to bring that face to the front
  const getAnglesForValue = (val: number) => {
    switch (val) {
      case 1: return { x: 0, y: 0, z: 0 };
      case 2: return { x: -90, y: 0, z: 0 };
      case 3: return { x: 0, y: -90, z: 0 };
      case 4: return { x: 0, y: 90, z: 0 };
      case 5: return { x: 90, y: 0, z: 0 };
      case 6: return { x: 180, y: 0, z: 0 };
      default: return { x: 0, y: 0, z: 0 };
    }
  };

  const trigger3DSpin = (newValue: number) => {
    setInternalRolling(true);
    setBounce(false);

    // Fast spin: generate multi-spin offsets (4 to 6 full 360-degree spins)
    const multiRotationsX = Math.floor(Math.random() * 3) + 4;
    const multiRotationsY = Math.floor(Math.random() * 3) + 4;
    const multiRotationsZ = Math.floor(Math.random() * 2) + 2;

    const baseAngles = getAnglesForValue(newValue);

    // Continuous positive math prevents negative snaps and transitions
    const targetX = Math.ceil(currentX / 360) * 360 + (multiRotationsX * 360) + baseAngles.x;
    const targetY = Math.ceil(currentY / 360) * 360 + (multiRotationsY * 360) + baseAngles.y;
    const targetZ = Math.ceil(currentZ / 360) * 360 + (multiRotationsZ * 360) + baseAngles.z;

    setCurrentX(targetX);
    setCurrentY(targetY);
    setCurrentZ(targetZ);

    // Settle naturally after 1.5 seconds and trigger landing bounce
    setTimeout(() => {
      setInternalRolling(false);
      setBounce(true);

      setTimeout(() => {
        setBounce(false);
      }, 400);
    }, 1500);
  };

  // Synchronize layout with genuine dice rolls
  useEffect(() => {
    // Initial mount check - set starting position without spin
    if (prevValueRef.current === null) {
      const angles = getAnglesForValue(value);
      setCurrentX(angles.x);
      setCurrentY(angles.y);
      setCurrentZ(angles.z);
    } else {
      // Trigger a spin ONLY when a genuine new roll starts (propIsRolling becomes true or hasRolled turns from false to true)
      const rollStarted = (propIsRolling && !prevIsRollingRef.current) || (hasRolled && !prevHasRolledRef.current);

      if (rollStarted && (!compact || isActiveTurn)) {
        trigger3DSpin(value);
      } else if (!isRolling) {
        const baseAngles = getAnglesForValue(value);
        setCurrentX(Math.round(currentX / 360) * 360 + baseAngles.x);
        setCurrentY(Math.round(currentY / 360) * 360 + baseAngles.y);
        setCurrentZ(Math.round(currentZ / 360) * 360 + baseAngles.z);
      }
    }
    prevValueRef.current = value;
    prevHasRolledRef.current = !!hasRolled;
    prevIsRollingRef.current = !!propIsRolling;
  }, [value, hasRolled, propIsRolling, compact, isActiveTurn]);

  const handleTriggerRoll = () => {
    if (!canRoll || isRolling) return;
    onRoll();
  };

  const dotsMap: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  const faces = [
    { value: 1, style: { transform: 'rotateY(0deg) translateZ(28px)' } },
    { value: 6, style: { transform: 'rotateY(180deg) translateZ(28px)' } },
    { value: 3, style: { transform: 'rotateY(90deg) translateZ(28px)' } },
    { value: 4, style: { transform: 'rotateY(-90deg) translateZ(28px)' } },
    { value: 2, style: { transform: 'rotateX(90deg) translateZ(28px)' } },
    { value: 5, style: { transform: 'rotateX(-90deg) translateZ(28px)' } },
  ];

  // Neon background and border indicator glows matching active player's color
  const getGlowStyles = () => {
    if (color === 'red') {
      return canRoll
        ? 'border-red-500 ring-4 ring-red-500/20 shadow-[0_0_25px_rgba(239,68,68,0.55)] bg-red-950/40 hover:bg-red-900/40'
        : 'border-red-800/40 bg-red-950/20 shadow-[0_0_12px_rgba(239,68,68,0.2)]';
    }
    if (color === 'green') {
      return canRoll
        ? 'border-green-500 ring-4 ring-green-500/20 shadow-[0_0_25px_rgba(34,197,94,0.55)] bg-green-950/40 hover:bg-green-900/40'
        : 'border-green-800/40 bg-green-950/20 shadow-[0_0_12px_rgba(34,197,94,0.2)]';
    }
    if (color === 'yellow') {
      return canRoll
        ? 'border-yellow-400 ring-4 ring-yellow-400/20 shadow-[0_0_25px_rgba(234,179,8,0.55)] bg-yellow-950/40 hover:bg-yellow-900/40'
        : 'border-yellow-850/40 bg-yellow-950/20 shadow-[0_0_12px_rgba(234,179,8,0.2)]';
    }
    // blue
    return canRoll
      ? 'border-blue-500 ring-4 ring-blue-500/20 shadow-[0_0_25px_rgba(59,130,246,0.55)] bg-blue-950/40 hover:bg-blue-900/40'
      : 'border-blue-800/40 bg-blue-950/20 shadow-[0_0_12px_rgba(59,130,246,0.2)]';
  };

  const getLabelColor = () => {
    if (color === 'red') return 'text-red-400';
    if (color === 'green') return 'text-green-400';
    if (color === 'yellow') return 'text-yellow-400';
    return 'text-blue-400';
  };

  const colorLabel = color === 'red' ? t.colorRed : color === 'green' ? t.colorGreen : color === 'yellow' ? t.colorYellow : t.colorBlue;

  return (
    <button
      id={`dice-roll-button-${color}`}
      onClick={handleTriggerRoll}
      disabled={!canRoll || isRolling}
      className={`relative ${compact ? 'p-1.5' : 'p-3.5'} rounded-3xl border transition-all duration-300 flex flex-col items-center justify-center select-none outline-none group
        ${getGlowStyles()}
        ${canRoll ? 'cursor-pointer hover:scale-103' : 'cursor-not-allowed opacity-90'}
      `}
    >
      {/* Scope keyframes directly inside component to isolate behavior and guarantees active rendering */}
      <style>{`
        @keyframes container-bounce {
          0% { transform: scale(1) translateY(0); }
          15% { transform: scale(0.92, 1.08) translateY(6px); }
          40% { transform: scale(1.12, 0.88) translateY(-14px); }
          65% { transform: scale(0.96, 1.04) translateY(3px); }
          85% { transform: scale(1.02, 0.98) translateY(-1px); }
          100% { transform: scale(1) translateY(0); }
        }

        @keyframes shadow-bounce {
          0% { transform: scale(1); opacity: 0.55; }
          15% { transform: scale(1.25); opacity: 0.65; }
          40% { transform: scale(0.65); opacity: 0.2; }
          65% { transform: scale(1.08); opacity: 0.52; }
          85% { transform: scale(0.95); opacity: 0.48; }
          100% { transform: scale(1); opacity: 0.55; }
        }

        @keyframes shadow-rolling {
          0%, 100% { transform: scale(1); opacity: 0.55; }
          20% { transform: scale(1.4); opacity: 0.2; }
          40% { transform: scale(0.7); opacity: 0.6; }
          60% { transform: scale(1.25); opacity: 0.3; }
          80% { transform: scale(0.8); opacity: 0.5; }
        }

        .animate-cntr-bounce {
          animation: container-bounce 0.45s cubic-bezier(0.25, 1, 0.5, 1) forwards;
        }

        .animate-shdw-bounce {
          animation: shadow-bounce 0.45s cubic-bezier(0.25, 1, 0.5, 1) forwards;
        }

        .animate-shdw-rolling {
          animation: shadow-rolling 1.5s ease-in-out infinite;
        }
      `}</style>

      {!compact && (
        <div className={`text-[10px] font-black uppercase tracking-wider mb-2.5 transition-colors duration-300 flex items-center gap-1.5 ${
          canRoll ? `${getLabelColor()} animate-pulse font-extrabold` : 'text-slate-400 font-bold'
        }`}>
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-ping shrink-0" />
          {canRoll ? t.common_rollNow : colorLabel.toUpperCase()}
        </div>
      )}

      {/* 3D Stage Area */}
      <div 
        className="w-16 h-16 relative flex items-center justify-center animate-fade-in" 
        style={{ perspective: '800px' }}
      >
        {/* Soft dynamic landing shadow under dice */}
        <div
          className={`absolute bg-slate-950/50 rounded-full blur-xs transition-transform duration-300
            ${isRolling ? 'animate-shdw-rolling' : ''}
            ${bounce ? 'animate-shdw-bounce' : ''}
          `}
          style={{
            width: '42px',
            height: '5px',
            bottom: '-4px',
            left: 'calc(50% - 21px)',
            opacity: 0.55
          }}
        />

        {/* Realistic 3D Cube within bounding physical container that handles bouncing cleanly */}
        <div className={bounce ? 'animate-cntr-bounce' : ''}>
          <div
            className="w-14 h-14 relative"
            style={{
              transformStyle: 'preserve-3d',
              transform: `rotateX(${currentX}deg) rotateY(${currentY}deg) rotateZ(${currentZ}deg)`,
              transition: 'transform 1.5s cubic-bezier(0.1, 0.9, 0.15, 1)'
            }}
          >
            {faces.map((face) => {
              const isTargetValue = face.value === value;
              
              // Custom skin theme settings
              let faceBgClass = 'bg-white';
              let faceBorderClass = isTargetValue && canRoll ? 'border-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.3)] bg-white' : 'border-slate-300';
              let dotColor = color === 'red' ? '#dc2626' : color === 'green' ? '#16a34a' : color === 'yellow' ? '#ca8a04' : '#2563eb';

              if (skin === 'golden') {
                faceBgClass = 'bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600';
                faceBorderClass = isTargetValue && canRoll ? 'border-yellow-200 ring-2 ring-yellow-400/50 shadow-[0_0_12px_rgba(251,191,36,0.6)]' : 'border-amber-700/60';
                dotColor = '#ffffff';
              } else if (skin === 'laser') {
                faceBgClass = 'bg-slate-950';
                faceBorderClass = isTargetValue && canRoll ? 'border-cyan-450 ring-2 ring-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.7)]' : 'border-cyan-900/60';
                dotColor = '#22d3ee';
              } else if (skin === 'cosmic') {
                faceBgClass = 'bg-gradient-to-tr from-slate-950 via-purple-950 to-indigo-950';
                faceBorderClass = isTargetValue && canRoll ? 'border-fuchsia-400 ring-2 ring-fuchsia-500/50 shadow-[0_0_15px_rgba(244,63,94,0.7)]' : 'border-indigo-900/40';
                dotColor = '#f43f5e';
              } else if (skin === 'crimson') {
                faceBgClass = 'bg-gradient-to-tr from-rose-950 via-red-900 to-red-955';
                faceBorderClass = isTargetValue && canRoll ? 'border-orange-400 ring-2 ring-orange-500/50 shadow-[0_0_15px_rgba(249,115,22,0.7)]' : 'border-rose-900/40';
                dotColor = '#f97316';
              } else if (skin === 'bone') {
                faceBgClass = 'bg-[#e3dac9]';
                faceBorderClass = isTargetValue && canRoll ? 'border-[#8f7b60] ring-2 ring-[#8f7b60]/50 shadow-[0_0_15px_rgba(227,218,201,0.7)]' : 'border-[#c0b298]';
                dotColor = '#5c4d3c';
              } else if (skin === 'toxic') {
                faceBgClass = 'bg-gradient-to-tr from-green-900 to-lime-500';
                faceBorderClass = isTargetValue && canRoll ? 'border-lime-200 ring-2 ring-lime-400/50 shadow-[0_0_15px_rgba(132,204,22,0.8)]' : 'border-lime-700/50';
                dotColor = '#14532d';
              } else if (skin === 'sapphire') {
                faceBgClass = 'bg-gradient-to-tr from-blue-900 to-cyan-500';
                faceBorderClass = isTargetValue && canRoll ? 'border-cyan-100 ring-2 ring-cyan-300/50 shadow-[0_0_15px_rgba(6,182,212,0.8)]' : 'border-cyan-800/40';
                dotColor = '#ecfeff';
              } else if (skin === 'lava') {
                faceBgClass = 'bg-gradient-to-br from-neutral-900 to-red-950';
                faceBorderClass = isTargetValue && canRoll ? 'border-orange-400 ring-2 ring-orange-500/50 shadow-[0_0_20px_rgba(249,115,22,0.9)]' : 'border-orange-900/40';
                dotColor = '#f97316';
              } else if (skin === 'ghost') {
                faceBgClass = 'bg-gradient-to-tr from-slate-200/80 to-slate-50/80 backdrop-blur-md';
                faceBorderClass = isTargetValue && canRoll ? 'border-white ring-2 ring-white/50 shadow-[0_0_20px_rgba(255,255,255,0.9)]' : 'border-slate-300/60';
                dotColor = '#94a3b8';
              } else if (skin === 'cyberbone') {
                faceBgClass = 'bg-gradient-to-tr from-slate-800 to-slate-900';
                faceBorderClass = isTargetValue && canRoll ? 'border-red-500 ring-2 ring-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.7)]' : 'border-red-900/40';
                dotColor = '#ef4444';
              } else if (skin === 'emerald') {
                faceBgClass = 'bg-gradient-to-br from-emerald-900 to-green-600';
                faceBorderClass = isTargetValue && canRoll ? 'border-green-200 ring-2 ring-green-400/50 shadow-[0_0_15px_rgba(34,197,94,0.7)]' : 'border-green-900/50';
                dotColor = '#dcfce7';
              } else if (skin === 'amethyst') {
                faceBgClass = 'bg-gradient-to-tr from-purple-900 to-fuchsia-600';
                faceBorderClass = isTargetValue && canRoll ? 'border-fuchsia-200 ring-2 ring-fuchsia-400/50 shadow-[0_0_15px_rgba(217,70,239,0.7)]' : 'border-fuchsia-900/50';
                dotColor = '#fae8ff';
              } else if (skin === 'iron') {
                faceBgClass = 'bg-gradient-to-br from-slate-700 to-neutral-800';
                faceBorderClass = isTargetValue && canRoll ? 'border-slate-300 ring-2 ring-slate-400/50 shadow-[0_0_10px_rgba(148,163,184,0.5)]' : 'border-slate-600/50';
                dotColor = '#cbd5e1';
              } else if (skin === 'void') {
                faceBgClass = 'bg-black shadow-[inset_0_0_15px_rgba(0,0,0,1)]';
                faceBorderClass = isTargetValue && canRoll ? 'border-neutral-500 ring-2 ring-neutral-700/50 shadow-[0_0_15px_rgba(255,255,255,0.2)]' : 'border-neutral-900';
                dotColor = '#404040';
              }

              return (
                <div
                  key={face.value}
                  className={`absolute w-14 h-14 rounded-xl border flex items-center justify-center p-2 shadow-[inset_0_3px_6px_rgba(0,0,0,0.12)] select-none transition-colors duration-300
                    ${faceBgClass}
                    ${faceBorderClass}
                  `}
                  style={{
                    ...face.style,
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <div className="w-full h-full grid grid-cols-3 grid-rows-3 gap-0.5 items-center justify-items-center">
                    {[...Array(9)].map((_, idx) => {
                      const hasDot = dotsMap[face.value]?.includes(idx);
                      return (
                        <div key={idx} className="w-full h-full flex items-center justify-center">
                          {hasDot && (
                            <div
                              className="w-2.5 h-2.5 rounded-full shadow-xs transition-colors duration-350"
                              style={{
                                backgroundColor: dotColor
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </button>
  );
}

export default Dice;
