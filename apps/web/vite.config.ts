import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const apiTarget = process.env['RATEMIX_API_PROXY'] ?? 'http://localhost:3000';
// Optional: a local Umami for trying the visitor statistics (docs/visitor-stats.md).
const umamiTarget = process.env['RATEMIX_UMAMI_PROXY'];
const proxy = {
  '/trpc': { target: apiTarget, changeOrigin: true },
  '/auth/oauth': { target: apiTarget, changeOrigin: true },
  ...(umamiTarget
    ? {
        '/insights/api/send': {
          target: umamiTarget,
          changeOrigin: true,
          rewrite: () => '/api/send',
        },
      }
    : {}),
};

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    // Same-origin proxy keeps the httpOnly refresh cookie first-party in development.
    proxy,
  },
  preview: { proxy },
});
