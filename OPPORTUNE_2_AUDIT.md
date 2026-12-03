# Opportune 2.0 — Phase 0: Complete Codebase Audit

**Audit Date:** 2026-11-30
**Repository:** `Krishhuu/opportune` (`main`)
**Production URL:** `https://opportune-olive.vercel.app/`
**Scope:** Audit-only inspection of `src/`, `api/`, `server/`, `db/`, `tests/`, `Opportune_Project_Docs/`, `package.json`, `vite.config.ts`, `vercel.json`, `.gitignore`, and `README.md`. No source code, dependencies, database records, environment variables, or Git history were modified.

---

## 1. Executive Summary

Opportune is a well-structured React + TypeScript + Vite single-page application (SPA) paired with a newly deployed Vercel Node.js serverless AI endpoint (`POST /api/assistant`) and a local-only `node:sqlite` development API (`server/sqliteApiPlugin.ts`). Its core domain logic—deterministic explainable eligibility matching (`matchingEngine.ts`), skill readiness assessment (`readinessEngine.ts`), input sanitization (`profileValidation.ts`, `opportunityValidation.ts`), and Gemini server-side integration (`api/assistant.ts`, `server/assistantHandler.ts`, `server/geminiProvider.ts`)—is clean, strongly typed, and backed by **36 passing automated tests across 7 suites**.

However, transitioning Opportune into **Opportune 2.0** (a production multi-user India-first student platform) exposes several architectural, security, and scalability gaps:

1. **Production vs. Local Persistence Split:** In production on Vercel, only `/api/assistant` is deployed (`api/assistant.ts`). The SQLite catalogue/profile/tracker/admin API (`server/sqliteApiPlugin.ts`) runs **only** inside Vite dev/preview middleware (`vite.config.ts`). Production users therefore rely exclusively on browser `localStorage` for profiles, saved items, applications, skills, and learning goals, while `/admin` is non-functional in production (`backendMode !== 'sqlite-api'`).
2. **No Real User Authentication or Multi-Tenancy:** `/auth`, `/login`, and `/signup` (`AuthPage.tsx`) are demo flows that mutate a single local profile (`local-student-default`). Admin authorization (`dev-local-session-only` or single shared `OPPORTUNE_ADMIN_KEY`) is single-tenant and in-memory (`adminSessions` `Map`), which does not survive serverless cold starts or support role-based access control (RBAC).
3. **Unauthenticated & Unthrottled `/api/assistant` Endpoint:** `api/assistant.ts` validates payload size (`20,000` bytes) and message length (`500` chars), strips private fields like `email`, and keeps `GEMINI_API_KEY` server-side—**but** has no user authentication, origin/CSRF restriction, or IP/user rate limiting, creating cost/abuse exposure on Vercel.
4. **Monolithic Page & Bundle Footprint:** Several page components exceed 450–1,000 lines (`LandingPage.tsx`: 1,005; `AdminPage.tsx`: 955; `ProfilePage.tsx`: 738), and `vite build` produces a `775.48 kB` main JS chunk plus a `543.31 kB` Three.js portal chunk (`> 500 kB` Rollup warning) with no route-level `React.lazy` code splitting.

---

## 2. Existing Architecture Diagram

```mermaid
flowchart TD
  Browser["Browser (React 19 + Vite SPA)"]
  LS["Browser localStorage\nopportune_*_v2, personal_learning_v1, theme"]
  Ctx["OpportuneContext + usePersonalLearning\n(Client State & Hydration)"]
  Engines["Pure Domain Engines\nmatchingEngine.ts, readinessEngine.ts,\nprofileValidation.ts, opportunityValidation.ts"]

  subgraph LocalOnly["Local Dev / Preview Only (vite.config.ts command === 'serve')"]
    ViteSQLite["server/sqliteApiPlugin.ts\n/api/state, /api/profile, /api/saved,\n/api/applications, /api/readiness, /api/admin/*"]
    SQLiteDB[("opportune.local.db\nnode:sqlite (db/schema.sql)")]
    ViteGemini["server/geminiAssistantPlugin.ts\n/api/assistant"]
  end

  subgraph VercelProd["Vercel Production Deployment (vercel.json)"]
    StaticSPA["Static dist/ SPA\nRewrites: /((?!api/).*) -> /index.html"]
    VercelFn["api/assistant.ts\nPOST /api/assistant (maxDuration: 60)"]
  end

  SharedAI["server/assistantHandler.ts\n+ server/geminiProvider.ts\n(@google/genai: 3.8-flash -> 3.6-flash fallback)"]
  GeminiAPI["Google Gemini API\n(GEMINI_API_KEY server-side)"]

  Browser --> Ctx
  Ctx <--> LS
  Ctx --> Engines
  Browser -- "Local Dev: /api/* (except /assistant)" --> ViteSQLite
  ViteSQLite <--> SQLiteDB
  Browser -- "Local Dev: POST /api/assistant" --> ViteGemini
  ViteGemini --> SharedAI
  Browser -- "Production: Static Routes" --> StaticSPA
  Browser -- "Production: POST /api/assistant" --> VercelFn
  VercelFn --> SharedAI
  SharedAI --> GeminiAPI
```

