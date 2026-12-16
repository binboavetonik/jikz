/** Arrow tips: their size, where they and the line end, and their options — TikZ arrows.meta. */
import { describe, it, expect } from 'vitest'
import { picture, type PictureOptions } from '../../src/picture/Picture'
import { point } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { line } from '../../src/geometry/Line'
import { arc } from '../../src/geometry/Arc'
import { edge, type ArrowSpec, type ArrowTipSpec } from '../../src/node/Edge'
import { path } from '../../src/path/Path'
import { pathFromSVG } from '../../src/path/svgPath'
import { registeredArrowTips } from '../../src/render/ArrowTip'
import type { RenderStyle } from '../../src/render/StyleMapper'

interface Marker {
  id: string
  refX: number
  viewBox: number[]
  parts: { d: string; attrs: string; minX: number; maxX: number; height: number }[]
}

/** The marker at one end of the first line that has one, and that line's path data. */
function readTip(svg: string, end: 'start' | 'end' = 'end'): { d: string; marker: Marker } {
  const used = svg.match(new RegExp(`<path d="([^"]*)"[^>]*marker-${end}="url\\(#([^)]*)\\)"`))!
  const found = svg.match(new RegExp(`<marker id="${used[2]}"([^>]*)>(.*?)</marker>`, 's'))!
  const attr = (name: string) => found[1]!.match(new RegExp(`${name}="([^"]*)"`))![1]!
  const parts = [...found[2]!.matchAll(/<path d="([^"]*)"([^>]*)\/>/g)].map(([, d, attrs]) => {
    const pen = Number(attrs!.match(/stroke-width="([^"]*)"/)?.[1] ?? 0)
    const [x0, y0, x1, y1] = pathFromSVG(d!).bounds
    return { d: d!, attrs: attrs!, minX: x0 - pen / 2, maxX: x1 + pen / 2, height: y1 - y0 }
  })
  return { d: used[1]!, marker: { id: used[2]!, refX: Number(attr('refX')), viewBox: attr('viewBox').split(' ').map(Number), parts } }
}

const arrow = (arrowEnd: ArrowSpec, style: Partial<RenderStyle> = {}, length = 50) =>
  picture().edge(point(0, 0), point(length, 0), { arrowEnd, style }).toSVG({ width: 60, height: 10 })

const lineEnd = (d: string) => pathFromSVG(d).endPoint!

