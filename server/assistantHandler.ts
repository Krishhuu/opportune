export interface AssistantTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantContext {
  profile?: {
    educationStage?: string;
    course?: string;
    yearOfStudy?: string;
    fieldOfStudy?: string;
    skills?: string[];
    interests?: string[];
    goals?: string[];
  };
  opportunity?: {
    title?: string;
    organization?: string;
    category?: string;
    summary?: string;
    description?: string;
    requiredSkills?: string[];
    deadline?: string | null;
    educationStages?: string[];
    eligibilityCriteria?: Array<{
      label: string;
      expectedValue: string;
      sourceReference: string;
      required: boolean;
    }>;
    officialUrl?: string | null;
    sourceName?: string;
    sourceUrl?: string | null;
  };
}

export interface AssistantRequest {
  message: string;
  history: AssistantTurn[];
  context: AssistantContext;
}

export type GenerateAssistantReply = (input: AssistantRequest, apiKey: string) => Promise<string>;

export interface ProviderDiagnostic {
  status: number | null;
  code: string;
  category: 'authentication' | 'permission' | 'invalid_request' | 'not_found' | 'rate_limited' | 'provider' | 'network_or_client';
}

export function sanitizeProviderDiagnostic(error: unknown): ProviderDiagnostic {
  const top = error && typeof error === 'object' ? error as Record<string, unknown> : {};
  let errorData = top.error && typeof top.error === 'object' ? top.error as Record<string, unknown> : {};
  const rawBody = typeof top.body === 'string' ? top.body
    : typeof top.message === 'string' ? top.message : '';
  if (rawBody.length > 0 && rawBody.length <= 16_000) {
    try {
      const parsed = JSON.parse(rawBody) as unknown;
      if (parsed && typeof parsed === 'object') {
        const parsedError = (parsed as Record<string, unknown>).error;
        if (parsedError && typeof parsedError === 'object') errorData = parsedError as Record<string, unknown>;
      }
    } catch {
      // Provider body is deliberately discarded if it is not safe JSON.
    }
  }
  const status = typeof top.status === 'number' && Number.isInteger(top.status) ? top.status : null;
  const rawCode = typeof errorData.status === 'string' ? errorData.status
    : typeof errorData.code === 'string' ? errorData.code
    : typeof top.code === 'string' ? top.code : '';
  const code = /^[A-Z][A-Z0-9_]{0,59}$/.test(rawCode) ? rawCode : 'UNSPECIFIED';
  let category: ProviderDiagnostic['category'] = 'network_or_client';
  if (status === 400) category = 'invalid_request';
  else if (status === 401) category = 'authentication';
  else if (status === 403) category = 'permission';
  else if (status === 404) category = 'not_found';
  else if (status === 429) category = 'rate_limited';
  else if (status !== null) category = 'provider';
  return { status, code, category };
}

function json(status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function cleanText(value: unknown, max: number): string | undefined {
  return typeof value === 'string' ? value.trim().slice(0, max) : undefined;
}

function cleanArray(value: unknown, maxItems = 20): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 100)).filter(Boolean).slice(0, maxItems);
}

