// Avatar images (v1.2.7): stored in R2 at avatars/<uid>.webp, one file per
// user, overwritten on re-upload. The client crops to 256x256 and encodes
// before sending (WebP where the browser can encode it, JPEG otherwise —
// Safari cannot encode WebP from a canvas and silently falls back to PNG,
// which is why the server accepts WebP/PNG/JPEG and checks the magic bytes
// instead of trusting the Content-Type header). The .webp suffix in the key
// and URL is only a name; the real format is the stored Content-Type.
import { err, getSessionUser, json } from './auth';
import { avatarUrlFor } from './types';
import type { Env } from './types';

export const AVATAR_MAX_BYTES = 200 * 1024;
const AVATAR_KEY = (uid: string) => `avatars/${uid}.webp`;

type AvatarFormat = 'webp' | 'png' | 'jpeg';

function imageFormat(bytes: Uint8Array): AvatarFormat | null {
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // RIFF
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50 // WEBP
  ) return 'webp';
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a // PNG
  ) return 'png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'; // JPEG
  return null;
}

const FORMAT_MIME: Record<AvatarFormat, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpeg: 'image/jpeg',
};

export async function handleAvatarUpload(env: Env, req: Request): Promise<Response> {
  const me = await getSessionUser(env, req);
  if (!me) return err('unauthorized', 401);
  const contentType = req.headers.get('content-type') ?? '';
  if (!contentType.startsWith('image/')) {
    return err('avatar must be a WebP, PNG or JPEG image', 400);
  }
  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.length === 0) return err('empty image', 400);
  if (buf.length > AVATAR_MAX_BYTES) return err('avatar must be 200KB or less', 413);
  // Trust the magic bytes, not the header: on Safari, canvas.toBlob
  // ('image/webp') silently produces PNG bytes, so a header that says
  // webp can still carry a PNG.
  const format = imageFormat(buf);
  if (!format) return err('avatar must be a WebP, PNG or JPEG image', 400);
  const now = Date.now();
  await env.AVATARS.put(AVATAR_KEY(me.uid), buf, {
    httpMetadata: { contentType: FORMAT_MIME[format], cacheControl: 'public, max-age=86400' },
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
    // Serve the format that was actually stored (WebP on browsers that
    // can encode it, JPEG/PNG otherwise) — the .webp suffix is only a name.
    'Content-Type': obj.httpMetadata?.contentType ?? 'image/webp',
    'Cache-Control': 'public, max-age=86400',
  };
  if (obj.httpEtag) headers.ETag = obj.httpEtag;
  return new Response(obj.body, { status: 200, headers });
}
