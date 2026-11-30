import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAssistantRequest, sanitizeProviderDiagnostic } from '../server/assistantHandler.ts';
import {
  ALTERNATIVE_GEMINI_MODEL,
  generateWithFallback,
  getConfiguredGeminiModel,
  PRIMARY_GEMINI_MODEL,
} from '../server/geminiProvider.ts';

function request(payload: unknown, method = 'POST') {
  return new Request('http://localhost/api/assistant', {
    method,
    headers: { 'content-type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(payload),
  });
}

test('keeps the current primary model unless a server-side model override is set', () => {
  assert.equal(getConfiguredGeminiModel({}), PRIMARY_GEMINI_MODEL);
  assert.equal(PRIMARY_GEMINI_MODEL, 'gemini-3.8-flash');
  assert.equal(ALTERNATIVE_GEMINI_MODEL, 'gemini-3.6-flash');
  assert.equal(getConfiguredGeminiModel({ GEMINI_MODEL: ALTERNATIVE_GEMINI_MODEL }), ALTERNATIVE_GEMINI_MODEL);
});

test('returns the mocked Gemini response and sends sanitized context', async () => {
  let received: unknown;
  const response = await handleAssistantRequest(request({
    message: 'How should I prepare?',
    history: [{ role: 'user', text: 'Earlier question' }],
    context: {
      profile: { educationStage: 'Undergraduate', skills: ['Python'], email: 'private@example.com' },
      opportunity: { title: 'Research programme', deadline: null, officialUrl: null },
    },
  }), {
    getApiKey: () => 'test-key',
    generate: async (input, key) => {
      assert.equal(key, 'test-key');
      received = input;
      return 'Start with a small research project.';
    },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { reply: 'Start with a small research project.' });
  assert.equal((received as { context: { profile: Record<string, unknown> } }).context.profile.email, undefined);
});

test('returns a clear 503 and does not call Gemini when the key is missing', async () => {
  let called = false;
  const response = await handleAssistantRequest(request({ message: 'Hello' }), {
    getApiKey: () => undefined,
    generate: async () => { called = true; return 'unexpected'; },
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Gemini is not configured on this deployment.', fallback: true });
  assert.equal(called, false);
});

test('maps provider failures to a generic error without leaking provider details', async () => {
  let diagnostic: unknown;
  const response = await handleAssistantRequest(request({ message: 'Explain eligibility' }), {
    getApiKey: () => 'test-key',
    generate: async () => { throw new Error('provider error containing secret test-key'); },
    onProviderError: (value) => { diagnostic = value; },
  });
  const payload = await response.text();
  assert.equal(response.status, 502);
  assert.equal(payload.includes('test-key'), false);
  assert.deepEqual(diagnostic, { status: null, code: 'UNSPECIFIED', category: 'network_or_client' });
  assert.deepEqual(JSON.parse(payload), { error: 'Gemini is temporarily unavailable.', fallback: true });
});

test('extracts only safe HTTP status and enum error code for server diagnostics', () => {
  assert.deepEqual(sanitizeProviderDiagnostic({
    status: 403,
    error: { status: 'PERMISSION_DENIED', message: 'contains sensitive provider details' },
    message: 'must not be logged',
  }), { status: 403, code: 'PERMISSION_DENIED', category: 'permission' });
  assert.deepEqual(sanitizeProviderDiagnostic({
    status: 503,
    body: JSON.stringify({ error: { status: 'UNAVAILABLE', code: 503, message: 'must not be exposed' } }),
  }), { status: 503, code: 'UNAVAILABLE', category: 'provider' });
  assert.deepEqual(sanitizeProviderDiagnostic({
    name: 'ApiError',
    status: 503,
    message: JSON.stringify({ error: { status: 'UNAVAILABLE', code: 503, message: 'secret details' } }),
  }), { status: 503, code: 'UNAVAILABLE', category: 'provider' });
});

test('validates empty input and request method', async () => {
  const empty = await handleAssistantRequest(request({ message: '   ' }), {
    getApiKey: () => 'test-key', generate: async () => 'unused',
  });
  assert.equal(empty.status, 400);
  const get = await handleAssistantRequest(request({}, 'GET'), {
    getApiKey: () => 'test-key', generate: async () => 'unused',
  });
  assert.equal(get.status, 405);
});

test('enforces message and payload limits', async () => {
  const tooLong = await handleAssistantRequest(request({ message: 'x'.repeat(501) }), {
    getApiKey: () => 'test-key', generate: async () => 'unused',
  });
  assert.equal(tooLong.status, 413);
  const oversized = await handleAssistantRequest(request({ message: 'hello', extra: 'x'.repeat(21_000) }), {
    getApiKey: () => 'test-key', generate: async () => 'unused',
  });
  assert.equal(oversized.status, 413);
});

test('falls back to ALTERNATIVE_GEMINI_MODEL on transient 503/504 errors when using primary model', async () => {
  const attemptedModels: string[] = [];
  const reply = await generateWithFallback(
    { message: 'How do I prepare?', history: [], context: {} },
    {
      generateContent: async (model) => {
        attemptedModels.push(model);
        if (model === PRIMARY_GEMINI_MODEL) {
          const err = new Error('UNAVAILABLE') as Error & { status: number };
          err.status = 503;
          throw err;
        }
        return 'Fallback reply from 3.6 flash.';
      },
    },
    PRIMARY_GEMINI_MODEL,
  );
  assert.deepEqual(attemptedModels, [PRIMARY_GEMINI_MODEL, ALTERNATIVE_GEMINI_MODEL]);
  assert.equal(reply, 'Fallback reply from 3.6 flash.');
});

test('does not fall back on 403 permission errors or explicit model overrides', async () => {
  const authModels: string[] = [];
  await assert.rejects(
    () =>
      generateWithFallback(
        { message: 'Hello', history: [], context: {} },
        {
          generateContent: async (model) => {
            authModels.push(model);
            const err = new Error('PERMISSION_DENIED') as Error & { status: number };
            err.status = 403;
            throw err;
          },
        },
        PRIMARY_GEMINI_MODEL,
      ),
  );
  assert.deepEqual(authModels, [PRIMARY_GEMINI_MODEL]);

  const overrideModels: string[] = [];
  await assert.rejects(
    () =>
      generateWithFallback(
        { message: 'Hello', history: [], context: {} },
        {
          generateContent: async (model) => {
            overrideModels.push(model);
            const err = new Error('UNAVAILABLE') as Error & { status: number };
            err.status = 503;
            throw err;
          },
        },
        'gemini-custom-override',
      ),
  );
  assert.deepEqual(overrideModels, ['gemini-custom-override']);
});