describe('where a tip and its line end', () => {
  it('every tip ends exactly where the path did, at any width and either end', () => {
    for (const tip of ['stealth', 'latex', 'to', 'bar', 'doubleBar', 'circle', 'openCircle', 'square', 'diamond', 'roundCap']) {
      for (const strokeWidth of [0.5, 1, 2, 5]) {
        for (const spec of [{ tip }, { tip, scale: 1.5 }] as ArrowTipSpec[]) {
          const svg = picture()
            .edge(point(0, 0), point(90, 0), { arrowStart: spec, arrowEnd: spec, style: { strokeWidth } })
            .toSVG({ width: 100, height: 10 })
          const { d, marker } = readTip(svg, 'end')
          // The marker's origin is the end of the path.
          expect(lineEnd(d).x - marker.refX, tip).toBeCloseTo(90, 3)
          expect(marker.parts[0]!.maxX, tip).toBeCloseTo(0, 3)
          const start = readTip(svg, 'start')
          expect(pathFromSVG(start.d).startPoint!.x - start.marker.refX, tip).toBeCloseTo(0, 3)
          expect(start.marker.parts[0]!.minX, tip).toBeCloseTo(0, 3)
          expect(lineEnd(d).x).toBeLessThan(90)
        }
      }
    }
  })

  it('the line stops inside an open tip’s own outline', () => {
    for (const tip of ['stealth', 'latex', 'circle', 'square', 'diamond']) {
      for (const strokeWidth of [0.5, 1, 2, 4]) {
        const { d, marker } = readTip(arrow({ tip, open: true }, { strokeWidth }))
        const art = marker.parts[0]!
        const pen = Number(art.attrs.match(/stroke-width="([^"]*)"/)![1])
        // Where the pen's middle meets the line: at the notch, or at a flat or round back.
        const points = pathFromSVG(art.d).segments.flatMap((s) => s.points)
        const back = tip === 'stealth' ? points.find((p, i) => i > 0 && Math.abs(p.y) < 1e-6)!.x : pathFromSVG(art.d).bounds[0]
        const cap = lineEnd(d).x - 50 + strokeWidth / 2
        expect(cap, `${tip} ${strokeWidth}`).toBeLessThan(back + pen)
        expect(cap, `${tip} ${strokeWidth}`).toBeGreaterThan(back - pen)
      }
    }
  })

  it('follows a curve: tip and line both end on it', () => {
    const shapes = [
      path().moveTo(point(0, 0)).curveTo(point(0, 60), point(80, 60), point(80, 0)),
      path().moveTo(point(0, 0)).quadraticTo(point(40, 80), point(80, 0)),
      arc(point(40, 0), 40, 180, 360),
    ]
    for (const shape of shapes) {
      const svg = picture().draw(shape, { style: { arrowEnd: 'stealth', arrowStart: 'stealth', strokeWidth: 2 } }).toSVG({ width: 90, height: 90 })
      const { d, marker } = readTip(svg)
      const drawn = pathFromSVG(d)
      const last = drawn.segments[drawn.segments.length - 1]!
      const before = drawn.segments[drawn.segments.length - 2]!.points
      const from = before[before.length - 1]!
      const [end, reach] = [last.points[0]!, -marker.refX]
      const heading = from.angleTo(end)
      // A tip that long, pointing that way, reaches the old end.
      expect(end.x + reach * Math.cos((heading * Math.PI) / 180)).toBeCloseTo(80, 1)
      expect(end.y + reach * Math.sin((heading * Math.PI) / 180)).toBeCloseTo(0, 1)
      expect(from.distanceTo(point(80, 0))).toBeCloseTo(reach + 1, 2)
      expect(drawn.startPoint!.distanceTo(point(0, 0))).toBeCloseTo(reach, 2)
    }
  })

  it('runs back over the short pieces of a plot, but keeps to the last leg after a corner', () => {
    const smooth = Array.from({ length: 41 }, (_, i) => point(i * 2, 0)).reduce((p, at, i) => (i ? p.lineTo(at) : p.moveTo(at)), path())
    const plot = readTip(picture().draw(smooth, { style: { arrowEnd: 'stealth', strokeWidth: 2 } }).toSVG({ width: 90, height: 9 }))
    expect(lineEnd(plot.d).x).toBeLessThan(76) // two pieces and more under the tip
    expect(lineEnd(plot.d).x - plot.marker.refX).toBeCloseTo(80, 3)

    const corner = path().moveTo(point(0, 0)).lineTo(point(80, 0)).lineTo(point(80, 4))
    const bent = readTip(picture().draw(corner, { style: { arrowEnd: 'stealth', strokeWidth: 2 } }).toSVG({ width: 90, height: 9 }))
    expect(bent.d).toBe('M 0 0 L 80 0 L 80 1')
    expect(bent.marker.refX).toBe(-3) // still points down, and still ends at 80 4
  })

  it('a loop on a small node, whose ends are closer than a tip is long, stays a loop', () => {
    for (const loop of ['above', 'right'] as const) {
      const svg = picture()
        .node('A', { at: point(0, 0), width: 20, height: 25 })
        .edge('A', 'A', { loop, arrowEnd: 'stealth' })
        .toSVG({ fit: true })
      expect(svg).toMatch(/ d="M [^"]* C /)
    }
  })

  it('a line shorter than its tip still points the right way', () => {
    const { d, marker } = readTip(arrow('stealth', {}, 2))
    expect(lineEnd(d).x).toBeGreaterThan(0)
    expect(lineEnd(d).x - marker.refX).toBeCloseTo(2, 3)
    expect(() => arrow('stealth', {}, 0)).not.toThrow()
  })
})

