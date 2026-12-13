// Chess board-image presets (v1.4.16) — board art from lichess-org/lila
// (public/images/board/ and public/images/board/svg/; 3D boards excluded
// per Kotaro, 2026-12-14). 'default' is the free flat green/cream board
// rendered in code, identical to the pre-v1.4.16 look; every lichess
// board costs 5000 coins in the shop, like the piece presets.

// NOTE (2026-12-14): raster boards are stored as SVG files wrapping a
// base64 data-URI <image>. The GitHub snapshot push used for this repo
// only accepts UTF-8 text, so raw JPG/PNG cannot be pushed; the wrap
// is invisible in the browser (background-image / <img> render the
// embedded raster) at +33% file size.

import type { Translations } from '../lib/i18n';

export interface ChessBoardPreset {
  key: string;
  name: string;
  nameKey: keyof Translations;
  price: number;
  /** Board image extension in public/chess/boards/; null = code-rendered. */
  ext: 'svg' | 'png' | 'svg' | null;
  /** Attribution shown under the item in the shop. */
  attribution?: string;
}

export const CHESS_BOARD_PRESET_PRICE = 5000;
export const CHESS_BOARD_PRESET_DEFAULT = 'default';

export const CHESS_BOARD_PRESETS_LIST: ChessBoardPreset[] = [
  { key: 'default', name: 'Classic Green', nameKey: 'product_chessboard_default', price: 0, ext: null },
  { key: 'blue-marble', name: 'Blue Marble', nameKey: 'product_chessboard_blue_marble', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'blue', name: 'Blue', nameKey: 'product_chessboard_blue', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'blue2', name: 'Blue 2', nameKey: 'product_chessboard_blue2', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'blue3', name: 'Blue 3', nameKey: 'product_chessboard_blue3', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'brown', name: 'Brown', nameKey: 'product_chessboard_brown', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'canvas2', name: 'Canvas', nameKey: 'product_chessboard_canvas2', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'green-plastic', name: 'Green Plastic', nameKey: 'product_chessboard_green_plastic', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'green', name: 'Green', nameKey: 'product_chessboard_green', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'grey', name: 'Grey', nameKey: 'product_chessboard_grey', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'horsey', name: 'Horsey', nameKey: 'product_chessboard_horsey', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'ic', name: 'IC', nameKey: 'product_chessboard_ic', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'leather', name: 'Leather', nameKey: 'product_chessboard_leather', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'maple', name: 'Maple', nameKey: 'product_chessboard_maple', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'maple2', name: 'Maple 2', nameKey: 'product_chessboard_maple2', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'marble', name: 'Marble', nameKey: 'product_chessboard_marble', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'metal', name: 'Metal', nameKey: 'product_chessboard_metal', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'olive', name: 'Olive', nameKey: 'product_chessboard_olive', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'pink-pyramid', name: 'Pink', nameKey: 'product_chessboard_pink_pyramid', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'purple-diag', name: 'Purple Diagonal', nameKey: 'product_chessboard_purple_diag', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'purple', name: 'Purple', nameKey: 'product_chessboard_purple', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'wood', name: 'Wood', nameKey: 'product_chessboard_wood', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'wood2', name: 'Wood 2', nameKey: 'product_chessboard_wood2', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'wood3', name: 'Wood 3', nameKey: 'product_chessboard_wood3', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'wood4', name: 'Wood 4', nameKey: 'product_chessboard_wood4', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
  { key: 'chessboart', name: 'Chessboart', nameKey: 'product_chessboard_chessboart', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'Michał Fudalej · CC BY-NC-SA 4.0' },
  { key: 'newspaper', name: 'Newspaper', nameKey: 'product_chessboard_newspaper', price: CHESS_BOARD_PRESET_PRICE, ext: 'svg', attribution: 'lichess (lila) · AGPLv3+' },
];

/** Board image for a preset, or null for the code-rendered default.
 *  Unknown keys fall back to default. */
export function chessBoardPresetSrc(preset: string): string | null {
  const p = CHESS_BOARD_PRESETS_LIST.find((x) => x.key === preset) ?? CHESS_BOARD_PRESETS_LIST[0];
  return p.ext ? `/chess/boards/${p.key}.${p.ext}` : null;
}

export function chessBoardPresetByKey(preset: string): ChessBoardPreset {
  return CHESS_BOARD_PRESETS_LIST.find((x) => x.key === preset) ?? CHESS_BOARD_PRESETS_LIST[0];
}