---

## 3. Complete Feature Inventory

| Feature | Route / Entry | Status | Verification / Notes |
| --- | --- | --- | --- |
| **Landing Page & 3D Portal / Gallery** | `/` (`LandingPage.tsx`) | **Working** | 3D Three.js portal (`PortalCanvas3D.tsx`) + gallery (`OpportunityGallery3D.tsx`) + 3 themes (`Dark`, `Light`, `Warm`). |
| **Demo Auth Launcher** | `/auth`, `/login`, `/signup` (`AuthPage.tsx`) | **Demo** | No real password auth/session; updates local profile email/name and navigates to `/onboarding` or `/dashboard`. |
| **Student Onboarding** | `/onboarding` (`OnboardingPage.tsx`, `ProfileStepForm.tsx`) | **Working (Local)** | 3-step profile setup with free-text custom skills (`#onb-custom-skill`), validation, and skip-to-demo option. |
| **Student Dashboard** | `/dashboard` (`DashboardPage.tsx`) | **Working (Local)** | Live profile completion %, recommended opportunities, saved/tracker counts, confirmed deadlines, readiness & learning progress. |
| **Discover & Filters** | `/discover` (`DiscoverPage.tsx`, `OpportunityFilters.tsx`) | **Working** | Unauthenticated browsing across 17 baseline records (16 active, 1 expired hidden by default), search, multi-filter, sort, `Mentorship` empty state. |
| **Opportunity Detail & Explainable Matching** | `/opportunity/:id` (`OpportunityDetailPage.tsx`, `matchingEngine.ts`) | **Working** | Deterministic `matched` / `not_matched` / `unknown` criteria breakdown, separate `Indicative Fit %`, Readiness link, and `https:` external links. |
| **Readiness Pathways** | `/readiness` (`ReadinessPage.tsx`, `readinessEngine.ts`) | **Working (Local)** | Static pathways + dynamic skill-gap pathways (`assessSkillReadiness`, `buildOpportunityReadinessPathway`), persisted locally. |
| **Personal Learning Space** | `/learning` (`PersonalLearningPage.tsx`, `usePersonalLearning.ts`) | **Working (LocalStorage only)** | Goals + tasks CRUD (`opportune_personal_learning_v1`); **not** synced to SQLite `/api/state`. |
| **My Skills** | `/profile#my-skills` (`MySkillsManager.tsx`) | **Working (Local)** | Skill levels (`Beginner`, `Intermediate`, `Advanced`) stored in `localStorage` (`usePersonalLearning`) while skill names sync to `profile.skills`. |
| **Application Tracker** | `/tracker` (`TrackerPage.tsx`) | **Working (Local)** | Save/unsave, 5 statuses, custom + default checklists, personal notes, deadline reminders. |
| **Student Profile Editor** | `/profile` (`ProfilePage.tsx`) | **Working (Local)** | Edits all profile fields, validates ranges, includes reset control and honest single-user storage disclosure. |
| **Gemini AI Assistant** | `/assistant` (`AssistantPage.tsx`, `api/assistant.ts`) | **Working (Verified)** | Server-side `@google/genai` with `gemini-3.8-flash` -> `gemini-3.6-flash` fallback, static demo fallback on `502`/`503`. |
| **Admin Opportunity Console** | `/admin` (`AdminPage.tsx`, `AdminOpportunityForm.tsx`) | **Partial (Local Dev Only)** | Full CRUD + verification + audit log in local Vite `node:sqlite`; **disabled in Vercel production** (`backendMode !== 'sqlite-api'`). |

