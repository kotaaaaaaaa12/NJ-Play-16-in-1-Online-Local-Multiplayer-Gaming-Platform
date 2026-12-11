import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, BookOpen, Star, HelpCircle, Trophy, Lightbulb, Dices, Worm, Crown, Flag, Circle, Layers, Pencil, Hash, Map, Type, BrickWall, LifeBuoy, Gamepad2, type LucideIcon } from "lucide-react";
import { playMenuClickSound } from "../../../services/audio";

interface GameInfoModalProps {
  gameType: string | null;
  onClose: () => void;
}

const GAME_DETAILS = {
  ludo: {
    title: "Ludo Classic",
    icon: Dices,
    accent: "border-indigo-500 text-indigo-400 bg-indigo-500/10",
    overview: "Ludo is a strategy board game for 2 to 4 players, in which players race their four tokens from start to finish according to rolls of a single die.",
    howToPlay: [
      "Each player has 4 tokens colored red, green, yellow, or blue.",
      "Players take turns in clockwise order. Roll the die to determine movement.",
      "A token can only enter active play when you roll a 6 (or a 1 if configured in rules).",
      "Roll a 6 to earn an extra roll! However, rolling three consecutive 6s voids your turn.",
      "Navigate all 4 of your tokens around the board and up your colored home path to the center base to win."
    ],
    rules: [
      "Capture: Land on an opponent's token to capture it and send it back to their base yard. Capturing also awards you an extra roll!",
      "Safe Zones: Star-marked cells and colored starting columns are safe zones. Tokens on safe zones cannot be captured.",
      "Double Block: If configured, having two of your tokens on the same spot forms a blockade that opponents cannot land on or bypass."
    ],
    tips: [
      "Keep tokens on safe zones when an opponent is lurking closely behind.",
      "Spread your tokens to maximize tactical blocking opportunities.",
      "Prioritize capturing opponent tokens to delay their progress and gain free bonus rolls."
    ]
  },
  snakes: {
    title: "Snakes & Ladders",
    icon: Worm,
    accent: "border-emerald-500 text-emerald-400 bg-emerald-500/10",
    overview: "An ancient Indian classic board game where players race to the 100th square. It is a pure race of speed, climbing ladders to advance rapidly and avoiding slippery snakes that slide you backward.",
    howToPlay: [
      "All player coins start outside the board near their profile.",
      "Take turns rolling the single die. You must roll a 6 to enter your coin into square 1 of the board.",
      "Once inside, roll and move your coin forward the rolled number of squares following the grid path.",
      "The first player to reach square 100 EXACTLY wins the match."
    ],
    rules: [
      "Ladders: Land on the base of a ladder to automatically climb up to its top square, gaining huge ground.",
      "Snakes: Land on the head of a snake to be swallowed, sliding down to the tip of its tail.",
      "No 6-Roll Streak (Optional): If the 'Roll after 6' setting is turned off, rolling a 6 will move your coin 6 steps but will NOT grant another roll. Turn passes immediately!"
    ],
    tips: [
      "Hope for high rolls near the start to secure safety early on.",
      "Beware of squares 99, 95, and 88, which host dangerous snakes that drag you far back.",
      "Patience is key — landing exactly on 100 requires precise matching rolls."
    ]
  },
  xox: {
    title: "XOX / Tic-Tac-Toe",
    icon: X,
    accent: "border-rose-500 text-rose-400 bg-rose-500/10",
    overview: "The ultimate 3x3 grid alignment game. Fast-paced, tactical, and requires strategic planning to outsmart your opponent.",
    howToPlay: [
      "Played on a classic 3x3 grid by exactly 2 players.",
      "Player 1 is always assigned the 'X' symbol and moves first.",
      "Player 2 is always assigned the 'O' symbol and moves second.",
      "Take turns placing your symbol in empty grid squares."
    ],
    rules: [
      "Winning: Place three of your symbols in a continuous horizontal, vertical, or diagonal line to win.",
      "Draw: If all 9 grid cells are filled and neither player has formed a line of three, the match ends in a draw.",
      "Rematch: Press 'Play Again' to instantly swap turns and start a fresh arena round."
    ],
    tips: [
      "Starting in the center square is highly advantageous, giving you the most potential pathways.",
      "Always block your opponent's line of two immediately to prevent them from securing a win.",
      "Try to set up 'forks'—situations where you have two separate pathways to form three-in-a-row."
    ]
  },
  chess: {
    title: "Chess Match",
    icon: Crown,
    accent: "border-amber-500 text-amber-400 bg-amber-500/10",
    overview: "The royal game of strategy. Command your army, coordinate your pieces, and trap the enemy King while protecting your own.",
    howToPlay: [
      "Played on an 8x8 grid. Players select either White or Black colors.",
      "White always moves first, followed by Black.",
      "Each piece has unique move patterns: Pawns move forward, Knights jump in L-shapes, Bishops slide diagonally, Rooks slide straight, Queens slide in any direction, and Kings move 1 step."
    ],
    rules: [
      "Winning: Checkmate the opponent's King, or capture the opponent's King to instantly end the match with victory.",
      "Capturing: Move your piece to a square occupied by an opponent's piece to capture it and remove it from the board."
    ],
    tips: [
      "Control the center four squares early in the game to command the board flow.",
      "Develop your Knights and Bishops early before launching major attacks with your Queen.",
      "Always protect your King by keeping pawns in front of it and castling early if possible."
    ]
  },
  checkers: {
    title: "Checkers Game",
    icon: Flag,
    accent: "border-red-500 text-red-400 bg-red-500/10",
    overview: "The classic game of diagonal leaps. Leap over opponent pieces to capture them, promote your checkers to Kings, and clear the board.",
    howToPlay: [
      "Played on an 8x8 grid. Players use White or Black pieces on the dark squares.",
      "Pieces can only move diagonally onto empty dark squares.",
      "Normal pieces can only move forward diagonally. When a piece reaches the opposite end of the board, it becomes a King!"
    ],
    rules: [
      "Winning: Capture all opponent pieces, or block the opponent so they have no valid moves left on their turn.",
      "Jumping/Capturing: Jump over an adjacent opponent's piece diagonally into an empty cell immediately behind it to capture and remove it.",
      "King Promotion: Kings can move diagonally both forward and backward, giving them immense board mobility."
    ],
    tips: [
      "Keep your back row intact for as long as possible to prevent opponent promotions.",
      "Center control is important, but do not leave your checkers isolated near the edges where they can be cornered.",
      "Sacrifice pieces when needed to set up dual capture jumps or block critical opponent lines."
    ]
  },

  connect4: {
    title: "Connect 4",
    icon: Circle,
    accent: "border-blue-500 text-blue-400 bg-blue-500/10",
    overview: "A beloved vertical grid connection game. Drop gravity-bound discs to outmaneuver your opponent's defensive blocks.",
    howToPlay: [
      "Played on a vertical grid with 7 columns and 6 rows.",
      "Take turns choosing a column to drop your colored disc into.",
      "The disc falls to the lowest available unoccupied cell in that column."
    ],
    rules: [
      "Winning: Align four of your colored discs in a continuous straight line—either horizontally, vertically, or diagonally.",
      "Draw: If the board is completely filled with discs and no line of four is formed, the match is a draw."
    ],
    tips: [
      "Focus on the middle column—it provides the most connection pathways.",
      "Always scan the board to block your opponent's groups of three before they drop the final fourth disc.",
      "Look for double threats: creating two win-paths simultaneously so the opponent can only block one."
    ]
  },
  reversi: {
    title: "Reversi / Othello",
    icon: Circle,
    accent: "border-sky-500 text-sky-400 bg-sky-500/10",
    overview: "The strategic game of trapping and flipping opponent disks. Flip your opponent's disks by trapping them between your own to take over the board.",
    howToPlay: [
      "Played on an 8x8 grid. Players are assigned White or Black disks.",
      "Take turns placing a disk of your color on the board.",
      "To make a valid move, you must trap one or more of your opponent's disks between your newly placed disk and another disk of your color along a horizontal, vertical, or diagonal line."
    ],
    rules: [
      "Flipping: All of the opponent's trapped disks are flipped to your color.",
      "No Moves: If a player has no valid trapping moves, their turn is skipped.",
      "Winning: The game ends when the board is full or neither player can make a move. The player with the most disks of their color wins."
    ],
    tips: [
      "Corners are incredibly powerful! Once you take a corner, it can never be flipped.",
      "Avoid taking squares adjacent to corners early in the game, as they can give your opponent easy access to the corners.",
      "Keep your early game moves compact to limit your opponent's options."
    ]
  },
  gomoku: {
    title: "Gomoku",
    icon: Circle,
    accent: "border-purple-500 text-purple-400 bg-purple-500/10",
    overview: "An elegant abstract strategy game where players alternate turns placing stones to create a continuous line of five.",
    howToPlay: [
      "Played on a grid. Players alternate placing stones/markers of their color.",
      "Each player aims to align their markers on empty intersection points."
    ],
    rules: [
      "Winning: The first player to align exactly five of their stones in a continuous horizontal, vertical, or diagonal line wins the game."
    ],
    tips: [
      "Always look for open-ended lines of three or four to force defensive blocks.",
      "Create double threats where you have two separate lines of three, making it impossible for the opponent to block both."
    ]
  },
  memory: {
    title: "Memory Match",
    icon: Layers,
    accent: "border-indigo-500 text-indigo-400 bg-indigo-500/10",
    overview: "Test your focus and memory! Flip cards to find matching pairs under the tiles.",
    howToPlay: [
      "All cards are laid face down.",
      "On your turn, flip two cards face up.",
      "If the cards match, you keep the pair and earn points, and you get to go again."
    ],
    rules: [
      "No Match: If the two flipped cards do not match, they are flipped back face down after a brief pause and your turn ends.",
      "Winning: The player with the most matched pairs once all cards have been paired wins the game."
    ],
    tips: [
      "Pay close attention even during your opponents' turns to memorize the positions of flipped cards.",
      "Keep a mental map of card locations to complete matches faster when you flip their partner."
    ]
  },
  dots: {
    title: "Dots & Boxes",
    icon: Pencil,
    accent: "border-teal-500 text-teal-400 bg-teal-500/10",
    overview: "Connect dots to form boxes. Claim as many boxes as you can to dominate the grid!",
    howToPlay: [
      "The board consists of a grid of dots.",
      "On your turn, draw a single horizontal or vertical line between two adjacent unjoined dots."
    ],
    rules: [
      "Completing a Box: If your line completes a 1x1 square box, you claim that box, earn 1 point, and MUST immediately take another turn.",
      "Winning: The game ends when no more lines can be placed. The player who has claimed the most boxes wins."
    ],
    tips: [
      "Avoid completing the third side of any box early in the game, as your opponent will immediately claim it.",
      "Try to create 'chains' of boxes that you can claim all at once when your opponent is forced to open one."
    ]
  },
  bingo: {
    title: "Bingo Classic",
    icon: Hash,
    accent: "border-yellow-500 text-yellow-400 bg-yellow-500/10",
    overview: "The classic game of numbers and lines. Complete rows, columns, or diagonals on your card to call BINGO!",
    howToPlay: [
      "Each player is given a grid card with random numbers.",
      "Numbers are drawn randomly one by one.",
      "Mark off the drawn numbers on your card."
    ],
    rules: [
      "Line Completion: Form lines horizontally, vertically, or diagonally.",
      "Winning: Be the first to claim lines or full card to win."
    ],
    tips: [
      "Keep alert to mark numbers as soon as they are called."
    ]
  },
  find: {
    title: "Find the Path",
    icon: Map,
    accent: "border-orange-500 text-orange-400 bg-orange-500/10",
    overview: "A fast-paced puzzle race to find the correct path or hidden treasures.",
    howToPlay: [
      "Navigate the map to locate targets or find pathways.",
      "Be fast to avoid obstacles and find the shortest path."
    ],
    rules: [
      "Reach the destination first to win."
    ],
    tips: [
      "Observe the map structure before rushing into moves."
    ]
  },
  go: {
    title: "Go (Weiqi)",
    icon: Circle,
    accent: "border-amber-600 text-amber-500 bg-amber-600/10",
    overview: "Go is an ancient 9x9 board game of strategy. Players take turns placing stones, aiming to surround more empty territory than their opponent.",
    howToPlay: [
      "Played on a 9x9 grid board.",
      "Black moves first, followed by White. Take turns placing a single stone on empty line intersections.",
      "If a player has no moves or wants to finish, they can press the Pass button."
    ],
    rules: [
      "Stones are placed on line intersections (not inside squares).",
      "Stones or groups must have 'liberties' (adjacent empty intersections) to stay on the board. A stone/group with 0 liberties is captured and removed.",
      "Suicide Rule: You cannot place a stone on an intersection that has 0 liberties, unless that move captures opponent stones to create liberties."
    ],
    tips: [
      "Prioritize capturing corners and edges first; they require fewer stones to secure territory.",
      "Keep your stones connected so they share liberties and are harder to capture.",
      "Don't rush to save single stones. Focus on overall board influence and group connections."
    ]
  },
  word: {
    title: "Word Finder",
    icon: Type,
    accent: "border-sky-500 text-sky-400 bg-sky-500/10",
    overview: "A competitive grid search game. Find hidden words within a 10x10 matrix of letters to claim points and win.",
    howToPlay: [
      "A 10x10 letter grid is generated along with a secret word list.",
      "Click/touch and drag to highlight letters that spell words in the list.",
      "The board automatically highlights your solved words in your player color!"
    ],
    rules: [
      "Only words from the active word list can be claimed.",
      "Each letter found yields 10 points. Longer words give larger score gains.",
      "The game ends when all words in the list are found. The player with the highest score is crowned the victor."
    ],
    tips: [
      "Scan the grid methodically for rare letters like Z, X, Q, or W to quickly isolate word coordinates.",
      "Move fast — other players are looking at the same board in real-time!"
    ]
  },
  quoridor: {
    title: "Quoridor Classic",
    icon: BrickWall,
    accent: "border-orange-500 text-orange-400 bg-orange-500/10",
    overview: "A tense maze-building board game. Guide your pawn to the opposite side of the board, placing wooden walls to block your opponents' path.",
    howToPlay: [
      "Each player's pawn starts on their own home edge.",
      "On your turn, you can either: move your pawn one tile orthogonally, OR place a wall.",
      "Wall placement: drag/click between tiles to place a horizontal or vertical block."
    ],
    rules: [
      "Pawns can move 1 step orthogonally. You can jump over adjacent pawns.",
      "Walls block movement. You cannot pass through them.",
      "No Trap Rule: You are strictly forbidden from placing a wall that completely blocks a pawn from reaching its goal; there must always be at least one open path.",
      "Each player has a maximum of 5 walls per match. Use them wisely!"
    ],
    tips: [
      "Place walls to delay opponents, but keep a reserve of walls for late-game defensive blocks.",
      "Try to force your opponent into long, winding detours to gain turn advantages.",
      "Pay close attention to your own open path to prevent getting boxed in."
    ]
  },
  sos: {
    title: "SOS Game",
    icon: LifeBuoy,
    accent: "border-indigo-500 text-indigo-400 bg-indigo-500/10",
    overview: "SOS is a classic tactical connection game. Players take turns placing 'S' or 'O' letters to form continuous SOS sequences on a 10x10 board.",
    howToPlay: [
      "Select either the S or O letter using the action buttons near the timer.",
      "Click on an empty cell on the 10x10 board to place your chosen letter.",
      "The board automatically highlights your completed SOS lines in your player color."
    ],
    rules: [
      "Objective: The player who creates the most 'SOS' lines (horizontal, vertical, or diagonal) is the winner!",
      "Bonus Turn: Forming an 'SOS' line awards you 1 point and grants you an immediate bonus turn.",
      "Game End: The game ends when the board is completely full of letters. The player with the highest score wins."
    ],
    tips: [
      "Be careful not to place a letter that lets your opponent immediately complete an SOS line on their next turn.",
      "Try to spot potential dual completions where placing one letter completes multiple SOS lines at once.",
      "Look ahead at empty spaces and force your opponent into unfavorable placements."
    ]
  }
};

