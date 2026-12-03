import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

export type SupabaseEnvSource = Partial<Record<string, unknown>>;

function getDefaultEnv(): SupabaseEnvSource {
  if (typeof import.meta === 'undefined' || !import.meta.env) {
    return {};
  }
  return {
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
}

function isValidSupabaseUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    const hasValidScheme =
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
    if (!hasValidScheme) return false;
    if (parsed.pathname !== '/' && parsed.pathname !== '') return false;
    if (parsed.search !== '' || parsed.hash !== '') return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates and returns public Supabase client configuration from Vite env vars.
 * Never reads or accepts secret/service-role keys.
 */
export function readSupabaseConfig(env: SupabaseEnvSource = getDefaultEnv()): SupabaseConfig {
  const rawUrl = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
  const rawKey =
    typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
      ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
      : '';

  const missing: string[] = [];
  if (!rawUrl) missing.push('VITE_SUPABASE_URL');
  if (!rawKey) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Supabase client is not configured. Missing environment variable(s): ${missing.join(', ')}. ` +
        'Add them to .env.local for local development or to your deployment environment settings.'
    );
  }

  if (!isValidSupabaseUrl(rawUrl)) {
    throw new Error(
      'Invalid VITE_SUPABASE_URL: expected a root https:// project URL (no path, query string, or hash; http://localhost allowed for local dev).'
    );
  }

  return {
    url: new URL(rawUrl).origin,
    publishableKey: rawKey,
  };
}

export function isSupabaseConfigured(env: SupabaseEnvSource = getDefaultEnv()): boolean {
  try {
    readSupabaseConfig(env);
    return true;
  } catch {
    return false;
  }
}

export function createSupabaseClient(env: SupabaseEnvSource = getDefaultEnv()): SupabaseClient {
  const { url, publishableKey } = readSupabaseConfig(env);
  return createClient(url, publishableKey);
}

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a reusable singleton Supabase client, validating Vite env vars on first access.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createSupabaseClient();
  }
  return cachedClient;
}

/**
 * Pre-initialized client when VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are configured;
 * null otherwise so non-Vite test/SSR imports do not throw at module load time.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? getSupabaseClient()
  : null;
