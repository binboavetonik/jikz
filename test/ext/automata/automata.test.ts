/** Automata — pinned against tikzlibraryautomata.code.tex. */
import { describe, it, expect } from 'vitest'
import {
  automataShapes, automata, initialArrow, acceptingArrow, DoubleCircle,
  STATE_MIN_SIZE, INITIAL_DISTANCE, INITIAL_TEXT, ACCEPTING_GAP,
} from '../../../src/ext/automata'
import { picture } from '../../../src/picture/Picture'
import { point } from '../../../src/core/Point'
import { em, ex } from '../../../src/core/units'

describe('automata', () => {
  it('state is a 2.5em circle; accepting a double circle; output a split', () => {
    expect(STATE_MIN_SIZE).toBe(em(2.5))
    expect(STATE_MIN_SIZE).toBe(35)
    const pic = picture({ shapes: automataShapes })
      .node('q0', automata.state({ at: point(50, 50) }))
      .node('q1', automata.state({ at: point(150, 50), text: 'q1', accepting: true }))
      .node('q2', automata.state({ at: point(250, 50), text: 'q2', output: 'out' }))
    expect(pic.getNode('q0')!.width).toBe(STATE_MIN_SIZE)
    expect(pic.getNode('q1')!.shape).toBeInstanceOf(DoubleCircle)
    const svg = pic.toSVG({ width: 300, height: 100 })
    // the accepting ring: two circle subpaths in one path, gap px apart
    const r = pic.getNode('q1')!.width / 2 // text-sized, above the 2.5em floor
    const ring = (radius: number) => [150 + radius, radius].map((v) => Number(v.toFixed(6)))
    const [[x, y], [x2, y2]] = [ring(r), ring(r - ACCEPTING_GAP)]
    expect(svg).toContain(`M ${x} 50 A ${y} ${y} 0 0 1`)
    expect(svg).toContain(`M ${x2} 50 A ${y2} ${y2}`)
    expect(svg).toContain('>out<')
  })

  it('initialArrow draws an arrow from 3ex outside with "start" at its tail', () => {
    const pic = picture({ shapes: automataShapes }).node('q0', automata.state({ at: point(100, 100) }))
    initialArrow(pic, 'q0')
    expect(INITIAL_DISTANCE).toBeCloseTo(ex(3))
    const svg = pic.toSVG({ fit: true })
    const tailX = 100 - STATE_MIN_SIZE / 2 - INITIAL_DISTANCE
    expect(svg).toMatch(new RegExp(`<path d="M ${String(tailX).slice(0, 6)}[\\d]* 100 L 81.5 100"[^>]*marker-end`))
    expect(svg).toContain(`>${INITIAL_TEXT}<`)
    expect(svg.indexOf('marker-end')).toBeGreaterThan(svg.indexOf('<g>')) // after the node
  })

  it('initial where and text, and acceptingArrow, follow TikZ', () => {
    const pic = picture({ shapes: automataShapes })
      .node('a', automata.state({ at: point(100, 100) }))
      .node('b', automata.accepting({ at: point(200, 100) }))
    initialArrow(pic, 'a', { where: 'above', text: 'go', edge: { style: { stroke: '#dc2626' } } })
    acceptingArrow(pic, 'b', { text: 'yes' })
    const svg = pic.toSVG({ fit: true })
    expect(svg).toContain('>go<')
    expect(svg).toContain('>yes<')
    expect(svg).toMatch(/L 100 81.5"[^>]*stroke="#dc2626"/) // arrives at the top border, less the tip’s 1px
    expect(svg).toMatch(/M 217.5 100 L 234.58[\d]* 100/) // leaves the right border outward
  })

  it('works in a math-frame picture', () => {
    const pic = picture({ shapes: automataShapes, frame: 'math', unit: 10 })
      .node('q', automata.state({ at: point(1, 1) }))
    initialArrow(pic, 'q', { where: 'below' })
    const svg = pic.toSVG({ fit: true })
    // below on the page = larger screen y than the node's bottom border (-10 + 17.5)
    expect(svg).toMatch(/M 10 25\.58[\d]* L 10 8\.5/)
  })

  it('a state is 2.5em of its own font, and the arrows go by the font of labels', () => {
    const pic = picture({ shapes: automataShapes, every: { text: { fontSize: 10 } } })
      .node('a', automata.state({ at: point(0, 0) }))
      .node('b', automata.accepting({ at: point(100, 0), textStyle: { fontSize: 20 } }))
      .node('c', automata.state({ at: point(200, 0), width: 12 }))
    expect(['a', 'b', 'c'].map((n) => pic.getNode(n)!.width)).toEqual([25, 50, 12])
    initialArrow(pic, 'a')
    const svg = pic.toSVG({ fit: true })
    expect(svg).toMatch(/M -25\.41[\d]* 0 L -13\.5 0/) // 12.5 + 3ex of 10px
    expect(svg).toMatch(/font-size="10"[^>]*>start</)
  })
})
