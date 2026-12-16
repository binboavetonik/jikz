/** Edges and labels through a picture: fit, one font size, `every.text`, `math`. */
import { describe, it, expect } from 'vitest'
import { picture, point, Transform, type PictureOptions } from '../../src'
import { edge } from '../../src/node/Edge'
import { splitLabelRuns, type MathRenderer } from '../../src/render/MathRenderer'

const box = (svg: string) => /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number) as [number, number, number, number]
const fontSizes = (svg: string) => [...svg.matchAll(/font-size="([\d.]+)"[^>]*>([^<]+)</g)].map(([, size, text]) => [text, Number(size)])
const seen: MathRenderer = {
  renderToString: (tex) => `<i>${tex}</i>`,
  measure: () => ({ width: 60, height: 30 }),
}

describe('fit covers edges', () => {
  const fit = (draw: (p: ReturnType<typeof picture>) => void, options?: PictureOptions) => {
    const pic = picture(options)
    draw(pic)
    return box(pic.toSVG({ fit: true, padding: 0 }))
  }
  const [a, b] = [point(0, 0), point(100, 0)]

  it('along their whole route', () => {
    expect(fit((p) => p.edge(a, b, { bendPoints: [point(50, -80)] }))).toEqual([0, -80, 100, 80])
    const [, y, , h] = fit((p) => p.edge(a, b, { bendAngle: 45 }))
    expect(y).toBeCloseTo(edge(a, b, { bendAngle: 45 }).bounds[1], 5)
    expect(h).toBeCloseTo(-y, 5)
  })

  it('with their labels', () => {
    const labelled = edge(a, b, { label: 'above the line' })
    const { at, height } = labelled.placeLabel(labelled.labels[0]!)
    expect(fit((p) => p.edge(a, b, { label: 'above the line' }))[1]).toBeCloseTo(at.y - height / 2, 5)
    expect(fit((p) => p.draw(labelled))[1]).toBeCloseTo(at.y - height / 2, 5)
  })

  it('measured in the font they get, and by the math renderer they get', () => {
    const height = (options: PictureOptions, text = 'x') => fit((p) => p.edge(a, b, { label: text }), options)[3]
    expect(height({ every: { text: { fontSize: 28 } } })).toBeCloseTo(4 + 2 * (height({}) - 4), 5)
    expect(height({ mathRenderer: seen }, '$x$')).toBe(34)
  })

  it('a sloped label by its turned box', () => {
    const [x, , w] = fit((p) => p.edge(a, point(0, 100), { label: { text: 'a long enough label', sloped: true } }))
    expect(x + w).toBeGreaterThan(20)
    expect(x + w).toBeLessThan(30) // a line high, not a label long
  })

  it('inside scopes, with the scope\'s text style and frame', () => {
    const wide = fit((p) => p.scope({ every: { text: { fontSize: 40 } } }, (s) => s.edge(a, b, { label: 'x' })))
    expect(wide[3]).toBeGreaterThan(50)
    const moved = fit((p) => p.scope({ transform: Transform.translation(0, 200) }, (s) => s.edge(a, b, { label: 'x' })))
    expect(moved[1]).toBeGreaterThan(150)
  })
})

describe('one font size', () => {
  it('for node text, labels, pins, edge labels and bare text', () => {
    const svg = picture()
      .node('A', { at: point(50, 50), text: 'node', labels: [{ text: 'label' }], pins: [{ text: 'pin', at: 'east' }] })
      .edge(point(0, 0), point(90, 0), { label: 'edge' })
      .text(point(0, 90), 'bare')
      .toSVG({ width: 200, height: 200 })
    expect(Object.fromEntries(fontSizes(svg))).toEqual({ node: 14, label: 14, pin: 14, edge: 14, bare: 14 })
  })

  it('`every.text` sets it, and nodes grow for it', () => {
    const plain = picture()
    const big = picture({ every: { text: { fontSize: 28 } } })
    for (const p of [plain, big]) p.node('A', { at: point(0, 0), text: 'some words here' }).node('B', { at: point(0, 0), text: 'some words here', textStyle: { fontSize: 14 } })
    const width = (p: typeof big, name: string) => { const [x0, , x1] = p.getNode(name)!.bounds; return x1 - x0 }
    expect(width(big, 'A')).toBeGreaterThan(1.6 * width(plain, 'A'))
    expect(width(big, 'B')).toBe(width(plain, 'B')) // its own textStyle wins
  })
})

describe('math is what is marked as math', () => {
  const pic = (mathRenderer: MathRenderer = seen) => picture({ mathRenderer })

  it('a backslash on its own is text', () => {
    const svg = pic()
      .node('A', { at: point(50, 50), text: 'C:\\temp', labels: [{ text: '\\alpha' }] })
      .text(point(0, 0), '\\beta')
      .toSVG({ width: 100, height: 100 })
    expect(svg).not.toContain('<i>')
    for (const text of ['C:\\temp', '\\alpha', '\\beta']) expect(svg).toContain(`>${text}<`)
  })

  it('`math: true` is the same as `$…$`, everywhere a label goes', () => {
    const svg = pic()
      .node('A', { at: point(50, 50), text: 'a', math: true, labels: [{ text: 'b', math: true }], pins: [{ text: 'c', math: true, at: 'east' }] })
      .edge(point(0, 0), point(90, 0), { label: { text: 'd', math: true } })
      .draw(edge(point(0, 0), point(0, 90), { label: { text: 'e', math: true } }))
      .text(point(0, 90), 'f', { math: true })
      .toSVG({ width: 200, height: 200 })
    expect([...svg.matchAll(/<i>(\w)<\/i>/g)].map((m) => m[1]).sort()).toEqual([...'abcdef'])
    const pen = pic()
    pen.pen().moveTo(0, 0).label('g', { math: true }).lineTo(50, 0).label('$h$', { math: true, pos: 0.5 })
    expect(pen.toSVG({ width: 60, height: 60 })).toMatch(/<i>g<[\s\S]*<i>h</)
    expect(splitLabelRuns('$h$')).toHaveLength(1)
  })
})

describe('label directions follow the frame', () => {
  it('`at` on an edge in a y-up picture is read counter-clockwise', () => {
    const y = (frame: 'math' | 'screen') => {
      const svg = picture({ frame }).edge(point(0, 0), point(2, 0), { label: { text: 'x', at: 90 } }).toSVG({ width: 100, height: 100 })
      return Number(/<text[^>]* y="([-\d.]+)"/.exec(svg)![1])
    }
    expect(y('math')).toBeLessThan(0) // 90° is up
    expect(y('screen')).toBeGreaterThan(0) // 90° is down
  })
})
