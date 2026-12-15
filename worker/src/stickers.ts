// Custom stickers: user-uploaded images (GIF/PNG/WebP) stored in the same
// R2 bucket as avatars, at stickers/<uid>/<id>.<ext>, with one D1 row per
// sticker in `stickers` (see schema.ts). Unlike avatars the bytes are
// stored exactly as uploaded — no re-encode — so animated GIFs keep their
// animation. The format is decided by the magic bytes, never by the
// Content-Type header (same rule as avatar.ts).
import { err, getSessionUser, json } from './auth';
import type { Env } from './types';

export const STICKER_MAX_BYTES = 2 * 1024 * 1024;
export const STICKER_MAX_PER_USER = 20;

type StickerFormat = 'gif' | 'png' | 'webp';

const FORMAT_MIME: Record<StickerFormat, string> = {
  gif: 'image/gif',
  png: 'image/png',
  webp: 'image/webp',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STICKER_KEY = (uid: string, id: string, ext: string) => `stickers/${uid}/${id}.${ext}`;
const stickerUrl = (uid: string, id: string, ext: string) => `/api/stickers/${uid}/${id}.${ext}`;

function stickerFormat(bytes: Uint8Array): StickerFormat | null {
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && // GIF
    bytes[3] === 0x38 && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61 // 87a / 89a
  ) return 'gif';
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a // PNG
  ) return 'png';
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // RIFF
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50 // WEBP
  ) return 'webp';
  return null;
}

interface StickerRow {
  id: string;
  ext: string;
  created_at: number;
}

function stickerJson(uid: string, row: StickerRow) {
  return { id: row.id, url: stickerUrl(uid, row.id, row.ext), createdAt: row.created_at };
}

// POST /api/users/me/stickers — body is the raw image bytes (avatar style).
export async function handleStickerUpload(env: Env, req: Request): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.length === 0) return err('empty image', 400);
  if (buf.length > STICKER_MAX_BYTES) return err('sticker must be 2MB or less', 413);
  const format = stickerFormat(buf);
  if (!format) return err('sticker must be a GIF, PNG or WebP image', 400);
  const id = crypto.randomUUID();
  const now = Date.now();
  // Claim a slot with a single guarded INSERT so concurrent uploads cannot
  // race past the per-user limit; 0 changed rows means the limit is hit.
  const claim = await env.DB.prepare(
    `INSERT INTO stickers (id, uid, ext, content_type, created_at)
     SELECT ?, ?, ?, ?, ?
     WHERE (SELECT COUNT(*) FROM stickers WHERE uid = ?) < ?`,
  )
    .bind(id, me.uid, format, FORMAT_MIME[format], now, me.uid, STICKER_MAX_PER_USER)
    .run();
  if (!claim.meta.changes) {
    return err(`sticker limit reached (max ${STICKER_MAX_PER_USER} stickers per user)`, 400);
  }
  try {
    await env.AVATARS.put(STICKER_KEY(me.uid, id, format), buf, {
      httpMetadata: { contentType: FORMAT_MIME[format], cacheControl: 'public, max-age=86400' },
    });
  } catch (e) {
    // Roll the slot claim back so a failed upload does not eat the quota.
    await env.DB.prepare('DELETE FROM stickers WHERE id = ? AND uid = ?').bind(id, me.uid).run();
    throw e;
  }
  return json({ sticker: stickerJson(me.uid, { id, ext: format, created_at: now }) });
}

// GET /api/users/me/stickers — own stickers, oldest first.
export async function handleStickerList(env: Env, req: Request): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  const rows = await env.DB.prepare(
    'SELECT id, ext, created_at FROM stickers WHERE uid = ? ORDER BY created_at ASC, rowid ASC',
  )
    .bind(me.uid)
    .all<StickerRow>();
  return json({ stickers: (rows.results ?? []).map((row) => stickerJson(me.uid, row)) });
}

// DELETE /api/users/me/stickers/:id — own stickers only.
export async function handleStickerDelete(env: Env, req: Request, id: string): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  if (!UUID_RE.test(id)) return err('not found', 404);
  const row = await env.DB.prepare('SELECT id, ext, created_at FROM stickers WHERE id = ? AND uid = ?')
    .bind(id, me.uid)
    .first<StickerRow>();
  if (!row) return err('not found', 404);
  // R2 first, then the row: if the row delete fails the sticker is still
  // listed and the delete can simply be retried (R2 delete is idempotent).
  await env.AVATARS.delete(STICKER_KEY(me.uid, row.id, row.ext));
  await env.DB.prepare('DELETE FROM stickers WHERE id = ? AND uid = ?').bind(id, me.uid).run();
  return json({ ok: true });
}

// GET /api/stickers/<uid>/<id>.<ext> — public delivery, avatar style.
export async function handleStickerGet(env: Env, uid: string, filename: string): Promise<Response> {
  const m = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(gif|png|webp)$/.exec(filename);
  if (!UUID_RE.test(uid) || !m) return err('not found', 404);
  const obj = await env.AVATARS.get(STICKER_KEY(uid, m[1], m[2]));
  if (!obj) return err('not found', 404);
  const headers: Record<string, string> = {
    'Content-Type': obj.httpMetadata?.contentType ?? FORMAT_MIME[m[2] as StickerFormat],
    'Cache-Control': 'public, max-age=86400',
  };
  if (obj.httpEtag) headers.ETag = obj.httpEtag;
  return new Response(obj.body, { status: 200, headers });
}
