import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase.ts';
import {
  executeGoogleSignIn,
  executeSignIn,
  executeSignOut,
  executeSignUp,
  resolveAuthMode,
  restoreAuthSession,
  type AuthActionResult,
  type AuthMode,
  type OAuthSignInResult,
  type SignUpResult,
} from '../lib/auth/authClient.ts';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAuthenticated: boolean;
  isConfigured: boolean;
  authMode: AuthMode;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signInWithGoogle: (redirectTo?: string) => Promise<OAuthSignInResult>;
  signUp: (
    email: string,
    password: string,
    emailRedirectTo?: string,
  ) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  registerBeforeSignOut: (handler: () => Promise<void>) => () => void;
  enterDemoMode: () => boolean;
  exitDemoMode: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  client = supabase,
}: {
  children: React.ReactNode;
  client?: SupabaseClient | null;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(client));
  const [demoActive, setDemoActive] = useState<boolean>(false);
  const beforeSignOutHandlersRef = useRef<Set<() => Promise<void>>>(new Set());

  const registerBeforeSignOut = useCallback(
    (handler: () => Promise<void>) => {
      beforeSignOutHandlersRef.current.add(handler);
      return () => {
        beforeSignOutHandlersRef.current.delete(handler);
      };
    },
    [],
  );

  useEffect(() => {
    if (!client) {
      setUser(null);
      setSession(null);
      setLoading(false);
      return;
    }

    let mounted = true;

    void restoreAuthSession(client).then(({ session: nextSession, user: nextUser }) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextUser);
      if (nextUser) {
        setDemoActive(false);
      }
      setLoading(false);
    });

    const { data: authListener } = client.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          setDemoActive(false);
        }
        setLoading(false);
      },
    );

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [client]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const result = await executeSignIn(client, email, password);
      if (result.ok && result.session && result.user) {
        setSession(result.session);
        setUser(result.user);
        setDemoActive(false);
      }
      return result;
    },
    [client],
  );

  const signInWithGoogle = useCallback(
    async (redirectTo?: string): Promise<OAuthSignInResult> => {
      return executeGoogleSignIn(client, redirectTo);
    },
    [client],
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      emailRedirectTo?: string,
    ): Promise<SignUpResult> => {
      const result = await executeSignUp(client, email, password, emailRedirectTo);
      if (result.ok && result.session && result.user) {
        setSession(result.session);
        setUser(result.user);
        setDemoActive(false);
      }
      return result;
    },
    [client],
  );

  const signOut = useCallback(async () => {
    const handlers = Array.from(beforeSignOutHandlersRef.current);
    if (handlers.length > 0) {
      await Promise.allSettled(handlers.map((handler) => handler()));
    }
    await executeSignOut(client);
    setSession(null);
    setUser(null);
    setDemoActive(false);
  }, [client]);

  const enterDemoMode = useCallback((): boolean => {
    if (session || user) {
      return false;
    }
    setDemoActive(true);
    return true;
  }, [session, user]);

  const exitDemoMode = useCallback(() => {
    setDemoActive(false);
  }, []);

  const isAuthenticated = Boolean(user && session);
  const authMode = resolveAuthMode(session, user, demoActive);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAuthenticated,
        isConfigured: Boolean(client),
        authMode,
        signIn,
        signInWithGoogle,
        signUp,
        signOut,
        registerBeforeSignOut,
        enterDemoMode,
        exitDemoMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
