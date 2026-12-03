import test from 'node:test';
import assert from 'node:assert/strict';
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import {
  executeGoogleSignIn,
  executeSignIn,
  executeSignOut,
  executeSignUp,
  extractCallbackError,
  processAuthCallback,
  resolveAuthMode,
  restoreAuthSession,
  type AuthCallbackOutcome,
} from '../src/lib/auth/authClient.ts';

function makeFakeUser(email = 'student@example.com'): User {
  return {
    id: 'user-uuid-1',
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-12-01T00:00:00Z',
  } as User;
}

function makeFakeSession(user = makeFakeUser()): Session {
  return {
    access_token: 'access-token-mock',
    refresh_token: 'refresh-token-mock',
    expires_in: 3600,
    token_type: 'bearer',
    user,
  } as Session;
}

test('resolveAuthMode initializes safely when session is null and keeps demo isolated from real auth', () => {
  assert.equal(resolveAuthMode(null, null, false), 'guest');
  assert.equal(resolveAuthMode(null, null, true), 'demo');
});

test('restoreAuthSession restores an active Supabase session and handles missing/failing client', async () => {
  const session = makeFakeSession();
  const mockClient = {
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
    },
  } as unknown as SupabaseClient;

  const restored = await restoreAuthSession(mockClient);
  assert.equal(restored.session?.access_token, 'access-token-mock');
  assert.equal(restored.user?.email, 'student@example.com');

  const nullRestored = await restoreAuthSession(null);
  assert.equal(nullRestored.session, null);
  assert.equal(nullRestored.user, null);
});

test('executeSignUp passes emailRedirectTo and detects email verification pending state', async () => {
  let capturedOptions: unknown;
  const user = makeFakeUser('new@example.com');
  const mockClient = {
    auth: {
      signUp: async (args: { email: string; password: string; options?: unknown }) => {
        capturedOptions = args.options;
        return {
          data: { user: { ...user, identities: [{ id: 'id-1' }] }, session: null },
          error: null,
        };
      },
    },
  } as unknown as SupabaseClient;

  const res = await executeSignUp(
    mockClient,
    'new@example.com',
    'StrongPass123',
    'http://localhost:5173/auth/callback',
  );
  assert.equal(res.ok, true);
  assert.equal(res.needsEmailVerification, true);
  assert.equal(res.session, null);
  assert.deepEqual(capturedOptions, {
    emailRedirectTo: 'http://localhost:5173/auth/callback',
  });
});

test('executeSignUp handles duplicate email, weak password, and network errors', async () => {
  const dupClient = {
    auth: {
      signUp: async () => ({
        data: { user: { ...makeFakeUser(), identities: [] }, session: null },
        error: null,
      }),
    },
  } as unknown as SupabaseClient;
  const dup = await executeSignUp(dupClient, 'dup@example.com', 'StrongPass123');
  assert.equal(dup.ok, false);
  assert.match(dup.errorMessage ?? '', /already exists/i);

  const weakClient = {
    auth: {
      signUp: async () => ({
        data: { user: null, session: null },
        error: { message: 'Password should be at least 6 characters' },
      }),
    },
  } as unknown as SupabaseClient;
  const weak = await executeSignUp(weakClient, 'a@b.com', '123');
  assert.equal(weak.ok, false);
  assert.match(weak.errorMessage ?? '', /at least 6 characters/i);

  const netClient = {
    auth: {
      signUp: async () => {
        throw new TypeError('Failed to fetch');
      },
    },
  } as unknown as SupabaseClient;
  const net = await executeSignUp(netClient, 'a@b.com', '123456');
  assert.equal(net.ok, false);
  assert.match(net.errorMessage ?? '', /internet connection/i);
});

test('executeSignIn handles success, invalid credentials, and unverified email', async () => {
  const session = makeFakeSession();
  const okClient = {
    auth: {
      signInWithPassword: async () => ({
        data: { session, user: session.user },
        error: null,
      }),
    },
  } as unknown as SupabaseClient;
  const ok = await executeSignIn(okClient, 'student@example.com', 'secret123');
  assert.equal(ok.ok, true);
  assert.equal(ok.session?.access_token, 'access-token-mock');

  const badCredsClient = {
    auth: {
      signInWithPassword: async () => ({
        data: { session: null, user: null },
        error: { message: 'Invalid login credentials' },
      }),
    },
  } as unknown as SupabaseClient;
  const bad = await executeSignIn(badCredsClient, 'student@example.com', 'wrong');
  assert.equal(bad.ok, false);
  assert.match(bad.errorMessage ?? '', /Invalid email or password/i);

  const unverifiedClient = {
    auth: {
      signInWithPassword: async () => ({
        data: { session: null, user: null },
        error: { message: 'Email not confirmed' },
      }),
    },
  } as unknown as SupabaseClient;
  const unverified = await executeSignIn(unverifiedClient, 'student@example.com', 'secret123');
  assert.equal(unverified.ok, false);
  assert.match(unverified.errorMessage ?? '', /verify your email/i);
});