---

## 4. Frontend Architecture Analysis

### Strengths
- Clean separation of pure domain logic (`src/lib/matching/matchingEngine.ts`, `src/lib/readiness/readinessEngine.ts`, `src/lib/validation/*.ts`, `src/lib/security/url.ts`) from React UI components.
- Consistent CSS custom-property theme system (`ThemeContext.tsx` setting `data-theme="dark" | "light" | "warm"`).
- Strict `https:` URL validation (`isSafeExternalUrl`) and zero `dangerouslySetInnerHTML` usage across `src/`.

### Findings

1. **Dual Disconnected Persistence Hooks (`OpportuneContext` vs. `usePersonalLearning`)**
   - **Severity:** Medium
   - **Evidence:** `OpportuneContext.tsx` (lines 12–21, 90–106) hydrates profile, saved IDs, applications, and readiness steps from `/api/state` + `localStorage` (`opportune_*_v2`), whereas `usePersonalLearning.ts` (lines 14–21) and `personalLearning.ts` (line 8) read/write `opportune_personal_learning_v1` directly in `localStorage` only, with no context provider or `/api/*` sync.
   - **Why it matters:** `MySkillsManager.tsx` writes skill *names* via `updateProfile()` (which hits `/api/profile`) and skill *levels* via `setSkillLevel()` (which hits `localStorage` only), creating split-brain state across reloads or devices. Multiple components calling `usePersonalLearning()` independently also maintain separate React state instances that do not live-sync with each other until reload.
   - **Recommended Fix:** Promote `personalLearning` into `OpportuneContext` (or a dedicated synced store) and add backend persistence for skill levels and learning goals in Opportune 2.0.

2. **Large Monolithic Pages & Zero Route Code Splitting**
   - **Severity:** Medium
   - **Evidence:** `LandingPage.tsx` (1,005 lines), `AdminPage.tsx` (955 lines), `ProfilePage.tsx` (738 lines), `OpportunityDetailPage.tsx` (499 lines), `TrackerPage.tsx` (492 lines), `DashboardPage.tsx` (486 lines). `App.tsx` (lines 5–17) eagerly imports all 13 pages, and `npm run build` emits `dist/assets/index-ClbHIo6Z.js` at `775.48 kB` (`213.63 kB` gzip) plus `PortalCanvas3D-B1nD49jk.js` at `543.31 kB`.
   - **Why it matters:** First-time visitors and low-bandwidth students in India download admin, tracker, and Three.js-adjacent bundles upfront unnecessarily.
   - **Recommended Fix:** Introduce `React.lazy` + `Suspense` route-level splitting in `App.tsx` (especially for `/admin`, `/landing` 3D, `/assistant`, `/tracker`) and split large page views into sub-components.

3. **Static Catalogue Fallback Mutates Divergently on Vercel**
   - **Severity:** High
   - **Evidence:** `OpportuneContext.tsx` (lines 72–74) initializes `opportunities` from static `OPPORTUNITIES_CATALOGUE` (`src/data/opportunities.ts`) and only overrides it when `/api/state` returns `opportunities` (`persistence.ts` lines 139–141). On Vercel production, `/api/state` does not exist (returns `index.html` via SPA rewrite!).
   - **Why it matters:** Notice in `vercel.json`, `/((?!api/).*)` skips `/api/`, so `/api/state` on Vercel returns `404` HTML, causing `loadInitialWorkspaceState()` to fall back cleanly to static `OPPORTUNITIES_CATALOGUE`. However, catalogue updates require a full frontend redeploy, and `/admin` cannot function in production.
   - **Recommended Fix:** Back `/api/opportunities` with a hosted database in Opportune 2.0 so catalogue updates do not require code redeploys.

---

## 5. Backend and Database Analysis

