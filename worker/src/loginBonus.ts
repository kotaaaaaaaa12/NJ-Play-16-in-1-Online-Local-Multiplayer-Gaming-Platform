// Consecutive login bonus — pure functions, no DB, no imports.
//
// Replaces the daily victory streak (removed): logging in (opening the
// lobby while authenticated) on consecutive JST calendar days pays coins
// on a 7-day cycle; day 8 wraps back to the day-1 reward while the
// consecutive-day count keeps growing. Missing a day resets the count
// to 1. The claim itself is handled in social.ts
// (handleClaimLoginBonus), which keys the payout on the JST day string
// so the same day can never pay twice.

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
export function prevDayString(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d) - 24 * 3600 * 1000);
  const py = prev.getUTCFullYear();
  const pm = String(prev.getUTCMonth() + 1).padStart(2, '0');
  const pd = String(prev.getUTCDate()).padStart(2, '0');
  return `${py}-${pm}-${pd}`;
}

/** Coins paid on cycle days 1-7 (a full cycle pays 4,800). */
export const LOGIN_BONUS_COINS = [100, 200, 300, 500, 700, 1000, 2000];

/** Position in the 7-day cycle (1-7) for a consecutive-day count. */
export function loginCycleDay(consecutiveDays: number): number {
  if (consecutiveDays <= 0) return 1;
  return ((consecutiveDays - 1) % LOGIN_BONUS_COINS.length) + 1;
}

export interface LoginBonusResult {
  /** True when this claim pays out (first claim of the JST day). */
  claimed: boolean;
  /** Consecutive login days including today (unchanged if already claimed). */
  consecutiveDays: number;
  /** Cycle position 1-7 for today. */
  cycleDay: number;
  /** Coins paid by this claim (0 when already claimed today). */
  coins: number;
}

/**
 * Login-bonus outcome for a claim on `todayDay` (JST) given the stored
 * state: `lastClaimDay` is the JST day of the previous payout ('' when
 * never) and `consecutiveDays` is the count that payout reached.
 * Same day: no payout. Yesterday: count + 1. Older/empty: reset to 1.
 */
export function computeLoginBonus(
  lastClaimDay: string,
  consecutiveDays: number,
  todayDay: string,
): LoginBonusResult {
  if (lastClaimDay === todayDay) {
    const days = Math.max(1, consecutiveDays);
    return { claimed: false, consecutiveDays: days, cycleDay: loginCycleDay(days), coins: 0 };
  }
  const days = lastClaimDay === prevDayString(todayDay) ? Math.max(1, consecutiveDays) + 1 : 1;
  const cycleDay = loginCycleDay(days);
  return {
    claimed: true,
    consecutiveDays: days,
    cycleDay,
    coins: LOGIN_BONUS_COINS[cycleDay - 1],
  };
}
