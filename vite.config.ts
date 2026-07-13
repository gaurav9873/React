/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';

const dirname =
  typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(dirname, './src'),
      // Business rules that MUST be identical on both sides of the wire (currently the
      // pricing arithmetic). The server imports the same files by relative path. Anything
      // in here must stay environment-agnostic: no DOM, no Node built-ins, no imports.
      '@shared': path.resolve(dirname, './shared'),
    },
  },
  server: {
    port: 5173,
    // The API runs on :4000. Proxying keeps the browser same-origin, so the httpOnly
    // refresh-token cookie is sent without any cross-site cookie restrictions.
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
      '/uploads': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
  build: {
    rollupOptions: {
      output: {
        /**
         * Vendor chunking, so that shipping a feature does not invalidate the React /
         * query / redux bundles in every returning user's cache. Those libraries change
         * a few times a year; our app code changes daily. Bundling them together means a
         * one-line copy tweak forces every user to re-download 150KB of React they
         * already had.
         *
         * Vite 8 is built on Rolldown, which takes `manualChunks` as a FUNCTION (the old
         * object form is a Rollup-ism and silently fails here). The function is called
         * per module id, and whatever string it returns becomes that module's chunk.
         *
         * The `includes('/node_modules/')` guard matters: without it, a path like
         * `src/features/react-migration/…` would match the bare `react` test and get
         * yanked into the vendor chunk.
         */
        manualChunks(id: string) {
          if (!id.includes('/node_modules/')) return;

          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) {
            return 'react-vendor';
          }
          if (id.includes('/node_modules/@tanstack/')) return 'query-vendor';
          if (/\/node_modules\/(@reduxjs|react-redux|immer|redux)/.test(id)) {
            return 'state-vendor';
          }
          if (/\/node_modules\/(react-hook-form|zod|@hookform)/.test(id)) {
            return 'form-vendor';
          }
        },
      },
    },
  },
  test: {
    projects: [
      {
        // Unit / integration tests (jsdom): components, hooks, reducers, utils.
        extends: true,
        test: {
          name: 'unit',
          environment: 'jsdom',
          globals: true,
          setupFiles: ['./src/test/setup.ts'],
          include: ['src/**/*.{test,spec}.{ts,tsx}', 'shared/**/*.{test,spec}.ts'],
        },
      },
      {
        // Storybook stories run as real browser tests via Playwright.
        extends: true,
        plugins: [storybookTest({ configDir: path.join(dirname, '.storybook') })],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
