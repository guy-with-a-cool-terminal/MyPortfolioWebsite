// Browser side of Wrapped's data and share links: talks to api/wrapped/* (Vercel
// Functions in production, the dev middleware in vite.config.js locally). Login and
// logout are shared with /progress and live in src/lib/auth.ts.
import type { RawWrapped } from './compute';
import type { WrappedNotes } from '@/data/wrapped';

export interface WrappedPayload {
  viewer: 'owner' | 'shared';
  year: number;
  years: number[];
  shareExpires: number | null;
  raw: RawWrapped;
  notes: WrappedNotes;
}

export type LoadResult =
  | { status: 'ok'; data: WrappedPayload }
  | { status: 'locked' }
  | { status: 'missing'; years: number[] }
  | { status: 'error'; message: string };

export async function loadWrapped(year: number | null, share: string | null): Promise<LoadResult> {
  const q = new URLSearchParams();
  if (year) q.set('year', String(year));
  if (share) q.set('share', share);
  try {
    const res = await fetch(`/api/wrapped/data?${q}`, { credentials: 'same-origin' });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { status: 'ok', data: body };
    if (res.status === 401) return { status: 'locked' };
    if (res.status === 404) return { status: 'missing', years: body.years ?? [] };
    return { status: 'error', message: body.message ?? `The server answered ${res.status}.` };
  } catch {
    return { status: 'error', message: 'Couldn’t reach the server. Check your connection and reload.' };
  }
}

export async function createShareLink(year: number, days = 30): Promise<{ url: string; expires: number }> {
  const res = await fetch('/api/wrapped/share', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ year, days }),
  });
  if (!res.ok) throw new Error(`Couldn’t create a share link (${res.status}).`);
  return res.json();
}
