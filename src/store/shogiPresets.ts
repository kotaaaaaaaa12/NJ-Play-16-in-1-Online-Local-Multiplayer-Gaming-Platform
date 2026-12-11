// Shogi piece presets (v1.3.5) — art from lishogi (WandererXII/lishogi,
// AGPL-3.0; piece files live in ui/@build/pieces/assets/standard/<set>/).
// Each set has 30 files: 0FU..1UM (0 = sente, 1 = gote; both are needed —
// the 1* art is flipped/shaded for gote, not a copy of 0*).
// The 'default' preset is the code-generated two-kanji set (v1.3.2), now in
// public/shogi/presets/default/ like every other set (v1.3.6); it is free,
// every lishogi set costs 5000 coins in the shop. Its 0* and 1* files are
// identical copies — the board still rotates gote pieces for it via CSS
// (unlike lishogi sets, whose 1* art is already gote-oriented).
// portella_2kanji, better_8_bit, characters, glass, intl_portella,
// joyful, pixel and portella ship PNGs, everything else is SVG.
// modernica ships no GY files upstream (0GY/1GY missing) — the import
// copies 0OU->0GY and 1OU->1GY, so the board mapping below still works.

import type { Translations } from '../lib/i18n';

export interface ShogiPreset {
  key: string;
  name: string;
  nameKey: keyof Translations;
  price: number;
  /** File extension of the set's piece art. */
  ext: 'svg' | 'png';
}

export const SHOGI_PRESET_PRICE = 5000;
export const SHOGI_PRESET_DEFAULT = 'default';

