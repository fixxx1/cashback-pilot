import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig(({ mode }) => {
  const isPages = mode === 'pages';
  return {
    base: './',
    plugins: isPages ? [react()] : [react(), cloudflare()],
    build: isPages
      ? {
          outDir: 'dist',
          emptyOutDir: true,
        }
      : undefined,
    server: {
      host: true,
      port: 5173,
    },
    preview: {
      host: true,
      port: 4173,
    },
  };
});
