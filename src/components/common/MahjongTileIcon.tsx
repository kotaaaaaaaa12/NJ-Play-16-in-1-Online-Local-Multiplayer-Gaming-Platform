// MahjongTileIcon — mahjong's own game icon. Drawn in lucide style
// (24x24, stroke currentColor, no fill, no colour of its own) like
// ShogiPieceIcon, so it drops into every LucideIcon slot and takes
// the surrounding text colour: a tile outline with the 中 strokes
// inside. Kotaro asked for black-only / colourless, same as usual.
import React from 'react';
import type { LucideIcon } from 'lucide-react';

function MahjongTileSvg({ className, fill: _fill, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* tile outline */}
      <rect x="6" y="3" width="12" height="18" rx="2" />
      {/* 中 strokes: box with a vertical through it */}
      <path d="M12 6.5 V17.5" strokeWidth="1.8" />
      <path d="M8.8 10 H15.2 V14 H8.8 Z" strokeWidth="1.8" />
    </svg>
  );
}

export const MahjongTileIcon = MahjongTileSvg as unknown as LucideIcon;
