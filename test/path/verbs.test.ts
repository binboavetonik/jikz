/** A path and a pen are written with the same verbs and arguments. */
import { describe, expect, it } from 'vitest'
import { arcFromRadius, path, picture, point, type Path } from '../../src/index'

const d = (draw: (pen: ReturnType<ReturnType<typeof picture>['pen']>) => { toPath(): Path }, frame: 'screen' | 'math' = 'screen') =>
  draw(picture({ frame, unit: 1 }).pen({ mode: 'path' })).toPath().toSVGPath(6)

describe('verbs', () => {
  it('take a point or x and y', () => {
    const points = path()
      .moveTo(point(1, 2)).lineTo(point(3, 4)).to(point(5, 6), { bend: 20 }).hvTo(point(9, 9)).vhTo(point(1, 1))
      .rectangle(point(4, 4)).grid(point(6, 6), { step: 1 }).arcTo(point(9, 6), { radius: 2 })
    const numbers = path()
      .moveTo(1, 2).lineTo(3, 4).to(5, 6, { bend: 20 }).hvTo(9, 9).vhTo(1, 1)
      .rectangle(4, 4).grid(6, 6, { step: 1 }).arcTo(9, 6, { radius: 2 })
    expect(numbers.toSVGPath()).toBe(points.toSVGPath())
    expect(d((pen) => pen
      .moveTo(1, 2).lineTo(3, 4).to(5, 6, { bend: 20 }).hvTo(9, 9).vhTo(1, 1)
      .rectangle(4, 4).grid(6, 6, { step: 1 }).arcTo(9, 6, { radius: 2 }))).toBe(numbers.toSVGPath(6))
  })
})

describe('arcTo', () => {
  it('goes the shorter way round, clockwise', () => {
    expect(path().moveTo(0, 0).arcTo(10, 0, { radius: 8 }).toSVGPath()).toBe('M 0 0 A 8 8 0 0 1 10 0')
    expect(path().moveTo(0, 0).arcTo(10, 0, { xRadius: 8, yRadius: 4, rotation: 30, largeArc: true, clockwise: false }).toSVGPath())
      .toBe('M 0 0 A 8 4 30 1 0 10 0')
  })

  it('is the arc arcFromRadius makes', () => {
    for (const largeArc of [false, true]) for (const clockwise of [false, true]) {
      const drawn = path().moveTo(0, 0).arcTo(10, 0, { radius: 8, largeArc, clockwise })
      const arc = arcFromRadius(point(0, 0), point(10, 0), 8, { largeArc, clockwise })!
      for (const t of [0.2, 0.5, 0.9]) expect(drawn.pointAt(t).distanceTo(arc.pointAt(t))).toBeLessThan(0.05)
    }
  })

  it('is clockwise on the page in a picture whose y goes up, too', () => {
    for (const frame of ['screen', 'math'] as const) {
      const pic = picture({ frame, unit: 1 })
      pic.pen().moveTo(0, 0).arcTo(10, 0, { radius: 5 })
      const [, flags] = /A 5 5 0 (\d \d) 10 -?0/.exec(pic.toSVG({ width: 20, height: 20 }))!
      expect(flags).toBe('0 1') // left to right over the top
    }
  })
})

it('an edge bends by a side or by degrees', () => {
  const curve = (bend: number | 'left' | 'right') =>
    picture().node('A', { at: point(0, 0) }).node('B', { at: point(99, 0) }).edge('A', 'B', { bend }).toSVG({ width: 100, height: 100 })
  expect(curve('left')).toBe(curve(30))
  expect(curve('right')).toBe(curve(-30))
})
