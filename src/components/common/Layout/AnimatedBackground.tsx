import React from 'react';

interface AnimatedBackgroundProps {
  intensity?: 'low' | 'medium' | 'high';
  theme?: 'lobby' | 'game' | 'auth';
  pageTheme?: string;
}

export const AnimatedBackground: React.FC<AnimatedBackgroundProps> = ({
  intensity = 'medium',
  theme = 'lobby',
  pageTheme = 'dark',
}) => {
  const isLobby = theme === 'lobby';

  let baseBgClass = isLobby ? 'bg-[#0b0f19]' : 'bg-[#0d1222]';
  let orb1 = 'bg-rose-600';
  let orb2 = 'bg-emerald-500';
  let orb3 = 'bg-amber-500';
  let orb4 = 'bg-indigo-600';

  if (pageTheme === 'light' || pageTheme === 'light-clean') {
    baseBgClass = 'bg-[#f1f5f9]';
    orb1 = 'bg-rose-400 opacity-20';
    orb2 = 'bg-emerald-400 opacity-20';
    orb3 = 'bg-amber-300 opacity-20';
    orb4 = 'bg-blue-400 opacity-20';
  } else if (pageTheme === 'glass' || pageTheme === 'glass-ui') {
    baseBgClass = 'bg-gradient-to-br from-slate-950 via-indigo-950 to-sky-950';
    orb1 = 'bg-cyan-500';
    orb2 = 'bg-blue-600';
    orb3 = 'bg-indigo-500';
    orb4 = 'bg-purple-600';
  } else if (pageTheme === 'cyber' || pageTheme === 'cyber-neon' || pageTheme === 'neon') {
    baseBgClass = 'bg-[#030014]';
    orb1 = 'bg-fuchsia-600';
    orb2 = 'bg-cyan-500';
    orb3 = 'bg-purple-600';
    orb4 = 'bg-blue-600';
  } else if (pageTheme === 'royal' || pageTheme === 'royal-gold') {
    baseBgClass = 'bg-[#0a0802]';
    orb1 = 'bg-amber-600';
    orb2 = 'bg-yellow-500';
    orb3 = 'bg-amber-400';
    orb4 = 'bg-orange-600';
  } else if (pageTheme === 'wooden-oak') {
    baseBgClass = 'bg-[#362013]';
    orb1 = 'bg-[#8b5a2b]';
    orb2 = 'bg-[#a0522d]';
    orb3 = 'bg-[#cd853f]';
    orb4 = 'bg-[#5c3a21]';
  } else if (pageTheme === 'wooden-walnut' || pageTheme === 'wooden') {
    baseBgClass = 'bg-[#1e110a]';
    orb1 = 'bg-[#50311e]';
    orb2 = 'bg-[#3d2315]';
    orb3 = 'bg-[#6e3b1f]';
    orb4 = 'bg-[#2b190f]';
  } else if (pageTheme === 'wooden-mahogany') {
    baseBgClass = 'bg-[#290a0a]';
    orb1 = 'bg-[#732222]';
    orb2 = 'bg-[#591515]';
    orb3 = 'bg-[#8b2525]';
    orb4 = 'bg-[#3b1414]';
  } else if (pageTheme === 'wooden-pine') {
    baseBgClass = 'bg-[#3d2c1a]';
    orb1 = 'bg-[#8b7355]';
    orb2 = 'bg-[#6b4e2f]';
    orb3 = 'bg-[#a0784a]';
    orb4 = 'bg-[#553e25]';
  } else if (pageTheme === 'wooden-ebony') {
    baseBgClass = 'bg-[#0d0d0d]';
    orb1 = 'bg-[#262525]';
    orb2 = 'bg-[#333232]';
    orb3 = 'bg-[#404040]';
    orb4 = 'bg-[#1a1919]';
  } else if (pageTheme === 'forest') {
    baseBgClass = 'bg-[#021107]';
    orb1 = 'bg-emerald-600';
    orb2 = 'bg-green-700';
    orb3 = 'bg-teal-600';
    orb4 = 'bg-lime-600';
  }

  return (
    <div 
      className="fixed inset-0 overflow-hidden pointer-events-none select-none" 
      style={{ zIndex: -10 }}
      id="animated-dynamic-background"
    >
      {/* Deep Space Base Layer */}
      <div className={`absolute inset-0 transition-colors duration-1000 ${baseBgClass}`} />

      {/* Grid Overlay */}
      <div 
        className="absolute inset-0 opacity-[0.03] mix-blend-overlay"
        style={{
          backgroundImage: `radial-gradient(rgba(255, 255, 255, 0.15) 1px, transparent 1px), 
                            linear-gradient(to right, rgba(255, 255, 255, 0.04) 1px, transparent 1px), 
                            linear-gradient(to bottom, rgba(255, 255, 255, 0.04) 1px, transparent 1px)`,
          backgroundSize: '24px 24px, 48px 48px, 48px 48px',
        }}
      />

      {/* Radial center ambient lighting */}
      <div className="absolute inset-0 bg-radial-gradient from-transparent via-transparent to-[#05070a]/90" />

      {/* Interactive Floating Neon Orbs */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Orb 1 */}
        <div 
          className={`absolute rounded-full filter blur-[100px] sm:blur-[140px] opacity-[0.25] mix-blend-screen ${orb1} animate-float-slow-1`}
          style={{
            width: '320px',
            height: '320px',
            top: '10%',
            left: '15%',
          }}
        />

        {/* Orb 2 */}
        <div 
          className={`absolute rounded-full filter blur-[110px] sm:blur-[160px] opacity-[0.2] mix-blend-screen ${orb2} animate-float-slow-2`}
          style={{
            width: '380px',
            height: '380px',
            bottom: '15%',
            right: '10%',
          }}
        />

        {/* Orb 3 */}
        <div 
          className={`absolute rounded-full filter blur-[100px] sm:blur-[130px] opacity-[0.22] mix-blend-screen ${orb3} animate-float-yellow`}
          style={{
            width: '300px',
            height: '300px',
            top: '45%',
            right: '25%',
          }}
        />

        {/* Orb 4 */}
        <div 
          className={`absolute rounded-full filter blur-[110px] sm:blur-[150px] opacity-[0.25] mix-blend-screen ${orb4} animate-float-slow-3`}
          style={{
            width: '360px',
            height: '360px',
            bottom: '20%',
            left: '5%',
          }}
        />
        
        {/* Center ambient lighting if high intensity */}
        {intensity === 'high' && (
          <div 
            className="absolute rounded-full filter blur-[120px] opacity-[0.15] bg-purple-600 animate-pulse-slow"
            style={{
              width: '450px',
              height: '450px',
              top: '25%',
              left: '30%',
            }}
          />
        )}
      </div>

      {/* Tiny Sparkling Cosmic Constellations */}
      <div className="absolute inset-0 opacity-[0.4]">
        <div className="absolute w-1 h-1 bg-white rounded-full top-[15%] left-[20%] animate-ping" style={{ animationDuration: '4s' }} />
        <div className="absolute w-1.5 h-1.5 bg-white rounded-full top-[55%] left-[10%] animate-pulse" style={{ animationDuration: '3s' }} />
        <div className="absolute w-1 h-1 bg-amber-300 rounded-full top-[30%] right-[15%] animate-ping" style={{ animationDuration: '5s' }} />
        <div className="absolute w-1.5 h-1.5 bg-indigo-300 rounded-full bottom-[25%] right-[30%] animate-pulse" style={{ animationDuration: '6s' }} />
        <div className="absolute w-1 h-1 bg-white rounded-full bottom-[10%] left-[45%] animate-pulse" style={{ animationDuration: '4.5s' }} />
        <div className="absolute w-1.5 h-1.5 bg-rose-300 rounded-full top-[8%] right-[40%] animate-ping" style={{ animationDuration: '7s' }} />
      </div>
    </div>
  );
};
