import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, BookOpen, Star, HelpCircle, Trophy, Lightbulb, Dices, Worm, Crown, Flag, Circle, Layers, Pencil, Hash, Map, Type, BrickWall, LifeBuoy, Gamepad2, type LucideIcon } from "lucide-react";
import { playMenuClickSound } from "../../../services/audio";
import { useLanguage, gameName, type Translations } from '../../../lib/i18n';
import { ShogiPieceIcon } from '../ShogiPieceIcon';
import { MahjongTileIcon } from '../MahjongTileIcon';

interface GameInfoModalProps {
  gameType: string | null;
  onClose: () => void;
}

interface GameDetail {
  title: string;
  icon: LucideIcon;
  accent: string;
  overview: string;
  howToPlay: string[];
  rules: string[];
  tips: string[];
}

export const getGameDetails = (t: Translations): Record<string, GameDetail> => ({
  ludo: {
    title: gameName(t, 'ludo'),
    icon: Dices,
    accent: "border-indigo-500 text-indigo-400 bg-indigo-500/10",
    overview: t.gameinfo_ludo_overview,
    howToPlay: [
      t.gameinfo_ludo_how1,
      t.gameinfo_ludo_how2,
      t.gameinfo_ludo_how3,
      t.gameinfo_ludo_how4,
      t.gameinfo_ludo_how5,
    ],
    rules: [
      t.gameinfo_ludo_rule1,
      t.gameinfo_ludo_rule2,
      t.gameinfo_ludo_rule3,
    ],
    tips: [
      t.gameinfo_ludo_tip1,
      t.gameinfo_ludo_tip2,
      t.gameinfo_ludo_tip3,
    ]
  },
  snakes: {
    title: gameName(t, 'snakes'),
    icon: Worm,
    accent: "border-emerald-500 text-emerald-400 bg-emerald-500/10",
    overview: t.gameinfo_snakes_overview,
    howToPlay: [
      t.gameinfo_snakes_how1,
      t.gameinfo_snakes_how2,
      t.gameinfo_snakes_how3,
      t.gameinfo_snakes_how4,
    ],
    rules: [
      t.gameinfo_snakes_rule1,
      t.gameinfo_snakes_rule2,
      t.gameinfo_snakes_rule3,
    ],
    tips: [
      t.gameinfo_snakes_tip1,
      t.gameinfo_snakes_tip2,
      t.gameinfo_snakes_tip3,
    ]
  },
  xox: {
    title: gameName(t, 'xox'),
    icon: X,
    accent: "border-rose-500 text-rose-400 bg-rose-500/10",
    overview: t.gameinfo_xox_overview,
    howToPlay: [
      t.gameinfo_xox_how1,
      t.gameinfo_xox_how2,
      t.gameinfo_xox_how3,
      t.gameinfo_xox_how4,
    ],
    rules: [
      t.gameinfo_xox_rule1,
      t.gameinfo_xox_rule2,
      t.gameinfo_xox_rule3,
    ],
    tips: [
      t.gameinfo_xox_tip1,
      t.gameinfo_xox_tip2,
      t.gameinfo_xox_tip3,
    ]
  },
  chess: {
    title: gameName(t, 'chess'),
    icon: Crown,
    accent: "border-amber-500 text-amber-400 bg-amber-500/10",
    overview: t.gameinfo_chess_overview,
    howToPlay: [
      t.gameinfo_chess_how1,
      t.gameinfo_chess_how2,
      t.gameinfo_chess_how3,
    ],
    rules: [
      t.gameinfo_chess_rule1,
      t.gameinfo_chess_rule2,
    ],
    tips: [
      t.gameinfo_chess_tip1,
      t.gameinfo_chess_tip2,
      t.gameinfo_chess_tip3,
    ]
  },
  shogi: {
    title: gameName(t, 'shogi'),
    icon: ShogiPieceIcon,
    accent: "border-orange-500 text-orange-400 bg-orange-500/10",
    overview: t.gameinfo_shogi_overview,
    howToPlay: [
      t.gameinfo_shogi_how1,
      t.gameinfo_shogi_how2,
      t.gameinfo_shogi_how3,
    ],
    rules: [
      t.gameinfo_shogi_rule1,
      t.gameinfo_shogi_rule2,
      t.gameinfo_shogi_rule3,
    ],
    tips: [
      t.gameinfo_shogi_tip1,
      t.gameinfo_shogi_tip2,
      t.gameinfo_shogi_tip3,
    ]
  },
  checkers: {
    title: gameName(t, 'checkers'),
    icon: Flag,
    accent: "border-red-500 text-red-400 bg-red-500/10",
    overview: t.gameinfo_checkers_overview,
    howToPlay: [
      t.gameinfo_checkers_how1,
      t.gameinfo_checkers_how2,
      t.gameinfo_checkers_how3,
    ],
    rules: [
      t.gameinfo_checkers_rule1,
      t.gameinfo_checkers_rule2,
      t.gameinfo_checkers_rule3,
    ],
    tips: [
      t.gameinfo_checkers_tip1,
      t.gameinfo_checkers_tip2,
      t.gameinfo_checkers_tip3,
    ]
  },
  connect4: {
    title: gameName(t, 'connect4'),
    icon: Circle,
    accent: "border-blue-500 text-blue-400 bg-blue-500/10",
    overview: t.gameinfo_connect4_overview,
    howToPlay: [
      t.gameinfo_connect4_how1,
      t.gameinfo_connect4_how2,
      t.gameinfo_connect4_how3,
    ],
    rules: [
      t.gameinfo_connect4_rule1,
      t.gameinfo_connect4_rule2,
    ],
    tips: [
      t.gameinfo_connect4_tip1,
      t.gameinfo_connect4_tip2,
      t.gameinfo_connect4_tip3,
    ]
  },
  reversi: {
    title: gameName(t, 'reversi'),
    icon: Circle,
    accent: "border-sky-500 text-sky-400 bg-sky-500/10",
    overview: t.gameinfo_reversi_overview,
    howToPlay: [
      t.gameinfo_reversi_how1,
      t.gameinfo_reversi_how2,
      t.gameinfo_reversi_how3,
    ],
    rules: [
      t.gameinfo_reversi_rule1,
      t.gameinfo_reversi_rule2,
      t.gameinfo_reversi_rule3,
    ],
    tips: [
      t.gameinfo_reversi_tip1,
      t.gameinfo_reversi_tip2,
      t.gameinfo_reversi_tip3,
    ]
  },
  gomoku: {
    title: gameName(t, 'gomoku'),
    icon: Circle,
    accent: "border-purple-500 text-purple-400 bg-purple-500/10",
    overview: t.gameinfo_gomoku_overview,
    howToPlay: [
      t.gameinfo_gomoku_how1,
      t.gameinfo_gomoku_how2,
    ],
    rules: [
      t.gameinfo_gomoku_rule1,
    ],
    tips: [
      t.gameinfo_gomoku_tip1,
      t.gameinfo_gomoku_tip2,
    ]
  },
  memory: {
    title: gameName(t, 'memory'),
    icon: Layers,
    accent: "border-indigo-500 text-indigo-400 bg-indigo-500/10",
    overview: t.gameinfo_memory_overview,
    howToPlay: [
      t.gameinfo_memory_how1,
      t.gameinfo_memory_how2,
      t.gameinfo_memory_how3,
    ],
    rules: [
      t.gameinfo_memory_rule1,
      t.gameinfo_memory_rule2,
    ],
    tips: [
      t.gameinfo_memory_tip1,
      t.gameinfo_memory_tip2,
    ]
  },
  dots: {
    title: gameName(t, 'dots'),
    icon: Pencil,
    accent: "border-teal-500 text-teal-400 bg-teal-500/10",
    overview: t.gameinfo_dots_overview,
    howToPlay: [
      t.gameinfo_dots_how1,
      t.gameinfo_dots_how2,
    ],
    rules: [
      t.gameinfo_dots_rule1,
      t.gameinfo_dots_rule2,
    ],
    tips: [
      t.gameinfo_dots_tip1,
      t.gameinfo_dots_tip2,
    ]
  },
  bingo: {
    title: gameName(t, 'bingo'),
    icon: Hash,
    accent: "border-yellow-500 text-yellow-400 bg-yellow-500/10",
    overview: t.gameinfo_bingo_overview,
    howToPlay: [
      t.gameinfo_bingo_how1,
      t.gameinfo_bingo_how2,
      t.gameinfo_bingo_how3,
    ],
    rules: [
      t.gameinfo_bingo_rule1,
      t.gameinfo_bingo_rule2,
    ],
    tips: [
      t.gameinfo_bingo_tip1,
    ]
  },
  find: {
    title: gameName(t, 'find'),
    icon: Map,
    accent: "border-orange-500 text-orange-400 bg-orange-500/10",
    overview: t.gameinfo_find_overview,
    howToPlay: [
      t.gameinfo_find_how1,
      t.gameinfo_find_how2,
    ],
    rules: [
      t.gameinfo_find_rule1,
    ],
    tips: [
      t.gameinfo_find_tip1,
    ]
  },
  go: {
    title: gameName(t, 'go'),
    icon: Circle,
    accent: "border-amber-600 text-amber-500 bg-amber-600/10",
    overview: t.gameinfo_go_overview,
    howToPlay: [
      t.gameinfo_go_how1,
      t.gameinfo_go_how2,
      t.gameinfo_go_how3,
    ],
    rules: [
      t.gameinfo_go_rule1,
      t.gameinfo_go_rule2,
      t.gameinfo_go_rule3,
    ],
    tips: [
      t.gameinfo_go_tip1,
      t.gameinfo_go_tip2,
      t.gameinfo_go_tip3,
    ]
  },
  word: {
    title: gameName(t, 'word'),
    icon: Type,
    accent: "border-sky-500 text-sky-400 bg-sky-500/10",
    overview: t.gameinfo_word_overview,
    howToPlay: [
      t.gameinfo_word_how1,
      t.gameinfo_word_how2,
      t.gameinfo_word_how3,
    ],
    rules: [
      t.gameinfo_word_rule1,
      t.gameinfo_word_rule2,
      t.gameinfo_word_rule3,
    ],
    tips: [
      t.gameinfo_word_tip1,
      t.gameinfo_word_tip2,
    ]
  },
  quoridor: {
    title: gameName(t, 'quoridor'),
    icon: BrickWall,
    accent: "border-orange-500 text-orange-400 bg-orange-500/10",
    overview: t.gameinfo_quoridor_overview,
    howToPlay: [
      t.gameinfo_quoridor_how1,
      t.gameinfo_quoridor_how2,
      t.gameinfo_quoridor_how3,
    ],
    rules: [
      t.gameinfo_quoridor_rule1,
      t.gameinfo_quoridor_rule2,
      t.gameinfo_quoridor_rule3,
      t.gameinfo_quoridor_rule4,
    ],
    tips: [
      t.gameinfo_quoridor_tip1,
      t.gameinfo_quoridor_tip2,
      t.gameinfo_quoridor_tip3,
    ]
  },
  sos: {
    title: gameName(t, 'sos'),
    icon: LifeBuoy,
    accent: "border-indigo-500 text-indigo-400 bg-indigo-500/10",
    overview: t.gameinfo_sos_overview,
    howToPlay: [
      t.gameinfo_sos_how1,
      t.gameinfo_sos_how2,
      t.gameinfo_sos_how3,
    ],
    rules: [
      t.gameinfo_sos_rule1,
      t.gameinfo_sos_rule2,
      t.gameinfo_sos_rule3,
    ],
    tips: [
      t.gameinfo_sos_tip1,
      t.gameinfo_sos_tip2,
      t.gameinfo_sos_tip3,
    ]
  },
  mahjong: {
    title: gameName(t, 'mahjong'),
    icon: MahjongTileIcon,
    accent: "border-emerald-500 text-emerald-400 bg-emerald-500/10",
    overview: t.gameinfo_mahjong_overview,
    howToPlay: [
      t.gameinfo_mahjong_how1,
      t.gameinfo_mahjong_how2,
      t.gameinfo_mahjong_how3,
    ],
    rules: [
      t.gameinfo_mahjong_rule1,
      t.gameinfo_mahjong_rule2,
      t.gameinfo_mahjong_rule3,
    ],
    tips: [
      t.gameinfo_mahjong_tip1,
      t.gameinfo_mahjong_tip2,
      t.gameinfo_mahjong_tip3,
    ]
  },
});

