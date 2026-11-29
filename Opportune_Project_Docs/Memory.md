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
Product definition and seven project documents are prepared. Do not assume implementation, testing, security audit or deployment is complete until verified in the repository.

## Next action
Open the project folder in Google Antigravity. Ask it to read all seven documents, inspect the existing repository and report Phase 0 setup. Review the plan before asking it to implement Phase 1.
