// Daily victory streak (v1.4.1) — pure functions, no DB, no imports.
// This is the shared contract: rewards.ts, types.ts and social.ts all
// import from here. types.ts must NOT import rewards.ts (circular), so
// the streak math lives here instead.
//
// Definition: a streak is the number of consecutive JST calendar days on
// which the user won a PvP match (rank 0). Server-side JST day strings
// (YYYY-MM-DD) are used; the daily-spin 24h rolling window is NOT used.
// Bot rooms never touch the streak (v1.4.0 decision: bot wins must not
// farm streaks or milestones).

/** JST offset from UTC, in milliseconds. */
export const JST_OFFSET_MS = 9 * 3600 * 1000;

/** JST calendar day (YYYY-MM-DD) for a Unix epoch-ms timestamp. */
export function jstDayString(nowMs: number): string {
  const d = new Date(nowMs + JST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** JST calendar day before the given YYYY-MM-DD day string. */
function prevDayString(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d) - 24 * 3600 * 1000);
  const py = prev.getUTCFullYear();
  const pm = String(prev.getUTCMonth() + 1).padStart(2, '0');
  const pd = String(prev.getUTCDate()).padStart(2, '0');
  return `${py}-${pm}-${pd}`;
}

/**
 * The streak value that is currently live: the stored streak when the
 * last win day is today or yesterday (JST), otherwise 0 (expired).
 * An empty lastWinDay means no streak at all.
 */
export function effectiveStreak(streak: number, lastWinDay: string, nowMs: number = Date.now()): number {
  if (!lastWinDay) return 0;
  const today = jstDayString(nowMs);
  if (lastWinDay === today) return streak;
  if (lastWinDay === prevDayString(today)) return streak;
  return 0;
}

/**
 * Streak after a win on `todayDay` (JST). Same-day win: no change
 * (reset=false). Win the day after the last win day: streak+1. Any older
 * or empty last win day: a new period starts at streak=1 (reset=true).
 */
export function nextStreak(
  streak: number,
  lastWinDay: string,
  todayDay: string,
): { streak: number; reset: boolean } {
  if (lastWinDay === todayDay) return { streak, reset: false };
  if (lastWinDay === prevDayString(todayDay)) return { streak: streak + 1, reset: false };
  return { streak: 1, reset: true };
}

/** Milestone coins for streak days 1-7. Caps at day 7. */
// v1.4.22: tripled at Kotaro's request (was 50..5,000 = 9,400 total;
// now 150..15,000 = 28,200 for a full 7-day run).
export const MILESTONE_COINS = [150, 300, 750, 1500, 3000, 7500, 15000];

/**
 * Total milestone coins earned when the streak advances from `fromDay`
 * to `toDay` (days already paid out are in fromDay). Days are capped at
 * 7, so a full 1-7 run pays 9,400 coins (cut to 1/10 in v1.4.17 —
 * Kotaro: 「連勝streakの貰える量がやばい」) and day 8+ pays nothing extra.
 */
export function milestoneCoins(fromDay: number, toDay: number): number {
  const to = Math.min(toDay, MILESTONE_COINS.length);
  let total = 0;
  for (let day = fromDay + 1; day <= to; day++) {
    total += MILESTONE_COINS[day - 1];
  }
  return total;
}

/** Match EXP with the streak bonus: baseExp * (1 + 0.15 * streak), rounded. */
export function bonusExp(baseExp: number, streak: number): number {
  return Math.round(baseExp * (1 + 0.15 * streak));
}
