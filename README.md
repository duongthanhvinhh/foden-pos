# Personal Operating System (POS)

AI-powered personal website and life dashboard: a bilingual (EN/VI) public portfolio plus a private system for goals, calendar, learning, habits, reading, sports, knowledge, blogging and a Gemini assistant grounded in your own data.

**Stack:** Next.js 15 (App Router, RSC, Server Actions) · TypeScript strict · Tailwind v4 · Radix/shadcn-style UI · Framer Motion · Supabase (Postgres + RLS, Auth, Storage) · Gemini (`@google/genai`) · next-intl · Vercel. Everything runs on free tiers.

Full design (24 sections, ERD, flows, strategies): [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com) (pick the region closest to your Vercel region, e.g. Singapore).
2. Apply the migrations in order, either in the SQL editor (paste each file from `supabase/migrations/`) or with the CLI:
   ```bash
   npx supabase link --project-ref <ref>
   ```
   ```bash
   npx supabase db push
   ```
3. **Authentication → Providers → Email**: disable *Allow new users to sign up*.
4. **Authentication → Users → Add user**: create the owner account (email + password). The `handle_new_user` trigger seeds the profile, settings, note categories, habits, learning tracks (IELTS / HSK / Master's) and sports with their default metrics.
5. Optional: edit the email in `supabase/seed.sql` and run it to load the portfolio content (education, timeline, interests, focus areas).
6. Copy the owner's user id (Users table) for `SITE_OWNER_ID`.

### 2. Environment

```bash
cp .env.example .env.local
```

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL (sitemap, OG, JSON-LD) |
| `SITE_OWNER_ID` | `auth.users.id` whose public profile the site renders |
| `OWNER_EMAILS` | Comma-separated allowlist for `/dashboard` |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey) key (free tier). Enables the assistant, insights and automatic translation |
| `GEMINI_MODEL`, `GEMINI_TRANSLATION_MODEL` | Optional. Defaults `gemini-flash-latest` (assistant) and `gemini-flash-lite-latest` (translation); aliases survive model retirements |

No service-role key is used anywhere: the app only acts as the anonymous visitor or the signed-in owner, and RLS enforces everything.

### 3. Run

```bash
npm install
```
```bash
npm run dev
```

Public site: `http://localhost:3000` (Vietnamese at `/vi`). Dashboard: `/dashboard`.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` / `npm start` | Production build (webpack) / serve. Requires Node 22 (see `.nvmrc`). `prebuild` clears `.next/cache/fetch-cache` so a build never reuses data fetched before a schema migration. |
| `npm run lint` | ESLint (Next + TypeScript rules, domain-layer import boundaries) |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm test` | Vitest: domain rules + core kernel |
| `npm run test:e2e` | Playwright: public pages (EN/VI), auth guard, API guard, axe a11y, desktop + mobile |
| `npm run i18n:translate` / `npm run i18n:check` | Fill missing Vietnamese UI strings with Gemini / list missing keys |
| `npm run db:push` / `npm run db:types` | Supabase CLI helpers |

E2E needs Supabase env vars, but placeholder values work: public pages fall back to default content and never throw. On macOS versions without a bundled Playwright Chromium, run with `E2E_CHANNEL=chrome` to use the installed Chrome.

## Deploy (Vercel)

1. Push to GitHub and import the repo in Vercel (framework preset: Next.js).
2. Add the environment variables for Production and Preview.
3. Pull requests get Preview deployments and `main` deploys to Production. `.github/workflows/ci.yml` runs lint → typecheck → unit → build → e2e, so make those checks required in branch protection.
4. Migrations: run the manual **Database migrations** workflow (needs the `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` and `SUPABASE_DB_PASSWORD` secrets).
5. In Supabase **Auth → URL configuration**, add your Vercel domain to the redirect URLs (needed for `/auth/callback` with OAuth or magic links).

## Bilingual content (write once)

Write public content in **one** language (the "Written in" field; blog posts use "Post language"). When you save, Gemini translates it into the other language in the background and the public site serves each visitor their language. Each form has a translation panel: entries marked *Auto* are refreshed when you change the original; anything you edit becomes *Edited* and is never overwritten (it is flagged if the original changes later). Use **Settings → Translate all public content** for existing content. Private data is never translated or sent to Gemini.

Note: on Google's free tier, submitted content may be used to improve Google's products. Only public content is sent.

## Architecture in one paragraph

