import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Color, GameState, MahjongDiscard } from '../../types';
import { useLanguage, formatStr } from '../../lib/i18n';
import {
  MahjongMovePayload,
  ParsedMeld,
  SEAT_COLORS,
  isTileId,
  parseHand,
  seatWind,
  tileImgSrc,
} from './MahjongLogic';
import { themedSkinTokens } from '../../store/boardThemes';
import { safeStorage } from '../../services/storage';

// Mahjong hanchan board. The server masks state per viewer
// (state.mahjong.mySeat / myOptions); this component only renders
// what it is given and sends move payloads up.
//
// Layout is a normal four-wind table (Kotaro: 「普通の配置の
// 東南西北」): a square table with self at the bottom, shimocha
// right, toimen top, kamicha left. Each seat's river / hand backs /
// melds are drawn in a bottom-seat frame inside a full-table layer
// rotated to that seat, so discard tiles face their owner (riichi
// tile sideways) and melds land in the seat's right-hand corner.
// Rivers are pinwheel-offset toward kamicha so neighbouring rivers
// never collide at readable tile sizes. Name/wind/score plates stay
// upright at fixed spots near each seat. Own hand, action bar and
// the yaku-hints panel sit below the table. All sizes are
// container-query units (cqw) of the centred column, so the table
// is exactly 100cqw square and everything scales with it.

interface MahjongBoardProps {
  gameState: GameState;
  myColor: Color | null;
  onMahjongMove?: (move: MahjongMovePayload) => void;
  timeLeft?: number;
  boardTheme?: string;
}

const CLAIM_SECONDS = 15;

// Yaku-name furigana (Kotaro: 「漢字やん？読み方わからんから
// 読み方わかるようにして欲しい。ベストは上にルビ振れたら」).
// Names arrive from the server in Japanese even in the English UI,
// so the ruby is shown in both. Covers every name the hint engine
// (worker mahjong.ts) and majiang-core can produce, plus the
// round-result names (nagashi mangan, abortive draws); unknown
// names render plain. Note both spellings of 么/幺 appear: the
// hint engine writes 断么九/混全帯么九, majiang-core 断幺九 etc.
const YAKU_READINGS: Record<string, string> = {
  '立直': 'りーち',
  '一発': 'いっぱつ',
  '門前清自摸和': 'めんぜんちんつもほう',
  '平和': 'ぴんふ',
  '断么九': 'たんやおちゅう',
  '断幺九': 'たんやおちゅう',
  '一盃口': 'いーぺーこー',
  '役牌': 'やくはい',
  '翻牌': 'ふぁんぱい',
  '場風': 'ばかぜ',
  '自風': 'じかぜ',
  '連風': 'れんぷう',
  '三色同順': 'さんしょくどうじゅん',
  '一気通貫': 'いっきつうかん',
  '混全帯么九': 'ほんちゃんたいやおちゅう',
  '混全帯幺九': 'ほんちゃんたいやおちゅう',
  '七対子': 'ちーといつ',
  '対々和': 'といといほう',
  '三暗刻': 'さんあんこー',
  '三槓子': 'さんかんつ',
  '三色同刻': 'さんしょくどうこー',
  '混老頭': 'ほんろうとう',
  '小三元': 'しょうさんげん',
  '混一色': 'ほんいつ',
  '純全帯么九': 'じゅんちゃんたいやおちゅう',
  '純全帯幺九': 'じゅんちゃんたいやおちゅう',
  '二盃口': 'りゃんぺーこー',
  '清一色': 'ちんいつ',
  '海底摸月': 'はいていもゆえ',
  '河底撈魚': 'ほうていらおゆい',
  '嶺上開花': 'りんしゃんかいほう',
  '槍槓': 'ちゃんかん',
  '国士無双': 'こくしむそう',
  '国士無双十三面': 'こくしむそうじゅうさんめん',
  '四暗刻': 'すーあんこー',
  '四暗刻単騎': 'すーあんこーたんき',
  '大三元': 'だいさんげん',
  '小四喜': 'しょうすーしー',
  '大四喜': 'だいすーしー',
  '字一色': 'つーいーそー',
  '緑一色': 'りゅういーそー',
  '清老頭': 'ちんろうとう',
  '四槓子': 'すーかんつ',
  '九蓮宝燈': 'ちゅうれんぽうとう',
  '純正九蓮宝燈': 'じゅんせいちゅうれんぽうとう',
  '天和': 'てんほう',
  '地和': 'ちーほう',
  '役満': 'やくまん',
  '流し満貫': 'ながしまんがん',
  '荒牌平局': 'ふぁんぱいへいきょく',
  '三家和': 'さんちゃほう',
  '四家立直': 'すーちゃりーち',
  '四風連打': 'すーふぉんれんだ',
  '九種九牌': 'きゅうしゅきゅうはい',
  '四開槓': 'すーかいかん',
};
// Kana parts need no ruby of their own.
const YAKU_SEGMENTS: Record<string, [string, string?][]> = {
  'ダブル立直': [['ダブル'], ['立直', 'りーち']],
  '赤ドラ': [['赤', 'あか'], ['ドラ']],
  '裏ドラ': [['裏', 'うら'], ['ドラ']],
};
const TILE_READINGS: Record<string, string> = {
  '東': 'とん', '南': 'なん', '西': 'しゃー', '北': 'ぺー',
  '白': 'はく', '發': 'はつ', '中': 'ちゅん',
};

function yakuSegments(name: string): [string, string?][] | null {
  if (YAKU_SEGMENTS[name]) return YAKU_SEGMENTS[name];
  if (YAKU_READINGS[name]) return [[name, YAKU_READINGS[name]]];
  // Hint engine: 役牌（東） etc.
  const yakuhai = name.match(/^役牌（(.)）$/);
  if (yakuhai) {
    return [
      ['役牌', YAKU_READINGS['役牌']],
      ['（'],
      [yakuhai[1], TILE_READINGS[yakuhai[1]]],
      ['）'],
    ];
  }
  // majiang-core: 翻牌 白 / 場風 東 / 自風 南.
  const fanpai = name.match(/^(翻牌|場風|自風) (.)$/);
  if (fanpai) {
    return [
      [fanpai[1], YAKU_READINGS[fanpai[1]]],
      [' '],
      [fanpai[2], TILE_READINGS[fanpai[2]]],
    ];
  }
  return null;
}