describe('the size of a tip', () => {
  const size = (spec: ArrowSpec, style: Partial<RenderStyle>) => {
    const [part] = readTip(arrow(spec, style)).marker.parts
    return [part!.maxX - part!.minX, part!.height]
  }

  it('is a fixed part plus so much per px of line', () => {
    expect(size('stealth', { strokeWidth: 1 })).toEqual([7.5, expect.closeTo(5.625, 3)])
    expect(size('stealth', { strokeWidth: 2 })).toEqual([12, 9])
    expect(size('stealth', { strokeWidth: 4 })).toEqual([21, 15.75])
    expect(size('latex', { strokeWidth: 2 })[0]).toBeCloseTo(12)
    expect(size('to', { strokeWidth: 1 })[0]).toBeCloseTo(1.6 + 2.2)
    expect(size('bar', { strokeWidth: 1 })[1]).toBeCloseTo(3 + 4)
  })

  it('length, width and scale change it', () => {
    expect(size({ tip: 'stealth', length: 12, width: 8 }, {})).toEqual([12, 8])
    expect(size({ tip: 'stealth', length: 12 }, {})).toEqual([12, 9]) // in proportion
    expect(size({ tip: 'stealth', width: 8 }, {})).toEqual([7.5, 8])
    expect(size({ tip: 'stealth', scale: 2 }, {})).toEqual([15, expect.closeTo(11.25, 3)])
  })

  it('a marker has room for all of its artwork', () => {
    for (const tip of registeredArrowTips()) {
      for (const open of [true, false]) {
        const { viewBox, parts } = readTip(arrow({ tip, open, scale: 2 }, { strokeWidth: 3 }, 90)).marker
        for (const part of parts) {
          expect(viewBox[0]).toBeLessThanOrEqual(part.minX + 1e-3)
          expect(viewBox[0]! + viewBox[2]!).toBeGreaterThanOrEqual(part.maxX - 1e-3)
          expect(viewBox[3]).toBeGreaterThanOrEqual(part.height - 1e-3)
        }
      }
    }
  })
})

