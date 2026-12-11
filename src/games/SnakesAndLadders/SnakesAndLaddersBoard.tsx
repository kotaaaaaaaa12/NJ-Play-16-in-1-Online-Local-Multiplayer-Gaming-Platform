import React from 'react';
import { Color, GameState } from '../../types';
import { TrendingUp } from 'lucide-react';

interface SnakeAndLadderProps {
  gameState: GameState;
  myColor: Color | null;
}

export function SnakeAndLadderGame({ gameState, myColor }: SnakeAndLadderProps) {
  return (
    <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-center select-none animate-fade-in">
      <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-4">
        <TrendingUp className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-black text-white uppercase tracking-wider font-sans">
        Snakes & Ladders
      </h2>
      <p className="text-xs text-slate-400 mt-2 max-w-sm mx-auto leading-relaxed font-medium">
        Snakes & Ladders is rendered using our custom SVG overlay and dynamic token mapping. Watch out for dangerous cobras and slide up majestic ladders!
      </p>
    </div>
  );
}
