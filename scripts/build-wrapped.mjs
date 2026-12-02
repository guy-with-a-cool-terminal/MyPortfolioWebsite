#!/usr/bin/env node
// Builds the raw data snapshot behind /wrapped: data/wrapped/<year>.json (+ its sealed copy)
//
//   node scripts/build-wrapped.mjs            # current year, Jan 1 -> yesterday
//   node scripts/build-wrapped.mjs 2026       # a given year (to Dec 31, or yesterday if still running)
//
// Why a snapshot instead of fetching live like /progress: commit counts include
// private repos, which only an authenticated GitHub call can see, and that token
// can't ship to the browser. So this runs locally with your `gh` login, and the
// page reads the JSON. Re-run it whenever you want Wrapped to catch up (and once
// in early January for the final version of the year).
//
// Sources:
//   - GitHub contribution calendar (`gh api graphql`): commits per day, private
//     repos and bot-made commits credited to you (e.g. Lovable) included.
//   - Notion, queried directly with NOTION_TOKEN / NOTION_DATABASE_ID from .env.local
//     (all pages). Completed tasks count toward activity; open tasks are kept for the
//     "plans never started" stat.
//
// All the maths lives in src/lib/wrapped/compute.ts, not here: this script only
// collects raw numbers, so the logic stays in one typed place.
//
// Output goes to data/wrapped/ (NOT src/): it is private and only ever served by
// api/wrapped/data.ts after a password or a share link checks out. data/wrapped/config.json
// renames projects ("aliases") and drops names you don't want in Wrapped at all ("hidden";
// their days still count, just unnamed), so those names never reach the snapshot.
// The readable files are gitignored; seal-wrapped.mjs (run at the end) writes the
// encrypted copy in data/wrapped/sealed/ that gets committed.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Secrets from .env.local (gitignored), same file the dev server reads.
const ENV = Object.fromEntries(readFileSync(join(ROOT, '.env.local'), 'utf8').split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));

const iso = (d) => d.toISOString().slice(0, 10);
const now = new Date();
const year = Number(process.argv[2] || now.getUTCFullYear());
const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
const from = `${year}-01-01`;
const to = iso(new Date(Math.min(Date.UTC(year, 11, 31), yesterday.getTime())));
if (to < from) throw new Error(`Nothing to wrap yet for ${year}`);

// --- GitHub: commits per day -------------------------------------------------
const query = `query($from: DateTime!, $to: DateTime!) { viewer { contributionsCollection(from: $from, to: $to) {
  contributionCalendar { weeks { contributionDays { date contributionCount } } } } } }`;
const gh = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`,
  '-F', `from=${from}T00:00:00Z`, '-F', `to=${to}T23:59:59Z`], { encoding: 'utf8' }));
const perDay = new Map();
for (const w of gh.data.viewer.contributionsCollection.contributionCalendar.weeks)
  for (const d of w.contributionDays) perDay.set(d.date, d.contributionCount);

const commits = [];
for (let t = Date.parse(from); iso(new Date(t)) <= to; t += 864e5) commits.push(perDay.get(iso(new Date(t))) ?? 0);

// --- Notion: tasks -----------------------------------------------------------
if (!ENV.NOTION_TOKEN || !ENV.NOTION_DATABASE_ID) throw new Error('Add NOTION_TOKEN and NOTION_DATABASE_ID to .env.local');
const notion = { results: [] };
for (let cursor; ;) {
  const res = await fetch(`https://api.notion.com/v1/databases/${ENV.NOTION_DATABASE_ID}/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ENV.NOTION_TOKEN}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
    body: JSON.stringify(cursor ? { page_size: 100, start_cursor: cursor } : { page_size: 100 }),
  });
  if (!res.ok) throw new Error(`Notion answered ${res.status}: ${await res.text()}`);
  const page = await res.json();
  notion.results.push(...page.results);
  if (!page.has_more) break;
  cursor = page.next_cursor;
}

// Leading "Project:" in a task title names the project. These prefixes are verbs
// or day labels, not projects.
const NOT_PROJECTS = /^(fix|feat|build|redesign|emails?|gig|learn(ing)?|personal|planning|purchase|day ?\d+|javascript.*)$/i;
const config = JSON.parse(readFileSync(join(ROOT, 'data', 'wrapped', 'config.json'), 'utf8'));
const hidden = new Set((config.hidden ?? []).map((h) => h.toLowerCase()));
const projectOf = (title) => {
  const m = /^([^:]{2,30}):/.exec(title);
  if (!m) return null;
  const name = m[1].replace(/\(.*$/, '').replace(/[.\s]+$/, '').trim();
  if (NOT_PROJECTS.test(name) || hidden.has(name.toLowerCase())) return null;
  return config.aliases?.[name] ?? name;
};

const tasks = [];
const open = [];
for (const page of notion.results) {
  const p = page.properties;
  const title = (p.Task?.title ?? []).map((t) => t.plain_text).join('');
  const status = p.Status?.status?.name ?? '';
  const done = (p['Completed Date']?.date?.start ?? '').slice(0, 10);
  const due = (p['Due Date']?.date?.start ?? '').slice(0, 10) || null;
  const d = done || due;
  if (!d || d < from || d > to) continue;
  if (status === 'Completed') {
    tasks.push({ d, cat: p.Category?.select?.name ?? '', project: projectOf(title), due });
  } else if (status === 'Not Started' || status === 'Postponed') {
    open.push({ due: d, status });
  }
}
tasks.sort((a, b) => a.d.localeCompare(b.d));
open.sort((a, b) => a.due.localeCompare(b.due));

const out = { year, from, to, generatedAt: new Date().toISOString(), commits, tasks, open };
const file = join(ROOT, 'data', 'wrapped', `${year}.json`);
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(out) + '\n');
console.log(`Wrote ${file}: ${from} -> ${to}, ${commits.reduce((a, b) => a + b, 0)} commits, ${tasks.length} completed tasks, ${open.length} open`);

// Refresh the encrypted copy that actually gets committed and deployed.
execFileSync(process.execPath, [join(ROOT, 'scripts', 'seal-wrapped.mjs')], { stdio: 'inherit' });