### Current Database Schema (`db/schema.sql`)
Six SQLite tables initialized in `server/sqliteApiPlugin.ts` (`initDatabase`, `ensureOpportunityColumns`):
- `student_profiles` (`id` PK hardcoded to `LOCAL_PROFILE_ID = 'local-student-default'`)
- `opportunities` (seeded from `OPPORTUNITIES_CATALOGUE` when empty)
- `admin_audit_logs`
- `saved_opportunities` (`PRIMARY KEY (profile_id, opportunity_id)`)
- `applications` (`PRIMARY KEY (profile_id, opportunity_id)`)
- `readiness_progress` (`PRIMARY KEY (profile_id, step_id)`)

### Findings

1. **No Hosted Database or Backend API for Core State in Production**
   - **Severity:** Critical (for Opportune 2.0 multi-user launch)
   - **Evidence:** `vite.config.ts` (lines 10–19) loads `opportuneSqliteApiPlugin()` only when `command === 'serve'`. `api/` contains only `api/assistant.ts`. `README.md` (lines 61, 122) confirms Vercel deployment is static frontend + `/api/assistant` only.
   - **Why it matters:** Student profiles, saved items, applications, learning goals, and admin edits are isolated to a single browser or local dev SQLite file (`opportune.local.db`).
   - **Recommended Fix:** Migrate to hosted PostgreSQL (e.g., Neon / Supabase / Vercel Postgres) with Drizzle or Prisma, reusing the PostgreSQL-compatible `db/schema.sql` foundation and adding `users` + foreign-key ownership.

2. **JSON-Serialized Arrays in Relational Columns**
   - **Severity:** Low / Medium
   - **Evidence:** `db/schema.sql` stores `skills_json`, `experience_projects_json`, `interests_json`, `career_goals_json`, `preferred_categories_json`, `education_stages_json`, `eligibility_criteria_json`, `required_skills_json`, `benefits_json`, `readiness_tags_json`, `interest_tags_json`, and `checklist_items_json` as `TEXT` JSON blobs.
   - **Why it matters:** Works fine for SQLite MVP, but prevents indexed SQL filtering by skill, education stage, or category in PostgreSQL as the catalogue scales.
   - **Recommended Fix:** In PostgreSQL 2.0, use `JSONB` with GIN indexes or normalized join tables (`opportunity_skills`, `opportunity_stages`) for server-side search and filtering.

3. **Silent Sync Failures in `persistence.ts`**
   - **Severity:** Low
   - **Evidence:** `src/lib/storage/persistence.ts` (`persistProfile`, `persistSavedIds`, `persistApplications`, `persistReadinessStepIds`, lines 173–226) catches all `fetch` errors silently without returning status or surfacing HTTP `4xx`/`5xx` server errors to `OpportuneContext`.
   - **Why it matters:** If a future backend rejects a write (`401`/`422`/`500`), `localStorage` still updates and the UI shows `"Student profile saved."`, misleading the user into thinking server persistence succeeded.
   - **Recommended Fix:** Return structured `{ ok, synced, error }` results from persistence helpers and surface sync warnings when an authenticated backend write fails.

---

## 6. Gemini Integration & Security Assessment

### Current Implementation
- **Entrypoints:** `api/assistant.ts` (Vercel Node.js `(req, res)` + Web `Request` dual handler) and `server/geminiAssistantPlugin.ts` (Vite dev middleware) both delegate to `server/assistantHandler.ts` (`handleNodeAssistantRequest` / `handleAssistantRequest`) and `server/geminiProvider.ts` (`generateGeminiReply`).
- **Model & Fallback:** `PRIMARY_GEMINI_MODEL = 'gemini-3.8-flash'`, `ALTERNATIVE_GEMINI_MODEL = 'gemini-3.6-flash'`, overridable via `GEMINI_MODEL` env var (`getConfiguredGeminiModel`). Automatic fallback triggers on transient `429`/`503`/`504`/empty responses when using the primary model; `maxOutputTokens: 1024`, `ThinkingLevel.LOW`, `timeout: 18_000 ms`, `attempts: 2`.
- **Key Security:** `GEMINI_API_KEY` is read strictly server-side (`process.env.GEMINI_API_KEY`); `vite.config.ts` loads `.env.local` into `process.env` only during `serve`, never exposing `VITE_*` client variables. `sanitizeProviderDiagnostic` logs only `{ status, code, category }`.

### Findings

