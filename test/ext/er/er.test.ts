/** ER shapes — pinned against tikzlibraryer.code.tex. */
import { describe, it, expect } from 'vitest'
import { erShapes, er, ENTITY_MIN_WIDTH, ENTITY_MIN_HEIGHT, RELATIONSHIP_MIN_SIZE, RELATIONSHIP_INNER_SEP } from '../../../src/ext/er'
import { picture } from '../../../src/picture/Picture'
import { point } from '../../../src/core/Point'
import { em, pt } from '../../../src/core/units'

describe('er', () => {
  it('shapes carry the library minimums and the builders its inner sep', () => {
    // 4, 2 and 1.5 baselines, of 1.2em each
    expect(ENTITY_MIN_WIDTH).toBeCloseTo(em(4.8))
    expect(ENTITY_MIN_HEIGHT).toBeCloseTo(em(2.4))
    expect(RELATIONSHIP_MIN_SIZE).toBeCloseTo(em(1.8))
    expect(RELATIONSHIP_INNER_SEP).toBe(pt(1))
    const pic = picture({ shapes: erShapes })
      .node('s', er.entity({ at: point(60, 60) }))
      .node('r', er.relationship({ at: point(160, 60), text: 'r' }))
      .node('a', er.attribute({ at: point(260, 60), text: 'a' }))
      .node('k', er.keyAttribute({ at: point(360, 60), text: 'id' }))
    expect(pic.getNode('s')!.width).toBe(ENTITY_MIN_WIDTH)
    expect(pic.getNode('s')!.height).toBe(ENTITY_MIN_HEIGHT)
    expect(pic.getNode('r')!.innerSep).toBe(RELATIONSHIP_INNER_SEP)
    expect(pic.getNode('r')!.shape.type).toBe('diamond')
    expect(pic.getNode('a')!.shape.type).toBe('ellipse')
    const svg = pic.toSVG({ width: 420, height: 120 })
    expect(svg).toMatch(/<text[^>]*font-style="italic"[^>]*>id</)
    expect(svg.match(/font-style="italic"/g)).toHaveLength(1)
  })

  it('the minimums go by the font of the node', () => {
    const pic = picture({ shapes: erShapes })
      .node('s', er.entity({ at: point(0, 0), textStyle: { fontSize: 10 } }))
      .node('t', er.entity({ at: point(0, 0), textStyle: { fontSize: 20 } }))
    expect(['s', 't'].map((n) => [pic.getNode(n)!.width, pic.getNode(n)!.height])).toEqual([[48, 24], [96, 48]])
  })

  it('string shape names resolve through the set', () => {
    const pic = picture({ shapes: erShapes }).node('e', { shape: 'entity', at: point(0, 0), minWidth: 0, minHeight: 0 })
    expect(pic.getNode('e')!.width).toBe(ENTITY_MIN_WIDTH)
  })
})
