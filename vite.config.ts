import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(async ({ command }) => {
  const plugins: PluginOption[] = [react(), tailwindcss()];

  // Keep SQLite/API support in local dev and preview only. The production build
  // stays a static frontend and does not load backend modules or initialize DB.
  if (command === 'serve') {
    const { opportuneSqliteApiPlugin } = await import('./server/sqliteApiPlugin.ts');
    plugins.push(opportuneSqliteApiPlugin());
  }

  return {
    plugins,
  };
});