1. **No Authentication or Rate Limiting on `POST /api/assistant`**
   - **Severity:** High
   - **Evidence:** `api/assistant.ts` and `server/assistantHandler.ts` (`handleAssistantRequest`, lines 307–356) accept any `POST` up to `20,000` bytes from any origin/client without authentication, Origin check, or rate limiting.
   - **Why it matters:** Anyone on the internet can script `POST https://opportune-olive.vercel.app/api/assistant` requests, exhausting `GEMINI_API_KEY` quota or incurring unexpected API billing.
   - **Recommended Fix:** Add per-IP / per-user rate limiting (e.g., Upstash Redis / Vercel WAF / sliding window), Origin validation, and user session checks in Opportune 2.0.

2. **Prompt-Injection Surface in Untrusted Context Payload**
   - **Severity:** Medium
   - **Evidence:** `server/geminiProvider.ts` (`buildGeminiContents`, lines 34–42) serializes `input.context` (which comes from the client HTTP body, not fetched from a trusted DB) directly into `contents` alongside `input.history` and `input.message`.
   - **Why it matters:** A malicious client can send arbitrary `opportunity` JSON inside `POST /api/assistant` to steer the assistant's output (though `SYSTEM_INSTRUCTION` mitigates policy override and deterministic eligibility is unaffected).
   - **Recommended Fix:** Once opportunities live in the 2.0 database, accept `opportunityId` on `/api/assistant` and load `opportunity` + `profile` from the server DB rather than trusting client-supplied opportunity JSON.

3. **Multi-Turn Conversation Format Flattened to Plain Text**
   - **Severity:** Low / Informational
   - **Evidence:** `buildGeminiContents` (`server/geminiProvider.ts`, line 36) joins `history` as `${turn.role}: ${turn.text}` inside one user `contents` string rather than structured `Content[]` turns (`{ role: 'user' | 'model', parts: [...] }`).
   - **Recommended Fix:** Pass structured multi-turn `contents` arrays to `@google/genai` for cleaner role separation.

---

## 7. Authentication & Admin Assessment

### Findings

1. **No Student Authentication or Per-User Data Isolation**
   - **Severity:** Critical (for Opportune 2.0)
   - **Evidence:** `AuthPage.tsx` is a UI-only demo flow; `server/sqliteApiPlugin.ts` line 18 hardcodes `LOCAL_PROFILE_ID = 'local-student-default'` for all `/api/state`, `/api/profile`, `/api/saved`, `/api/applications`, `/api/readiness`, and `/api/reset` calls.
   - **Why it matters:** Cannot support real multi-user student accounts, cross-device sync, or minor privacy isolation in production.
   - **Recommended Fix:** Integrate a real auth provider (e.g., Supabase Auth, Clerk, or Auth.js) with `HttpOnly` sessions and server-side `user_id` ownership checks on every query.

2. **In-Memory Admin Session Store & Dev-Local Bypass**
   - **Severity:** High (for production deployment)
   - **Evidence:** `server/sqliteApiPlugin.ts` (`adminSessions` `Map`, line 417; `POST /api/admin/session`, lines 777–803). When `OPPORTUNE_ADMIN_KEY` is unset, any loopback client can activate a dev admin session; in serverless production, an in-memory `Map` does not persist across instances/invocations.
   - **Why it matters:** Appropriate for local dev (and honestly labelled `dev-local-session-only`), but unusable as production admin RBAC.
   - **Recommended Fix:** Replace with database/JWT-backed `role = 'admin' | 'curator'` claims verified server-side on every `/api/admin/*` route.

---

## 8. UI/UX Improvement Backlog

1. **Sidebar Clutter & Unfinished Feature Visibility (`Sidebar.tsx`):** `Sidebar.tsx` lists 9 items including `Admin Console` for all visitors; in Opportune 2.0, hide `Admin Console` from non-admin users (keeping backend enforcement) and group `Readiness Pathways` + `Personal Learning Space` cleanly.
2. **Profile & Onboarding Skill Sync Clarity (`ProfilePage.tsx`, `MySkillsManager.tsx`):** Students can edit skills in three places (Onboarding, Profile comma-separated/chips, and `MySkillsManager` with levels). Unifying skill + level editing into one consistent component eliminates confusion.
3. **Discover URL Sync on Filter Reset (`DiscoverPage.tsx`):** Verified during QA that clicking `Reset All Filters` on `/discover?category=Mentorship` resets UI state cleanly, but leaves `?category=Mentorship` in the browser URL query string. Syncing `setSearchParams({})` on reset prevents stale URL params on refresh.
4. **Loading States During Initial Hydration (`OpportuneContext.tsx`):** `isHydrated` is exposed in context, but pages render `DEMO_PROFILE` / static defaults before `/api/state` resolves, causing a brief flash when local DB state differs.
5. **Accessibility Audit on Custom Controls:** Add `aria-live` announcements for filter result count updates on `/discover` and keyboard escape handling/focus trapping inside `AdminOpportunityForm` modal/panel views.

