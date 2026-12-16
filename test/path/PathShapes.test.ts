/** decorations.shapes and decorations.footprints as marks along a path. */
import { describe, it, expect } from 'vitest'
import { shapesAlongPath, footprints, FOOT_ARTWORK } from '../../src/path/PathShapes'
import { line } from '../../src/geometry/Line'
import { point } from '../../src/core/Point'
import { mm } from '../../src/core/units'
import { picture } from '../../src/picture/Picture'
import { markPath } from '../../src/path/MarkedPath'
import { pathFromSVG } from '../../src/path/svgPath'

describe('shapesAlongPath', () => {
  it('puts them 2.5mm apart by default', () => {
    const [a, b] = shapesAlongPath(line(point(0, 0), point(100, 0)), { shape: 'stealth' }).marks
    expect(b!.point.x - a!.point.x).toBeCloseTo(mm(2.5))
  })

  it('places one shape every sep px from start to end', () => {
    const mp = shapesAlongPath(line(point(0, 0), point(100, 0)), { shape: { plotMark: 'square', size: 4 }, sep: 25 })
    expect(mp.marks.map((m) => m.point.x)).toEqual([0, 25, 50, 75, 100])
    const trimmed = shapesAlongPath(line(point(0, 0), point(100, 0)), { shape: 'stealth', sep: 25, trim: true })
    expect(trimmed.marks.map((m) => m.point.x)).toEqual([25, 50, 75])
    expect(trimmed.marks[0]!.angle).toBe(0)
  })
})

describe('footprints', () => {
  it('alternates sides every half stride, toed out', () => {
    const mp = footprints(line(point(0, 0), point(120, 0)), { stride: 60, sep: 8, angle: 10 })
    const xs = mp.marks.map((m) => m.point.x).sort((a, b) => a - b)
    expect(xs).toEqual([0, 30, 60, 90, 120])
    const left = mp.marks.filter((m) => m.refY > 0)
    const right = mp.marks.filter((m) => m.refY < 0)
    expect(left.length).toBe(3)
    expect(right.length).toBe(2)
    expect(left[0]!.d).not.toBe(right[0]!.d) // pre-rotated ±angle
    expect(Object.keys(FOOT_ARTWORK)).toEqual(['human', 'bird', 'gnome'])
  })

  const guide = line(point(0, 20), point(100, 20))

  it('stand in for the path, in the style it would have had', () => {
    const draw = (style: object) => picture().draw(footprints(guide), { style }).toSVG({ width: 100, height: 40 })
    const filled = draw({ stroke: 'none', fill: '#334155' })
    expect(filled).not.toContain('M 0 20 L 100 20')
    expect(filled.match(/<path/g)!.length).toBe(6)
    expect(filled.match(/fill="#334155"/g)!.length).toBe(6)
    // Without a fill they take the line's colour.
    expect(draw({ stroke: '#dc2626' }).match(/fill="#dc2626" stroke="none"/g)!.length).toBe(6)
  })

  it('markPath keeps the path under its marks', () => {
    const svg = picture().draw(markPath(guide, { mark: 'to', at: 0.5 })).toSVG({ width: 100, height: 40 })
    expect(svg).toContain('d="M 0 20 L 100 20"')
  })

  it('a left foot mirrors the right one', () => {
    const [right, left] = [-1, 1].map((s) => footprints(guide, { angle: 0 }).marks.find((m) => Math.sign(m.refY) === s)!)
    expect(left!.d).toBe(pathFromSVG(right!.d).scale(1, -1).toSVGPath())
  })
})
