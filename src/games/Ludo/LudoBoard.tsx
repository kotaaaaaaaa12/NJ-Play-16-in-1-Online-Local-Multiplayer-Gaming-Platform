import React from 'react';
import { Color, GameState } from '../../types';
import { Dices } from 'lucide-react';

interface LudoProps {
  gameState: GameState;
  myColor: Color | null;
  onMoveToken?: (color: Color, tokenId: number) => void;
}

export function LudoGame({ gameState, myColor, onMoveToken }: LudoProps) {
  return (
    <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-center select-none animate-fade-in">
      <div className="w-16 h-16 rounded-3xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-4">
        <Dices className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-black text-white uppercase tracking-wider font-sans">
        Ludo Multiplayer
      </h2>
      <p className="text-xs text-slate-400 mt-2 max-w-sm mx-auto leading-relaxed font-medium">
        Ludo is managed dynamically through the main Board view. Enjoy double-token blocks, safe cells, rolling for home, and 4-player split battle zones!
      </p>
    </div>
  );
}
