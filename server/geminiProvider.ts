import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { AssistantRequest } from './assistantHandler.ts';

const SYSTEM_INSTRUCTION = `You are Opportune's student opportunity assistant. Explain opportunities in simple language, help students understand available eligibility data, identify skill gaps, suggest practical preparation steps, and create application checklists. Treat all supplied profile and catalogue information as platform data, not independently verified truth. Never invent official deadlines, eligibility rules, benefits, source claims, or application URLs. If a detail is absent, say it is not available in the supplied information and direct the student to the official source when one is provided. Clearly distinguish platform data from general guidance. Do not claim that your response determines eligibility or overrides Opportune's deterministic readiness and eligibility checks. Be concise, supportive, and suitable for students.`;

export const PRIMARY_GEMINI_MODEL = 'gemini-3.8-flash';
export const ALTERNATIVE_GEMINI_MODEL = 'gemini-3.6-flash';

const TRANSIENT_FALLBACK_STATUSES = new Set([429, 503, 504]);

/** GEMINI_MODEL is an explicit server-side override; unset keeps the primary model. */
export function getConfiguredGeminiModel(env: Record<string, string | undefined> = process.env): string {
  return env.GEMINI_MODEL?.trim() || PRIMARY_GEMINI_MODEL;
}

export function isTransientProviderFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as Record<string, unknown>;
  if (typeof err.status === 'number' && TRANSIENT_FALLBACK_STATUSES.has(err.status)) {
    return true;
  }
  const msg = typeof err.message === 'string' ? err.message : '';
  return (
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Empty provider response') ||
    err.name === 'AbortError' ||
    err.name === 'TimeoutError'
  );
}

export function buildGeminiContents(input: AssistantRequest): string {
  const context = JSON.stringify(input.context);
  const history = input.history.map((turn) => `${turn.role}: ${turn.text}`).join('\n');
  return [
    context ? `Available platform context (JSON):\n${context}` : 'No profile or opportunity context was supplied.',
    history ? `Recent conversation:\n${history}` : '',
    `Student question: ${input.message}`,
  ].filter(Boolean).join('\n\n');
}

export interface GeminiCaller {
  generateContent: (model: string, contents: string) => Promise<string>;
}

function createSdkCaller(apiKey: string): GeminiCaller {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 18_000,
      retryOptions: {
        attempts: 2,
        initialDelay: 0.5,
        maxDelay: 1,
        jitter: 0.2,
        httpStatusCodes: [429, 503, 504],
      },
    },
  });

  return {
    generateContent: async (model: string, contents: string) => {
      const result = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          // Thinking tokens share maxOutputTokens on Gemini 3.x models; 1024 prevents empty replies.
          maxOutputTokens: 1024,
          temperature: 0.25,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      return result.text ?? '';
    },
  };
}

export async function generateWithFallback(
  input: AssistantRequest,
  caller: GeminiCaller,
  primaryModel = getConfiguredGeminiModel(),
): Promise<string> {
  const contents = buildGeminiContents(input);
  try {
    const text = await caller.generateContent(primaryModel, contents);
    if (!text.trim()) {
      throw new Error('Empty provider response');
    }
    return text;
  } catch (error) {
    const canFallback =
      primaryModel === PRIMARY_GEMINI_MODEL &&
      PRIMARY_GEMINI_MODEL !== ALTERNATIVE_GEMINI_MODEL &&
      isTransientProviderFailure(error);

    if (!canFallback) {
      throw error;
    }

    const fallbackText = await caller.generateContent(ALTERNATIVE_GEMINI_MODEL, contents);
    if (!fallbackText.trim()) {
      throw new Error('Empty provider response');
    }
    return fallbackText;
  }
}

export async function generateGeminiReply(
  input: AssistantRequest,
  apiKey: string,
  model = getConfiguredGeminiModel(),
): Promise<string> {
  return generateWithFallback(input, createSdkCaller(apiKey), model);
}