describe('arrow tip specs', () => {
  it('a name and a spec of just that name are the same', () => {
    expect(arrow('stealth')).toBe(arrow({ tip: 'stealth' }))
  })

  it('names follow PGF: `to` is open barbs, `latex` is solid', () => {
    expect(readTip(arrow('->')).marker.id).toBe(readTip(arrow('to')).marker.id)
    expect(readTip(arrow('to')).marker.parts[0]!.attrs).toMatch(/fill="none"[^>]*stroke="#000000"/)
    expect(readTip(arrow('latex')).marker.parts[0]!.attrs).toMatch(/^ fill="#000000"$/)
  })

  it('open, fill and color paint the artwork', () => {
    const paint = (spec: ArrowSpec) => readTip(arrow(spec, { stroke: '#dc2626' })).marker.parts[0]!.attrs
    expect(paint({ tip: 'stealth', open: true })).toMatch(/fill="none"[^>]*stroke="#dc2626"/)
    expect(paint({ tip: 'stealth', fill: '#ffffff' })).toMatch(/fill="#ffffff"[^>]*stroke="#dc2626"/)
    expect(paint({ tip: 'o', fill: '#ffffff' })).toMatch(/fill="#ffffff"[^>]*stroke="#dc2626"/)
    expect(paint({ tip: 'stealth', color: '#2563eb' })).toContain('fill="#2563eb"')
  })

  it('an outlined tip is as big as a solid one', () => {
    for (const tip of ['square', 'circle']) {
      const [solid] = readTip(arrow({ tip })).marker.parts
      const [open] = readTip(arrow({ tip, open: true })).marker.parts
      expect(open!.minX).toBeCloseTo(solid!.minX, 3)
      expect(open!.height + 1).toBeCloseTo(solid!.height, 3)
    }
  })

  it('several tips line up back to front, first tip outermost; sep opens a gap', () => {
    const { d, marker } = readTip(arrow(['stealth', { tip: 'bar', sep: 2 }, 'stealth']))
    const [first, bar, last] = marker.parts
    expect(first!.maxX).toBeCloseTo(0)
    expect(bar!.maxX).toBeCloseTo(first!.minX - 2)
    expect(last!.maxX).toBeCloseTo(bar!.minX)
    // The line goes on to the outermost tip.
    expect(lineEnd(d).x).toBe(lineEnd(readTip(arrow('stealth')).d).x)
    const apart = readTip(arrow({ tip: 'stealth', sep: 3 }))
    expect(apart.marker.parts[0]!.maxX).toBeCloseTo(-3)
  })

  it('reversed turns the tip round: its back on the end, the line arriving at its point', () => {
    const { d, marker } = readTip(arrow({ tip: 'stealth', reversed: true }))
    const art = pathFromSVG(marker.parts[0]!.d)
    expect(art.startPoint!.x).toBeCloseTo(-7.5) // the point
    expect(marker.parts[0]!.maxX).toBeCloseTo(0)
    expect(lineEnd(d).x).toBeLessThan(50 - 5)
  })

  it('a see-through line and its tips fade as one', () => {
    const svg = arrow('stealth', { strokeOpacity: 0.4, strokeWidth: 4 })
    expect(svg).toMatch(/<path d="M 0 0[^>]* opacity="0.4"[^>]*stroke-opacity="1"/)
    // With a fill of its own the path cannot fade, so the tip does.
    const filled = picture()
      .draw(path().moveTo(point(0, 0)).lineTo(point(40, 0)).lineTo(point(40, 30)), {
        style: { arrowEnd: 'stealth', strokeOpacity: 0.4, fill: '#eeeeee' },
      })
      .toSVG({ width: 50, height: 40 })
    expect(readTip(filled).marker.parts[0]!.attrs).toContain('opacity="0.4"')
  })

  it('markers are named by what they draw', () => {
    const svg = picture({ arrowTips: { stealth: { d: 'M 0 -1 L 4 0 L 0 1 Z' } } })
      .edge(point(0, 0), point(50, 0), { arrowEnd: 'stealth' })
      .toSVG({ width: 60, height: 10 })
    expect(readTip(svg).marker.id).not.toBe(readTip(arrow('stealth')).marker.id) // its own tip, on the same page
    expect(readTip(arrow('stealth', { stroke: 'rgb(1,23,4)' })).marker.id).not.toBe(
      readTip(arrow('stealth', { stroke: 'rgb(12,3,4)' })).marker.id
    )
    expect(readTip(arrow('stealth', { strokeWidth: 2 })).marker.id).not.toBe(readTip(arrow('stealth')).marker.id)
  })

  it('an unknown tip is an error that lists the known ones', () => {
    expect(() => arrow('stelth')).toThrow(/Unknown arrow tip "stelth".*stealth.*roundCap/)
    expect(() => picture({ arrowTips: { mine: { d: 'M 0 -1 L 1 0 L 0 1 Z' } } })
      .edge(point(0, 0), point(9, 0), { arrowEnd: 'nope' })
      .toSVG({ width: 9, height: 9 })).toThrow(/mine, stealth/)
  })

  it('the Edge reports its first tip name and the full lists', () => {
    const e = edge(point(0, 0), point(1, 1), { arrowEnd: ['latex', { tip: 'bar', sep: 2 }], arrowStart: '<-' })
    expect(e.arrowEnd).toBe('latex')
    expect(e.endTips).toHaveLength(2)
    expect(e.arrowStart).toBe('to')
    expect(edge(point(0, 0), point(1, 1)).endTips).toEqual([])
  })
})

describe('arrows in a style — TikZ [->]', () => {
  const markers = (svg: string) => (svg.match(/marker-(start|end)="/g) ?? []).join(' ')
  const draw = (options: PictureOptions, build: (p: ReturnType<typeof picture>) => unknown) => {
    const pic = picture(options)
    build(pic)
    return markers(pic.toSVG({ width: 60, height: 60 }))
  }
  const open = path().moveTo(point(0, 0)).lineTo(point(50, 0))

  it('lines, arcs, paths and pens take them', () => {
    const style = { arrowEnd: 'stealth' }
    expect(draw({}, (p) => p.draw(line(point(0, 0), point(50, 0)), { style }))).toBe('marker-end="')
    expect(draw({}, (p) => p.draw(arc(point(30, 30), 20, 0, 90), { style }))).toBe('marker-end="')
    expect(draw({}, (p) => p.draw(open, { style: { arrowEnd: '<->' } }))).toMatch(/end.*start|start.*end/)
    expect(draw({}, (p) => p.pen({ style }).moveTo(0, 0).lineTo(50, 0))).toBe('marker-end="')
  })

  it('so do named styles, every and scopes; the item’s own word is last', () => {
    expect(draw({ styles: { flow: { arrowEnd: 'to' } } }, (p) => p.draw(open, { style: ['flow', 'thick'] }))).toBe('marker-end="')
    const every: PictureOptions = { every: { edge: { arrowEnd: 'stealth' } } }
    expect(draw(every, (p) => p.edge(point(0, 0), point(50, 0)))).toBe('marker-end="')
    expect(draw(every, (p) => p.edge(point(0, 0), point(50, 0), { arrowEnd: 'none' }))).toBe('')
    expect(draw(every, (p) => p.edge(point(0, 0), point(50, 0), { style: { arrowEnd: 'none' } }))).toBe('')
    expect(draw(every, (p) => p.draw(open))).toBe('')
    expect(draw({}, (p) => p.scope({ style: { arrowEnd: 'to' } }, (s) => s.draw(open)))).toBe('marker-end="')
  })

  it('closed and unstroked paths, and nodes, have none', () => {
    const style = { arrowEnd: 'stealth', arrowStart: 'stealth' }
    expect(draw({}, (p) => p.draw(circle(point(30, 30), 20), { style }))).toBe('')
    expect(draw({}, (p) => p.draw(open.lineTo(point(50, 50)).close(), { style }))).toBe('')
    expect(draw({}, (p) => p.fill(open.lineTo(point(50, 50)), { style }))).toBe('')
    expect(draw({ every: { node: style } }, (p) => p.node('a', { at: point(20, 20), text: 'a' }))).toBe('')
  })

  it('a double line has tips as wide as it is, on the upper stroke', () => {
    const svg = picture()
      .draw(open, { style: { arrowEnd: 'stealth', doubleLine: { spacing: 5 } } })
      .toSVG({ width: 60, height: 20 })
    expect(svg.match(/marker-end/g)).toHaveLength(1)
    const { marker } = readTip(svg)
    expect(marker.parts[0]!.maxX - marker.parts[0]!.minX).toBeCloseTo(3 + 4.5 * 2) // 0.6·6 − 0.4·4
    expect(svg.indexOf('marker-end')).toBeGreaterThan(svg.indexOf('stroke="#000000"'))
  })

  it('a postaction draws no tips unless it asks', () => {
    const svg = picture()
      .draw(open, { style: { arrowEnd: 'stealth', strokeWidth: 4 }, postactions: [{ stroke: '#ffffff', strokeWidth: 1 }] })
      .toSVG({ width: 60, height: 20 })
    expect(svg.match(/marker-end/g)).toHaveLength(1)
  })
})
