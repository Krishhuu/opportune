# Opportune 2.0 — Step 1: Project Re-Inspection & Implementation Audit

**Inspection Date:** 2026-11-30
**Git Branch:** `main` (synchronized with `origin/main` at `c570584`: `fix(assistant): support Vercel Node.js request handling`)
**Working Tree:** Clean on tracked files; untracked files: `OPPORTUNE_2_AUDIT.md`, `Opportune_Pune_Hacks_2026.pdf`, `Opportune_Pune_Hacks_2026.pptx`.
**Rules Observed:** Read-only re-inspection; no source code, dependencies, database records, environment variables, or Git history were modified.

---

## 1. Current Architecture

- **Frontend Stack:** React `19.3.1`, TypeScript `^7.0.2`, Vite `^8.4.0`, Tailwind CSS `^4.3.5`, React Router `^7.18.7`, Lucide icons `^1.83.0`, Framer Motion `^14.14.0`, Three.js `^0.187.0`.
- **Routing & State (`src/app/`):**
  - `App.tsx` defines 13 routes (`/`, `/auth`, `/login`, `/signup`, `/onboarding`, `/dashboard`, `/discover`, `/opportunity/:id`, `/readiness`, `/learning`, `/tracker`, `/profile`, `/assistant`, `/admin`, `*`).
  - `ThemeContext.tsx` manages `dark`, `light`, and `warm` themes via `data-theme` and `localStorage` (`opportune_theme`).
  - `OpportuneContext.tsx` manages `opportunities`, `profile`, `savedIds`, `applications`, `readinessPathways`, `backendMode`, and `toast`, hydrating from `/api/state` with `localStorage` fallback (`src/lib/storage/persistence.ts`).
  - `usePersonalLearning.ts` manages `skillLevels` and learning `goals`/`tasks` independently in `localStorage` (`opportune_personal_learning_v1` via `src/lib/storage/personalLearning.ts`).
- **Backend & Persistence (`api/`, `server/`, `db/`):**
  - **Production (Vercel):** Static `dist/` SPA (`vercel.json` rewrites `/((?!api/).*)` to `/index.html`) + one serverless function `api/assistant.ts` (`POST /api/assistant`, `maxDuration: 60`) powered by `@google/genai` (`^3.6.1`), `server/assistantHandler.ts`, and `server/geminiProvider.ts`.
  - **Local Dev / Preview Only (`vite.config.ts` `command === 'serve'`):** Mounts `server/sqliteApiPlugin.ts` (`node:sqlite` backed by `opportune.local.db` and `db/schema.sql`) and `server/geminiAssistantPlugin.ts`.

---

## 2. Existing Features and Implementation Status

| Feature | Key Files | Status |
| --- | --- | --- |
| Landing Page, 3D Portal & Gallery | `src/pages/LandingPage.tsx`, `src/components/landing/*` | **Implemented & Working** |
| Demo Auth Launcher | `src/pages/AuthPage.tsx` | **Demo-only** (no real auth/sessions) |
| Student Onboarding & Profile | `src/pages/OnboardingPage.tsx`, `src/pages/ProfilePage.tsx`, `src/components/forms/ProfileStepForm.tsx` | **Implemented & Working** (local/single-user) |
| Dashboard | `src/pages/DashboardPage.tsx` | **Implemented & Working** |
| Discovery, Search & Filters | `src/pages/DiscoverPage.tsx`, `src/components/forms/OpportunityFilters.tsx` | **Implemented & Working** |
| Explainable Matching Engine | `src/lib/matching/matchingEngine.ts`, `src/pages/OpportunityDetailPage.tsx` | **Implemented & Working** |
| Readiness Pathways | `src/pages/ReadinessPage.tsx`, `src/lib/readiness/readinessEngine.ts` | **Implemented & Working** |
| Personal Learning Space & My Skills | `src/pages/PersonalLearningPage.tsx`, `src/components/profile/MySkillsManager.tsx`, `src/app/usePersonalLearning.ts` | **Implemented & Working** (`localStorage` only) |
| Application Tracker | `src/pages/TrackerPage.tsx` | **Implemented & Working** (local/single-user) |
| Gemini AI Assistant | `api/assistant.ts`, `server/assistantHandler.ts`, `server/geminiProvider.ts`, `src/pages/AssistantPage.tsx` | **Implemented & Working** (verified in prod/local) |
| Admin Opportunity Console | `src/pages/AdminPage.tsx`, `src/components/admin/AdminOpportunityForm.tsx`, `server/sqliteApiPlugin.ts` | **Implemented (Local Dev Only)** — disabled in Vercel prod |

---

## 3. Working and Broken Functionality

- **Working:**
  - All 36 unit/integration tests pass; TypeScript and Vite production build succeed.
  - `POST /api/assistant` handles both Vercel Node.js `(req, res)` and Fetch `Request`, with automatic `gemini-3.8-flash` -> `gemini-3.6-flash` fallback and `1024` `maxOutputTokens`.
  - Deterministic matching, readiness skill coverage, offline `browser-local` fallback, and 3-theme responsive UI work cleanly.
- **Broken / Non-Functional in Production:**
  - `/admin` mutations are disabled on Vercel (`backendMode !== 'sqlite-api'`) because `sqliteApiPlugin.ts` is not deployed to Vercel.
  - Cross-device student sync does not exist in production; all student state is browser-local `localStorage`.

---

## 4. Test, Typecheck, and Build Results

