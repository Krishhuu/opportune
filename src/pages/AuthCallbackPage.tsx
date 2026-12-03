import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Compass, Loader2, ShieldAlert } from 'lucide-react';
import { supabase } from '../lib/supabase.ts';
import { useAuth } from '../app/AuthContext.tsx';
import {
  extractCallbackError,
  processAuthCallback,
  type AuthCallbackOutcome,
} from '../lib/auth/authClient.ts';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [state, setState] = useState<{
    phase: 'processing' | 'success' | 'error';
    message: string;
  }>({
    phase: 'processing',
    message: 'Completing your Opportune sign-in...',
  });
  const callbackPromiseRef = useRef<Promise<AuthCallbackOutcome> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const explicitError = extractCallbackError(
      window.location.search,
      window.location.hash,
    );
    if (explicitError) {
      setState({
        phase: 'error',
        message: explicitError,
      });
      return () => {
        cancelled = true;
      };
    }

    if (authLoading) {
      return () => {
        cancelled = true;
      };
    }

    if (isAuthenticated) {
      setState({
        phase: 'success',
        message: 'Authentication complete! Redirecting to your workspace...',
      });
      navigate('/dashboard', { replace: true });
      return () => {
        cancelled = true;
      };
    }

    if (!callbackPromiseRef.current) {
      callbackPromiseRef.current = processAuthCallback(
        window.location.search,
        window.location.hash,
        supabase,
      );
    }

    void callbackPromiseRef.current.then((outcome) => {
      if (cancelled) return;
      if (outcome.status === 'authenticated') {
        setState({
          phase: 'success',
          message: 'Authentication complete! Redirecting to your workspace...',
        });
        navigate(outcome.redirectTo || '/dashboard', { replace: true });
      } else {
        setState({
          phase: 'error',
          message: outcome.errorMessage || 'Unable to complete authentication.',
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-op-bg px-4 text-op-text">
      <div className="w-full max-w-md rounded-3xl border border-op-border bg-op-surface p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-op-primary/15 text-op-primary">
          {state.phase === 'processing' ? (
            <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
          ) : state.phase === 'success' ? (
            <CheckCircle2 className="h-7 w-7 text-op-success" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-7 w-7 text-op-danger" aria-hidden="true" />
          )}
        </div>

        <h1 className="mt-4 text-xl font-bold text-op-text">
          {state.phase === 'processing'
            ? 'Completing Verification'
            : state.phase === 'success'
              ? 'Account Verified'
              : 'Verification Error'}
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-op-muted">
          {state.message}
        </p>

        {state.phase === 'error' ? (
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              to="/auth"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg hover:opacity-90"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Return to Sign In</span>
            </Link>
            <Link
              to="/"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-op-border bg-op-elevated px-5 text-sm font-medium text-op-text hover:border-op-primary/45"
            >
              Back to Home
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
