import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSupabaseClient,
  getSupabaseClient,
  isSupabaseConfigured,
  readSupabaseConfig,
} from '../src/lib/supabase.ts';

test('readSupabaseConfig throws a clear error when VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is missing', () => {
  assert.throws(
    () => readSupabaseConfig({}),
    /Missing environment variable\(s\): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY/,
  );

  assert.throws(
    () => readSupabaseConfig({ VITE_SUPABASE_URL: 'https://example.supabase.co' }),
    /Missing environment variable\(s\): VITE_SUPABASE_PUBLISHABLE_KEY/,
  );

  assert.throws(
    () => readSupabaseConfig({ VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo' }),
    /Missing environment variable\(s\): VITE_SUPABASE_URL/,
  );
});

test('readSupabaseConfig rejects malformed or insecure non-localhost URLs', () => {
  assert.throws(
    () =>
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'http://example.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      }),
    /Invalid VITE_SUPABASE_URL/,
  );

  assert.throws(
    () =>
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'not-a-url',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      }),
    /Invalid VITE_SUPABASE_URL/,
  );

  assert.throws(
    () =>
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co/rest/v1/',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      }),
    /Invalid VITE_SUPABASE_URL/,
  );

  assert.throws(
    () =>
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co/auth/v1/',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      }),
    /Invalid VITE_SUPABASE_URL/,
  );

  assert.throws(
    () =>
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co/?foo=bar',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      }),
    /Invalid VITE_SUPABASE_URL/,
  );

  assert.throws(
    () =>
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'https://demo-project.supabase.co/#section',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      }),
    /Invalid VITE_SUPABASE_URL/,
  );
});

test('readSupabaseConfig and createSupabaseClient initialize cleanly with valid public config', () => {
  const env = {
    VITE_SUPABASE_URL: 'https://demo-project.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo_key',
  };

  assert.equal(isSupabaseConfigured(env), true);
  assert.deepEqual(readSupabaseConfig(env), {
    url: 'https://demo-project.supabase.co',
    publishableKey: 'sb_publishable_demo_key',
  });

  const client = createSupabaseClient(env);
  assert.equal(typeof client.from, 'function');
  assert.equal(typeof client.auth.getSession, 'function');
});

test('getSupabaseClient throws helpful configuration error when Vite env vars are absent', () => {
  assert.equal(isSupabaseConfigured({}), false);
  assert.throws(() => getSupabaseClient(), /VITE_SUPABASE_URL/);
});
