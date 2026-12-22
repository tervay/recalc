import path from 'path';

import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import Icons from 'unplugin-icons/vite';
import { comlink } from 'vite-plugin-comlink';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    tailwindcss(),
    // The React Router plugin injects a dev-server HMR preamble that throws as
    // soon as a component module is imported outside of it, so component tests
    // run without it. JSX is still transformed via tsconfig's `jsx` setting.
    ...(process.env.VITEST ? [] : [reactRouter()]),
    comlink(),
    Icons({
      compiler: 'jsx',
      jsx: 'react',
    }),
  ],
  build: {
    rollupOptions: {
      onwarn(warning, warn) {
        // Emscripten-generated wpilibc_wasm.js and workerpool's browser dist
        // both contain Node.js-specific requires guarded by runtime env checks.
        // They're never reached in browser; the warnings are harmless.
        if (
          warning.message.includes(
            'has been externalized for browser compatibility',
          )
        )
          return;
        // Consequence of the above: rolldown can't move __vite-browser-external
        // into a separate chunk when it's also statically imported by workerpool.
        if (warning.code === 'INEFFECTIVE_DYNAMIC_IMPORT') return;
        warn(warning);
      },
    },
  },
  worker: {
    plugins: () => [comlink()],
    format: 'es',
  },
  resolve: {
    alias: {
      '~': path.resolve(import.meta.dirname, 'app'),
    },
    tsconfigPaths: true,
  },
  test: {
    exclude: ['playwright-tests/**', 'node_modules/**'],
    snapshotFormat: {
      maxOutputLength: Infinity,
    },
    unstubGlobals: true,
    projects: [
      {
        extends: true,
        test: { name: 'app', exclude: ['mcp/**'] },
      },
      {
        extends: true,
        test: {
          name: 'mcp-worker',
          include: ['mcp/**/*.test.ts'],
          // Workers forbid eval and new Function. Apply the same V8 rule here so
          // a dependency that generates code fails in tests, not in production.
          execArgv: ['--disallow-code-generation-from-strings'],
        },
      },
    ],
  },
  server: {
    watch: {
      ignored: ['playwright-tests/**'],
    },
  },
});
