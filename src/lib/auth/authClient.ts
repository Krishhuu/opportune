import type { Session, SupabaseClient, User } from '@supabase/supabase-js';

export interface AuthActionResult {
  ok: boolean;
  session?: Session | null;
  user?: User | null;
  errorMessage?: string;
}

export interface SignUpResult extends AuthActionResult {
  needsEmailVerification: boolean;
  user: User | null;
  session: Session | null;
}

export type AuthMode = 'authenticated' | 'demo' | 'guest';

export interface AuthCallbackOutcome {
  status: 'authenticated' | 'error';
  redirectTo?: string;
  errorMessage?: string;
}

export interface OAuthSignInResult {
  ok: boolean;
  url?: string | null;
  errorMessage?: string;
}

export function formatSupabaseAuthError(error: unknown): string {
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : typeof error === 'string'
        ? error
        : 'Authentication request failed.';

  const lower = message.toLowerCase();
  if (
    lower.includes('access_denied') ||
    lower.includes('user_cancelled') ||
    lower.includes('user denied') ||
    lower.includes('cancelled') ||
    lower.includes('canceled')
  ) {
    return 'Google sign-in was cancelled. You can try again or sign in with email and password.';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Google sign-in is not enabled in Supabase Auth yet. Please configure the Google provider in the Supabase Dashboard.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox for the confirmation link.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('password should be at least') || lower.includes('weak password')) {
    return 'Password is too weak. Use at least 6 characters (longer passphrases are recommended).';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Unable to reach Supabase authentication. Check your internet connection and try again.';
  }
  return message;
}

export async function restoreAuthSession(
  client: SupabaseClient | null,
): Promise<{ session: Session | null; user: User | null }> {
  if (!client) return { session: null, user: null };
  try {
    const { data } = await client.auth.getSession();
    const session = data?.session ?? null;
    return { session, user: session?.user ?? null };
  } catch {
    return { session: null, user: null };
  }
}

export async function executeSignIn(
  client: SupabaseClient | null,
  email: string,
  password: string,
): Promise<AuthActionResult> {
  if (!client) {
    return {
      ok: false,
      errorMessage: 'Supabase authentication is not configured in this environment.',
    };
  }
  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { ok: false, errorMessage: formatSupabaseAuthError(error) };
    }
    if (!data.session || !data.user) {
      return {
        ok: false,
        errorMessage: 'Sign-in did not return an active session. Please verify your email.',
      };
    }
    return { ok: true, session: data.session, user: data.user };
  } catch (err) {
    return { ok: false, errorMessage: formatSupabaseAuthError(err) };
  }
}

export async function executeSignUp(
  client: SupabaseClient | null,
  email: string,
  password: string,
  emailRedirectTo?: string,
): Promise<SignUpResult> {
  if (!client) {
    return {
      ok: false,
      needsEmailVerification: false,
      user: null,
      session: null,
      errorMessage: 'Supabase authentication is not configured in this environment.',
    };
  }
  try {
    const redirectUrl =
      emailRedirectTo ??
      (typeof window !== 'undefined'
        ? `${window.location.origin}/auth/callback`
        : undefined);

    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: redirectUrl ? { emailRedirectTo: redirectUrl } : undefined,
    });

    if (error) {
      return {
        ok: false,
        needsEmailVerification: false,
        user: null,
        session: null,
        errorMessage: formatSupabaseAuthError(error),
      };
    }

    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return {
        ok: false,
        needsEmailVerification: false,
        user: null,
        session: null,
        errorMessage:
          'An account with this email already exists. Try signing in or check your inbox.',
      };
    }

    const nextSession = data.session ?? null;
    const nextUser = data.user ?? null;
    return {
      ok: true,
      needsEmailVerification: Boolean(nextUser && !nextSession),
      user: nextUser,
      session: nextSession,
    };
  } catch (err) {
    return {
      ok: false,
      needsEmailVerification: false,
      user: null,
      session: null,
      errorMessage: formatSupabaseAuthError(err),
    };
  }
}

export async function executeGoogleSignIn(
  client: SupabaseClient | null,
  redirectTo?: string,
): Promise<OAuthSignInResult> {
  if (!client) {
    return {
      ok: false,
      errorMessage: 'Supabase authentication is not configured in this environment.',
    };
  }
  try {
    const callbackUrl =
      redirectTo ??
      (typeof window !== 'undefined'
        ? `${window.location.origin}/auth/callback`
        : undefined);

    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: callbackUrl ? { redirectTo: callbackUrl } : undefined,
    });
    if (error) {
      return { ok: false, errorMessage: formatSupabaseAuthError(error) };
    }
    return { ok: true, url: data?.url ?? null };
  } catch (err) {
    return { ok: false, errorMessage: formatSupabaseAuthError(err) };
  }
}

export async function executeSignOut(client: SupabaseClient | null): Promise<void> {
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Clear local auth UI state even if network sign-out fails
  }
}

export function resolveAuthMode(
  session: Session | null,
  user: User | null,
  demoActive: boolean,
): AuthMode {
  if (session && user) return 'authenticated';
  return demoActive ? 'demo' : 'guest';
}

export function extractCallbackError(search: string, hash: string): string | null {
  const searchParams = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);

  const errorParam =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error');

  return errorParam ? formatSupabaseAuthError(errorParam) : null;
}

export async function processAuthCallback(
  search: string,
  hash: string,
  client: SupabaseClient | null,
): Promise<AuthCallbackOutcome> {
  if (!client) {
    return {
      status: 'error',
      errorMessage: 'Supabase authentication is not configured in this environment.',
    };
  }

  const explicitError = extractCallbackError(search, hash);
  if (explicitError) {
    return {
      status: 'error',
      errorMessage: explicitError,
    };
  }

  const searchParams = new URLSearchParams(search);
  const code = searchParams.get('code');
  if (code) {
    try {
      const { data, error } = await client.auth.exchangeCodeForSession(code);
      if (error || !data.session) {
        return {
          status: 'error',
          errorMessage: error
            ? formatSupabaseAuthError(error)
            : 'Email verification link could not be exchanged for an active session.',
        };
      }
      return {
        status: 'authenticated',
        redirectTo: '/dashboard',
      };
    } catch (err) {
      return {
        status: 'error',
        errorMessage: formatSupabaseAuthError(err),
      };
    }
  }

  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      return { status: 'error', errorMessage: formatSupabaseAuthError(error) };
    }
    if (data.session) {
      return { status: 'authenticated', redirectTo: '/dashboard' };
    }
  } catch (err) {
    return { status: 'error', errorMessage: formatSupabaseAuthError(err) };
  }

  return {
    status: 'error',
    errorMessage:
      'No verification code or active session was found. Please sign in or request a new verification email.',
  };
}