- **`npm test`** (`node --test tests/*.test.ts`): **Exit code `0` — 36 / 36 tests passed across 7 suites** (0 failed, 0 skipped).
- **`npm run typecheck`** (`tsc --noEmit`): **Exit code `0` — 0 errors**.
- **`npm run build`** (`tsc --noEmit && vite build`): **Exit code `0`** (2,660 modules built into `dist/`):
  - `dist/index.html`: `1.44 kB`
  - `dist/assets/index-DaFjeI5T.css`: `73.56 kB`
  - `dist/assets/PortalCanvas3D-CP6emt5q.js`: `543.31 kB`
  - `dist/assets/index-B66Gj0aV.js`: `775.48 kB`
  - Rollup chunk-size advisory (`> 500 kB`) emitted for the Three.js and main JS chunks.

---

## 5. Security Concerns

1. **Unauthenticated & Unthrottled `POST /api/assistant` (`api/assistant.ts`, `server/assistantHandler.ts`):** Any client can call `POST /api/assistant` without authentication, Origin checks, or rate limiting, risking `GEMINI_API_KEY` quota exhaustion.
2. **No Student Authentication or Multi-User Isolation (`AuthPage.tsx`, `server/sqliteApiPlugin.ts`):** `LOCAL_PROFILE_ID = 'local-student-default'` is hardcoded; no per-user authorization exists.
3. **In-Memory Admin Session Store (`server/sqliteApiPlugin.ts`):** `adminSessions` `Map` is single-process and unsuitable for serverless production; `dev-local-session-only` allows loopback activation when `OPPORTUNE_ADMIN_KEY` is unset.
4. **Client-Supplied AI Context (`server/geminiProvider.ts` `buildGeminiContents`):** Assistant receives `opportunity` JSON from the client request body rather than loading verified records from a server database.
5. **Missing Security Headers (`vercel.json`):** No `Content-Security-Policy`, `X-Content-Type-Options`, or `Referrer-Policy` headers configured.

---

## 6. Performance Concerns

- **Large Eager JS Bundle (`src/app/App.tsx`):** All 13 pages are eagerly imported (`775.48 kB` main bundle + `543.31 kB` Three.js chunk), impacting initial load on low-bandwidth connections.
- **No Server-Side Pagination/Search:** `OPPORTUNITIES_CATALOGUE` and `/api/opportunities` return all records to the client for in-memory filtering (`DiscoverPage.tsx`).

---

## 7. Technical Debt

- **Split Persistence (`OpportuneContext.tsx` vs. `usePersonalLearning.ts`):** `usePersonalLearning` writes only to `localStorage` (`opportune_personal_learning_v1`) and is not synced to `/api/state`.
- **Oversized Components:** `server/sqliteApiPlugin.ts` (1,100 lines), `LandingPage.tsx` (1,005 lines), `AdminPage.tsx` (955 lines), `ProfilePage.tsx` (738 lines).
- **Silent Persistence Errors (`src/lib/storage/persistence.ts`):** `persistProfile`, `persistSavedIds`, and `persistApplications` swallow `fetch` failures silently.
- **URL Reset Sync (`src/pages/DiscoverPage.tsx`):** Resetting filters leaves query params (e.g. `?category=Mentorship`) in the URL.
- **Zero React Component Tests & No CI Workflow:** Only Node unit/API tests exist; no `.github/workflows/` CI pipeline.

---

## 8. Missing Infrastructure for Opportune 2.0

- Hosted relational database (PostgreSQL) with multi-user `users` table and `user_id` ownership.
- Real authentication & RBAC (student vs. curator/admin roles).
- Deployable Vercel serverless APIs for `/api/opportunities`, `/api/profile`, `/api/tracker`, `/api/learning`, and `/api/admin/*`.
- Rate limiting (e.g., Upstash/Vercel WAF) and structured observability/error logging.

---

## 9. Recommended Implementation Sequence

1. **Database & Auth Foundation:** Provision hosted PostgreSQL (evolving `db/schema.sql`) + real Auth/RBAC (`users`, `sessions`, `user_id` scoping).
2. **Student Workspace & Catalogue APIs:** Deploy `/api/profile`, `/api/tracker`, `/api/learning`, `/api/opportunities`, and RBAC-protected `/api/admin/*` on Vercel; unify `usePersonalLearning` into `OpportuneContext`.
3. **AI & Security Hardening:** Add auth, rate limiting, and DB-sourced context to `api/assistant.ts`; add security headers in `vercel.json` and GitHub Actions CI.
4. **Performance & UX Polish:** Add `React.lazy` route splitting in `App.tsx`, fix `/discover` reset URL sync, and add React component tests.
5. **2.0 Growth Features:** Seed verified Mentorship listings, structured multi-turn Gemini `Content[]` + streaming, and opt-in deadline reminders.

---

## 10. Dependencies and Risks Between Phases

- **Auth blocks multi-user DB & AI protection:** `/api/profile`, `/api/tracker`, `/api/admin/*`, and `/api/assistant` user-scoping/rate-limiting depend on establishing the auth session model first.
- **PostgreSQL schema blocks production Admin & AI DB context:** Moving `opportunities` into PostgreSQL is required before `/admin` can work in production and before `/api/assistant` can load verified opportunity context server-side.
- **Preserving `localStorage` fallback:** During migration, `persistence.ts` must handle authenticated sync errors explicitly instead of silently falling back to stale local data.
