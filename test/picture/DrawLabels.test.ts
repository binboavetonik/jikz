/**
 * Draw-verb labels: `pic.draw(shape, { label })` — TikZ's
 * `\draw … node[right]{…}` sugar. Labels are desugared into text items
 * at call time; placement is the shape's anchor + the placeText ray
 * math. Frame: 'screen' default (page-frame, like TikZ path nodes);
 * 'local' follows a Rotated wrapper's own frame.
 */
import { describe, it, expect } from 'vitest'
import { picture } from '../../src/picture/Picture'
import { point } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { line } from '../../src/geometry/Line'
import { rect } from '../../src/geometry/Rectangle'
import { arc } from '../../src/geometry/Arc'
import { Rotated } from '../../src/geometry/Rotated'
import { placeText } from '../../src/text/placeText'
import { DEFAULT_FONT_SIZE, measureText } from '../../src/text/measureText'
import type { Label } from '../../src/text/Label'
import { DEFAULT_LABEL_DISTANCE } from '../../src/node/Node'

function textXY(svg: string, content: string): { x: number; y: number } {
  const m = svg.match(new RegExp(`<text[^>]*x="([\\d.-]+)" y="([\\d.-]+)"[^>]*>${content}</text>`))
  if (!m) throw new Error(`text "${content}" not found in: ${svg}`)
  return { x: parseFloat(m[1]!), y: parseFloat(m[2]!) }
}

describe('draw-verb labels', () => {
  it('label on a circle: east of the border by gap + half text width', () => {
    const svg = picture()
      .draw(circle(point(100, 100), 30), { label: { text: 'C', at: 'east' } })
      .toSVG({ width: 200, height: 200 })
    const m = measureText('C', { fontSize: DEFAULT_FONT_SIZE })
    const xy = textXY(svg, 'C')
    expect(xy.x).toBeCloseTo(130 + DEFAULT_LABEL_DISTANCE + m.width / 2, 6)
    expect(xy.y).toBeCloseTo(100, 6)
  })

  it("label on a horizontal line: 'east' anchor is the right endpoint", () => {
    // TikZ: \draw (-1.3,0) -- (1.3,0) node[right] {$\cos$}
    const svg = picture()
      .draw(line(point(0, 100), point(200, 100)), {
        label: { text: 'cos', at: 'east', distance: 6 },
      })
      .toSVG({ width: 220, height: 200 })
    const expected = placeText(point(200, 100), 'cos', {
      at: 'east',
      distance: 6,
      fontSize: DEFAULT_FONT_SIZE,
    })
    const xy = textXY(svg, 'cos')
    expect(xy.x).toBeCloseTo(expected.x, 6)
    expect(xy.y).toBeCloseTo(expected.y, 6)
  })

  it("string shorthand, default placement 'north'", () => {
    const svg = picture()
      .fill(circle(point(100, 100), 30), { label: 'C' })
      .toSVG({ width: 200, height: 200 })
    const xy = textXY(svg, 'C')
    expect(xy.x).toBeCloseTo(100, 6)
    expect(xy.y).toBeLessThan(70) // above the circle border
  })

  it('multiple labels via labels[]', () => {
    const svg = picture()
      .draw(circle(point(100, 100), 30), {
        labels: [
          { text: 'N', at: 'north' },
          { text: 'S', at: 'south' },
        ],
      })
      .toSVG({ width: 200, height: 200 })
    expect(textXY(svg, 'N').y).toBeLessThan(70)
    expect(textXY(svg, 'S').y).toBeGreaterThan(130)
  })

  it("'center' label sits on the shape center", () => {
    const svg = picture()
      .draw(circle(point(100, 100), 30), { label: { text: 'C', at: 'center' } })
      .toSVG({ width: 200, height: 200 })
    expect(textXY(svg, 'C')).toEqual({ x: 100, y: 100 })
  })

  it('text anchors are rejected', () => {
    expect(() =>
      picture().draw(circle(point(0, 0), 10), { label: { text: 'x', at: 'base' } })
    ).toThrow(/text anchor/)
  })

  it('label keys never reach the SVG; shape still renders', () => {
    const svg = picture()
      .draw(circle(point(100, 100), 30), { label: 'C' })
      .toSVG({ width: 200, height: 200 })
    expect(svg).not.toContain('label=')
    expect(svg).toContain('<circle') // the shape itself
  })
})

