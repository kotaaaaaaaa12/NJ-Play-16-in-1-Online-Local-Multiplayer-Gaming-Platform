// Server-side bot moves for all 17 NJ Play games (v1.4.0 Phase 0,
// heuristics added in v1.4.2).
//
// `randomBotMove(gameType, state, color)` picks one legal move —
// first from the difficulty engine for that game
// (`bot-difficulty.ts`; v1.4.7: easy = the old normal search, normal =
// the old hard search, hard = a deeper search), falling back to the
// heuristic chooser for that game (see `bot-heuristics-line.ts`,
// `bot-heuristics-capture.ts`, `bot-heuristics-misc.ts`), then to a
// uniformly random legal move when the chooser returns null — and
// returns it in exactly the payload shape that `/move` takes for that
// game, so `POST /api/rooms/:id/bot-move` (rooms.ts `handleBotMove`)
// can feed it straight into `validate()` and `persistMove()`. The bot
// never invents state: dice come from `rollDiceForBot` (same crypto
// RNG as `/dice`), words/numbers come from the current targets in the
// state.
//
// Returns `null` when the bot has no move to make (no legal move and
// no pass available, e.g. the current word cannot be found on the
// grid, or a dice game that has not rolled yet — the handler rolls
// before generating). Callers must NOT treat `null` as an error in
// itself; a pass payload (`{ pass: true }`) is returned where the
// validator accepts one (reversi / go / ludo / snakes).

import { Chess } from 'chess.js';
import { Color as ShogiColor, Piece, Shogi } from 'shogi.js';
import type { BotDifficulty, Color, GameState, GameType } from '../types';
import { COLORS } from '../types';
import { pick, randomInt } from './bot-rng';
import {
  chooseBingoDifficulty,
  chooseCheckersDifficulty,
  chooseChessDifficulty,
  chooseConnect4Difficulty,
  chooseDotsDifficulty,
  chooseGoDifficulty,
  chooseGomokuDifficulty,
  chooseQuoridorDifficulty,
  chooseReversiDifficulty,
  chooseShogiDifficulty,
  chooseSosDifficulty,
  chooseTokenDifficulty,
  chooseXoxDifficulty,
  resolveBotDifficulty,
  type TokenMoveFlags,
} from './bot-difficulty';
import {
  activeColors,
  bottomColor,
  opponentColor,
} from './common';
import { checkersValidMoves } from './checkers';
import { reversiLegalMoves } from './reversi';
import { checkGoMove } from './go';
import { effectiveHasKilled } from './tokenDice';
import {
  getValidMoves,
  isWallSlotOccupied,
  wouldWallTrapAnyPlayer,
} from './quoridor';
import { shogiSideOf } from './shogi';
import { botMahjongMove } from './mahjong';
import { TURNLESS_GAMES } from './index';
import {
  chooseConnect4Move,
  chooseDotsMove,
  chooseGomokuMove,
  chooseSosMove,
  chooseXoxMove,
} from './bot-heuristics-line';
import {
  chooseCheckersMove,
  chooseChessMove,
  chooseGoMove,
  chooseReversiMove,
  chooseShogiMove,
} from './bot-heuristics-capture';
import {
  chooseBingoNumber,
  chooseQuoridorAction,
  chooseTokenMove,
  chooseWordMove,
} from './bot-heuristics-misc';

// --- small random helpers (crypto RNG, no Math.random) ---
// Shared via ./bot-rng (also used by bot-difficulty.ts) so the two
// modules never import each other.

// --- bot seats ---

/** True when the player seated as `color` is a bot. */
export function isBotColor(state: GameState, color: Color): boolean {
  const p = state.players?.[color];
  if (!p) return false;
  return p.isBot === true || (typeof p.id === 'string' && p.id.startsWith('bot_'));
}

/** All seated bot colors, in canonical order. */
export function botColors(state: GameState): Color[] {
  return COLORS.filter((c) => isBotColor(state, c));
}

/**
 * Resolve the bot color for a move: the caller's explicit color wins;
 * otherwise the current turn (turn-based games) or the first bot seat
 * (turnless race games).
 */
