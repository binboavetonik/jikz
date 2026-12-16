/**
 * Tree-shaking guard.
 *
 * package.json declares `"sideEffects": false`, which promises bundlers
 * that importing any module of this package has no observable effect
 * beyond its exports — so anything a consumer doesn't import can be
 * dropped. That promise holds because shapes and fill patterns are plain
 * values (a picture is handed the set it uses), and the two tables that
 * remain — arrow tips and path decorations — fill on FIRST USE
 * (`ensureBuiltins()` in render/ArrowTip and path/PathDecorations), not
 * at import time.
 *
 * This test bundles small imports with esbuild against the live source
 * and asserts the output stays small. If someone reintroduces an
 * import-time side effect (a top-level `registerX(...)`, a module-level
 * mutation of shared state), esbuild will still tree-shake — but
 * consumers' bundlers, trusting `sideEffects: false`, may then DROP
 * that side effect and break arrow tips at runtime. The lazy registry
 * tests in test/render/LazyBuiltins.test.ts guard that half.
 */
import { describe, it, expect } from 'vitest'
import { build } from 'esbuild'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

async function bundle(named: string, from: Record<string, string> = {}): Promise<{ bytes: number; code: string }> {
  const imports = Object.entries({ 'index.ts': named, ...from })
  const result = await build({
    stdin: {
      contents: `${imports.map(([file, names]) => `import { ${names} } from './src/${file}'`).join('\n')}
console.log(${imports.map(([, names]) => names).join(', ')})\n`,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
    logLevel: 'silent',
  })
  const code = result.outputFiles[0]!.text
  return { bytes: Buffer.byteLength(code), code }
}

describe('package is tree-shakeable', () => {
  it('a bare geometry import does not drag in the renderer or the shape registry', async () => {
    const { bytes, code } = await bundle('point, circle, intersectLineCircle')
    // ~5 kB today; the unshaken library is ~150 kB. Generous headroom so
    // ordinary growth of the geometry package doesn't trip it.
    expect(bytes, `bundle is ${bytes} bytes`).toBeLessThan(40_000)
    expect(code).not.toContain('Unknown shape type')
    expect(code).not.toContain('foreignObject')
  })

  it('`point` alone is a few kilobytes', async () => {
    const { bytes } = await bundle('point')
    expect(bytes, `bundle is ${bytes} bytes`).toBeLessThan(8_000)
  })

  it('picture() carries no shape catalogue — shapes are values now', async () => {
    const { bytes, code } = await bundle('picture, point')
    // The renderer core, without 33 shapes welded on by a global table.
    // 140k since 0.11: scopes map geometry themselves (affine frames),
    // arrow tips are fitted to their line, and shapes to their text.
    expect(bytes, `bundle is ${bytes} bytes`).toBeLessThan(140_000)
    expect(code).not.toContain('circle split')
  })

  it('a picture pays only for the set it is handed', async () => {
    const small = await bundle('picture, basicShapes')
    expect(small.code).not.toContain('circle split')

    const full = await bundle('picture', { 'shapes.ts': 'allShapes' })
    expect(full.code).toContain('circle split')
    expect(full.bytes).toBeGreaterThan(small.bytes)
  })

  it('a decoration brings its own code and not the renderer', async () => {
    const { bytes, code } = await bundle('line', { 'decorations.ts': 'snakePath' })
    expect(bytes, `bundle is ${bytes} bytes`).toBeLessThan(45_000)
    expect(code).not.toContain('foreignObject')
  })
})
