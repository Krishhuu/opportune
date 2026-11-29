import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  CheckCircle2,
  XCircle,
  HelpCircle,
  GraduationCap,
  ShieldCheck,
  Layers,
  KanbanSquare,
  Sparkles,
  AlertCircle,
  FileQuestion,
  Clock,
  TrendingUp,
  Bot,
  Menu,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/navigation/BrandMark';
import { ThemeSwitcher } from '../components/navigation/ThemeSwitcher';
import { OpportunityPortal3D } from '../components/landing/OpportunityPortal3D';
import { OpportunityGallery3D } from '../components/landing/OpportunityGallery3D';
import { ProductShowcase } from '../components/landing/ProductShowcase';

const FRAGMENTATION_SIGNALS = [
  {
    code: '01',
    title: 'Scattered across portals and chat groups',
    detail:
      'Scholarships, internships, and Olympiads live across dozens of government sites, college notices, and forwarded links.',
    Icon: Layers,
  },
  {
    code: '02',
    title: 'Dense, ambiguous eligibility PDFs',
    detail:
      'Students struggle to tell whether a listing truly applies to their class, degree year, or stream—or end up guessing.',
    Icon: FileQuestion,
  },
  {
    code: '03',
    title: 'Missing a skill without a starting step',
    detail:
      'When a role asks for Git or a portfolio project, students rarely see low-cost, practical ways to bridge the gap.',
    Icon: AlertCircle,
  },
  {
    code: '04',
    title: 'Deadlines lost across spreadsheets',
    detail:
      'Without one calm checklist and timeline, strong opportunities slip past days before submission.',
    Icon: Clock,
  },
];

const JOURNEY_STEPS = [
  {
    num: '01',
    title: 'Discover',
    desc: 'Combine personalized suggestions with a full Explore All catalogue across Indian stages.',
    Icon: Compass,
  },
  {
    num: '02',
    title: 'Understand',
    desc: 'Read deterministic criteria marked Matched, Not matched, or Unknown — never black-box claims.',
    Icon: CheckCircle2,
  },
  {
    num: '03',
    title: 'Prepare',
    desc: 'Turn skill gaps into practical, low-cost learning and mini-project steps.',
    Icon: Sparkles,
  },
  {
    num: '04',
    title: 'Apply',
    desc: 'Track statuses, checklists, and known deadlines before completing applications on provider sites.',
    Icon: KanbanSquare,
  },
  {
    num: '05',
    title: 'Grow',
    desc: 'Carry your reusable student profile and skills forward from school into college and beyond.',
    Icon: TrendingUp,
  },
];

const ELIGIBILITY_DEMO_ROWS = [
  {
    criterion: 'Academic Stage: Undergraduate (Year 1–2)',
    profileValue: 'Undergraduate · 2nd Year',
    status: 'matched' as const,
    note: 'Objective academic level matches the stated rule.',
  },
  {
    criterion: 'Skill Baseline: JavaScript or TypeScript',
    profileValue: 'Python, HTML & CSS',
    status: 'not_matched' as const,
    note: 'Not listed yet — Readiness Pathways suggests starter steps.',
  },
  {
    criterion: 'Family Income Threshold',
    profileValue: 'Not collected (privacy-minimized)',
    status: 'unknown' as const,
    note: 'Sensitive financial details are omitted; confirm with provider.',
  },
];

