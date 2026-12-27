/**
 * The playground of the docs site: its compiler, its links, and that its
 * frame offers every entry of the package.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compile } from '../../docs/.vitepress/playground/compile'
import { decode, encode, MAX_SHARED } from '../../docs/.vitepress/playground/share'
import { STARTER } from '../../docs/.vitepress/playground/starter'
import { SUBPATHS } from '../../scripts/aliases'
import { demos } from '../../examples/manifest'

const ROOT = join(__dirname, '../..')

/** Runs compiled code whose loops may take `max` turns in all. */
function run(source: string, max = 1000): Record<string, unknown> {
  const exports: Record<string, unknown> = {}
  let turns = 0
  const tick = () => {
    if (++turns > max) throw new Error('stopped')
  }
  new Function('require', 'exports', '__tick', compile(source))(() => ({}), exports, tick)
  return exports
}

describe('compile', () => {
  it('compiles the starter and every example', () => {
    for (const source of [STARTER, ...demos.map((d) => d.source)]) {
      const code = compile(source)
      expect(() => new Function('require', 'exports', '__tick', code)).not.toThrow()
    }
  })

  it('keeps every line on its line', () => {
    const source = `import type { Point } from '@ozan.e/jikz'\ntype A = {\n  b: number\n}\nfor (const a of [1])\n  throw new Error('here')\n`
    const line = compile(source).split('\n').findIndex((l) => l.includes("'here'"))
    expect(line).toBe(5)
  })

  it.each([
    ['for', 'for (let i = 0; i < 5; ) {}'],
    ['for without a body', 'for (;;);'],
    ['while', 'while (true) {}'],
    ['do', 'do {} while (true)'],
    ['for of', 'function* f() { let i = 0; while (i < 1e9) yield i++ }\nfor (const x of f());'],
    ['nested, without braces', 'for (let i = 0; i < 1; i++) while (true);'],
  ])('stops an endless loop: %s', (_name, source) => {
    expect(() => run(source)).toThrow('stopped')
  })

  it('leaves what loops do alone', () => {
    const source = `
      const out: string[] = []
      outer: for (let i = 0; i < 4; i++) {
        for (const c of 'ab') {
          if (i === 1) continue outer
          if (i === 3) break outer
          out.push(c + i)
        }
      }
      for (const k in { x: 1, y: 2 }) out.push(k)
      let n = 0
      do n++; while (n < 3)
      while (n < 5) n++
      export default [...out, n]
    `
    expect(run(source).default).toEqual(['a0', 'b0', 'a2', 'b2', 'x', 'y', 5])
  })
})

describe('links', () => {
  it('bring back what was shared, in characters a URL takes', async () => {
    for (const source of [STARTER, '', 'const π = "→ 👋"', ...demos.slice(0, 10).map((d) => d.source)]) {
      const text = await encode(source)
      expect(text).toMatch(/^[\w-]*$/)
      expect(await decode(text)).toBe(source)
    }
  })

  it('refuse what is damaged or too long', async () => {
    await expect(decode('not!base64')).rejects.toThrow()
    await expect(decode('AAAAAAAA')).rejects.toThrow()
    await expect(decode(await encode('x'.repeat(MAX_SHARED + 1)))).rejects.toThrow('too long')
  })
})

describe('what it offers', () => {
  it('every entry of the package can be imported', () => {
    const runtime = readFileSync(join(ROOT, 'docs/.vitepress/playground/runtime.ts'), 'utf8')
    const offered = /const subpaths = \{([^}]*)\}/.exec(runtime)![1]!.split(',').map((s) => s.trim())
    expect(offered.sort()).toEqual(Object.keys(SUBPATHS).sort())
  })

  it('the README shows what it opens with', () => {
    const code = (s: string) => s.slice(s.indexOf('picture({'), s.indexOf("label: 'done' })"))
    expect(code(STARTER)).not.toBe('')
    expect(code(readFileSync(join(ROOT, 'README.md'), 'utf8'))).toBe(code(STARTER))
  })
})
