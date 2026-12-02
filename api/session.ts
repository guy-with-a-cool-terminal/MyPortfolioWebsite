// Owner login for the private area (/progress and /wrapped).
// GET    -> { owner: boolean }               is this browser logged in?
// POST   { password } -> sets the session cookie, or 401
// DELETE -> logs out
import { SESSION_DAYS, guarded, isOwner, json, makeToken, sessionCookie, verifyPassword } from '../server/auth.js';

export const GET = guarded((req) => json({ owner: isOwner(req) }));

export const POST = guarded(async (req) => {
  const body = await req.json().catch(() => ({}));
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!password || password.length > 200 || !verifyPassword(password)) {
    // Slow down guessing. scrypt already costs ~50ms; this makes each wrong try cost more.
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: 'wrong_password' }, 401);
  }
  const maxAge = SESSION_DAYS * 86400;
  const { token } = makeToken('session', 'owner', maxAge);
  return json({ owner: true }, 200, { 'set-cookie': sessionCookie(token, maxAge) });
});

export const DELETE = guarded(() => json({ owner: false }, 200, { 'set-cookie': sessionCookie('', 0) }));
