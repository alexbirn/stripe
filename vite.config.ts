import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, Vite serves the React app on :5173 and proxies /api to Express on :4242.
// In production, Express serves the built client from dist/client (one process, one fly.io app).
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4242',
    },
  },
});
