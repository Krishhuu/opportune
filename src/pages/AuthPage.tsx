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
  ShieldCheck,
  MailCheck,
  LogOut,
} from 'lucide-react';
import { ThemeSwitcher } from '../components/navigation/ThemeSwitcher';
import { useTheme, type ResolvedOpportuneTheme } from '../app/ThemeContext';
import { useOpportune } from '../app/OpportuneContext';
import { useAuth } from '../app/AuthContext';

const THEME_PARTICLE_COLORS: Record<ResolvedOpportuneTheme, [string, string, string]> = {
  dark: ['#C7F36B', '#55D6BE', '#818CF8'],
  light: ['#315EFB', '#24B8A6', '#FF826E'],
  warm: ['#C66B4E', '#89966B', '#E4AC50'],
  aurora: ['#9B91C8', '#72B7AE', '#91B6C9'],
  custom: ['#9B91C8', '#72B7AE', '#91B6C9'],
};

function AmbientParticles({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = THEME_PARTICLE_COLORS[resolvedTheme];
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
  }, [resolvedTheme, reducedMotion]);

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
  const { showToast } = useOpportune();
  const {
    user,
    loading: authLoading,
    isAuthenticated,
    isConfigured,
    signIn,
    signInWithGoogle,
    signUp,
    signOut,
    enterDemoMode,
  } = useAuth();

  const mode = initialMode ?? (pathname === '/signup' || searchParams.get('mode') === 'signup' ? 'signup' : 'signin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);

  const toggleMode = (nextMode: 'signin' | 'signup') => {
    setErrorMsg(null);
    setForgotNotice(false);
    setVerificationPendingEmail(null);
    navigate(nextMode === 'signup' ? '/auth?mode=signup' : '/auth');
  };

  const handleGoogleAuth = async () => {
    if (submitting || googleSubmitting) return;
    setErrorMsg(null);
    setGoogleSubmitting(true);
    const redirectUrl = `${window.location.origin}/auth/callback`;
    const result = await signInWithGoogle(redirectUrl);
    if (!result.ok) {
      setErrorMsg(result.errorMessage ?? 'Unable to start Google sign-in.');
      setGoogleSubmitting(false);
      return;
    }
    // If the browser does not immediately unload (e.g. popup/test mock), release spinner safely
    if (!result.url) {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address (e.g., student@example.com).');
      return;
    }
    if (password.trim().length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const redirectUrl = `${window.location.origin}/auth/callback`;
        const result = await signUp(trimmedEmail, password, redirectUrl);
        if (!result.ok) {
          setErrorMsg(result.errorMessage ?? 'Unable to create account.');
          return;
        }
        if (result.needsEmailVerification) {
          setVerificationPendingEmail(trimmedEmail);
          showToast('Verification email sent. Check your inbox to confirm.');
          return;
        }
        if (result.session) {
          showToast('Account created! Welcome to Opportune.');
          navigate('/onboarding');
        }
      } else {
        const result = await signIn(trimmedEmail, password);
        if (!result.ok) {
          setErrorMsg(result.errorMessage ?? 'Unable to sign in.');
          return;
        }
        showToast('Signed into your Opportune account.');
        navigate('/dashboard');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectDemo = () => {
    if (isAuthenticated) {
      showToast('Sign out of your Supabase account first to preview Demo Mode.');
      return;
    }
    enterDemoMode();
    showToast('Entered workspace using the pre-filled demo student profile.');
    navigate(mode === 'signup' ? '/onboarding' : '/dashboard');
  };

  const handleSignOut = async () => {
    await signOut();
    setVerificationPendingEmail(null);
    setErrorMsg(null);
    showToast('Signed out of your account.');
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
              {isConfigured ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-op-success/35 bg-op-success/12 px-3 py-1 text-[11px] font-semibold text-op-success">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Supabase Account Auth</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-op-warning/35 bg-op-warning/12 px-3 py-1 text-[11px] font-semibold text-op-warning">
                  <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Demo Mode Only (Supabase Not Configured)</span>
                </div>
              )}

              <h1
                id="auth-heading"
                className="mt-4 text-2xl font-bold tracking-tight text-op-text"
              >
                {isAuthenticated
                  ? 'Account Active'
                  : verificationPendingEmail
                    ? 'Confirm your email'
                    : mode === 'signin'
                      ? 'Welcome back to Opportune'
                      : 'Create your Opportune account'}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-op-muted sm:text-sm">
                {isAuthenticated
                  ? `Signed in as ${user?.email ?? 'authenticated student'}.`
                  : verificationPendingEmail
                    ? `We sent a verification link to ${verificationPendingEmail}.`
                    : mode === 'signin'
                      ? 'Sign in with your verified email and password, or explore Demo Mode below.'
                      : 'Register with email and password. Email confirmation is required before signing in.'}
              </p>
            </div>

            {authLoading ? (
              <div className="mt-6 flex items-center justify-center gap-2 py-8 text-xs text-op-muted">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Checking authentication session...</span>
              </div>
            ) : isAuthenticated ? (
              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg shadow-md transition-opacity hover:opacity-90"
                >
                  <span>Continue to Dashboard</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-op-border bg-op-elevated px-4 text-xs font-semibold text-op-text hover:border-op-danger/50 hover:text-op-danger"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : verificationPendingEmail ? (
              <div className="mt-6 space-y-4">
                <div
                  role="status"
                  className="rounded-2xl border border-op-success/35 bg-op-success/10 p-4 text-xs leading-relaxed text-op-text"
                >
                  <div className="flex items-center gap-2 font-semibold text-op-success">
                    <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Email Verification Required</span>
                  </div>
                  <p className="mt-1.5 text-op-muted">
                    Open the confirmation email sent to{' '}
                    <strong className="text-op-text">{verificationPendingEmail}</strong>{' '}
                    and click the link to verify your account. Once verified, you
                    can sign in.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleMode('signin')}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg hover:opacity-90"
                >
                  <span>Go to Sign In</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <>
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={handleGoogleAuth}
                    disabled={submitting || googleSubmitting || !isConfigured}
                    aria-label="Continue with Google"
                    aria-busy={googleSubmitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-op-border bg-op-elevated px-4 text-sm font-semibold text-op-text shadow-xs transition-colors hover:border-op-primary/50 hover:bg-op-elevated/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-op-primary disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {googleSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin text-op-primary" aria-hidden="true" />
                    ) : (
                      <svg
                        className="h-4 w-4 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                    )}
                    <span>
                      {googleSubmitting ? 'Redirecting to Google...' : 'Continue with Google'}
                    </span>
                  </button>

                  <div className="my-4 flex items-center gap-3" aria-hidden="true">
                    <div className="h-px flex-1 bg-op-border" />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-op-muted">
                      or
                    </span>
                    <div className="h-px flex-1 bg-op-border" />
                  </div>
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
                    Password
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
                    placeholder="At least 6 characters"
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
                    Verify your email via the link sent at signup, or use Quick
                    Launch as Demo Student below to preview without an account.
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
                disabled={submitting || googleSubmitting}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>
                      {mode === 'signin'
                        ? 'Signing in...'
                        : 'Creating account...'}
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
                  Already have an account?{' '}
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
            </>
            )}
          </motion.section>
        </main>
      </div>
    </MotionConfig>
  );
}
