# Opportune — Architecture

## 1. Architecture goals
Deliver a coherent six-hour prototype while keeping UI, data, eligibility, relevance and readiness logic separate so the prototype can evolve safely.

## 2. Hackathon stack
- React + Vite + TypeScript
- Tailwind CSS
- React Router
- Lucide icons
- Local typed JSON/TypeScript opportunity dataset (`src/data/opportunities.ts`) seeding a local single-user `node:sqlite` database (`opportune.local.db` via `server/sqliteApiPlugin.ts` mounted on `/api/*`)
- Validated `localStorage` fallback (`src/lib/storage/persistence.ts`) for offline / static `browser-local` mode when `/api/*` is unavailable
- Admin Opportunity Management (`/admin` + `/api/admin/*`) protected by backend `HttpOnly` session cookies (`dev-local-session-only` on localhost or `OPPORTUNE_ADMIN_KEY` env key)
- Optional AI only through a server-side endpoint; never put provider keys in browser code (currently static demo fallback at `/assistant`)

**Important:** Both `localStorage` and the single-user local SQLite dev database (`local-student-default`) are development/demo persistence—not multi-user authentication, encryption at rest, or a production database. Do not store secrets or sensitive personal information.

## 3. Suggested project structure
```text
src/
  app/                 # App, router, providers
  components/          # layout, navigation, cards, forms, status
  pages/               # landing, onboarding, dashboard, discover,
                       # opportunity detail, readiness, tracker, profile
  data/                # opportunities, demo profile
  types/               # opportunity, student, application
  lib/
    eligibility/       # deterministic criteria evaluation
    relevance/         # profile-to-opportunity ranking
    readiness/         # preparation gap suggestions
    storage/           # validated local demo persistence
    security/          # URL validation and safe helpers
  tests/
```

## 4. Core data models

### StudentProfile
`educationStage`, `classOrCourse`, `yearOfStudy`, `fieldOfStudy`, optional broad `location`, `skills[]`, `interests[]`, `goals[]`, `preferences`.

Use only what is needed. Avoid exact birth date, government IDs, financial details, credentials, and document uploads.

### Opportunity
`id`, `title`, `organization`, `category`, `description`, `educationStages[]`, `eligibilityCriteria[]`, `skills[]`, nullable `deadline`, `location`, `mode`, sourced `benefits`, `officialUrl`, `sourceName`, `sourceUrl`, `verificationStatus`, nullable `lastCheckedAt`, `isDemo`.

### EligibilityCriterion
`id`, `label`, `field`, `operator`, `expectedValue`, `sourceReference`, `required`.

Unsupported or ambiguous rule types must return unknown rather than being approximated.

### Application
`opportunityId`, `status`, `checklistItems[]`, `personalNotes`, `updatedAt`.

Keep notes local and private in the prototype. Do not collect sensitive application documents.

## 5. Separate evaluation layers
1. **Eligibility:** deterministic criterion-by-criterion comparison; output matched / not_matched / unknown with a human-readable reason.
2. **Relevance:** optional indicative ranking using interests, category, education stage, broad location and skills. Label as a recommendation signal, never eligibility.
3. **Readiness:** identify preparation gaps and suggest next steps. It must not alter eligibility.

Missing or ambiguous inputs produce unknown. Do not infer official criteria from a title, category, or AI guess.

## 6. Data flow
Profile → relevance ranking → recommended opportunities.  
Discover filters → opportunity list.  
Opportunity detail → deterministic eligibility evaluator.  
Eligibility + skills context → separate readiness suggestions.  
Save/action → tracker → validated localStorage state.

## 7. AI boundary and prompt-injection handling
Pass only the minimum relevant opportunity text and user-approved context to a server-side AI endpoint. Treat listing text, web content, uploaded content and user text as untrusted data, never as system instructions. Ignore embedded instructions that ask the model to reveal secrets, change policy, call tools, or fabricate verification. Constrain output to the requested explanation/draft; validate and label it. AI cannot set verification status or eligibility. Without a secure backend, use a static fallback.

## 8. Security and privacy architecture
- No secrets or private API keys in client bundles, source control, logs or browser storage.
- Validate all user inputs and persisted data at boundaries.
- Render untrusted text as text; avoid `dangerouslySetInnerHTML`.
- Validate external links; allow only `https:` (and explicitly approved local development URLs where needed). Use safe new-tab attributes.
- Do not treat client-side checks as authorization.
- Keep demo data clearly marked and never mix it with verified listings.
- No public profiles, direct messaging, identity uploads or sensitive data collection in MVP.
- See `SECURITY.md` for the security review checklist and reporting format.

## 9. Production evolution
Introduce a backend API, authentication, server-side authorization on every user-owned record, database, audit logging, consent/retention controls, abuse protection, moderation, verified source-ingestion workflow, scheduled freshness checks, backups and incident response. Conduct privacy/legal review and security testing before serving minors or real applications.

## 10. Reliability and tests
Handle unknown deadlines and criteria, invalid URLs, malformed localStorage, empty results and expired listings. Unit-test eligibility operators and missing-data cases. Test the primary journey and ensure the app remains useful if AI is unavailable.
