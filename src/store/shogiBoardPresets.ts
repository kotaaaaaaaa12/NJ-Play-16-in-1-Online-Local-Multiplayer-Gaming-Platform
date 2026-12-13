// Shogi board presets (v1.4.16) — board art from lishogi
// (WandererXII/lishogi, ui/@build/static/assets/images/boards/).
// 'default' is the free code-rendered wood board, identical to the
// pre-v1.4.16 look. The dobutsu board is NOT included: lishogi's
// COPYING.md lists it as all-rights-reserved (permission granted to
// lishogi only), so it cannot be redistributed here. Image boards
// carry an ext and live in
// public/shogi/boards/; the four colour boards (blue/gray/natural/
// orange) have no image upstream and are rendered from boardColor /
// lineColor. Every non-default board costs 5000 coins in the shop,
// like the piece presets.

// NOTE (2026-12-14): raster boards are stored as SVG files wrapping a
// base64 data-URI <image>. The GitHub snapshot push used for this repo
// only accepts UTF-8 text, so raw JPG/PNG cannot be pushed; the wrap
// is invisible in the browser (background-image / <img> render the
// embedded raster) at +33% file size.

import type { Translations } from '../lib/i18n';

export interface ShogiBoardPreset {
  key: string;
  name: string;
  nameKey: keyof Translations;
  price: number;
  /** Board image extension in public/shogi/boards/; null = colour board. */
  ext: 'svg' | null;
  /** Cell colour for colour boards. */
  boardColor?: string;
  /** Grid-line colour for colour boards (shows through the 1px gaps). */
  lineColor?: string;
  /** Coordinate label colour on this board. */
  labelColor?: string;
  /** Grid-line colour drawn over image boards (default dark brown). */
  gridLineColor?: string;
  /** Colour boards with a chess-style checker pattern (blue/gray,
   *  lishogi draws no grid lines on these). */
  checkered?: boolean;
  /** Light-cell colour for checkered colour boards. */
  boardColorAlt?: string;
  /** Attribution shown under the item in the shop. */
  attribution?: string;
}

export const SHOGI_BOARD_PRESET_PRICE = 5000;
export const SHOGI_BOARD_PRESET_DEFAULT = 'default';

export const SHOGI_BOARD_PRESETS_LIST: ShogiBoardPreset[] = [
  { key: 'default', name: 'Classic Wood', nameKey: 'product_shogiboard_default', price: 0, ext: null },
  { key: 'kaya1', name: 'Kaya Wood', nameKey: 'product_shogiboard_kaya1', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#1a1a1a', attribution: 'lishogi · AGPLv3+' },
  { key: 'kaya2', name: 'Kaya Wood 2', nameKey: 'product_shogiboard_kaya2', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#1a1a1a', attribution: 'lishogi · AGPLv3+' },
  { key: 'kinkaku', name: 'Kinkaku-ji', nameKey: 'product_shogiboard_kinkaku', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#1a1a1a', attribution: 'lishogi · AGPLv3+' },
  { key: 'oak', name: 'Oak', nameKey: 'product_shogiboard_oak', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#1a1a1a', attribution: 'lishogi · AGPLv3+' },
  { key: 'painting1', name: 'Painting 1', nameKey: 'product_shogiboard_painting1', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#1a1a1a', attribution: 'lishogi · AGPLv3+' },
  { key: 'painting2', name: 'Painting 2', nameKey: 'product_shogiboard_painting2', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#1a1a1a', attribution: 'lishogi · AGPLv3+' },
  { key: 'space', name: 'Space', nameKey: 'product_shogiboard_space', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#eeeeee', gridLineColor: 'rgba(238,238,238,0.8)', attribution: 'lishogi · AGPLv3+' },
  { key: 'wood', name: 'Wood', nameKey: 'product_shogiboard_wood', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#1a1a1a', attribution: 'lishogi · AGPLv3+' },
  { key: 'wood1', name: 'Wood Alternative', nameKey: 'product_shogiboard_wood1', price: SHOGI_BOARD_PRESET_PRICE, ext: 'svg', labelColor: '#1a1a1a', attribution: 'lishogi · AGPLv3+' },
  { key: 'blue', name: 'Blue', nameKey: 'product_shogiboard_blue', price: SHOGI_BOARD_PRESET_PRICE, ext: null, boardColor: '#617a8e', boardColorAlt: '#99aec2', checkered: true, labelColor: '#eeeeee', attribution: 'lishogi · AGPLv3+' },
  { key: 'gray', name: 'Gray', nameKey: 'product_shogiboard_gray', price: SHOGI_BOARD_PRESET_PRICE, ext: null, boardColor: '#878787', boardColorAlt: '#d1d1d1', checkered: true, labelColor: '#eeeeee', attribution: 'lishogi · AGPLv3+' },
  { key: 'natural', name: 'Natural', nameKey: 'product_shogiboard_natural', price: SHOGI_BOARD_PRESET_PRICE, ext: null, boardColor: '#ffd890', lineColor: '#000000', labelColor: '#000000', attribution: 'lishogi · AGPLv3+' },
  { key: 'orange', name: 'Orange', nameKey: 'product_shogiboard_orange', price: SHOGI_BOARD_PRESET_PRICE, ext: null, boardColor: '#f4bf57', lineColor: '#000000', labelColor: '#000000', attribution: 'lishogi · AGPLv3+' },
];

/** Board image for a preset, or null for default / colour boards.
 *  Unknown keys fall back to default. */
export function shogiBoardPresetSrc(preset: string): string | null {
  const p = SHOGI_BOARD_PRESETS_LIST.find((x) => x.key === preset) ?? SHOGI_BOARD_PRESETS_LIST[0];
  return p.ext ? `/shogi/boards/${p.key}.${p.ext}` : null;
}

export function shogiBoardPresetByKey(preset: string): ShogiBoardPreset {
  return SHOGI_BOARD_PRESETS_LIST.find((x) => x.key === preset) ?? SHOGI_BOARD_PRESETS_LIST[0];
}
