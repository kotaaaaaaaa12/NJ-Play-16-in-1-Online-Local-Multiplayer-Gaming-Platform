import React from 'react';
import type { LucideIcon } from 'lucide-react';

// Mahjong tile icon (chun tile) for game lists, in the same spirit as
// ShogiPieceIcon: a self-drawn SVG so it drops into every LucideIcon
// slot without loading the full tile artwork.
function MahjongTileSvg({ className }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 300 400" className={className} aria-hidden="true">
      <rect x="18" y="14" width="264" height="372" rx="36" fill="#f8f5ec" stroke="#94a3b8" strokeWidth="10" />
      <rect x="18" y="326" width="264" height="60" rx="30" fill="#0f766e" />
      <text
        x="150"
        y="248"
        fontFamily="serif"
        fontSize="190"
        fontWeight="700"
        fill="#b91c1c"
        textAnchor="middle"
      >
        中
      </text>
    </svg>
  );
}

export const MahjongTileIcon = MahjongTileSvg as unknown as LucideIcon;
