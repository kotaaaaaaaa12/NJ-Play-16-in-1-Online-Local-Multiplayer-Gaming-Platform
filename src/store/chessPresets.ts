// Chess piece presets (v1.3.9) — art from lichess-org/lila
// (AGPL-3.0; piece files live in lila's public/piece/<set>/).
// All 41 non-3D sets are sold at 5000 coins each, including the
// CC BY-NC-SA sets — that call is Kotaro's decision (2026-12-12):
// virtual coins bought/sold inside the game are not commercial use
// in this reading. Each entry carries its author + license +
// licenseUrl below for attribution display; the 'default' preset
// is the free Cburnett set already in public/chess/ (v1.2.14).
// lila's own cburnett files are identical, so they were not
// re-downloaded. Every preset set has 12 files
// (wK wQ wR wB wN wP bK bQ bR bB bN bP).

import type { Translations } from '../lib/i18n';

export interface ChessPreset {
  key: string;
  name: string;
  nameKey: keyof Translations;
  price: number;
  /** Piece-set author, for attribution display. */
  author: string;
  /** License short name, for attribution display. */
  license: string;
  /** URL of the license text (or lila COPYING.md if none given). */
  licenseUrl: string;
}

export const CHESS_PRESET_PRICE = 5000;
export const CHESS_PRESET_DEFAULT = 'default';

