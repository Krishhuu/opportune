# Opportune — Six-Hour Development Plan

## Constraints
- Approx. six hours.
- Two-person team.
- Google Antigravity is the primary development assistant.
- Prioritize one complete, reliable student journey over feature count.
- Read all project documents, including `SECURITY.md`, before coding.

## Phase 0 — Workspace and alignment (0:00–0:25)
Inspect repository and environment; read all seven docs; confirm React/Vite/TypeScript setup; create/check Git repository and `.gitignore`; agree ownership and run commands.

**Exit:** app starts locally, plan and ownership are agreed, no secrets are committed.

## Phase 1 — UI foundation (0:25–1:25)
Build responsive app shell and navigation. Implement landing, onboarding/profile, dashboard, Discover, opportunity detail, Readiness and Tracker screens. Use labelled demo records. Implement navigation and basic interactions; no backend, live scraping or real AI integration.

**Exit:** all core screens navigate and render on mobile/desktop.

## Phase 2 — Dataset and discovery (1:25–2:00)
Create a small typed dataset. Ensure each record has a demo/verification label, source fields, deadline state and safe official URL. Implement search, category and education-stage filters, and sorting.

**Exit:** search/filter work; demo data cannot be mistaken for real verified opportunities.

## Phase 3 — Eligibility and readiness (2:00–3:00)
Implement deterministic criteria checks with matched / not matched / unknown and explanations. Keep relevance separate. Add simple readiness gap suggestions. Test missing fields, ambiguous criteria and unsupported operators.

**Exit:** results are explainable, deterministic and honest about unknowns.

## Phase 4 — Application workflow (3:00–3:45)
Implement save/unsave, tracker statuses, checklists, notes if time allows, validated localStorage persistence, deadline sorting and empty states. Store no sensitive information.

**Exit:** demo state survives refresh and reset works.

## Phase 5 — Assistant and integration (3:45–4:15)
Only if a secure server-side endpoint is already available, add a narrow contextual explanation/drafting feature. Otherwise use a static/demo assistant. Do not expose API keys or send unnecessary student data.

**Exit:** core product works without AI; generated/demo content is clearly labelled.

## Phase 6 — QA, security and accessibility (4:15–5:05)
Run the `SECURITY.md` checklist within the actual MVP scope. Test primary journey, responsive behavior, empty search, missing profile data, unknown/expired deadlines, malformed storage and invalid links. Inspect console/build output, dependency warnings, secret exposure, unsafe rendering and privacy claims. Record unverified items; do not call a checklist a penetration test.

**Exit:** no known blocker in primary demo journey; issues and limitations documented.

## Phase 7 — Deploy and pitch (5:05–6:00)
Build production bundle, deploy if configured, test deployed app on another device, prepare a 2–3 minute demo and concise impact pitch. Freeze features in final hour.

**Exit:** stable demo, honest limitations and clear pitch.

## Two-person split
**Member 1 — Engineering:** app setup, shell/navigation, data model, eligibility/relevance/readiness logic, tracker integration and deployment.

**Member 2 — Product/data/QA:** curated demo dataset and provenance labels, UX/content review, test scenarios, accessibility, security checklist and pitch.

Agree interfaces before parallel work. Avoid editing the same files simultaneously. Commit small working increments.

## Demo script
1. Select/create a student profile using non-sensitive demo values.
2. View personalized recommendations and Explore All.
3. Filter opportunities.
4. Open a detail page and inspect source/verification label.
5. Review matched / not matched / unknown criteria.
6. View a separate readiness pathway.
7. Save an opportunity, add it to the tracker and complete a checklist item.
8. Explain that the official application link opens the provider website.

## Feature freeze
No new features in the final hour. Fix blockers, verify the demo path, prepare fallback screenshots/data and pitch. Never fabricate user counts, outcomes or official verification.

---

## Actual Phase 2 Completion & Hardening Status (Verified 2026-11-29)
- **Phase 2 (Modules 1–8) Complete:** Student Profiles (`/onboarding`, `/profile`), Real Opportunity Catalogue (`17` records in SQLite), Discovery & Search (`/discover`), Deterministic Explainable Matching (`/opportunity/:id`), Application Tracker (`/tracker`), Dashboard (`/dashboard`), Security & Privacy guardrails, and Admin Opportunity Management (`/admin` + `/api/admin/*`).
- **Automated Verification:** `16 / 16` tests pass (`npm test`), `tsc --noEmit` passes (`npm run typecheck`), and `vite build` succeeds (`npm run build`).
- **Offline Fallback:** Unit-tested (`tests/offlinePersistence.test.ts`) for network errors, HTTP `503`, and malformed `localStorage`; live Chromium offline-banner rendering remains unverified due to `webview_browser` lacking `page.route`.
- **Phase 3 Scope (Not Started):** Multi-user student authentication, production RBAC/SSO, PostgreSQL migration, live server-side AI assistant, and production security headers.
