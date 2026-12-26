import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';
import { onlyModelServices } from './src/live/policy.plugin.ts';
import { results } from './src/report/results.plugin.ts';

export default defineConfig({
  base: './',
  plugins: [preact(), results(), onlyModelServices()],
  // The page where a visitor tests a model runs the harness code in the browser.
  resolve: {
    alias: {
      'node:timers/promises': fileURLToPath(new URL('./src/live/wait.ts', import.meta.url)),
    },
  },
  // Bundled up front: finding these late would load Preact twice on the first page.
  optimizeDeps: {
    entries: ['site.html', 'index.html', 'live.html'],
    include: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/jsx-dev-runtime'],
  },
  build: {
    rollupOptions: { input: { index: 'index.html', site: 'site.html', live: 'live.html' } },
  },
  test: { include: ['test/**/*.test.ts'], testTimeout: 120_000, hookTimeout: 60_000 },
});
