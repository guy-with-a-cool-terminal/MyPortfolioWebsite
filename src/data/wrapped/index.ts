import type { Landmark } from '@/lib/wrapped/compute';

// Whose Wrapped this is. The name is used sparingly in the copy (opening, work type,
// where you stand, sign-off), the way Spotify uses yours. This is the only Wrapped
// data in the public bundle: the snapshots and notes live in data/wrapped/ and are
// served by api/wrapped/data.ts only after a password or a share link checks out.
export const WRAPPED_PERSON = { name: 'Brian', fullName: 'Brian Njuguna', site: 'brian.cnbcode.com' };
export type WrappedPerson = typeof WRAPPED_PERSON;

// Hand-written context per year, kept in data/wrapped/notes.json.
export interface WrappedNotes {
  landmarks: Landmark[];
  blindSpots: { title: string; body: string }[];
}