test('executeSignOut calls supabase.auth.signOut and never throws on network failure', async () => {
  let called = false;
  const okClient = {
    auth: {
      signOut: async () => {
        called = true;
        return { error: null };
      },
    },
  } as unknown as SupabaseClient;
  await executeSignOut(okClient);
  assert.equal(called, true);

  const failingClient = {
    auth: {
      signOut: async () => {
        throw new Error('Network down');
      },
    },
  } as unknown as SupabaseClient;
  await assert.doesNotReject(() => executeSignOut(failingClient));
});

test('processAuthCallback exchanges PKCE code and handles URL/exchange errors cleanly', async () => {
  const session = makeFakeSession();
  const okClient = {
    auth: {
      exchangeCodeForSession: async (code: string) => {
        assert.equal(code, 'pkce-code-123');
        return { data: { session, user: session.user }, error: null };
      },
    },
  } as unknown as SupabaseClient;

  const success = await processAuthCallback('?code=pkce-code-123', '', okClient);
  assert.equal(success.status, 'authenticated');
  assert.equal(success.redirectTo, '/dashboard');

  const urlErr = await processAuthCallback(
    '?error=access_denied&error_description=Email+link+expired',
    '',
    okClient,
  );
  assert.equal(urlErr.status, 'error');
  assert.match(urlErr.errorMessage ?? '', /Email link expired/);

  const badCodeClient = {
    auth: {
      exchangeCodeForSession: async () => ({
        data: { session: null, user: null },
        error: { message: 'Invalid flow state' },
      }),
    },
  } as unknown as SupabaseClient;
  const badCode = await processAuthCallback('?code=expired', '', badCodeClient);
  assert.equal(badCode.status, 'error');
  assert.match(badCode.errorMessage ?? '', /Invalid flow state/);
});

test('resolveAuthMode keeps authenticated sessions strictly separate from demo mode', () => {
  const session = makeFakeSession();
  assert.equal(resolveAuthMode(session, session.user, true), 'authenticated');
  assert.equal(resolveAuthMode(null, null, true), 'demo');
  assert.equal(resolveAuthMode(null, null, false), 'guest');
});