/** Friendly names are lila's own (modules/pref/src/main/PieceSet.scala). */
export const CHESS_PRESETS_LIST: ChessPreset[] = [
  { key: 'default', name: 'Cburnett', nameKey: 'product_chess_default' as keyof Translations, price: 0, author: 'Colin M.L. Burnett', license: 'GPLv2+', licenseUrl: 'https://www.gnu.org/licenses/gpl-2.0.txt' },
  { key: 'merida', name: 'Merida', nameKey: 'product_chess_merida' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Armando Hernandez Marroquin', license: 'GPLv2+', licenseUrl: 'https://www.gnu.org/licenses/gpl-2.0.txt' },
  { key: 'alpha', name: 'Alpha', nameKey: 'product_chess_alpha' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Eric Bentzen', license: '"free for personal non commercial use" (see zip)', licenseUrl: 'http://www.enpassant.dk/chess/downl/alpha.zip' },
  { key: 'pirouetti', name: 'Pirouetti', nameKey: 'product_chess_pirouetti' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'pirouetti', license: 'AGPLv3+', licenseUrl: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { key: 'chessnut', name: 'Chessnut', nameKey: 'product_chess_chessnut' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Alexis Luengas', license: 'Apache 2.0', licenseUrl: 'https://github.com/LexLuengas/chessnut-pieces/blob/master/LICENSE.txt' },
  { key: 'chess7', name: 'Chess7', nameKey: 'product_chess_chess7' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Style-7', license: '"freeware"', licenseUrl: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { key: 'reillycraig', name: 'Reillycraig', nameKey: 'product_chess_reillycraig' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Reilly Craig', license: 'Unknown', licenseUrl: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { key: 'companion', name: 'Companion', nameKey: 'product_chess_companion' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'David L. Brown', license: '"freeware"', licenseUrl: 'http://www.enpassant.dk/chess/fonteng.htm#GC' },
  { key: 'riohacha', name: 'Riohacha', nameKey: 'product_chess_riohacha' as keyof Translations, price: CHESS_PRESET_PRICE, author: '', license: 'Unknown', licenseUrl: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { key: 'kosal', name: 'Kosal', nameKey: 'product_chess_kosal' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'lila authors (no exception row)', license: 'AGPLv3+ (lila default)', licenseUrl: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { key: 'leipzig', name: 'Leipzig', nameKey: 'product_chess_leipzig' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Armando Hernandez Marroquin', license: '"freeware"', licenseUrl: 'http://www.enpassant.dk/chess/fonteng.htm#LEIPZIG' },
  { key: 'fantasy', name: 'Fantasy', nameKey: 'product_chess_fantasy' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Maurizio Monge', license: 'MIT', licenseUrl: 'https://github.com/maurimo/chess-art/blob/main/LICENSE' },
  { key: 'spatial', name: 'Spatial', nameKey: 'product_chess_spatial' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Maurizio Monge', license: 'MIT', licenseUrl: 'https://github.com/maurimo/chess-art/blob/main/LICENSE' },
  { key: 'celtic', name: 'Celtic', nameKey: 'product_chess_celtic' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Maurizio Monge', license: 'MIT', licenseUrl: 'https://github.com/maurimo/chess-art/blob/main/LICENSE' },
  { key: 'california', name: 'California', nameKey: 'product_chess_california' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Jerry S.', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'caliente', name: 'Caliente', nameKey: 'product_chess_caliente' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'avi', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'pixel', name: 'Pixel', nameKey: 'product_chess_pixel' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'therealqtpi', license: 'AGPLv3+', licenseUrl: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { key: 'firi', name: 'Firi', nameKey: 'product_chess_firi' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'James Faure', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
  { key: 'rhosgfx', name: 'Rhosgfx', nameKey: 'product_chess_rhosgfx' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'RhosGFX', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  { key: 'maestro', name: 'Maestro', nameKey: 'product_chess_maestro' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'sadsnake1', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'fresca', name: 'Fresca', nameKey: 'product_chess_fresca' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'sadsnake1', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'cardinal', name: 'Cardinal', nameKey: 'product_chess_cardinal' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'sadsnake1', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'gioco', name: 'Gioco', nameKey: 'product_chess_gioco' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'sadsnake1', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'tatiana', name: 'Tatiana', nameKey: 'product_chess_tatiana' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'sadsnake1', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'staunty', name: 'Staunty', nameKey: 'product_chess_staunty' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'sadsnake1', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'cooke', name: 'Cooke', nameKey: 'product_chess_cooke' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'fejfar', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'papercut', name: 'Papercut', nameKey: 'product_chess_papercut' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Nikolay Anzarov', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
  { key: 'minimal-warmth', name: 'Minimal Warmth', nameKey: 'product_chess_minimal_warmth' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'blunder_reign', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'governor', name: 'Governor', nameKey: 'product_chess_governor' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'lila authors (no exception row)', license: 'AGPLv3+ (lila default)', licenseUrl: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { key: 'dubrovny', name: 'Dubrovny', nameKey: 'product_chess_dubrovny' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'sadsnake1', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'shahi-ivory-brown', name: 'Shahi Ivory Brown', nameKey: 'product_chess_shahi_ivory_brown' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Tamer Karatekin', license: 'Free for personal and commercial use, but non-derivative non-modify license — Şahî Chess & Shatranj Font License v1.0', licenseUrl: 'https://github.com/TamerKaratekin/shahi-chess-shatranj-font/blob/main/LICENSE.txt' },
  { key: 'icpieces', name: 'Icpieces', nameKey: 'product_chess_icpieces' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'sadsnake1', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'mpchess', name: 'Mpchess', nameKey: 'product_chess_mpchess' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Maxime Chupin', license: 'GPL3v3+', licenseUrl: 'https://www.gnu.org/licenses/quick-guide-gplv3.en.html' },
  { key: 'kiwen-suwi', name: 'Kiwen Suwi', nameKey: 'product_chess_kiwen_suwi' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'neverRare', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
  { key: 'totoy', name: 'Totoy', nameKey: 'product_chess_totoy' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Kosal Sen', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
  { key: 'chessboart', name: 'Chessboart', nameKey: 'product_chess_chessboart' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Michał Fudalej / ChessboArt', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'horsey', name: 'Horsey', nameKey: 'product_chess_horsey' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'cham, michael1241', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'anarcandy', name: 'Anarcandy', nameKey: 'product_chess_anarcandy' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'caderek', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  { key: 'xkcd', name: 'Xkcd', nameKey: 'product_chess_xkcd' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'Randall Munroe', license: 'CC BY-NC-SA 2.5', licenseUrl: 'https://xkcd.com/license.html' },
  { key: 'shapes', name: 'Shapes', nameKey: 'product_chess_shapes' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'flugsio', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  { key: 'letter', name: 'Letter', nameKey: 'product_chess_letter' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'usolando', license: 'AGPLv3+', licenseUrl: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { key: 'disguised', name: 'Disguised', nameKey: 'product_chess_disguised' as keyof Translations, price: CHESS_PRESET_PRICE, author: 'danegraphics', license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
];

/** File for one piece of a preset. pieceKey is the board's piece key
 *  ('white_k' .. 'black_p'). The default (Cburnett) set uses the
 *  Wikipedia-style filenames in public/chess/ (Chess_<piece><l|d>t45.svg,
 *  l = white, d = black); every other set uses lila naming
 *  (public/chess/presets/<key>/<w|b><K|Q|R|B|N|P>.svg).
 *  An unknown key falls back to default. */
export function chessPresetPieceSrc(preset: string, pieceKey: string): string {
  const p = CHESS_PRESETS_LIST.find((x) => x.key === preset) ?? CHESS_PRESETS_LIST[0];
  const [color, piece] = pieceKey.split('_');
  if (p.key === CHESS_PRESET_DEFAULT) {
    const side = color === 'white' ? 'l' : 'd';
    return `/chess/Chess_${piece}${side}t45.svg`;
  }
  const side = color === 'white' ? 'w' : 'b';
  return `/chess/presets/${p.key}/${side}${piece.toUpperCase()}.svg`;
}

/** Shop preview for a preset: its white king. */
export function chessPresetPreviewSrc(preset: string): string {
  return chessPresetPieceSrc(preset, 'white_k');
}
