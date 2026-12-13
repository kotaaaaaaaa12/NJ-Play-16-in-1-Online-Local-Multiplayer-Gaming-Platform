import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, MessageSquare, Flame, Sparkles, Clock, Trophy } from 'lucide-react';
import { playMenuClickSound } from '../../../services/audio';
import { useLanguage, type Translations } from '../../../lib/i18n';

interface QuickChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMessage: (text: string) => void;
}

const getChatCategories = (t: Translations) => [
  {
    name: t.chat_cat_friendly,
    icon: Sparkles,
    color: 'text-cyan-400',
    messages: [
      t.chat_msg_goodLuck,
      t.chat_msg_hello,
      t.chat_msg_thanks,
      t.chat_msg_haveFun,
    ],
  },
  {
    name: t.chat_cat_hype,
    icon: Flame,
    color: 'text-amber-400',
    messages: [
      t.chat_msg_niceMove,
      t.chat_msg_wellPlayed,
      t.chat_msg_unbelievable,
      t.chat_msg_proGamer,
    ],
  },
  {
    name: t.chat_cat_tactics,
    icon: Clock,
    color: 'text-rose-400',
    messages: [
      t.chat_msg_hurryUp,
      t.chat_msg_thinking,
      t.chat_msg_myBad,
      t.chat_msg_letsGo,
    ],
  },
  {
    name: t.chat_cat_endgame,
    icon: Trophy,
    color: 'text-purple-400',
    messages: [
      t.chat_msg_gg,
      t.chat_msg_rematch,
      t.chat_msg_closeMatch,
      t.chat_msg_victoryMine,
    ],
  },
];

export const QuickChatModal: React.FC<QuickChatModalProps> = ({
  isOpen,
  onClose,
  onSelectMessage,
}) => {
  const { t } = useLanguage();
  const CHAT_CATEGORIES = getChatCategories(t);
  if (!isOpen) return null;

  // v1.4.13: lobby-scope on the root div so the modal follows the
  // active app theme in the game screen too (game root has no
  // lobby-scope).
  return (
    <div className="lobby-scope fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 15 }}
        className="relative w-full max-w-sm bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 border border-slate-700/80 rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col"
      >
        {/* Close */}
        <button
          onClick={() => {
            playMenuClickSound();
            onClose();
          }}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Title */}
        <div className="flex items-center gap-2 mb-3">
          <MessageSquare className="w-5 h-5 text-indigo-400" />
          <h3 className="font-black text-white text-base tracking-tight">{t.chat_quickTitle}</h3>
        </div>

        {/* Categories */}
        <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
          {CHAT_CATEGORIES.map((cat, idx) => {
            const Icon = cat.icon;
            return (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 pl-1">
                  <Icon className={`w-3.5 h-3.5 ${cat.color}`} />
                  <span>{cat.name}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {cat.messages.map((msg, mIdx) => (
                    <button
                      key={mIdx}
                      onClick={() => {
                        playMenuClickSound();
                        onSelectMessage(msg);
                        onClose();
                      }}
                      className="px-2.5 py-2 rounded-xl bg-slate-800/70 hover:bg-indigo-600/40 border border-slate-700/60 hover:border-indigo-400 text-left font-bold text-xs text-slate-200 hover:text-white transition active:scale-95 cursor-pointer shadow-sm truncate"
                      title={msg}
                    >
                      {msg}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};
export default QuickChatModal;
