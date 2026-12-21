import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// index.html shows %VITE_CONTACT_EMAIL%; give it the same default as src/content/legal.js.
process.env.VITE_CONTACT_EMAIL ||= 'hello@waldodays.com';

// https://vite.dev/config/
export default defineConfig({
  logLevel: 'error', // Suppress warnings, only show errors
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
