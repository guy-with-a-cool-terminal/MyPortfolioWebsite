// GET ?year=2026[&share=<token>]
// Returns a year's snapshot to the logged-in owner, or to anyone holding a valid
// share link for that exact year. Everyone else gets 401 and sees the login page.
import { guarded, isOwner, json, readToken } from '../../server/auth.js';
import { listYears, readNotes, readYear } from '../../server/wrapped/store.js';

export const GET = guarded((req) => {
  const url = new URL(req.url);
  const years = listYears();
  const yp = url.searchParams.get('year');
  const year = yp && /^\d{4}$/.test(yp) ? Number(yp) : years[years.length - 1];

  const owner = isOwner(req);
  const share = readToken(url.searchParams.get('share'), 'share');
  if (!owner && share?.scope !== String(year)) return json({ error: 'locked' }, 401);
  if (!years.includes(year)) return json({ error: 'not_found', years: owner ? years : [] }, 404);

  return json({
    viewer: owner ? 'owner' : 'shared',
    year,
    years: owner ? years : [year],
    shareExpires: owner ? null : share!.exp,
    raw: readYear(year),
    notes: readNotes(year),
  });
});
