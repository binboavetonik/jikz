import { describe, it, expect } from 'vitest'
import {
  axisShading,
  radialShading,
  ballShading,
  resolveShading,
} from '../../src/render/Shadings'

describe('axisShading', () => {
  it('builds a linear spec with from/to stops', () => {
    expect(axisShading('red', 'blue', 0)).toEqual({
      type: 'linear',
      angle: 0,
      stops: [
        { offset: 0, color: 'red' },
        { offset: 1, color: 'blue' },
      ],
    })
  })

  it('inserts a middle stop at 0.5 when given', () => {
    const spec = axisShading('red', 'blue', 0, 'green')
    expect(spec.stops).toHaveLength(3)
    expect(spec.stops[1]).toEqual({ offset: 0.5, color: 'green' })
  })
})

describe('radialShading', () => {
  it('builds a radial spec centered with inner→outer stops', () => {
    expect(radialShading('#ffffff', '#000000')).toEqual({
      type: 'radial',
      cx: 0.5,
      cy: 0.5,
      r: 0.5,
      stops: [
        { offset: 0, color: '#ffffff' },
        { offset: 1, color: '#000000' },
      ],
    })
  })
})

describe('ballShading', () => {
  const colors = (c: string) => ballShading(c).stops.map((s) => s.color)

  it('is lit from the upper left, with the stops of TikZ’s ball', () => {
    const spec = ballShading('#0000ff')
    expect(spec).toMatchObject({ type: 'radial', cx: 0.5, cy: 0.5, fx: 0.3, fy: 0.3 })
    // blue!15!white, blue!75!white, blue!70!black, blue!50!black, black
    expect(colors('#0000ff')).toEqual(['#d9d9ff', '#4040ff', '#0000b3', '#000080', '#000000'])
  })

  it('reads a CSS name, with CSS’s colour, a short hex and rgb() alike', () => {
    expect(colors('blue')).toEqual(colors('#0000ff'))
    expect(colors('Teal')).toEqual(colors('#008080'))
    expect(colors('#f00')).toEqual(colors('rgb(255, 0, 0)'))
    expect(colors('red')).toEqual(colors('#ff0000'))
  })

  it('leaves a colour alone that only a browser can read', () => {
    expect(colors('var(--brand)').slice(0, 4)).toEqual(Array(4).fill('var(--brand)'))
  })
})

describe('resolveShading', () => {
  it('prefers an explicit gradient spec', () => {
    const spec = { type: 'radial' as const, stops: [] }
    expect(resolveShading({ gradient: spec })).toBe(spec)
  })

  it('maps left/rightColor to a horizontal axis shading', () => {
    const spec = resolveShading({ leftColor: 'red', rightColor: 'blue' })
    expect(spec.type).toBe('linear')
    expect((spec as { angle: number }).angle).toBe(0)
    expect(spec.stops.map((s) => s.color)).toEqual(['red', 'blue'])
  })

  it('maps top/bottomColor to a vertical axis shading', () => {
    const spec = resolveShading({ topColor: 'red', bottomColor: 'blue' })
    expect(spec.type).toBe('linear')
    expect((spec as { angle: number }).angle).toBe(270)
    expect(spec.stops.map((s) => s.color)).toEqual(['red', 'blue'])
  })

  it('maps inner/outerColor to a radial shading', () => {
    const spec = resolveShading({ innerColor: 'white', outerColor: 'black' })
    expect(spec.type).toBe('radial')
    expect(spec.stops.map((s) => s.color)).toEqual(['white', 'black'])
  })

  it('maps ballColor to a ball shading', () => {
    const spec = resolveShading({ ballColor: '#dc2626' })
    expect(spec.type).toBe('radial')
    expect((spec as { fx?: number }).fx).toBe(0.3)
  })

  it('resolves named shadings', () => {
    expect(resolveShading({ shading: 'radial' }).type).toBe('radial')
    expect(resolveShading({ shading: 'ball' }).type).toBe('radial')
    expect(resolveShading({ shading: 'axis' }).type).toBe('linear')
  })

  it('has TikZ’s colours where none are given: gray to white, downwards and outwards, and a blue ball', () => {
    const ramp = (o?: Parameters<typeof resolveShading>[0]) => resolveShading(o).stops.map((s) => s.color)
    expect(resolveShading()).toMatchObject({ type: 'linear', angle: 270 })
    expect(ramp()).toEqual(['#808080', '#ffffff'])
    expect(ramp({ shading: 'radial' })).toEqual(['#808080', '#ffffff'])
    expect(resolveShading({ shading: 'ball' })).toEqual(ballShading('blue'))
    expect(ramp({ topColor: 'red' })).toEqual(['red', '#ffffff'])
    expect(ramp({ bottomColor: 'red' })).toEqual(['#808080', 'red'])
    expect(ramp({ rightColor: 'red' })).toEqual(['#808080', 'red'])
    expect(ramp({ innerColor: 'red' })).toEqual(['red', '#ffffff'])
    expect(ramp({ outerColor: 'red' })).toEqual(['#808080', 'red'])
  })
})
