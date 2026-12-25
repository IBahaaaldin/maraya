import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';
import { results } from './src/report/results.plugin.ts';

export default defineConfig({
  base: './',
  plugins: [preact(), results()],
  // Bundled up front: finding these late would load Preact twice on the first page.
  optimizeDeps: {
    entries: ['site.html', 'index.html'],
    include: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/jsx-dev-runtime'],
  },
  build: { rollupOptions: { input: { index: 'index.html', site: 'site.html' } } },
  test: { include: ['test/**/*.test.ts'], testTimeout: 120_000, hookTimeout: 60_000 },
});
