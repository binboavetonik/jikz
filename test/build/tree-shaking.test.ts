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
 * and asserts what the output leaves out. If someone reintroduces an
 * import-time side effect (a top-level `registerX(...)`, a module-level
 * mutation of shared state), esbuild will still tree-shake — but
 * consumers' bundlers, trusting `sideEffects: false`, may then DROP
 * that side effect and break arrow tips at runtime. The lazy registry
 * tests in test/render/LazyBuiltins.test.ts guard that half.
 */
import { describe, it, expect } from 'vitest'
import { bundle, BUNDLES } from '../../scripts/bundles'

// How large these bundles are is test/build/bundle-size.test.ts's
// business; here only what they contain.
describe('package is tree-shakeable', () => {
  it('a bare geometry import does not drag in the renderer or the shape registry', async () => {
    const { code } = await bundle(BUNDLES.geometry!)
    expect(code).not.toContain('Unknown shape type')
    expect(code).not.toContain('foreignObject')
  })

  it('`point` alone stays clear of paths and pictures', async () => {
    const { code } = await bundle(BUNDLES.point!)
    expect(code).not.toContain('foreignObject')
    expect(code).not.toContain('circle split')
  })

  it('picture() carries no shape catalogue — shapes are values now', async () => {
    const { code } = await bundle(BUNDLES.picture!)
    expect(code).not.toContain('circle split')
  })

  it('a picture pays only for the set it is handed', async () => {
    const small = await bundle({ 'index.ts': 'picture, basicShapes' })
    expect(small.code).not.toContain('circle split')

    const full = await bundle(BUNDLES['picture with allShapes']!)
    expect(full.code).toContain('circle split')
    expect(full.minified).toBeGreaterThan(small.minified)
  })

  it('a decoration brings its own code and not the renderer', async () => {
    const { code } = await bundle(BUNDLES.decoration!)
    expect(code).not.toContain('foreignObject')
  })
})