---

## 9. Technical Debt Register

| ID | Area | Evidence | Severity | Impact & Remediation |
| --- | --- | --- | --- | --- |
| TD-1 | Duplicated Admin/Student Validation | `profileValidation.ts` + `opportunityValidation.ts` shared, but `sqliteApiPlugin.ts` also has ad-hoc `clampString` (`server/sqliteApiPlugin.ts` lines 88–100). | Low | Centralize schema validation (e.g. Zod) across client & server. |
| TD-2 | Oversized Monolith Files | `server/sqliteApiPlugin.ts` (1,100 lines), `LandingPage.tsx` (1,005), `AdminPage.tsx` (955), `ProfilePage.tsx` (738). | Medium | Split `sqliteApiPlugin.ts` into route modules and refactor large pages into feature components. |
| TD-3 | TypeScript Version Bleeding-Edge | `package.json` uses `"typescript": "^7.0.2"`, `"vite": "^8.4.0"`, `"react": "^19.3.1"`. | Low | Pin tested minor versions in CI and monitor third-party type compatibility. |
| TD-4 | Large Bundle Size | `dist/assets/index-ClbHIo6Z.js` (`775.48 kB`), `PortalCanvas3D` (`543.31 kB`). | Medium | Route-level `React.lazy` splitting + dynamic Three.js import only on `/`. |
| TD-5 | Unused / Stale Demo Copy | `Opportunity` type still carries `recommendedForDemo?: boolean` (`src/types/opportunity.ts` line 75). | Low | Remove legacy Phase 1 demo flags once DB-backed recommendations are live. |
| TD-6 | `vercel.json` Missing Security Headers | `vercel.json` only configures `functions.api/assistant.ts.maxDuration` and `rewrites`. | Medium | Add `CSP`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `X-Frame-Options` headers. |

---

## 10. Testing & Deployment Assessment

### Current Verified Test & Build Status
- **`npm test`** (`node --test tests/*.test.ts`): **36 / 36 tests passed across 7 suites** (0 failed, 0 skipped):
  - `tests/adminOpportunity.test.ts` (6 tests: validation, completeness, backend `401`/`403` auth, CRUD & audit log)
  - `tests/assistantApi.test.ts` (13 tests: model config, context sanitization, `503`/`502`/`400`/`405`/`413`, `503`/`504` fallback, Vercel Node `(req, res)`, `IncomingMessage` stream, Vite middleware, `getRequestHeader`)
  - `tests/matchingEngine.test.ts` (7 tests: missing marks `unknown`, `< threshold`, CGPA `unknown`, stream exclusion, expired flag, profile validation, `https:` URL guard)
  - `tests/offlinePersistence.test.ts` (5 tests: network error, HTTP `503`, HTTP `404`, malformed `localStorage`, reset isolation)
  - `tests/personalLearning.test.ts` (2 tests)
  - `tests/readinessEngine.test.ts` (3 tests)
- **`npm run typecheck`** (`tsc --noEmit`): **0 errors**.
- **`npm run build`** (`tsc --noEmit && vite build`): **0 errors**, `dist/` built cleanly.

### Untested / Missing Coverage
- **Zero React component / UI rendering tests** (no Vitest + React Testing Library tests for forms, filters, or pages).
- **No automated CI pipeline** (`.github/workflows/` does not exist to enforce `npm test && npm run typecheck && npm run build` on PRs).
- **No production observability/logging** (Vercel logs capture `console.warn` diagnostics, but there is no structured request ID, latency tracking, or error alerting like Sentry).
- **Local vs. Production Parity Gap:** Local dev has `/api/state`, `/api/profile`, `/api/admin/*`, and SQLite; Vercel production only has `/api/assistant`.

