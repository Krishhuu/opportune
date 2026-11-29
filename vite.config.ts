import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { opportuneSqliteApiPlugin } from './server/sqliteApiPlugin.ts';

export default defineConfig({
  plugins: [react(), tailwindcss(), opportuneSqliteApiPlugin()],
});