function resolveBotColor(
  gameType: string,
  state: GameState,
  color?: Color,
): Color | null {
  if (color) return color;
  if (!TURNLESS_GAMES.has(gameType)) return state.turn;
  return botColors(state)[0] ?? null;
}

// --- dice (Ludo / Snakes) ---

/**
 * Roll the dice for a bot turn, mirroring `/dice` (rooms.ts
 * handleDice) exactly: 1-6 from crypto.getRandomValues, `hasRolled`
 * set, the six-streak updated. Mutates the passed (working-copy)
 * state; the roll is only durable once the following move is
 * persisted, so a failed validation discards it.
 */
export function rollDiceForBot(state: GameState): number {
  const bytes = new Uint8Array(1);
  crypto.getRandomValues(bytes);
  const val = (bytes[0] % 6) + 1;
  state.diceValue = val;
  state.hasRolled = true;
  state.consecutiveSixes = val === 6 ? (state.consecutiveSixes || 0) + 1 : 0;
  state.adminForcedValue = null;
  return val;
}

// --- word search ---

const WORD_DIRS: [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

/**
 * Find cells spelling `word` as a straight contiguous line on the
 * 10x10 grid, in any of the 8 directions. Mirrors the placement rule
 * of `generateWordGrid` (state.ts: vertical / horizontal / reversed
 * lines) and the validator's `isValidWordLine` (word.ts). Returns
 * null when the word is not on the grid.
 */
export function findWordCells(grid: string[], word: string): number[] | null {
  const w = word.toUpperCase();
  if (w.length === 0) return null;
  for (let s = 0; s < 100; s++) {
    if ((grid[s] ?? '').toUpperCase() !== w[0]) continue;
    const x0 = s % 10;
    const y0 = Math.floor(s / 10);
    for (const [dx, dy] of WORD_DIRS) {
      const cells = [s];
      let ok = true;
      for (let i = 1; i < w.length; i++) {
        const x = x0 + i * dx;
        const y = y0 + i * dy;
        if (x < 0 || x >= 10 || y < 0 || y >= 10) { ok = false; break; }
        const idx = y * 10 + x;
        if ((grid[idx] ?? '').toUpperCase() !== w[i]) { ok = false; break; }
        cells.push(idx);
      }
      if (ok) return cells;
    }
  }
  return null;
}

// --- shogi move enumeration ---

function xyToUsi(x: number, y: number): string {
  return `${x}${String.fromCharCode(96 + y)}`;
}

/** USI drop letter per shogi.js Kind. */
const DROP_LETTERS: Record<string, string> = {
  FU: 'P', KY: 'L', KE: 'N', GI: 'S', KI: 'G', KA: 'B', HI: 'R',
};

/**
 * Does `color` have any move on `shogi` that leaves its own king safe?
 * Trial-apply port of the same logic in shogi.ts `hasKingSafeMove`
 * (movement + nifu + dead-end drops from getMovesFrom/getDropsBy,
 * king safety tested on a trial position). Promotion variants are
 * tried where the move can promote.
 */
function shogiHasKingSafeMove(shogi: Shogi, color: ShogiColor): boolean {
  const baseSfen = shogi.toSFENString(1);
  const inZone = (y: number): boolean =>
    color === ShogiColor.Black ? y <= 3 : y >= 7;
  for (let x = 1; x <= 9; x++) {
    for (let y = 1; y <= 9; y++) {
      const piece = shogi.get(x, y);
      if (!piece || piece.color !== color) continue;
      const canPromote = Piece.canPromote(piece.kind);
      for (const mv of shogi.getMovesFrom(x, y)) {
        // Capturing the opposing king is never a legal move.
        if (shogi.get(mv.to.x, mv.to.y)?.kind === 'OU') continue;
        const zone = canPromote && (inZone(y) || inZone(mv.to.y));
        const variants = zone ? [false, true] : [false];
        for (const promote of variants) {
          const trial = new Shogi();
          trial.initializeFromSFENString(baseSfen);
          try {
            trial.move(x, y, mv.to.x, mv.to.y, promote);
          } catch {
            continue;
          }
          if (!trial.isCheck(color)) return true;
        }
      }
    }
  }
  for (const d of shogi.getDropsBy(color)) {
    const trial = new Shogi();
    trial.initializeFromSFENString(baseSfen);
    try {
      trial.drop(d.to.x, d.to.y, d.kind!);
    } catch {
      continue;
    }
    if (!trial.isCheck(color)) return true;
  }
  return false;
}

function shogiIsCheckmate(shogi: Shogi, color: ShogiColor): boolean {
  return shogi.isCheck(color) && !shogiHasKingSafeMove(shogi, color);
}

/**
 * All fully legal shogi moves for `color` (board moves in both
 * promotion variants where legal, plus drops), filtered on a trial
 * position so the validator will accept them: own-king safety, and
 * no pawn-drop immediate checkmate (uchifuzume). The validator
 * remains the final authority — this only avoids generating a move
 * it would reject.
 */
export function shogiLegalMoves(state: GameState, color: Color): unknown[] {
  const sfen = state.shogiSfen;
  if (typeof sfen !== 'string' || sfen.length === 0) return [];
  let shogi: Shogi;
  try {
    shogi = new Shogi();
    shogi.initializeFromSFENString(sfen);
  } catch {
    return [];
  }
  const side = shogiSideOf(state, color);
  if (shogi.turn !== side) return [];
  const opponent = side === ShogiColor.Black ? ShogiColor.White : ShogiColor.Black;
  const baseSfen = shogi.toSFENString(1);
  const inZone = (y: number): boolean =>
    side === ShogiColor.Black ? y <= 3 : y >= 7;
  const out: unknown[] = [];

  for (let x = 1; x <= 9; x++) {
    for (let y = 1; y <= 9; y++) {
      const piece = shogi.get(x, y);
      if (!piece || piece.color !== side) continue;
      const canPromote = Piece.canPromote(piece.kind);
      for (const mv of shogi.getMovesFrom(x, y)) {
        // Capturing the opposing king is never a legal move.
        if (shogi.get(mv.to.x, mv.to.y)?.kind === 'OU') continue;
        const zone = canPromote && (inZone(y) || inZone(mv.to.y));
        const variants = zone ? [false, true] : [false];
        for (const promote of variants) {
          const trial = new Shogi();
          trial.initializeFromSFENString(baseSfen);
          try {
            trial.move(x, y, mv.to.x, mv.to.y, promote);
          } catch {
            continue;
          }
          if (trial.isCheck(side)) continue;
          out.push({
            from: xyToUsi(x, y),
            to: xyToUsi(mv.to.x, mv.to.y),
            ...(promote ? { promote: true } : {}),
          });
        }
      }
    }
  }
  for (const d of shogi.getDropsBy(side)) {
    const kind = d.kind as unknown as string;
    const letter = DROP_LETTERS[kind];
    if (!letter) continue;
    const trial = new Shogi();
    trial.initializeFromSFENString(baseSfen);
    try {
      trial.drop(d.to.x, d.to.y, d.kind!);
    } catch {
      continue;
    }
    if (trial.isCheck(side)) continue;
    // Pawn drop that immediately checkmates is illegal (uchifuzume).
    if (kind === 'FU' && shogiIsCheckmate(trial, opponent)) continue;
    out.push({ drop: letter, to: xyToUsi(d.to.x, d.to.y) });
  }
  return out;
}

// --- per-game generators (each returns a /move payload or null) ---

function botXox(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const board = state.xoxBoard;
  if (!Array.isArray(board) || board.length !== 9) return null;
  const opp = opponentColor(state, color);
  if (opp) {
    const d = chooseXoxDifficulty(board as (string | null)[], color, opp, diff);
    if (d) return d;
  }
  if (opp) {
    const h = chooseXoxMove(board as (string | null)[], color, opp);
    if (h) return h;
  }
  const empty: number[] = [];
  for (let i = 0; i < 9; i++) if (board[i] === null) empty.push(i);
  const idx = pick(empty);
  return idx === undefined ? null : { idx };
}

function botConnect4(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const board = state.connect4Board;
  if (!Array.isArray(board) || board.length !== 42) return null;
  const opp = opponentColor(state, color);
  if (opp) {
    const d = chooseConnect4Difficulty(board as (string | null)[], color, opp, diff);
    if (d) return d;
  }
  if (opp) {
    const h = chooseConnect4Move(board as (string | null)[], color, opp);
    if (h) return h;
  }
  const cols: number[] = [];
  for (let c = 0; c < 7; c++) if (board[c] === null) cols.push(c); // top row empty => column not full
  const col = pick(cols);
  return col === undefined ? null : { col };
}

function botGomoku(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const board = state.gomokuBoard;
  if (!Array.isArray(board) || board.length !== 225) return null;
  const opp = opponentColor(state, color);
  if (opp) {
    const d = chooseGomokuDifficulty(board as (string | null)[], color, opp, diff);
    if (d) return d;
  }
  if (opp) {
    const h = chooseGomokuMove(board as (string | null)[], color, opp);
    if (h) return h;
  }
  const empty: number[] = [];
  for (let i = 0; i < 225; i++) if (board[i] === null) empty.push(i);
  const idx = pick(empty);
  return idx === undefined ? null : { idx };
}

function botReversi(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const board = state.reversiBoard;
  if (!Array.isArray(board) || board.length !== 64) return null;
  const opponent = opponentColor(state, color);
  if (!opponent) return null;
  {
    const d = chooseReversiDifficulty(board as (string | null)[], color, opponent, diff);
    if (d) return d;
  }
  const h = chooseReversiMove(board as (string | null)[], color, opponent);
  if (h) return h;
  const moves = reversiLegalMoves(board, color, opponent);
  if (moves.length === 0) return { pass: true };
  return { idx: pick(moves) };
}

function botGo(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const board = state.goBoard;
  if (!Array.isArray(board) || (board.length !== 81 && board.length !== 361)) return null;
  {
    const opp = opponentColor(state, color);
    if (opp) {
      const d = chooseGoDifficulty(board as (string | null)[], color, opp, diff);
      if (d) return d;
    }
  }
  const h = chooseGoMove(board as (string | null)[], color);
  if (h) return h;
  const legal: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null && !checkGoMove(board, i, color).isSuicide) legal.push(i);
  }
  if (legal.length === 0) return { pass: true };
  return { idx: pick(legal) };
}

