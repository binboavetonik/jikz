/**
 * What the drawing looks like, in pixels rather than SVG text: a few
 * pictures where a string can be right and the drawing wrong — open
 * arrow tips, dashes and dots, double lines, text with formulas in it,
 * shapes round their text. Each is compared with its reference image in
 * `images/`, and some are also checked for what must be so.
 *
 * Text is set in KaTeX's sans serif (see raster.ts), which is narrower
 * than the Helvetica jikz measures: text next to a formula shows small
 * gaps here that a browser with Helvetica or Arial does not. What the
 * images show of formulas is their height: baselines, sub- and
 * superscripts.
 */
import { describe, expect, it } from 'vitest'
import { point, polar, type Point } from '../../src/core/Point'
import { line } from '../../src/geometry/Line'
import { setDefaultMathRenderer } from '../../src/index'
import type { ArrowSpec } from '../../src/node/Edge'
import { path, rectPath } from '../../src/path/Path'
import { picture } from '../../src/picture/Picture'
import { allShapes } from '../../src/shapes'
import { nodeMathJax } from '../../scripts/mathjax-node'
import { ink, matchReference, raster } from './raster'

const SCALE = 3
const FIT = { fit: true, padding: 6 } as const
/** Where a point of the picture lands in the image: its viewBox starts at `origin`. */
const pixel = (origin: Point, p: Point) => point((p.x - origin.x) * SCALE, (p.y - origin.y) * SCALE)
const viewBoxOrigin = (svg: string) => {
  const [x, y] = /viewBox="([-\d.e]+) ([-\d.e]+)/.exec(svg)!.slice(1).map(Number)
  return point(x!, y!)
}

const OPEN_TIPS: [string, ArrowSpec][] = [
  ['to', 'to'],
  ['stealth, open', { tip: 'stealth', open: true, length: 20, width: 16 }],
  ['latex, open', { tip: 'latex', open: true, length: 20, width: 16 }],
  ['open circle', { tip: 'openCircle', length: 14, width: 14 }],
]
const WIDTHS = [1, 2, 3]
const DASHES = ['dotted', 'densely dotted', 'loosely dotted', 'dashed', 'densely dashed', 'loosely dashed', 'dashdotted', 'dashdotdotted']

const scenes = {
  'open tips': () => {
    const pic = picture()
    const ends: { tip: string; width: number; end: Point }[] = []
    WIDTHS.forEach((width, row) => {
      OPEN_TIPS.forEach(([tip, arrowEnd], column) => {
        const [from, end] = [point(column * 90, row * 40), point(column * 90 + 70, row * 40)]
        pic.edge(from, end, { arrowEnd, style: { strokeWidth: width } })
        ends.push({ tip, width, end })
      })
    })
    return { pic, ends }
  },
  dashes: () => {
    const pic = picture()
    DASHES.forEach((dash, row) => {
      for (const [column, width] of [1, 2].entries()) {
        pic.draw(line(point(column * 170, row * 14), point(column * 170 + 150, row * 14)), { style: [dash, { strokeWidth: width }] })
      }
    })
    return { pic }
  },
  'double lines': () => {
    const pic = picture()
    pic.draw(line(point(0, 0), point(150, 0)), { style: 'double' })
    pic.draw(line(point(0, 20), point(150, 20)), { style: ['double', 'thick'] })
    pic.draw(line(point(0, 40), point(150, 40)), { style: { doubleLine: { gap: 4, innerColor: '#fde68a' } } })
    pic.draw(path().moveTo(0, 70).curveTo(point(50, 40), point(100, 110), point(150, 70)), { style: 'double' })
    pic.draw(rectPath(170, 0, 60, 70), { style: ['double', 'very thick'] })
    return { pic }
  },
  'text with formulas': () => {
    setDefaultMathRenderer(nodeMathJax())
    const pic = picture({ shapes: allShapes })
    const texts = ['CuSO$_4$ in water', 'area $\\pi r^2$', '$x^2 + y^2 = r^2$', 'speed $v$ in m/s', 'H$_2$O and CO$_2$']
    texts.forEach((text, i) => pic.node(`n${i}`, { at: point(0, i * 34), text, anchor: 'west', style: 'draw' }))
    pic.draw(line(point(150, 0), point(260, 60)), { label: { text: 'slope $m$', pos: 0.5 } })
    pic.draw(line(point(150, 120), point(260, 120)), { label: { text: '$\\Delta t$ apart', pos: 0.5, swap: true } })
    return { pic }
  },
  'shapes round text': () => {
    const pic = picture({ shapes: allShapes })
    const kinds = ['rectangle', 'circle', 'ellipse', 'diamond', 'rounded rectangle', 'trapezium', 'cloud', 'star', 'cylinder', 'regular polygon'] as const
    const texts = ['A', 'two words', 'a longer label', 'one\ntwo lines', 'Ag']
    kinds.forEach((shape, i) => {
      const at = point((i % 5) * 120, Math.floor(i / 5) * 110)
      pic.node(`s${i}`, { at, shape, text: texts[i % texts.length]!, style: 'draw' })
    })
    return { pic }
  },
}

