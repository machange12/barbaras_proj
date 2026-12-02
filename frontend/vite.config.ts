import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/* The Exchange API runs beside the dev/preview server (npm run exchange).
   Override the target with EXCHANGE_PROXY_TARGET when it lives elsewhere. */
const apiTarget = process.env.EXCHANGE_PROXY_TARGET ?? 'http://127.0.0.1:8787';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    /* bound to every interface so forwarded Codespace ports reach it */
    host: '0.0.0.0',
    port: 5173,
    proxy: { '/api': apiTarget },
  },
  preview: {
    host: '0.0.0.0',
    proxy: { '/api': apiTarget },
  },
});
