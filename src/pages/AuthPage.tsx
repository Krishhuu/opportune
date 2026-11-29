import { useState, useEffect, useRef } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MotionConfig, motion, useReducedMotion } from 'framer-motion';
import {
  Compass,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  FlaskConical,
  Loader2,
  Mail,
  Lock,
  HelpCircle,
} from 'lucide-react';
import { ThemeSwitcher } from '../components/navigation/ThemeSwitcher';
import { useTheme, type OpportuneTheme } from '../app/ThemeContext';
import { useOpportune } from '../app/OpportuneContext';

const THEME_PARTICLE_COLORS: Record<OpportuneTheme, [string, string, string]> = {
  dark: ['#C7F36B', '#55D6BE', '#818CF8'],
  light: ['#315EFB', '#24B8A6', '#FF826E'],
  warm: ['#C66B4E', '#89966B', '#E4AC50'],
};

function AmbientParticles({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = THEME_PARTICLE_COLORS[theme];
    let animId = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 28 }, (_, idx) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.4 + (idx % 3) * 0.9,
      vx: ((idx % 2 === 0 ? 1 : -1) * (0.15 + Math.random() * 0.25)),
      vy: -0.12 - Math.random() * 0.25,
      color: palette[idx % palette.length],
      alpha: 0.22 + (idx % 4) * 0.1,
    }));

    const drawFrame = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -10) p.y = canvas.height + 10;
          if (p.x < -10) p.x = canvas.width + 10;
          if (p.x > canvas.width + 10) p.x = -10;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!reducedMotion) {
        animId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      window.removeEventListener('resize', resize);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, [theme, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}

export function AuthPage({ initialMode }: { initialMode?: 'signin' | 'signup' }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { profile, updateProfile, showToast } = useOpportune();

  const mode = initialMode ?? (pathname === '/signup' || searchParams.get('mode') === 'signup' ? 'signup' : 'signin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const toggleMode = (nextMode: 'signin' | 'signup') => {
    setErrorMsg(null);
    setForgotNotice(false);
    navigate(nextMode === 'signup' ? '/auth?mode=signup' : '/auth');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid demo email address (e.g., student@example.com).');
      return;
    }
    if (password.trim().length < 6) {
      setErrorMsg('Please enter at least 6 characters for the demo preview.');
      return;
    }

    setSubmitting(true);

    // Non-sensitive session-only demo transition; password is never stored or transmitted.
    const handleLabel = trimmedEmail.split('@')[0]?.slice(0, 24) || 'Student';
    window.setTimeout(() => {
      setSubmitting(false);
      if (mode === 'signup') {
        updateProfile({
          ...profile,
          displayName: `${handleLabel} (Demo Student)`,
        });
        showToast('Entered demo account setup — complete your student profile.');
        navigate('/onboarding');
      } else {
        updateProfile({
          ...profile,
          displayName: `${handleLabel} (Demo Student)`,
        });
        showToast('Signed into the Phase 1 demo workspace.');
        navigate('/dashboard');
      }
    }, shouldReduceMotion ? 60 : 450);
  };

  const handleDirectDemo = () => {
    showToast('Entered workspace using the pre-filled demo student profile.');
    navigate(mode === 'signup' ? '/onboarding' : '/dashboard');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="relative flex min-h-screen flex-col overflow-hidden bg-op-bg text-op-text"
      >
        {/* Ambient particles */}
        <AmbientParticles reducedMotion={shouldReduceMotion} />

        {/* Subtle darkening cinematic backdrop & radial lighting */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.45 }}
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              'radial-gradient(circle at 50% 24%, var(--op-portal-glow-1), transparent 52%), radial-gradient(circle at 20% 80%, var(--op-portal-glow-2), transparent 48%), radial-gradient(circle at 82% 75%, var(--op-portal-glow-3), transparent 45%)',
          }}
        />
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.25 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5 }}
          className="pointer-events-none fixed inset-0 z-0 bg-black"
        />

        {/* Top bar */}
        <header className="relative z-20 mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-op-border bg-op-surface/85 px-3 py-2 text-xs font-medium text-op-text backdrop-blur-md transition-colors hover:bg-op-elevated sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <ThemeSwitcher compact />
        </header>

        {/* Centered Launcher Stage */}
        <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
          {/* Step 4 & 5: Centered Opportune Logo performing 360-degree spin + Luminous Portal behind */}
          <div className="relative mb-6 flex items-center justify-center">
            {/* Luminous portal halo */}
            <motion.div
              aria-hidden="true"
              initial={shouldReduceMotion ? { opacity: 0.9, scale: 1 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              className="absolute h-32 w-32 rounded-full blur-xl"
              style={{
                background:
                  'conic-gradient(from 0deg, var(--op-primary), var(--op-secondary), var(--op-accent), var(--op-primary))',
                opacity: 0.48,
              }}
            />
            <motion.div
              aria-hidden="true"
              initial={shouldReduceMotion ? { opacity: 0.7, scale: 1 } : { opacity: 0, scale: 0.75 }}
              animate={{ opacity: 0.85, scale: 1 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="absolute h-24 w-24 rounded-full border border-op-primary/50"
            />

            {/* 360-degree rotating Opportune emblem */}
            <motion.div
              initial={
                shouldReduceMotion
                  ? { opacity: 1, rotate: 0, scale: 1 }
                  : { opacity: 0, rotate: 0, scale: 0.7 }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 1, rotate: 0, scale: 1 }
                  : { opacity: 1, rotate: 360, scale: 1 }
              }
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 bg-gradient-to-br from-op-primary to-op-secondary text-op-primary-fg shadow-2xl"
            >
              <Compass className="h-8 w-8 stroke-[2.2]" aria-hidden="true" />
            </motion.div>
          </div>

          {/* Step 6: Polished glassmorphic game-launcher panel (never blocks interaction) */}
          <motion.section
            aria-labelledby="auth-heading"
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, delay: shouldReduceMotion ? 0 : 0.25, ease: 'easeOut' }}
            className="w-full max-w-md rounded-3xl border border-op-border bg-op-surface/95 p-6 shadow-2xl backdrop-blur-xl sm:p-8"
          >
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-op-warning/35 bg-op-warning/12 px-3 py-1 text-[11px] font-semibold text-op-warning">
                <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Demo Workspace Access · No Real Auth</span>
              </div>

              <h1
                id="auth-heading"
                className="mt-4 text-2xl font-bold tracking-tight text-op-text"
              >
                {mode === 'signin'
                  ? 'Welcome back to Opportune'
                  : 'Create your demo workspace'}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-op-muted sm:text-sm">
                {mode === 'signin'
                  ? 'Enter any demo email to preview the student launcher. Credentials are never stored.'
                  : 'Preview account creation before setting up your non-sensitive student profile.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-op-text"
                >
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-op-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="h-11 w-full rounded-xl border border-op-border bg-op-bg/90 pl-10 pr-3.5 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-op-text"
                  >
                    Demo passphrase
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotNotice((v) => !v)}
                    className="text-xs font-medium text-op-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-op-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      mode === 'signin' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters (demo only)"
                    className="h-11 w-full rounded-xl border border-op-border bg-op-bg/90 pl-10 pr-11 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-op-muted hover:text-op-text"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {forgotNotice ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-op-secondary/30 bg-op-secondary/10 p-3 text-xs text-op-muted"
                >
                  <HelpCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-op-secondary"
                    aria-hidden="true"
                  />
                  <span>
                    No real accounts or stored passwords exist in Phase 1. You can
                    enter any sample email and 6+ character phrase, or launch
                    directly with the demo student profile below.
                  </span>
                </div>
              ) : null}

              {errorMsg ? (
                <div
                  role="alert"
                  className="rounded-xl border border-op-danger/35 bg-op-danger/12 px-3.5 py-2.5 text-xs font-medium text-op-danger"
                >
                  {errorMsg}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>
                      {mode === 'signin'
                        ? 'Launching demo workspace...'
                        : 'Preparing onboarding...'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'signin' ? 'Sign In' : 'Create Account'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-4">
              <button
                type="button"
                onClick={handleDirectDemo}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-op-border bg-op-elevated px-4 text-xs font-semibold text-op-text transition-colors hover:border-op-primary/50"
              >
                <Sparkles className="h-3.5 w-3.5 text-op-primary" aria-hidden="true" />
                <span>
                  {mode === 'signin'
                    ? 'Quick Launch as Demo Student'
                    : 'Skip to Student Onboarding'}
                </span>
              </button>
            </div>

            <div className="mt-5 border-t border-op-border pt-4 text-center text-xs text-op-muted">
              {mode === 'signin' ? (
                <span>
                  New to Opportune?{' '}
                  <button
                    type="button"
                    onClick={() => toggleMode('signup')}
                    className="font-semibold text-op-primary hover:underline"
                  >
                    Create Account
                  </button>
                </span>
              ) : (
                <span>
                  Already exploring the demo?{' '}
                  <button
                    type="button"
                    onClick={() => toggleMode('signin')}
                    className="font-semibold text-op-primary hover:underline"
                  >
                    Sign In
                  </button>
                </span>
              )}
            </div>
          </motion.section>
        </main>
      </div>
    </MotionConfig>
  );
}
