# Opportune — Project Memory and Handoff

## Identity
- **Name:** Opportune
- **Tagline:** Your next opportunity starts here.
- **Positioning:** India-first Student Opportunity Navigator
- **Audience:** Classes 9–12, undergraduates, postgraduates and fresh graduates
- **Journey:** Discover → Understand → Prepare → Apply → Grow

## Product thesis
Students face scattered opportunity information, confusing eligibility requirements, missed deadlines and uncertainty about how to prepare. Opportune connects discovery, explainable eligibility, readiness pathways and application tracking.

## Product decisions
1. One student profile across opportunity categories.
2. Personalized recommendations plus Explore All.
3. Explainable eligibility: matched / not matched / unknown.
4. Readiness pathways to address preparation gaps.
5. Application command center with saved items, checklist, deadlines and statuses.
6. India-first inclusive experience with source transparency.
7. Curated/official-source opportunity data; no live scraping in the six-hour MVP.

## Categories
Scholarships, internships, hackathons, competitions, fellowships, research, learning programs/certifications and mentorship opportunities. Mentorship is discovery-only in MVP; no direct messaging.

## Non-negotiable distinctions
- Eligibility is not relevance.
- Readiness is not eligibility and does not predict selection.
- Any profile-match score is indicative, not official.
- AI explains and assists; deterministic rules evaluate objective criteria.
- Official application submission happens on the provider's website, not inside the MVP.
- Demo data must never be represented as real or verified.

## Trust and safety
Never invent real opportunities, deadlines, eligibility, benefits, official URLs, source checks, testimonials or impact metrics. Mark fictional records **Demo data — not a real opportunity**. Show provenance and last-checked date where known. Missing data stays unknown.

Minimize student data, especially for minors. No government IDs, bank details, passwords, sensitive documents, public profiles or unmoderated mentor messaging in MVP. localStorage is only browser-local demo persistence. No API secrets in frontend. Follow `SECURITY.md`.

## Hackathon constraints
- Six-hour build, two-person team.
- Google Antigravity is the primary development assistant.
- Prioritize a complete end-to-end demo over feature count.
- P0: profile, dashboard, discover, detail, deterministic eligibility, readiness, tracker and responsive UI.

## Technical direction
React + Vite + TypeScript + Tailwind + React Router + Lucide. Local typed dataset and localStorage for demo only. Keep matching logic separate from UI. Optional AI only through secure server-side endpoint.

## Current status
- **Phase 1 & Phase 2 (Core Opportunity Engine + Admin Management + Final MVP Hardening) are complete.**
- **Automated tests:** `16 / 16` tests passing (`node --test tests/*.test.ts` across 4 test files / 5 suites: matching engine, profile validation & URL security, admin validation & backend authorization/CRUD, and offline `browser-local` persistence fallback).
- **Build & typecheck:** `npm run typecheck` (`tsc --noEmit`) and `npm run build` (`vite build`) pass with exit code `0`.
- **Catalogue:** `17` baseline records (`14` `official_source_checked`, `1` `curated_pending`, `1` `expired`, `1` `demo_data`).
- **Architecture:** Single-user local `node:sqlite` dev database (`opportune.local.db`) via Vite middleware (`/api/*`) + validated `localStorage` fallback (`browser-local`). Admin console (`/admin`) uses backend-enforced dev-only / `OPPORTUNE_ADMIN_KEY` `HttpOnly` cookie sessions (`401`/`403` guards).
- **Remaining unverified item:** Live Chromium rendering of offline `browser-local` banners under aborted `/api/*` network requests (covered by unit tests and code inspection; `webview_browser` lacks `page.route`).

## Next action
Phase 2 is stable and ready for hackathon demonstration. **Phase 3** (multi-user authentication, per-student row-level authorization, production PostgreSQL migration, live AI server integration, and deployment security headers) has not been started.
