# Opportune — Product Requirements Document

## 1. Product identity
- **Name:** Opportune
- **Tagline:** Your next opportunity starts here.
- **Descriptor:** India-first Student Opportunity Navigator
- **Journey:** Discover → Understand → Prepare → Apply → Grow

Opportune helps students discover opportunities, understand stated requirements, identify preparation gaps, and organize their application journey in one place.

## 2. Problem and users
Opportunity information is scattered across portals and social channels. Students may not understand eligibility language, miss deadlines, or know how to prepare when they lack a skill or experience.

**Primary audiences:** Classes 9–12 students, undergraduates, postgraduates, and fresh graduates in India. Design for different education stages and varying levels of digital access.

## 3. Product principles
1. One reusable student profile across opportunity categories.
2. Explainable eligibility, not a black-box “you qualify” claim.
3. Readiness guidance is separate from eligibility.
4. Personalized recommendations and an Explore All catalogue.
5. Transparent source provenance and verification status.
6. Minimize student data, especially for minors.
7. A complete application workflow matters more than a large catalogue.

## 4. Opportunity categories
Scholarships, internships, hackathons, competitions, fellowships, research opportunities, learning programs/certifications, and mentorship opportunities. Mentorship is a catalogue category only in the MVP; no direct mentor messaging.

## 5. Core experience and requirements

### A. Student profile and onboarding
Collect only fields needed for useful discovery and transparent rule checks:
- Education stage, class/course, year of study, field/stream
- Broad location (optional), skills, interests, goals
- Preferences such as remote/in-person where relevant

Explain why each field is requested. Allow optional fields to be skipped. Do not request exact date of birth, government identifiers, bank details, passwords, or sensitive documents.

### B. Discover and recommendations
- Personalized recommendations based on profile relevance.
- Explore All with search, category, education-stage and supported attribute filters.
- Cards show title, organization, category, deadline when known, mode/location, and source/verification label.
- Missing data is shown as “Not specified” or “Unknown,” not guessed.

### C. Opportunity detail and trust
Display description, stated eligibility criteria, deadline, location/mode, benefits only when supported by a source, official application URL, source name/URL, verification status, and last-checked date.

Verification labels:
- **Official source checked:** the listed details were checked against the named official source at the displayed date.
- **Curated / pending verification:** collected for review; not yet confirmed against the official source.
- **Demo data — not a real opportunity:** fictional/sample content used for the prototype.
- **Expired:** deadline has passed or the source explicitly marks it closed.

Do not imply that a listing is official merely because it links to an official-looking domain. Do not invent organizations, URLs, benefits, deadlines, eligibility or verification dates.

### D. Explainable eligibility
Evaluate objective criteria using deterministic rules. For each criterion show:
- **Matched**
- **Not matched**
- **Unknown / needs confirmation**

Show the profile value and requirement used in the comparison. Missing profile data, ambiguous wording, unsupported criteria, or missing opportunity data must produce **Unknown**. The result is an informational comparison, not an official eligibility decision. The student must confirm with the opportunity provider.

### E. Readiness pathways
Identify preparation gaps such as skills, experience, or portfolio evidence. Suggest practical learning or project steps. Readiness is not eligibility, does not change eligibility results, and does not predict or guarantee selection.

### F. Contextual AI assistant
AI may explain supplied opportunity text, summarize criteria, help create checklists, or improve a draft using facts supplied by the student. It must not invent facts, achievements, citations, dates, links, benefits or official rules. AI output is a draft for user review, not authoritative guidance. It cannot override deterministic eligibility. If there is no secure server-side AI integration, provide a clearly labelled static/demo fallback.

### G. Application command center
- Save/unsave opportunities.
- Track Interested, Preparing, Applied, Selected, and Rejected.
- Add private personal notes and checklist items.
- Display known deadlines and sort by date.
- Persist demo state locally with a reset option.
- Link out to the provider’s official application page.

The MVP does not submit applications on a student's behalf.

## 6. Six-hour MVP scope
**P0:** responsive app shell, onboarding/profile, dashboard, Explore All, opportunity detail, deterministic eligibility, save/tracker/checklist, visible demo/source labels.

**P1:** readiness pathway suggestions, richer filters, contextual AI demo/fallback, polish.

**P2 / Phase 2 implemented (single-user hackathon MVP):** Local `node:sqlite` persistence (`opportune.local.db`) with validated `localStorage` offline fallback, 17-record curated + demo catalogue, deterministic matching, and development-only admin console (`/admin` + `/api/admin/*`).

**Phase 3 / post-hackathon:** Multi-user authentication and row-level authorization, production PostgreSQL migration, verified source-ingestion workflow, scheduled freshness checks, live server-side AI endpoint, reminders, institutional tools, localization and low-bandwidth optimizations.

## 7. Out of scope
Live scraping, production-grade authentication, payments, public student profiles, social feeds, unmoderated mentor messaging, autonomous application submission, identity-document uploads, and guarantees of eligibility or selection.

## 8. Success measures
For a real deployment, measure opportunity discovery, eligibility explanations viewed, readiness pathways started, applications initiated/completed, and reach across education stages and underserved regions. Do not display fabricated impact statistics or testimonials.

## 9. Non-functional requirements
Responsive and accessible UI; keyboard support; readable contrast; clear loading, empty and error states; trustworthy source provenance; privacy-by-design; maintainable/testable rules; safe external links; and no secrets in browser code.
