// GIPHY GIF search proxy for the reaction sticker picker.
//
// The API key lives only in the Worker secret GIPHY_API_KEY (set by
// Kotaro in the Cloudflare Web UI — never in code or chat). Without
// the secret the endpoint reports { configured: false } and the
// client shows a "not set up" note instead of searching.
//
// GIPHY terms notes (developers.giphy.com/docs/api/best-practices):
// media URLs must be used unchanged, content must not be cached,
// stored or re-hosted, and "Powered By GIPHY" attribution is
// required. So this proxy does NOT cache responses, does NOT copy
// GIFs into R2 (no "save to my stickers" for GIPHY content), and
// returns rendition URLs exactly as GIPHY sent them. The client
// renders the Powered By GIPHY credit in the search tab. Note GIPHY
// also asks for API calls to be made client-side rather than
// proxied; the proxy exists to keep the key out of the client, and
// that point may need revisiting if a production key is requested.
import { err, getSessionUser, json } from './auth';
import type { Env } from './types';

const GIPHY_SEARCH_URL = 'https://api.giphy.com/v1/gifs/search';
const GIPHY_TRENDING_URL = 'https://api.giphy.com/v1/gifs/trending';
const MAX_QUERY_LENGTH = 50;
const RESULT_LIMIT = 24;
// GIPHY caps offset at 4999; clamp instead of erroring so a client
// scrolling past the end just gets the last page / no more results.
const MAX_OFFSET = 4999;

// Only GIPHY's own media CDN may ride a reaction imageUrl (rooms.ts
// applies the same rule when validating the reaction patch).
export const GIPHY_MEDIA_URL_RE =
  /^https:\/\/(?:media\d*|i)\.giphy\.com\/[^\s"'<>]{1,480}$/;

interface GiphyRendition {
  url?: unknown;
}

function renditionUrl(images: Record<string, unknown>, names: string[]): string | null {
  for (const name of names) {
    const r = images[name] as GiphyRendition | undefined;
    if (r && typeof r.url === 'string' && GIPHY_MEDIA_URL_RE.test(r.url)) return r.url;
  }
  return null;
}

// GET /api/gifs/search?q=...&offset=... — auth required. An empty q
// returns GIPHY trending GIFs (the picker's default view). offset is
// passed through for infinite scroll; the response carries
// totalCount / nextOffset / hasMore so the client knows when to stop
// (the free GIPHY key allows only 100 calls/hour, so the client must
// not keep paging past the end).
export async function handleGifSearch(env: Env, req: Request): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  const key = env.GIPHY_API_KEY?.trim();
  const searchParams = new URL(req.url).searchParams;
  const q = (searchParams.get('q') ?? '').trim();
  if (q.length > MAX_QUERY_LENGTH) return err('search query too long', 400);
  const rawOffset = Number(searchParams.get('offset') ?? '0');
  const offset = Number.isFinite(rawOffset)
    ? Math.min(MAX_OFFSET, Math.max(0, Math.floor(rawOffset)))
    : 0;
  if (!key) {
    return json({ configured: false, results: [], totalCount: 0, nextOffset: 0, hasMore: false });
  }

  const params = new URLSearchParams({
    api_key: key,
    limit: String(RESULT_LIMIT),
    offset: String(offset),
    rating: 'pg-13',
    bundle: 'messaging_non_clips',
  });
  if (q) {
    params.set('q', q);
    params.set('lang', 'ja');
  }
  let upstream: Response;
  try {
    upstream = await fetch(`${q ? GIPHY_SEARCH_URL : GIPHY_TRENDING_URL}?${params.toString()}`, {
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return err('gif search failed', 502);
  }
  if (!upstream.ok) return err('gif search failed', 502);
  let data: unknown;
  try {
    data = await upstream.json();
  } catch {
    return err('gif search failed', 502);
  }
  const items = (data as { data?: unknown })?.data;
  // Pagination counts raw upstream items (before rendition filtering
  // below), so nextOffset advances by the raw page size even if a few
  // items get dropped for missing/invalid rendition URLs.
  const pagination = (data as { pagination?: Record<string, unknown> })?.pagination;
  const rawCount = Array.isArray(items) ? items.length : 0;
  const totalCount =
    typeof pagination?.total_count === 'number' && Number.isFinite(pagination.total_count)
      ? pagination.total_count
      : offset + rawCount;
  const nextOffset = offset + rawCount;
  const results: { id: string; title: string; previewUrl: string; url: string }[] = [];
  if (Array.isArray(items)) {
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const it = item as Record<string, unknown>;
      const images = (it.images ?? {}) as Record<string, unknown>;
      const url = renditionUrl(images, ['fixed_height', 'downsized', 'original']);
      const previewUrl =
        renditionUrl(images, ['fixed_width_small', 'fixed_height_small', 'preview_gif']) ?? url;
      if (!url || !previewUrl) continue;
      results.push({
        id: typeof it.id === 'string' ? it.id : url,
        title: typeof it.title === 'string' ? it.title.slice(0, 120) : '',
        previewUrl,
        url,
      });
    }
  }
  return json({
    configured: true,
    results,
    totalCount,
    nextOffset,
    hasMore: rawCount > 0 && nextOffset < totalCount,
  });
}