/** Yaku name with furigana ruby on top (plain if unknown). */
function YakuName({ name }: { name: string }) {
  const segments = yakuSegments(name);
  if (!segments) return <>{name}</>;
  const reading = segments.map(([, r]) => r ?? '').join('');
  return (
    <span aria-label={reading ? `${name}（${reading}）` : name}>
      {segments.map(([text, ruby], i) =>
        ruby ? (
          <ruby key={i} style={{ lineHeight: 1 }}>
            {text}
            <rt
              style={{
                fontSize: '0.62em',
                fontWeight: 700,
                opacity: 0.75,
                letterSpacing: 0,
                lineHeight: 1,
              }}
            >
              {ruby}
            </rt>
          </ruby>
        ) : (
          <span key={i}>{text}</span>
        ),
      )}
    </span>
  );
}

function Tile({
  pai,
  widthCqw,
  sideways = false,
  dim = false,
  highlight = false,
  lifted = false,
  ghost = false,
  onClick,
  disabled = false,
  hoverLift = true,
  title,
}: {
  key?: React.Key;
  pai: string;
  widthCqw: number;
  sideways?: boolean;
  dim?: boolean;
  highlight?: boolean;
  lifted?: boolean;
  /** Missing tile in a target combination: dashed, faded, '?'. */
  ghost?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  hoverLift?: boolean;
  title?: string;
}) {
  // The tile artwork is just the face pattern on transparency, so
  // the tile body (ivory face, border, thickness strip at the
  // bottom, shadow) is drawn here — without it tiles melt into
  // the table and the white dragon (z5, a thin outline) looks
  // like a missing image (Kotaro, 2026-12-14). Outer size is
  // exactly the old img box (widthCqw × widthCqw*4/3); the art
  // is inset inside, so layout math elsewhere is unchanged.
  // Invalid ids render as the tile back, never a broken image.
  const faceDown = !isTileId(pai);
  // A transient load failure (network / service-worker 503 on
  // iPad Safari) must not leave a broken-image '?' on the tile:
  // retry once cache-busted, then fall back to the blank ivory
  // tile body. alt stays empty so no text shows either.
  const [imgErr, setImgErr] = useState<{ pai: string; stage: number }>(
    { pai: '', stage: 0 });
  const imgStage = imgErr.pai === pai ? imgErr.stage : 0;
  const body = (
    <span
      className={`relative block select-none overflow-hidden transition-transform ${dim ? 'opacity-40' : ''} ${highlight ? 'ring-2 ring-amber-300' : ''}`}
      style={{
        width: `${widthCqw}cqw`,
        height: `${widthCqw * 1.333}cqw`,
        boxSizing: 'border-box',
        borderRadius: `${widthCqw * 0.1}cqw`,
        border: ghost
          ? '1px dashed rgba(217,119,6,0.95)'
          : '1px solid rgba(60,45,20,0.55)',
        background: ghost
          ? 'linear-gradient(to bottom, rgba(253,246,216,0.45) 0%, rgba(241,223,174,0.45) 88%, rgba(232,163,61,0.55) 88%, rgba(201,127,31,0.55) 100%)'
          : faceDown
          ? 'linear-gradient(to bottom, #f2b04a 0%, #e09a2e 88%, #b96f14 88%, #a86410 100%)'
          : 'linear-gradient(to bottom, #fdf6d8 0%, #f1dfae 88%, #e8a33d 88%, #c97f1f 100%)',
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 2px rgba(90,70,30,0.25), 0 1px 2px rgba(0,0,0,0.45)',
        ...(sideways
          ? {
              position: 'absolute' as const,
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%) rotate(90deg)',
            }
          : lifted
            ? { transform: `translateY(-${widthCqw * 0.22}cqw)` }
            : {}),
      }}
    >
      {faceDown ? null : (
        imgStage < 2 && (
          <img
            src={tileImgSrc(pai) + (imgStage === 1 ? '?r=1' : '')}
            alt=""
            draggable={false}
            onError={() => setImgErr({ pai, stage: imgStage + 1 })}
            className="absolute select-none"
            style={{
              left: '5%',
              top: '2%',
              width: '90%',
              height: '85%',
              objectFit: 'contain',
              ...(ghost ? { opacity: 0.35, filter: 'grayscale(0.4)' } : {}),
            }}
          />
        )
      )}
    </span>
  );
  const inner = sideways ? (
    <span
      className="relative inline-block shrink-0"
      style={{ width: `${widthCqw * 1.333}cqw`, height: `${widthCqw}cqw` }}
    >
      {body}
    </span>
  ) : (
    body
  );
  if (!onClick) return <span className="inline-block shrink-0 leading-none">{inner}</span>;
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`shrink-0 leading-none transition-transform ${disabled ? 'opacity-45 cursor-not-allowed' : hoverLift ? 'cursor-pointer hover:-translate-y-1 active:translate-y-0' : 'cursor-default'}`}
    >
      {inner}
    </button>
  );
}

