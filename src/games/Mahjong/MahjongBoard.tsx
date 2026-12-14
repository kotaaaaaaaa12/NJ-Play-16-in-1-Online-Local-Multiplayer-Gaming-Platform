import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Color, GameState, MahjongDiscard } from '../../types';
import { useLanguage, formatStr } from '../../lib/i18n';
import {
  MahjongMovePayload,
  ParsedMeld,
  SEAT_COLORS,
  parseHand,
  seatWind,
  tileImgSrc,
} from './MahjongLogic';
import { themedSkinTokens } from '../../store/boardThemes';
import { safeStorage } from '../../services/storage';

// Mahjong hanchan board. The server masks state per viewer
// (state.mahjong.mySeat / myOptions); this component only renders
// what it is given and sends move payloads up. Layout is built for a
// portrait phone inside the square board wrapper: opponents on
// top/left/right (no rotation, readability first), own river, action
// bar and hand at the bottom. Tile sizes use container-query units
// (cqw) so everything scales with the board width.

interface MahjongBoardProps {
  gameState: GameState;
  myColor: Color | null;
  onMahjongMove?: (move: MahjongMovePayload) => void;
  timeLeft?: number;
  boardTheme?: string;
}

const CLAIM_SECONDS = 15;

function Tile({
  pai,
  widthCqw,
  sideways = false,
  dim = false,
  highlight = false,
  onClick,
  disabled = false,
  title,
}: {
  key?: React.Key;
  pai: string;
  widthCqw: number;
  sideways?: boolean;
  dim?: boolean;
  highlight?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
}) {
  const img = (
    <img
      src={tileImgSrc(pai)}
      alt={pai}
      draggable={false}
      className={`block select-none ${dim ? 'opacity-40' : ''} ${highlight ? 'ring-2 ring-amber-300 rounded-[2px]' : ''}`}
      style={
        sideways
          ? {
              width: `${widthCqw}cqw`,
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%) rotate(90deg)',
            }
          : { width: `${widthCqw}cqw` }
      }
    />
  );
  const inner = sideways ? (
    <span
      className="relative inline-block shrink-0"
      style={{ width: `${widthCqw * 1.333}cqw`, height: `${widthCqw}cqw` }}
    >
      {img}
    </span>
  ) : (
    img
  );
  if (!onClick) return <span className="inline-block shrink-0 leading-none">{inner}</span>;
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`shrink-0 leading-none transition-transform ${disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer hover:-translate-y-1 active:translate-y-0'}`}
    >
      {inner}
    </button>
  );
}

