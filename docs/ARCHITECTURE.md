# Personal Operating System (POS) — Architecture & Design

> AI-powered personal website and life dashboard.
> Stack: Next.js 15 (App Router, RSC, Server Actions) · TypeScript strict · TailwindCSS v4 · shadcn/ui-style primitives · Framer Motion · Supabase (Postgres, Auth, Storage) · Gemini API · Vercel.
> Every component is chosen to run on free tiers (Vercel Hobby, Supabase Free, Gemini API free tier).

---

## 1. System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser"]
    RSC["RSC payload / HTML"]
    CC["Client islands<br/>(FullCalendar, Tiptap, Recharts, Chat)"]
  end

  subgraph Vercel["Vercel (Edge + Node runtimes)"]
    MW["middleware.ts<br/>session refresh + route guard"]
    APP["App Router<br/>Server Components"]
    SA["Server Actions<br/>(mutations)"]
    API["Route Handlers<br/>/api/ai/*, /api/health, /auth/*"]
    subgraph Core["Application core (src/modules/*)"]
      D["Domain<br/>entities · value objects · rules"]
      A["Application<br/>use-case services"]
      I["Infrastructure<br/>Supabase repositories · Gemini gateway"]
    end
  end

  subgraph Supabase["Supabase"]
    AUTH["Auth (GoTrue)"]
    PG[("Postgres + RLS")]
    ST["Storage buckets"]
  end

  GEM["Google Gemini API"]

  Client --> MW --> APP
  APP --> A
  SA --> A
  API --> A
  A --> D
  A --> I
  I --> PG
  I --> ST
  I --> GEM
  MW --> AUTH