Each bounded context lives in `src/modules/<context>/{domain,application,infrastructure,presentation}`.
- **Domain:** zod entities and pure business rules (streaks, GPA, schedule slippage, pace, productivity score). It never imports Next, Supabase or Gemini; ESLint enforces this.
- **Application:** services orchestrate use cases against repository interfaces.
- **Infrastructure:** implements the interfaces with a generic, zod-validated `SupabaseCrudRepository` and a Gemini adapter.
- **Presentation:** thin Server Actions (`createFormAction` maps validation and errors into a uniform `ActionState`) plus server and client components.

`src/infrastructure/container.ts` is the per-request composition root.

The AI assistant uses Gemini **function calling** with seven read-only, RLS-scoped tools, so answers are built from your real data. The productivity score is deterministic, and the AI explains it rather than inventing one.

## Known limitations / next steps

- **Router refresh watchdog.** In production builds, the router update triggered by a successful Server Action (or `router.refresh()`) intermittently never commits: the data is saved and the server returns the fresh page, but React keeps the update suspended. Not attributable to app code so far (data, actions, router queue and Flight chunks all verified). Every mutating component therefore uses `useCommitWatchdog` (`src/components/shared/use-commit-watchdog.ts`): if a successful mutation has not re-rendered within 2 s, the page reloads and re-shows the success toast. Remove it once the upstream issue is identified/fixed.
- **Never copy SQL containing non-ASCII text with `pbcopy`** unless your shell has a UTF-8 locale (`LC_ALL=en_US.UTF-8 pbcopy < file.sql`); otherwise emoji and Vietnamese text are corrupted (Mac Roman). Migration `0007` repairs such corruption and is pure ASCII.
- Server-side error toasts (validation and domain messages) are English. UI strings are fully bilingual.
- Blog `view_count` exists (with an RPC), but no client beacon calls it yet.
- The rate limiter is per-instance memory; swap it for Upstash Redis (free tier) if you ever need multi-instance guarantees.
- Integration tests for repositories and RLS against `supabase start` are designed (see ARCHITECTURE §21) but not yet written.

---

## Ideas: from portfolio to a real Personal Operating System

**Rituals and automation**
1. **Weekly review ritual.** A guided Sunday flow covers the AI weekly insight, goals behind schedule, habit misses and next week's calendar, and ends with committing three priorities. Vercel Cron generates the insight automatically.
2. **Morning brief and evening shutdown.** The morning brief is today's agenda, habits due and what to study, derived from track targets versus logged time. The evening shutdown is quick logging plus a one-line journal.
3. **Email or Telegram digests.** Daily and weekly summaries pushed through Vercel Cron and a Resend or Telegram bot, both on free tiers.

**Capture everywhere**
4. **Command palette (⌘K).** Global search across notes, goals, posts and books, plus quick actions such as "log 30 min IELTS" or "new event tomorrow 9am" parsed by Gemini.
5. **Quick capture.** A PWA with offline capture, a Telegram bot ("ran 5 km in 28 min" becomes a sport session) and an iOS Shortcut that hits a signed webhook.
6. **Natural-language logging.** Write-tools for the assistant with an explicit confirm step, e.g. "Add an event Friday 7pm football", which shows a preview and saves on approval.

**Learning engine**
7. **Spaced repetition.** Turn knowledge notes and HSK vocabulary into flashcards with an SM-2 schedule, and count reviews as study time automatically.
8. **IELTS mock-score tracker.** Per-skill bands (L/R/W/S) over time. Gemini grades Writing Task 2 essays against the band descriptors.
9. **Master's thesis tracker.** Milestones, reading list, supervisor meetings and a word-count burndown.

**Insight layer**
10. **Correlations.** "You study 40% more on days you exercise." Simple stats across modules, explained by the AI.
11. **OKRs.** Link goals to key results computed from real data (study minutes, sessions, books) instead of manual progress.
12. **Life-balance radar.** A monthly score per life area against targets you set yourself.
13. **Semantic search (RAG).** Embed notes and posts with Gemini embeddings in Supabase `pgvector`, so the assistant can answer "what did I learn about X?" with citations.

**Platform**
14. **Integrations.** Google Calendar two-way sync, Strava or Health imports for sports, and GitHub contribution stats on the public site.
15. **Public "Now" page and changelog.** Auto-generated from current focus, recent posts and milestones.
16. **Data ownership.** One-click JSON/Markdown export of everything, plus nightly backups to a private Storage bucket.
