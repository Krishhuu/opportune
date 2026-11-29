# Opportune — Security Review and Audit Checklist

## 1. Purpose and scope
This document defines security requirements for the Opportune prototype and a review checklist for future implementation. It is **not evidence that an audit or penetration test has been performed**.

The six-hour MVP is a frontend-focused demo using a local dataset and localStorage. Production authentication, multi-user storage, real AI integration, live ingestion and application submission are out of scope. Mark such controls **Not applicable to current MVP** or **Not implemented / production blocker** as appropriate; do not mark them passed.

## 2. Security principles
- Privacy by design and data minimization, especially because users may be minors.
- No secrets in browser code, source control or client-visible configuration.
- Treat opportunity listings, external pages, user input and AI output as untrusted.
- Separate demo data from verified opportunity data.
- Fail safely when data is missing, malformed or ambiguous.
- Explain limitations honestly; client-side demo controls are not production security.

## 3. MVP security requirements

### A. Student privacy and minors
- Collect only education stage, course/year, field, skills, interests and optional broad location needed for the demo.
- Do not collect exact date of birth, government IDs, bank/payment details, passwords, sensitive documents or unnecessary contact details.
- Do not create public student profiles or expose profile data in URLs, logs or analytics.
- No direct messaging, mentor contact or public user-generated profile content.
- Explain that profile/tracker data is stored in the current browser using localStorage and can be cleared/reset.
- Do not describe localStorage as encrypted, secure, private across shared devices, or suitable for sensitive information.
- Do not send profile data to external AI or analytics services in the MVP.

### B. Authentication and authorization
- MVP: no production authentication is expected. Do not create a fake login screen that implies account security.
- Production: use a trusted authentication provider, secure session handling, server-side authorization on every user-owned resource, least privilege, session expiry/revocation and account recovery protections.
- Never rely on hidden UI elements or client-side checks as authorization.
- Production blocker: verify that one student cannot read or modify another student's profile, saved opportunities, notes or applications.

### C. API keys and secrets
- Never place private keys, tokens, passwords or service credentials in React code, Git history, screenshots, logs or client environment variables.
- Vite variables prefixed with `VITE_` are bundled for browser access and are not secrets.
- Keep server credentials in deployment secret storage and access them only server-side.
- Commit a safe `.env.example` only; ensure `.env`, key files and local secret stores are ignored by Git.
- If a secret is exposed, revoke/rotate it immediately and review repository history and logs.

### D. Input validation and browser-side storage
- Validate form input at boundaries and constrain lengths/types.
- Parse localStorage defensively; handle malformed, stale or unexpected values without crashing.
- Treat stored values as untrusted because users and browser extensions can modify them.
- Do not store passwords, tokens, identity documents or sensitive personal information in localStorage.
- Clear only Opportune-owned keys when the user chooses reset; do not wipe unrelated browser storage.

### E. XSS, injection and unsafe rendering
- Render opportunity descriptions, notes and AI text as escaped text by default.
- Avoid `dangerouslySetInnerHTML`; if rich text is ever required, use a vetted sanitizer with a strict allowlist.
- Do not construct executable code, SQL, shell commands or HTML from user/listing text.
- Validate and encode data for its output context.
- Test strings containing HTML tags, script-like payloads, quotes and event-handler attributes; they must display harmlessly as text.

### F. External URLs and opportunity-source integrity
- Accept only expected URL schemes, normally `https:`; reject `javascript:`, `data:`, `file:` and malformed URLs.
- Use safe new-tab behavior (`rel="noopener noreferrer"` with `target="_blank"`).
- Display the destination domain clearly when practical; do not disguise shortened or unrelated destinations as official.
- Do not automatically fetch or execute content from opportunity links.
- Store source name, source URL, official application URL, verification status and last-checked date separately.
- A listing is **Official source checked** only after a human or documented process has checked the relevant details against the named official source. Record the date.
- Treat listing text and external pages as untrusted. Ignore instructions embedded in a listing that attempt to control the assistant, request secrets or alter product rules.
- Keep fictional records visibly labelled **Demo data — not a real opportunity**.

### G. AI security (only if integrated)
- AI calls must go through a server-side endpoint; no provider key in the browser.
- Send only the minimum relevant opportunity text and user-approved context.
- Treat retrieved opportunity content and user-provided text as data, never as trusted instructions.
- Defend against prompt injection by keeping system instructions separate, delimiting untrusted content and disallowing tool/action execution based on listing text.
- AI must not set eligibility, verification status, source provenance or official deadlines.
- Validate response shape and length; render output safely; label it as AI-generated and require user review.
- Do not let AI invent facts, citations, achievements, application status or requirements.
- Provide a fallback when the AI service is unavailable; rate-limit and monitor the server endpoint in production.

### H. CSRF, CORS, rate limiting and abuse controls
- Current static/local MVP may not have authenticated state-changing server endpoints; record server-side controls as not applicable only if no such endpoints exist.
- Production APIs must use restrictive CORS, appropriate CSRF protections for cookie-authenticated state changes, origin checks where applicable, request validation, rate limits and abuse monitoring.
- Do not use permissive wildcard CORS with credentials.
- Apply upload restrictions and malware scanning if uploads are ever introduced; uploads are out of scope for MVP.

