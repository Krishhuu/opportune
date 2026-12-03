import { useState, useRef, useCallback, useEffect, lazy, Suspense } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from 'framer-motion';
import {
  Compass,
  GraduationCap,
  Briefcase,
  Code2,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  FlaskConical,
} from 'lucide-react';
import { useTheme, type ResolvedOpportuneTheme } from '../../app/ThemeContext';

const PortalCanvas3D = lazy(() => import('./PortalCanvas3D'));

const THEME_PORTAL_PALETTE: Record<
  ResolvedOpportuneTheme,
  {
    primary: string;
    secondary: string;
    accent: string;
    rimBorder: string;
    nodeBg: string;
  }
> = {
  dark: {
    primary: '#C7F36B',
    secondary: '#55D6BE',
    accent: '#818CF8',
    rimBorder: 'rgba(199, 243, 107, 0.45)',
    nodeBg: 'rgba(28, 36, 56, 0.86)',
  },
  light: {
    primary: '#315EFB',
    secondary: '#24B8A6',
    accent: '#FF826E',
    rimBorder: 'rgba(49, 94, 251, 0.5)',
    nodeBg: 'rgba(24, 36, 59, 0.86)',
  },
  warm: {
    primary: '#C66B4E',
    secondary: '#89966B',
    accent: '#E4AC50',
    rimBorder: 'rgba(228, 172, 80, 0.5)',
    nodeBg: 'rgba(38, 32, 27, 0.88)',
  },
  aurora: {
    primary: '#9B91C8',
    secondary: '#72B7AE',
    accent: '#91B6C9',
    rimBorder: 'rgba(155, 145, 200, 0.38)',
    nodeBg: 'rgba(24, 35, 45, 0.9)',
  },
  custom: {
    primary: '#9B91C8',
    secondary: '#72B7AE',
    accent: '#91B6C9',
    rimBorder: 'rgba(155, 145, 200, 0.38)',
    nodeBg: 'rgba(24, 35, 45, 0.9)',
  },
};

