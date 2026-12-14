// ShogiPieceIcon — shogi's own game icon (v1.4.17). Shogi used to
// share lucide's Crown with chess everywhere (how-to-play modal, game
// lists, shop category); Kotaro asked for a distinct mark. Drawn in
// lucide style (24x24, stroke currentColor) so it drops into every
// LucideIcon slot: a shogi piece pentagon with the 王 strokes inside.
import React from 'react';
import type { LucideIcon } from 'lucide-react';

function ShogiPieceSvg({ className, fill: _fill, ...props }: React.SVGProps<SVGSVGElement>) {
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
      {/* piece outline: pointed top, slanted shoulders, flat base */}
      <path d="M12 2.5 L19.5 8 L17.8 21.5 L6.2 21.5 L4.5 8 Z" />
      {/* 王 strokes */}
      <path d="M9.2 10 H14.8" strokeWidth="1.8" />
      <path d="M8.8 13.8 H15.2" strokeWidth="1.8" />
      <path d="M9.2 17.6 H14.8" strokeWidth="1.8" />
      <path d="M12 10 V17.6" strokeWidth="1.8" />
    </svg>
  );
}

export const ShogiPieceIcon = ShogiPieceSvg as unknown as LucideIcon;
