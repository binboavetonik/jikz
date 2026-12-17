import { defineConfig } from 'vitest/config'
import { jikzAliases } from './scripts/aliases'

/**
 * The checks only a browser can make: mounting into a real DOM,
 * pointer and wheel events for pan and zoom, canvas text measurement,
 * KaTeX laid out by the browser. `npm run test:browser`; it drives the
 * installed Chrome through Playwright, so it downloads no browser.
 */
export default defineConfig({
  resolve: { alias: jikzAliases(__dirname) },
  test: {
    include: ['test/browser/**/*.browser.test.ts'],
    browser: {
      enabled: true,
      provider: 'playwright',
      name: 'chromium',
      headless: true,
      providerOptions: { launch: { channel: 'chrome' } },
      screenshotFailures: false,
    },
  },
})