/** Friendly names are lishogi's own (modules/pref/src/main/PieceSet.scala). */
export const SHOGI_PRESETS_LIST: ShogiPreset[] = [
  { key: 'default', name: 'Classic Wood', nameKey: 'product_shogi_default', price: 0, ext: 'svg' },
  { key: '1kanji_3d', name: 'Kanji 3D', nameKey: 'product_shogi_1kanji_3d', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: '2kanji_3d', name: '2-Kanji 3D', nameKey: 'product_shogi_2kanji_3d', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'alfaerie', name: 'Alfaerie', nameKey: 'product_shogi_alfaerie', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'better_8_bit', name: '8bit Pixel Alt', nameKey: 'product_shogi_better_8_bit', price: SHOGI_PRESET_PRICE, ext: 'png' },
  { key: 'characters', name: 'Characters', nameKey: 'product_shogi_characters', price: SHOGI_PRESET_PRICE, ext: 'png' },
  { key: 'dewitt_1kanji', name: 'DeWitt 1-kanji', nameKey: 'product_shogi_dewitt_1kanji', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'dewitt_2kanji', name: 'DeWitt 2-kanji', nameKey: 'product_shogi_dewitt_2kanji', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'dewitt_czech', name: 'DeWitt Czech', nameKey: 'product_shogi_dewitt_czech', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'dobutsu', name: 'Dobutsu', nameKey: 'product_shogi_dobutsu', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'engraved_cz', name: 'Engraved Shogi.cz', nameKey: 'product_shogi_engraved_cz', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'engraved_cz_bnw', name: 'Engraved Shogi.cz - black and white', nameKey: 'product_shogi_engraved_cz_bnw', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'firi', name: 'Firi', nameKey: 'product_shogi_firi', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'glass', name: 'Glass', nameKey: 'product_shogi_glass', price: SHOGI_PRESET_PRICE, ext: 'png' },
  { key: 'greenwade', name: 'Greenwade', nameKey: 'product_shogi_greenwade', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'hitomoji', name: 'Hitomoji', nameKey: 'product_shogi_hitomoji', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'international', name: 'International Variant', nameKey: 'product_shogi_international', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'intl_bnw', name: 'International - black and white', nameKey: 'product_shogi_intl_bnw', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'intl_colored_2d', name: 'International Colored 2D', nameKey: 'product_shogi_intl_colored_2d', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'intl_colored_3d', name: 'International Colored 3D', nameKey: 'product_shogi_intl_colored_3d', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'intl_monochrome_2d', name: 'International Monochrome 2D', nameKey: 'product_shogi_intl_monochrome_2d', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'intl_portella', name: 'International Portella', nameKey: 'product_shogi_intl_portella', price: SHOGI_PRESET_PRICE, ext: 'png' },
  { key: 'intl_shadowed', name: 'International Shadowed', nameKey: 'product_shogi_intl_shadowed', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'intl_wooden_3d', name: 'International Wooden 3D', nameKey: 'product_shogi_intl_wooden_3d', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'joyful', name: 'Joyful', nameKey: 'product_shogi_joyful', price: SHOGI_PRESET_PRICE, ext: 'png' },
  { key: 'kanji_brown', name: 'Kanji Brown', nameKey: 'product_shogi_kanji_brown', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'kanji_guide_shadowed', name: 'Kanji Guide Shadowed', nameKey: 'product_shogi_kanji_guide_shadowed', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'kanji_light', name: 'Kanji Light', nameKey: 'product_shogi_kanji_light', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'kanji_red_wood', name: 'Kanji Red Wood', nameKey: 'product_shogi_kanji_red_wood', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'logy_games', name: 'Logy Games', nameKey: 'product_shogi_logy_games', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'mnemonic', name: 'Mnemonic', nameKey: 'product_shogi_mnemonic', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'modernica', name: 'Modernica', nameKey: 'product_shogi_modernica', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'orangain', name: 'orangain', nameKey: 'product_shogi_orangain', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'pixel', name: 'Pixel 8bit', nameKey: 'product_shogi_pixel', price: SHOGI_PRESET_PRICE, ext: 'png' },
  { key: 'portella', name: 'Portella', nameKey: 'product_shogi_portella', price: SHOGI_PRESET_PRICE, ext: 'png' },
  { key: 'portella_2kanji', name: 'Portella 2-Kanji', nameKey: 'product_shogi_portella_2kanji', price: SHOGI_PRESET_PRICE, ext: 'png' },
  { key: 'ryoko_1kanji', name: 'Ryoko 1-Kanji', nameKey: 'product_shogi_ryoko_1kanji', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'shogi_bnw', name: 'Shogi - black and white', nameKey: 'product_shogi_shogi_bnw', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'shogi_cz', name: 'Shogi.cz', nameKey: 'product_shogi_shogi_cz', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'shogi_fcz', name: 'Czech', nameKey: 'product_shogi_shogi_fcz', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'simple_kanji', name: 'Simple Kanji', nameKey: 'product_shogi_simple_kanji', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'vald_opt', name: 'Valdivia 2', nameKey: 'product_shogi_vald_opt', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'valdivia', name: 'Valdivia', nameKey: 'product_shogi_valdivia', price: SHOGI_PRESET_PRICE, ext: 'svg' },
  { key: 'western', name: 'Western', nameKey: 'product_shogi_western', price: SHOGI_PRESET_PRICE, ext: 'svg' },
];

/** File for one piece of a preset. kind is the shogi.js kind (FU..RY, OU).
 *  Sente's king is 玉将 (GY file), gote's is 王将 (OU file) — traditional.
 *  Every preset, including 'default', lives in public/shogi/presets/<key>/,
 *  so there is no special case here; an unknown key falls back to default. */
export function shogiPresetPieceSrc(preset: string, kind: string, isGote: boolean): string {
  const p = SHOGI_PRESETS_LIST.find((x) => x.key === preset) ?? SHOGI_PRESETS_LIST[0];
  const code = kind === 'OU' ? (isGote ? 'OU' : 'GY') : kind;
  return `/shogi/presets/${p.key}/${isGote ? '1' : '0'}${code}.${p.ext}`;
}

/** Shop preview for a preset: its sente pawn (0FU). */
export function shogiPresetPreviewSrc(preset: string): string {
  const p = SHOGI_PRESETS_LIST.find((x) => x.key === preset) ?? SHOGI_PRESETS_LIST[0];
  return `/shogi/presets/${p.key}/0FU.${p.ext}`;
}
