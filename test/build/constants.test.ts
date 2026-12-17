/**
 * What the entries export besides functions and classes: tables that no
 * one can change for the next picture, and constants whose type does not
 * promise their value.
 */
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { PACKAGES, SUBPATHS } from '../../scripts/aliases'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

/** The places in a value that can still be written to. */
function writable(value: unknown, at: string): string[] {
  if (value === null || typeof value !== 'object') return []
  const inside = Object.entries(value).flatMap(([key, v]) => writable(v, `${at}.${key}`))
  return Object.isFrozen(value) ? inside : [at, ...inside]
}

describe('exported tables are frozen, all the way down', () => {
  it.each(Object.entries({ '': 'src/index.ts', ...SUBPATHS, ...PACKAGES }))('/%s', async (_, file) => {
    const entry = (await import(join(ROOT, file))) as Record<string, unknown>
    expect(Object.entries(entry).flatMap(([name, value]) => writable(value, name))).toEqual([])
  })
})

it('a constant is typed number or string, not by its value', () => {
  const report = readFileSync(join(ROOT, 'api-report/jikz.api.md'), 'utf8')
  const literal = [...report.matchAll(/^(?:@\w+ )?const (\w+): (?:-?\d|")/gm)].map((m) => m[1])
  // A class name in the output is a promise: style sheets select by it.
  expect(literal).toEqual(['PANZOOM_VIEWPORT_CLASS'])
})
