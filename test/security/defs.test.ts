// @vitest-environment jsdom
/**
 * Many pictures on one page. An id counts for the whole page and
 * `url(#…)` finds the first element that has it, so a definition one
 * picture names must be the same definition wherever that name is
 * used: equal ones may share an id, different ones never do. And every
 * reference a picture makes resolves inside that picture.
 */
import { describe, expect, it } from 'vitest'
import { demos } from '../../examples/manifest'
import { point } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { path } from '../../src/path/Path'
import { textAlongPath } from '../../src/path/TextPath'
import { picture } from '../../src/picture/Picture'
import { fillPatterns } from '../../src/render/patterns'
import { random, seeds, type Random } from '../invariants/random'

/** A definition as it reads without its own id. */
const body = (el: Element) => {
  const copy = el.cloneNode(true) as Element
  copy.removeAttribute('id')
  return copy.outerHTML
}

/** Each definition a picture holds, by id, and the ids it refers to. */
function definitions(svg: Element) {
  const defined = new Map<string, string>()
  for (const el of svg.querySelectorAll('defs > [id]')) defined.set(el.id, body(el))
  const used = new Set<string>()
  for (const el of svg.querySelectorAll('*')) {
    for (const a of el.attributes) {
      for (const m of a.value.matchAll(/url\(#([^)]+)\)/g)) used.add(m[1]!)
      if (/^(xlink:)?href$/.test(a.name) && a.value.startsWith('#')) used.add(a.value.slice(1))
    }
  }
  return { defined, used }
}

/** All of them on one page: an id names one definition, and each picture finds its own. */
function onePage(svgs: Element[]) {
  const page = new Map<string, string>()
  let shared = 0
  svgs.forEach((svg, i) => {
    const { defined, used } = definitions(svg)
    for (const id of used) {
      const own = svg.querySelector(`[id="${CSS.escape(id)}"]`)
      expect(own, `picture ${i} refers to #${id}, which it does not hold`).not.toBeNull()
    }
    for (const [id, def] of defined) {
      const seen = page.get(id)
      if (seen === undefined) page.set(id, def)
      else {
        expect(def, `#${id} names two definitions`).toBe(seen)
        shared++
      }
    }
  })
  return { ids: page.size, shared }
}

const parse = (s: string) => new DOMParser().parseFromString(s, 'image/svg+xml').documentElement

describe('definitions on one page', () => {
  it('every example, side by side', () => {
    const svgs = demos.map((demo) => {
      const div = document.createElement('div')
      demo.render(div)
      return div.querySelector('svg')!
    })
    const { ids, shared } = onePage(svgs)
    // Several examples use the same tips and the same gradients.
    expect(ids).toBeGreaterThan(50)
    expect(shared).toBeGreaterThan(0)
  })

  const COLOURS = ['#2563eb', '#dc2626', '#16a34a', 'black', 'rgba(0,0,0,0.3)']
  const TIPS = ['stealth', 'latex', 'to', 'circle', 'bar'] as const
  /** A picture with a few of every kind of definition, drawn from a small set so that some coincide. */
  function full(r: Random) {
    const pic = picture()
    const c = () => r.pick(COLOURS)
    pic.node('a', { at: point(0, 0), text: 'a', style: { dropShadow: { offsetX: r.int(1, 3), offsetY: 2, blur: r.int(1, 3), color: c() }, gradient: { type: r.pick(['linear', 'radial'] as const), stops: [{ offset: 0, color: c() }, { offset: 1, color: c() }] } } })
    pic.node('b', { at: point(120, 40), text: 'b', style: { fillPattern: { pattern: r.pick(Object.values(fillPatterns)), color: c(), scale: r.pick([1, 2]) } } })
    pic.edge('a', 'b', { arrowEnd: { tip: r.pick(TIPS), length: r.pick([6, 8, 10]), color: c() }, arrowStart: r.pick(TIPS) })
    pic.scope({ clip: circle(point(60, 60), r.int(10, 30)), fading: r.pick(['west', 'east', 'north'] as const) }, (s) => {
      s.draw(path().moveTo(0, 60).lineTo(120, 60), { style: { stroke: c() } })
    })
    pic.draw(textAlongPath(path().moveTo(0, 100).lineTo(r.int(100, 140), 100), 'along'))
    return parse(pic.toSVG({ fit: true }))
  }

  it.each(seeds(20))('seed %i: 50 pictures full of definitions, side by side', (seed) => {
    const r = random(seed)
    const { ids, shared } = onePage(Array.from({ length: 50 }, () => full(r)))
    expect(ids).toBeGreaterThan(50)
    expect(shared).toBeGreaterThan(0)
  })

  it('keeps each picture to itself with idPrefix, though they are the same', () => {
    const make = (idPrefix: string) => {
      const pic = picture()
      pic.edge(point(0, 0), point(50, 0), { arrowEnd: 'stealth', style: { gradient: { type: 'linear', stops: [{ offset: 0, color: 'red' }, { offset: 1, color: 'blue' }] } } })
      return parse(pic.toSVG({ fit: true, idPrefix }))
    }
    const [a, b] = [make('one-'), make('two-')]
    const ids = (svg: Element) => [...definitions(svg).defined.keys()]
    expect(ids(a).length).toBeGreaterThan(1)
    expect(ids(a).filter((id) => ids(b).includes(id))).toEqual([])
    onePage([a, b])
  })
})