function botChess(state: GameState, diff: BotDifficulty): unknown | null {
  const fen = state.chessFen;
  if (typeof fen !== 'string' || fen.length === 0) return null;
  {
    const d = chooseChessDifficulty(fen, diff);
    if (d) return d;
  }
  const h = chooseChessMove(fen);
  if (h) return h;
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  const moves = chess.moves({ verbose: true });
  const m = pick(moves);
  if (!m) return null;
  return {
    from: m.from,
    to: m.to,
    ...(m.promotion ? { promotion: m.promotion } : {}),
  };
}

function botCheckers(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const board = state.checkersBoard;
  if (!Array.isArray(board) || board.length !== 64) return null;
  const bottom = bottomColor(state);
  {
    const opp = opponentColor(state, color);
    if (opp) {
      const d = chooseCheckersDifficulty(board as (string | null)[], color, opp, bottom, diff);
      if (d) return d;
    }
  }
  const h = chooseCheckersMove(board as (string | null)[], color, bottom);
  if (h) return h;
  const moves: { from: number; to: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const piece = board[i] as string | null;
    if (!piece || piece.split('_')[0] !== color) continue;
    for (const to of checkersValidMoves(i, board, bottom)) moves.push({ from: i, to });
  }
  return pick(moves) ?? null;
}