export const GameInfoModal: React.FC<GameInfoModalProps> = ({ gameType, onClose }) => {
  const { t } = useLanguage();
  if (!gameType) return null;
  const GAME_DETAILS = getGameDetails(t);
  const detail = GAME_DETAILS[gameType as keyof typeof GAME_DETAILS] || {
    title: gameType,
    icon: Gamepad2 as LucideIcon,
    accent: "border-slate-500 text-slate-400 bg-slate-500/10",
    overview: t.gameinfo_fallbackOverview,
    howToPlay: [t.gameinfo_fallbackHow],
    rules: [t.gameinfo_fallbackRule],
    tips: [t.gameinfo_fallbackTip]
  };

  return (
    <AnimatePresence>
      {/* v1.4.13: lobby-scope so the rules modal follows the active app
          theme in the game screen too (game root has no lobby-scope). */}
      <div className="lobby-scope fixed inset-0 z-[160] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
        />

        {/* Modal Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 15 }}
          className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-5 sm:p-6 overflow-hidden flex flex-col max-h-[85vh] text-slate-100 z-10"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl sm:text-3xl flex items-center justify-center">{(() => { const DetailIcon = detail.icon as LucideIcon; return <DetailIcon className="w-8 h-8" />; })()}</span>
              <div>
                <h3 className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-display">
                  {detail.title}
                </h3>
                <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full border mt-0.5 ${detail.accent}`}>
                  {t.gameinfo_howTo}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-white cursor-pointer transition-all active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto space-y-5 py-4 pr-1 text-xs leading-relaxed text-slate-300">
            {/* Overview */}
            <div className="space-y-1.5 bg-slate-950/40 border border-slate-850/60 rounded-xl p-3">
              <h4 className="font-extrabold uppercase text-[10px] text-slate-400 tracking-wider flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                {t.gameinfo_overview}
              </h4>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                {detail.overview}
              </p>
            </div>

            {/* How to Play */}
            <div className="space-y-1.5">
              <h4 className="font-extrabold uppercase text-[10px] text-slate-400 tracking-wider flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-teal-400" />
                {t.gameinfo_instructions}
              </h4>
              <ul className="space-y-2 pl-1">
                {detail.howToPlay.map((item, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="flex items-center justify-center w-4 h-4 rounded-full bg-teal-500/10 text-teal-400 text-[9px] font-black shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="text-[11px]">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Rules */}
            <div className="space-y-1.5">
              <h4 className="font-extrabold uppercase text-[10px] text-slate-400 tracking-wider flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-rose-400" />
                {t.gameinfo_rules}
              </h4>
              <ul className="space-y-2 pl-1">
                {detail.rules.map((item, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="flex items-center justify-center w-4 h-4 rounded-full bg-rose-500/10 text-rose-400 text-[9px] font-black shrink-0 mt-0.5">
                      <Star className="w-2.5 h-2.5 fill-current" />
                    </span>
                    <span className="text-[11px]">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Strategy Tips */}
            <div className="space-y-1.5 border-t border-slate-800/40 pt-4">
              <h4 className="font-extrabold uppercase text-[10px] text-slate-400 tracking-wider flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                {t.gameinfo_tips}
              </h4>
              <ul className="space-y-2 pl-1">
                {detail.tips.map((item, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="flex items-center justify-center w-4 h-4 rounded-full bg-amber-500/10 text-amber-400 text-[9px] font-black shrink-0 mt-0.5">
                      <Lightbulb className="w-2.5 h-2.5" />
                    </span>
                    <span className="text-[11px]">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-800 shrink-0 flex justify-end">
            <button
              onClick={() => {
                playMenuClickSound();
                onClose();
              }}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl btn-accent font-black uppercase text-xs tracking-wider transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2 shadow-lg"
            >
              <Trophy className="w-4 h-4 text-white" />
              <span>{t.gameinfo_gotIt}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