function MeldView({ meld, widthCqw, dim = false, highlight = false }: { key?: React.Key; meld: ParsedMeld; widthCqw: number; dim?: boolean; highlight?: boolean }) {
  return (
    <span className="inline-flex items-end gap-[1px] mx-[2px] align-bottom">
      {meld.tiles.map((pai, i) => {
        const isCalled = i === meld.calledIndex;
        // Ankan: outer tiles face down.
        const faceDown = meld.calledIndex === -1 && meld.tiles.length === 4 && (i === 0 || i === 3);
        return (
          <span key={i} className="relative inline-flex items-end">
            <Tile pai={faceDown ? '_' : pai} widthCqw={widthCqw} sideways={isCalled} dim={dim} highlight={highlight} />
            {isCalled && meld.addedTile && (
              <span className="absolute left-1/2 -translate-x-1/2" style={{ bottom: `${widthCqw * 0.95}cqw` }}>
                <Tile pai={meld.addedTile} widthCqw={widthCqw} sideways dim={dim} highlight={highlight} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

// River: 6 discards per row, up to 4 rows, in the seat's own frame
// (the caller rotates the whole seat layer). Cells are tile-width
// wide, so a sideways riichi tile slightly overlaps its neighbours
// like on a real table instead of inflating the whole river.
function RiverView({
  river,
  widthCqw,
  highlightLast,
}: {
  river: MahjongDiscard[];
  widthCqw: number;
  highlightLast: boolean;
}) {
  return (
    <div
      className="grid w-fit"
      style={{
        gridTemplateColumns: `repeat(6, ${widthCqw * 1.052}cqw)`,
        gridAutoRows: `${widthCqw * 1.396}cqw`,
      }}
    >
      {river.map((d, i) => (
        <span key={i} className="relative flex items-center justify-center" style={d.riichi ? { zIndex: 1 } : undefined}>
          <Tile
            pai={d.pai}
            widthCqw={widthCqw}
            sideways={Boolean(d.riichi)}
            dim={Boolean(d.called)}
            highlight={highlightLast && i === river.length - 1}
          />
        </span>
      ))}
    </div>
  );
}

export default function MahjongBoard({ gameState, myColor, onMahjongMove, timeLeft, boardTheme }: MahjongBoardProps) {
  const skin = themedSkinTokens(boardTheme);
  const { t } = useLanguage();
  const mj = gameState.mahjong;
  const [riichiMode, setRiichiMode] = useState(false);
  const [meldChoice, setMeldChoice] = useState<{ action: 'pon' | 'chi' | 'kan'; mianzi: string[]; claim: boolean } | null>(null);
  const [claimLeft, setClaimLeft] = useState(CLAIM_SECONDS);
  const [showHints, setShowHints] = useState(
    () => safeStorage.getItem('mjYakuHints') !== '0');
  // Tapped yaku/wait chip: highlight its contributing tiles
  // (Kotaro: 「狙える役で表示されてるやつ押したらどの組み合わせか
  // 分かるようにしてくれん？」).
  const [selectedHint, setSelectedHint] = useState<string | null>(null);
  const claimSentRef = useRef<string>('');

  const mySeat = mj?.mySeat ?? (myColor ? SEAT_COLORS.indexOf(myColor as typeof SEAT_COLORS[number]) : 0);
  const opts = mj?.myOptions ?? null;
  const claimOpts = opts?.claim ?? null;
  const claimKey = mj?.phase === 'claim' && mj.claim
    ? `${mj.claim.fromSeat}-${mj.claim.pai}-${mj.rivers.flat().length}-${mj.claim.kind}-${mj.wallCount ?? 0}-${mj.kanCount.reduce((a, b) => a + b, 0)}`
    : '';

  // Reset transient UI when the actionable state moves on.
  useEffect(() => {
    setRiichiMode(false);
    setMeldChoice(null);
  }, [gameState.updatedAt]);

  // Claim countdown: 15s to answer, then auto-pass.
  useEffect(() => {
    if (!claimOpts || claimOpts.length === 0 || !claimKey) return;
    setClaimLeft(CLAIM_SECONDS);
    const started = Date.now();
    const iv = setInterval(() => {
      const left = CLAIM_SECONDS - Math.floor((Date.now() - started) / 1000);
      setClaimLeft(Math.max(0, left));
      if (left <= 0) {
        clearInterval(iv);
        if (claimSentRef.current !== claimKey) {
          claimSentRef.current = claimKey;
          onMahjongMove?.({ type: 'claim', action: 'pass' });
        }
      }
    }, 250);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimKey]);

  const winds = [t.mj_east, t.mj_south, t.mj_west, t.mj_north];

  const myHandStr = mj?.hands[mySeat] ?? '';
  useEffect(() => {
    setSelectedHint(null);
  }, [myHandStr]);

  const parsedHands = useMemo(() => {
    if (!mj) return [];
    return mj.hands.map((h, seat) =>
      parseHand(h, seat === mySeat && mj.phase === 'discard' ? mj.drawnTile : null));
  }, [mj, mySeat]);

  if (!mj) {
    return (
      <div className={`w-full aspect-square max-w-[600px] mx-auto flex items-center justify-center text-sm font-bold rounded-3xl ${skin ? '' : 'bg-emerald-950 text-white'}`} style={skin ? { backgroundColor: skin.surface, color: skin.text } : undefined}>
        {t.game_loadingGame}
      </div>
    );
  }

  const seatAt = (rel: number) => (mySeat + rel) % 4;
  const playerOf = (seat: number) => gameState.players[SEAT_COLORS[seat]];
  const discards = opts?.discards ?? [];
  const riichiDiscards = opts?.riichiDiscards ?? [];
  const myHand = parsedHands[mySeat];
  const result = mj.phase === 'roundEnd' ? mj.roundResult : null;

  const hintSel = (() => {
    if (!selectedHint || !mj.yakuHints) return null;
    if (selectedHint.startsWith('wait:')) {
      const w = mj.yakuHints.waits?.find(
        (x) => x.pai === selectedHint.slice(5));
      return w
        ? { tiles: new Set(w.tileIndices ?? []), melds: new Set(w.meldIndices ?? []) }
        : null;
    }
    const h = mj.yakuHints.hints.find(
      (x, i) => `${x.key}-${i}` === selectedHint);
    // A hint with needed tiles but no contributing tiles yet (e.g.
    // chiitoitsu with no pairs) is still selectable for the
    // needed-tiles row; don't dim the whole hand for it.
    return h && ((h.tileIndices?.length ?? 0) > 0
      || (h.meldIndices?.length ?? 0) > 0)
      ? { tiles: new Set(h.tileIndices ?? []), melds: new Set(h.meldIndices ?? []) }
      : null;
  })();
  const toggleHint = (id: string) =>
    setSelectedHint((cur) => (cur === id ? null : id));
  const selectedYakuHint = selectedHint && !selectedHint.startsWith('wait:')
    ? mj.yakuHints?.hints.find((x, i) => `${x.key}-${i}` === selectedHint)
    : undefined;

  const send = (move: MahjongMovePayload) => {
    if (move.type === 'claim') claimSentRef.current = claimKey;
    setRiichiMode(false);
    setMeldChoice(null);
    onMahjongMove?.(move);
  };

  const discardTile = (pai: string, isDrawn: boolean) => {
    if (riichiMode) {
      if (!riichiDiscards.includes(pai)) return;
      send({ type: 'discard', pai, riichi: true, tsumogiri: isDrawn });
    } else {
      if (!discards.includes(pai)) return;
      send({ type: 'discard', pai, tsumogiri: isDrawn });
    }
  };

  const actionBtn = (
    label: string,
    onClick: () => void,
    cls: string,
    key?: string,
  ) => (
    <button
      key={key || label}
      type="button"
      onClick={onClick}
      className={`px-3 py-2 sm:px-4 rounded-xl font-black text-xs sm:text-sm text-white shadow-md cursor-pointer active:scale-95 transition ${cls}`}
    >
      {label}
    </button>
  );

  // Upright name / wind / score / riichi plate near each seat.
  // Positions (cqw of the square table) are pinwheel-aware: each
  // plate sits in the free corner area of its seat without covering
  // rivers, hand backs or melds in the common cases.
  const PLATE_POS = [
    { left: '8.5cqw', top: '87cqw', maxWidth: '24cqw' }, // self, bottom
    { left: '64cqw', top: '77cqw', maxWidth: '26.5cqw' }, // shimocha, right
    { left: '8.5cqw', top: '9.5cqw', maxWidth: '26cqw' }, // toimen, top
    { left: '1.5cqw', top: '56cqw', maxWidth: '22cqw' }, // kamicha, left
  ] as const;

  const seatPlate = (rel: number) => {
    const seat = seatAt(rel);
    const p = playerOf(seat);
    const isTurn = mj.phase === 'discard' && mj.turn === seat;
    return (
      <div
        key={`plate-${rel}`}
        className={`absolute z-10 flex items-center gap-1 rounded-full pl-1 pr-2 py-0.5 shadow-md ${skin ? 'bg-[var(--skin-alt)]' : 'bg-slate-950/60'} ${isTurn ? 'ring-2 ring-amber-300' : ''}`}
        style={{ ...PLATE_POS[rel], color: skin ? skin.text : '#fff' }}
      >
        <span
          className={`inline-flex items-center justify-center rounded-md font-black shrink-0 ${seat === mj.dealer ? 'bg-amber-400 text-slate-900' : skin ? 'bg-[var(--skin-deep)] text-[var(--skin-text)]' : 'bg-slate-800 text-slate-200'}`}
          style={{
            width: 'clamp(16px, 5.5cqw, 24px)',
            height: 'clamp(16px, 5.5cqw, 24px)',
            fontSize: 'clamp(10px, 3.6cqw, 14px)',
          }}
          title={seat === mj.dealer ? t.mj_dealer : undefined}
        >
          {winds[seatWind(seat, mj.dealer)]}
        </span>
        <span
          className={`font-bold truncate ${isTurn ? (skin?.isLight ? 'text-amber-700' : 'text-amber-300') : ''}`}
          style={{ fontSize: 'clamp(10px, 3.6cqw, 14px)' }}
        >
          {p?.name || `P${seat + 1}`}
        </span>
        <span className="font-black font-mono shrink-0" style={{ fontSize: 'clamp(10px, 3.6cqw, 14px)' }}>
          {mj.scores[seat].toLocaleString()}
        </span>
        {mj.riichi[seat] > 0 && (
          <span className="inline-block w-6 h-[5px] rounded-full bg-slate-100 relative shrink-0" title={t.mj_riichi}>
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px] rounded-full bg-red-500" />
          </span>
        )}
      </div>
    );
  };

  // One seat's tiles, drawn in the bottom-seat frame and rotated to
  // the seat: self 0deg, shimocha (right) -90deg, toimen (top)
  // 180deg, kamicha (left) 90deg. In the frame: river pinwheel-
  // offset to the left (x 24-54.3, y 60-86.8), hand backs along the
  // bottom-left edge, melds in the bottom-right corner.
  const SEAT_ROT = [0, -90, 180, 90] as const;
  const seatLayer = (rel: number) => {
    const seat = seatAt(rel);
    const hand = parsedHands[seat];
    const showBacks = rel !== 0;
    const hasDrawn = mj.phase === 'discard' && mj.turn === seat && hand.concealed.length % 3 === 2;
    return (
      <div
        key={`seat-${rel}`}
        className="absolute inset-0 pointer-events-none"
        style={{ transform: `rotate(${SEAT_ROT[rel]}deg)` }}
      >
        <div className="absolute" style={{ left: '24cqw', top: '60cqw' }}>
          <RiverView
            river={mj.rivers[seat]}
            widthCqw={4.8}
            highlightLast={mj.phase !== 'roundEnd' && mj.lastDiscard?.seat === seat}
          />
        </div>
        {showBacks && (
          <div className="absolute flex items-end" style={{ left: '10cqw', bottom: '2.5cqw' }}>
            {hand.concealed.map((pai, i) => (
              <span
                key={i}
                className="inline-block leading-none"
                style={hasDrawn && i === hand.concealed.length - 1 ? { marginLeft: '1.2cqw' } : undefined}
              >
                <Tile pai={hand.masked ? '_' : pai} widthCqw={hand.masked ? 3.3 : 3.5} />
              </span>
            ))}
          </div>
        )}
        {hand.melds.length > 0 && (
          <div className="absolute flex items-end" style={{ right: '2.5cqw', bottom: '2.3cqw' }}>
            {hand.melds.map((m, i) => (
              <MeldView
                key={i}
                meld={m}
                widthCqw={3.5}
                highlight={rel === 0 && !!hintSel?.melds.has(i)}
                dim={rel === 0 && !!hintSel && !hintSel.melds.has(i)}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  const handTileW = Math.min(
    7.4,
    97 / (myHand.concealed.length + (myHand.drawn ? 1.25 : 0) || 14),
  );

  const claimAction = (action: 'ron' | 'pon' | 'chi' | 'kan', mianzi?: string[]) => {
    if (action === 'ron') {
      send({ type: 'claim', action: 'ron' });
    } else if (mianzi && mianzi.length > 1) {
      setMeldChoice({ action, mianzi, claim: true });
    } else {
      send({ type: 'claim', action, mianzi: mianzi?.[0] });
    }
  };

  return (
    <div
      className="w-full relative flex justify-center p-1.5 sm:p-2.5 rounded-3xl overflow-hidden select-none"
      style={{
        background: skin ? skin.deep : '#052e1b',
        ...(skin ? {
          '--skin-alt': skin.surfaceAlt, '--skin-deep': skin.deep,
          '--skin-text': skin.text, '--skin-muted': skin.textMuted,
        } as React.CSSProperties : {}),
      }}
    >
      {/* Centred column: table is exactly 100cqw square. Width is
          the smallest of 600px, the available width, and what the
          remaining viewport height allows: below the table sit the
          action bar (42px), yaku hints + ukeire + needed-tiles rows
          (~82px), gaps and the hand (0.091 x table width), plus
          MainGame chrome (header + compact player bar + padding,
          ~104px) and the board border frame (~32px) — 316px of
          fixed height with
          slack, divided by 1.1 for the hand. dvh tracks iPad
          Safari's address bar, so the hand stays on screen in
          landscape too (Kotaro, 2026-12-14). */}
      <div
        className="mx-auto flex flex-col gap-1"
        style={{
          containerType: 'inline-size',
          width: 'min(600px, 100%, max(240px, calc((100dvh - 316px) / 1.1)))',
        }}
      >
        {/* Square table: self bottom, shimocha right, toimen top,
            kamicha left. */}
        <div
          className="relative w-full aspect-square rounded-[5cqw] overflow-hidden shadow-inner"
          style={{
            background: skin
              ? `radial-gradient(ellipse at center, ${skin.surfaceAlt} 0%, ${skin.surface} 55%, ${skin.deep} 100%)`
              : 'radial-gradient(ellipse at center, #177a4c 0%, #0e5c38 55%, #083d24 100%)',
          }}
        >
          {[0, 1, 2, 3].map((rel) => seatLayer(rel))}
          {[0, 1, 2, 3].map((rel) => seatPlate(rel))}

          {/* Centre: round / honba / sticks / wall / dora */}
          <div
            className={`absolute z-10 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl px-1 py-1 flex flex-col items-center gap-0.5 shadow-inner text-center ${skin ? 'bg-[var(--skin-alt)] text-[var(--skin-text)]' : 'bg-slate-950/55 text-white'}`}
            style={{ width: '22.5cqw' }}
          >
            <span className="font-black tracking-wider leading-none" style={{ fontSize: 'clamp(13px, 4.8cqw, 22px)' }}>
              {formatStr(t.mj_round, { wind: winds[mj.bakaze], kyoku: mj.kyoku })}
            </span>
            <span className={`font-bold leading-tight ${skin ? 'text-[var(--skin-muted)]' : 'text-slate-300'}`} style={{ fontSize: 'clamp(8px, 2.7cqw, 12px)' }}>
              {formatStr(t.mj_honba, { n: mj.honba })} · {formatStr(t.mj_sticks, { n: mj.riichiSticks })}
            </span>
            <span className={`font-bold leading-tight ${skin ? 'text-[var(--skin-muted)]' : 'text-slate-300'}`} style={{ fontSize: 'clamp(8px, 2.7cqw, 12px)' }}>
              {formatStr(t.mj_wall, { n: mj.wallCount ?? 0 })}
            </span>
            <div className="flex items-center gap-1">
              <span className={`font-black ${skin?.isLight ? 'text-amber-700' : 'text-amber-300'}`} style={{ fontSize: 'clamp(8px, 2.7cqw, 12px)' }}>{t.mj_dora}</span>
              {mj.doraIndicators.map((pai, i) => <Tile key={i} pai={pai} widthCqw={3.1} />)}
            </div>
            {result?.uraIndicators && result.uraIndicators.length > 0 && (
              <div className="flex items-center gap-1">
                <span className="font-black text-sky-300" style={{ fontSize: 'clamp(8px, 2.7cqw, 12px)' }}>{t.mj_ura}</span>
                {result.uraIndicators.map((pai, i) => <Tile key={i} pai={pai} widthCqw={3.1} />)}
              </div>
            )}
          </div>
        </div>

      {/* Action bar */}
      <div className="shrink-0 min-h-[42px] flex items-center justify-center gap-1.5 flex-wrap px-1">
        {meldChoice ? (
          <>
            <span className={`text-[11px] font-black ${skin ? 'text-[var(--skin-text)]' : 'text-white'}`}>{t.mj_chooseMeld}</span>
            {meldChoice.mianzi.map((mz) => (
              <button
                key={mz}
                type="button"
                onClick={() =>
                  meldChoice.claim
                    ? send({ type: 'claim', action: meldChoice.action, mianzi: mz })
                    : send({ type: 'kan', mianzi: mz })}
                className={`rounded-xl px-2 py-1.5 cursor-pointer active:scale-95 transition ${skin ? 'bg-[var(--skin-alt)]' : 'bg-slate-900/80 hover:bg-slate-800'}`}
              >
                <MeldView meld={parseHand(`,${mz}`).melds[0]} widthCqw={5.2} />
              </button>
            ))}
            {actionBtn(t.mj_cancel, () => setMeldChoice(null), 'bg-slate-700 hover:bg-slate-600')}
          </>
        ) : claimOpts && claimOpts.length > 0 ? (
          <>
            {mj.claim && <Tile pai={mj.claim.pai} widthCqw={6} highlight />}
            <span className={`text-[11px] font-black ${skin ? 'text-[var(--skin-text)]' : 'text-white'}`}>{t.mj_claimPrompt}</span>
            {claimOpts.map((o) =>
              o.action === 'ron'
                ? actionBtn(t.mj_ron, () => claimAction('ron'), 'bg-red-600 hover:bg-red-500', 'ron')
                : actionBtn(
                    o.action === 'pon' ? t.mj_pon : o.action === 'chi' ? t.mj_chi : t.mj_kan,
                    () => claimAction(o.action, o.mianzi),
                    'bg-indigo-600 hover:bg-indigo-500',
                    o.action,
                  ))}
            {actionBtn(t.mj_pass, () => send({ type: 'claim', action: 'pass' }), 'bg-slate-700 hover:bg-slate-600')}
            <span className="flex items-center gap-1">
              <span className="w-14 h-1.5 bg-slate-900/70 rounded-full overflow-hidden inline-block">
                <span
                  className={`block h-full transition-all duration-300 ${claimLeft <= 5 ? 'bg-red-400' : 'bg-amber-300'}`}
                  style={{ width: `${(claimLeft / CLAIM_SECONDS) * 100}%` }}
                />
              </span>
              <span className="text-[11px] font-black text-white font-mono">{claimLeft}</span>
            </span>
          </>
        ) : mj.phase === 'discard' && mj.turn === mySeat ? (
          <>
            {!result && (
              <span className={`text-[10px] sm:text-[11px] font-black rounded-full px-2 py-0.5 ${skin ? `bg-[var(--skin-alt)] ${skin.isLight ? 'text-amber-700' : 'text-amber-300'}` : 'text-amber-300 bg-slate-950/50'}`}>
                {riichiMode ? t.mj_riichiMode : t.mj_yourTurn}
                {typeof timeLeft === 'number' && timeLeft >= 0 ? ` (${timeLeft})` : ''}
              </span>
            )}
            {opts?.tsumo && actionBtn(t.mj_tsumo, () => send({ type: 'tsumo' }), 'bg-red-600 hover:bg-red-500')}
            {riichiDiscards.length > 0 && mj.riichi[mySeat] === 0 &&
              actionBtn(
                t.mj_riichi,
                () => setRiichiMode((v) => !v),
                riichiMode ? 'bg-amber-400 text-slate-900' : 'bg-amber-600 hover:bg-amber-500',
              )}
            {(opts?.kan?.length ?? 0) > 0 &&
              actionBtn(t.mj_kan, () => {
                const kan = opts?.kan ?? [];
                if (kan.length > 1) setMeldChoice({ action: 'kan', mianzi: kan, claim: false });
                else send({ type: 'kan', mianzi: kan[0] });
              }, 'bg-indigo-600 hover:bg-indigo-500')}
            {opts?.kyuushu &&
              actionBtn(t.mj_kyuushu, () => send({ type: 'kyuushu' }), 'bg-slate-700 hover:bg-slate-600')}
          </>
        ) : mj.phase === 'claim' && !claimOpts ? (
          <span className={`text-[10px] sm:text-[11px] font-bold rounded-full px-2 py-0.5 ${skin ? 'bg-[var(--skin-alt)] text-[var(--skin-text)]' : 'text-slate-200 bg-slate-950/50'}`}>
            {t.mj_waitingOthers}
          </span>
        ) : null}
      </div>

      {/* Yaku hints assist (server-computed from own hand only) */}
      {mj.yakuHints && !result && (
        <div className="shrink-0 px-0.5">
          <div className={`flex flex-col gap-0.5 rounded-xl px-2 py-1 ${skin ? 'bg-[var(--skin-alt)]' : 'bg-slate-950/45'}`}>
            <div className="flex items-center gap-1.5">
            <button
              type="button"
              title={showHints ? t.mj_hideHints : t.mj_showHints}
              aria-label={showHints ? t.mj_hideHints : t.mj_showHints}
              onClick={() => {
                const next = !showHints;
                setShowHints(next);
                safeStorage.setItem('mjYakuHints', next ? '1' : '0');
              }}
              className={`shrink-0 text-[11px] font-black cursor-pointer flex items-center gap-1 ${skin ? 'text-[var(--skin-text)]' : 'text-amber-200'}`}
            >
              <svg viewBox="0 0 24 24" className={`w-3 h-3 transition-transform ${showHints ? 'rotate-90' : ''}`} fill="currentColor" aria-hidden="true">
                <path d="M8 5l8 7-8 7z" />
              </svg>
              {t.mj_yakuHints}
            </button>
            {showHints && (
              <>
                <span className={`shrink-0 text-[10px] font-bold ${skin ? 'text-[var(--skin-muted)]' : 'text-slate-300'}`}>
                  {mj.yakuHints.waits
                    ? `${t.mj_tenpai} · ${t.mj_waits}`
                    : mj.yakuHints.shanten === 0
                      ? t.mj_tenpai
                      : mj.yakuHints.shanten > 0
                        ? formatStr(t.mj_shanten, { n: mj.yakuHints.shanten })
                        : ''}
                  {mj.yakuHints.dora > 0 ? ` · ${t.mj_dora}${mj.yakuHints.dora}` : ''}
                  {mj.yakuHints.furiten ? ` · ${t.mj_furiten}` : ''}
                </span>
                <span className="flex items-center gap-1 overflow-x-auto whitespace-nowrap">
                  {mj.yakuHints.waits?.map((w) => {
                    const selectable = (w.tileIndices?.length ?? 0) > 0
                      || (w.meldIndices?.length ?? 0) > 0;
                    const selected = selectedHint === `wait:${w.pai}`;
                    return (
                      <button
                        key={w.pai}
                        type="button"
                        title={t.mj_hintTiles}
                        aria-pressed={selected}
                        disabled={!selectable}
                        onClick={() => toggleHint(`wait:${w.pai}`)}
                        className={`inline-flex items-center gap-1 rounded-full bg-amber-400/90 text-slate-900 px-1.5 py-0 text-[11px] leading-tight font-black shrink-0 ${selectable ? 'cursor-pointer active:scale-95 transition' : 'cursor-default'} ${selected ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-900' : ''}`}
                      >
                        <Tile pai={w.pai} widthCqw={3.4} />
                        {w.yakuman ? (
                          <YakuName name={t.mj_yakuman} />
                        ) : w.yaku.length > 0 ? (
                          <span>
                            {w.yaku.map((y, yi) => (
                              <span key={yi}>
                                {yi > 0 ? '・' : ''}
                                <YakuName name={y.name} />
                              </span>
                            ))}
                            {` ${formatStr(t.mj_hanOnly, { n: w.han ?? 0 })}`}
                          </span>
                        ) : (
                          t.mj_yakuless
                        )}
                      </button>
                    );
                  })}
                  {mj.yakuHints.hints.map((h, i) => {
                    const id = `${h.key}-${i}`;
                    const selectable = (h.tileIndices?.length ?? 0) > 0
                      || (h.meldIndices?.length ?? 0) > 0
                      || (h.neededTiles?.length ?? 0) > 0
                      || (h.targetGroups?.length ?? 0) > 0;
                    const selected = selectedHint === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        title={t.mj_hintTiles}
                        aria-pressed={selected}
                        disabled={!selectable}
                        onClick={() => toggleHint(id)}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0 text-[11px] leading-tight font-bold shrink-0 border ${selectable ? 'cursor-pointer active:scale-95 transition' : 'cursor-default'} ${selected ? 'ring-2 ring-amber-300' : ''} ${
                          h.distance === 0
                            ? 'bg-emerald-500/85 border-emerald-300 text-white'
                            : skin
                              ? 'bg-[var(--skin-alt)] border-[var(--skin-muted)] text-[var(--skin-text)]'
                              : 'bg-slate-800/85 border-slate-600 text-slate-100'
                        }`}
                      >
                        <YakuName name={h.name} />
                        <span className="opacity-80">
                          {h.han >= 13
                            ? <YakuName name={t.mj_yakuman} />
                            : formatStr(t.mj_hanOnly, { n: h.han })}
                        </span>
                        <span className="opacity-80">
                          {formatStr(t.mj_yakuDistance, { n: h.distance })}
                        </span>
                      </button>
                    );
                  })}
                </span>
              </>
            )}
            </div>
            {showHints && mj.yakuHints.ukeire && mj.yakuHints.ukeire.tiles.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap py-0.5">
                <span className={`shrink-0 text-[10px] font-black ${skin ? 'text-[var(--skin-text)]' : 'text-sky-200'}`}>
                  {t.mj_ukeire}
                  <span className="opacity-80">
                    {` ${formatStr(t.mj_ukeireTotal, { n: mj.yakuHints.ukeire.total })}`}
                  </span>
                </span>
                {mj.yakuHints.ukeire.discards && mj.yakuHints.ukeire.discards.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 shrink-0">
                    <span className={`text-[10px] font-bold ${skin ? 'text-[var(--skin-muted)]' : 'text-slate-300'}`}>
                      {t.mj_ukeireDiscard}
                    </span>
                    {mj.yakuHints.ukeire.discards.map((pai) => (
                      <Tile key={pai} pai={pai} widthCqw={3.4} highlight />
                    ))}
                    <span className={`text-[10px] font-black ${skin ? 'text-[var(--skin-muted)]' : 'text-slate-300'}`}>→</span>
                  </span>
                )}
                {mj.yakuHints.ukeire.tiles.map((u) => (
                  <span
                    key={u.pai}
                    title={formatStr(t.mj_remaining, { n: u.remaining })}
                    className={`inline-flex items-center gap-0.5 shrink-0 ${u.remaining === 0 ? 'opacity-40' : ''}`}
                  >
                    <Tile pai={u.pai} widthCqw={3.4} />
                    <span className={`text-[10px] font-black ${skin ? 'text-[var(--skin-text)]' : 'text-slate-100'}`}>
                      ×{u.remaining}
                    </span>
                  </span>
                ))}
              </div>
            )}
            {showHints && selectedYakuHint
              && (selectedYakuHint.targetGroups?.length ?? 0) > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap py-0.5">
                <span className={`shrink-0 text-[11px] leading-tight font-black ${skin ? 'text-[var(--skin-text)]' : 'text-amber-200'}`}>
                  <YakuName name={selectedYakuHint.name} />
                  <span className="opacity-80">
                    {` ${t.mj_targetCombination}`}
                    {selectedYakuHint.distance > 0
                      ? ` · ${formatStr(t.mj_neededTiles, { n: selectedYakuHint.distance })}`
                      : ''}
                  </span>
                </span>
                {selectedYakuHint.targetGroups!.map((group, gi) => (
                  <span
                    key={gi}
                    className="inline-flex items-center gap-[1px] shrink-0 rounded-md bg-black/25 px-0.5 py-[1px]"
                  >
                    {group.tiles.map((slot, si) => (
                      <span
                        key={si}
                        title={slot.have
                          ? undefined
                          : formatStr(t.mj_remaining, { n: slot.remaining ?? 0 })}
                        className={`inline-flex items-center gap-0.5 shrink-0 ${!slot.have && slot.remaining === 0 ? 'opacity-50' : ''}`}
                      >
                        <Tile pai={slot.pai} widthCqw={3.2} ghost={!slot.have} />
                        {!slot.have && (
                          <span className={`text-[10px] font-black ${skin ? 'text-[var(--skin-text)]' : 'text-amber-100'}`}>
                            ×{slot.remaining ?? 0}
                          </span>
                        )}
                      </span>
                    ))}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Own hand, below the table. Tiles stay full-brightness
          when it is not your turn (readability); discardTile
          itself guards non-playable taps. */}
      <div className="shrink-0 flex items-end justify-center px-0.5 pb-0.5">
        <div className="flex items-end justify-center max-w-full" style={{ gap: '0.3cqw' }}>
          {myHand.concealed.map((pai, i) => {
            const playable = mj.phase === 'discard' && mj.turn === mySeat
              && (riichiMode ? riichiDiscards.includes(pai) : discards.includes(pai));
            const inSel = hintSel?.tiles.has(i) ?? false;
            return (
              <Tile
                key={i}
                pai={pai}
                widthCqw={handTileW}
                hoverLift={playable}
                highlight={(riichiMode && playable) || inSel}
                lifted={inSel}
                dim={!!hintSel && !inSel}
                onClick={() => discardTile(pai, false)}
              />
            );
          })}
          {myHand.drawn && (
            <span className="inline-block leading-none" style={{ marginLeft: '1.2cqw' }}>
              <Tile
                pai={myHand.drawn}
                widthCqw={handTileW}
                hoverLift={
                  mj.phase === 'discard' && mj.turn === mySeat
                  && (riichiMode ? riichiDiscards : discards).includes(myHand.drawn)
                }
                highlight={
                  (riichiMode && riichiDiscards.includes(myHand.drawn))
                  || (hintSel?.tiles.has(myHand.concealed.length) ?? false)
                }
                lifted={hintSel?.tiles.has(myHand.concealed.length) ?? false}
                dim={!!hintSel && !hintSel.tiles.has(myHand.concealed.length)}
                onClick={() => discardTile(myHand.drawn as string, true)}
              />
            </span>
          )}
        </div>
      </div>
      </div>

      {/* Round result overlay */}
      {result && (
        <div className="absolute inset-0 z-20 bg-slate-950/78 backdrop-blur-[2px] flex items-center justify-center p-3 overflow-y-auto">
          <div className="w-full max-w-md bg-slate-900/95 border border-emerald-500/40 rounded-3xl p-4 flex flex-col gap-3 text-white shadow-2xl my-auto">
            <h3 className="text-center text-lg font-black tracking-wider">
              {result.type === 'tsumo'
                ? t.mj_tsumo
                : result.type === 'ron'
                  ? t.mj_ron
                  : result.name
                    ? <YakuName name={result.name} />
                    : t.mj_nextRound}
            </h3>
            {result.winners.map((w, wi) => {
              const hand = parseHand(w.hand);
              const wp = playerOf(w.seat);
              return (
                <div key={wi} className="bg-slate-800/80 rounded-2xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm truncate">
                      {wp?.name || `P${w.seat + 1}`}
                      {w.fromSeat !== undefined && (
                        <span className="text-slate-400 font-bold text-[11px] ml-1.5">
                          {formatStr(t.mj_from, { name: playerOf(w.fromSeat)?.name || `P${w.fromSeat + 1}` })}
                        </span>
                      )}
                    </span>
                    <span className="font-black text-amber-300 text-sm shrink-0">
                      {w.yakuman
                        ? <><YakuName name={t.mj_yakuman} />{w.yakuman > 1 ? ` ×${w.yakuman}` : ''}</>
                        : formatStr(t.mj_hanFu, { han: w.han ?? 0, fu: w.fu ?? 0 })}
                      {' · '}
                      {formatStr(t.mj_points, { n: w.points.toLocaleString() })}
                    </span>
                  </div>
                  <div className="flex items-end flex-wrap">
                    {hand.concealed.map((pai, i) => <Tile key={i} pai={pai} widthCqw={5.4} />)}
                    {hand.melds.map((m, i) => <MeldView key={i} meld={m} widthCqw={5.4} />)}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {w.yaku.map((y, i) => (
                      <span key={i} className="text-[12px] leading-tight font-bold bg-emerald-900/80 border border-emerald-600/50 rounded-full px-2 py-0.5">
                        <YakuName name={y.name} /> {typeof y.han === 'number' ? `${y.han}` : y.han}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            {result.tenpai && (
              <div className="flex flex-wrap gap-1 justify-center">
                {result.tenpai.map((tp, seat) => (
                  <span
                    key={seat}
                    className={`text-[11px] font-bold rounded-full px-2 py-0.5 border ${tp ? 'bg-amber-500/20 border-amber-400/60 text-amber-200' : 'bg-slate-800 border-slate-600 text-slate-400'}`}
                  >
                    {playerOf(seat)?.name || `P${seat + 1}`}: {tp ? t.mj_tenpai : t.mj_noten}
                  </span>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              {[0, 1, 2, 3].map((seat) => {
                const delta = result.scoreDelta[seat] ?? 0;
                const rank = result.finalRanking ? result.finalRanking.indexOf(seat) + 1 : null;
                return (
                  <div key={seat} className="bg-slate-800/70 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">
                      {rank ? `${rank}. ` : ''}{playerOf(seat)?.name || `P${seat + 1}`}
                    </span>
                    <span className="text-xs font-black font-mono shrink-0">
                      {result.scoresAfter[seat].toLocaleString()}
                      <span className={delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-rose-400' : 'text-slate-400'}>
                        {delta !== 0 ? ` (${delta > 0 ? '+' : ''}${delta.toLocaleString()})` : ''}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            {opts?.nextRound && (
              <button
                type="button"
                onClick={() => send({ type: 'nextRound' })}
                className="w-full py-3 btn-accent font-black rounded-2xl shadow-xl cursor-pointer active:scale-[0.98] transition text-sm uppercase tracking-wider"
              >
                {result.hanchanOver ? t.mj_finalResult : t.mj_nextRound}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