function botSos(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const board = state.sosBoard;
  if (!Array.isArray(board) || board.length !== 100) return null;
  {
    const d = chooseSosDifficulty(board as (string | null)[], diff);
    if (d) return d;
  }
  const opp = opponentColor(state, color);
  // me / opp are unused by the chooser (cells hold S/O letters), but
  // the call shape is shared; pass the bot's colour and the opponent's.
  const h = chooseSosMove(board as (string | null)[], color, opp ?? color);
  if (h) return h;
  const empty: number[] = [];
  for (let i = 0; i < 100; i++) if (board[i] === null) empty.push(i);
  const idx = pick(empty);
  if (idx === undefined) return null;
  return { idx, letter: pick(['S', 'O'] as const) };
}

function botDots(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const h = state.dotsHorizontal;
  const v = state.dotsVertical;
  if (!Array.isArray(h) || h.length !== 30 || !Array.isArray(v) || v.length !== 30) return null;
  {
    const d = chooseDotsDifficulty(
      h.map((e) => e !== null),
      v.map((e) => e !== null),
      diff,
    );
    if (d) return d;
  }
  const opp = opponentColor(state, color);
  // The chooser takes booleans (drawn or not); the state holds the
  // colour that drew each edge (or null when undrawn).
  const hb: boolean[] = h.map((e) => e !== null);
  const vb: boolean[] = v.map((e) => e !== null);
  const heur = chooseDotsMove(hb, vb, color, opp ?? color);
  if (heur) return heur;
  const edges: { isHorizontal: boolean; idx: number }[] = [];
  for (let i = 0; i < 30; i++) {
    if (!h[i]) edges.push({ isHorizontal: true, idx: i });
    if (!v[i]) edges.push({ isHorizontal: false, idx: i });
  }
  return pick(edges) ?? null;
}

