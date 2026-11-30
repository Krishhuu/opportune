import type { Plugin } from 'vite';
import { handleNodeAssistantRequest } from './assistantHandler.ts';
import {
  generateGeminiReply,
  getConfiguredGeminiModel,
  PRIMARY_GEMINI_MODEL,
} from './geminiProvider.ts';

export function geminiAssistantPlugin(): Plugin {
  return {
    name: 'opportune-gemini-assistant',
    configureServer(server) {
      server.middlewares.use('/api/assistant', async (req, res, next) => {
        if (req.url !== '/' && req.url !== '') return next();
        const model = getConfiguredGeminiModel();
        if (model !== PRIMARY_GEMINI_MODEL) {
          console.info('[assistant] Explicit server-side Gemini model override active', { model });
        }
        await handleNodeAssistantRequest(req, res, {
          getApiKey: () => process.env.GEMINI_API_KEY,
          generate: (input, apiKey) => generateGeminiReply(input, apiKey, model),
          onProviderError: (diagnostic) =>
            console.warn('[assistant] Gemini provider failure', diagnostic),
        });
      });
    },
  };
}