const REVEAL_VIEWPORT = { once: true, amount: 0.15 } as const;

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-op-bg text-op-text">
        {/* Sticky Editorial Header */}
        <header className="sticky top-0 z-40 border-b border-op-border bg-op-bg/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
            <BrandMark to="/" />

            <nav
              aria-label="Landing navigation"
              className="hidden items-center gap-6 text-sm font-medium text-op-muted lg:flex xl:gap-8"
            >
              <Link
                to="/discover"
                className="whitespace-nowrap transition-colors hover:text-op-text"
              >
                Discover
              </Link>
              <a
                href="#categories"
                className="whitespace-nowrap transition-colors hover:text-op-text"
              >
                Categories
              </a>
              <a
                href="#how-it-works"
                className="whitespace-nowrap transition-colors hover:text-op-text"
              >
                How It Works
              </a>
              <a
                href="#about"
                className="whitespace-nowrap transition-colors hover:text-op-text"
              >
                About
              </a>
            </nav>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <ThemeSwitcher compact />

              <Link
                to="/auth"
                className="hidden whitespace-nowrap rounded-xl border border-op-border bg-op-surface px-3.5 py-2 text-xs font-medium text-op-text transition-colors hover:bg-op-elevated md:inline-flex"
              >
                Sign In
              </Link>

              <Link
                to="/auth?mode=signup"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-op-primary px-3 py-2 text-xs font-semibold text-op-primary-fg transition-opacity hover:opacity-90 sm:px-4 sm:text-sm"
              >
                <span>Get Started</span>
                <ArrowRight className="hidden h-4 w-4 shrink-0 sm:inline-block" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open landing menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-op-border bg-op-surface text-op-text lg:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <main>
          {/* 1. HERO AND THREE.JS OPPORTUNITY PORTAL */}
          <section
            className="relative overflow-hidden border-b"
            style={{
              backgroundColor: 'var(--op-hero-bg)',
              color: 'var(--op-hero-text)',
              borderColor: 'var(--op-hero-border)',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-32 left-1/4 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full blur-[130px] transition-colors duration-500"
              style={{ backgroundColor: 'var(--op-portal-glow-1)' }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 right-0 h-[30rem] w-[30rem] rounded-full blur-[130px] transition-colors duration-500"
              style={{ backgroundColor: 'var(--op-portal-glow-2)' }}
            />

            <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                className="lg:col-span-6"
              >
                <div
                  className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em]"
                  style={{
                    borderColor: 'var(--op-hero-border)',
                    backgroundColor: 'var(--op-hero-surface)',
                    color: 'var(--op-primary)',
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-op-secondary"
                    aria-hidden="true"
                  />
                  <span>India-first Student Opportunity Navigator</span>
                </div>

                <h1
                  className="mt-6 text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl lg:text-[3.75rem] lg:leading-[1.04]"
                  style={{ color: 'var(--op-hero-text)' }}
                >
                  Your next opportunity{' '}
                  <span className="bg-gradient-to-r from-op-primary via-op-secondary to-op-accent bg-clip-text text-transparent">
                    starts here.
                  </span>
                </h1>

                <p
                  className="mt-6 max-w-xl text-base leading-relaxed sm:text-lg"
                  style={{ color: 'var(--op-hero-muted)' }}
                >
                  Discover scholarships, internships, competitions and learning
                  opportunities tailored to your stage—from Classes 9–12 to
                  fresh graduates. Understand clear requirements, bridge skill
                  gaps, and organize every application in one calm place.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to="/discover"
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-op-primary px-6 text-sm font-semibold text-op-primary-fg shadow-lg transition-transform hover:-translate-y-0.5"
                  >
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>Explore Opportunities</span>
                  </Link>
                  <Link
                    to="/auth?mode=signup"
                    className="inline-flex h-12 items-center gap-2 rounded-xl border px-6 text-sm font-semibold transition-colors hover:bg-white/10"
                    style={{
                      borderColor: 'var(--op-hero-border)',
                      color: 'var(--op-hero-text)',
                      backgroundColor: 'var(--op-hero-surface)',
                    }}
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4 text-op-primary" aria-hidden="true" />
                  </Link>
                </div>

                <p
                  className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
                  style={{ color: 'var(--op-hero-muted)' }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-op-secondary" aria-hidden="true" />
                    Privacy-minimized for students &amp; minors
                  </span>
                  <span aria-hidden="true" className="opacity-40">
                    ·
                  </span>
                  <span>Explainable eligibility rules</span>
                  <span aria-hidden="true" className="opacity-40">
                    ·
                  </span>
                  <span>Clearly labelled Phase 1 demo data</span>
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.65, ease: 'easeOut', delay: 0.1 }}
                className="lg:col-span-6"
              >
                <OpportunityPortal3D />
              </motion.div>
            </div>
          </section>

          {/* 2. OPPORTUNITY CATEGORIES — AUTOMATIC 3D GALLERY SLIDESHOW */}
          <OpportunityGallery3D />

          {/* 3. WHY FINDING OPPORTUNITIES IS DIFFICULT */}
          <section
            id="problem"
            className="scroll-mt-20 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
          >
            <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5 }}
                className="lg:sticky lg:top-24 lg:col-span-5"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-op-primary">
                  The Reality Today
                </span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-op-text sm:text-4xl">
                  Opportunities aren&apos;t scarce. Clarity is.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-op-muted sm:text-base">
                  Across India, ambitious students miss out—not because they
                  lack curiosity, but because requirements are fragmented,
                  wording is opaque, and preparation advice is disconnected from
                  real eligibility.
                </p>
                <div className="mt-6 rounded-2xl border border-op-border bg-op-surface p-4 text-xs leading-relaxed text-op-muted">
                  Designed for <strong className="text-op-text">Classes 9–12</strong>,{' '}
                  <strong className="text-op-text">undergraduates</strong>,{' '}
                  <strong className="text-op-text">postgraduates</strong>, and{' '}
                  <strong className="text-op-text">fresh graduates</strong>—across
                  every level of prior exposure.
                </div>
              </motion.div>

              <div className="relative space-y-4 lg:col-span-7">
                {/* Subtle vertical connecting line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-10 left-9 top-10 hidden w-px bg-gradient-to-b from-op-primary/40 via-op-secondary/40 to-transparent sm:block"
                />

                {FRAGMENTATION_SIGNALS.map((item, idx) => {
                  const Icon = item.Icon;
                  return (
                    <motion.div
                      key={item.code}
                      initial={{ opacity: 0, x: 16 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={REVEAL_VIEWPORT}
                      transition={{ duration: 0.45, delay: idx * 0.08 }}
                      className="relative flex items-start gap-4 rounded-2xl border border-op-border bg-op-surface p-5 shadow-xs transition-colors hover:border-op-primary/45"
                    >
                      <div className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-op-border bg-op-elevated text-op-accent">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold tracking-wider text-op-muted">
                            {item.code}
                          </span>
                          <h3 className="text-base font-semibold text-op-text">
                            {item.title}
                          </h3>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-op-muted">
                          {item.detail}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 4. HOW OPPORTUNE SOLVES THE PROBLEM */}
          <section
            id="about"
            className="scroll-mt-20 border-y border-op-border"
            style={{ backgroundColor: 'var(--op-section-alt)' }}
          >
            <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5 }}
                className="max-w-2xl"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-op-secondary">
                  The Opportune Solution
                </span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-op-text sm:text-4xl">
                  Built on four non-negotiable distinctions
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-op-muted sm:text-base">
                  Opportune separates objective eligibility, indicative relevance,
                  skill readiness, and verified provenance so students always know
                  where they stand.
                </p>
              </motion.div>

              <div className="mt-12 grid gap-5 lg:grid-cols-12">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.45 }}
                  className="flex flex-col justify-between rounded-3xl border border-op-primary/30 bg-op-surface p-7 shadow-sm lg:col-span-7"
                >
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-op-primary/15 px-3 py-1 text-xs font-semibold text-op-primary">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      One Calm Command Center
                    </span>
                    <h3 className="mt-4 text-2xl font-bold text-op-text">
                      Discovery, understanding, preparation, and tracking unified
                    </h3>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-op-muted">
                      Instead of juggling screenshots and links across chats,
                      students enter one privacy-minimized profile and move
                      straight into clear next steps.
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-2">
                    <span className="rounded-xl border border-op-success/30 bg-op-success/12 px-3 py-1.5 text-xs font-medium text-op-success">
                      Deterministic Rules
                    </span>
                    <span className="rounded-xl border border-op-secondary/30 bg-op-secondary/12 px-3 py-1.5 text-xs font-medium text-op-secondary">
                      Source Provenance
                    </span>
                    <span className="rounded-xl border border-op-warning/30 bg-op-warning/12 px-3 py-1.5 text-xs font-medium text-op-warning">
                      Demo Data Clearly Labelled
                    </span>
                  </div>
                </motion.div>

                <div className="flex flex-col gap-5 lg:col-span-5">
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={REVEAL_VIEWPORT}
                    transition={{ duration: 0.45, delay: 0.08 }}
                    className="rounded-3xl border border-op-border bg-op-surface p-6 shadow-xs"
                  >
                    <Layers className="h-5 w-5 text-op-primary" aria-hidden="true" />
                    <h3 className="mt-3 text-lg font-bold text-op-text">
                      One reusable student profile
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-op-muted">
                      Enter education stage, stream, interests, and optional broad
                      location once—reuse it across every opportunity category.
                    </p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={REVEAL_VIEWPORT}
                    transition={{ duration: 0.45, delay: 0.14 }}
                    className="rounded-3xl border border-op-border bg-op-surface p-6 shadow-xs"
                  >
                    <GraduationCap className="h-5 w-5 text-op-secondary" aria-hidden="true" />
                    <h3 className="mt-3 text-lg font-bold text-op-text">
                      Readiness without false promises
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-op-muted">
                      Preparation pathways suggest realistic next projects and
                      checklists without altering eligibility or promising selection.
                    </p>
                  </motion.div>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.45, delay: 0.18 }}
                  className="flex flex-col gap-4 rounded-3xl border border-op-secondary/30 bg-op-surface p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between lg:col-span-12"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-op-secondary/15 text-op-secondary">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-op-text">
                        Privacy-minimized for students &amp; minors
                      </h3>
                      <p className="mt-1 text-sm text-op-muted">
                        Zero Aadhaar/government IDs, zero bank details, zero
                        public profiles, and honest browser-local demo notices.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/onboarding"
                    className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-op-primary hover:underline"
                  >
                    <span>See onboarding fields</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </motion.div>
              </div>
            </div>
          </section>

          {/* 5. DISCOVER -> UNDERSTAND -> PREPARE -> APPLY -> GROW */}
          <section
            id="how-it-works"
            className="scroll-mt-20 border-b border-op-border bg-op-surface"
          >
            <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5 }}
                className="max-w-2xl"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-op-secondary">
                  The Complete Journey
                </span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-op-text sm:text-4xl">
                  Discover → Understand → Prepare → Apply → Grow
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-op-muted sm:text-base">
                  A connected workflow from the moment you find an opportunity
                  to the day you submit on the official provider website.
                </p>
              </motion.div>

              <div className="relative mt-12">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-8 right-8 top-7 hidden h-0.5 bg-op-border lg:block"
                >
                  <motion.div
                    initial={{ scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={REVEAL_VIEWPORT}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    style={{ transformOrigin: 'left' }}
                    className="h-full w-full bg-gradient-to-r from-op-primary via-op-secondary to-op-accent"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
                  {JOURNEY_STEPS.map((step, idx) => {
                    const Icon = step.Icon;
                    return (
                      <motion.div
                        key={step.num}
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={REVEAL_VIEWPORT}
                        transition={{ duration: 0.45, delay: idx * 0.08 }}
                        className="relative rounded-2xl border border-op-border bg-op-bg p-5 transition-colors hover:border-op-primary/40"
                      >
                        <div className="flex items-center justify-between">
                          <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full border border-op-primary/40 bg-op-surface text-op-primary">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <span className="text-xs font-bold tracking-wider text-op-muted">
                            {step.num}
                          </span>
                        </div>
                        <h3 className="mt-4 text-base font-bold text-op-text">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-op-muted">
                          {step.desc}
                        </p>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 6. EXPLAINABLE ELIGIBILITY MATCHING */}
          <section
            id="eligibility"
            className="scroll-mt-20 border-b border-op-border bg-op-bg py-20 sm:py-24"
          >
            <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5 }}
                className="lg:col-span-5"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-op-primary">
                  Explainable Eligibility Matching
                </span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-op-text sm:text-4xl">
                  See exactly why a criterion matches—or stays unknown
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-op-muted sm:text-base">
                  Opportune never hides requirements behind a vague percentage
                  badge. Deterministic comparisons show your profile value beside
                  the stated rule, and remind you to confirm with the official
                  provider.
                </p>

                <div className="mt-6">
                  <Link
                    to="/opportunity/demo-sch-meritbridge"
                    className="inline-flex items-center gap-2 rounded-xl bg-op-primary px-5 py-2.5 text-sm font-semibold text-op-primary-fg transition-opacity hover:opacity-90"
                  >
                    <span>Inspect Live Detail View</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5, delay: 0.08 }}
                className="space-y-3 rounded-3xl border border-op-border bg-op-surface p-5 sm:p-6 lg:col-span-7"
              >
                {ELIGIBILITY_DEMO_ROWS.map((row) => {
                  const badge =
                    row.status === 'matched'
                      ? {
                          label: 'Matched',
                          cls: 'border-op-success/35 bg-op-success/12 text-op-success',
                          Icon: CheckCircle2,
                        }
                      : row.status === 'not_matched'
                        ? {
                            label: 'Not matched',
                            cls: 'border-op-danger/35 bg-op-danger/12 text-op-danger',
                            Icon: XCircle,
                          }
                        : {
                            label: 'Unknown · Confirm',
                            cls: 'border-op-warning/35 bg-op-warning/12 text-op-warning',
                            Icon: HelpCircle,
                          };
                  const BadgeIcon = badge.Icon;

                  return (
                    <div
                      key={row.criterion}
                      className="rounded-2xl border border-op-border bg-op-elevated/60 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-op-text">
                          {row.criterion}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}
                        >
                          <BadgeIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          {badge.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-op-muted">
                        <strong className="text-op-text">Demo profile:</strong>{' '}
                        {row.profileValue} — {row.note}
                      </p>
                    </div>
                  );
                })}
                <p className="pt-1 text-[11px] text-op-muted">
                  Informational comparison only (static Phase 1 demo states).
                  Always confirm official requirements with the provider.
                </p>
              </motion.div>
            </div>
          </section>

          {/* 7. AI COPILOT PREVIEW (Marked Coming Soon / Static Demo Fallback) */}
          <section
            id="copilot"
            className="scroll-mt-20 border-b border-op-border bg-op-surface py-20 sm:py-24"
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5 }}
                className="grid items-center gap-8 rounded-3xl border border-op-accent/30 bg-op-bg p-6 shadow-md sm:p-10 lg:grid-cols-12"
              >
                <div className="lg:col-span-6">
                  <div className="inline-flex items-center gap-2 rounded-full border border-op-warning/35 bg-op-warning/12 px-3 py-1 text-xs font-semibold text-op-warning">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Coming Soon · Static Demo Preview</span>
                  </div>
                  <h2 className="mt-4 text-3xl font-bold tracking-tight text-op-text sm:text-4xl">
                    Contextual AI Copilot that respects rules
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-op-muted sm:text-base">
                    Planned for post-MVP integration via a secure server-side
                    endpoint—never exposing keys in the browser. Today, you can
                    preview the interface with honest static demo responses.
                  </p>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      to="/assistant"
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-op-border bg-op-surface px-5 text-sm font-semibold text-op-text transition-colors hover:border-op-primary/50 hover:bg-op-elevated"
                    >
                      <Bot className="h-4 w-4 text-op-accent" aria-hidden="true" />
                      <span>Preview Demo Assistant</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                <div className="space-y-3 lg:col-span-6">
                  <div className="rounded-2xl border border-op-border bg-op-surface p-4">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-op-primary">
                      Example Student Prompt
                    </span>
                    <p className="mt-1 text-sm font-medium text-op-text">
                      &ldquo;Explain this opportunity&apos;s eligibility rules in
                      simple language.&rdquo;
                    </p>
                  </div>
                  <div className="rounded-2xl border border-op-accent/30 bg-op-elevated/70 p-4">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-op-warning">
                      Demo Fallback Guardrail
                    </span>
                    <p className="mt-1 text-xs leading-relaxed text-op-muted">
                      AI helps summarize supplied text and draft personal
                      checklists for review—it can never override deterministic
                      eligibility or invent official deadlines and links.
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          {/* 8. PRODUCT INTERFACE SHOWCASE */}
          <section
            id="showcase"
            className="scroll-mt-20"
            style={{ backgroundColor: 'var(--op-section-alt)' }}
          >
            <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5 }}
                className="mb-10 max-w-2xl"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-op-primary">
                  Product Interface Showcase
                </span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-op-text sm:text-4xl">
                  Explore the workspace inside Opportune
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-op-muted sm:text-base">
                  Switch between the student dashboard, opportunity matching,
                  readiness pathways, and application tracker—clearly distinguishing
                  implemented UI from post-MVP features.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5 }}
              >
                <ProductShowcase />
              </motion.div>
            </div>
          </section>

          {/* 9. FINAL CALL TO ACTION */}
          <section className="border-t border-op-border bg-op-bg">
            <div className="mx-auto max-w-5xl px-4 py-20 sm:px-6 lg:py-24">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5 }}
                className="relative overflow-hidden rounded-[2rem] border border-op-primary/25 bg-op-surface px-6 py-14 text-center shadow-lg sm:px-12"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 left-1/2 h-56 w-96 -translate-x-1/2 rounded-full bg-op-primary/15 blur-3xl"
                />
                <div className="relative">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-op-primary">
                    Start Exploring
                  </span>
                  <h2 className="mt-3 text-3xl font-bold tracking-tight text-op-text sm:text-5xl">
                    Ready to navigate your next step with clarity?
                  </h2>
                  <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-op-muted sm:text-base">
                    Try the Phase 1 interactive prototype with your own demo
                    profile—no account creation, passwords, or sensitive
                    documents required.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                    <Link
                      to="/discover"
                      className="inline-flex h-12 items-center gap-2 rounded-xl bg-op-primary px-6 text-sm font-semibold text-op-primary-fg shadow-md transition-transform hover:-translate-y-0.5"
                    >
                      <Compass className="h-4 w-4" aria-hidden="true" />
                      <span>Explore Opportunities</span>
                    </Link>
                    <Link
                      to="/auth?mode=signup"
                      className="inline-flex h-12 items-center gap-2 rounded-xl border border-op-border bg-op-elevated px-6 text-sm font-semibold text-op-text transition-colors hover:border-op-primary/50"
                    >
                      <span>Get Started</span>
                      <ArrowRight className="h-4 w-4 text-op-primary" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>
        </main>

        {/* 10. PREMIUM FOOTER */}
        <footer className="border-t border-op-border bg-op-surface">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="grid gap-10 md:grid-cols-12">
              <div className="md:col-span-5">
                <BrandMark to="/" />
                <p className="mt-3 max-w-sm text-xs leading-relaxed text-op-muted">
                  Your next opportunity starts here. India-first Student
                  Opportunity Navigator designed for Classes 9–12,
                  undergraduates, postgraduates, and fresh graduates.
                </p>
                <p className="mt-3 text-[11px] font-medium text-op-warning">
                  Phase 1 UI Prototype · Fictional sample records are visibly
                  labelled Demo data — not real opportunities.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-op-text">
                    Explore
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-op-muted">
                    <li>
                      <Link to="/discover" className="hover:text-op-text">
                        Discover Catalogue
                      </Link>
                    </li>
                    <li>
                      <Link to="/auth" className="hover:text-op-text">
                        Demo Sign In
                      </Link>
                    </li>
                    <li>
                      <Link to="/onboarding" className="hover:text-op-text">
                        Student Onboarding
                      </Link>
                    </li>
                    <li>
                      <Link to="/dashboard" className="hover:text-op-text">
                        Student Dashboard
                      </Link>
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-op-text">
                    Workspace
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-op-muted">
                    <li>
                      <Link to="/readiness" className="hover:text-op-text">
                        Readiness Pathways
                      </Link>
                    </li>
                    <li>
                      <Link to="/tracker" className="hover:text-op-text">
                        Application Tracker
                      </Link>
                    </li>
                    <li>
                      <Link to="/assistant" className="hover:text-op-text">
                        AI Assistant (Demo)
                      </Link>
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-op-text">
                    Trust &amp; Profile
                  </h3>
                  <ul className="mt-3 space-y-2 text-xs text-op-muted">
                    <li>
                      <Link to="/profile" className="hover:text-op-text">
                        My Profile
                      </Link>
                    </li>
                    <li>
                      <a href="#problem" className="hover:text-op-text">
                        Why Opportune
                      </a>
                    </li>
                    <li>
                      <a href="#how-it-works" className="hover:text-op-text">
                        How It Works
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </footer>

        {/* Mobile Landing Menu Drawer */}
        {mobileMenuOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Landing mobile menu"
            className="fixed inset-0 z-50 lg:hidden"
          >
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative ml-auto flex h-full w-72 max-w-[85vw] flex-col border-l border-op-border bg-op-surface p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-op-border pb-3">
                <BrandMark to="/" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close landing menu"
                  className="rounded-lg p-2 text-op-muted hover:text-op-text"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4">
                <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-op-muted">
                  Theme
                </span>
                <ThemeSwitcher />
              </div>

              <nav className="mt-5 flex flex-col gap-2 text-sm font-medium">
                <Link
                  to="/discover"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-op-text hover:bg-op-elevated"
                >
                  Discover
                </Link>
                <a
                  href="#categories"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-op-muted hover:bg-op-elevated hover:text-op-text"
                >
                  Categories
                </a>
                <a
                  href="#how-it-works"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-op-muted hover:bg-op-elevated hover:text-op-text"
                >
                  How It Works
                </a>
                <a
                  href="#about"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-op-muted hover:bg-op-elevated hover:text-op-text"
                >
                  About
                </a>
                <Link
                  to="/auth"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2 rounded-xl border border-op-border bg-op-elevated px-3 py-2.5 text-left text-op-text"
                >
                  Sign In
                </Link>
              </nav>
            </div>
          </div>
        ) : null}
      </div>
    </MotionConfig>
  );
}
