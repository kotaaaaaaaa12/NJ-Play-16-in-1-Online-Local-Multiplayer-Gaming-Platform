import React from 'react';

interface NjMoneyIconProps {
  className?: string;
  size?: number | string;
}

export function NjMoneyIcon({ className = "w-4 h-4 inline-block align-middle", size }: NjMoneyIconProps) {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={style}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Outer Metallic Rim Gradient */}
        <linearGradient id="njCoinOuterRim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF9C4" />
          <stop offset="30%" stopColor="#F59E0B" />
          <stop offset="70%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>

        {/* Inner Gold Face Radial Gradient */}
        <radialGradient id="njCoinFace" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="35%" stopColor="#FACC15" />
          <stop offset="75%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#92400E" />
        </radialGradient>

        {/* 3D Embossed NJ Text Gradient */}
        <linearGradient id="njCoinTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#78350F" />
          <stop offset="40%" stopColor="#451A03" />
          <stop offset="100%" stopColor="#270F02" />
        </linearGradient>

        {/* Beveled Specular Highlight */}
        <linearGradient id="njCoinSheen" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.8" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.4" />
        </linearGradient>

        {/* Drop shadow filter */}
        <filter id="njCoinShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.5" />
        </filter>
      </defs>

      {/* Main Base Coin with Shadow */}
      <circle cx="50" cy="50" r="46" fill="url(#njCoinOuterRim)" filter="url(#njCoinShadow)" />

      {/* Coin Face */}
      <circle cx="50" cy="50" r="41" fill="url(#njCoinFace)" stroke="#FDE047" strokeWidth="1" />

      {/* Micro-ridge milled edge dots */}
      <circle cx="50" cy="50" r="37" fill="none" stroke="#FEF08A" strokeWidth="1.5" strokeDasharray="3 2" opacity="0.85" />
      <circle cx="50" cy="50" r="34.5" fill="none" stroke="#78350F" strokeWidth="1" opacity="0.6" />

      {/* Star accents top and bottom */}
      <path d="M 50 16 L 51.5 20 L 55.5 20 L 52.5 22.5 L 53.5 26.5 L 50 24 L 46.5 26.5 L 47.5 22.5 L 44.5 20 L 48.5 20 Z" fill="#FEF08A" opacity="0.9" />
      <path d="M 50 74 L 51.5 78 L 55.5 78 L 52.5 80.5 L 53.5 84.5 L 50 82 L 46.5 84.5 L 47.5 80.5 L 44.5 78 L 48.5 78 Z" fill="#FEF08A" opacity="0.9" />

      {/* Embossed Text Shadow */}
      <text
        x="50"
        y="60"
        textAnchor="middle"
        fill="#FEF08A"
        fontSize="34"
        fontWeight="900"
        fontFamily="'Montserrat', 'Arial Black', sans-serif"
        letterSpacing="-1"
        opacity="0.9"
      >
        NJ
      </text>

      {/* Main Embossed Text */}
      <text
        x="50"
        y="58.5"
        textAnchor="middle"
        fill="url(#njCoinTextGrad)"
        fontSize="34"
        fontWeight="900"
        fontFamily="'Montserrat', 'Arial Black', sans-serif"
        letterSpacing="-1"
      >
        NJ
      </text>

      {/* Curved Specular Glint Reflection */}
      <path
        d="M 22 26 C 30 16 70 16 78 26 C 70 30 30 30 22 26 Z"
        fill="#FFFFFF"
        opacity="0.45"
      />
    </svg>
  );
}

export default NjMoneyIcon;
