import { handleAssistantRequest } from '../server/assistantHandler.ts';
import { generateGeminiReply, getConfiguredGeminiModel, PRIMARY_GEMINI_MODEL } from '../server/geminiProvider.ts';

export default async function assistant(request: Request): Promise<Response> {
  const model = getConfiguredGeminiModel();
  if (model !== PRIMARY_GEMINI_MODEL) {
    console.info('[assistant] Explicit server-side Gemini model override active', { model });
  }
  return handleAssistantRequest(request, {
    getApiKey: () => process.env.GEMINI_API_KEY,
    generate: (input, apiKey) => generateGeminiReply(input, apiKey, model),
    onProviderError: (diagnostic) => console.warn('[assistant] Gemini provider failure', diagnostic),
  });
}