export const GameInfoModal: React.FC<GameInfoModalProps> = ({ gameType, onClose }) => {
  if (!gameType) return null;
  const detail = GAME_DETAILS[gameType as keyof typeof GAME_DETAILS] || {
    title: gameType,
    icon: Gamepad2 as LucideIcon,
    accent: "border-slate-500 text-slate-400 bg-slate-500/10",
    overview: "Classic strategic turn-based game.",
    howToPlay: ["Take turns making your moves according to the board rules."],
    rules: ["Play strategically to outsmart your opponents!"],
    tips: ["Observe your opponents' pieces and plan your moves ahead."]
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[160] flex items-center justify-center p-4">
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
                  How to Play & Rules
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-850 hover:bg-slate-800 border border-slate-750 text-slate-400 hover:text-white cursor-pointer transition-all active:scale-95"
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
                Overview
              </h4>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                {detail.overview}
              </p>
            </div>

            {/* How to Play */}
            <div className="space-y-1.5">
              <h4 className="font-extrabold uppercase text-[10px] text-slate-400 tracking-wider flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-teal-400" />
                Gameplay Instructions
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
                Key Game Rules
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
                Winning Tips & Tricks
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
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black uppercase text-xs tracking-wider transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30"
            >
              <Trophy className="w-4 h-4 text-amber-300" />
              <span>Got It • Let's Play!</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
