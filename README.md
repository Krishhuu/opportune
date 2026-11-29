# Opportune — Your Next Opportunity Starts Here.

Opportune is an India-first student opportunity navigator. It brings opportunity discovery, explainable eligibility checks, practical preparation guidance, and application organization into one student-focused website.

**Live website:** [opportune-olive.vercel.app](https://opportune-olive.vercel.app/)  
**GitHub repository:** [Krishhuu/opportune](https://github.com/Krishhuu/opportune)

## Problem statement

Information about scholarships, internships, research programmes, hackathons, and other student opportunities is spread across many websites and announcements. Students can find it difficult to compare requirements, understand how their own profile relates to eligibility rules, prepare for skill gaps, and keep track of application steps and deadlines.

## Our solution

Opportune provides a shared student profile and a catalogue of opportunities with source and verification labels. Students can filter listings, inspect criterion-by-criterion eligibility comparisons, review separate readiness suggestions, save opportunities, and organize application tasks. Eligibility results are informational: students should confirm current rules and deadlines with the official provider.

## Key features

### Opportunity discovery

Browse and search the opportunity catalogue. Filters include category, education stage, skill, location, participation mode, and listing status. Opportunity cards and detail pages show available deadline, source, and verification information.

### Explainable eligibility matching

The matching engine compares stated opportunity criteria with the student profile and reports each criterion as **Matched**, **Not matched**, or **Unknown** with an explanation. Indicative relevance is shown separately from eligibility; results are not an official decision.

### Readiness pathways

Readiness guidance compares listed opportunity skills with skills in the profile, distinguishes matched and missing skills, and can show coverage when requirements are known. Preparation steps include learning, practice, and project tasks. Readiness is separate from eligibility.

### My Skills

Add, edit, and remove profile skills. Skill levels are **Beginner**, **Intermediate**, and **Advanced**. Profile skills and levels persist in browser storage.

### Personal Learning Space

Create learning goals and tasks, mark tasks complete, and view completion progress. Goals, tasks, and skill levels are stored in browser `localStorage`.

### Application Tracker

Save opportunities and track applications through **Interested**, **Preparing**, **Applied**, **Selected**, and **Rejected** statuses. Add checklist items and personal notes. In the static deployment, these records are stored in browser `localStorage`.

### Student Dashboard

See profile completion, saved opportunities, confirmed upcoming deadlines, application status, readiness progress, and personal learning progress in one overview.

## Technology stack

| Area | Technology | Use in this project |
| --- | --- | --- |
| UI | React | Component-based website |
| Language | TypeScript | Typed application and data models |
| Build and development | Vite | Local development and production build |
| Routing | React Router | Client-side page routes |
| Styling | Tailwind CSS | Responsive UI styling |
| Motion and graphics | Framer Motion, Three.js | Motion and 3D landing-page visuals |
| Icons | Lucide React | Interface icons |
| Local development persistence | Node.js built-in `node:sqlite` | Single-user SQLite API mounted by the local Vite plugin |
| Browser persistence | `localStorage` | Static deployment and offline student workspace data |
| Tests | Node.js test runner | Tests run with `node --test` |

The SQLite API is for local development and preview. The Vercel deployment is frontend-only and does not deploy this API or a database.

## Screenshots

Screenshots can be added later under a project-root `screenshots/` directory and linked here. No screenshots are currently included in this README.

For example, after adding an image file:

```markdown
![Opportune dashboard](screenshots/dashboard.png)
```

## Installation and local setup

Use a Node.js release that supports the built-in `node:sqlite` module for the local development API.

```bash
git clone https://github.com/Krishhuu/opportune.git
cd opportune
npm install
npm run dev
```

Open the local URL printed by Vite. The development server runs the SQLite API plugin for local single-user persistence. Student workspace data is also written to browser `localStorage`, which allows the frontend to continue when the API is unavailable.

To build and inspect the production frontend locally:

```bash
npm run build
npm run preview
```

The production build is written to `dist/`.

## Available npm scripts

These scripts are defined in `package.json`:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Run TypeScript checking and build the static frontend |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run the test files with Node.js `--test` |

## Testing

Run the test suite and TypeScript check with:

```bash
npm test
npm run typecheck
```

The tests cover opportunity validation and admin API behavior in the local test environment, matching logic, offline/localStorage persistence, personal learning storage, and readiness calculations. `npm run build` also runs the TypeScript check before creating the production bundle.

## Deployment

Opportune is configured for a **frontend-only Vercel deployment**. Build the site with `npm run build` and deploy the generated `dist/` directory as a Vite static site. The root `vercel.json` rewrites application routes to `index.html`, allowing direct navigation and browser refreshes on client-side routes.

The deployed site does not include the local SQLite database or backend API. If API routes are unavailable, student workspace data continues to use browser `localStorage`. Admin operations that require the backend are unavailable in production.

## Current MVP limitations

- The Vercel deployment is frontend-only; no backend or SQLite database is deployed.
- Student profile, saved opportunities, tracker records, readiness progress, skills, and personal learning data are stored in the current browser’s `localStorage`.
- There is no cross-device synchronization. Data is not shared between browsers or devices and may be lost if site storage is cleared.
- Backend-dependent admin operations are unavailable in production. The admin interface is intended for local development with the Vite SQLite API plugin.
- The sign-in and sign-up screens are demo flows, not real account authentication.
- The opportunity catalogue is shipped with the frontend and does not automatically refresh from provider websites. Confirm current requirements, dates, and application details with each official provider.
- The assistant route is a static demo; no live AI service is connected.

## Future scope

Possible future work includes secure multi-user accounts and server-side authorization, a production data service with cross-device synchronization, a maintained source verification and freshness workflow, reminders, localization, and low-bandwidth improvements. These are future possibilities, not capabilities of the current frontend-only deployment.

## Hackathon credits

Built for **Pune Hacks 2026** by **Nerds Room × Physics Wallah Institute of Innovation**.
