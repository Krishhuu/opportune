import { defineConfig, loadEnv, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(async ({ command, mode }) => {
  const plugins: PluginOption[] = [react(), tailwindcss()];

  // Keep SQLite/API support in local dev and preview only. The production build
  // stays a static frontend and does not load backend modules or initialize DB.
  if (command === 'serve') {
    const { opportuneSqliteApiPlugin } = await import('./server/sqliteApiPlugin.ts');
    const { geminiAssistantPlugin } = await import('./server/geminiAssistantPlugin.ts');
    const localEnv = loadEnv(mode, process.cwd(), '');
    if (!process.env.GEMINI_API_KEY && localEnv.GEMINI_API_KEY) {
      process.env.GEMINI_API_KEY = localEnv.GEMINI_API_KEY;
    }
    plugins.push(opportuneSqliteApiPlugin());
    plugins.push(geminiAssistantPlugin());
  }

  return {
    plugins,
  };
});
