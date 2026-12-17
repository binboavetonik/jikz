/**
 * A fitted picture holds its arrow tips, as TikZ counts a tip's hull in
 * the bounding box: across the line by half the tip's width, along it
 * no further than the tip's point. Line widths are not counted, as in
 * TikZ.
 */
import { describe, expect, it } from 'vitest'
import { point } from '../../src/core/Point'
import { line } from '../../src/geometry/Line'
import { path } from '../../src/path/Path'
import { picture } from '../../src/picture/Picture'

const STEALTH = { tip: 'stealth', length: 20, width: 16 } as const
const close = (a: readonly number[] | undefined, b: readonly number[]) => {
  expect(a).toBeDefined()
  a!.forEach((v, i) => expect(v, `[${i}] of ${a!.join(', ')}`).toBeCloseTo(b[i]!, 6))
}

describe('a fitted picture', () => {
  it('holds a tip across its line, and not beyond its point', () => {
    const pic = picture()
    pic.edge(point(0, 0), point(100, 0), { arrowEnd: STEALTH })
    close(pic.contentBounds(), [0, -8, 100, 8])
  })

  it('holds tips at both ends, turned with the line', () => {
    const pic = picture()
    pic.edge(point(0, 0), point(0, 100), { arrowStart: STEALTH, arrowEnd: STEALTH })
    close(pic.contentBounds(), [-8, 0, 8, 100])
  })

  it('holds an open tip to its size, outline and all, as PGF draws it', () => {
    const pic = picture()
    pic.edge(point(0, 0), point(100, 0), { arrowEnd: { ...STEALTH, open: true }, style: { strokeWidth: 2 } })
    close(pic.contentBounds(), [0, -8, 100, 8])
  })

  it('sizes a tip by the line it ends, whatever sets its width', () => {
    const thin = picture()
    thin.edge(point(0, 0), point(100, 0), { arrowEnd: 'stealth' })
    const thick = picture()
    thick.scope({ style: 'ultra thick' }, (s) => s.edge(point(0, 0), point(100, 0), { arrowEnd: 'stealth' }))
    expect(thick.contentBounds()![3]).toBeGreaterThan(thin.contentBounds()![3])
  })

  it('holds the tips of a plain line or path, given in its style', () => {
    const pic = picture()
    pic.draw(line(point(0, 0), point(100, 0)), { style: { arrowEnd: STEALTH } })
    pic.draw(path().moveTo(0, 50).curveTo(point(30, 50), point(70, 50), point(100, 50)), { style: { arrowStart: STEALTH } })
    close(pic.contentBounds(), [0, -8, 100, 58])
  })

  it('counts no tip where nothing is stroked', () => {
    const pic = picture()
    pic.edge(point(0, 0), point(100, 0), { arrowEnd: STEALTH, style: { stroke: 'none' } })
    close(pic.contentBounds(), [0, 0, 100, 0])
  })

  it('shows every tip whole in its viewBox', () => {
    const pic = picture()
    pic.edge(point(0, 0), point(100, 0), { arrowEnd: STEALTH })
    expect(pic.toSVG({ fit: true, padding: 0 })).toContain('viewBox="0 -8 100 16"')
  })
})