describe('draw-verb label frame', () => {
  // rect centered (100,100), 60×20, rotated 90° → visually 20×60.
  const rotatedRect = () => new Rotated(rect(70, 90, 60, 20), 90)

  it("default 'screen': 'north' is the visual top of the rotated shape", () => {
    const svg = picture()
      .draw(rotatedRect(), { label: { text: 'x', at: 'north' } })
      .toSVG({ width: 200, height: 200 })
    const xy = textXY(svg, 'x')
    expect(xy.x).toBeCloseTo(100, 6)
    expect(xy.y).toBeLessThan(70)
  })

  it("'local': the label rides the rotation like a node label", () => {
    const svg = picture()
      .draw(rotatedRect(), { label: { text: 'x', at: 'north', frame: 'local' } })
      .toSVG({ width: 200, height: 200 })
    const xy = textXY(svg, 'x')
    expect(xy.x).toBeGreaterThan(110) // visual right side
    expect(xy.y).toBeCloseTo(100, 6)
  })

  it('plain (unrotated) geometry: local and screen coincide', () => {
    const c = circle(point(100, 100), 30)
    const screen = picture()
      .draw(c, { label: { text: 'x', at: 'north' } })
      .toSVG({ width: 200, height: 200 })
    const local = picture()
      .draw(c, { label: { text: 'x', at: 'north', frame: 'local' } })
      .toSVG({ width: 200, height: 200 })
    expect(textXY(screen, 'x')).toEqual(textXY(local, 'x'))
  })
})

describe('draw-verb path labels (pos)', () => {
  const eastbound = line(point(0, 100), point(200, 100))
  const half = measureText('L', { fontSize: DEFAULT_FONT_SIZE }).height / 2
  const at = (label: Label) =>
    textXY(picture().draw(eastbound, { label }).toSVG({ width: 220, height: 200 }), label.text)

  it('midway on an eastbound line: left of travel = above, right with `swap`', () => {
    expect(at({ text: 'L', pos: 0.5, distance: 8 })).toEqual({ x: 100, y: 92 - half })
    expect(at({ text: 'L', pos: 0.5, distance: 8, swap: true })).toEqual({ x: 100, y: 108 + half })
  })

  it("the gap is the same 4 px as everywhere; `at: 'center'` is on the line", () => {
    expect(at({ text: 'L', pos: 0.5 })).toEqual({ x: 100, y: 96 - half })
    expect(at({ text: 'S', pos: 0, at: 'center' })).toEqual({ x: 0, y: 100 })
    expect(at({ text: 'E', pos: 1, at: 'center' })).toEqual({ x: 200, y: 100 })
  })

  it('`at` names the side instead: TikZ `node[midway, below]`', () => {
    expect(at({ text: 'L', pos: 0.25, at: 'south' })).toEqual({ x: 50, y: 104 + half })
  })

  it('arc midpoint: left of travel lands radially outward', () => {
    // arc(-90°→0°) midpoint at 315°; travel is cw, left = outward
    const svg = picture()
      .draw(arc(point(0, 0), 50, -90, 0), { label: { text: 'a', pos: 0.5 } })
      .toSVG({ width: 100, height: 100 })
    const xy = textXY(svg, 'a')
    expect(xy.x).toBeCloseTo(-xy.y, 4)
    expect(Math.hypot(xy.x, xy.y)).toBeGreaterThan(54)
  })

  it('circle and point have nothing to ride', () => {
    for (const shape of [circle(point(0, 0), 10), point(0, 0)]) {
      expect(() => picture().draw(shape, { label: { text: 'x', pos: 0.5 } })).toThrow(/needs something to ride/)
    }
  })
})

describe('a label beside something flat', () => {
  const level = line(point(40, 70), point(160, 70))
  const upright = line(point(40, 70), point(40, 170))
  const at = (obj: typeof level, where?: string | number) => {
    const svg = picture().draw(obj, { label: where === undefined ? 'x' : { text: 'x', at: where } }).toSVG()
    return /<text[^>]* x="([^"]*)" y="([^"]*)"/.exec(svg)!.slice(1).map(Number)
  }

  it('goes off from its middle, whichever way', () => {
    for (const where of [undefined, 'south', 20, 100, 'north']) {
      const [x, y] = at(level, where)
      expect(Math.abs(x! - 100), `${where}`).toBeLessThan(20)
      expect(Math.abs(y! - 70), `${where}`).toBeLessThan(20)
    }
    expect(at(level)[0]).toBe(100)
    expect(at(upright, 'east')[1]).toBe(120)
  })

  it('and from its ends, along it', () => {
    expect(at(level, 'east')[0]).toBeGreaterThan(160)
    expect(at(level, 180)[0]).toBeLessThan(40)
    expect(at(upright, 'south')[1]).toBeGreaterThan(170)
  })
})
