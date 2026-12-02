#!/usr/bin/env node
// Sets the owner password for the private area (/progress and /wrapped).
//
//   node scripts/owner-password.mjs              # type a password of your own (input hidden)
//   node scripts/owner-password.mjs --generate   # make a strong one and print it once
//   add --rotate-key to also replace the signing key (logs everyone out, revokes all share links)
//
// Writes OWNER_PASSWORD_HASH (and OWNER_SIGNING_KEY if missing or rotated) to .env.local,
// which git ignores. Only the hash is stored, never the password. Copy both values into
// Vercel (Project Settings -> Environment Variables) for the live site.
import { randomBytes, randomInt, scryptSync } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';

const FILE = join(process.cwd(), '.env.local');
const args = new Set(process.argv.slice(2));

function generate() {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => abc[randomInt(abc.length)]).join('')).join('-');
}

function ask(q) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(q)) process.stdout.write(s); };
    rl.question(q, (a) => { rl.close(); process.stdout.write('\n'); resolve(a); });
  });
}

const password = args.has('--generate') ? generate() : await ask('New owner password: ');
if (password.length < 10) { console.error('Use at least 10 characters.'); process.exit(1); }

const N = 16384, r = 8, p = 1, salt = randomBytes(16);
const hash = scryptSync(password.normalize('NFKC'), salt, 32, { N, r, p });
const value = `scrypt:${N}:${r}:${p}:${salt.toString('base64url')}:${hash.toString('base64url')}`;

const lines = existsSync(FILE) ? readFileSync(FILE, 'utf8').split('\n').filter((l) => l !== '') : [];
const set = (k, v) => { const i = lines.findIndex((l) => l.startsWith(`${k}=`)); i >= 0 ? (lines[i] = `${k}=${v}`) : lines.push(`${k}=${v}`); };
set('OWNER_PASSWORD_HASH', value);
const hasKey = lines.some((l) => l.startsWith('OWNER_SIGNING_KEY='));
if (!hasKey || args.has('--rotate-key')) set('OWNER_SIGNING_KEY', randomBytes(32).toString('base64url'));
writeFileSync(FILE, lines.join('\n') + '\n', { mode: 0o600 });

console.log(`Saved to ${FILE}.`);
if (args.has('--generate')) console.log(`\nYour owner password: ${password}\nIt is shown only this once.`);
console.log('\nFor the live site, copy OWNER_PASSWORD_HASH and OWNER_SIGNING_KEY from .env.local into Vercel → Settings → Environment Variables, then redeploy.');
