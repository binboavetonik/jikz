import { defineConfig } from 'vitest/config'
import { jikzAliases } from './scripts/aliases'

export default defineConfig({
  resolve: {
    // Examples import from 'jikz' and its subpaths; in tests that means
    // the live source.
    alias: jikzAliases(__dirname),
  },
  test: {
    globals: true,
    environment: 'node',
    // Claude Code keeps sibling worktrees under .claude/; their tests
    // are not this checkout's.
    // Browser tests run in Chrome, by vitest.browser.config.ts.
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/**', 'test/browser/**'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'packages/*/src/**/*.ts'],
      reporter: ['text-summary', 'html'],
      reportsDirectory: 'coverage',
    },
  },
})
