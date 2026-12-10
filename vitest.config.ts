import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@atlas/core': r('./packages/core/src/index.ts'),
      '@atlas/ingest': r('./packages/ingest/src/index.ts'),
      '@atlas/layout': r('./packages/layout/src/index.ts'),
      '@atlas/pictograms': r('./packages/pictograms/src/index.ts'),
      '@atlas/i18n': r('./packages/i18n/src/index.ts'),
      '@atlas/render-print': r('./packages/render-print/src/index.ts'),
    },
  },
  test: {
    include: ['packages/*/tests/**/*.test.ts'],
    environment: 'node',
  },
});
