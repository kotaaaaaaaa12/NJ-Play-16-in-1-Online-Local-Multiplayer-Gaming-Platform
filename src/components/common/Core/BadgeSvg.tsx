interface BadgeSvgProps {
  badgeKey: string;
  size?: number;
  isUnlocked?: boolean;
  isSelected?: boolean;
  className?: string;
}

export function BadgeSvg({
  badgeKey,
  size = 40,
  isUnlocked = true,
  isSelected = false,
  className = '',
}: BadgeSvgProps) {
  const BADGE_ICON_MAP: Record<string, string> = {
    rookie: '/badges/rookie.png',
    challenger: '/badges/skilled.png',
    warrior: '/badges/pro.png',
    veteran: '/badges/veteran.png',
    tactician: '/badges/expert.png',
    elite: '/badges/warrior.png',
    conqueror: '/badges/elite.png',
    champion: '/badges/knight.png',
    immortal: '/badges/champion.png',
    grandmaster: '/badges/master.png',
    sovereign: '/badges/grandmaster.png',
    ludo_legend: '/badges/legendary.png',
    cosmic_emperor: '/badges/emperor.png',
    supreme_god: '/badges/god.png',
  };

  const imgSrc = BADGE_ICON_MAP[badgeKey] || '/badges/rookie.png';
  const filterStyle = !isUnlocked
    ? { filter: 'grayscale(0.95) contrast(0.8)', opacity: 0.35, width: size, height: size }
    : isSelected
    ? { filter: 'drop-shadow(0 0 8px rgba(129, 140, 248, 0.75))', width: size, height: size }
    : { filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.4))', width: size, height: size };

  return (
    <div
      style={filterStyle}
      className={`select-none transition-all duration-300 ${isSelected ? 'scale-110' : 'hover:scale-105 active:scale-95'} ${className}`}
    >
      <img
        src={imgSrc}
        alt={badgeKey}
        width={size}
        height={size}
        className="w-full h-full object-contain"
      />
    </div>
  );
};
