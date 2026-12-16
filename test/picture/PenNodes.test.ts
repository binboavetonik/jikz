/** A pen that meets nodes, and what it drew as a path. */
import { describe, it, expect } from 'vitest'
import { picture, type Picture } from '../../src/picture/Picture'
import { rel } from '../../src/picture/Frame'
import { point } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { basicShapes } from '../../src/geometry/shapes/basic'
import { Transform } from '../../src/core/Transform'
import { snakePath } from '../../src/path/PathDecorations'
import { edge } from '../../src/node/Edge'
import { pathFromSVG } from '../../src/path/svgPath'
import type { Pen } from '../../src/picture/Pen'

/** Circles of radius 10 at A (0,0), B (100,0) and C (100,80). */
function nodes(options: Parameters<typeof picture>[0] = {}): Picture<typeof basicShapes> {
  const pic = picture({ shapes: basicShapes, ...options })
  for (const [name, x, y] of [['A', 0, 0], ['B', 100, 0], ['C', 100, 80]] as const) {
    pic.node(name, { at: point(x, y), shape: 'circle', width: 20, height: 20, minWidth: 0, minHeight: 0 })
  }
  return pic as Picture<typeof basicShapes>
}
const drawn = (draw: (pen: Pen) => Pen) => draw(nodes().pen()).toPath().toSVGPath(3)

describe('a pen at nodes', () => {
  it('stops at a border and sets off from it again, as TikZ does', () => {
    expect(drawn((p) => p.moveTo('A').lineTo('B').lineTo('C'))).toBe('M 10 0 L 90 0 M 100 10 L 100 70')
    expect(drawn((p) => p.moveTo('A').lineTo(50, 0).lineTo(50, 50))).toBe('M 10 0 L 50 0 L 50 50')
    expect(drawn((p) => p.moveTo(0, 50).lineTo('A'))).toBe('M 0 50 L 0 10')
  })

  it('draws through to an anchor, or the centre when asked', () => {
    expect(drawn((p) => p.moveTo('A.center').lineTo('B.west').lineTo('C.north'))).toBe('M 0 0 L 90 0 L 100 70')
  })

  it('corners leave and arrive where they cross the border', () => {
    expect(drawn((p) => p.moveTo('A').hvTo('C'))).toBe('M 10 0 L 100 0 L 100 70')
    expect(drawn((p) => p.moveTo('A').vhTo('C'))).toBe('M 0 10 L 0 80 L 90 80')
  })

  it('a curve aims at its control points', () => {
    expect(drawn((p) => p.moveTo('A').curveTo(point(0, -50), point(100, -50), 'B'))).toBe(
      'M 0 -10 C 0 -50, 100 -50, 100 -10'
    )
    expect(drawn((p) => p.moveTo('A').quadraticTo(point(0, 50), 'B').lineTo(0, 0))).toMatch(/^M 0 10 Q 0 50, 91\./)
  })

  it('`to` leaves and arrives at the angles given, like an edge', () => {
    const pic = nodes()
    const path = pic.pen().moveTo('A').to('B', { out: 270, in: 270 }).toPath()
    expect(path.startPoint!.distanceTo(point(0, -10))).toBeLessThan(1e-9)
    const same = edge(pic.getNode('A')!, pic.getNode('B')!, { out: 270, in: 270 })
    expect(path.toSVGPath(6)).toBe(pathFromSVG(same.toSVGPath()).toSVGPath(6))
  })

  it('close() runs back to the node it began at, or round a plain piece with Z', () => {
    expect(drawn((p) => p.moveTo('A').lineTo('B').lineTo('C').close())).toMatch(/ M 92\.\d+ 73\.\d+ L 7\.\d+ 6\.\d+$/)
    expect(drawn((p) => p.moveTo('A').lineTo('B').lineTo('A').close())).toBe('M 10 0 L 90 0 M 90 0 L 10 0')
    expect(drawn((p) => p.moveTo('A').lineTo('B').moveTo(0, 50).lineTo(9, 50).lineTo(9, 60).close())).toMatch(/Z$/)
  })

  it('labels and places ride what is drawn, and the pen stays in the middle', () => {
    const pic = nodes()
    const pen = pic.pen().moveTo('A').lineTo('B')
    expect(pen.position).toEqual(point(100, 0))
    pen.node('mid', { pos: 0.25 })
    expect(pic.resolve('mid').x).toBeCloseTo(30)
  })

  it('finds borders in a math frame and a moved scope', () => {
    const math = picture({ shapes: basicShapes, frame: 'math', unit: 10 })
    math.node('A', { at: point(0, 0), shape: 'circle', width: 20, height: 20, minWidth: 0, minHeight: 0 })
    expect(math.pen().moveTo('A').lineTo(0, 5).toPath().toSVGPath(3)).toBe('M 0 1 L 0 5')
    math.scope({ transform: Transform.translation(3, 0) }, (s) => {
      expect(s.pen().moveTo('A').lineTo(0, 0).toPath().toSVGPath(3)).toBe('M -2 0 L 0 0')
    })
  })
})

describe('pen.toPath()', () => {
  it('is everything drawn, in the coordinates of the picture', () => {
    const pic = picture({ frame: 'math' })
    const pen = pic.pen({ mode: 'path' }).moveTo(0, 0).lineTo(1, 0).push({ style: { stroke: 'red' } }).lineTo(1, 1)
    expect(pen.toPath().toSVGPath(6)).toBe('M 0 0 L 1 0 M 1 0 L 1 1')
    pic.draw(snakePath(pen.toPath()))
    expect(pic.toSVG({ fit: true })).toContain('C ')
  })

  it('a figure keeps to itself and the line goes on from the pen', () => {
    const pen = picture().pen().moveTo(0, 0).lineTo(10, 0).circle(5).lineTo(20, 0).rectangle(30, 10).close()
    expect(pen.toPath().toSVGPath()).toBe(
      'M 0 0 L 10 0 M 15 0 A 5 5 0 0 1 5 0 A 5 5 0 0 1 15 0 Z M 10 0 L 20 0 M 20 0 L 30 0 L 30 10 L 20 10 Z'
    )
  })
})

describe('relative control points', () => {
  it('the second is a step from the end, as in TikZ', () => {
    const draw = (p: Pen) => p.toPath().toSVGPath()
    expect(draw(picture().pen().moveTo(10, 0).curveTo(rel(0, 20), rel(0, 20), point(50, 0)))).toBe(
      'M 10 0 C 10 20, 50 20, 50 0'
    )
    const smooth = picture().pen().moveTo(0, 0).curveTo(rel(5, 5), rel(-5, 5), point(20, 0)).smoothCurveTo(rel(-5, -5), point(40, 0))
    expect(draw(smooth)).toBe('M 0 0 C 5 5, 15 5, 20 0 C 25 -5, 35 -5, 40 0')
  })
})

describe('a circle runs like an ellipse', () => {
  it('clockwise from the east, closed', () => {
    expect(circle(point(0, 0), 5).toSVGPath()).toBe('M 5 0 A 5 5 0 0 1 -5 0 A 5 5 0 0 1 5 0 Z')
  })
})
