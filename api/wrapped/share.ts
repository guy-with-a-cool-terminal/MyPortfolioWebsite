// POST { year, days? } -> { url, expires }   (owner only)
// A signed link that opens one year's Wrapped without the password, until it expires.
// Links can't be listed or revoked one by one; rotating OWNER_SIGNING_KEY revokes all of them.
import { guarded, isOwner, json, makeToken } from '../../server/auth.js';
import { listYears } from '../../server/wrapped/store.js';

export const POST = guarded(async (req) => {
  if (!isOwner(req)) return json({ error: 'locked' }, 401);
  const body = await req.json().catch(() => ({}));
  const year = Number(body?.year);
  if (!listYears().includes(year)) return json({ error: 'not_found' }, 404);
  const days = Math.min(90, Math.max(1, Math.round(Number(body?.days) || 30)));
  const { token, exp } = makeToken('share', String(year), days * 86400);
  const origin = new URL(req.url).origin;
  return json({ url: `${origin}/wrapped/${year}?s=${encodeURIComponent(token)}`, expires: exp });
});
