# Opportune — Design System and UX Direction

## Brand
- **Name:** Opportune
- **Tagline:** Your next opportunity starts here.
- **Descriptor:** Your personal opportunity navigator.
- **Journey:** Discover · Understand · Prepare · Apply · Grow

Personality: optimistic, trustworthy, capable, inclusive and modern. Avoid childish school graphics, intimidating dashboards and generic recruitment-portal styling.

## Visual direction
Premium dark interface with deep navy/near-black backgrounds, violet and electric-blue accents, subtle borders, restrained gradients, clean typography and generous spacing.

Suggested palette:
- Background `#0B1020`
- Surface `#121A2B`
- Elevated surface `#182238`
- Primary violet `#8B7CFF`
- Accent blue `#5C9DFF`
- Success `#35B88A`
- Warning `#E7B85C`
- Danger `#E47777`
- Main text `#F4F6FC`
- Muted text `#A4AEC3`

Use text/icons as well as color for every status. Check contrast in actual implementation.

## Navigation
Desktop sidebar:
1. Overview
2. Discover
3. My Opportunities
4. Readiness Pathways
5. AI Assistant
6. Application Tracker
7. My Profile

Mobile: compact top bar with accessible menu or bottom navigation. Hide or disable unfinished features honestly rather than presenting fake functionality.

## Key screens

### Landing
Clear value proposition and CTA. Explain Discover → Understand → Prepare → Apply. Sample cards must be labelled demo. No fabricated testimonials, partner logos or impact statistics.

### Onboarding
Short guided steps: education stage, class/course, year, field, interests, skills and optional broad location/preferences. Explain why information is requested; allow optional fields to be skipped. Avoid collecting exact birth date or sensitive identifiers.

### Dashboard
Personalized recommendations, upcoming known deadlines, saved/application progress, one suggested readiness action and a route to Explore All. Do not manufacture urgency when no deadline exists.

### Discover
Search; category and education filters; location, remote/in-person, funding and deadline filters only when the dataset supports them. Cards show category, organization, deadline if known, education stage and source/verification status. Distinguish personalized recommendations from the full catalogue.

### Opportunity detail
Summary, sourced benefits, eligibility criteria with matched/not matched/unknown, separate relevance/readiness, source link, verification label, last-checked date and official application link. Use clear “confirm with provider” language.

### Readiness
Show preparation gaps and practical learning/project suggestions. Avoid implying that a pathway guarantees eligibility, selection or employment.

### Tracker
Status filters, known deadline list, checklist, private notes and clear empty states. Provide reset demo data. Explain that localStorage is browser-local demo persistence.

### AI assistant
Contextual entry point, suggested questions, generated content labelled and editable. Never present AI output as verified official guidance. Include a safe fallback when AI is unavailable.

### Profile
Editable education, skills, interests and preferences; data-use explanation; reset demo data control. Do not expose student profile publicly.

## Core components
AppShell, Sidebar, MobileNav, OpportunityCard, OpportunityFilters, VerificationBadge, DeadlineBadge, EligibilityCriterionRow, ReadinessStepCard, ApplicationStatusBadge, ChecklistItem, EmptyState, LoadingState, ErrorState and ProfileStepForm.

## Accessibility and inclusion
Semantic headings and form labels, keyboard navigation, visible focus, readable contrast, scalable text, status text/icons, mobile touch targets, plain-language explanations and modest page weight. Prepare strings for localization and layouts for longer translated text. Avoid assuming every student has a portfolio, laptop or paid-course access.

## Responsive behavior
Desktop: sidebar + content canvas. Tablet: collapsible sidebar. Mobile: single-column cards, compact filters and touch-friendly controls. Test at narrow widths and zoom.

## Content tone
Friendly, direct and encouraging. Never promise selection or “100% eligibility.” Prefer “requirements matched based on the information provided” and “confirm with the official source.”