test('executeGoogleSignIn invokes signInWithOAuth with provider google and redirectTo', async () => {
  let capturedArgs: unknown;
  const okClient = {
    auth: {
      signInWithOAuth: async (args: unknown) => {
        capturedArgs = args;
        return {
          data: { provider: 'google', url: 'https://accounts.google.com/o/oauth2/v2/auth' },
          error: null,
        };
      },
    },
  } as unknown as SupabaseClient;

  const res = await executeGoogleSignIn(okClient, 'http://127.0.0.1:5173/auth/callback');
  assert.equal(res.ok, true);
  assert.equal(res.url, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.deepEqual(capturedArgs, {
    provider: 'google',
    options: { redirectTo: 'http://127.0.0.1:5173/auth/callback' },
  });

  const unconfigured = await executeGoogleSignIn(null);
  assert.equal(unconfigured.ok, false);
  assert.match(unconfigured.errorMessage ?? '', /not configured/i);

  const disabledClient = {
    auth: {
      signInWithOAuth: async () => ({
        data: { provider: 'google', url: null },
        error: { message: 'Unsupported provider: provider is not enabled' },
      }),
    },
  } as unknown as SupabaseClient;
  const disabled = await executeGoogleSignIn(disabledClient);
  assert.equal(disabled.ok, false);
  assert.match(disabled.errorMessage ?? '', /not enabled/i);

  const netClient = {
    auth: {
      signInWithOAuth: async () => {
        throw new TypeError('Failed to fetch');
      },
    },
  } as unknown as SupabaseClient;
  const netErr = await executeGoogleSignIn(netClient);
  assert.equal(netErr.ok, false);
  assert.match(netErr.errorMessage ?? '', /internet connection/i);
});

test('processAuthCallback handles Google OAuth cancellation, PKCE exchange, and session restoration', async () => {
  const googleUser = {
    ...makeFakeUser('google.student@gmail.com'),
    app_metadata: { provider: 'google', providers: ['google'] },
  } as User;
  const googleSession = makeFakeSession(googleUser);

  const cancelClient = {
    auth: {
      exchangeCodeForSession: async () => {
        throw new Error('Should not exchange code on cancellation');
      },
    },
  } as unknown as SupabaseClient;

  const cancelled = await processAuthCallback(
    '?error=access_denied&error_description=User+denied+access',
    '',
    cancelClient,
  );
  assert.equal(cancelled.status, 'error');
  assert.match(cancelled.errorMessage ?? '', /cancelled/i);

  const okClient = {
    auth: {
      exchangeCodeForSession: async (code: string) => {
        assert.equal(code, 'google-pkce-code');
        return { data: { session: googleSession, user: googleUser }, error: null };
      },
      getSession: async () => ({ data: { session: googleSession }, error: null }),
    },
  } as unknown as SupabaseClient;

  const callbackOutcome = await processAuthCallback('?code=google-pkce-code', '', okClient);
  assert.equal(callbackOutcome.status, 'authenticated');
  assert.equal(callbackOutcome.redirectTo, '/dashboard');

  const restored = await restoreAuthSession(okClient);
  assert.equal(restored.user?.email, 'google.student@gmail.com');
  assert.equal(resolveAuthMode(restored.session, restored.user, true), 'authenticated');
});

test('AuthCallback StrictMode setup->cleanup->setup executes processAuthCallback once and delivers outcome to active second mount', async () => {
  const googleSession = makeFakeSession(makeFakeUser('strictmode@gmail.com'));
  let exchangeCalls = 0;
  let resolveExchange!: (value: { data: { session: Session; user: User }; error: null }) => void;

  const slowClient = {
    auth: {
      exchangeCodeForSession: () => {
        exchangeCalls += 1;
        return new Promise<{ data: { session: Session; user: User }; error: null }>((resolve) => {
          resolveExchange = resolve;
        });
      },
    },
  } as unknown as SupabaseClient;

  // Simulate AuthCallbackPage cached-promise effect lifecycle under React StrictMode
  const callbackPromiseRef: { current: Promise<AuthCallbackOutcome> | null } = { current: null };
  const mount1Navigations: string[] = [];
  const mount2Navigations: string[] = [];

  const runEffect = (onNavigate: (to: string) => void) => {
    let cancelled = false;
    if (!callbackPromiseRef.current) {
      callbackPromiseRef.current = processAuthCallback('?code=pkce-strict-1', '', slowClient);
    }
    void callbackPromiseRef.current.then((outcome) => {
      if (cancelled) return;
      if (outcome.status === 'authenticated') {
        onNavigate(outcome.redirectTo || '/dashboard');
      }
    });
    return () => {
      cancelled = true;
    };
  };

  // Mount 1 -> StrictMode cleanup -> Mount 2
  const cleanup1 = runEffect((to) => mount1Navigations.push(to));
  cleanup1();
  const cleanup2 = runEffect((to) => mount2Navigations.push(to));

  // Resolve the single in-flight PKCE exchange
  resolveExchange({ data: { session: googleSession, user: googleSession.user }, error: null });
  await callbackPromiseRef.current;
  await new Promise((r) => setTimeout(r, 0));

  assert.equal(exchangeCalls, 1);
  assert.deepEqual(mount1Navigations, []);
  assert.deepEqual(mount2Navigations, ['/dashboard']);
  cleanup2();
});

test('AuthCallback fast-path handles already-authenticated reload without code exchange while respecting explicit errors', async () => {
  // Explicit OAuth cancellation must surface error even before fast-path redirect
  const cancelMsg = extractCallbackError(
    '?error=access_denied&error_description=User+denied+access',
    '',
  );
  assert.match(cancelMsg ?? '', /cancelled/i);
  assert.equal(extractCallbackError('', '#'), null);

  // Already-authenticated reload on /auth/callback# resolves via active session without exchangeCodeForSession
  let exchangeCalled = false;
  const session = makeFakeSession(makeFakeUser('reloaded@gmail.com'));
  const activeClient = {
    auth: {
      exchangeCodeForSession: async () => {
        exchangeCalled = true;
        return { data: { session: null, user: null }, error: null };
      },
      getSession: async () => ({ data: { session }, error: null }),
    },
  } as unknown as SupabaseClient;

  const outcome = await processAuthCallback('', '#', activeClient);
  assert.equal(exchangeCalled, false);
  assert.equal(outcome.status, 'authenticated');
  assert.equal(outcome.redirectTo, '/dashboard');
});
