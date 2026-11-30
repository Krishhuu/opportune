import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { handleAssistantRequest } from './assistantHandler.ts';
import { generateGeminiReply, getConfiguredGeminiModel, PRIMARY_GEMINI_MODEL } from './geminiProvider.ts';

function readRequestBody(req: IncomingMessage): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    req.on('data', (chunk: Uint8Array) => {
      total += chunk.byteLength;
      if (total > 20_000) {
        reject(new Error('Request too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendResponse(res: ServerResponse, status: number, body: string) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

export function geminiAssistantPlugin(): Plugin {
  return {
    name: 'opportune-gemini-assistant',
    configureServer(server) {
      server.middlewares.use('/api/assistant', async (req, res, next) => {
        if (req.url !== '/' && req.url !== '') return next();
        try {
          const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readRequestBody(req);
          const request = new Request('http://localhost/api/assistant', {
            method: req.method,
            headers: { 'content-type': 'application/json', ...(body ? { 'content-length': String(body.byteLength) } : {}) },
            body: body ? Buffer.from(body).toString('utf8') : undefined,
          });
          const model = getConfiguredGeminiModel();
          if (model !== PRIMARY_GEMINI_MODEL) {
            console.info('[assistant] Explicit server-side Gemini model override active', { model });
          }
          const response = await handleAssistantRequest(request, {
            getApiKey: () => process.env.GEMINI_API_KEY,
            generate: (input, apiKey) => generateGeminiReply(input, apiKey, model),
            onProviderError: (diagnostic) => console.warn('[assistant] Gemini provider failure', diagnostic),
          });
          sendResponse(res, response.status, await response.text());
        } catch {
          sendResponse(res, 413, JSON.stringify({ error: 'Request is too large.' }));
        }
      });
    },
  };
}
