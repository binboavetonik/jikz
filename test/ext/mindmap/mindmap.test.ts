/** mindmap — concepts by level, fanned children, connection bars. */
import { describe, it, expect } from 'vitest'
import { mindmap, connectionBar, CONCEPT_LEVELS, type ConceptSpec } from '../../../src/ext/mindmap'
import { picture } from '../../../src/picture/Picture'
import { point } from '../../../src/core/Point'
import { Transform } from '../../../src/core/Transform'
import { cm } from '../../../src/core/units'

describe('mindmap', () => {
  it('sizes concepts by level and fans children out', () => {
    expect(CONCEPT_LEVELS[0]!.size).toBeCloseTo(cm(4))
    expect(CONCEPT_LEVELS[1]!.distance).toBeCloseTo(cm(5))
    const pic = picture()
    const names = mindmap(pic, {
      text: 'root', color: '#dc2626',
      children: [
        { text: 'a', color: '#2563eb', children: [{ text: 'a1' }, { text: 'a2' }] },
        { text: 'b' },
      ],
    }, { at: point(0, 0), scale: 0.1, name: 'm' })
    expect(names).toEqual(['m', 'm-1', 'm-1-1', 'm-1-2', 'm-2'])
    expect(pic.getNode('m')!.width).toBeCloseTo(cm(4) * 0.1)
    expect(pic.getNode('m-1')!.width).toBeCloseTo(cm(2.25) * 0.1)
    // two root children: opposite each other, one level distance out
    expect(pic.resolve('m-1').distanceTo(point(0, 0))).toBeCloseTo(cm(5) * 0.1)
    expect(pic.resolve('m-2').distanceTo(point(0, 0))).toBeCloseTo(cm(5) * 0.1)
    expect(pic.resolve('m-1').add(pic.resolve('m-2')).length).toBeCloseTo(0)
    // grandchildren fan ±30° about a's outward direction, at the level-2 distance
    expect(pic.resolve('m-1-1').distanceTo(pic.resolve('m-1'))).toBeCloseTo(cm(2.9) * 0.1)
    const svg = pic.toSVG({ fit: true })
    expect(svg.match(/<linearGradient/g)).toHaveLength(4) // one bar per child
    expect(svg).toContain('stop-color="#dc2626"')
    expect(svg).toContain('stop-color="#2563eb"')
  })

  it('all bars are under all concepts, and each goes from parent to child', () => {
    const pic = picture()
    mindmap(pic, { text: 'r', children: [{ text: 'a', children: [{ text: 'b' }] }] }, { at: point(0, 0), name: 'm' })
    const kinds = pic.items.map((i) => i.kind)
    expect(kinds).toEqual(['bare', 'bare', 'node', 'node', 'node'])
    const [first] = pic.items
    const xs = (first as { obj: { bounds: readonly number[] } }).obj.bounds
    expect(xs[1]).toBeGreaterThan(pic.getNode('m')!.center.y)
    expect(xs[1]).toBeLessThan(pic.getNode('m')!.shape.bounds[3]!)
    expect(xs[3]).toBeGreaterThan(pic.getNode('m-1')!.shape.bounds[1]!)
    expect(xs[3]).toBeLessThan(pic.getNode('m-1')!.center.y)
  })

  it('names go by place, unless given; texts are no names', () => {
    const spec = {
      text: 'Maths',
      children: [
        { text: 'Examples', children: [{ text: 'Examples' }] },
        { text: 'Node.js', name: 'js', children: [{ text: 'Examples' }, { text: '', name: 'last' }] },
      ],
    }
    expect(mindmap(picture(), spec, { at: point(0, 0), name: 'm' })).toEqual(['m', 'm-1', 'm-1-1', 'js', 'js-1', 'last'])
    expect(mindmap(picture(), { ...spec, name: 'own' }, { at: point(0, 0), name: 'm' })[0]).toBe('own')
    // With no name to go by, only what has its own gets one.
    const pic = picture()
    expect(mindmap(pic, spec, { at: point(0, 0) })).toEqual(['js', 'js-1', 'last'])
    expect(pic.items.filter((i) => i.kind === 'node')).toHaveLength(6)
    // Two maps in a picture get on.
    mindmap(pic, { text: 'Maths' }, { at: point(0, 900), name: 'other' })
    expect(() => mindmap(pic, { text: 'x' }, { at: point(0, 0), name: 'other' })).toThrow(/already exists/)
  })

  it('has TikZ\'s four levels under the root, and the last goes on', () => {
    expect(CONCEPT_LEVELS).toHaveLength(5)
    const deep = (n: number): ConceptSpec => ({ text: `${n}`, children: n ? [deep(n - 1)] : [] })
    const pic = picture()
    const names = mindmap(pic, deep(6), { at: point(0, 0), name: 'm' })
    const sizes = [4, 2.25, 1.75, 1.15, 0.9, 0.9, 0.9]
    const gaps = [5, 2.9, 2.4, 1.85, 1.85, 1.85]
    names.forEach((n, i) => {
      expect(pic.getNode(n)!.width, n).toBeCloseTo(cm(sizes[i]!))
      if (i) expect(pic.resolve(n).distanceTo(pic.resolve(names[i - 1]!)), n).toBeCloseTo(cm(gaps[i - 1]!))
    })
  })

  it('goes where a layout would: down the page unless told, in any frame or scope', () => {
    const spec = { text: 'r', children: [{ text: 'a' }] }
    const draw = (pic: ReturnType<typeof picture>, at = point(0, 0), options = {}) => {
      mindmap(pic, spec, { at, name: 'm', ...options })
      return pic
    }
    const down = draw(picture())
    expect(down.resolve('m-1').y).toBeGreaterThan(0)
    expect(draw(picture(), point(0, 0), { grow: -90 }).resolve('m-1').y).toBeLessThan(0)
    const math = draw(picture({ frame: 'math', unit: 10 }), point(3, 2))
    expect(math.getNode('m')!.center).toMatchObject({ x: 30, y: -20 })
    expect(math.getNode('m-1')!.center.y - math.getNode('m')!.center.y).toBeCloseTo(down.resolve('m-1').y)
    const scoped = picture().scope({ transform: Transform.translation(70, 0) }, (s) => {
      mindmap(s, spec, { at: point(0, 0), name: 'm' })
    })
    expect(scoped.resolve('m-1').x).toBeCloseTo(70)
  })

  it('connectionBar spans the two circles and carries the gradient', () => {
    const { path, gradient } = connectionBar({ center: point(0, 0), radius: 20 }, { center: point(100, 0), radius: 10 }, { from: '#000', to: '#fff' })
    const xs = path.allPoints.map((p) => p.x)
    expect(Math.min(...xs)).toBeGreaterThan(15)
    expect(Math.max(...xs)).toBeLessThan(95)
    expect(gradient.stops[0]!.color).toBe('#000')
    expect(path.isClosed).toBe(true)
  })
})
