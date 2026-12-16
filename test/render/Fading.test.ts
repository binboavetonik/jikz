/** Fadings — TikZ `path fading` / `scope fading` as SVG masks. */
import { describe, it, expect } from 'vitest'
import { picture } from '../../src/picture/Picture'
import { point } from '../../src/core/Point'
import { rect } from '../../src/geometry/Rectangle'
import { circle } from '../../src/geometry/Circle'
import { line } from '../../src/geometry/Line'
import { normalizeFading, FADING_NAMES } from '../../src/render/Fading'

describe('fadings', () => {
  it('named fadings are pgf’s ramps', () => {
    expect(FADING_NAMES).toContain('circle with fuzzy edge')
    expect(normalizeFading('west').stops.map((s) => s.opacity)).toEqual([0, 0, 1, 1])
    expect(normalizeFading('fade out')).toMatchObject({ type: 'radial', stops: [{ offset: 0, opacity: 1 }, { offset: 1, opacity: 0 }] })
    expect(() => normalizeFading('nope' as never)).toThrow(expect.objectContaining({ code: 'unknown-name', message: expect.stringContaining('Unknown fading') }))
  })

  /** The area a mask covers, as x, y, width, height. */
  const area = (svg: string) => {
    const mask = svg.match(/<mask [^>]*>/)![0]
    return ['x', 'y', 'width', 'height'].map((a) => Number(mask.match(new RegExp(` ${a}="([^"]+)"`))![1]))
  }
  const ramp = (svg: string) => svg.match(/gradientTransform="([^"]+)"/)![1]

  it('a style fading becomes a mask over the item’s box, shared by equal items', () => {
    const faded = (x: number, color: string) => [circle(point(x, 25), 20), { style: { fill: color, stroke: 'none', fading: 'east' } }] as const
    const svg = picture()
      .fill(...faded(150, '#2563eb'))
      .fill(...faded(150, '#dc2626'))
      .fill(circle(point(200, 25), 20), { style: { fill: '#dc2626', fading: { type: 'radial', stops: [{ offset: 0, opacity: 1 }, { offset: 1, opacity: 0.2 }] } } })
      .toSVG({ width: 240, height: 50 })
    expect(svg.match(/<mask /g)).toHaveLength(2)
    expect(svg).toMatch(/<mask [^>]*maskContentUnits="userSpaceOnUse" maskUnits="userSpaceOnUse"/)
    expect(svg).toContain('stop-color="#ffffff" stop-opacity="0"')
    expect(svg.match(/ mask="url\(#jikz-fading-/g)).toHaveLength(3)
    expect(ramp(svg)).toBe('matrix(40 0 0 40 130 5)')
    expect(svg).toMatch(/<radialGradient[^>]*>.*stop-opacity="0.2"/)
  })

  it('what sticks out of the box is not cut off: the line and the arrow tips', () => {
    const [x, y, width, height] = area(picture().draw(rect(0, 0, 60, 30), { style: { strokeWidth: 6, fading: 'east' } }).toSVG())
    expect(x).toBeLessThan(-3)
    expect(y).toBeLessThan(-3)
    expect(x! + width!).toBeGreaterThan(63)
    expect(y! + height!).toBeGreaterThan(33)
  })

  it('a flat line fades too: along itself, or over its width', () => {
    const flat = (fading: 'west' | 'south') =>
      picture().draw(line(point(0, 25), point(80, 25)), { style: { strokeWidth: 6, fading } }).toSVG()
    for (const svg of [flat('west'), flat('south')]) {
      expect(ramp(svg)).toBe('matrix(80 0 0 6 0 22)')
      expect(area(svg)[3]).toBeGreaterThan(6)
    }
  })

  it('a scope fading masks the whole group', () => {
    const pic = picture()
    pic.scope({ fading: 'south' }, (s) => s.fill(rect(0, 0, 10, 10)).fill(rect(20, 0, 10, 10)))
    const svg = pic.toSVG({ width: 40, height: 10 })
    expect(svg).toMatch(/<g mask="url\(#jikz-fading-\w+\)">/)
    expect(svg).toContain('maskUnits="objectBoundingBox"')
    expect(svg.match(/mask=/g)).toHaveLength(1)
  })
})