function sanitizeContext(raw: unknown): AssistantContext {
  if (!raw || typeof raw !== 'object') return {};
  const source = raw as Record<string, unknown>;
  const profileSource = source.profile && typeof source.profile === 'object'
    ? source.profile as Record<string, unknown> : {};
  const opportunitySource = source.opportunity && typeof source.opportunity === 'object'
    ? source.opportunity as Record<string, unknown> : {};
  const criteria = Array.isArray(opportunitySource.eligibilityCriteria)
    ? opportunitySource.eligibilityCriteria.slice(0, 20).flatMap((rawCriterion) => {
        if (!rawCriterion || typeof rawCriterion !== 'object') return [];
        const criterion = rawCriterion as Record<string, unknown>;
        const label = cleanText(criterion.label, 180);
        const expectedValue = cleanText(criterion.expectedValue, 180);
        const sourceReference = cleanText(criterion.sourceReference, 180);
        return label && expectedValue && sourceReference
          ? [{ label, expectedValue, sourceReference, required: Boolean(criterion.required) }]
          : [];
      }) : [];
  const profile: AssistantContext['profile'] = {
    educationStage: cleanText(profileSource.educationStage, 60),
    course: cleanText(profileSource.course, 100),
    yearOfStudy: cleanText(profileSource.yearOfStudy, 60),
    fieldOfStudy: cleanText(profileSource.fieldOfStudy, 100),
    skills: cleanArray(profileSource.skills),
    interests: cleanArray(profileSource.interests),
    goals: cleanArray(profileSource.goals),
  };
  const opportunity: NonNullable<AssistantContext['opportunity']> = {
    title: cleanText(opportunitySource.title, 160),
    organization: cleanText(opportunitySource.organization, 160),
    category: cleanText(opportunitySource.category, 60),
    summary: cleanText(opportunitySource.summary, 1000),
    description: cleanText(opportunitySource.description, 3000),
    requiredSkills: cleanArray(opportunitySource.requiredSkills),
    deadline: opportunitySource.deadline === null ? null : cleanText(opportunitySource.deadline, 60),
    educationStages: cleanArray(opportunitySource.educationStages),
    eligibilityCriteria: criteria,
    officialUrl: opportunitySource.officialUrl === null ? null : cleanText(opportunitySource.officialUrl, 500),
    sourceName: cleanText(opportunitySource.sourceName, 120),
    sourceUrl: opportunitySource.sourceUrl === null ? null : cleanText(opportunitySource.sourceUrl, 500),
  };
  const result: AssistantContext = {};
  if (Object.values(profile).some((value) => Array.isArray(value) ? value.length : Boolean(value))) result.profile = profile;
  if (Object.values(opportunity).some((value) => Array.isArray(value) ? value.length : Boolean(value))) result.opportunity = opportunity;
  return result;
}

export async function handleAssistantRequest(
  request: Request,
  dependencies: {
    getApiKey: () => string | undefined;
    generate: GenerateAssistantReply;
    onProviderError?: (diagnostic: ProviderDiagnostic) => void;
  },
): Promise<Response> {
  if (request.method !== 'POST') return json(405, { error: 'Use POST to send a question.' });
  const declaredSize = Number(request.headers.get('content-length') || 0);
  if (declaredSize > 20_000) return json(413, { error: 'Request is too large.' });

  let raw: unknown;
  try {
    const bodyBytes = await request.arrayBuffer();
    if (bodyBytes.byteLength > 20_000) return json(413, { error: 'Request is too large.' });
    raw = JSON.parse(new TextDecoder().decode(bodyBytes));
  } catch {
    return json(400, { error: 'Request body must be valid JSON.' });
  }
  if (!raw || typeof raw !== 'object') return json(400, { error: 'Request body must be an object.' });
  const body = raw as Record<string, unknown>;
  const message = cleanText(body.message, 501);
  if (!message) return json(400, { error: 'Enter a question first.' });
  if (message.length > 500) return json(413, { error: 'Questions must be 500 characters or fewer.' });
  const history = Array.isArray(body.history)
    ? body.history.slice(-8).flatMap((turn) => {
        if (!turn || typeof turn !== 'object') return [];
        const item = turn as Record<string, unknown>;
        const text = cleanText(item.text, 700);
        return text && (item.role === 'user' || item.role === 'assistant')
          ? [{ role: item.role, text } as AssistantTurn] : [];
      }) : [];
  const input: AssistantRequest = { message, history, context: sanitizeContext(body.context) };
  if (JSON.stringify(input).length > 16_000) return json(413, { error: 'Conversation context is too large.' });
  const apiKey = dependencies.getApiKey();
  if (!apiKey) return json(503, { error: 'Gemini is not configured on this deployment.', fallback: true });

  try {
    const reply = await dependencies.generate(input, apiKey);
    if (!reply.trim()) throw new Error('Empty provider response');
    return json(200, { reply: reply.trim().slice(0, 6000) });
  } catch (error) {
    // Only a strict status/code/category allowlist is exposed to server logs.
    dependencies.onProviderError?.(sanitizeProviderDiagnostic(error));
    return json(502, { error: 'Gemini is temporarily unavailable.', fallback: true });
  }
}
