// Shared crypto-RNG helpers for the server-side bot (NJ Play v1.4.5).
//
// `bot.ts` and `bot-difficulty.ts` both need these; they live here so
// neither imports the other (no import cycle). All randomness in bot
// play comes from `crypto.getRandomValues` — never `Math.random`.
// Rejection sampling avoids modulo bias, same shape as the helpers
// previously duplicated in bot.ts / bot-heuristics-*.

/** Uniform integer in [0, n). Rejection sampling avoids modulo bias. */
export function randomInt(n: number): number {
  if (n <= 0) return 0;
  const range = 0x100000000; // 2^32
  const limit = Math.floor(range / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const v = buf[0] as number;
    if (v < limit) return v % n;
  }
}

/** One element picked uniformly at random, or undefined when empty. */
export function pick<T>(arr: readonly T[]): T | undefined {
  return arr.length > 0 ? arr[randomInt(arr.length)] : undefined;
}

/** The best-scoring entries of `scored` (ties kept), one picked at random. */
export function pickBest<T>(scored: { item: T; score: number }[]): T | undefined {
  if (scored.length === 0) return undefined;
  let best = -Infinity;
  for (const s of scored) if (s.score > best) best = s.score;
  const tied = scored.filter((s) => s.score === best).map((s) => s.item);
  return pick(tied);
}
