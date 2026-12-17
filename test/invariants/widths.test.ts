/**
 * Line widths keep TikZ's order wherever they are drawn: on a path, a
 * node or an edge, named or as a value, given on the item, on a scope or
 * through `every`, in a scaled or turned scope and in the math frame.
 * `thin` is the width of a line that says nothing.
 */
import { describe, expect, it } from 'vitest'
import { point } from '../../src/core/Point'
import { Transform } from '../../src/core/Transform'
import { line } from '../../src/geometry/Line'
import type { Scope } from '../../src/picture/Container'
import { picture, type PictureOptions } from '../../src/picture/Picture'
import { ultraThin, veryThin, thin, semithick, thick, veryThick, ultraThick } from '../../src/render/presets'
import type { StyleSpec } from '../../src/render/StyleMapper'

const ORDER = [
  ['ultra thin', ultraThin],
  ['very thin', veryThin],
  ['thin', thin],
  ['semithick', semithick],
  ['thick', thick],
  ['very thick', veryThick],
  ['ultra thick', ultraThick],
] as const

type Draw = (s: Scope, style: StyleSpec | undefined) => void
type Within = (options: PictureOptions, inside: (s: Scope) => void) => string

/** What is drawn, with the class that finds it in the SVG. */
const ITEMS: Record<string, Draw> = {
  path: (s, style) => s.draw(line(point(0, 0), point(2, 1)), { style, className: 'probe' }),
  node: (s, style) => s.node('n', { at: point(0, 0), text: 'n', style, className: 'probe' }),
  edge: (s, style) => {
    s.node('a', { at: point(0, 0), text: 'a' })
    s.node('b', { at: point(3, 0), text: 'b' })
    s.edge('a', 'b', { style, arrowEnd: 'stealth', className: 'probe' })
  },
}

/** Where it is drawn. */
const PLACES: Record<string, Within> = {
  'a picture': (o, inside) => {
    const pic = picture(o)
    inside(pic as unknown as Scope)
    return pic.toSVG()
  },
  'a scaled scope': (o, inside) => {
    const pic = picture(o)
    pic.scope({ scale: 3 }, inside)
    return pic.toSVG()
  },
  'a turned and shifted scope': (o, inside) => {
    const pic = picture(o)
    pic.scope({ transform: Transform.rotation(30).compose(Transform.translation(5, 7)) }, inside)
    return pic.toSVG()
  },
  'nested scopes': (o, inside) => {
    const pic = picture(o)
    pic.scope({}, (s) => s.scope({ scale: 0.5 }, inside))
    return pic.toSVG()
  },
}

/** How the width is given. */
const GIVEN: Record<string, (name: string, value: object) => { item?: StyleSpec; scope?: object }> = {
  'by name on the item': (name) => ({ item: name }),
  'as a value on the item': (_, value) => ({ item: value }),
  'in a list on the item': (name) => ({ item: ['red', name] }),
  'on the scope': (name) => ({ scope: { style: name } }),
  'through every': (name) => ({ scope: { every: { path: name, node: name, edge: name } } }),
}

/** The stroke width of the element marked `probe`, or of the first one inside it. */
function width(svg: string): number {
  const at = svg.indexOf('class="probe"')
  expect(at).toBeGreaterThan(-1)
  const m = /stroke-width="([^"]+)"/.exec(svg.slice(svg.lastIndexOf('<', at)))
  return Number(m![1])
}

describe.each(Object.keys(ITEMS))('a %s', (item) => {
  describe.each(Object.keys(PLACES))('in %s', (place) => {
    it.each(Object.keys(GIVEN))('given %s, in the screen and the math frame', (given) => {
      for (const frame of [{}, { frame: 'math' } as const]) {
        const draw = (name: string | undefined, value: object | undefined) =>
          width(
            PLACES[place]!(frame, (s) => {
              const g = name === undefined ? {} : GIVEN[given]!(name, value!)
              if (g.scope) s.scope(g.scope, (inner) => ITEMS[item]!(inner, g.item))
              else ITEMS[item]!(s, g.item)
            })
          )
        const widths = ORDER.map(([name, value]) => draw(name, value))
        for (let i = 1; i < widths.length; i++) {
          expect(widths[i], `${ORDER[i]![0]} after ${ORDER[i - 1]![0]}: ${widths.join(' ')}`).toBeGreaterThan(widths[i - 1]!)
        }
        expect(widths[2], `thin is the default: ${widths.join(' ')}`).toBe(draw(undefined, undefined))
      }
    })
  })
})