function MeldView({ meld, widthCqw }: { key?: React.Key; meld: ParsedMeld; widthCqw: number }) {
  return (
    <span className="inline-flex items-end gap-[1px] mx-[2px] align-bottom">
      {meld.tiles.map((pai, i) => {
        const isCalled = i === meld.calledIndex;
        // Ankan: outer tiles face down.
        const faceDown = meld.calledIndex === -1 && meld.tiles.length === 4 && (i === 0 || i === 3);
        return (
          <span key={i} className="relative inline-flex items-end">
            <Tile pai={faceDown ? '_' : pai} widthCqw={widthCqw} sideways={isCalled} />
            {isCalled && meld.addedTile && (
              <span className="absolute left-1/2 -translate-x-1/2" style={{ bottom: `${widthCqw * 0.95}cqw` }}>
                <Tile pai={meld.addedTile} widthCqw={widthCqw} sideways />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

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
      className="grid gap-[1px] w-fit"
      style={{ gridTemplateColumns: `repeat(6, ${widthCqw * 1.34}cqw)` }}
    >
      {river.map((d, i) => (
        <span key={i} className="flex items-center justify-center" style={{ height: `${widthCqw * 1.34}cqw` }}>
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

  const parsedHands = useMemo(() => {
    if (!mj) return [];
    return mj.hands.map((h, seat) =>
      parseHand(h, seat === mySeat && mj.phase === 'discard' ? mj.drawnTile : null));
  }, [mj, mySeat]);

  if (!mj) {
    return (
      <div className={`w-full h-full flex items-center justify-center text-sm font-bold rounded-3xl ${skin ? '' : 'bg-emerald-950 text-white'}`} style={skin ? { backgroundColor: skin.surface, color: skin.text } : undefined}>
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

  const playerHeader = (seat: number, align: 'left' | 'center' | 'right') => {
    const p = playerOf(seat);
    const isTurn = mj.phase === 'discard' && mj.turn === seat;
    return (
      <div
        className={`flex items-center gap-1.5 ${skin ? '' : 'text-white'} ${align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start'}`}
        style={skin ? { color: skin.text } : undefined}
      >
        <span
          className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[11px] font-black shrink-0 ${seat === mj.dealer ? 'bg-amber-400 text-slate-900' : skin ? 'bg-[var(--skin-alt)] text-[var(--skin-text)]' : 'bg-slate-800 text-slate-200'}`}
          title={seat === mj.dealer ? t.mj_dealer : undefined}
        >
          {winds[seatWind(seat, mj.dealer)]}
        </span>
        <span className={`text-[11px] sm:text-xs font-bold truncate max-w-[24cqw] ${isTurn ? (skin?.isLight ? 'text-amber-700' : 'text-amber-300') : ''}`}>
          {p?.name || `P${seat + 1}`}
        </span>
        <span className="text-[11px] sm:text-xs font-black font-mono">{mj.scores[seat].toLocaleString()}</span>
        {mj.riichi[seat] > 0 && (
          <span className="inline-block w-6 h-[5px] rounded-full bg-slate-100 relative shrink-0" title={t.mj_riichi}>
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px] rounded-full bg-red-500" />
          </span>
        )}
      </div>
    );
  };

  const opponentBlock = (seat: number, align: 'left' | 'center' | 'right') => {
    const hand = parsedHands[seat];
    return (
      <div className={`flex flex-col gap-1 ${align === 'center' ? 'items-center' : align === 'right' ? 'items-end' : 'items-start'}`}>
        {playerHeader(seat, align)}
        <div className={`flex items-end flex-wrap ${align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start'}`}>
          {hand.masked
            ? hand.concealed.map((_, i) => <Tile key={i} pai="_" widthCqw={3.2} />)
            : hand.concealed.map((pai, i) => <Tile key={i} pai={pai} widthCqw={3.6} />)}
          {hand.melds.map((m, i) => <MeldView key={i} meld={m} widthCqw={3.6} />)}
        </div>
        <RiverView
          river={mj.rivers[seat]}
          widthCqw={4.4}
          highlightLast={mj.phase !== 'roundEnd' && mj.lastDiscard?.seat === seat}
        />
      </div>
    );
  };

  const handTileW = 97 / (myHand.concealed.length + (myHand.drawn ? 1.25 : 0) || 14);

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
      className="w-full h-full relative flex flex-col gap-1 p-1.5 sm:p-2.5 rounded-3xl overflow-hidden select-none"
      style={{
        containerType: 'inline-size',
        background: skin
          ? `radial-gradient(ellipse at center, ${skin.surfaceAlt} 0%, ${skin.surface} 55%, ${skin.deep} 100%)`
          : 'radial-gradient(ellipse at center, #177a4c 0%, #0e5c38 55%, #083d24 100%)',
        ...(skin ? {
          '--skin-alt': skin.surfaceAlt, '--skin-text': skin.text, '--skin-muted': skin.textMuted,
        } as React.CSSProperties : {}),
      }}
    >
      {/* Top opponent */}
      <div className="shrink-0">{opponentBlock(seatAt(2), 'center')}</div>

      {/* Middle: left / center info / right */}
      <div className="flex-1 min-h-0 flex items-start justify-between gap-1">
        <div className="w-[31%] shrink-0">{opponentBlock(seatAt(3), 'left')}</div>
        <div className={`flex-1 flex flex-col items-center gap-1 pt-1 ${skin ? 'text-[var(--skin-text)]' : 'text-white'}`}>
          <div className={`rounded-2xl px-2.5 py-1.5 flex flex-col items-center gap-0.5 shadow-inner ${skin ? 'bg-[var(--skin-alt)]' : 'bg-slate-950/55'}`}>
            <span className="text-sm sm:text-lg font-black tracking-wider leading-none">
              {formatStr(t.mj_round, { wind: winds[mj.bakaze], kyoku: mj.kyoku })}
            </span>
            <span className={`text-[10px] sm:text-[11px] font-bold leading-none ${skin ? 'text-[var(--skin-muted)]' : 'text-slate-300'}`}>
              {formatStr(t.mj_honba, { n: mj.honba })} · {formatStr(t.mj_sticks, { n: mj.riichiSticks })}
            </span>
            <span className={`text-[10px] sm:text-[11px] font-bold leading-none ${skin ? 'text-[var(--skin-muted)]' : 'text-slate-300'}`}>
              {formatStr(t.mj_wall, { n: mj.wallCount ?? 0 })}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className={`text-[10px] font-black ${skin?.isLight ? 'text-amber-700' : 'text-amber-300'}`}>{t.mj_dora}</span>
            {mj.doraIndicators.map((pai, i) => <Tile key={i} pai={pai} widthCqw={5} />)}
          </div>
          {result?.uraIndicators && result.uraIndicators.length > 0 && (
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-black text-sky-300">{t.mj_ura}</span>
              {result.uraIndicators.map((pai, i) => <Tile key={i} pai={pai} widthCqw={5} />)}
            </div>
          )}
          {mj.phase === 'discard' && mj.turn === mySeat && !result && (
            <span className={`text-[10px] sm:text-[11px] font-black rounded-full px-2 py-0.5 ${skin ? `bg-[var(--skin-alt)] ${skin.isLight ? 'text-amber-700' : 'text-amber-300'}` : 'text-amber-300 bg-slate-950/50'}`}>
              {riichiMode ? t.mj_riichiMode : t.mj_yourTurn}
              {typeof timeLeft === 'number' && timeLeft >= 0 ? ` (${timeLeft})` : ''}
            </span>
          )}
          {mj.phase === 'claim' && !claimOpts && (
            <span className={`text-[10px] sm:text-[11px] font-bold rounded-full px-2 py-0.5 ${skin ? 'bg-[var(--skin-alt)] text-[var(--skin-text)]' : 'text-slate-200 bg-slate-950/50'}`}>
              {t.mj_waitingOthers}
            </span>
          )}
        </div>
        <div className="w-[31%] shrink-0">{opponentBlock(seatAt(1), 'right')}</div>
      </div>

      {/* Own river + melds + header */}
      <div className="shrink-0 flex items-end justify-between gap-2 px-0.5">
        <RiverView
          river={mj.rivers[mySeat]}
          widthCqw={4.8}
          highlightLast={mj.phase !== 'roundEnd' && mj.lastDiscard?.seat === mySeat}
        />
        <div className="flex flex-col items-end gap-1">
          {playerHeader(mySeat, 'right')}
          <div className="flex items-end flex-wrap justify-end">
            {myHand.melds.map((m, i) => <MeldView key={i} meld={m} widthCqw={5} />)}
          </div>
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
        ) : null}
      </div>

      {/* Yaku hints assist (server-computed from own hand only) */}
      {mj.yakuHints && !result && (
        <div className="shrink-0 px-0.5">
          <div className={`flex items-center gap-1.5 rounded-xl px-2 py-1 ${skin ? 'bg-[var(--skin-alt)]' : 'bg-slate-950/45'}`}>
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
                <span className="flex items-center gap-1 overflow-x-auto whitespace-nowrap py-0.5">
                  {mj.yakuHints.waits?.map((w) => (
                    <span
                      key={w.pai}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-400/90 text-slate-900 px-1.5 py-0.5 text-[10px] font-black shrink-0"
                    >
                      <Tile pai={w.pai} widthCqw={3.4} />
                      {w.yakuman
                        ? t.mj_yakuman
                        : w.yaku.length > 0
                          ? `${w.yaku.map((y) => y.name).join('・')} ${formatStr(t.mj_hanOnly, { han: w.han ?? 0 })}`
                          : t.mj_yakuless}
                    </span>
                  ))}
                  {mj.yakuHints.hints.map((h, i) => (
                    <span
                      key={`${h.key}-${i}`}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 border ${
                        h.distance === 0
                          ? 'bg-emerald-500/85 border-emerald-300 text-white'
                          : skin
                            ? 'bg-[var(--skin-alt)] border-[var(--skin-muted)] text-[var(--skin-text)]'
                            : 'bg-slate-800/85 border-slate-600 text-slate-100'
                      }`}
                    >
                      {h.name}
                      <span className="opacity-80">
                        {h.han >= 13 ? t.mj_yakuman : formatStr(t.mj_hanOnly, { han: h.han })}
                      </span>
                      <span className="opacity-80">
                        {formatStr(t.mj_yakuDistance, { n: h.distance })}
                      </span>
                    </span>
                  ))}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Own hand */}
      <div className="shrink-0 flex items-end justify-center px-0.5 pb-0.5">
        <div className="flex items-end flex-1 max-w-full">
          {myHand.concealed.map((pai, i) => {
            const playable = riichiMode ? riichiDiscards.includes(pai) : discards.includes(pai);
            return (
              <span key={i} className="flex-1 min-w-0">
                <Tile
                  pai={pai}
                  widthCqw={handTileW}
                  disabled={mj.phase !== 'discard' || mj.turn !== mySeat || !playable}
                  highlight={riichiMode && playable}
                  onClick={() => discardTile(pai, false)}
                />
              </span>
            );
          })}
          {myHand.drawn && (
            <span className="flex-1 min-w-0 ml-[1.2cqw]">
              <Tile
                pai={myHand.drawn}
                widthCqw={handTileW}
                disabled={
                  mj.phase !== 'discard' || mj.turn !== mySeat
                  || !(riichiMode ? riichiDiscards : discards).includes(myHand.drawn)
                }
                highlight={riichiMode && riichiDiscards.includes(myHand.drawn)}
                onClick={() => discardTile(myHand.drawn as string, true)}
              />
            </span>
          )}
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
                  : result.name || t.mj_nextRound}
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
                        ? `${t.mj_yakuman}${w.yakuman > 1 ? ` ×${w.yakuman}` : ''}`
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
                      <span key={i} className="text-[11px] font-bold bg-emerald-900/80 border border-emerald-600/50 rounded-full px-2 py-0.5">
                        {y.name} {typeof y.han === 'number' ? `${y.han}` : y.han}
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
