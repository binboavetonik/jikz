/** `pic.text(p, t, { anchor })`: the part of the text that goes on the point, as TikZ's `anchor`. */
import { describe, expect, it } from 'vitest'
import { picture, point, type PictureTextOptions, type StandardAnchor } from '../../src/index'

const svg = (options?: PictureTextOptions) => picture().text(point(50, 50), 'Hxg', options).toSVG({ fit: true, padding: 0 })
/** The fitted view: the text's own box, as left, top, right and bottom of the point. */
const box = (options?: PictureTextOptions) => {
  const [x, y, w, h] = /viewBox="([^"]+)"/.exec(svg(options))![1]!.split(' ').map(Number) as [number, number, number, number]
  return { left: 50 - x, top: 50 - y, right: x + w - 50, bottom: y + h - 50 }
}
const attrs = (options?: PictureTextOptions) => {
  const [, tag] = /<text([^>]*)>/.exec(svg(options))!
  const at = (name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag!)?.[1]
  return [Number(at('x')), Number(at('y')), at('text-anchor'), at('dominant-baseline')]
}

describe('anchor', () => {
  it('puts that part of the text on the point', () => {
    expect(attrs()).toEqual([50, 50, 'middle', 'middle'])
    expect(attrs({ anchor: 'center' })).toEqual(attrs())
    expect(attrs({ anchor: 'mid' })).toEqual(attrs())
    expect(attrs({ anchor: 'west' })).toEqual([50, 50, 'start', 'middle'])
    expect(attrs({ anchor: 'north east' })).toEqual([50, 50, 'end', 'hanging'])
    expect(attrs({ anchor: 'base west' })).toEqual([50, 50, 'start', 'auto'])
    const [, y, , baseline] = attrs({ anchor: 'south', style: { fontSize: 10 } })
    expect([y, baseline]).toEqual([48, 'auto'])
  })

  it('knows the short names, and no others', () => {
    expect(attrs({ anchor: 'sw' as StandardAnchor })).toEqual(attrs({ anchor: 'south west' }))
    for (const wrong of ['start', 'middle', '', 'base north']) {
      expect(() => svg({ anchor: wrong as StandardAnchor }), wrong).toThrow(/Text anchor/)
    }
  })

  it('is where the fitted view looks for the text', () => {
    expect(box().left).toBeCloseTo(box().right, 4)
    expect(box({ anchor: 'west' }).left).toBeCloseTo(0, 4)
    expect(box({ anchor: 'east' }).right).toBeCloseTo(0, 4)
    expect(box({ anchor: 'north' }).top).toBeCloseTo(0, 4)
    expect(box({ anchor: 'south' }).bottom).toBeCloseTo(0, 4)
    expect(box({ anchor: 'base' }).bottom).toBeGreaterThan(0)
  })

  it('goes where `at` and `distance` say, when both are given', () => {
    expect(attrs({ at: 'south', distance: 10, anchor: 'west' })).toEqual([50, 60, 'start', 'middle'])
    const { left, top } = box({ at: 'south', distance: 10, anchor: 'west' })
    expect([Math.round(left), top < 0]).toEqual([0, true])
    // Without one, the side that faces the point goes there.
    expect(box({ at: 'south', distance: 10 }).top).toBeCloseTo(-10, 4)
  })
})
