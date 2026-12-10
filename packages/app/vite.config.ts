import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Workspace sources are consumed directly — every @atlas/* specifier resolves
 * to that package's TypeScript entry point, so no per-package build step is
 * needed. @fixtures points at the shared fixture documents at the repo root.
 *
 * Relative imports inside this package are extensionless: Vite's resolver is
 * the authority here (tsconfig moduleResolution "bundler" matches it).
 */
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@atlas/core': r('../core/src/index.ts'),
      '@atlas/ingest': r('../ingest/src/index.ts'),
      '@atlas/layout': r('../layout/src/index.ts'),
      '@atlas/pictograms': r('../pictograms/src/index.ts'),
      '@atlas/i18n': r('../i18n/src/index.ts'),
      '@atlas/render-print': r('../render-print/src/index.ts'),
      '@fixtures': r('../../fixtures'),
    },
  },
});
