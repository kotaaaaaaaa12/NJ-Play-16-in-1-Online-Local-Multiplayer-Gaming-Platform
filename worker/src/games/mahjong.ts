// Mahjong (hanchan) server engine on @kobalab/majiang-core v1.4.1
// (MIT, pure JS). Rules are the library defaults: hanchan (2 winds),
// red fives x3, kuitan, atozuke, ippatsu/ura/kan-dora, abortive draws,
// nagashi mangan, tenpai renchan, tobi end, all-last dealer-top stop,
// sudden-death extension, double ron, no kiriage mangan, 25000 start.
//
// Seats are color indices (0=red 1=green 2=yellow 3=blue); play
// proceeds seat+1. The dealer rotates; menfeng relative to the dealer
// is (seat - dealer + 4) % 4, which is what majiang-core's scoring
// expects (menfeng 0 = dealer, fenpei indexed by relative seat).
//
// The flow mirrors majiang-core's Game class (reply_dapai / reply_gang
// / hule / pingju / last) but as a pure state machine over the plain
// JSON MahjongState stored in D1: draws are automatic at turn start,
// discards open a claim phase only when a HUMAN has an option (bot
// responses are pre-decided and bot-only claims resolve inside the
// discard move), and roundEnd waits for an explicit nextRound move.
//
// Hidden information: the stored state contains every hand, the wall
// and the ura indicators. maskMahjongState() is the ONLY way state
// leaves the server for mahjong rooms — rooms.ts routes every
// response through it. Move payloads carry only declarations
// (discard/claim/etc.), never hidden tiles.
//
// Move payloads:
//   { type: 'discard', pai: 'm5', riichi?: boolean, tsumogiri?: boolean }
//   { type: 'tsumo' }
//   { type: 'kan', mianzi: 'm5555' | 'p111=1' }   ankan / kakan
//   { type: 'kyuushu' }                            nine terminals abort
//   { type: 'claim', action: 'ron'|'pon'|'kan'|'chi'|'pass', mianzi?: string }
//   { type: 'nextRound' }

import Majiang from '@kobalab/majiang-core';
import type {
  BotDifficulty,
  Color,
  GameState,
  MahjongClaimOption,
  MahjongClaimResponse,
  MahjongOptions,
  MahjongRoundResult,
  MahjongState,
  MahjongWinnerResult,
  MahjongTargetGroup,
  MahjongTargetSlot,
  MahjongUkeire,
  MahjongYakuHint,
  MahjongYakuHints,
  MahjongWaitHint,
} from '../types';
import { COLORS } from '../types';
import { cloneState, finishGame, rankGroupsFromScores, touch } from './common';
import { pick, randomInt } from './bot-rng';

const RULE = Majiang.rule();
const { Shoupai, Util } = Majiang;

type ShoupaiT = InstanceType<typeof Shoupai>;

const SEATS = [0, 1, 2, 3];
const ALL_TILES: string[] = [];
for (const s of ['m', 'p', 's']) for (let n = 1; n <= 9; n++) ALL_TILES.push(s + n);
for (let n = 1; n <= 7; n++) ALL_TILES.push('z' + n);

function relSeat(mj: MahjongState, seat: number): number {
  return (seat - mj.dealer + 4) % 4;
}
function wallCount(mj: MahjongState): number {
  return mj.wall.length - 14;
}
function hand(mj: MahjongState, seat: number): ShoupaiT {
  return Shoupai.fromString(mj.hands[seat]);
}
function saveHand(mj: MahjongState, seat: number, sp: ShoupaiT): void {
  mj.hands[seat] = sp.toString();
}
function isBotSeat(state: GameState, seat: number): boolean {
  const p = state.players[COLORS[seat]];
  return !!p && (p.isBot === true || (typeof p.id === 'string' && p.id.startsWith('bot_')));
}
function dirChar(fromSeat: number, seat: number): string {
  // Direction suffix from the claimer's perspective.
  return '_+=-'[(4 + fromSeat - seat) % 4];
}
function normPai(p: string): string {
  return p[0] + (+p[1] || 5);
}

