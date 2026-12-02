// Reads the private Wrapped data from data/wrapped/sealed/: AES-256-GCM copies of the
// snapshots and notes, written by scripts/seal-wrapped.mjs. The repo is public, so only
// these encrypted files are committed; the key (WRAPPED_DATA_KEY) lives in env settings.
// On Vercel the files are bundled with the functions via "includeFiles" in vercel.json.
import { createDecipheriv } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NotConfigured } from '../auth.js';

const DIR = join(process.cwd(), 'data', 'wrapped', 'sealed');

function key(): Buffer {
  const k = process.env.WRAPPED_DATA_KEY;
  if (!k) throw new NotConfigured('WRAPPED_DATA_KEY is not set');
  const b = Buffer.from(k, 'base64url');
  if (b.length !== 32) throw new NotConfigured('WRAPPED_DATA_KEY is malformed');
  return b;
}

function open(name: string): unknown {
  const [v, iv, tag, body] = readFileSync(join(DIR, `${name}.enc`), 'utf8').trim().split('.');
  if (v !== 'v1' || !iv || !tag || !body) throw new Error(`${name}.enc is not a sealed file`);
  const d = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'));
  d.setAAD(Buffer.from(name));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  try {
    return JSON.parse(Buffer.concat([d.update(Buffer.from(body, 'base64url')), d.final()]).toString('utf8'));
  } catch {
    // Wrong key, or the file was sealed with a different one.
    throw new NotConfigured(`WRAPPED_DATA_KEY doesn't open ${name}; re-run scripts/seal-wrapped.mjs`);
  }
}

export function listYears(): number[] {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR).filter((f) => /^\d{4}\.json\.enc$/.test(f)).map((f) => Number(f.slice(0, 4))).sort((a, b) => a - b);
}

export function readYear(year: number) {
  return open(`${year}.json`);
}

export function readNotes(year: number) {
  const all = (existsSync(join(DIR, 'notes.json.enc')) ? open('notes.json') : {}) as Record<string, unknown>;
  return all[String(year)] ?? { landmarks: [], blindSpots: [] };
}
