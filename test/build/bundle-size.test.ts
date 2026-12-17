/**
 * Bundle sizes, against the ones recorded in bundle-sizes.json.
 *
 * Nothing here is promised to users. The test fails when a bundle moves
 * by more than TOLERANCE either way, so that growth is noticed in the
 * commit that causes it, and a saving becomes the size the next change
 * is measured from. Look for savings first; if the growth is worth it,
 * `npm run size:update` and say in the commit message what grew and why.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { BUNDLES, RECORD, TOLERANCE, bundle, change, type Size } from '../../scripts/bundles'

const recorded = JSON.parse(readFileSync(RECORD, 'utf8')) as Record<string, Size>

describe('bundle sizes are the recorded ones', () => {
  it('every bundle has a recorded size, and nothing else is recorded', () => {
    expect(Object.keys(recorded).sort()).toEqual(Object.keys(BUNDLES).sort())
  })

  for (const [name, imports] of Object.entries(BUNDLES)) {
    it(name, async () => {
      const was = recorded[name]!
      const now = await bundle(imports)
      for (const key of ['minified', 'gzip'] as const) {
        const r = change(was[key], now[key])
        const message =
          `${name}: ${key} ${was[key]} → ${now[key]} bytes (${(r * 100).toFixed(1)}%). ` +
          (r > 0 ? 'Look for savings; if the growth is worth it, ' : 'Record the saving: ') +
          'npm run size:update'
        expect(Math.abs(r), message).toBeLessThanOrEqual(TOLERANCE)
      }
    })
  }
})
