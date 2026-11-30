import {
  handleAssistantRequest,
  handleNodeAssistantRequest,
  type NodeAssistantRequest,
  type NodeAssistantResponse,
} from '../server/assistantHandler.ts';
import {
  generateGeminiReply,
  getConfiguredGeminiModel,
  PRIMARY_GEMINI_MODEL,
} from '../server/geminiProvider.ts';

export default async function assistant(
  request: Request | NodeAssistantRequest,
  response?: NodeAssistantResponse,
): Promise<Response | void> {
  const model = getConfiguredGeminiModel();
  if (model !== PRIMARY_GEMINI_MODEL) {
    console.info('[assistant] Explicit server-side Gemini model override active', { model });
  }

  const dependencies = {
    getApiKey: () => process.env.GEMINI_API_KEY,
    generate: (input: Parameters<typeof generateGeminiReply>[0], apiKey: string) =>
      generateGeminiReply(input, apiKey, model),
    onProviderError: (diagnostic: Parameters<typeof console.warn>[1]) =>
      console.warn('[assistant] Gemini provider failure', diagnostic),
  };

  if (response && typeof response.end === 'function') {
    await handleNodeAssistantRequest(request as NodeAssistantRequest, response, dependencies);
    return;
  }

  return handleAssistantRequest(request as Request, dependencies);
}
