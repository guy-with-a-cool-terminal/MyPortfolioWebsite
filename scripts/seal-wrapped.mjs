#!/usr/bin/env node
// Encrypts the private Wrapped files so they can sit in the (public) git repo.
//
//   node scripts/seal-wrapped.mjs
//
// The readable files (data/wrapped/<year>.json, notes.json, config.json) are gitignored.
// This writes an AES-256-GCM copy of each year and of notes.json to data/wrapped/sealed/,
// which IS committed and deployed; server/wrapped/store.ts decrypts it with
// WRAPPED_DATA_KEY. config.json isn't sealed: only the generator reads it.
//
// The key is created in .env.local on first run. Copy it into Vercel's env settings.
// Losing it only means re-running this script with a new one (the plain files are local).
// build-wrapped.mjs runs this automatically; run it by hand after editing notes.json.
import { createCipheriv, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = join(ROOT, '.env.local');
const DIR = join(ROOT, 'data', 'wrapped');
const OUT = join(DIR, 'sealed');

const lines = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8').split('\n').filter((l) => l !== '') : [];
let key = lines.find((l) => l.startsWith('WRAPPED_DATA_KEY='))?.slice('WRAPPED_DATA_KEY='.length).trim();
if (!key) {
  key = randomBytes(32).toString('base64url');
  lines.push(`WRAPPED_DATA_KEY=${key}`);
  writeFileSync(ENV_FILE, lines.join('\n') + '\n', { mode: 0o600 });
  console.log('Created WRAPPED_DATA_KEY in .env.local. Add it to Vercel’s env settings too.');
}
const keyBytes = Buffer.from(key, 'base64url');
if (keyBytes.length !== 32) { console.error('WRAPPED_DATA_KEY must be 32 bytes (base64url).'); process.exit(1); }

// Format: v1.<iv>.<tag>.<ciphertext>, all base64url. The file name is bound in as
// associated data, so a sealed file can't be swapped in under another year's name.
function seal(name, plain) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyBytes, iv);
  c.setAAD(Buffer.from(name));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return ['v1', iv, c.getAuthTag(), body].map((p) => (typeof p === 'string' ? p : p.toString('base64url'))).join('.') + '\n';
}

const names = readdirSync(DIR).filter((f) => /^\d{4}\.json$/.test(f) || f === 'notes.json');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const name of names) {
  JSON.parse(readFileSync(join(DIR, name), 'utf8')); // refuse to seal broken JSON
  writeFileSync(join(OUT, `${name}.enc`), seal(name, readFileSync(join(DIR, name))));
}
console.log(`Sealed ${names.join(', ')} -> data/wrapped/sealed/`);
