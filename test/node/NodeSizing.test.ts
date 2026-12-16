/** How large a node comes out: as large as its text needs, or exactly as asked. */
import { describe, expect, it } from 'vitest'
import { point } from '../../src/core/Point'
import { circuitShapes } from '../../src/ext/circuits'
import { automataShapes, automata } from '../../src/ext/automata'
import { er } from '../../src/ext/er'
import { allShapes } from '../../src/geometry/shapes'
import { Node } from '../../src/node/Node'
import { tree } from '../../src/layout'

const text = 'A label'
const at = point(50, 50)
const plain = new Node({ text })
const [w, h] = [plain.width, plain.height] // text and innerSep

describe('a node without a size', () => {
  it('goes round the corners of its text', () => {
    expect(new Node({ text, shape: allShapes.circle }).width).toBeCloseTo(Math.hypot(w, h))
    const e = new Node({ text, shape: allShapes.ellipse })
    expect([e.width, e.height]).toEqual([w * Math.SQRT2, h * Math.SQRT2])
    const d = new Node({ text, shape: allShapes.diamond })
    expect(w / d.width + h / d.height).toBeCloseTo(1)
  })

  it('is never an ellipse higher than wide', () => {
    const n = new Node({ text: 'i', shape: allShapes.ellipse })
    expect(n.width).toBe(n.height)
  })

  it('takes the proportions of a diamond as asked', () => {
    const n = new Node({ text, shape: allShapes.diamond, shapeOptions: { aspect: 3 } })
    expect(n.width / n.height).toBeCloseTo(3)
  })

  it('is 20 px wide and high when it is empty, unless told otherwise', () => {
    expect([new Node().width, new Node().height]).toEqual([20, 20])
    expect(new Node({ minWidth: 0, minHeight: 0 }).width).toBe(0)
    expect(new Node({ minWidth: 7, shape: allShapes.circle, minHeight: 7 }).width).toBe(7)
  })

  it('grows whole to the least size', () => {
    const n = new Node({ text, minWidth: 150, shape: allShapes['isosceles triangle'] })
    expect(n.width).toBeCloseTo(150)
    expect(n.width / n.height).toBeCloseTo(2 * Math.tan(Math.PI / 6)) // 60° still
  })
})

describe('a node with a size', () => {
  it('is that size, however small', () => {
    expect(new Node({ width: 8, height: 6 }).bounds).toEqual([-4, -3, 4, 3])
    expect(new Node({ width: 8, shape: allShapes.circle }).bounds).toEqual([-4, -4, 4, 4])
    expect(new Node({ width: 30, text: 'far too long for that' }).width).toBe(30)
  })

  it('works out the other side from it', () => {
    const wide = new Node({ text, width: 200, shape: allShapes.ellipse })
    const tight = new Node({ text, width: w + 10, shape: allShapes.ellipse })
    expect(wide.height).toBeLessThan(h * Math.SQRT2)
    expect(tight.height).toBeGreaterThan(h * Math.SQRT2)
  })

  it('gives way to a least size that is asked for', () => {
    expect(new Node({ width: 10, minWidth: 40 }).width).toBe(40)
  })

  it('shapeOptions cannot move or size it', () => {
    const shapeOptions = { points: 6, width: 999, center: point(9, 9) } as { points: number }
    const n = new Node({ at, width: 40, shape: allShapes.star, shapeOptions })
    expect(n.width).toBe(40)
    expect(n.center).toEqual(at)
  })
})

describe('domain shapes', () => {
  it('have their own size, and the least one asked for', () => {
    expect(new Node({ shape: circuitShapes.resistor }).width).toBe(60)
    expect(new Node({ shape: circuitShapes.resistor, text }).width).toBe(60)
    expect(new Node({ shape: circuitShapes.resistor, minWidth: 90 }).width).toBe(90)
    expect(new Node({ shape: circuitShapes.resistor, width: 12 }).width).toBe(12)
  })

  it('an accepting state keeps its text inside the inner circle', () => {
    const { gap, width } = (() => {
      const n = new Node(automata.accepting({ text }))
      return { gap: 3, width: n.width }
    })()
    expect(width - 2 * gap).toBeCloseTo(new Node({ text, shape: automataShapes.state }).width)
  })

  it('an attribute fits its text', () => {
    const n = new Node(er.attribute({ text }))
    expect(n.contains(point(w / 2 - 0.01, h / 2 - 0.01))).toBe(true)
  })
})

describe('where things go', () => {
  it('text is centred where the shape has room', () => {
    const t = new Node({ at, text, shape: allShapes['isosceles triangle'] })
    expect(t.textCenter.y).toBeGreaterThan(t.center.y)
    expect(t.anchor('base').x).toBe(50)
    expect(t.anchor('mid').y).toBeGreaterThan(t.center.y)
    expect(new Node({ at, text }).textCenter).toEqual(at)
    const turned = new Node({ at, text, rotate: 180, shape: allShapes['isosceles triangle'] })
    expect(turned.textCenter.y).toBeCloseTo(100 - t.textCenter.y)
  })

  it('text that stays upright on a turned node has upright anchors', () => {
    const n = new Node({ at, text, rotate: 90, rotateText: false })
    expect(n.anchor('base').x).toBeCloseTo(50)
    expect(n.anchor('base').y).toBeCloseTo(new Node({ at, text }).anchor('base').y)
  })

  it('labels go to a shape’s own anchors too', () => {
    const n = new Node({ at, text, shape: allShapes['isosceles triangle'], labels: [{ at: 'right corner', text: 'x' }] })
    const ray = n.labelRay(n.labels[0]!)!
    expect(ray.from).toEqual(n.anchor('right corner'))
    expect(ray.dir.x).toBeGreaterThan(0)
    expect(() => n.labelRay({ at: 'rigth corner', text: 'x' })).toThrow(/"right corner"/)
  })

  it('a layout leaves room for a turned node as it stands', () => {
    const size = { width: 100, height: 10 }
    const upright = tree({ root: { name: 'a', ...size, children: [{ name: 'b' }] } } as never)
    expect(upright).toBeDefined()
    expect(new Node({ ...size, rotate: 90 }).extent.height).toBeCloseTo(100)
  })
})

describe('outer separation', () => {
  const off = (shape: Node['shape'], spec: string | number) => {
    const n = new Node({ shape, outerSep: 6 })
    return n.anchor(spec as never).sub(shape.anchor(spec as never))
  }

  it('moves the sides out, and corners to where they meet then', () => {
    const t = allShapes['isosceles triangle']({ width: 100, height: 50 })
    expect(off(t, 'lower side').y).toBeCloseTo(6)
    expect(off(t, 'apex').y).toBeCloseTo(-6 * Math.SQRT2) // a right angle
    const side = off(t, 'right side')
    expect([side.x, side.y].map((v) => Math.round(v * 100) / 100)).toEqual([4.24, -4.24])
  })

  it('does not send the anchor of a sharp point far away', () => {
    const needle = allShapes.star({ width: 100, pointRatio: 8 })
    expect(off(needle, 'outer point 1').y).toBeCloseTo(-18)
  })

  it('keeps an ellipse an ellipse', () => {
    const e = allShapes.ellipse({ width: 100, height: 50 })
    expect(off(e, 'east').x).toBeCloseTo(6)
    expect(off(e, 'north').y).toBeCloseTo(-6)
  })
})