export function OpportunityPortal3D() {
  const stageRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { resolvedTheme } = useTheme();
  const palette = THEME_PORTAL_PALETTE[resolvedTheme];

  const [webglSupported, setWebglSupported] = useState(true);
  const [isSmOrLarger, setIsSmOrLarger] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 640px)').matches
      : true
  );
  const [mouseNorm, setMouseNorm] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => setIsSmOrLarger(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springConfig = { stiffness: 110, damping: 20, mass: 0.6 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const nodeNearX = useTransform(smoothX, [-1, 1], [-12, 12]);
  const nodeNearY = useTransform(smoothY, [-1, 1], [-10, 10]);
  const nodeMidX = useTransform(smoothX, [-1, 1], [10, -10]);
  const nodeMidY = useTransform(smoothY, [-1, 1], [8, -8]);

  const handleWebGLUnsupported = useCallback(() => {
    setWebglSupported(false);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouseX.set(nx);
    mouseY.set(ny);
    setMouseNorm({ x: nx, y: ny });
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    setMouseNorm({ x: 0, y: 0 });
  };

  return (
    <div
      ref={stageRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label="Custom animated 3D Opportunity Portal connecting a student profile to demo opportunities"
      className="relative mx-auto w-full max-w-[600px] select-none overflow-hidden rounded-[2rem] border p-4 shadow-2xl sm:h-[540px] sm:p-6"
      style={{
        perspective: '1200px',
        backgroundColor: 'var(--op-hero-surface)',
        borderColor: 'var(--op-hero-border)',
      }}
    >
      {/* Volumetric theme-adaptive lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 h-72 w-72 rounded-full blur-[90px] transition-colors duration-500"
        style={{ backgroundColor: 'var(--op-portal-glow-1)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-12 h-72 w-72 rounded-full blur-[95px] transition-colors duration-500"
        style={{ backgroundColor: 'var(--op-portal-glow-2)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[80px] transition-colors duration-500"
        style={{ backgroundColor: 'var(--op-portal-glow-3)' }}
      />

      {/* Precision architectural grid lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Corner calibration markers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-5 top-5 z-20 hidden items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] sm:flex"
        style={{ color: 'var(--op-hero-muted)' }}
      >
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: palette.primary }}
        />
        <span>Portal · {resolvedTheme.toUpperCase()}</span>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-5 top-5 z-20 hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium sm:flex"
        style={{
          borderColor: 'var(--op-hero-border)',
          color: 'var(--op-hero-muted)',
        }}
      >
        <FlaskConical className="h-3 w-3" style={{ color: palette.accent }} />
        <span>{webglSupported && !shouldReduceMotion ? '3D WebGL · Demo' : 'Demo Nodes'}</span>
      </div>

      {/* Desktop & Tablet Stage: Three.js WebGL Portal + CSS Fallback */}
      <div className="relative hidden h-full w-full sm:block">
        {webglSupported && !shouldReduceMotion && isSmOrLarger ? (
          <Suspense fallback={null}>
            <PortalCanvas3D
              theme={resolvedTheme}
              mouseNorm={mouseNorm}
              onWebGLUnsupported={handleWebGLUnsupported}
            />
          </Suspense>
        ) : (
          /* Lightweight Static/Reduced-Motion CSS Fallback Portal */
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="relative flex h-64 w-64 items-center justify-center">
              <div
                className="absolute inset-0 rounded-[2.5rem] border border-white/20"
                style={{
                  boxShadow: `0 0 40px -12px ${palette.rimBorder}`,
                  transform: 'rotateX(58deg) rotateZ(22deg)',
                }}
              />
              <div
                className="absolute inset-6 rounded-full border-2 border-dashed opacity-60"
                style={{ borderColor: palette.secondary }}
              />
              <div
                className="relative flex h-28 w-28 flex-col items-center justify-center rounded-full border backdrop-blur-xl"
                style={{
                  borderColor: palette.rimBorder,
                  background: `radial-gradient(circle at 30% 30%, rgba(255,255,255,0.2), rgba(10,14,24,0.85))`,
                  boxShadow: `0 0 48px -8px ${palette.primary}`,
                }}
              >
                <Compass
                  className="h-8 w-8"
                  style={{ color: palette.primary }}
                  aria-hidden="true"
                />
                <span
                  className="mt-1.5 text-[9px] font-bold uppercase tracking-[0.22em]"
                  style={{ color: 'var(--op-hero-text)' }}
                >
                  Portal
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Small animated SVG connecting lines framing the central 3D portal */}
        <svg
          aria-hidden="true"
          viewBox="0 0 560 500"
          className="pointer-events-none absolute inset-0 h-full w-full"
          fill="none"
        >
          <path
            d="M 195 165 L 145 128"
            stroke={palette.primary}
            strokeOpacity="0.45"
            strokeWidth="1.25"
            strokeDasharray="3 4"
          />
          <path
            d="M 365 165 L 415 128"
            stroke={palette.secondary}
            strokeOpacity="0.45"
            strokeWidth="1.25"
            strokeDasharray="3 4"
          />
          <path
            d="M 195 335 L 145 372"
            stroke={palette.accent}
            strokeOpacity="0.45"
            strokeWidth="1.25"
            strokeDasharray="3 4"
          />
          <path
            d="M 365 335 L 415 372"
            stroke={palette.primary}
            strokeOpacity="0.45"
            strokeWidth="1.25"
            strokeDasharray="3 4"
          />
        </svg>

        {/* Floating Node 1: Scholarship */}
        <motion.div
          style={
            shouldReduceMotion
              ? { backgroundColor: palette.nodeBg, borderColor: 'var(--op-hero-border)' }
              : {
                  x: nodeNearX,
                  y: nodeNearY,
                  backgroundColor: palette.nodeBg,
                  borderColor: 'var(--op-hero-border)',
                }
          }
          animate={shouldReduceMotion ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-3 top-12 z-10 w-[198px] rounded-2xl border p-3 shadow-xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between text-[11px]">
            <span
              className="inline-flex items-center gap-1.5 font-semibold"
              style={{ color: palette.primary }}
            >
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              Scholarship
            </span>
            <span style={{ color: 'var(--op-hero-muted)' }}>Demo</span>
          </div>
          <p
            className="mt-1.5 text-xs font-semibold"
            style={{ color: 'var(--op-hero-text)' }}
          >
            MeritBridge STEM Grant
          </p>
          <div className="mt-2 flex items-center gap-2 text-[10px]">
            <span
              className="inline-flex items-center gap-1"
              style={{ color: palette.secondary }}
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              UG Stage
            </span>
            <span
              className="inline-flex items-center gap-1"
              style={{ color: palette.accent }}
            >
              <HelpCircle className="h-3 w-3" aria-hidden="true" />
              Confirm
            </span>
          </div>
        </motion.div>

        {/* Floating Node 2: Internship */}
        <motion.div
          style={
            shouldReduceMotion
              ? { backgroundColor: palette.nodeBg, borderColor: 'var(--op-hero-border)' }
              : {
                  x: nodeMidX,
                  y: nodeMidY,
                  backgroundColor: palette.nodeBg,
                  borderColor: 'var(--op-hero-border)',
                }
          }
          animate={shouldReduceMotion ? undefined : { y: [0, 6, 0] }}
          transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
          className="absolute right-3 top-12 z-10 w-[198px] rounded-2xl border p-3 shadow-xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between text-[11px]">
            <span
              className="inline-flex items-center gap-1.5 font-semibold"
              style={{ color: palette.secondary }}
            >
              <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
              Internship
            </span>
            <span style={{ color: 'var(--op-hero-muted)' }}>Demo</span>
          </div>
          <p
            className="mt-1.5 text-xs font-semibold"
            style={{ color: 'var(--op-hero-text)' }}
          >
            Frontend &amp; Accessibility
          </p>
          <p className="mt-2 text-[10px]" style={{ color: 'var(--op-hero-muted)' }}>
            Readiness:{' '}
            <span className="font-semibold" style={{ color: palette.primary }}>
              JS + Git basics
            </span>
          </p>
        </motion.div>

        {/* Floating Node 3: Deterministic Eligibility */}
        <motion.div
          style={
            shouldReduceMotion
              ? { backgroundColor: palette.nodeBg, borderColor: 'var(--op-hero-border)' }
              : {
                  x: nodeMidX,
                  y: nodeMidY,
                  backgroundColor: palette.nodeBg,
                  borderColor: 'var(--op-hero-border)',
                }
          }
          animate={shouldReduceMotion ? undefined : { y: [0, -4, 0] }}
          transition={{ duration: 6.1, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
          className="absolute bottom-5 left-3 z-10 w-[198px] rounded-2xl border p-3 shadow-xl backdrop-blur-md"
        >
          <div
            className="flex items-center gap-1.5 text-[11px] font-semibold"
            style={{ color: palette.accent }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Explainable Criteria</span>
          </div>
          <p
            className="mt-1.5 text-[10px] leading-relaxed"
            style={{ color: 'var(--op-hero-muted)' }}
          >
            Matched, Not matched, or Unknown — never guesses.
          </p>
        </motion.div>

        {/* Floating Node 4: Hackathon */}
        <motion.div
          style={
            shouldReduceMotion
              ? { backgroundColor: palette.nodeBg, borderColor: 'var(--op-hero-border)' }
              : {
                  x: nodeNearX,
                  y: nodeNearY,
                  backgroundColor: palette.nodeBg,
                  borderColor: 'var(--op-hero-border)',
                }
          }
          animate={shouldReduceMotion ? undefined : { y: [0, 5, 0] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
          className="absolute bottom-5 right-3 z-10 w-[198px] rounded-2xl border p-3 shadow-xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between text-[11px]">
            <span
              className="inline-flex items-center gap-1.5 font-semibold"
              style={{ color: palette.primary }}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              Hackathon
            </span>
            <span style={{ color: 'var(--op-hero-muted)' }}>10 Jan 2027</span>
          </div>
          <p
            className="mt-1.5 text-xs font-semibold"
            style={{ color: 'var(--op-hero-text)' }}
          >
            BharatBuild Challenge
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/35">
            <div
              className="h-full w-3/5 rounded-full transition-colors duration-300"
              style={{
                background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary})`,
              }}
            />
          </div>
        </motion.div>
      </div>

      {/* Mobile Lightweight Fallback Stack (< sm) */}
      <div className="relative space-y-3 sm:hidden">
        <div
          className="flex items-center justify-between rounded-2xl border p-3.5"
          style={{
            backgroundColor: palette.nodeBg,
            borderColor: palette.rimBorder,
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border"
              style={{
                borderColor: palette.rimBorder,
                boxShadow: `0 0 24px -4px ${palette.primary}`,
              }}
            >
              <Compass
                className="h-5 w-5"
                style={{ color: palette.primary }}
                aria-hidden="true"
              />
            </span>
            <div>
              <p
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--op-hero-text)' }}
              >
                Opportunity Portal
              </p>
              <p className="text-[11px]" style={{ color: 'var(--op-hero-muted)' }}>
                1 profile connected to 8 pathways
              </p>
            </div>
          </div>
          <span
            className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
            style={{ borderColor: 'var(--op-hero-border)', color: palette.accent }}
          >
            Demo
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: palette.nodeBg, borderColor: 'var(--op-hero-border)' }}
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold" style={{ color: palette.primary }}>
                Scholarship · Demo
              </span>
              <span style={{ color: palette.secondary }}>UG Stage Matched</span>
            </div>
            <p
              className="mt-1 text-xs font-semibold"
              style={{ color: 'var(--op-hero-text)' }}
            >
              MeritBridge STEM Grant (Demo)
            </p>
          </div>

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: palette.nodeBg, borderColor: 'var(--op-hero-border)' }}
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold" style={{ color: palette.secondary }}>
                Internship · Demo
              </span>
              <span style={{ color: 'var(--op-hero-muted)' }}>Readiness: JS + Git</span>
            </div>
            <p
              className="mt-1 text-xs font-semibold"
              style={{ color: 'var(--op-hero-text)' }}
            >
              Frontend &amp; Accessibility Intern (Demo)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