describe('pictures as pixels', () => {
  it.each(Object.keys(scenes))('%s look as they did', (name) => {
    const { pic } = scenes[name as keyof typeof scenes]()
    const img = raster(pic.toSVG(FIT), SCALE)
    const result = matchReference(name.replace(/ /g, '-'), img)
    // Antialiasing may differ by a shade from one machine to the next.
    expect(result.differing, result.message).toBeLessThanOrEqual(result.of * 0.001)
  })

  it.each(Object.keys(scenes))('%s, fitted, keep clear of the edge', (name) => {
    // The padding is 6 px. Line widths are not counted in the box, as in
    // TikZ, but no line here reaches 4 px past its middle (a very thick
    // double line, 7.5 px across, comes closest), so the outer 2 px stay
    // clear. A tip left out of the box reached the edge.
    const { pic } = scenes[name as keyof typeof scenes]()
    const img = raster(pic.toSVG(FIT), SCALE)
    const band = 2 * SCALE
    let most = 0
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        if (x >= band && y >= band && x < img.width - band && y < img.height - band) continue
        most = Math.max(most, ink(img, x, y))
      }
    }
    expect(most).toBeLessThan(40)
  })
})

describe('what the pixels must show', () => {
  it('an open tip is open: no ink inside it, at any line width', () => {
    const { pic, ends } = scenes['open tips']()
    const svg = pic.toSVG(FIT)
    const img = raster(svg, SCALE)
    const origin = viewBoxOrigin(svg)
    for (const { tip, width, end } of ends) {
      if (tip === 'to') continue
      // Inside, where it is widest for its outline: a stealth's notch
      // starts two thirds back, a latex is widest at its back, a circle
      // in its middle.
      const back = { 'stealth, open': 9, 'latex, open': 14, 'open circle': 7 }[tip]!
      const inside = pixel(origin, end.add(polar(180, back)))
      expect(ink(img, inside.x, inside.y), `${tip} at width ${width}`).toBeLessThan(40)
      // And its outline is drawn: ink a little further back, across the line.
      const rim = [-1, 1].map((side) => {
        let most = 0
        for (let d = 0; d < 12; d += 0.25) {
          const p = pixel(origin, end.add(polar(180, back)).add(polar(90 * side, d)))
          most = Math.max(most, ink(img, p.x, p.y))
        }
        return most
      })
      expect(Math.min(...rim), `${tip} at width ${width}: its outline`).toBeGreaterThan(120)
    }
  })

  it('a dotted or dashed line alternates ink and paper at its dash period', () => {
    const { pic } = scenes.dashes()
    const svg = pic.toSVG(FIT)
    const img = raster(svg, SCALE)
    const origin = viewBoxOrigin(svg)
    const arrays = [...svg.matchAll(/stroke-dasharray="([^"]+)"/g)].map((m) => m[1]!.split(/[ ,]+/).map(Number))
    expect(arrays).toHaveLength(DASHES.length * 2)
    DASHES.forEach((dash, row) => {
      for (const column of [0, 1]) {
        const array = arrays[row * 2 + column]!
        const period = array.reduce((s, v) => s + v, 0)
        // A dash and a dot are two runs of ink in one period.
        const perPeriod = array.length / 2
        // Runs of ink along the middle of the line, between its ends.
        let runs = 0
        let inside = false
        for (let x = 2; x < 148; x += 0.1) {
          const p = pixel(origin, point(column * 170 + x, row * 14))
          const dark = ink(img, p.x, p.y) > 128
          if (dark && !inside) runs++
          inside = dark
        }
        const expected = (146 / period) * perPeriod
        expect(runs, `${dash}, width ${column + 1}: period ${period}`).toBeGreaterThanOrEqual(Math.floor(expected * 0.85))
        expect(runs, `${dash}, width ${column + 1}: period ${period}`).toBeLessThanOrEqual(Math.ceil(expected * 1.15) + 1)
      }
    })
  })

  it('a double line is two lines with paper between them', () => {
    const { pic } = scenes['double lines']()
    const svg = pic.toSVG(FIT)
    const img = raster(svg, SCALE)
    const origin = viewBoxOrigin(svg)
    for (const [y, width, distance] of [[0, 1, 1.5], [20, 2, 1.5]] as const) {
      // Across the line: ink, paper, ink — each as wide as asked.
      const profile = Array.from({ length: 81 }, (_, i) => {
        const p = pixel(origin, point(75, y - 4 + i * 0.1))
        return ink(img, p.x, p.y) > 128
      })
      const changes = profile.filter((v, i) => i > 0 && v !== profile[i - 1]).length
      expect(changes, `width ${width}: ${profile.map((v) => (v ? '#' : '.')).join('')}`).toBe(4)
      const middle = pixel(origin, point(75, y))
      expect(ink(img, middle.x, middle.y), `width ${width}, ${distance} apart: the middle`).toBeLessThan(40)
    }
  })
})
