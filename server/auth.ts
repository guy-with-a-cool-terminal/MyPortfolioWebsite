// Owner auth for the private area: /progress and /wrapped (one login covers both).
// Two secrets, both server-only env vars (never VITE_-prefixed, so they can't leak
// into the browser bundle):
//
//   OWNER_PASSWORD_HASH  scrypt hash of the owner password, "scrypt:N:r:p:salt:hash".
//                        Make one with: node scripts/owner-password.mjs
//   OWNER_SIGNING_KEY    random key that signs session cookies and Wrapped share links.
//                        Rotating it logs every device out and revokes every share link.
//
// Tokens are stateless: "<kind>.<scope>.<expiry>.<hmac>". A session token's scope is
// "owner"; a share token's scope is the one Wrapped year it opens. Nothing is stored server-side.
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'owner_session';
export const SESSION_DAYS = 30;

export class NotConfigured extends Error {}

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new NotConfigured(`${name} is not set`);
  return v;
}

export function verifyPassword(password: string): boolean {
  const [alg, N, r, p, salt, hash] = env('OWNER_PASSWORD_HASH').split(':');
  if (alg !== 'scrypt' || !salt || !hash) throw new NotConfigured('OWNER_PASSWORD_HASH is malformed');
  const want = Buffer.from(hash, 'base64url');
  const got = scryptSync(password.normalize('NFKC'), Buffer.from(salt, 'base64url'), want.length, { N: +N, r: +r, p: +p, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(got, want);
}

const sign = (payload: string) => createHmac('sha256', env('OWNER_SIGNING_KEY')).update(payload).digest('base64url');

export function makeToken(kind: 'session' | 'share', scope: string, ttlSeconds: number) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${kind}.${scope}.${exp}`;
  return { token: `${payload}.${sign(payload)}`, exp };
}

export function readToken(token: string | null | undefined, kind: 'session' | 'share'): { scope: string; exp: number } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== kind) return null;
  const payload = parts.slice(0, 3).join('.');
  const want = Buffer.from(sign(payload));
  const got = Buffer.from(parts[3]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const exp = Number(parts[2]);
  if (!Number.isFinite(exp) || exp < Date.now() / 1000) return null;
  return { scope: parts[1], exp };
}

function cookie(req: Request, name: string) {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export const isOwner = (req: Request) => readToken(cookie(req, SESSION_COOKIE), 'session')?.scope === 'owner';

export const sessionCookie = (token: string, maxAge: number) =>
  `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store', ...headers } });

// Wraps a handler so a missing secret becomes a clear 500 instead of a crash.
export const guarded = (fn: (req: Request) => Promise<Response> | Response) => async (req: Request) => {
  try {
    return await fn(req);
  } catch (e) {
    if (e instanceof NotConfigured) return json({ error: 'not_configured', message: `The private area isn't set up on this server: ${e.message}.` }, 500);
    throw e;
  }
};