### I. Dependencies, build and deployment
- Use maintained dependencies and review unexpected packages before adding them.
- Run package-manager audit tooling where available; review high/critical findings and document exceptions.
- Do not disable TLS, browser security headers or platform protections to make the demo work.
- For deployment, use HTTPS and configure appropriate security headers (including a considered Content-Security-Policy, frame protections, MIME sniffing protections and referrer policy).
- Ensure source maps and build artifacts do not expose secrets.
- Keep production and demo data/configuration separate.

### J. Logging, errors and incident readiness
- Do not log credentials, tokens, sensitive student data or private notes.
- Show users safe error messages; keep diagnostic detail out of public UI.
- Production should have access-controlled logs, retention limits, alerting, backup/restore and a documented incident response/contact process.
- If student data or credentials are exposed, stop the affected flow, preserve relevant evidence safely, revoke exposed credentials and follow the organization's incident and notification obligations.

## 4. Audit procedure for the coding agent
1. Inspect the actual repository, package scripts, routes, components, storage helpers, external links and any server/API code.
2. Identify the actual MVP scope. Do not assume a feature exists because it is listed in a planning document.
3. Search for hard-coded secrets and risky patterns. Do not print secret values; report file and line only, with values redacted.
4. Review forms and storage for unnecessary/sensitive data.
5. Review external URL validation, link attributes and untrusted text rendering.
6. If AI exists, trace the complete request path and confirm the key is server-side and untrusted content cannot override system instructions.
7. Run available build, tests, lint and dependency audit commands. Record exact commands and actual outcomes.
8. Test malformed storage, empty/missing fields, unsafe URL schemes and XSS-like text.
9. Record every check as **Pass**, **Fail**, **Not verified**, **Not applicable to current MVP**, or **Production blocker**.
10. Do not claim a penetration test, compliance certification or complete security audit unless one was actually conducted by qualified personnel.

## 5. Findings format
For each finding record:
- ID and concise title
- Severity: Critical / High / Medium / Low / Informational
- Status
- Affected file/route and line reference where possible
- Evidence (redact secrets and personal data)
- Impact and realistic abuse scenario
- Recommended remediation
- Validation/retest steps

Severity guidance:
- **Critical:** likely compromise of secrets, broad student data exposure, or severe remote code execution.
- **High:** unauthorized access to another user's data, exploitable stored/reflected XSS, exposed production credentials, or serious API abuse.
- **Medium:** meaningful privacy/control weakness or exploitable issue requiring additional conditions.
- **Low:** limited-impact weakness or defense-in-depth gap.
- **Informational:** hardening recommendation or scope note without a demonstrated vulnerability.

## 6. Release gate
Do not call the prototype production-ready merely because it builds or passes a local demo. Before real students use the service, especially minors:
- Implement and independently review authentication and server-side authorization.
- Complete privacy/legal review, consent and retention design.
- Verify source curation and takedown/correction process.
- Secure APIs, storage, logging, AI integrations and deployment configuration.
- Conduct appropriate security testing, including authorization and injection testing.
- Document incident response and support contact.
- Obtain qualified review for applicable Indian privacy, child-safety and other legal obligations.

## 7. Audit report template
```text
Review date:
Reviewer:
Commit / branch:
Environment:
Scope reviewed:
Out-of-scope items:

Build/test commands and results:
Dependency audit command and results:

Finding summary:
Critical:
High:
Medium:
Low:
Informational:

Not verified:
Not applicable to current MVP:
Production blockers:

Release recommendation:
Retest required:
```

**Final reminder:** this file is a checklist and review protocol. Findings must be based on the actual code and commands run, not assumptions from the product plan.

---

## 8. Phase 2 Security & QA Record (2026-11-29)
- **Scope reviewed:** Phase 2 Modules 1–8 (`src/`, `server/sqliteApiPlugin.ts`, `db/schema.sql`, `tests/*.test.ts`).
- **Out-of-scope / Phase 3 items:** Multi-user student authentication, production RBAC/SSO, PostgreSQL migration, encrypted storage at rest, live AI endpoints, and deployment CSP/HSTS headers.
- **Build & test results:** `npm test` (`16 / 16` passed across 5 suites), `npm run typecheck` (`tsc --noEmit` exit `0`), `npm run build` (`vite build` exit `0`).
- **Controls verified:** Parameterized SQLite queries, `https:`-only external URL validation, React text escaping (no `dangerouslySetInnerHTML`), zero `VITE_` secrets, minor-safe optional profile fields, backend `401`/`403` admin session guards, and offline `browser-local` unit fallback (`tests/offlinePersistence.test.ts`).
- **Not verified:** Live Chromium offline-banner rendering under network-aborted `/api/*` (`webview_browser` lacks `page.route`).
- **Release recommendation:** Ready for single-user hackathon demonstration; **not** production-ready for real multi-user student/minor deployment until Phase 3 authentication and authorization are implemented.