function shuffledWall(): string[] {
  const tiles: string[] = [];
  for (const s of ['m', 'p', 's', 'z']) {
    const max = s === 'z' ? 7 : 9;
    for (let n = 1; n <= max; n++) {
      for (let i = 0; i < 4; i++) {
        tiles.push(n === 5 && i === 0 && s !== 'z' ? s + '0' : s + n);
      }
    }
  }
  const bytes = new Uint32Array(tiles.length);
  crypto.getRandomValues(bytes);
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = bytes[i] % (i + 1);
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

/** Fresh hanchan state with the first round dealt (dealer = red). */
export function newMahjongHanchan(): MahjongState {
  const mj: MahjongState = {
    phase: 'discard',
    bakaze: 0,
    kyoku: 1,
    honba: 0,
    riichiSticks: 0,
    dealer: 0,
    scores: [25000, 25000, 25000, 25000],
    wall: [],
    doraIndicators: [],
    uraIndicators: [],
    pendingKanDora: false,
    hands: ['', '', '', ''],
    rivers: [[], [], [], []],
    turn: 0,
    drawnTile: null,
    drawnFromRinshan: false,
    lastDiscard: null,
    riichi: [0, 0, 0, 0],
    ippatsu: [false, false, false, false],
    furiten: [false, false, false, false],
    kanCount: [0, 0, 0, 0],
    diyizimo: true,
    firstDiscards: [null, null, null, null],
    claim: null,
    roundResult: null,
    maxRoundIndex: 7,
    initialDealer: 0,
  };
  dealRound(mj);
  return mj;
}

function dealRound(mj: MahjongState): void {
  mj.wall = shuffledWall();
  // Indicators live at fixed dead-wall positions, as in Shan:
  // dora wall[4], ura wall[9]; draws pop from the end, rinshan
  // shifts from the front, kaigang reads wall[4] / wall[9] again.
  mj.doraIndicators = [mj.wall[4]];
  mj.uraIndicators = [mj.wall[9]];
  mj.pendingKanDora = false;
  mj.rivers = [[], [], [], []];
  mj.riichi = [0, 0, 0, 0];
  mj.ippatsu = [false, false, false, false];
  mj.furiten = [false, false, false, false];
  mj.kanCount = [0, 0, 0, 0];
  mj.diyizimo = true;
  mj.firstDiscards = [null, null, null, null];
  mj.claim = null;
  mj.roundResult = null;
  mj.lastDiscard = null;
  mj.phase = 'discard';
  for (const seat of SEATS) {
    const tiles: string[] = [];
    for (let i = 0; i < 13; i++) tiles.push(mj.wall.pop() as string);
    mj.hands[seat] = new Shoupai(tiles).toString();
  }
  mj.turn = mj.dealer;
  drawTile(mj, mj.dealer, false);
}

/** Automatic draw at turn start (rinshan after a kan). */
function drawTile(mj: MahjongState, seat: number, rinshan: boolean): void {
  const pai = rinshan ? (mj.wall.shift() as string) : (mj.wall.pop() as string);
  const sp = hand(mj, seat);
  sp.zimo(pai);
  saveHand(mj, seat, sp);
  mj.turn = seat;
  mj.drawnTile = pai;
  mj.drawnFromRinshan = rinshan;
  mj.phase = 'discard';
}

function flipKanDora(mj: MahjongState): void {
  if (!mj.pendingKanDora) return;
  mj.pendingKanDora = false;
  mj.doraIndicators.push(mj.wall[4]);
  mj.uraIndicators.push(mj.wall[9]);
}

// --- legal options ---------------------------------------------------

function legalDiscards(mj: MahjongState, seat: number): string[] {
  const list = Majiang.Game.get_dapai(RULE, hand(mj, seat)) ?? [];
  // get_dapai marks the drawn tile with '_'; the payload pai is plain.
  return [...new Set(list.map((p) => p.replace(/_$/, '')))];
}

function riichiDiscards(mj: MahjongState, seat: number): string[] {
  const rv = Majiang.Game.allow_lizhi(
    RULE, hand(mj, seat), null, wallCount(mj), mj.scores[seat],
  );
  if (!Array.isArray(rv)) return [];
  return [...new Set(rv.map((p) => p.replace(/_$/, '')))];
}

function kanCandidates(mj: MahjongState, seat: number): string[] {
  const total = mj.kanCount.reduce((a, b) => a + b, 0);
  return Majiang.Game.get_gang_mianzi(
    RULE, hand(mj, seat), null, wallCount(mj), total,
  ) ?? [];
}

function canTsumo(mj: MahjongState, seat: number): boolean {
  const sp = hand(mj, seat);
  const hupai = sp.lizhi || mj.drawnFromRinshan || wallCount(mj) === 0;
  return Majiang.Game.allow_hule(
    RULE, sp, null, mj.bakaze, relSeat(mj, seat), hupai,
  );
}

function canKyuushu(mj: MahjongState, seat: number): boolean {
  return mj.diyizimo
    && mj.rivers[seat].length === 0
    && Majiang.Game.allow_pingju(RULE, hand(mj, seat), true);
}

/** Options for the viewer, attached to delivered (masked) state. */
export function mahjongOptionsFor(
  state: GameState,
  mj: MahjongState,
  seat: number,
): MahjongOptions {
  if (state.status !== 'playing') return {};
  if (mj.phase === 'roundEnd') return { nextRound: true };
  if (mj.phase === 'claim') {
    const opts = mj.claim?.options[String(seat)];
    if (opts && opts.length > 0 && !mj.claim?.responses[String(seat)]) {
      return { claim: opts };
    }
    return {};
  }
  if (mj.turn !== seat) return {};
  return {
    discards: legalDiscards(mj, seat),
    riichiDiscards: riichiDiscards(mj, seat),
    tsumo: canTsumo(mj, seat),
    kan: kanCandidates(mj, seat),
    kyuushu: canKyuushu(mj, seat),
  };
}

// --- yaku hints (assist) ---------------------------------------------------
//
// "Yaku you could aim for" for the viewer's own hand, attached to
// delivered state next to myOptions. Distance is a heuristic pattern
// distance: roughly how many tiles must be exchanged for the hand to
// fit the yaku's shape (melds are fixed and can make a yaku
// impossible). It deliberately ignores set completion except for the
// shape yaku (chiitoitsu/kokushi use their real shanten; toitoi /
// sanankou / suuankou / sangen use triplet-slot deficits), and the
// panel shows the real shanten alongside. Only the viewer's hand is
// read — no hidden information from other seats or the wall.

interface ParsedMeld {
  suit: string;
  /** Normalized ranks (red five = 5). */
  ranks: number[];
  isSeq: boolean;
  isKan: boolean;
  /** Open meld (pon/chi/daiminkan/kakan); ankan is closed. */
  open: boolean;
}

function parseMelds(sp: ShoupaiT): ParsedMeld[] {
  return sp._fulou.map((m) => {
    const ranks = (m.match(/\d/g) ?? []).map((d) => (+d === 0 ? 5 : +d));
    const sorted = [...ranks].sort((a, b) => a - b);
    const isSeq = ranks.length === 3
      && sorted[1] === sorted[0] + 1 && sorted[2] === sorted[0] + 2;
    return {
      suit: m[0],
      ranks,
      isSeq,
      isKan: ranks.length === 4,
      open: /[-+=]/.test(m),
    };
  });
}

/** Tile type index 0-33 (m1-9, p1-9, s1-9, z1-7). */
function typeIdx(suit: string, rank: number): number {
  return suit === 'z' ? 27 + rank - 1 : 'mps'.indexOf(suit) * 9 + rank - 1;
}
function isYaochuType(t: number): boolean {
  return t >= 27 || t % 9 === 0 || t % 9 === 8;
}

/** Sum of deficits of the top counts against the needed slots. */
function slotDeficit(counts: number[], needs: number[]): number {
  const sorted = [...counts].sort((a, b) => b - a);
  let d = 0;
  needs.forEach((need, i) => { d += Math.max(0, need - (sorted[i] ?? 0)); });
  return d;
}

/** Ukeire types of a 13-tile hand: drawing one reduces shanten.
    Util.xiangting is the min of normal / chiitoitsu / kokushi, so
    all three shapes count. Remaining copies come from the public
    visible counts (own hand + rivers + melds + dora indicators). */
function ukeireTiles(
  sp: ShoupaiT,
  visible: Record<string, number>,
): { tiles: { pai: string; remaining: number }[]; total: number } {
  const shanten = Util.xiangting(sp);
  const tiles: { pai: string; remaining: number }[] = [];
  let total = 0;
  for (const t of ALL_TILES) {
    const clone = sp.clone();
    try {
      clone.zimo(t, false);
    } catch {
      continue; // already holding all four copies
    }
    if (Util.xiangting(clone) < shanten) {
      const remaining = Math.max(0, 4 - (visible[t] ?? 0));
      tiles.push({ pai: t, remaining });
      total += remaining;
    }
  }
  return { tiles, total };
}

// Ukeire is recomputed on every masked delivery (1s polling); the
// result only depends on the viewer's hand string and the visible
// counts, so cache on those. Bounded: cleared wholesale when full.
const ukeireCache = new Map<string, MahjongUkeire>();

// Needed-tiles per yaku hint (see mahjongYakuHints): same caching
// rationale as ukeire — keyed by hand string, winds, hint keys and
// visible counts, so 1s polling does not recompute exchanges.
const neededTilesCache = new Map<
  string, Record<string, { pai: string; remaining: number }[]>
>();

/**
 * Ukeire for the viewer's hand (Kotaro: 「なんの牌がいるか教えて
 * くれるようにして欲しい」). 13 tiles: tiles that advance shanten
 * (absent at tenpai — the waits row already shows them). 14 tiles:
 * every legal discard is tried and the ukeire of the best one(s)
 * (lowest shanten after discarding, then most remaining copies)
 * is reported with the recommended discard(s). Measured cost:
 * ~0.1-0.4ms for 13 tiles, ~1-2ms trying all discards at 14.
 */
function computeUkeire(
  mj: MahjongState,
  seat: number,
  sp: ShoupaiT,
  totalTiles: number,
  shanten: number,
): MahjongUkeire | undefined {
  if (totalTiles === 13 && shanten === 0) return undefined; // waits
  if (totalTiles !== 13 && totalTiles !== 14) return undefined;
  const visible = visibleCounts(mj, seat);
  const key = mj.hands[seat] + '|'
    + ALL_TILES.map((t) => visible[t] ?? 0).join(',');
  const cached = ukeireCache.get(key);
  if (cached) {
    return { ...cached, tiles: cached.tiles.map((t) => ({ ...t })) };
  }
  let result: MahjongUkeire | undefined;
  if (totalTiles === 13) {
    result = ukeireTiles(sp, visible);
  } else {
    let best: {
      shanten: number; total: number;
      tiles: { pai: string; remaining: number }[]; discards: string[];
    } | null = null;
    for (const pai of legalDiscards(mj, seat)) {
      const clone = sp.clone();
      clone.dapai(pai);
      const after = Util.xiangting(clone);
      const { tiles, total } = ukeireTiles(clone, visible);
      if (!best || after < best.shanten
        || (after === best.shanten && total > best.total)) {
        best = { shanten: after, total, tiles, discards: [pai] };
      } else if (after === best.shanten && total === best.total) {
        best.discards.push(pai);
      }
    }
    if (best) {
      result = { tiles: best.tiles, total: best.total, discards: best.discards };
    }
  }
  if (result) {
    if (ukeireCache.size >= 128) ukeireCache.clear();
    ukeireCache.set(key, result);
    return { ...result, tiles: result.tiles.map((t) => ({ ...t })) };
  }
  return undefined;
}

export function mahjongYakuHints(
  mj: MahjongState,
  seat: number,
): MahjongYakuHints {
  const sp = hand(mj, seat);
  const melds = parseMelds(sp);
  const menzen = sp.menqian;
  const open = melds.some((m) => m.open);
  const shanten = Util.xiangting(sp);

  // Concealed counts per type; meld tiles counted separately.
  const concealed = new Array(34).fill(0);
  let concealedTiles = 0;
  let redFives = 0;
  for (const s of ['m', 'p', 's', 'z']) {
    const b = sp._bingpai[s as 'm' | 'p' | 's' | 'z'];
    redFives += b[0];
    const max = s === 'z' ? 7 : 9;
    for (let n = 1; n <= max; n++) {
      concealed[typeIdx(s, n)] = b[n];
      concealedTiles += b[n];
    }
  }
  const meldCounts = new Array(34).fill(0);
  for (const m of melds) {
    for (const r of m.ranks) meldCounts[typeIdx(m.suit, r)]++;
    redFives += (sp._fulou[melds.indexOf(m)].match(/0/g) ?? []).length;
  }
  const all = concealed.map((c, i) => c + meldCounts[i]);
  const totalTiles = concealedTiles + melds.length * 3;

  const doraSet = doraTiles(mj);
  let dora = redFives;
  for (let t = 0; t < 34; t++) {
    const pai = t >= 27 ? 'z' + (t - 26) : 'mps'[Math.floor(t / 9)] + (t % 9 + 1);
    if (doraSet.has(pai)) dora += all[t];
  }

  const hints: MahjongYakuHint[] = [];
  const add = (
    key: string, name: string, han: number, distance: number,
    maxDistance = 3, note?: string, tileSel?: TileSel,
  ) => {
    if (distance <= maxDistance) {
      hints.push({
        key, name, han, distance,
        ...(note ? { note } : {}),
        ...(tileSel && tileSel.tileIndices.length > 0
          ? { tileIndices: tileSel.tileIndices } : {}),
        ...(tileSel && tileSel.meldIndices.length > 0
          ? { meldIndices: tileSel.meldIndices } : {}),
      });
    }
  };
  const countWhere = (counts: number[], pred: (t: number) => boolean) =>
    counts.reduce((sum, c, t) => sum + (pred(t) ? c : 0), 0);
  const meldHas = (pred: (m: ParsedMeld) => boolean) => melds.some(pred);
  const meldYaochu = meldHas((m) => m.ranks.some(
    (r) => m.suit === 'z' || r === 1 || r === 9));
  const kuisagari = (han: number) => (open ? han - 1 : han);

  // --- contributing-tile selection (tap a hint chip to highlight) ---
  // Kotaro: 「狙える役で表示されてるやつ押したらどの組み合わせか
  // 分かるようにしてくれん？」 Each hint carries the concealed-tile
  // indices (display order: parseHand concealed + drawn tile last,
  // which is exactly the hand-string token order) and meld indices
  // that form / feed the yaku pattern behind the distance number.
  interface TileSel { tileIndices: number[]; meldIndices: number[] }
  const concealedPai: string[] = [];
  const concealedTypes: number[] = [];
  {
    const seg = (mj.hands[seat].split(',')[0] ?? '').replace(/\*/g, '');
    const re = /([mpsz])(\d+)/g;
    let mm: RegExpExecArray | null;
    while ((mm = re.exec(seg)) !== null) {
      for (const d of mm[2]) {
        concealedPai.push(mm[1] + d);
        concealedTypes.push(typeIdx(mm[1], +d === 0 ? 5 : +d));
      }
    }
  }
  const sel = (tileIndices: number[], meldIndices: number[] = []): TileSel =>
    ({ tileIndices, meldIndices });
  const mergeSel = (...sels: TileSel[]): TileSel => sel(
    [...new Set(sels.flatMap((x) => x.tileIndices))].sort((a, b) => a - b),
    [...new Set(sels.flatMap((x) => x.meldIndices))].sort((a, b) => a - b),
  );
  const idxWhere = (pred: (t: number, i: number) => boolean): number[] =>
    concealedTypes.flatMap((t, i) => (pred(t, i) ? [i] : []));
  const idxTake = (needs: Map<number, number>): number[] => {
    const left = new Map(needs);
    const out: number[] = [];
    concealedTypes.forEach((t, i) => {
      const n = left.get(t) ?? 0;
      if (n > 0) { out.push(i); left.set(t, n - 1); }
    });
    return out;
  };
  const meldIdxWhere = (pred: (m: ParsedMeld) => boolean): number[] =>
    melds.flatMap((m, i) => (pred(m) ? [i] : []));
  const allMeldIdx = melds.map((_, i) => i);
  const meldSeqCounts = new Array(34).fill(0);
  for (const m of melds) {
    if (m.isSeq) for (const r of m.ranks) meldSeqCounts[typeIdx(m.suit, r)]++;
  }
  /** Pick the types filling triplet/pair slots (largest counts first)
      and select the concealed copies still needed for them. */
  const slotSel = (
    rankCounts: number[], needs: number[], meldOffset?: number[],
  ): TileSel => {
    const order = rankCounts
      .map((c, t) => [c, t] as const)
      .filter(([c]) => c > 0)
      .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const take = new Map<number, number>();
    needs.forEach((need, i) => {
      const e = order[i];
      if (!e) return;
      const n = Math.max(0, need - (meldOffset?.[e[1]] ?? 0));
      if (n > 0) take.set(e[1], n);
    });
    return sel(idxTake(take));
  };
  const yakuhaiTypeSet = new Set([
    typeIdx('z', mj.bakaze + 1), typeIdx('z', relSeat(mj, seat) + 1),
    typeIdx('z', 5), typeIdx('z', 6), typeIdx('z', 7),
  ]);
  /** Sequence tiles + a non-yakuhai pair: the pinfu skeleton. Tries
      each pair candidate and keeps the decomposition covering the
      most tiles. */
  const pinfuSel = (counts: number[] = concealed): TileSel => {
    const maxSeq = 4 - melds.length;
    const pairCands: (number | null)[] = [null];
    counts.forEach((c, t) => {
      if (c >= 2 && !yakuhaiTypeSet.has(t)) pairCands.push(t);
    });
    let best: Map<number, number> | null = null;
    let bestScore = -1;
    for (const pair of pairCands) {
      const c = [...counts];
      const needs = new Map<number, number>();
      let score = 0;
      if (pair !== null) { c[pair] -= 2; needs.set(pair, 2); score += 2; }
      let seqs = 0;
      for (let suit = 0; suit < 3 && seqs < maxSeq; suit++) {
        for (let r = 0; r < 7 && seqs < maxSeq; r++) {
          const base = suit * 9 + r;
          const k = Math.min(c[base], c[base + 1], c[base + 2], maxSeq - seqs);
          if (k <= 0) continue;
          for (let i = 0; i < 3; i++) {
            c[base + i] -= k;
            needs.set(base + i, (needs.get(base + i) ?? 0) + k);
          }
          seqs += k;
          score += 3 * k;
        }
      }
      if (score > bestScore) { bestScore = score; best = needs; }
    }
    return sel(
      best ? idxTake(best) : [],
      meldIdxWhere((m) => m.isSeq),
    );
  };
  const doubleSeqOf = (counts: number[]) => {
    const out: { suit: number; start: number; tiles: number }[] = [];
    for (let suit = 0; suit < 3; suit++) {
      for (let start = 0; start < 7; start++) {
        let tiles = 0;
        for (let i = 0; i < 3; i++) {
          tiles += Math.min(counts[suit * 9 + start + i], 2);
        }
        out.push({ suit, start, tiles });
      }
    }
    return out.sort((a, b) => b.tiles - a.tiles);
  };
  const doubleSeqSel = (
    d: { suit: number; start: number } | undefined,
  ): TileSel => {
    if (!d) return sel([]);
    const needs = new Map<number, number>();
    for (let i = 0; i < 3; i++) needs.set(d.suit * 9 + d.start + i, 2);
    return sel(idxTake(needs));
  };
  const iipeikouSel = (counts: number[] = concealed): TileSel =>
    doubleSeqSel(doubleSeqOf(counts)[0]);
  const ryanpeikouSel = (counts: number[] = concealed): TileSel => {
    const ds = doubleSeqOf(counts);
    const first = ds[0];
    const second = ds.find(
      (x) => x.suit !== first.suit || Math.abs(x.start - first.start) >= 3);
    return mergeSel(doubleSeqSel(first), doubleSeqSel(second));
  };
  const sanshokuSel = (allCounts: number[] = all): TileSel => {
    let best = -1;
    let bestStart = 0;
    for (let start = 0; start < 7; start++) {
      if (!melds.every((m) => !m.isSeq || m.ranks[0] === start + 1)) continue;
      let score = 0;
      for (let suit = 0; suit < 3; suit++) {
        for (let i = 0; i < 3; i++) {
          if (allCounts[suit * 9 + start + i] > 0) score++;
        }
      }
      if (score > best) { best = score; bestStart = start; }
    }
    const needs = new Map<number, number>();
    for (let suit = 0; suit < 3; suit++) {
      for (let i = 0; i < 3; i++) {
        const t = suit * 9 + bestStart + i;
        if (meldSeqCounts[t] === 0) needs.set(t, 1);
      }
    }
    return sel(
      idxTake(needs),
      meldIdxWhere((m) => m.isSeq && m.ranks[0] === bestStart + 1),
    );
  };
  const ikkitsuukanSel = (allCounts: number[] = all): TileSel => {
    let best = -1;
    let bestSuit = 0;
    for (let suit = 0; suit < 3; suit++) {
      let distinct = 0;
      for (let n = 0; n < 9; n++) if (allCounts[suit * 9 + n] > 0) distinct++;
      if (distinct > best) { best = distinct; bestSuit = suit; }
    }
    const needs = new Map<number, number>();
    for (let n = 0; n < 9; n++) {
      const t = bestSuit * 9 + n;
      if (meldSeqCounts[t] === 0) needs.set(t, 1);
    }
    return sel(
      idxTake(needs),
      meldIdxWhere((m) => m.isSeq && m.suit === 'mps'[bestSuit]),
    );
  };
  const suitSel = (suit: number, honors: boolean): TileSel => sel(
    idxWhere((t) => (t < 27 ? Math.floor(t / 9) === suit : honors)),
    meldIdxWhere((m) => m.suit === 'mps'[suit] || (honors && m.suit === 'z')),
  );
  const bestSuitOf = (allCounts: number[]): number => {
    let best = -1;
    let bestSuit = 0;
    for (let suit = 0; suit < 3; suit++) {
      let n = 0;
      for (let r = 0; r < 9; r++) n += allCounts[suit * 9 + r];
      if (n > best) { best = n; bestSuit = suit; }
    }
    return bestSuit;
  };
  const chiitoiSel = (counts: number[] = concealed): TileSel => {
    const needs = new Map<number, number>();
    counts.forEach((c, t) => { if (c >= 2) needs.set(t, 2); });
    return sel(idxTake(needs));
  };
  const kokushiSel = (): TileSel => {
    const needs = new Map<number, number>();
    for (let t = 0; t < 34; t++) if (isYaochuType(t)) needs.set(t, 2);
    return sel(idxTake(needs));
  };
  const ankouSel = (counts: number[], needs: number[]): TileSel => {
    const rankCounts = [...counts];
    for (const m of melds) {
      if (!m.open && m.isKan) rankCounts[typeIdx(m.suit, m.ranks[0])] = 3;
    }
    return mergeSel(
      slotSel(rankCounts, needs),
      sel([], meldIdxWhere((m) => !m.open && m.isKan)),
    );
  };
  const sangenSel = (counts: number[] = concealed): TileSel => {
    const rankCounts = new Array(34).fill(0);
    for (const rank of [5, 6, 7]) {
      const t = typeIdx('z', rank);
      const meldTrip = melds.some(
        (m) => m.suit === 'z' && !m.isSeq && m.ranks[0] === rank);
      rankCounts[t] = meldTrip ? 3 : counts[t];
    }
    return mergeSel(
      slotSel(rankCounts, [3, 3, 2], meldCounts),
      sel([], meldIdxWhere(
        (m) => m.suit === 'z' && !m.isSeq && m.ranks[0] >= 5)),
    );
  };
  const chantaSel = (junchan: boolean): TileSel => sel(
    idxWhere((t) => (junchan
      ? t < 27 && [0, 1, 2, 6, 7, 8].includes(t % 9)
      : !(t < 27 && t % 9 >= 3 && t % 9 <= 5))),
    meldIdxWhere((m) => {
      if (m.suit === 'z') return !junchan;
      if (m.isSeq) return m.ranks.includes(1) || m.ranks.includes(9);
      return m.ranks[0] === 1 || m.ranks[0] === 9;
    }),
  );
  /** Selection for a majiang-core yaku name (winning hand / waits).
      extraType is the wait tile added virtually: selections still
      only index real concealed tiles. Situational yaku (riichi,
      ippatsu, tsumo...) select the whole hand. */
  const selForYakuName = (name: string, extraType?: number): TileSel => {
    const counts = [...concealed];
    const allCounts = [...all];
    if (extraType !== undefined) {
      counts[extraType]++;
      allCounts[extraType]++;
    }
    const windRank = (ch: string) => '東南西北'.indexOf(ch) + 1;
    if (name === '断幺九') {
      return sel(idxWhere((t) => !isYaochuType(t)), allMeldIdx);
    }
    if (name === '平和') return pinfuSel(counts);
    if (name === '一盃口') return iipeikouSel(counts);
    if (name === '二盃口') return ryanpeikouSel(counts);
    if (name === '三色同順') return sanshokuSel(allCounts);
    if (name === '一気通貫') return ikkitsuukanSel(allCounts);
    if (name === '混全帯幺九') return chantaSel(false);
    if (name === '純全帯幺九') return chantaSel(true);
    if (name === '七対子') return chiitoiSel(counts);
    if (name === '対々和') {
      return mergeSel(
        slotSel(allCounts.map((c) => Math.min(c, 3)), [3, 3, 3, 2, 2], meldCounts),
        sel([], meldIdxWhere((m) => !m.isSeq)),
      );
    }
    if (name === '三暗刻') return ankouSel(counts, [3, 3, 2]);
    if (name.startsWith('四暗刻')) return ankouSel(counts, [3, 3, 3, 2]);
    if (name === '三色同刻') {
      let bestRank = 0;
      let bestScore = -1;
      for (let r = 0; r < 9; r++) {
        const score = [0, 1, 2].reduce(
          (sum, suit) => sum + Math.min(allCounts[suit * 9 + r], 3), 0);
        if (score > bestScore) { bestScore = score; bestRank = r; }
      }
      const needs = new Map<number, number>();
      for (let suit = 0; suit < 3; suit++) {
        const t = suit * 9 + bestRank;
        const n = Math.max(0, 3 - meldCounts[t]);
        if (n > 0) needs.set(t, n);
      }
      return sel(
        idxTake(needs),
        meldIdxWhere((m) => !m.isSeq && m.suit !== 'z'
          && m.ranks[0] === bestRank + 1),
      );
    }
    if (name === '混老頭') {
      return sel(idxWhere(isYaochuType), meldIdxWhere((m) => !m.isSeq));
    }
    if (name === '小三元' || name === '大三元') return sangenSel(counts);
    if (name === '混一色') return suitSel(bestSuitOf(allCounts), true);
    if (name === '清一色') return suitSel(bestSuitOf(allCounts), false);
    if (name.startsWith('国士無双')) return kokushiSel();
    if (name === '小四喜' || name === '大四喜') {
      return sel(
        idxWhere((t) => t >= 27 && t <= 30),
        meldIdxWhere((m) => m.suit === 'z' && m.ranks[0] <= 4),
      );
    }
    if (name === '字一色') return sel(idxWhere((t) => t >= 27), allMeldIdx);
    if (name === '緑一色') {
      const green = new Set([2, 3, 4, 6, 8].map((r) => typeIdx('s', r)));
      green.add(typeIdx('z', 6));
      return sel(
        idxWhere((t) => green.has(t)),
        meldIdxWhere((m) => (m.suit === 's'
          && m.ranks.every((r) => [2, 3, 4, 6, 8].includes(r)))
          || (m.suit === 'z' && m.ranks[0] === 6)),
      );
    }
    if (name === '清老頭') {
      return sel(
        idxWhere((t) => t < 27 && (t % 9 === 0 || t % 9 === 8)),
        allMeldIdx,
      );
    }
    if (name.includes('九蓮宝燈')) return suitSel(bestSuitOf(allCounts), false);
    if (name === '三槓子' || name === '四槓子') {
      return sel([], meldIdxWhere((m) => m.isKan));
    }
    if (name.startsWith('翻牌')) {
      const rank = { '白': 5, '發': 6, '中': 7 }[name.slice(-1)] ?? 5;
      const t = typeIdx('z', rank);
      return sel(
        idxTake(new Map([[t, 3]])),
        meldIdxWhere((m) => m.suit === 'z' && !m.isSeq && m.ranks[0] === rank),
      );
    }
    if (name.startsWith('場風') || name.startsWith('自風')) {
      const rank = windRank(name.slice(-1));
      const t = typeIdx('z', rank);
      return sel(
        idxTake(new Map([[t, 3]])),
        meldIdxWhere((m) => m.suit === 'z' && !m.isSeq && m.ranks[0] === rank),
      );
    }
    if (name === 'ドラ') {
      return sel(
        idxWhere((t, i) => doraSet.has(normPai(concealedPai[i]))),
        meldIdxWhere((m) => m.ranks.some((r) => doraSet.has(m.suit + r))),
      );
    }
    if (name === '赤ドラ') {
      return sel(
        idxWhere((t, i) => concealedPai[i][1] === '0'),
        melds.flatMap((m, i) => (sp._fulou[i].includes('0') ? [i] : [])),
      );
    }
    return sel(concealedTypes.map((_, i) => i), allMeldIdx);
  };

  // Winning shape already: report the actual yaku instead.
  if (shanten === -1) {
    const param = Util.hule_param({
      rule: RULE,
      zhuangfeng: mj.bakaze,
      menfeng: relSeat(mj, seat),
      lizhi: mj.riichi[seat],
      yifa: mj.ippatsu[seat],
      baopai: mj.doraIndicators,
      fubaopai: null,
      changbang: 0,
      lizhibang: 0,
    });
    const hule = Util.hule(sp, null, param);
    if (hule.defen > 0 && hule.hupai) {
      return {
        shanten,
        dora,
        hints: hule.hupai.map((h) => {
          const tileSel = selForYakuName(h.name);
          return {
            key: 'win',
            name: h.name,
            han: typeof h.fanshu === 'number' ? h.fanshu : 13,
            distance: 0,
            ...(tileSel.tileIndices.length > 0
              ? { tileIndices: tileSel.tileIndices } : {}),
            ...(tileSel.meldIndices.length > 0
              ? { meldIndices: tileSel.meldIndices } : {}),
          };
        }),
      };
    }
  }

  // Tanyao: exchange every terminal/honor in hand.
  if (!meldYaochu) {
    add('tanyao', '断么九', 1, countWhere(concealed, isYaochuType), 3,
      undefined, selForYakuName('断幺九'));
  }

  // Yakuhai: pon/kan meld is confirmed (0), a pair is one tile away.
  const windNames = ['東', '南', '西', '北'];
  const yakuhaiTypes: { rank: number; label: string; han: number }[] = [];
  const bakazeRank = mj.bakaze + 1;
  const jikazeRank = relSeat(mj, seat) + 1;
  if (bakazeRank === jikazeRank) {
    yakuhaiTypes.push({ rank: bakazeRank, label: windNames[mj.bakaze], han: 2 });
  } else {
    yakuhaiTypes.push({ rank: bakazeRank, label: windNames[mj.bakaze], han: 1 });
    yakuhaiTypes.push({ rank: jikazeRank, label: windNames[relSeat(mj, seat)], han: 1 });
  }
  yakuhaiTypes.push(
    { rank: 5, label: '白', han: 1 },
    { rank: 6, label: '發', han: 1 },
    { rank: 7, label: '中', han: 1 },
  );
  for (const y of yakuhaiTypes) {
    const t = typeIdx('z', y.rank);
    const meldTripIdx = melds.findIndex(
      (m) => m.suit === 'z' && !m.isSeq && m.ranks[0] === y.rank);
    const yakuhaiSel = sel(
      idxTake(new Map([[t, 3]])),
      meldTripIdx >= 0 ? [meldTripIdx] : [],
    );
    if (meldTripIdx >= 0) {
      add('yakuhai' + y.rank, `役牌（${y.label}）`, y.han, 0, 3,
        y.han === 2 ? '連風' : undefined, yakuhaiSel);
    } else if (concealed[t] >= 3) {
      add('yakuhai' + y.rank, `役牌（${y.label}）`, y.han, 0, 3,
        y.han === 2 ? '連風' : undefined, yakuhaiSel);
    } else if (concealed[t] === 2) {
      add('yakuhai' + y.rank, `役牌（${y.label}）`, y.han, 1, 3,
        y.han === 2 ? '連風' : undefined, yakuhaiSel);
    }
  }

  // Sequence-shape yaku (menzen): pinfu / iipeikou / ryanpeikou.
  if (menzen) {
    const trips = concealed.filter((c) => c >= 3).length;
    const pairs = concealed.filter((c) => c === 2).length;
    const honorTiles = countWhere(concealed, (t) => t >= 27);
    const yakuhaiPair = yakuhaiTypes.some(
      (y) => concealed[typeIdx('z', y.rank)] === 2);
    if (!meldHas((m) => m.isKan) && shanten <= 3) {
      const d = trips + Math.max(0, pairs - 1)
        + (yakuhaiPair ? 1 : 0) + Math.max(0, honorTiles - 2);
      add('pinfu', '平和', 1, d, 2, undefined, pinfuSel());
    }
    // Tiles already forming two identical sequences, per start.
    const doubleSeq: { suit: number; start: number; tiles: number }[] = [];
    for (let suit = 0; suit < 3; suit++) {
      for (let start = 0; start < 7; start++) {
        let tiles = 0;
        for (let i = 0; i < 3; i++) {
          tiles += Math.min(concealed[suit * 9 + start + i], 2);
        }
        doubleSeq.push({ suit, start, tiles });
      }
    }
    doubleSeq.sort((a, b) => b.tiles - a.tiles);
    if (shanten <= 4) {
      add('iipeikou', '一盃口', 1, 6 - (doubleSeq[0]?.tiles ?? 0), 2,
        undefined, doubleSeqSel(doubleSeq[0]));
    }
    if (melds.length === 0 && doubleSeq.length > 1) {
      const first = doubleSeq[0];
      const second = doubleSeq.find(
        (x) => x.suit !== first.suit || Math.abs(x.start - first.start) >= 3);
      if (second) {
        add('ryanpeikou', '二盃口', 3, 12 - first.tiles - second.tiles, 2,
          undefined, mergeSel(doubleSeqSel(first), doubleSeqSel(second)));
      }
    }
    if (melds.length === 0) {
      add('chiitoitsu', '七対子', 2, Util.xiangting_qidui(sp), 3,
        undefined, chiitoiSel());
      const kokushi = Util.xiangting_guoshi(sp);
      const distinctYaochu = concealed.filter(
        (c, t) => c > 0 && isYaochuType(t)).length;
      add('kokushi', '国士無双', 13, kokushi, distinctYaochu >= 9 ? 4 : 3,
        '役満', kokushiSel());
    }
  }

  // Sanshoku doujun: same sequence in all three suits.
  {
    let best = 0;
    for (let start = 0; start < 7; start++) {
      // An open sequence meld must be part of the pattern.
      const meldOk = melds.every(
        (m) => !m.isSeq || m.ranks[0] === start + 1);
      if (!meldOk) continue;
      let score = 0;
      for (let suit = 0; suit < 3; suit++) {
        for (let i = 0; i < 3; i++) {
          if (all[suit * 9 + start + i] > 0) score++;
        }
      }
      best = Math.max(best, score);
    }
    add('sanshoku', '三色同順', kuisagari(2), 9 - best, 3,
      undefined, sanshokuSel());
  }

  // Ikkitsuukan: 123456789 in one suit.
  {
    let best = 0;
    for (let suit = 0; suit < 3; suit++) {
      let distinct = 0;
      for (let n = 0; n < 9; n++) if (all[suit * 9 + n] > 0) distinct++;
      best = Math.max(best, distinct);
    }
    add('ikkitsuukan', '一気通貫', kuisagari(2), 9 - best, 3,
      undefined, ikkitsuukanSel());
  }

  // Chanta / junchan: every set touches a terminal (junchan: no honors).
  const middle46 = countWhere(
    concealed, (t) => t < 27 && t % 9 >= 3 && t % 9 <= 5);
  const seqMeldNoTerminal = meldHas(
    (m) => m.isSeq && !m.ranks.includes(1) && !m.ranks.includes(9));
  const middleMeldTrip = meldHas(
    (m) => !m.isSeq && m.suit !== 'z' && m.ranks[0] >= 2 && m.ranks[0] <= 8);
  const yaochuTiles = countWhere(all, isYaochuType);
  const terminalTiles = countWhere(
    all, (t) => t < 27 && (t % 9 === 0 || t % 9 === 8));
  let junchanD = Infinity;
  if (!seqMeldNoTerminal && !middleMeldTrip && !meldHas((m) => m.suit === 'z')) {
    junchanD = middle46 + countWhere(concealed, (t) => t >= 27);
    if (terminalTiles >= 6) {
      add('junchan', '純全帯么九', kuisagari(3), junchanD, 3,
        undefined, chantaSel(true));
    }
  }
  if (!seqMeldNoTerminal && !middleMeldTrip && yaochuTiles >= 7
    && middle46 < junchanD) {
    add('chanta', '混全帯么九', kuisagari(2), middle46, 3,
      undefined, chantaSel(false));
  }

  // Honitsu / chinitsu per suit (melds must fit the suit).
  {
    let honitsuD = Infinity;
    let chinitsuD = Infinity;
    let honitsuSuit = 0;
    let chinitsuSuit = 0;
    for (let suit = 0; suit < 3; suit++) {
      const suitChar = 'mps'[suit];
      if (!meldHas((m) => m.suit !== suitChar && m.suit !== 'z')) {
        const bad = countWhere(
          concealed, (t) => t < 27 && Math.floor(t / 9) !== suit);
        if (bad < honitsuD) { honitsuD = bad; honitsuSuit = suit; }
      }
      if (!meldHas((m) => m.suit !== suitChar)) {
        const bad = countWhere(
          concealed, (t) => t >= 27 || Math.floor(t / 9) !== suit);
        if (bad < chinitsuD) { chinitsuD = bad; chinitsuSuit = suit; }
      }
    }
    if (chinitsuD < honitsuD) {
      add('chinitsu', '清一色', kuisagari(6), chinitsuD, 3,
        undefined, suitSel(chinitsuSuit, false));
    } else {
      add('honitsu', '混一色', kuisagari(3), honitsuD, 3,
        undefined, suitSel(honitsuSuit, true));
      if (chinitsuD > honitsuD) {
        add('chinitsu', '清一色', kuisagari(6), chinitsuD, 3,
          undefined, suitSel(chinitsuSuit, false));
      }
    }
  }

  // Triplet-shape yaku via slot deficits.
  if (!meldHas((m) => m.isSeq)) {
    const counts = all.map((c) => Math.min(c, 3));
    add('toitoi', '対々和', 2, slotDeficit(counts, [3, 3, 3, 2, 2]), 3,
      undefined, mergeSel(
        slotSel(counts, [3, 3, 3, 2, 2], meldCounts),
        sel([], meldIdxWhere((m) => !m.isSeq)),
      ));
  }
  {
    // Concealed triplets/pairs; ankan counts as a concealed triplet.
    const counts = [...concealed];
    for (const m of melds) {
      if (!m.open && m.isKan) counts[typeIdx(m.suit, m.ranks[0])] = 3;
    }
    const trips = counts.filter((c) => c >= 3).length;
    if (trips >= 1) {
      add('sanankou', '三暗刻', 2, slotDeficit(counts, [3, 3, 2]), 2,
        undefined, ankouSel(concealed, [3, 3, 2]));
    }
    if (menzen && trips >= 2) {
      add('suuankou', '四暗刻', 13, slotDeficit(counts, [3, 3, 3, 2]), 3,
        '役満', ankouSel(concealed, [3, 3, 3, 2]));
    }
  }

  // Sangen: dragon triplet slots (meld triplet counts as 3).
  {
    const dragonCounts = [5, 6, 7].map((rank) => {
      const t = typeIdx('z', rank);
      const meldTrip = melds.some(
        (m) => m.suit === 'z' && !m.isSeq && m.ranks[0] === rank);
      return meldTrip ? 3 : concealed[t];
    });
    const dragonTiles = dragonCounts.reduce((a, b) => a + b, 0);
    if (dragonTiles >= 4) {
      const d = slotDeficit(dragonCounts, [3, 3, 2]);
      add('daisangen', '大三元', 13, d, 3, '役満', sangenSel());
      add('shousangen', '小三元', 2, d, 3, undefined, sangenSel());
    }
  }

  // All-terminal/honor shapes.
  if (!meldHas((m) => m.isSeq || (m.suit !== 'z' && m.ranks[0] >= 2 && m.ranks[0] <= 8))) {
    add('honroutou', '混老頭', 2,
      countWhere(concealed, (t) => t < 27 && t % 9 >= 1 && t % 9 <= 7), 3,
      undefined, sel(idxWhere(isYaochuType), meldIdxWhere((m) => !m.isSeq)));
  }
  if (!meldHas((m) => m.suit !== 'z')) {
    add('tsuuiisou', '字一色', 13,
      countWhere(concealed, (t) => t < 27), 3, '役満',
      sel(idxWhere((t) => t >= 27), allMeldIdx));
  }
  if (!meldHas((m) => m.suit === 'z' || m.isSeq
    || (m.ranks[0] !== 1 && m.ranks[0] !== 9))) {
    add('chinroutou', '清老頭', 13,
      countWhere(concealed, (t) => !isYaochuType(t) || t >= 27), 3, '役満',
      sel(idxWhere((t) => t < 27 && (t % 9 === 0 || t % 9 === 8)), allMeldIdx));
  }

  hints.sort((a, b) => a.distance - b.distance || b.han - a.han);

  // --- needed tiles per hint (tap a chip: what is still missing) ---
  // Kotaro: 「浮くのはいいねんけどあとどれがいるかとかわかるように
  // して欲しい」 A tile type is "needed" for a yaku when exchanging
  // some tile in hand for it shrinks that yaku's pattern distance
  // (the same heuristic behind the あとn枚 number). Exchange, not a
  // plain draw: drawing a manzu does not by itself lower honitsu's
  // count of off-suit tiles, but swapping a pinzu for it does.
  // A 14-tile hand is normalised to 13 by removing the drawn tile
  // (tsumogiri basis), so the answer reads as "after discarding,
  // drawing one of these (and cutting a non-fitting tile) advances
  // this yaku". Distance-0 hints get no needed tiles.
  const topHints = hints.slice(0, 6);
  {
    const baseC = [...concealed];
    const baseA = [...all];
    if (totalTiles === 14 && sp._zimo && sp._zimo.length === 2) {
      const zt = typeIdx(sp._zimo[0], +sp._zimo[1] === 0 ? 5 : +sp._zimo[1]);
      if (baseC[zt] > 0) { baseC[zt]--; baseA[zt]--; }
    }
    // Pattern distance of one yaku key for arbitrary counts; mirrors
    // the formulas that produced the hints above (melds are fixed).
    const distanceOf = (key: string, c: number[], a: number[]): number => {
      if (key === 'tanyao') return countWhere(c, isYaochuType);
      if (key.startsWith('yakuhai')) {
        const rank = +key.slice('yakuhai'.length);
        const meldTrip = melds.some(
          (m) => m.suit === 'z' && !m.isSeq && m.ranks[0] === rank);
        return meldTrip ? 0 : Math.max(0, 3 - c[typeIdx('z', rank)]);
      }
      if (key === 'pinfu') {
        const trips = c.filter((n) => n >= 3).length;
        const pairs = c.filter((n) => n === 2).length;
        const honorTiles = countWhere(c, (t) => t >= 27);
        const yakuhaiPair = yakuhaiTypes.some(
          (y) => c[typeIdx('z', y.rank)] === 2);
        return trips + Math.max(0, pairs - 1)
          + (yakuhaiPair ? 1 : 0) + Math.max(0, honorTiles - 2);
      }
      if (key === 'iipeikou' || key === 'ryanpeikou') {
        const ds = doubleSeqOf(c);
        if (key === 'iipeikou') return 6 - (ds[0]?.tiles ?? 0);
        const first = ds[0];
        const second = ds.find(
          (x) => x.suit !== first.suit
            || Math.abs(x.start - first.start) >= 3);
        return 12 - first.tiles - (second?.tiles ?? 0);
      }
      if (key === 'chiitoitsu') {
        // majiang-core xiangting_qidui, on counts.
        let duizi = 0;
        let guli = 0;
        c.forEach((n) => {
          if (n >= 2) duizi++;
          else if (n === 1) guli++;
        });
        if (duizi > 7) duizi = 7;
        if (duizi + guli > 7) guli = 7 - duizi;
        return 13 - duizi * 2 - guli;
      }
      if (key === 'kokushi') {
        // majiang-core xiangting_guoshi, on counts.
        let kinds = 0;
        let pair = false;
        c.forEach((n, t) => {
          if (!isYaochuType(t)) return;
          if (n >= 1) kinds++;
          if (n >= 2) pair = true;
        });
        return pair ? 12 - kinds : 13 - kinds;
      }
      if (key === 'sanshoku') {
        let best = 0;
        for (let start = 0; start < 7; start++) {
          if (!melds.every((m) => !m.isSeq || m.ranks[0] === start + 1)) {
            continue;
          }
          let score = 0;
          for (let suit = 0; suit < 3; suit++) {
            for (let i = 0; i < 3; i++) {
              if (a[suit * 9 + start + i] > 0) score++;
            }
          }
          best = Math.max(best, score);
        }
        return 9 - best;
      }
      if (key === 'ikkitsuukan') {
        let best = 0;
        for (let suit = 0; suit < 3; suit++) {
          let distinct = 0;
          for (let n = 0; n < 9; n++) if (a[suit * 9 + n] > 0) distinct++;
          best = Math.max(best, distinct);
        }
        return 9 - best;
      }
      if (key === 'chanta' || key === 'junchan') {
        const middle = countWhere(
          c, (t) => t < 27 && t % 9 >= 3 && t % 9 <= 5);
        return key === 'chanta'
          ? middle
          : middle + countWhere(c, (t) => t >= 27);
      }
      if (key === 'honitsu' || key === 'chinitsu') {
        let best = Infinity;
        for (let suit = 0; suit < 3; suit++) {
          const suitChar = 'mps'[suit];
          const meldOk = key === 'honitsu'
            ? !meldHas((m) => m.suit !== suitChar && m.suit !== 'z')
            : !meldHas((m) => m.suit !== suitChar);
          if (!meldOk) continue;
          const bad = key === 'honitsu'
            ? countWhere(c, (t) => t < 27 && Math.floor(t / 9) !== suit)
            : countWhere(c, (t) => t >= 27 || Math.floor(t / 9) !== suit);
          best = Math.min(best, bad);
        }
        return best;
      }
      if (key === 'toitoi') {
        return slotDeficit(a.map((n) => Math.min(n, 3)), [3, 3, 3, 2, 2]);
      }
      if (key === 'sanankou' || key === 'suuankou') {
        const counts = [...c];
        for (const m of melds) {
          if (!m.open && m.isKan) counts[typeIdx(m.suit, m.ranks[0])] = 3;
        }
        return slotDeficit(counts, key === 'sanankou' ? [3, 3, 2] : [3, 3, 3, 2]);
      }
      if (key === 'shousangen' || key === 'daisangen') {
        const dragonCounts = [5, 6, 7].map((rank) => {
          const meldTrip = melds.some(
            (m) => m.suit === 'z' && !m.isSeq && m.ranks[0] === rank);
          return meldTrip ? 3 : c[typeIdx('z', rank)];
        });
        return slotDeficit(dragonCounts, [3, 3, 2]);
      }
      if (key === 'honroutou') {
        return countWhere(c, (t) => t < 27 && t % 9 >= 1 && t % 9 <= 7);
      }
      if (key === 'tsuuiisou') return countWhere(c, (t) => t < 27);
      if (key === 'chinroutou') {
        return countWhere(c, (t) => !isYaochuType(t) || t >= 27);
      }
      return Infinity;
    };

    const visible = visibleCounts(mj, seat);
    const cacheKey = mj.hands[seat] + '|' + mj.bakaze + '|' + relSeat(mj, seat)
      + '|' + topHints.map((h) => h.key).join(',')
      + '|' + ALL_TILES.map((t) => visible[t] ?? 0).join(',');
    let neededByKey = neededTilesCache.get(cacheKey);
    if (!neededByKey) {
      neededByKey = {};
      const targets = topHints.filter((h) => h.distance > 0);
      if (targets.length > 0) {
        const baseDist = new Map(
          targets.map((h) => [h.key, distanceOf(h.key, baseC, baseA)]));
        const found = new Map<string, Set<number>>(
          targets.map((h) => [h.key, new Set<number>()]));
        const discardTypes = baseC.flatMap((n, t) => (n > 0 ? [t] : []));
        for (let cand = 0; cand < 34; cand++) {
          if (baseA[cand] >= 4) continue; // all copies already in hand
          // Skip candidates that cannot help any target even before
          // choosing the discard: evaluated per discard below.
          for (const disc of discardTypes) {
            if (disc === cand) continue;
            const c2 = [...baseC];
            const a2 = [...baseA];
            c2[disc]--; c2[cand]++;
            a2[disc]--; a2[cand]++;
            for (const h of targets) {
              if (found.get(h.key)!.has(cand)) continue;
              if (distanceOf(h.key, c2, a2) < baseDist.get(h.key)!) {
                found.get(h.key)!.add(cand);
              }
            }
          }
        }
        for (const h of targets) {
          neededByKey[h.key] = [...found.get(h.key)!]
            .sort((x, y) => x - y)
            .map((t) => ({
              pai: ALL_TILES[t],
              remaining: Math.max(0, 4 - (visible[ALL_TILES[t]] ?? 0)),
            }));
        }
      }
      if (neededTilesCache.size >= 128) neededTilesCache.clear();
      neededTilesCache.set(cacheKey, neededByKey);
    }
    for (const h of topHints) {
      const needed = neededByKey[h.key];
      if (h.distance > 0 && needed && needed.length > 0) {
        h.neededTiles = needed.map((t) => ({ ...t }));
      }
    }

    // --- target combination per hint (what exactly is missing) ---
    // Kotaro: 「どれが足りてないのか具体的に分かるようにして」
    // Each hint also carries its goal shape as groups of slots:
    // have=true slots are already in hand/melds, have=false slots
    // are ghost tiles showing the missing piece in place (with
    // remaining copies). Pattern yaku (sanshoku, yakuhai, chiitoi…)
    // have an exact goal; category yaku (honitsu, tanyao…) show the
    // fitting tiles already held plus one concrete example fill for
    // the missing slots, chosen from neededTiles (types already in
    // hand first, then most remaining copies).
    const remainingOf = (t: number) =>
      Math.max(0, 4 - (visible[ALL_TILES[t]] ?? 0));
    const tSlot = (t: number, have: boolean): MahjongTargetSlot => ({
      pai: ALL_TILES[t],
      have,
      ...(!have ? { remaining: remainingOf(t) } : {}),
    });
    const allocator = (counts: number[]) => {
      const left = [...counts];
      return (t: number) => {
        if (left[t] > 0) { left[t]--; return true; }
        return false;
      };
    };
    const groupOf = (
      types: number[], take: (t: number) => boolean,
    ): MahjongTargetGroup => ({ tiles: types.map((t) => tSlot(t, take(t))) });
    const seqTypes = (suit: number, start: number) =>
      [0, 1, 2].map((i) => suit * 9 + start + i);
    const repeatGroup = (
      t: number, need: number, take: (t: number) => boolean,
    ): MahjongTargetGroup => groupOf(new Array(need).fill(t), take);
    /** Triplet/pair slot groups: largest counts fill the biggest
        slots first (same ordering as slotSel / slotDeficit). Slots
        with no existing type become ghost groups of a fallback type
        (a needed tile if possible, else most remaining copies). */
    const slotGroups = (
      rankCounts: number[], needs: number[], haveCounts: number[],
      fallbackTypes: number[],
    ): MahjongTargetGroup[] => {
      const order = rankCounts
        .map((c, t) => [c, t] as const)
        .filter(([c]) => c > 0)
        .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const take = allocator(haveCounts);
      const used = new Set(order.map(([, t]) => t));
      return needs.map((need, i) => {
        const e = order[i];
        if (e) return repeatGroup(e[1], need, take);
        const cand = [...fallbackTypes]
          .filter((t) => !used.has(t))
          .sort((a, b) => remainingOf(b) - remainingOf(a) || a - b)[0]
          ?? ALL_TILES.map((_, t) => t)
            .filter((t) => !used.has(t))
            .sort((a, b) => remainingOf(b) - remainingOf(a) || a - b)[0];
        used.add(cand);
        return repeatGroup(cand, need, () => false);
      });
    };
    const neededTypesOf = (h: MahjongYakuHint): number[] =>
      (h.neededTiles ?? []).map((u) => ALL_TILES.indexOf(u.pai));
    /** Category yaku: fitting tiles held (grouped by suit, melds as
        their own groups) + example ghost fill for the distance. */
    const categoryGroups = (h: MahjongYakuHint): MahjongTargetGroup[] => {
      const groups: MahjongTargetGroup[] = [];
      const bySuit = new Map<number, number[]>();
      for (const i of h.tileIndices ?? []) {
        const t = concealedTypes[i];
        const suit = t >= 27 ? 3 : Math.floor(t / 9);
        bySuit.set(suit, [...(bySuit.get(suit) ?? []), t]);
      }
      for (const suit of [...bySuit.keys()].sort((a, b) => a - b)) {
        const types = bySuit.get(suit)!.sort((a, b) => a - b);
        groups.push({ tiles: types.map((t) => tSlot(t, true)) });
      }
      for (const mi of h.meldIndices ?? []) {
        const m = melds[mi];
        groups.push({
          tiles: m.ranks.map((r) => tSlot(typeIdx(m.suit, r), true)),
        });
      }
      if (h.distance > 0) {
        const heldTypes = new Set(
          (h.tileIndices ?? []).map((i) => concealedTypes[i]));
        const cands = [...(h.neededTiles ?? [])].sort((a, b) =>
          Number(heldTypes.has(ALL_TILES.indexOf(b.pai)))
            - Number(heldTypes.has(ALL_TILES.indexOf(a.pai)))
          || b.remaining - a.remaining
          || a.pai.localeCompare(b.pai));
        const ghosts: MahjongTargetSlot[] = [];
        const assigned = new Map<string, number>();
        for (let n = 0; n < h.distance && cands.length > 0; n++) {
          const pick = cands.find(
            (u) => (assigned.get(u.pai) ?? 0) < u.remaining) ?? cands[0];
          assigned.set(pick.pai, (assigned.get(pick.pai) ?? 0) + 1);
          ghosts.push({
            pai: pick.pai, have: false, remaining: pick.remaining,
          });
        }
        if (ghosts.length > 0) groups.push({ tiles: ghosts });
      }
      return groups;
    };
    const pinfuGroups = (h: MahjongYakuHint): MahjongTargetGroup[] => {
      const maxSeq = 4 - melds.length;
      const pairCands: (number | null)[] = [null];
      concealed.forEach((c, t) => {
        if (c >= 2 && !yakuhaiTypeSet.has(t)) pairCands.push(t);
      });
      let best: { pair: number | null; starts: [number, number][] } | null = null;
      let bestScore = -1;
      for (const pair of pairCands) {
        const c = [...concealed];
        let score = 0;
        if (pair !== null) { c[pair] -= 2; score += 2; }
        const starts: [number, number][] = [];
        for (let suit = 0; suit < 3 && starts.length < maxSeq; suit++) {
          for (let r = 0; r < 7 && starts.length < maxSeq; r++) {
            const base = suit * 9 + r;
            const k = Math.min(
              c[base], c[base + 1], c[base + 2], maxSeq - starts.length);
            for (let j = 0; j < k; j++) {
              for (let i = 0; i < 3; i++) c[base + i]--;
              starts.push([suit, r]);
              score += 3;
            }
          }
        }
        if (score > bestScore) { bestScore = score; best = { pair, starts }; }
      }
      const left = [...concealed];
      const take = (t: number) => {
        if (left[t] > 0) { left[t]--; return true; }
        return false;
      };
      const groups: MahjongTargetGroup[] = [];
      if (best?.pair !== null && best?.pair !== undefined) {
        groups.push(repeatGroup(best.pair, 2, take));
      } else {
        const single = concealed
          .map((c, t) => [c, t] as const)
          .filter(([c, t]) => c === 1 && !yakuhaiTypeSet.has(t))
          .sort((a, b) => remainingOf(b[1]) - remainingOf(a[1]))[0];
        if (single) {
          groups.push(repeatGroup(single[1], 2, take));
        } else {
          const cand = neededTypesOf(h)
            .filter((t) => !yakuhaiTypeSet.has(t))
            .sort((a, b) => remainingOf(b) - remainingOf(a))[0] ?? typeIdx('m', 2);
          groups.push(repeatGroup(cand, 2, () => false));
        }
      }
      const starts = [...(best?.starts ?? [])];
      for (const [suit, start] of starts) {
        groups.push(groupOf(seqTypes(suit, start), take));
      }
      while (starts.length < maxSeq) {
        let bestStart: [number, number] = [0, 0];
        let bestCover = -1;
        for (let suit = 0; suit < 3; suit++) {
          for (let r = 0; r < 7; r++) {
            const cover = seqTypes(suit, r)
              .filter((t) => left[t] > 0).length;
            if (cover > bestCover) { bestCover = cover; bestStart = [suit, r]; }
          }
        }
        starts.push(bestStart);
        groups.push(groupOf(seqTypes(bestStart[0], bestStart[1]), take));
      }
      return groups;
    };
    const targetGroupsFor = (
      h: MahjongYakuHint,
    ): MahjongTargetGroup[] | undefined => {
      const key = h.key;
      if (key.startsWith('yakuhai')) {
        const t = typeIdx('z', +key.slice('yakuhai'.length));
        return [repeatGroup(t, 3, allocator(all))];
      }
      if (key === 'sanshoku') {
        let best = -1;
        let bestStart = 0;
        for (let start = 0; start < 7; start++) {
          if (!melds.every((m) => !m.isSeq || m.ranks[0] === start + 1)) {
            continue;
          }
          let score = 0;
          for (let suit = 0; suit < 3; suit++) {
            for (const t of seqTypes(suit, start)) if (all[t] > 0) score++;
          }
          if (score > best) { best = score; bestStart = start; }
        }
        const take = allocator(all);
        return [0, 1, 2].map((suit) => groupOf(seqTypes(suit, bestStart), take));
      }
      if (key === 'ikkitsuukan') {
        let best = -1;
        let bestSuit = 0;
        for (let suit = 0; suit < 3; suit++) {
          let distinct = 0;
          for (let n = 0; n < 9; n++) if (all[suit * 9 + n] > 0) distinct++;
          if (distinct > best) { best = distinct; bestSuit = suit; }
        }
        const take = allocator(all);
        return [0, 3, 6].map((start) => groupOf(seqTypes(bestSuit, start), take));
      }
      if (key === 'iipeikou' || key === 'ryanpeikou') {
        const ds = doubleSeqOf(concealed);
        const take = allocator(concealed);
        const groups = [
          groupOf(seqTypes(ds[0].suit, ds[0].start), take),
          groupOf(seqTypes(ds[0].suit, ds[0].start), take),
        ];
        if (key === 'ryanpeikou') {
          const second = ds.find(
            (x) => x.suit !== ds[0].suit
              || Math.abs(x.start - ds[0].start) >= 3) ?? ds[1] ?? ds[0];
          groups.push(groupOf(seqTypes(second.suit, second.start), take));
          groups.push(groupOf(seqTypes(second.suit, second.start), take));
        }
        return groups;
      }
      if (key === 'chiitoitsu') {
        const types = baseC
          .map((c, t) => [c, t] as const)
          .filter(([c]) => c > 0)
          .sort((a, b) => b[0] - a[0] || a[1] - b[1])
          .slice(0, 7)
          .map(([, t]) => t);
        const take = allocator(baseC);
        const groups = types.map((t) => repeatGroup(t, 2, take));
        const used = new Set(types);
        while (groups.length < 7) {
          const cand = neededTypesOf(h)
            .filter((t) => !used.has(t))
            .sort((a, b) => remainingOf(b) - remainingOf(a) || a - b)[0]
            ?? ALL_TILES.map((_, t) => t)
              .filter((t) => !used.has(t))
              .sort((a, b) => remainingOf(b) - remainingOf(a) || a - b)[0];
          used.add(cand);
          groups.push(repeatGroup(cand, 2, () => false));
        }
        return groups;
      }
      if (key === 'kokushi') {
        const types = ALL_TILES.map((_, t) => t).filter(isYaochuType);
        const pairType = types
          .filter((t) => baseC[t] >= 2)
          .sort((a, b) => baseC[b] - baseC[a] || a - b)[0]
          ?? types
            .filter((t) => baseC[t] >= 1)
            .sort((a, b) => remainingOf(b) - remainingOf(a) || a - b)[0]
          ?? types[0];
        return types.map((t) => ({
          tiles: [
            tSlot(t, baseC[t] >= 1),
            ...(t === pairType ? [tSlot(t, baseC[t] >= 2)] : []),
          ],
        }));
      }
      if (key === 'toitoi') {
        return slotGroups(
          all.map((c) => Math.min(c, 3)), [3, 3, 3, 2, 2], all,
          neededTypesOf(h));
      }
      if (key === 'sanankou' || key === 'suuankou') {
        const rankCounts = [...concealed];
        const haveCounts = [...concealed];
        for (const m of melds) {
          if (!m.open && m.isKan) {
            const t = typeIdx(m.suit, m.ranks[0]);
            rankCounts[t] = 3;
            haveCounts[t] += 3;
          }
        }
        return slotGroups(
          rankCounts, key === 'sanankou' ? [3, 3, 2] : [3, 3, 3, 2],
          haveCounts, neededTypesOf(h));
      }
      if (key === 'shousangen' || key === 'daisangen') {
        const dragons = [5, 6, 7].map((rank) => {
          const t = typeIdx('z', rank);
          const meldTrip = melds.some(
            (m) => m.suit === 'z' && !m.isSeq && m.ranks[0] === rank);
          return { t, count: meldTrip ? 3 : concealed[t] };
        }).sort((a, b) => b.count - a.count || a.t - b.t);
        const needs = key === 'daisangen' ? [3, 3, 3] : [3, 3, 2];
        const take = allocator(all);
        return dragons.map((d, i) => repeatGroup(d.t, needs[i], take));
      }
      if (key === 'pinfu') return pinfuGroups(h);
      if ([
        'tanyao', 'chanta', 'junchan', 'honitsu', 'chinitsu',
        'honroutou', 'tsuuiisou', 'chinroutou',
      ].includes(key)) {
        return categoryGroups(h);
      }
      return undefined;
    };
    for (const h of topHints) {
      const groups = targetGroupsFor(h);
      if (groups && groups.length > 0) h.targetGroups = groups;
    }
  }


  // Tenpai: waits with the yaku a ron on each would carry.
  let waits: MahjongWaitHint[] | undefined;
  if (totalTiles === 13 && shanten === 0) {
    waits = Util.tingpai(sp).map((pai) => {
      const param = Util.hule_param({
        rule: RULE,
        zhuangfeng: mj.bakaze,
        menfeng: relSeat(mj, seat),
        lizhi: mj.riichi[seat],
        yifa: mj.ippatsu[seat],
        baopai: mj.doraIndicators,
        fubaopai: null,
        changbang: 0,
        lizhibang: 0,
      });
      const hule = Util.hule(sp, pai + '-', param);
      const yaku = (hule.hupai ?? []).map(
        (h) => ({ name: h.name, han: h.fanshu }));
      // Tiles forming those yaku together with the wait tile, so
      // tapping a wait chip highlights the combination.
      const waitType = typeIdx(pai[0], +pai[1] === 0 ? 5 : +pai[1]);
      const tileSel = yaku.length > 0
        ? mergeSel(...yaku.map((y) => selForYakuName(y.name, waitType)))
        : sel([]);
      return {
        pai,
        yaku,
        ...(hule.fanshu ? { han: hule.fanshu } : {}),
        ...(hule.damanguan ? { yakuman: hule.damanguan } : {}),
        ...(tileSel.tileIndices.length > 0
          ? { tileIndices: tileSel.tileIndices } : {}),
        ...(tileSel.meldIndices.length > 0
          ? { meldIndices: tileSel.meldIndices } : {}),
      };
    });
  }

  const ukeire = computeUkeire(mj, seat, sp, totalTiles, shanten);
  return {
    shanten,
    dora,
    ...(waits ? { waits } : {}),
    ...(ukeire ? { ukeire } : {}),
    ...(mj.furiten[seat] ? { furiten: true } : {}),
    hints: topHints,
  };
}

// --- claim computation -------------------------------------------------

/**
 * Claim options for the three other seats after a discard (or a
 * kakan, ron only). Ron requires a winning shape with a yaku and no
 * furiten, so a ron option can never be a chombo.
 */
function computeClaimOptions(
  mj: MahjongState,
  kind: 'discard' | 'kakan',
  fromSeat: number,
  pai: string,
): Record<string, MahjongClaimOption[]> {
  const options: Record<string, MahjongClaimOption[]> = {};
  const totalKan = mj.kanCount.reduce((a, b) => a + b, 0);
  for (let i = 1; i < 4; i++) {
    const seat = (fromSeat + i) % 4;
    const sp = hand(mj, seat);
    const opts: MahjongClaimOption[] = [];
    const p = pai + dirChar(fromSeat, seat);
    const hupai = sp.lizhi || kind === 'kakan' || wallCount(mj) === 0;
    if (Majiang.Game.allow_hule(
      RULE, sp, p, mj.bakaze, relSeat(mj, seat), hupai, !mj.furiten[seat],
    )) {
      opts.push({ action: 'ron' });
    }
    if (kind === 'discard' && wallCount(mj) > 0) {
      const kan = Majiang.Game.get_gang_mianzi(
        RULE, sp, p, wallCount(mj), totalKan,
      );
      if (kan && kan.length > 0) opts.push({ action: 'kan', mianzi: kan });
      const pon = Majiang.Game.get_peng_mianzi(RULE, sp, p, wallCount(mj));
      if (pon && pon.length > 0) opts.push({ action: 'pon', mianzi: pon });
      if (i === 1) {
        const chi = Majiang.Game.get_chi_mianzi(RULE, sp, p, wallCount(mj));
        if (chi && chi.length > 0) opts.push({ action: 'chi', mianzi: chi });
      }
    }
    if (opts.length > 0) options[String(seat)] = opts;
  }
  return options;
}

/** True when seat's hand + pai is a winning shape (yaku or not). */
function isWinningShape(mj: MahjongState, seat: number, pai: string): boolean {
  const sp = hand(mj, seat);
  sp.zimo(pai, false);
  return Util.xiangting(sp) === -1;
}

// --- settlement --------------------------------------------------------

interface NextRoundInfo {
  bakaze: number;
  kyoku: number;
  dealer: number;
  honba: number;
  riichiSticks: number;
  hanchanOver: boolean;
}

/**
 * Round progression + hanchan-end judgement, mirroring Game.last():
 * tobi ends immediately; past the last round, someone at 30000+ ends
 * it, otherwise sudden-death extension (west, then north, cap at
 * round index 15); all-last dealer renchan on top with 30000+ stops.
 * scoresAfter must already include this round's payments (but not
 * the final riichi-stick award to first place).
 */
function progression(
  mj: MahjongState,
  dealerRenchan: boolean,
  abortive: boolean,
  scoresAfter: number[],
): NextRoundInfo {
  let { bakaze, kyoku, dealer } = mj;
  if (!dealerRenchan) {
    kyoku++;
    if (kyoku > 4) { kyoku = 1; bakaze++; }
    dealer = (dealer + 1) % 4;
  }
  const honba = dealerRenchan || abortive || mj.roundResult?.type === 'ryuukyoku'
    ? mj.honba + 1
    : 0;
  const riichiSticks = mj.roundResult
    && (mj.roundResult.type === 'tsumo' || mj.roundResult.type === 'ron')
    ? 0
    : mj.riichiSticks;

  let top = -1;
  let tobi = false;
  for (let i = 0; i < 4; i++) {
    const seat = (mj.initialDealer + i) % 4;
    if (scoresAfter[seat] < 0) tobi = true;
    if (scoresAfter[seat] >= 30000
      && (top < 0 || scoresAfter[seat] > scoresAfter[top])) top = seat;
  }
  const nextIndex = bakaze * 4 + (kyoku - 1);
  let over = false;
  if (tobi) over = true;
  else if (nextIndex > 15) over = true;
  else if (nextIndex > 11) over = true; // west 4 finished
  else if (nextIndex > mj.maxRoundIndex) {
    if (top >= 0) over = true;
    // else sudden-death extension: maxRoundIndex stays, so the next
    // round end re-checks for a 30000+ player.
  } else if (nextIndex === mj.maxRoundIndex) {
    if (top === mj.dealer && dealerRenchan && !abortive) over = true;
  }
  return { bakaze, kyoku, dealer, honba, riichiSticks, hanchanOver: over };
}

function endRound(
  mj: MahjongState,
  result: MahjongRoundResult,
  dealerRenchan: boolean,
  abortive: boolean,
): void {
  for (const seat of SEATS) mj.scores[seat] += result.scoreDelta[seat];
  result.scoresAfter = [...mj.scores];
  mj.roundResult = result;
  const next = progression(mj, dealerRenchan, abortive, mj.scores);
  result.dealerRenchan = dealerRenchan;
  result.hanchanOver = next.hanchanOver;
  if (next.hanchanOver) {
    result.finalRanking = ranking(mj, mj.scores);
  }
  mj.claim = null;
  mj.phase = 'roundEnd';
  // Sticks collected by the winner leave the table immediately
  // (roundResult.riichiSticks keeps the pre-settlement count).
  mj.riichiSticks = next.riichiSticks;
  mj.drawnTile = null;
  // Stash the next-round coordinates on the result for nextRound.
  result.next = next;
}

function ranking(mj: MahjongState, scores: number[]): number[] {
  const order = SEATS.map((i) => (mj.initialDealer + i) % 4);
  return order.sort((a, b) => scores[b] - scores[a]);
}

/**
 * Settle a win. winners are in payment order (for ron: from the
 * discarder's shimocha around); the first winner collects honba and
 * riichi sticks, later winners get neither (kamicha-tori), matching
 * Game.reply_hule zeroing jicun after the first winner.
 */
function settleWin(
  mj: MahjongState,
  winnerSeats: number[],
  fromSeat: number | null,
  qianggang: boolean,
): void {
  const delta = [0, 0, 0, 0];
  const winners: MahjongWinnerResult[] = [];
  let ura: string[] | undefined;
  winnerSeats.forEach((seat, idx) => {
    const sp = hand(mj, seat);
    const rongpai = fromSeat === null
      ? null
      : mj.lastDiscard!.pai + dirChar(fromSeat, seat);
    if (mj.riichi[seat] > 0) ura = [...mj.uraIndicators];
    const param = Util.hule_param({
      rule: RULE,
      zhuangfeng: mj.bakaze,
      menfeng: relSeat(mj, seat),
      lizhi: mj.riichi[seat],
      yifa: mj.ippatsu[seat],
      qianggang,
      lingshang: fromSeat === null && mj.drawnFromRinshan,
      haidi: wallCount(mj) > 0 || (fromSeat === null && mj.drawnFromRinshan)
        ? 0
        : fromSeat === null ? 1 : 2,
      tianhu: mj.diyizimo && fromSeat === null
        ? (seat === mj.dealer ? 1 : 2)
        : 0,
      baopai: mj.doraIndicators,
      fubaopai: mj.riichi[seat] > 0 ? mj.uraIndicators : null,
      changbang: idx === 0 ? mj.honba : 0,
      lizhibang: idx === 0 ? mj.riichiSticks : 0,
    });
    const hule = Util.hule(sp, rongpai, param);
    for (let rel = 0; rel < 4; rel++) {
      delta[(mj.dealer + rel) % 4] += hule.fenpei[rel];
    }
    const winHand = sp.clone();
    if (rongpai) winHand.zimo(rongpai, false);
    winners.push({
      seat,
      hand: winHand.toString(),
      ...(fromSeat === null ? {} : { fromSeat }),
      ...(hule.fu ? { fu: hule.fu } : {}),
      ...(hule.fanshu ? { han: hule.fanshu } : {}),
      ...(hule.damanguan ? { yakuman: hule.damanguan } : {}),
      yaku: (hule.hupai ?? []).map((h) => ({ name: h.name, han: h.fanshu })),
      points: hule.defen,
    });
  });
  const dealerRenchan = winnerSeats.includes(mj.dealer);
  endRound(mj, {
    type: fromSeat === null ? 'tsumo' : 'ron',
    winners,
    scoreDelta: delta,
    scoresAfter: [],
    reveal: [...winnerSeats],
    ...(ura ? { uraIndicators: ura } : {}),
    honba: mj.honba,
    riichiSticks: mj.riichiSticks,
    dealerRenchan,
    hanchanOver: false,
  }, dealerRenchan, false);
}

function isTenpai(mj: MahjongState, seat: number): boolean {
  const sp = hand(mj, seat);
  return Util.xiangting(sp) === 0 && Util.tingpai(sp).length > 0;
}

/** Exhaustive draw: nagashi mangan, tenpai payments, renchan. */
function settleExhaustiveDraw(mj: MahjongState): void {
  const tenpai = SEATS.map((seat) => isTenpai(mj, seat));
  const delta = [0, 0, 0, 0];
  let name = '荒牌平局';
  let nagashi = false;
  for (const seat of SEATS) {
    const allYaochu = mj.rivers[seat].every((d) => !d.called
      && (d.pai[0] === 'z' || d.pai[1] === '1' || d.pai[1] === '9'));
    if (mj.rivers[seat].length > 0 && allYaochu) {
      nagashi = true;
      name = '流し満貫';
      for (const i of SEATS) {
        delta[i] += seat === mj.dealer && i === seat ? 12000
          : seat === mj.dealer ? -4000
          : i === seat ? 8000
          : i === mj.dealer ? -4000
          : -2000;
      }
    }
  }
  const nTenpai = tenpai.filter(Boolean).length;
  if (!nagashi && nTenpai > 0 && nTenpai < 4) {
    for (const seat of SEATS) {
      delta[seat] = tenpai[seat] ? 3000 / nTenpai : -3000 / (4 - nTenpai);
    }
  }
  const dealerRenchan = tenpai[mj.dealer];
  endRound(mj, {
    type: 'ryuukyoku',
    name,
    winners: [],
    scoreDelta: delta,
    scoresAfter: [],
    tenpai,
    reveal: SEATS.filter((seat) => tenpai[seat]),
    honba: mj.honba,
    riichiSticks: mj.riichiSticks,
    dealerRenchan,
    hanchanOver: false,
  }, dealerRenchan, false);
}

/** Abortive draw: no payments, honba +1, dealer renchan, sticks carry. */
function settleAbortive(
  mj: MahjongState,
  name: string,
  reveal: number[],
): void {
  endRound(mj, {
    type: 'abortive',
    name,
    winners: [],
    scoreDelta: [0, 0, 0, 0],
    scoresAfter: [],
    reveal,
    honba: mj.honba,
    riichiSticks: mj.riichiSticks,
    dealerRenchan: true,
    hanchanOver: false,
  }, true, true);
}

// --- claim resolution ----------------------------------------------------

function applyCall(
  mj: MahjongState,
  seat: number,
  action: 'pon' | 'kan' | 'chi',
  mianzi: string,
): void {
  const sp = hand(mj, seat);
  sp.fulou(mianzi);
  saveHand(mj, seat, sp);
  const river = mj.rivers[mj.lastDiscard!.seat];
  river[river.length - 1].called = true;
  mj.diyizimo = false;
  mj.ippatsu = [false, false, false, false];
  mj.claim = null;
  mj.lastDiscard = null;
  if (action === 'kan') {
    mj.kanCount[seat]++;
    mj.pendingKanDora = true;
    drawTile(mj, seat, true);
  } else {
    mj.turn = seat;
    mj.drawnTile = null;
    mj.drawnFromRinshan = false;
    mj.phase = 'discard';
  }
}

/**
 * Resolve a fully-answered claim. Priority ron > pon/kan > chi;
 * three rons is sancha hou (abortive). Non-ron winning shapes set
 * furiten. After a passed discard: riichi stick payment, abortive
 * checks (suucha riichi / suufon renda / suukaikan), exhaustive
 * draw, then calls, then the next draw — Game.reply_dapai order.
 */
function resolveClaim(state: GameState, mj: MahjongState): void {
  const claim = mj.claim!;
  const { kind, fromSeat, pai } = claim;
  const ronSeats: number[] = [];
  for (let i = 1; i < 4; i++) {
    const seat = (fromSeat + i) % 4;
    const resp = claim.responses[String(seat)];
    if (resp?.action === 'ron') ronSeats.push(seat);
    else if (isWinningShape(mj, seat, pai)) mj.furiten[seat] = true;
  }
  if (ronSeats.length === 3) {
    settleAbortive(mj, '三家和', ronSeats);
    return;
  }
  if (ronSeats.length > 0) {
    settleWin(mj, ronSeats, fromSeat, kind === 'kakan');
    return;
  }
  if (kind === 'kakan') {
    // Chankan passed: the kan completes, rinshan draw. Ippatsu and
    // the first-turn window end here (gangzimo), not at declaration,
    // so a chankan ron still counts ippatsu.
    mj.ippatsu = [false, false, false, false];
    mj.diyizimo = false;
    mj.claim = null;
    mj.pendingKanDora = true;
    drawTile(mj, fromSeat, true);
    return;
  }
  // Riichi stick is paid only once the declaration discard survives.
  const river = mj.rivers[fromSeat];
  if (river[river.length - 1].riichi) {
    mj.scores[fromSeat] -= 1000;
    mj.riichiSticks++;
    if (mj.riichi.filter((r) => r > 0).length === 4) {
      settleAbortive(mj, '四家立直', [...SEATS]);
      return;
    }
  }
  if (mj.diyizimo && relSeat(mj, fromSeat) === 3) {
    mj.diyizimo = false;
    const first = mj.firstDiscards.map((p) => (p ? normPai(p) : null));
    if (first[0] && first.every((p) => p === first[0])
      && /^z[1234]$/.test(first[0])) {
      settleAbortive(mj, '四風連打', []);
      return;
    }
  }
  const totalKan = mj.kanCount.reduce((a, b) => a + b, 0);
  if (totalKan === 4 && Math.max(...mj.kanCount) < 4) {
    settleAbortive(mj, '四開槓', []);
    return;
  }
  if (wallCount(mj) === 0) {
    settleExhaustiveDraw(mj);
    return;
  }
  for (let i = 1; i < 4; i++) {
    const seat = (fromSeat + i) % 4;
    const resp = claim.responses[String(seat)];
    if (resp && (resp.action === 'pon' || resp.action === 'kan')) {
      applyCall(mj, seat, resp.action, resp.mianzi!);
      return;
    }
  }
  const chiSeat = (fromSeat + 1) % 4;
  const chiResp = claim.responses[String(chiSeat)];
  if (chiResp?.action === 'chi') {
    applyCall(mj, chiSeat, 'chi', chiResp.mianzi!);
    return;
  }
  mj.claim = null;
  mj.lastDiscard = null;
  drawTile(mj, (fromSeat + 1) % 4, false);
}

/**
 * Open a claim after a discard/kakan. Bot responses are decided
 * immediately; the phase only waits when a human has an option.
 */
function openClaim(
  state: GameState,
  mj: MahjongState,
  kind: 'discard' | 'kakan',
  fromSeat: number,
  pai: string,
): void {
  const options = computeClaimOptions(mj, kind, fromSeat, pai);
  mj.claim = { kind, fromSeat, pai, options, responses: {} };
  mj.phase = 'claim';
  const diff = state.botDifficulty ?? 'easy';
  let humanWaiting = false;
  for (const seatStr of Object.keys(options)) {
    const seat = Number(seatStr);
    if (isBotSeat(state, seat)) {
      mj.claim.responses[seatStr] = botClaimResponse(mj, seat, options[seatStr], diff);
    } else {
      humanWaiting = true;
    }
  }
  if (!humanWaiting) resolveClaim(state, mj);
}

// --- actions -------------------------------------------------------------

function applyDiscard(
  state: GameState,
  mj: MahjongState,
  seat: number,
  pai: string,
  riichiDecl: boolean,
  tsumogiri: boolean,
): void {
  const sp = hand(mj, seat);
  mj.ippatsu[seat] = false;
  if (mj.riichi[seat] === 0) mj.furiten[seat] = false;
  sp.dapai(pai + (riichiDecl ? '*' : ''));
  saveHand(mj, seat, sp);
  if (mj.rivers[seat].length === 0) mj.firstDiscards[seat] = pai;
  mj.rivers[seat].push({
    pai,
    tsumogiri,
    ...(riichiDecl ? { riichi: true } : {}),
  });
  if (riichiDecl) {
    mj.riichi[seat] = mj.diyizimo ? 2 : 1;
    mj.ippatsu[seat] = true;
  }
  // Sutehai furiten: tenpai with a wait in your own river.
  const after = hand(mj, seat);
  if (Util.xiangting(after) === 0) {
    const riverTiles = new Set(mj.rivers[seat].map((d) => normPai(d.pai)));
    if (Util.tingpai(after).some((p) => riverTiles.has(normPai(p)))) {
      mj.furiten[seat] = true;
    }
  }
  mj.lastDiscard = { seat, pai };
  mj.drawnTile = null;
  mj.drawnFromRinshan = false;
  flipKanDora(mj);
  openClaim(state, mj, 'discard', seat, pai);
}

function finishHanchan(
  state: GameState,
  mj: MahjongState,
  leaverSeat?: number,
): void {
  // Remaining riichi sticks go to first place before ranking (a
  // leaver cannot take them).
  const scores = [...mj.scores];
  const eligible = SEATS.filter((s) => s !== leaverSeat);
  const topBefore = eligible.sort((a, b) => scores[b] - scores[a])[0];
  scores[topBefore] += mj.riichiSticks * 1000;
  mj.scores = scores;
  mj.riichiSticks = 0;
  const order = ranking(mj, scores)
    .sort((a, b) => (a === leaverSeat ? 1 : b === leaverSeat ? -1 : 0));
  if (mj.roundResult) mj.roundResult.finalRanking = order;
  const winners = order.map((seat) => COLORS[seat]);
  const scoreByColor: Record<string, number> = {};
  for (const seat of SEATS) scoreByColor[COLORS[seat]] = scores[seat];
  let groups = rankGroupsFromScores(
    order.map((seat) => COLORS[seat]),
    scoreByColor,
  );
  if (leaverSeat !== undefined) {
    const leaverColor = COLORS[leaverSeat];
    groups = groups
      .map((g) => g.filter((c) => c !== leaverColor))
      .filter((g) => g.length > 0);
    groups.push([leaverColor]);
  }
  const allTied = groups.length === 1;
  finishGame(state, allTied ? null : winners[0], winners, {
    rankGroups: groups,
    lastAction: 'Mahjong hanchan finished!',
  });
  state.isDraw = allTied;
  state.turn = winners[0];
}

export function validateMahjong(
  state: GameState,
  payload: unknown,
  color: Color,
): { state: GameState } | { error: string } {
  const seat = COLORS.indexOf(color);
  if (!payload || typeof payload !== 'object') return { error: 'Missing payload.' };
  const p = payload as Record<string, unknown>;
  const next = cloneState(state) as GameState;
  const mj = next.mahjong;
  if (!mj) return { error: 'Mahjong state is missing.' };
  const type = p.type;

  if (type === 'nextRound') {
    if (mj.phase !== 'roundEnd' || !mj.roundResult) {
      return { error: 'No round result to advance from.' };
    }
    const info = mj.roundResult.next;
    if (!info || info.hanchanOver) {
      finishHanchan(next, mj);
      touch(next, 'Mahjong hanchan finished!');
      return { state: next };
    }
    mj.bakaze = info.bakaze;
    mj.kyoku = info.kyoku;
    mj.dealer = info.dealer;
    mj.honba = info.honba;
    mj.riichiSticks = info.riichiSticks;
    dealRound(mj);
    next.turn = COLORS[mj.turn];
    touch(next, `Mahjong ${['East', 'South', 'West', 'North'][mj.bakaze]} ${mj.kyoku} started.`);
    return { state: next };
  }

  if (type === 'claim') {
    if (mj.phase !== 'claim' || !mj.claim) return { error: 'No claim is open.' };
    const opts = mj.claim.options[String(seat)];
    if (!opts || opts.length === 0) return { error: 'You have no claim option.' };
    if (mj.claim.responses[String(seat)]) return { error: 'Already responded.' };
    const action = p.action;
    if (action !== 'ron' && action !== 'pon' && action !== 'kan'
      && action !== 'chi' && action !== 'pass') {
      return { error: 'Invalid claim action.' };
    }
    if (action !== 'pass') {
      const opt = opts.find((o) => o.action === action);
      if (!opt) return { error: `Cannot ${action} here.` };
      if (opt.mianzi) {
        const mianzi = typeof p.mianzi === 'string' ? p.mianzi : opt.mianzi[0];
        if (!opt.mianzi.includes(mianzi)) return { error: 'Invalid meld.' };
        mj.claim.responses[String(seat)] = { action, mianzi };
      } else {
        mj.claim.responses[String(seat)] = { action };
      }
    } else {
      mj.claim.responses[String(seat)] = { action: 'pass' };
    }
    const waiting = Object.keys(mj.claim.options)
      .some((s) => !mj.claim!.responses[s]);
    if (!waiting) resolveClaim(next, mj);
    next.turn = COLORS[mj.turn];
    touch(next, `Mahjong claim: ${color} ${action}.`);
    return { state: next };
  }

  // Discard-phase actions: only the turn seat.
  if (mj.phase !== 'discard') return { error: 'Not a discard phase.' };
  if (mj.turn !== seat) return { error: 'Not your turn.' };

  if (type === 'tsumo') {
    if (!canTsumo(mj, seat)) return { error: 'Cannot tsumo.' };
    settleWin(mj, [seat], null, false);
    next.turn = COLORS[mj.turn];
    touch(next, `Mahjong tsumo by ${color}!`);
    return { state: next };
  }

  if (type === 'kyuushu') {
    if (!canKyuushu(mj, seat)) return { error: 'Cannot declare kyuushu.' };
    settleAbortive(mj, '九種九牌', [seat]);
    next.turn = COLORS[mj.turn];
    touch(next, `Mahjong kyuushu by ${color}.`);
    return { state: next };
  }

  if (type === 'kan') {
    const mianzi = p.mianzi;
    if (typeof mianzi !== 'string' || !kanCandidates(mj, seat).includes(mianzi)) {
      return { error: 'Invalid kan.' };
    }
    const sp = hand(mj, seat);
    sp.gang(mianzi);
    saveHand(mj, seat, sp);
    mj.kanCount[seat]++;
    const isAnkan = /^[mpsz]\d{4}$/.test(mianzi);
    if (isAnkan) {
      mj.ippatsu = [false, false, false, false];
      mj.diyizimo = false;
      mj.pendingKanDora = true;
      drawTile(mj, seat, true);
      flipKanDora(mj);
    } else {
      // Kakan: chankan ron claim on the added tile.
      const pai = mianzi[0] + mianzi.slice(-1);
      mj.lastDiscard = { seat, pai };
      mj.drawnTile = null;
      mj.drawnFromRinshan = false;
      openClaim(next, mj, 'kakan', seat, pai);
    }
    next.turn = COLORS[mj.turn];
    touch(next, `Mahjong kan by ${color}.`);
    return { state: next };
  }

  if (type === 'discard') {
    const pai = p.pai;
    if (typeof pai !== 'string' || !Shoupai.valid_pai(pai) || pai.length !== 2) {
      return { error: 'Invalid tile.' };
    }
    if (!legalDiscards(mj, seat).includes(pai)) {
      return { error: 'Cannot discard that tile.' };
    }
    const riichiDecl = p.riichi === true;
    if (riichiDecl && !riichiDiscards(mj, seat).includes(pai)) {
      return { error: 'Cannot declare riichi with that discard.' };
    }
    const tsumogiri = typeof p.tsumogiri === 'boolean'
      ? p.tsumogiri
      : mj.drawnTile !== null && normPai(pai) === normPai(mj.drawnTile)
        && pai === mj.drawnTile;
    applyDiscard(next, mj, seat, pai, riichiDecl, tsumogiri);
    next.turn = COLORS[mj.turn];
    touch(next, `Mahjong discard by ${color}: ${pai}${riichiDecl ? ' riichi' : ''}.`);
    return { state: next };
  }

  return { error: `Unknown mahjong move type '${String(type)}'.` };
}

// --- masking ---------------------------------------------------------------

function maskHand(handStr: string): string {
  const sp = Shoupai.fromString(handStr);
  const concealed = 13 - sp._fulou.length * 3 + (sp._zimo && sp._zimo.length === 2 ? 1 : 0);
  const melds = sp._fulou.length > 0 ? ',' + sp._fulou.join(',') : '';
  return '_'.repeat(concealed) + melds;
}

/**
 * The only way mahjong state leaves the server. Other seats' hands,
 * the wall and the ura indicators are removed (counts and public
 * melds remain); roundEnd reveals the seats in roundResult.reveal.
 * Attaches wallCount / mySeat / myOptions for the viewer.
 */
export function maskMahjongState(
  state: GameState,
  viewer: Color | null,
): GameState {
  const out = cloneState(state) as GameState;
  const mj = out.mahjong;
  if (!mj) return out;
  const mySeat = viewer ? COLORS.indexOf(viewer) : null;
  // Options first: they read the real wall count / own hand.
  const myOptions = mySeat !== null ? mahjongOptionsFor(out, mj, mySeat) : null;
  const yakuHints = mySeat !== null && out.status === 'playing'
    && mj.phase !== 'roundEnd'
    ? mahjongYakuHints(mj, mySeat)
    : null;
  mj.wallCount = wallCount(mj);
  mj.wall = [];
  const revealedUra = mj.roundResult?.uraIndicators;
  mj.uraIndicators = revealedUra ? [...revealedUra] : [];
  const reveal = new Set(mj.phase === 'roundEnd' ? mj.roundResult?.reveal ?? [] : []);
  mj.hands = mj.hands.map((h, seat) =>
    seat === mySeat || reveal.has(seat) ? h : maskHand(h));
  if (mj.claim) {
    const opts = mySeat !== null ? mj.claim.options[String(mySeat)] : undefined;
    const resp = mySeat !== null ? mj.claim.responses[String(mySeat)] : undefined;
    mj.claim = {
      ...mj.claim,
      options: opts ? { [String(mySeat)]: opts } : {},
      responses: resp ? { [String(mySeat)]: resp } : {},
    };
  }
  // The tile the turn player just drew is theirs alone to know.
  if (mySeat !== mj.turn) mj.drawnTile = null;
  mj.mySeat = mySeat;
  mj.myOptions = myOptions;
  mj.yakuHints = yakuHints;
  return out;
}

// --- bot AI ----------------------------------------------------------------

function visibleCounts(mj: MahjongState, seat: number): Record<string, number> {
  const counts: Record<string, number> = {};
  const add = (p: string) => { counts[normPai(p)] = (counts[normPai(p)] ?? 0) + 1; };
  for (const river of mj.rivers) for (const d of river) add(d.pai);
  for (const seat2 of SEATS) {
    for (const m of hand(mj, seat2)._fulou) {
      for (const n of m.match(/\d/g) ?? []) add(m[0] + n);
    }
  }
  for (const p of mj.doraIndicators) add(p);
  const own = hand(mj, seat);
  for (const s of ['m', 'p', 's', 'z']) {
    const b = own._bingpai[s as 'm' | 'p' | 's' | 'z'];
    for (let n = 1; n < b.length; n++) {
      for (let i = 0; i < b[n]; i++) add(s + n);
    }
  }
  return counts;
}

function doraTiles(mj: MahjongState): Set<string> {
  return new Set(mj.doraIndicators.map((p) => Majiang.Shan.zhenbaopai(p)));
}

function isYakuhai(mj: MahjongState, seat: number, pai: string): boolean {
  if (pai[0] !== 'z') return false;
  const n = +pai[1];
  return n >= 5 || n === mj.bakaze + 1 || n === relSeat(mj, seat) + 1;
}

/** Ukeire: remaining tiles that reduce shanten of a 13-tile hand. */
function ukeire(
  sp: ShoupaiT,
  visible: Record<string, number>,
): { shanten: number; count: number } {
  const shanten = Util.xiangting(sp);
  let count = 0;
  for (const t of ALL_TILES) {
    const remaining = 4 - (visible[t] ?? 0);
    if (remaining <= 0) continue;
    const clone = sp.clone();
    try {
      clone.zimo(t, false);
    } catch {
      continue;
    }
    if (Util.xiangting(clone) < shanten) count += remaining;
  }
  return { shanten, count };
}

function safetyScore(mj: MahjongState, pai: string): number {
  // Against riichi opponents: genbutsu > suji > dead honors > terminals.
  let best = 0;
  for (const seat of SEATS) {
    if (mj.riichi[seat] === 0) continue;
    const river = mj.rivers[seat].map((d) => normPai(d.pai));
    if (river.includes(normPai(pai))) return 100;
    if (pai[0] === 'z') {
      const seen = mj.rivers.flat().filter((d) => normPai(d.pai) === normPai(pai)).length;
      best = Math.max(best, seen >= 2 ? 70 : 30);
    } else {
      const n = +pai[1] || 5;
      const suji = [n - 3, n + 3].filter((x) => x >= 1 && x <= 9)
        .some((x) => river.includes(pai[0] + x));
      if (suji) best = Math.max(best, 60);
      else if (n === 1 || n === 9) best = Math.max(best, 40);
      else if (n === 2 || n === 8) best = Math.max(best, 20);
    }
  }
  return best;
}

export function botClaimResponse(
  mj: MahjongState,
  seat: number,
  options: MahjongClaimOption[],
  diff: BotDifficulty,
): MahjongClaimResponse {
  const ron = options.find((o) => o.action === 'ron');
  if (ron) return { action: 'ron' };
  const pai = mj.claim!.pai;
  const curShanten = Util.xiangting(hand(mj, seat));
  const improves = (mianzi: string): boolean => {
    const sp = hand(mj, seat);
    sp.fulou(mianzi);
    const discards = Majiang.Game.get_dapai(RULE, sp) ?? [];
    let best = 99;
    for (const d of discards) {
      const clone = sp.clone();
      clone.dapai(d);
      best = Math.min(best, Util.xiangting(clone));
    }
    return best < curShanten;
  };
  const pon = options.find((o) => o.action === 'pon');
  if (pon?.mianzi) {
    if (isYakuhai(mj, seat, pai)) return { action: 'pon', mianzi: pon.mianzi[0] };
    if (diff !== 'easy' || randomInt(2) === 0) {
      const m = pon.mianzi.find((x) => improves(x));
      if (m) return { action: 'pon', mianzi: m };
    }
  }
  const chi = options.find((o) => o.action === 'chi');
  if (chi?.mianzi && (diff !== 'easy' || randomInt(2) === 0)) {
    const m = chi.mianzi.find((x) => improves(x));
    if (m) return { action: 'chi', mianzi: m };
  }
  return { action: 'pass' };
}

export function botMahjongMove(
  state: GameState,
  seat: number,
  diff: BotDifficulty,
): unknown | null {
  const mj = state.mahjong;
  if (!mj || mj.phase !== 'discard' || mj.turn !== seat) return null;
  if (canTsumo(mj, seat)) return { type: 'tsumo' };
  if (diff !== 'easy' && canKyuushu(mj, seat)) {
    const sp = hand(mj, seat);
    let kinds = 0;
    for (const s of ['m', 'p', 's', 'z']) {
      const b = sp._bingpai[s as 'm' | 'p' | 's' | 'z'];
      const nn = s === 'z' ? [1, 2, 3, 4, 5, 6, 7] : [1, 9];
      for (const n of nn) if (b[n] > 0) kinds++;
    }
    if (kinds >= 10) return { type: 'kyuushu' };
  }
  // Ankan only when it keeps/raises value: tenpai stays tenpai.
  if (diff !== 'easy') {
    for (const m of kanCandidates(mj, seat)) {
      if (!/^[mpsz]\d{4}$/.test(m)) continue;
      const sp = hand(mj, seat);
      sp.gang(m);
      if (Util.xiangting(sp) === 0) return { type: 'kan', mianzi: m };
    }
  }
  const discards = legalDiscards(mj, seat);
  if (discards.length === 0) return null;
  const riichiOpts = riichiDiscards(mj, seat);
  const visible = visibleCounts(mj, seat);
  const dora = doraTiles(mj);
  const anyRiichi = mj.riichi.some((r, s) => r > 0 && s !== seat);
  const scored = discards.map((pai) => {
    const sp = hand(mj, seat);
    sp.dapai(pai);
    const { shanten, count } = ukeire(sp, visible);
    let score = -shanten * 10000 + count * 10;
    if (diff !== 'easy') {
      // Don't throw away dora / red fives / yakuhai pairs lightly.
      if (pai[1] === '0') score -= 300;
      else if (dora.has(normPai(pai))) score -= 200;
      if (isYakuhai(mj, seat, pai)) {
        const b = hand(mj, seat)._bingpai.z;
        if (b[+pai[1]] >= 2) score -= 150;
      }
      if (riichiOpts.includes(pai)) score += 500;
    }
    if (diff === 'hard' && anyRiichi && mj.riichi[seat] === 0) {
      const safety = safetyScore(mj, pai);
      if (shanten >= 2) score = safety * 100 - shanten * 100 + count;
      else if (shanten === 1) score += safety * 30;
    }
    return { pai, score, shanten };
  });
  scored.sort((a, b) => b.score - a.score);
  let choice = scored[0];
  if (diff === 'easy') {
    const bestShanten = Math.min(...scored.map((s) => s.shanten));
    const pool = scored.filter((s) => s.shanten === bestShanten);
    choice = (randomInt(10) === 0 ? pick(scored) : pick(pool)) ?? scored[0];
  }
  const declareRiichi = riichiOpts.includes(choice.pai)
    && (diff !== 'easy' || randomInt(10) < 6);
  return {
    type: 'discard',
    pai: choice.pai,
    ...(declareRiichi ? { riichi: true } : {}),
    tsumogiri: mj.drawnTile !== null && choice.pai === mj.drawnTile,
  };
}

/**
 * A player leaves mid-hanchan: the hanchan ends immediately, ranked
 * by current scores with the leaver last. The leaver stays seated
 * (isLeft) so rewards still rank them.
 */
export function finishMahjongByLeave(state: GameState, leaver: Color): void {
  const mj = state.mahjong;
  if (!mj) return;
  finishHanchan(state, mj, COLORS.indexOf(leaver));
  state.winReason = 'opponent left';
}