function botBingo(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const cards = state.bingoCards;
  if (!cards || typeof cards !== 'object') return null;
  const myCard = (cards as Record<string, number[]>)[color];
  if (!Array.isArray(myCard) || myCard.length !== 25) return null;
  const drawn: number[] = Array.isArray(state.bingoDrawn) ? state.bingoDrawn : [];
  {
    // Opponent cards let hard deny the opponents' lines (drawn
    // numbers are shared); easy/normal ignore the 4th argument.
    const oppCards = Object.entries(cards as Record<string, number[]>)
      .filter(([c]) => c !== color)
      .map(([, card]) => card);
    const d = chooseBingoDifficulty(myCard, drawn, diff, oppCards);
    if (d) return d;
  }
  const h = chooseBingoNumber(myCard, drawn);
  if (h) return h;
  const undrawn = myCard.filter((n) => !drawn.includes(n));
  const num = pick(undrawn);
  return num === undefined ? null : { num };
}

function botMemory(state: GameState): unknown | null {
  const cards = state.memoryCards;
  if (!Array.isArray(cards) || cards.length !== 36) return null;
  const revealed: boolean[] = Array.isArray(state.memoryRevealed)
    ? state.memoryRevealed
    : Array(36).fill(false);
  const flipped: number[] = Array.isArray(state.memoryFlipped) ? state.memoryFlipped : [];
  // A mismatched pair is still showing: resolve it (pass the turn).
  // A matched pair is already cleared by the validator, so 2 flipped
  // cards here always means a mismatch.
  if (flipped.length === 2) return { resolve: true };
  const candidates: number[] = [];
  for (let i = 0; i < 36; i++) {
    if (!revealed[i] && !flipped.includes(i)) candidates.push(i);
  }
  const idx = pick(candidates);
  return idx === undefined ? null : { idx };
}

