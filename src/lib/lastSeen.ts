// "Last online" label for profile screens, from users.last_active
// (epoch ms, exposed as lastSeenAt / lastActive). The online window
// matches the friends list: active within the last 120s = online
// (the presence heartbeat beats every 60s while the app is open).

import { formatStr, type Translations } from './i18n';

export const ONLINE_WINDOW_MS = 120000;

/**
 * Human label for when a user was last online, or null when unknown
 * (0 / missing — e.g. bots and accounts from before presence existed).
 * Online users get the existing "Online" wording; everyone else gets
 * a relative time, with the absolute date appended from a day on.
 */
export function formatLastSeen(
  t: Translations,
  lastSeenAt: number | undefined | null,
  now: number = Date.now(),
): string | null {
  if (!lastSeenAt || !Number.isFinite(lastSeenAt) || lastSeenAt <= 0) return null;
  const diff = now - lastSeenAt;
  if (diff < ONLINE_WINDOW_MS) return t.friend_online;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return formatStr(t.profile_minutesAgo, { n: Math.max(1, minutes) });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return formatStr(t.profile_hoursAgo, { n: hours });
  const days = Math.floor(hours / 24);
  const date = new Date(lastSeenAt).toLocaleString(undefined, {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  if (days < 30) return `${formatStr(t.profile_daysAgo, { n: days })} (${date})`;
  return new Date(lastSeenAt).toLocaleString(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
