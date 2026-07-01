import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Proxy /api to the backend during development so the client can call
// relative URLs and avoid CORS in dev.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_TARGET || 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
