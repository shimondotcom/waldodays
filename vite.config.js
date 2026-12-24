import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// index.html shows %VITE_CONTACT_EMAIL%; give it the same default as src/content/legal.js.
process.env.VITE_CONTACT_EMAIL ||= 'hello@waldodays.com';

// src/main.jsx imports the app only once its language is loaded. Preloading the
// app's chunk means that wait doesn't delay the download.
const preloadApp = {
  name: 'preload-app',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const app = Object.values(bundle || {}).find((c) => c.type === 'chunk' && c.moduleIds.some((id) => id.endsWith('/src/App.jsx')));
      if (!app) return html;
      return [app.fileName, ...app.imports].map((file) => ({
        tag: 'link',
        attrs: { rel: 'modulepreload', crossorigin: true, href: `/${file}` },
        injectTo: 'head',
      }));
    },
  },
};

// https://vite.dev/config/
export default defineConfig({
  logLevel: 'error', // Suppress warnings, only show errors
  plugins: [react(), preloadApp],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
