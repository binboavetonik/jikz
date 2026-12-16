/** What is registered holds for the whole process, so it can be taken back; a palette does not. */
import { afterEach, describe, expect, it } from 'vitest'
import {
  circle, color, definePalette, hasArrowTip, hasStyle, line, path, picture, point, registerArrowTip, registerColor,
  registerStyle, registeredArrowTips, registeredColors, registeredStyles, resolveStyle,
  unregisterArrowTip, unregisterColor, unregisterStyle,
} from '../../src/index'
import {
  decoratePath, hasDecoration, registerDecoration, registeredDecorations, unregisterDecoration,
} from '../../src/decorations'

afterEach(() => {
  registeredStyles().forEach(unregisterStyle)
  registeredColors().forEach(unregisterColor)
  registeredArrowTips().forEach(unregisterArrowTip)
  registeredDecorations().forEach(unregisterDecoration)
})

describe('what is registered', () => {
  it('can be taken back', () => {
    registerStyle('ours', { stroke: '#123456' })
    registerColor('Ours', '#123456')
    registerArrowTip('ours', { d: 'M 0 -5 L 10 0 L 0 5 Z' })
    registerDecoration('ours', (p) => p)
    expect([hasStyle('ours'), hasArrowTip('ours'), hasDecoration('ours'), color('ours')]).toEqual([true, true, true, '#123456'])

    for (const forget of [unregisterStyle, unregisterColor, unregisterArrowTip, unregisterDecoration]) {
      expect([forget('ours'), forget('ours')]).toEqual([true, false])
    }
    expect([hasStyle('ours'), hasArrowTip('ours'), hasDecoration('ours')]).toEqual([false, false, false])
    expect(() => color('ours')).toThrow(/cannot parse/)
  })

  it('stands in front of a built-in one only as long as it is there', () => {
    const drawn = () => picture().draw(line(point(0, 0), point(50, 0)), { style: { arrowEnd: 'stealth' } }).toSVG({ width: 50, height: 9 })
    const wave = () => decoratePath(path().moveTo(0, 0).lineTo(90, 0), 'snake').toSVGPath()
    const before = [drawn(), wave(), resolveStyle('thick'), color('teal'), registeredArrowTips(), registeredDecorations()]

    registerArrowTip('stealth', { d: 'M 0 -5 L 10 0 L 0 5 Z' })
    registerDecoration('snake', (p) => p)
    registerStyle('thick', { strokeWidth: 9 })
    registerColor('teal', '#123456')
    expect([drawn(), wave(), resolveStyle('thick'), color('teal')].map((now, i) => now === before[i])).toEqual([false, false, false, false])

    unregisterArrowTip('stealth')
    unregisterDecoration('snake')
    unregisterStyle('thick')
    unregisterColor('teal')
    expect([drawn(), wave(), resolveStyle('thick'), color('teal'), registeredArrowTips(), registeredDecorations()]).toEqual(before)
  })

  it('and a built-in one stays when there is nothing of that name', () => {
    expect([unregisterArrowTip('stealth'), unregisterDecoration('snake')]).toEqual([false, false])
    expect([hasArrowTip('stealth'), hasDecoration('snake')]).toEqual([true, true])
  })
})

describe('definePalette', () => {
  const ink = definePalette({ Brand: '#0000ff', soft: 'brand!20', green: '#008000' })

  it('knows its own names, in terms of each other, then the usual ones', () => {
    expect([ink('brand'), ink('soft'), ink('soft!50!black'), ink('red!50!brand')]).toEqual(['#0000ff', '#ccccff', '#666680', '#800080'])
    expect([ink('#fff'), ink('tomato'), ink('green'), color('green')]).toEqual(['#ffffff', '#ff6347', '#008000', '#00ff00'])
  })

  it('is seen by nothing else', () => {
    expect(() => color('brand')).toThrow(/cannot parse/)
    expect(() => definePalette({})('brand')).toThrow(/cannot parse/)
    expect(registeredColors()).toEqual([])
  })

  it('comes before what is registered', () => {
    registerColor('brand', '#111111')
    expect([ink('brand'), color('brand')]).toEqual(['#0000ff', '#111111'])
  })
})

it('a colour expression written into a style says what to write', () => {
  const pic = () => picture().draw(circle(point(5, 5), 4), { style: { fill: 'blue!30' } })
  expect(() => pic().toSVG({ width: 10, height: 10 })).toThrow(/fill="blue!30".*color\('blue!30'\)/)
})
