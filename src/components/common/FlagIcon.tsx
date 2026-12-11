// FlagIcon — renders a country flag as an SVG image (flag-icons 4x3 set,
// copied to public/flags/4x3/) instead of a flag emoji.
// Accepts either a 2-letter country code ("JP", "us") or a flag emoji
// ("🇯🇵", stored in older user data as countryFlag). Emoji input is
// resolved back to a code via COUNTRIES_LIST.
import { COUNTRIES_LIST } from '../../utils/countries';

const FLAG_EMOJI_TO_CODE: Record<string, string> = Object.fromEntries(
  COUNTRIES_LIST.map((c) => [c.flag, c.code.toLowerCase()]),
);

// Extra mappings for flags that appear in language lists but are not in
// COUNTRIES_LIST as a standalone entry (regional / language flags).
const EXTRA_FLAG_EMOJI_TO_CODE: Record<string, string> = {
  '🏳️': 'un', // "no location selected" placeholder — no flag file, renders nothing
};

function resolveCode(value: string): string | null {
  const v = (value || '').trim();
  if (!v) return null;
  if (/^[a-zA-Z]{2}$/.test(v)) return v.toLowerCase();
  if (FLAG_EMOJI_TO_CODE[v]) return FLAG_EMOJI_TO_CODE[v];
  if (EXTRA_FLAG_EMOJI_TO_CODE[v]) return EXTRA_FLAG_EMOJI_TO_CODE[v];
  // Regional-indicator pairs that are not in the list (e.g. 🏴󐁧󐁢󐁥󐁮󐁧󐁿) have no file.
  return null;
}

export function flagCodeFor(value: string | undefined | null): string | null {
  if (!value) return null;
  return resolveCode(value);
}

export function FlagIcon({
  code,
  className = 'w-5 h-4 object-cover rounded-[2px] inline-block',
  alt,
}: {
  /** 2-letter country code (case-insensitive) or a flag emoji string. */
  code: string | undefined | null;
  className?: string;
  alt?: string;
}) {
  const resolved = code ? resolveCode(code) : null;
  if (!resolved || resolved === 'un') return null;
  return (
    <img
      src={`/flags/4x3/${resolved}.svg`}
      alt={alt ?? resolved.toUpperCase()}
      className={className}
      loading="lazy"
    />
  );
}