---

## 11. Recommended Opportune 2.0 Architecture

```mermaid
flowchart LR
  Client["React 19 + Vite SPA\n(Code-Split Routes + Zod Forms)"]
  EdgeCDN["Vercel Edge / Security Headers\n(CSP, Rate Limiting, CORS)"]

  subgraph API["Vercel Serverless / Backend API Layer"]
    AuthAPI["Auth & Session Middleware\n(Supabase Auth / Clerk / JWT)"]
    OppAPI["Catalogue & Matching API\n/api/opportunities, /api/admin/*"]
    StudentAPI["Student Workspace API\n/api/profile, /api/tracker, /api/learning"]
    AIAPI["AI Assistant API\nPOST /api/assistant (Auth + Rate Limit + DB Context)"]
  end

  PG[("Hosted PostgreSQL\nUsers, Profiles, Opportunities,\nApplications, Learning, Audit Logs")]
  Gemini["Google Gemini API\n(gemini-3.6-flash / 3.8-flash)"]

  Client --> EdgeCDN --> API
  AuthAPI --> PG
  OppAPI --> PG
  StudentAPI --> PG
  AIAPI --> PG
  AIAPI --> Gemini
```

---

## 12. Prioritised Roadmap (P0 – P3)

### P0 — Foundation, Auth & Production Database (Must-Have for 2.0)
1. Deploy hosted **PostgreSQL** using `db/schema.sql` evolution (adding `users` table + `user_id` foreign keys on profiles, saved opportunities, applications, readiness, and personal learning).
2. Implement real **Student & Admin Authentication + RBAC** (replacing `AuthPage.tsx` demo flow and `dev-local-session-only`).
3. Protect **`POST /api/assistant`** with authentication, IP/user rate limiting, Origin check, and server-side DB context loading.
4. Port **`/api/opportunities` and `/api/admin/*`** from Vite-only `sqliteApiPlugin.ts` to deployable Vercel API routes backed by PostgreSQL.

### P1 — Performance, Data Sync & Security Hardening
5. Unify **`OpportuneContext` + `usePersonalLearning`** into a single backend-synced workspace state with explicit sync-error feedback.
6. Add **route-level code splitting** (`React.lazy`) in `App.tsx` to shrink initial JS bundle below `500 kB`.
7. Add **security headers** (`CSP`, `X-Content-Type-Options`, `Referrer-Policy`) in `vercel.json` and **GitHub Actions CI** (`npm test`, `typecheck`, `build`).
8. Fix `/discover` URL query sync on filter reset (`setSearchParams({})`) and add hydration loading skeletons.

### P2 — Opportunity Engine & UX Enhancements
9. Expand opportunity catalogue with verified **Mentorship** listings and server-side PostgreSQL search/filtering + pagination.
10. Upgrade Gemini integration to structured multi-turn `Content[]` history and streaming responses, plus automated freshness-check alerts in `/admin`.
11. Add React Testing Library component tests and structured server observability.

### P3 — Scale & India-First Inclusion
12. Multilingual UI support (Hindi / regional languages), low-bandwidth lite mode (deferring 3D assets cleanly), and scheduled deadline reminder notifications (opt-in email/push).

---

## 13. Recommended Implementation Sequence & Dependencies

1. **Phase 1 (Data & Auth Foundation):** Set up PostgreSQL + ORM/migrations -> implement Auth & RBAC -> deploy `/api/profile`, `/api/tracker`, `/api/learning` with strict `user_id` scoping.
2. **Phase 2 (Shared Catalogue & Admin in Production):** Deploy `/api/opportunities` and RBAC-protected `/api/admin/*` on Vercel -> remove static-only production dependency.
3. **Phase 3 (AI & Security Hardening):** Gate `/api/assistant` behind auth + rate limiting + DB-sourced context -> add `vercel.json` security headers & GitHub Actions CI.
4. **Phase 4 (Frontend Polish & Performance):** Unify `usePersonalLearning` into `OpportuneContext` -> add `React.lazy` code splitting -> fix `/discover` reset URL sync & add React component tests.
5. **Phase 5 (2.0 Growth):** Add verified Mentorship listings, streaming Gemini replies, localization, and opt-in deadline reminders.
