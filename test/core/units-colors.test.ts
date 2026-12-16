import { describe, it, expect } from 'vitest'
import { cm, mm, inch, pt, bp, em, ex, length } from '../../src/core/units'
import { color, mix, parseColor, registerColor, xcolor } from '../../src/core/color'
import { cssColor } from '../../src/core/cssColors'

describe('lengths', () => {
  it('convert at 96 px per inch, with TeX points', () => {
    expect(cm(1)).toBeCloseTo(37.795, 3)
    expect(mm(10)).toBeCloseTo(cm(1))
    expect(inch(1)).toBe(96)
    expect(pt(72.27)).toBeCloseTo(96)
    expect(bp(72)).toBe(96)
  })
  it('parse TikZ length strings', () => {
    expect(length('2cm')).toBeCloseTo(cm(2))
    expect(length('10 pt')).toBeCloseTo(pt(10))
    expect(length('-3mm')).toBeCloseTo(mm(-3))
    expect(length('12px')).toBe(12)
    expect(length('7')).toBe(7)
    expect(length(7)).toBe(7)
    expect(() => length('2 furlongs')).toThrow(/unknown unit/)
    expect(() => length('cm')).toThrow(/cannot parse/)
  })
  it('em and ex go by a font size, text\'s default unless given', () => {
    expect(em(2)).toBe(28)
    expect(em(2, 10)).toBe(20)
    expect(ex(1, 10)).toBeCloseTo(4.30554) // cmr10's
    expect(ex(5)).toBeCloseTo(30.139, 3)
    expect(length('2.5em')).toBe(em(2.5))
    expect(length('3ex', 20)).toBeCloseTo(ex(3, 20))
    expect(length('2cm', 20)).toBe(cm(2))
  })
})

describe('colours', () => {
  it('evaluates xcolor expressions', () => {
    expect(color('blue')).toBe('#0000ff')
    expect(color('blue!30')).toBe('#b3b3ff')
    expect(color('blue!30!black')).toBe('#00004d')
    expect(color('red!50!blue')).toBe('#800080')
    expect(color('red!50!blue!50!white')).toBe('#c080c0')
    expect(color('#2563eb')).toBe('#2563eb')
    expect(color('#fff')).toBe('#ffffff')
    expect(color('rgb(0, 128, 255)')).toBe('#0080ff')
  })
  it('mix is the operation underneath', () => {
    expect(mix('blue', 'white', 0.3)).toBe(color('blue!30'))
    expect(parseColor(xcolor.orange!)).toEqual({ r: 255, g: 128, b: 0 })
  })
  it('knows the CSS names, behind xcolor\'s', () => {
    expect(color('steelblue')).toBe('#4682b4')
    expect(color('SteelBlue!50')).toBe(mix('#4682b4', 'white', 0.5))
    expect(color('rebeccapurple')).toBe('#663399')
    expect(Object.keys(xcolor).filter((n) => cssColor(n) !== xcolor[n])).toEqual([
      'green', 'darkgray', 'lightgray', 'brown', 'lime', 'orange', 'pink', 'purple', 'violet',
    ])
    expect(color('green')).toBe('#00ff00') // CSS's is #008000
  })
  it('reads the CSS functions, and refuses to drop an alpha', () => {
    for (const c of ['hsl(210, 50%, 40%)', 'hsl(210deg 50 40)', 'hsla(570, 50%, 40%, 1)', 'rgb(20% 40% 60%)', 'rgb(51 102 153 / 100%)']) {
      expect(color(c), c).toBe('#336699')
    }
    expect(() => color('rgba(0, 0, 0, 0.5)')).toThrow(/see-through.*fillOpacity/)
    for (const c of ['rgb(1, 2)', 'rgb(1, 2, 3, 1, 5)', 'hsl(1turn 2 3)', 'rgb(a, b, c)', '#12345']) {
      expect(() => color(c), c).toThrow(/cannot parse/)
    }
  })
  it('registerColor names a colour for later expressions', () => {
    registerColor('brand', 'blue!60!black')
    expect(color('brand!50')).toBe(mix('brand', 'white', 0.5))
    expect(() => color('nope!50')).toThrow(/cannot parse "nope"/)
    expect(() => color('blue!x')).toThrow(/percentage/)
  })
})