function botQuoridor(state: GameState, color: Color, diff: BotDifficulty): unknown | null {
  const pawns = state.quoridorPawns;
  if (!pawns || typeof pawns !== 'object') return null;
  const walls: { x: number; y: number; dir: 'h' | 'v'; color: Color }[] =
    Array.isArray(state.quoridorWalls) ? state.quoridorWalls : [];
  const wallsLeft: Record<string, number> = {
    red: 10, green: 10, yellow: 10, blue: 10,
    ...((state.quoridorWallsLeft as Record<string, number> | undefined) || {}),
  };
  const active = activeColors(state);
  const myPos = (pawns as Record<string, number>)[color] ?? -1;
  if (myPos < 0 || myPos > 80) return null;
  {
    const d = chooseQuoridorDifficulty(
      pawns as Record<string, number>,
      walls,
      wallsLeft,
      active,
      color,
      diff,
    );
    if (d) return d;
  }
  const h = chooseQuoridorAction(
    pawns as Record<string, number>,
    walls,
    wallsLeft,
    active,
    color,
  );
  if (h) return h;
  const pawnMoves = getValidMoves(myPos, walls, pawns as Record<string, number>, active);

  // Mostly walk; occasionally (1 in 6) try a wall when walls remain.
  // Wall candidates are sampled, not enumerated: each candidate is
  // checked against the validator's own rules (slot occupied / traps
  // a player), so an accepted candidate always validates.
  if ((wallsLeft[color] ?? 0) > 0 && randomInt(6) === 0) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const wallX = randomInt(8);
      const wallY = randomInt(8);
      const wallDir = pick(['h', 'v'] as const)!;
      if (isWallSlotOccupied(walls, wallX, wallY, wallDir)) continue;
      if (wouldWallTrapAnyPlayer(wallX, wallY, wallDir, walls, pawns as Record<string, number>, active)) continue;
      return { type: 'wall', wallDir, wallX, wallY };
    }
  }
  const position = pick(pawnMoves);
  return position === undefined ? null : { type: 'move', position };
}

function botWord(state: GameState): unknown | null {
  const grid = state.wordGrid;
  const word = state.wordCurrentWord;
  if (!Array.isArray(grid) || grid.length !== 100) return null;
  if (typeof word !== 'string' || word.length === 0) return null;
  if ((state.wordFound as Record<string, Color> | undefined)?.[word]) return null;
  // Single candidate (the current target word): the chooser reduces
  // to the old behaviour — that word, when found on the grid.
  const h = chooseWordMove(grid as string[], [word]);
  if (h) return h;
  const cells = findWordCells(grid as string[], word);
  if (!cells) return null;
  return { word, cells };
}

function botFind(state: GameState): unknown | null {
  const num = state.findCurrentNumber;
  if (typeof num !== 'number' || !Number.isInteger(num) || num < 1 || num > 100) return null;
  return { num };
}

/**
 * Shared token-move picker for Ludo / Snakes. The dice must already
 * be rolled (`hasRolled === true` — the handler rolls first via
 * `rollDiceForBot`). Three consecutive sixes forfeits the turn, so
 * the only legal payload is a pass. Otherwise a random movable token
 * is picked; with no movable token the pass is the move.
 */
function botTokenMove(
  state: GameState,
  color: Color,
  gameType: 'ludo' | 'snakes',
  diff: BotDifficulty,
): unknown | null {
  if (state.hasRolled !== true) return null; // dice not rolled yet
  const tokens: unknown = state.tokens?.[color];
  if (!Array.isArray(tokens) || tokens.length !== 4) return null;
  const dice = state.diceValue;
  if (typeof dice !== 'number' || !Number.isInteger(dice) || dice < 1 || dice > 6) return null;
  if ((state.consecutiveSixes || 0) >= 3) return { pass: true };
  // No possible move at all (validator's own test, for the pass): a
  // pass is only legal when this is false, so check movability per
  // token first and fall through to pass only when nothing can move.
  const movable: number[] = [];
  if (gameType === 'snakes') {
    for (let t = 0; t < 4; t++) {
      const old = tokens[t] as number;
      if (typeof old !== 'number') continue;
      const next = old === -1 ? dice : old + dice;
      if (next <= 100) movable.push(t);
    }
  } else {
    const hasKilled = effectiveHasKilled(state, color);
    const isLooping = !!(state.requireKillToEnterHome && !hasKilled);
    const canOpen = state.requireSixToOpen ? dice === 6 : dice === 6 || dice === 1;
    for (let t = 0; t < 4; t++) {
      const old = tokens[t] as number;
      if (typeof old !== 'number') continue;
      if (old === 56) continue;
      if (old === -1) {
        if (canOpen) movable.push(t);
        continue;
      }
      if (!isLooping && old + dice > 56) continue;
      movable.push(t);
    }
  }
  if (movable.length === 0) {
    // Pass legality is the validator's `hasPossibleMoves` test. For
    // ludo it agrees with the per-token check above; for snakes it
    // consults only tokens[0], and tokens[0] being movable would
    // have put it in `movable`. So reaching here means the pass is
    // legal.
    return { pass: true };
  }
  const flags: TokenMoveFlags = {
    requireSixToOpen: !!state.requireSixToOpen,
    requireKillToEnterHome: !!state.requireKillToEnterHome,
    hasKilled: gameType === 'ludo' ? effectiveHasKilled(state, color) : false,
  };
  {
    const d = chooseTokenDifficulty(
      gameType,
      (state.tokens ?? {}) as Record<string, number[]>,
      color,
      dice,
      movable,
      flags,
      diff,
    );
    if (d) return d;
  }
  const h = chooseTokenMove(
    gameType,
    (state.tokens ?? {}) as Record<string, number[]>,
    color,
    dice,
    movable,
    {
      requireSixToOpen: !!state.requireSixToOpen,
      requireKillToEnterHome: !!state.requireKillToEnterHome,
      hasKilled: gameType === 'ludo' ? effectiveHasKilled(state, color) : false,
    },
  );
  if (h) return h;
  return { tokenId: pick(movable) };
}

