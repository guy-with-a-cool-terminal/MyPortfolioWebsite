// GET -> { results, has_more: false }   (owner only)
// The task list behind /progress. Replaces the public notion-proxy worker: same
// response shape, but it needs the owner session and it reads every page.
import { guarded, isOwner, json } from '../../server/auth.js';
import { queryAllPages } from '../../server/notion.js';

export const GET = guarded(async (req) => {
  if (!isOwner(req)) return json({ error: 'locked' }, 401);
  return json({ results: await queryAllPages(), has_more: false });
});