```

### Layering (Clean Architecture)

| Layer | Location | Depends on | Responsibility |
|---|---|---|---|
| Presentation | `src/app/**`, `src/modules/*/presentation` | Application | Routes, RSC pages, client islands, Server Actions (thin adapters: parse `FormData` → call service → revalidate) |
| Application | `src/modules/*/application` | Domain, repository **interfaces** | Use cases / orchestration (e.g. `GoalService.recordProgress`) |
| Domain | `src/modules/*/domain` | nothing (zod only) | Entities, invariants, pure business rules (streaks, GPA, pace, schedule slippage, productivity score) |
| Infrastructure | `src/modules/*/infrastructure`, `src/infrastructure` | Domain | Supabase repositories, Gemini gateway, logger, env |
| Composition root | `src/infrastructure/container.ts` | all | Per-request wiring of repositories → services (manual DI, no framework) |

Rules enforced by convention and review:

- Domain code never imports `next/*`, `@supabase/*` or `@google/genai`.
- Repositories are declared as interfaces in the domain and implemented in infrastructure (Dependency Inversion).
- Server Actions and Route Handlers contain no business logic.

### Bounded contexts (DDD)

| Context | Aggregates |
|---|---|
| Identity & Profile | Profile, Education, Language, Certificate, Achievement, SocialLink, TimelineEvent, InterestArea, FocusArea |
| Goals | Goal (+ GoalProgress entries) |
| Calendar | Event |
| Publishing | BlogPost, BlogCategory, BlogImage |
| Knowledge | Note, NoteCategory |
| Learning | LearningTrack (+ LearningSubject, LearningLog) |
| Habits | Habit (+ HabitLog) |
| Reading | Book (+ BookNote) |
| Sports | Sport (+ SportMetric definitions, SportSession) |
| Intelligence | AiConversation (+ AiMessage), AiInsight |
| Analytics | AnalyticsSnapshot (read model) |
| Settings | UserSettings |

---

## 2. Database Schema

Full DDL: `supabase/migrations/*.sql`. Conventions:

- `id uuid primary key default gen_random_uuid()`.
- `user_id uuid not null default auth.uid() references auth.users on delete cascade` — the app never passes `user_id`; Postgres fills it from the JWT and RLS verifies it.
- `created_at` / `updated_at timestamptz` maintained by the `set_updated_at()` trigger.
- Enumerations are Postgres `check` constraints (easier to evolve than `enum` types).
- Public-facing tables carry `is_public boolean`.
- `users` in the requirements maps to Supabase-managed `auth.users`; `profiles` is its 1:1 public extension, created by the `handle_new_user()` trigger together with `settings`, default note categories, sports and habits.

Tables: `content_translations, profiles, educations, languages, certificates, achievements, social_links, timeline_events, interest_areas, focus_areas, goals, goal_progress, events, blog_categories, blogs, blog_images, note_categories, notes, habits, habit_logs, learning_tracks, learning_subjects, learning_logs, books, book_notes, sports, sport_metrics, sport_sessions, ai_conversations, ai_messages, ai_insights, analytics, settings, contact_messages`.

Dynamic sport metrics: `sport_metrics` holds per-sport metric **definitions** (`key, label, unit, data_type`). A session stores values in `sport_sessions.metrics jsonb` keyed by `key`. The application validates values against the definitions, so users can add custom metrics without schema changes.

Full-text search: `notes.search_vector` and `blogs.search_vector` are generated `tsvector` columns with GIN indexes (`simple` config, language-agnostic for EN/VI/ZH mixed content).

---

## 3. ERD

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  AUTH_USERS ||--|| SETTINGS : has
  AUTH_USERS ||--o{ EDUCATIONS : has
  AUTH_USERS ||--o{ LANGUAGES : has
  AUTH_USERS ||--o{ CERTIFICATES : has
  AUTH_USERS ||--o{ ACHIEVEMENTS : has
  AUTH_USERS ||--o{ SOCIAL_LINKS : has
  AUTH_USERS ||--o{ TIMELINE_EVENTS : has
  AUTH_USERS ||--o{ INTEREST_AREAS : has
  AUTH_USERS ||--o{ FOCUS_AREAS : has
  AUTH_USERS ||--o{ GOALS : owns
  GOALS ||--o{ GOAL_PROGRESS : tracks
  AUTH_USERS ||--o{ EVENTS : schedules
  AUTH_USERS ||--o{ BLOG_CATEGORIES : defines
  BLOG_CATEGORIES ||--o{ BLOGS : groups
  AUTH_USERS ||--o{ BLOGS : writes
  BLOGS ||--o{ BLOG_IMAGES : contains
  AUTH_USERS ||--o{ NOTE_CATEGORIES : defines
  NOTE_CATEGORIES ||--o{ NOTES : groups
  AUTH_USERS ||--o{ HABITS : builds
  HABITS ||--o{ HABIT_LOGS : "checked in"
  AUTH_USERS ||--o{ LEARNING_TRACKS : follows
  LEARNING_TRACKS ||--o{ LEARNING_SUBJECTS : contains
  LEARNING_TRACKS ||--o{ LEARNING_LOGS : logs
  AUTH_USERS ||--o{ BOOKS : reads
  BOOKS ||--o{ BOOK_NOTES : annotates
  AUTH_USERS ||--o{ SPORTS : plays
  SPORTS ||--o{ SPORT_METRICS : defines
  SPORTS ||--o{ SPORT_SESSIONS : records
  AUTH_USERS ||--o{ AI_CONVERSATIONS : starts
  AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
  AUTH_USERS ||--o{ AI_INSIGHTS : receives
  AUTH_USERS ||--o{ ANALYTICS : snapshots
  AUTH_USERS ||--o{ CONTACT_MESSAGES : receives

  PROFILES { uuid id PK "= auth.users.id" text full_name text headline text tagline text bio text avatar_url text cv_url date birth_date bool is_public }
  GOALS { uuid id PK uuid user_id FK text title text horizon "short|long" text status "active|completed|archived" int progress date target_date text priority }
  GOAL_PROGRESS { uuid id PK uuid goal_id FK int value text note timestamptz recorded_at }
  EVENTS { uuid id PK text title text category text priority timestamptz start_at timestamptz end_at bool all_day }
  BLOGS { uuid id PK text slug UK text status "draft|published" text content_html jsonb content_json text[] tags int reading_time timestamptz published_at }
  NOTES { uuid id PK uuid category_id FK text title text content_html text content_text text[] tags tsvector search_vector }
  HABITS { uuid id PK text name int target_per_week bool archived }
  HABIT_LOGS { uuid id PK uuid habit_id FK date logged_on UK }
  LEARNING_TRACKS { uuid id PK text kind "ielts|chinese|masters|custom" text current_level text target_level numeric current_score numeric target_score int progress }
  LEARNING_SUBJECTS { uuid id PK uuid track_id FK text name numeric credits numeric grade text status }
  LEARNING_LOGS { uuid id PK uuid track_id FK date logged_on int minutes text activity }
  BOOKS { uuid id PK text status "reading|completed|wishlist" int total_pages int current_page int rating }
  BOOK_NOTES { uuid id PK uuid book_id FK text content int page }
  SPORTS { uuid id PK text name text icon text color }
  SPORT_METRICS { uuid id PK uuid sport_id FK text key text label text unit text data_type }
  SPORT_SESSIONS { uuid id PK uuid sport_id FK date session_date int duration_minutes text location jsonb metrics }
  AI_CONVERSATIONS { uuid id PK text title }
  AI_MESSAGES { uuid id PK uuid conversation_id FK text role text content }
  AI_INSIGHTS { uuid id PK text kind int score text content date period_start }
  ANALYTICS { uuid id PK text period date period_start jsonb metrics }
  SETTINGS { uuid user_id PK text timezone int weekly_study_goal_minutes int monthly_reading_goal bool ai_enabled }
```

---

## 4. Folder Structure

```
.
├── docs/ARCHITECTURE.md
├── supabase/
│   ├── migrations/            # ordered SQL migrations (schema, RLS, storage)
│   └── seed.sql               # optional demo content for the owner account
├── e2e/                       # Playwright specs
├── src/
│   ├── app/                   # Presentation: routes only
│   │   ├── [locale]/          # next-intl locale segment (en default, vi)
│   │   │   ├── (public)/      # Home (all public sections), /blog, /blog/[slug]
│   │   │   ├── (auth)/login/
│   │   │   └── dashboard/     # Private area, one folder per sidebar item
│   │   ├── auth/callback|signout/
│   │   ├── api/ai/chat|insights, api/health
│   │   ├── globals.css, sitemap.ts, robots.ts
│   ├── i18n/                  # routing.ts, request.ts, navigation.ts
│   ├── messages/              # en.json, vi.json
│   ├── core/                  # Shared kernel (framework-free)
│   │   ├── errors.ts, result.ts, action-state.ts, validation.ts, utils.ts, dates.ts
│   ├── infrastructure/
│   │   ├── env.ts, logger.ts, container.ts
│   │   ├── supabase/ (server.ts, browser.ts, middleware.ts, repository.ts, mapper.ts)
│   │   └── ai/gemini.ts
│   ├── modules/<context>/
│   │   ├── domain/            # entities (zod), rules, repository interfaces
│   │   ├── application/       # services (use cases)
│   │   ├── infrastructure/    # Supabase repository implementations
│   │   └── presentation/      # server actions + module components
│   ├── components/
│   │   ├── ui/                # shadcn-style primitives
│   │   ├── layout/            # header, footer, sidebar, theme toggle
│   │   └── shared/            # form dialog, heatmap, stat card, empty state
│   └── middleware.ts
└── .github/workflows/      # ci.yml, db-push.yml
```

---

## 5. API Design

Mutations use **Server Actions** (type-safe, CSRF-protected by Next.js origin checks, progressive enhancement). Route Handlers are only used where an HTTP contract is needed.

### Server Actions (by module)

| Module | Actions |
|---|---|
| profile | `saveProfile`, `uploadAvatar`, `uploadCv`, `saveCollectionItem(collection)`, `deleteCollectionItem(collection)` — collections: educations, languages, certificates, achievements, social_links, timeline_events, interest_areas, focus_areas |
| goals | `saveGoal`, `deleteGoal`, `recordGoalProgress`, `completeGoal`, `archiveGoal` |
| calendar | `saveEvent`, `deleteEvent`, `moveEvent` (drag & drop) |
| blog | `saveBlog`, `deleteBlog`, `saveBlogCategory`, `registerBlogImage` |
| knowledge | `saveNote`, `deleteNote`, `saveNoteCategory` |
| learning | `saveTrack`, `deleteTrack`, `logStudy`, `deleteLog`, `saveSubject`, `deleteSubject` |
| habits | `saveHabit`, `deleteHabit`, `toggleHabit` |
| reading | `saveBook`, `deleteBook`, `saveBookNote`, `deleteBookNote` |
| sports | `saveSport`, `deleteSport`, `saveMetric`, `deleteMetric`, `saveSession`, `deleteSession` |
| settings | `saveSettings` |
| contact | `sendContactMessage` (anonymous, honeypot + length limits + RLS) |

All actions return a discriminated union:

```ts
type ActionState<T> =
  | { status: "idle" }
  | { status: "success"; message?: string; data?: T }
  | { status: "error"; message: string; fieldErrors?: Record<string, string[]> };
```

### Route Handlers

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/ai/chat` | owner | `{ conversationId?, message }` → `{ conversationId, reply }`. Gemini with function calling over the user's data |
| POST | `/api/ai/insights` | owner | `{ kind: "daily"\|"weekly"\|"monthly" }` → stored `AiInsight` |
| GET | `/api/health` | public | liveness + DB reachability (for uptime monitor) |
| GET | `/auth/callback` | public | OAuth / magic-link code exchange |
| POST | `/auth/signout` | owner | clears session |

---

## 6. UI/UX Design

- **Public site**: single long-scroll home page (Hero → About → Areas of Interest → Current Focus → Journey → Learning Preview → Stories → Contact) plus `/blog`. Sticky translucent header with section anchors (Apple/Vercel style), subtle animated grid + radial green glow behind the hero, Framer Motion fade-up on scroll (respects `prefers-reduced-motion`).
- **Dashboard**: Linear/Raycast-inspired shell — collapsible left sidebar, top bar with breadcrumb-style title, theme toggle and `⌘K`-ready slot. Content uses cards on a `secondary` background, generous whitespace, 14px base density.
- Interaction pattern: list + **dialog forms** for create/edit (no page reloads), optimistic toasts (Sonner), destructive actions behind a confirm.
- Empty states always explain the next action.

## 7. Design System

| Token | Light | Dark |
|---|---|---|
| `--primary` | `#22C55E` | `#22C55E` |
| `--primary-strong` | `#15803D` | `#4ADE80` |
| `--background` | `#FFFFFF` | `#09090B` |
| `--secondary` | `#F8FAFC` | `#111113` |
| `--foreground` | `#0F172A` | `#F8FAFC` |
| `--muted-foreground` | `#64748B` | `#94A3B8` |
| `--border` | `#E2E8F0` | `#27272A` |

- Typography: Geist Sans / Geist Mono (`next/font`), scale 12/14/16/20/24/36/48/60, tight tracking on headings.
- Radius: `--radius: 0.75rem` (cards `rounded-xl`, inputs `rounded-lg`).
- Elevation: borders over shadows; one soft shadow level for floating layers.
- Motion: 150–250 ms, `ease-out`, no motion when reduced-motion is set.
- Components: `Button` (cva variants: default, secondary, outline, ghost, destructive, link; sizes sm/md/lg/icon), `Card`, `Input`, `Textarea`, `Select`, `Label`, `Badge`, `Progress`, `Dialog`, `Tabs`, `Skeleton`, plus composites `FormDialog`, `StatCard`, `Heatmap`, `EmptyState`.

## 8. Authentication Flow

```mermaid
sequenceDiagram
  participant U as Owner
  participant N as Next.js
  participant S as Supabase Auth
  U->>N: POST /login (email+password) via Server Action
  N->>S: signInWithPassword
  S-->>N: access + refresh token
  N-->>U: Set-Cookie (httpOnly, sb-*) + redirect /dashboard
  U->>N: any request
  N->>N: middleware: supabase.auth.getUser() refreshes tokens, rewrites cookies
```

- `@supabase/ssr` cookie-based sessions; tokens never exposed to JS beyond what the SDK requires.
- Public sign-up is **disabled** in Supabase (Auth → Providers → Email → disable sign-ups); the owner account is created from the Supabase dashboard.
- Optional GitHub OAuth / magic link land on `/auth/callback` (PKCE code exchange).
- Always use `getUser()` (server-verified) — never `getSession()` — for authorization decisions.

## 9. Authorization Flow

Defence in depth, three layers:

1. **Middleware** — `/dashboard/**` and `/api/ai/**` require a verified user whose email is in `OWNER_EMAILS`; otherwise redirect to `/login` (pages) or `401` (API).
2. **Service layer** — `requireUser()` in the container throws `UnauthorizedError` for private use cases.
3. **Postgres RLS** — every table: `auth.uid() = user_id` for all operations. Public read policies only where `is_public = true` (or `status = 'published'` for blogs). Anonymous `insert` only on `contact_messages` with length checks.

Public pages use the anon key and are scoped by `SITE_OWNER_ID`, so they can only ever read what RLS exposes.

## 10. Supabase Database Design

- Migrations in `supabase/migrations`, applied with `supabase db push` (CI) or the SQL editor.
- `0001` extensions + helpers (`pgcrypto`, `set_updated_at`), `0002` tables + indexes + generated columns, `0003` RLS policies, `0004` storage buckets + policies, `0005` `handle_new_user` bootstrap trigger.
- Indexes: every FK, `(user_id, <date column>)` for time-series tables, GIN on `tsvector` and `tags`.
- Integrity: `check` constraints for ranges (progress 0–100, rating 1–5, minutes > 0), `unique (habit_id, logged_on)`, `unique (user_id, slug)`, `end_at >= start_at`.
- Types: `npm run db:types` (Supabase CLI) can generate `database.types.ts`; repositories additionally validate rows with zod so schema drift fails loudly.

## 11. Supabase Storage Design

| Bucket | Public | Path convention | Max size | MIME |
|---|---|---|---|---|
| `avatars` | yes | `{uid}/avatar-{ts}.{ext}` | 2 MB | image/* |
| `blog-images` | yes | `{uid}/{blogId or draft}/{ts}-{name}` | 5 MB | image/* |
| `documents` | yes | `{uid}/cv.pdf` | 5 MB | application/pdf |
| `private` | no | `{uid}/**` | 10 MB | any (signed URLs, 60 s) |

Policies: `insert/update/delete` allowed only when `(storage.foldername(name))[1] = auth.uid()::text`. Public buckets are readable by anyone; `private` requires ownership. Images are served through `next/image` with the Supabase host whitelisted.

## 12. Gemini Integration

- SDK: `@google/genai`, model `gemini-2.5-flash` (free tier, configurable via `GEMINI_MODEL`).
- **Function calling** gives the model read-only, RLS-scoped access to the owner's data:
  `get_events(from,to)`, `get_goals(status)`, `get_learning_overview(days)`, `get_habits_overview(days)`, `get_reading_overview()`, `get_sports_overview(days)`, `get_today_context()`.
- Loop: user message → Gemini → tool calls executed server-side with the user's Supabase client → results returned as `functionResponse` → final answer (max 5 rounds).
- System prompt fixes persona (personal chief-of-staff), timezone, today's date, answer language = question language, and forbids inventing data not returned by tools.
- History: last 20 messages from `ai_messages` per conversation.
- **Insights** (`/api/ai/insights`): a deterministic analytics snapshot (computed in the domain layer, including the rule-based productivity score) is sent to Gemini with a JSON-mode response schema; the result is persisted in `ai_insights` to avoid recomputation and quota burn.
- Quota protection: per-user rate limit (in-memory token bucket per instance + daily counter in DB), graceful degradation to the deterministic summary when Gemini is unavailable.

## 13. Vercel Deployment Architecture

- Git integration: `main` → Production, pull requests → Preview deployments.
- Runtime: Node.js for Server Actions / AI routes (`maxDuration = 30`), Edge for middleware.
- Env vars (Production/Preview separated): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `SITE_OWNER_ID`, `OWNER_EMAILS`, `GEMINI_API_KEY`, `GEMINI_MODEL`.
- No service-role key is deployed — the app only ever acts as the anon or logged-in user.
- Caching: public pages use ISR (`revalidate = 3600`) plus on-demand `revalidatePath` from Server Actions.
- Region: pin Vercel functions to the Supabase region (e.g. `sin1` ↔ `ap-southeast-1`) to minimise latency.

## 14. State Management Strategy

| State | Owner |
|---|---|
| Server data | React Server Components (fetched per request; no client cache library needed) |
| Mutations | Server Actions + `useActionState` + `revalidatePath` |
| URL state (filters, search, tabs, calendar view) | `searchParams` |
| Ephemeral UI (dialog open, editor content) | local `useState` |
| Theme | `next-themes` |
| Chat transcript | local state, persisted server-side in `ai_messages` |

No global client store is required; this keeps bundles small and avoids cache-invalidation bugs.

## 15. Error Handling Strategy

- Typed error hierarchy in `core/errors.ts`: `ValidationError`, `NotFoundError`, `UnauthorizedError`, `ConflictError`, `InfrastructureError`, `ExternalServiceError`.
- Repositories translate Supabase/PostgREST errors (`23505` → `ConflictError`, `PGRST116` → `NotFoundError`, …).
- `createAction()` wraps every Server Action: zod validation → field errors; known `AppError` → user-safe message; unknown → logged with correlation id, generic message returned.
- Route segments have `error.tsx` boundaries and `loading.tsx` skeletons; `not-found.tsx` for missing slugs.
- AI failures degrade to deterministic summaries instead of failing the page.

## 16. Security Best Practices

- RLS on every table; no service-role key in the app.
- Owner allowlist in middleware; sign-ups disabled.
- Zod validation on every boundary (FormData, JSON bodies, DB rows, AI tool arguments).
- Blog/notes HTML sanitised server-side with `sanitize-html` before rendering (`dangerouslySetInnerHTML` only on sanitised content).
- Security headers in `next.config.ts`: CSP, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS.
- Upload validation: MIME + size checked on the server action and bucket limits.
- Contact form: anonymous by design (subject + message only, no name or email collected), honeypot, length limits, RLS-limited anonymous insert.
- AI: tools are read-only; prompt-injection surface limited to the owner's own data; output rendered as text, never HTML.
- Secrets only in Vercel env; `server-only` import guards infrastructure modules.

## 17. Performance Optimization

- Server Components by default; heavy libraries (FullCalendar, Tiptap, Recharts) loaded as client islands via `next/dynamic` only on their routes.
- ISR for public pages; parallel data fetching with `Promise.all`.
- `next/image` with AVIF/WebP; `next/font` self-hosting.
- Narrow `select()` column lists and date-bounded queries for time series.
- Postgres indexes on `(user_id, date)` columns.
- `optimizePackageImports` for `lucide-react`, `date-fns`, `recharts`.

## 18. SEO Strategy

- Metadata API per route (`generateMetadata` for blog posts: title, description, canonical, Open Graph, Twitter card).
- `sitemap.ts` (home + published posts), `robots.ts` (disallow `/dashboard`, `/api`).
- JSON-LD: `Person` on home, `BlogPosting` on articles.
- Semantic HTML (`header/main/section/article/footer`, single `h1`), descriptive anchors, fast LCP.

## 19. Responsive Strategy

- Mobile-first Tailwind (`sm 640 / md 768 / lg 1024 / xl 1280`).
- Public: single column on mobile, 2–3 column grids from `md`.
- Dashboard: sidebar becomes an off-canvas drawer below `lg`; tables collapse to cards; FullCalendar switches to list/day view on small screens.
- Touch targets ≥ 40 px; no hover-only affordances.

## 20. Dark Mode Strategy

- `next-themes` with `attribute="class"`, `defaultTheme="system"`, persisted choice.
- All colours are CSS variables on `:root` / `.dark`, exposed to Tailwind via `@theme inline`; components never hard-code colours.
- Charts read the same CSS variables; FullCalendar is themed through its CSS variables.
- `suppressHydrationWarning` on `<html>` to avoid flash/hydration mismatch.

## 21. Testing Strategy

| Level | Tool | Scope |
|---|---|---|
| Unit | Vitest | Domain rules (streaks, GPA, pace, slippage, productivity score, slugify, reading time, date aggregation) — 100 % of domain functions |
| Integration | Vitest + local Supabase (`supabase start`) | Repositories + RLS (owner vs anon vs other user) |
| E2E | Playwright | Public pages render, login, CRUD smoke per module, AI chat with mocked Gemini (route interception) |
| Static | `tsc --noEmit`, ESLint | Every commit |
| Accessibility | `@axe-core/playwright` | Public pages and dashboard shell |

Test data: dedicated Supabase project for E2E, seeded via `supabase/seed.sql`.

## 22. CI/CD Strategy

GitHub Actions (`.github/workflows/ci.yml`, on push and pull request):

1. `verify` — `npm ci` (cached), `lint`, `typecheck`, `test` (Vitest).
2. `build` — `next build`.
3. `e2e` — Playwright against `next start` (public pages, auth redirect, axe).
4. `db-push.yml` — manual `workflow_dispatch` running `supabase db push` with `SUPABASE_ACCESS_TOKEN` / `SUPABASE_DB_PASSWORD` secrets.
5. Deployment — Vercel Git integration: Preview per pull request, Production on `main`. Branch protection requires the CI checks.

## 23. Logging & Monitoring

- Structured JSON logger (`infrastructure/logger.ts`) with level, scope, correlation id; visible in Vercel Runtime Logs.
- Error boundaries report through the logger; optional Sentry (free tier) via `instrumentation.ts`.
- Vercel Analytics + Speed Insights (free) for Web Vitals.
- `/api/health` for an external uptime monitor (e.g. UptimeRobot free).
- Supabase dashboard for slow queries; Gemini usage tracked via `ai_messages` token counts.

## 25. Internationalisation (EN / VI) - write once, translate automatically

- **Routing:** `next-intl` with `localePrefix: "as-needed"`: English at `/`, Vietnamese at `/vi`; locale from `Accept-Language` / `NEXT_LOCALE` cookie.
- **UI strings:** `src/messages/en.json` is the source of truth. `vi.json` is merged on top of it at request time, so a key missing in Vietnamese shows the English text instead of the raw key. `npm run i18n:translate` fills missing Vietnamese keys with Gemini; `npm run i18n:check` lists missing keys.
- **Public content is written once.** Each translatable entity records the language it was written in (`content_locale`, `blogs.locale`). The other language is stored in `content_translations` (one row per entity/field/target locale) with `source = auto | manual` and a `source_hash` of the text it was made from.
  - On save, the Server Action stores the entity, then `after()` runs `TranslationService.sync`: hand edits from the form (`tr.<field>` inputs) are stored as `manual`; fields without an up-to-date translation are sent to Gemini in batched calls (free-tier friendly); `manual` rows are never overwritten (they are flagged when the original changes); a translation failure never fails the save.
  - Translated fields: profile headline, bio, career summary; interest areas, focus areas, timeline events, achievements (title, description); education (degree, field, description); blog posts (title, excerpt, content HTML, SEO title/description). The tagline (slogan) is intentionally never translated. Private data (goals, notes, calendar, habits, reading, sports, AI chats) is never translated or sent to Gemini.
  - Reading: the public read models (`PortfolioQuery`, `SupabasePublicBlogReader`) localise entities for the visitor's locale, falling back to the original text. Anonymous visitors can read only rows with `is_public = true`, which mirrors the visibility/publication of the source entity (drafts and private items stay private).
  - Translated HTML (machine or manual) is sanitised on write, like the original, and again on render.
  - Translations are deleted with their entity (trigger `delete_content_translations`).
- **Blog SEO:** every post is served at `/blog/<slug>` and `/vi/blog/<slug>`; each page has its own canonical URL, `hreflang` alternates (`x-default` = original language), `lang` on the article, and a visible "Automatically translated from …" note with a link to the original.
- **Gemini models:** `GEMINI_TRANSLATION_MODEL` (default `gemini-flash-lite-latest`: fast, highly available, larger free quota) for translation; `GEMINI_MODEL` (default `gemini-flash-latest`) for the assistant and insights. Aliases avoid breakage when Google retires versions. The adapter retries 429/500/503 with backoff and falls back to the other model on overload or a retired model (404).
- **Backfill:** Dashboard → Settings → "Translate all public content" translates existing content (manual edits kept).

## 24. Roadmap

| Phase | Scope | Exit criteria |
|---|---|---|
| 0 — Foundation | Repo, CI, design system, Supabase project, migrations, auth, dashboard shell | Owner can log in; CI green |
| 1 — Public presence | Hero, About, Interests, Focus, Timeline, Contact, SEO | Public site live on Vercel |
| 2 — Core life management | Profile CRUD, Goals, Calendar, Habits | Daily use replaces other tools |
| 3 — Learning & Knowledge | Learning dashboard, Knowledge Base, Reading tracker | Study hours logged daily |
| 4 — Publishing | Blog with Tiptap, image upload, categories, SEO metadata | First posts published |
| 5 — Health | Sports, dynamic metrics, sports dashboard | Sessions logged weekly |
| 6 — Intelligence | Gemini assistant with tools, insights, analytics | Weekly AI review in use |
| 7 — Hardening | E2E coverage, a11y audit, monitoring, performance budget | Lighthouse ≥ 95 on public pages |

Current repository status: phases 0–6 implemented as a working baseline; phase 7 items are partly in place (unit tests, Playwright smoke test, CI file).
