# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start dev server at http://localhost:8080
npm run build      # Production build
npm run lint       # ESLint check
npm run preview    # Preview production build locally
```

## Architecture

Single-page React + TypeScript app built with Vite. Three routes:

- `/` — Main portfolio (one long scrollable page)
- `/progress` — Private productivity dashboard, behind the owner login (see "Private area" below; not linked in the main nav)
- `/chat` — Private, PIN-gated chat that logs work into Notion and answers planning/prioritization
  questions (not linked in the main nav)
- `/wrapped` and `/wrapped/:year` — Year-in-review story (Spotify Wrapped / YouTube Recap format), part of the private
  area (same login as `/progress`, plus owner-made share links), lazy-loaded. See "Wrapped" below

**Main page composition** ([src/App.tsx](src/App.tsx)): `Header` → `SocialSidebar` → `EasterEgg` → `Hero` → `About` → `Projects` → `Skills` → `Contact` → `Footer`, wrapped in `ScrollProgress`.

### Key directories

- [src/sections/](src/sections/) — Full-page sections (`Hero`, `About`, `Projects`, `Skills`, `Contact`, `Progress`, `Chat`)
- [src/components/](src/components/) — Shared UI (`Header`, `Footer`, `NavLinks`, `SocialSidebar`, `ScrollProgress`, `CVModal`, `EasterEgg`, `GitHubActivity`)
- [src/components/ui/](src/components/ui/) — shadcn primitives, used by both `Chat.tsx` and `Progress.tsx`
- [src/data/](src/data/) — Static data (`projects.ts` defines the `Project` interface and the three featured projects; `socialLinks.ts` for sidebar links)
- [src/utils/notionClient.ts](src/utils/notionClient.ts) — Fetches the raw task list from `api/progress/tasks.ts` (owner session required; reads Notion server-side with pagination). This replaced the public `notion-proxy` worker, which anyone with its URL could read
- [src/utils/chatClient.ts](src/utils/chatClient.ts) — Talks to the `notion-chat` Cloudflare Worker (sibling project at `/home/Bri/Desktop/work/notion-chat-worker/notion-chat`): the PIN-gated chat/logging endpoints used by `Chat.tsx`, and `fetchProgressStats()`, the **canonical, paginated** stats calculation. **`notion-chat` is not currently deployed** — see [src/lib/progressDataSource.ts](src/lib/progressDataSource.ts)
- [src/lib/progressDataSource.ts](src/lib/progressDataSource.ts) — The single switch (`VITE_STATS_SOURCE` env var, see `.env.example`) deciding whether `Progress.tsx` gets its stats from the `notion-chat` worker (`'worker'`, canonical) or computes them client-side (`'local'`, current default — the fallback used while `notion-chat` isn't deployed). Flip the env var once it's deployed; don't hardcode a branch anywhere else
- [src/lib/computeProgressStats.ts](src/lib/computeProgressStats.ts) — The `'local'` fallback: a deliberate second copy of `notion-chat/worker/stats.ts`'s calculation, kept in sync manually (see that file's header comment and `notion-chat/DECISIONS.md` #2)

### Theming

The app uses a custom **"Deep Slate Comfort"** dark theme defined entirely via CSS variables in [src/index.css](src/index.css). All colors are HSL values referenced through Tailwind utility classes (`bg-background`, `text-foreground`, `text-primary`, etc.). The primary accent is electric cyan (`hsl(190 90% 50%)`), secondary is muted violet, accent is deep pink.

Custom Tailwind tokens are in [tailwind.config.ts](tailwind.config.ts): gradient utilities (`bg-gradient-primary`, `bg-gradient-subtle`, `bg-gradient-glow`), and animations (`fade-in`, `fade-in-up`, `slide-in`, `glow-pulse`, `float`).

### shadcn/ui

Component library configured in [components.json](components.json). Import path alias `@/` resolves to `src/`. shadcn components live at `@/components/ui/`. Add new shadcn components with `npx shadcn@latest add <component>`.

### Progress dashboard

[src/sections/Progress.tsx](src/sections/Progress.tsx) is a Tailwind/shadcn analytics dashboard: a fixed-width left rail of bare numbers (Overview, Task health, Current status) next to a wide right column of everything spatial (the activity heatmap, velocity/monthly/capacity charts, a horizontal bar chart of category completions). Colors are drawn from [src/lib/progress-palette.ts](src/lib/progress-palette.ts) (validated against the dataviz skill's CVD/contrast checks — re-validate if you change it). It renders streaks, velocity trends, capacity analysis, and burnout detection but does not compute any of it itself; see `progressDataSource.ts` above for where the numbers actually come from.

### Chat (logging + planning assistant)

[src/sections/Chat.tsx](src/sections/Chat.tsx) is a PIN-gated chat page, built with Tailwind/shadcn (unlike Progress, which deliberately isn't). You describe what you worked on; Claude (via the `notion-chat` worker) drafts a Notion entry that you must explicitly confirm before it's written — it never writes silently. The same chat can discuss planning/prioritization, grounded in the real stats from `fetchProgressStats()`. Full design rationale — including why writes are confirm-first, why the stats calculation isn't duplicated between this and `Progress.tsx`, and known v1 limitations — lives in `notion-chat`'s `DECISIONS.md`, not here; read that before changing how logging or stats work.

### Private area (/progress and /wrapped)

One owner login covers both. [src/components/OwnerGate.tsx](src/components/OwnerGate.tsx) shows the login screen for `/progress`;
Wrapped has its own styled one. The real protection is server-side: every private data endpoint
([api/progress/tasks.ts](api/progress/tasks.ts), [api/wrapped/data.ts](api/wrapped/data.ts)) refuses requests without the
`owner_session` cookie, which [api/session.ts](api/session.ts) sets after the password checks out. Auth code:
[server/auth.ts](server/auth.ts). Server-only env vars (Vercel settings, and `.env.local` for `npm run dev`):
`OWNER_PASSWORD_HASH`, `OWNER_SIGNING_KEY` (both from `node scripts/owner-password.mjs`), `NOTION_TOKEN`, `NOTION_DATABASE_ID`,
`WRAPPED_DATA_KEY` (from `node scripts/seal-wrapped.mjs`).
`api/` runs as Vercel Functions; `npm run dev` serves the same files through the middleware in [vite.config.js](vite.config.js)
(add new routes to its `API_ROUTES`). Type-check with `npx tsc -p tsconfig.api.json`. `package.json` is `"type": "module"`, so
imports inside `api/` and `server/` need explicit `.js` extensions. Never put private data in `src/` (it ships publicly), and
note that `VITE_STATS_SOURCE='worker'` would read stats from notion-chat's public `/stats`, outside this login.

### Wrapped (year in review)

[src/sections/wrapped/](src/sections/wrapped/) is a story player: one fact per 9:16 card, segmented progress, tap right/left
to move, hold or Space to pause, any card saved as a PNG (`html-to-image`, via [src/lib/wrapped/share.ts](src/lib/wrapped/share.ts)).
Linked from the `/progress` header ("View Wrapped").

- **Sharing.** Logged in, the owner can copy a share link (signed, one year, 30 days) that opens that year's Wrapped
  without the password; it opens nothing else. Rotating `OWNER_SIGNING_KEY` (`node scripts/owner-password.mjs --rotate-key`)
  revokes every link and logs out every device.
- **Nothing private goes in `src/`, and nothing readable goes in git (the GitHub repo is public).** Snapshots, notes and
  `config.json` live in `data/wrapped/` but are gitignored. Only their AES-256-GCM copies in [data/wrapped/sealed/](data/wrapped/sealed/)
  are committed and bundled into the functions (`includeFiles` in [vercel.json](vercel.json)); `server/wrapped/store.ts` decrypts
  them with `WRAPPED_DATA_KEY`. After editing `notes.json`, run `node scripts/seal-wrapped.mjs` (the generator does it for you).
  Only `WRAPPED_PERSON` (name, site) is public.
- **Data is a snapshot.** `node scripts/build-wrapped.mjs [year]` writes `data/wrapped/<year>.json` (and reseals) from the GitHub
  contribution calendar (your local `gh` login, so private repos and Lovable bot commits count) and Notion (via `.env.local`). Re-run to
  catch up, and once in early January for the final year. `data/wrapped/config.json` (local only) renames
  projects (`aliases`, e.g. Mervonn -> AssetTrav) and removes names entirely (`hidden`; their days still count, unnamed).
- **Every figure is computed** in [src/lib/wrapped/compute.ts](src/lib/wrapped/compute.ts); slides never hard-code numbers.
  Tone rule: report drops as drops and comebacks as comebacks. Peak, drops, comeback, verdict, work type and targets are
  rule-based; read the rules there before changing copy that depends on them.
- **Hand-written context** (path landmarks, the "what this can't see" card) is in `data/wrapped/notes.json` (local only; sealed copy committed).
  Keep business specifics (client visits, demos) out of it.

### Deployment

Deployed to [brian.cnbcode.com](https://brian.cnbcode.com) via Vercel. [vercel.json](vercel.json) rewrites all routes to `index.html` to support client-side routing.
