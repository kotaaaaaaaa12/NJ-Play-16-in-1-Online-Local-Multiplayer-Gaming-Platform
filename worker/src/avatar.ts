// Avatar images (v1.2.7): stored in R2 at avatars/<uid>.webp, one file per
// user, overwritten on re-upload. The client resizes to 256x256 WebP before
// sending; the server re-checks the format (RIFF....WEBP magic) and the
// size so a bad upload can never land in the bucket.
import { err, getSessionUser, json } from './auth';
import { avatarUrlFor } from './types';
import type { Env } from './types';

export const AVATAR_MAX_BYTES = 200 * 1024;
const AVATAR_KEY = (uid: string) => `avatars/${uid}.webp`;

function isWebp(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // RIFF
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50 // WEBP
  );
}

export async function handleAvatarUpload(env: Env, req: Request): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  const contentType = req.headers.get('content-type') ?? '';
  if (!contentType.startsWith('image/webp')) {
    return err('avatar must be a WebP image', 400);
  }
  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.length === 0) return err('empty image', 400);
  if (buf.length > AVATAR_MAX_BYTES) return err('avatar must be 200KB or less', 413);
  if (!isWebp(buf)) return err('avatar must be a WebP image', 400);
  const now = Date.now();
  await env.AVATARS.put(AVATAR_KEY(me.uid), buf, {
    httpMetadata: { contentType: 'image/webp', cacheControl: 'public, max-age=86400' },
  });
  await env.DB.prepare('UPDATE users SET avatar_updated_at = ? WHERE uid = ?')
    .bind(now, me.uid)
    .run();
  return json({ ok: true, photoURL: avatarUrlFor({ uid: me.uid, avatar_updated_at: now }) });
}

export async function handleAvatarDelete(env: Env, req: Request): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  await env.AVATARS.delete(AVATAR_KEY(me.uid));
  await env.DB.prepare('UPDATE users SET avatar_updated_at = 0 WHERE uid = ?')
    .bind(me.uid)
    .run();
  return json({ ok: true, photoURL: '' });
}

export async function handleAvatarGet(env: Env, filename: string): Promise<Response> {
  const m = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.webp$/i.exec(filename);
  if (!m) return err('not found', 404);
  const obj = await env.AVATARS.get(AVATAR_KEY(m[1]));
  if (!obj) return err('not found', 404);
  const headers: Record<string, string> = {
    'Content-Type': 'image/webp',
    'Cache-Control': 'public, max-age=86400',
  };
  if (obj.httpEtag) headers.ETag = obj.httpEtag;
  return new Response(obj.body, { status: 200, headers });
}