// --- main entry ---

/**
 * Generate one random bot move for `gameType` in `state`, as the
 * `/move` payload for that game, or `null` when the bot has no move.
 * `color` is the bot's color (resolved from the turn / first bot seat
 * when omitted). For Ludo / Snakes the dice must already be rolled
 * on the state — see `rollDiceForBot`; the handler rolls first.
 * `difficulty` defaults to `state.botDifficulty ?? 'easy'`; all
 * three difficulties use the difficulty engine (bot-difficulty.ts)
 * with fallback to the easy heuristic, then to a random legal move
 * (v1.4.7: easy = the old normal search, normal = the old hard
 * search, hard = a deeper search).
 */
export function randomBotMove(
  gameType: GameType | string,
  state: GameState,
  color?: Color,
  difficulty?: BotDifficulty,
): unknown | null {
  const botColor = resolveBotColor(gameType, state, color);
  if (!botColor) return null;
  const diff = resolveBotDifficulty(state, difficulty);
  switch (gameType) {
    case 'xox':
      return botXox(state, botColor, diff);
    case 'connect4':
      return botConnect4(state, botColor, diff);
    case 'gomoku':
      return botGomoku(state, botColor, diff);
    case 'reversi':
      return botReversi(state, botColor, diff);
    case 'go':
      return botGo(state, botColor, diff);
    case 'chess':
      return botChess(state, diff);
    case 'checkers':
      return botCheckers(state, botColor, diff);
    case 'sos':
      return botSos(state, botColor, diff);
    case 'dots':
      return botDots(state, botColor, diff);
    case 'bingo':
      return botBingo(state, botColor, diff);
    case 'memory':
      return botMemory(state);
    case 'quoridor':
      return botQuoridor(state, botColor, diff);
    case 'word':
      return botWord(state);
    case 'find':
      return botFind(state);
    case 'ludo':
      return botTokenMove(state, botColor, 'ludo', diff);
    case 'snakes':
      return botTokenMove(state, botColor, 'snakes', diff);
    case 'mahjong':
      return botMahjongMove(state, COLORS.indexOf(botColor), diff);
    case 'shogi': {
      const sfen = state.shogiSfen;
      const moves = shogiLegalMoves(state, botColor);
      if (typeof sfen === 'string' && sfen.length > 0 && moves.length > 0) {
        const side = shogiSideOf(state, botColor) === ShogiColor.Black ? 'black' : 'white';
        {
          const d = chooseShogiDifficulty(sfen, moves, side, diff);
          if (d) return d;
        }
        // The chooser returns the best legal move even when nothing
        // captures, checks, or promotes (score 0), so it only falls
        // through to random when the position disagrees with the list.
        const h = chooseShogiMove(sfen, moves, side);
        if (h) return h;
      }
      return pick(moves) ?? null;
    }
    default:
      return null;
  }
}
