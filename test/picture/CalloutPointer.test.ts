/** Callouts in a picture point at nodes by name, wherever they are put. */
import { describe, expect, it } from 'vitest'
import { point } from '../../src/core/Point'
import { Transform } from '../../src/core/Transform'
import { allShapes } from '../../src/geometry/shapes'
import { defineShape, type ShapeOptions } from '../../src'
import { picture } from '../../src/picture/Picture'

const pic = () => picture({ shapes: allShapes }).node('A', { at: point(200, 100), width: 40, height: 40 })
const shape = 'ellipse callout' as const

describe('callout pointers', () => {
  it('end at the border of a node', () => {
    const p = pic().node('C', { at: point(100, 100), shape, text: 'look', shapeOptions: { pointer: 'A' } })
    expect(p.point('C.pointer')).toEqual(point(180, 100))
  })

  it('end at an anchor, or a place', () => {
    const p = pic()
      .node('C', { at: point(100, 20), shape, text: 'look', shapeOptions: { pointer: 'A.north' } })
      .node('D', { at: point(100, 200), shape: 'cloud callout', text: 'hm', shapeOptions: { pointer: point(40, 150) } })
    expect(p.point('C.pointer')).toEqual(point(200, 80))
    expect(p.point('D.pointer').distanceTo(point(40, 150))).toBeLessThan(1e-9)
  })

  it('follow the callout to where it is placed, and turned', () => {
    const p = pic().node('C', { below: 'A', distance: 60, rotate: 20, shape, text: 'look', shapeOptions: { pointer: 'A' } })
    const tip = p.point('C.pointer')
    expect(tip.x).toBeCloseTo(200)
    expect(tip.y).toBeCloseTo(120)
  })

  it('hold with an anchor put on the place', () => {
    const p = pic().node('C', { at: point(100, 100), anchor: 'east', shape, text: 'look', shapeOptions: { pointer: 'A' } })
    expect(p.point('C.east').distanceTo(point(100, 100))).toBeLessThan(1e-9)
    expect(p.point('C.pointer').x).toBeCloseTo(180)
  })

  it('are written in the coordinates of the scope', () => {
    const p = picture({ shapes: allShapes })
    p.scope({ transform: Transform.translation(50, 0) }, (s) => {
      s.node('C', { at: point(100, 100), shape, text: 'look', shapeOptions: { pointer: point(10, 100) } })
    })
    expect(p.point('C.pointer')).toEqual(point(60, 100))
  })

  it('say which name is unknown', () => {
    expect(() => pic().node('C', { shape, text: 'x', shapeOptions: { pointer: 'B' } })).toThrow(/"?B"?/)
  })

  it('leave the options of other shapes alone', () => {
    let seen: unknown
    const odd = defineShape('odd', (o: ShapeOptions & { pointer?: string }) => {
      seen = o.pointer
      return allShapes.rectangle(o)
    })
    picture({ shapes: { odd } }).node('X', { shape: 'odd', shapeOptions: { pointer: 'nowhere' } })
    expect(seen).toBe('nowhere')
  })
})
