/**
 * Game visual and localization utilities
 */

export function formatNumber(num: number): string {
  if (num === undefined || num === null || isNaN(num)) return "0";
  if (num < 1000) return num.toString();
  
  const format = (n: number, divisor: number, suffix: string) => {
    const val = n / divisor;
    const formatted = val % 1 === 0 ? val.toFixed(0) : val.toFixed(1);
    return `${formatted}${suffix}`;
  };

  if (num >= 1_000_000_000_000) return format(num, 1_000_000_000_000, "t");
  if (num >= 1_000_000_000) return format(num, 1_000_000_000, "b");
  if (num >= 1_000_000) return format(num, 1_000_000, "m");
  if (num >= 1000) return format(num, 1000, "k");
  return num.toString();
}

export const formatCoins = formatNumber;

export function detectCountry(): { flag: string; name: string; code: string } {
  const locale = navigator.language || 'en-US';
  let code = 'US';
  
  if (locale.includes('-')) {
    code = locale.split('-')[1].toUpperCase();
  } else {
    // Check timezone
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Asia/Ho_Chi_Minh') || tz.includes('Asia/Saigon')) {
      code = 'VN';
    } else if (tz.includes('Asia/Calcutta') || tz.includes('Asia/Kolkata')) {
      code = 'IN';
    } else if (tz.includes('America/New_York') || tz.includes('America/Chicago') || tz.includes('America/Los_Angeles') || tz.includes('America/Denver')) {
      code = 'US';
    } else if (tz.includes('Europe/London')) {
      code = 'GB';
    } else if (tz.includes('Europe/Paris')) {
      code = 'FR';
    } else if (tz.includes('Europe/Berlin')) {
      code = 'DE';
    } else if (tz.includes('Asia/Tokyo')) {
      code = 'JP';
    } else if (tz.includes('Asia/Seoul')) {
      code = 'KR';
    } else if (tz.includes('Australia/Sydney') || tz.includes('Australia/Melbourne')) {
      code = 'AU';
    } else if (tz.includes('America/Sao_Paulo')) {
      code = 'BR';
    } else if (tz.includes('America/Mexico_City')) {
      code = 'MX';
    } else if (tz.includes('Asia/Bangkok')) {
      code = 'TH';
    } else if (tz.includes('Asia/Jakarta')) {
      code = 'ID';
    } else if (tz.includes('Europe/Moscow')) {
      code = 'RU';
    } else if (tz.includes('Asia/Singapore')) {
      code = 'SG';
    } else if (tz.includes('Asia/Manila')) {
      code = 'PH';
    } else if (tz.includes('Asia/Riyadh')) {
      code = 'SA';
    } else if (tz.includes('Europe/Madrid')) {
      code = 'ES';
    } else if (tz.includes('Europe/Rome')) {
      code = 'IT';
    } else if (tz.includes('America/Toronto') || tz.includes('America/Vancouver')) {
      code = 'CA';
    }
  }

  const flagMap: Record<string, { flag: string; name: string }> = {
    'VN': { flag: '🇻🇳', name: 'Vietnam' },
    'IN': { flag: '🇮🇳', name: 'India' },
    'US': { flag: '🇺🇸', name: 'United States' },
    'GB': { flag: '🇬🇧', name: 'United Kingdom' },
    'FR': { flag: '🇫🇷', name: 'France' },
    'DE': { flag: '🇩🇪', name: 'Germany' },
    'JP': { flag: '🇯🇵', name: 'Japan' },
    'KR': { flag: '🇰🇷', name: 'South Korea' },
    'AU': { flag: '🇦🇺', name: 'Australia' },
    'BR': { flag: '🇧🇷', name: 'Brazil' },
    'MX': { flag: '🇲🇽', name: 'Mexico' },
    'TH': { flag: '🇹🇭', name: 'Thailand' },
    'ID': { flag: '🇮🇩', name: 'Indonesia' },
    'RU': { flag: '🇷🇺', name: 'Russia' },
    'SG': { flag: '🇸🇬', name: 'Singapore' },
    'PH': { flag: '🇵🇭', name: 'Philippines' },
    'SA': { flag: '🇸🇦', name: 'Saudi Arabia' },
    'ES': { flag: '🇪🇸', name: 'Spain' },
    'IT': { flag: '🇮🇹', name: 'Italy' },
    'CA': { flag: '🇨🇦', name: 'Canada' },
  };

  const flagInfo = flagMap[code] || { flag: '🇺🇸', name: 'United States' };
  return { ...flagInfo, code };
}

export interface LevelStyle {
  textClass: string;
  badgeClass: string;
  label: string;
  glowClass?: string;
}

export function getLevelStyle(level: number): LevelStyle {
  if (level <= 10) {
    return {
      textClass: "text-[#a16207] font-black", // Brown
      badgeClass: "bg-amber-950/40 border border-amber-900/35 text-[#a16207]",
      label: "Brown"
    };
  } else if (level <= 30) {
    return {
      textClass: "text-slate-300 font-black", // Silver
      badgeClass: "bg-slate-900/60 border border-slate-700/50 text-slate-300",
      label: "Silver"
    };
  } else if (level <= 40) {
    return {
      textClass: "text-cyan-200 font-black", // Platinum
      badgeClass: "bg-cyan-950/40 border border-cyan-800/30 text-cyan-200",
      label: "Platinum"
    };
  } else if (level <= 50) {
    return {
      textClass: "text-yellow-400 font-black", // Gold
      badgeClass: "bg-yellow-950/40 border border-yellow-600/35 text-yellow-400",
      label: "Gold"
    };
  } else if (level <= 100) {
    return {
      textClass: "text-rose-500 font-black", // Ruby/Red
      badgeClass: "bg-rose-950/40 border border-rose-600/35 text-rose-500",
      label: "Ruby"
    };
  } else {
    return {
      textClass: "animate-level-glow text-white font-black", // Animated glowing/shining effect
      badgeClass: "animate-level-shimmer border border-white/50 text-white font-black",
      label: "Legendary",
      glowClass: "animate-level-glow"
    };
  }
}
