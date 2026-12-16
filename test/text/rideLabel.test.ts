/** Labels riding a line: clear of it by `distance`, whatever the text's size and the line's slope. */
import { describe, it, expect } from 'vitest'
import { point, type Point } from '../../src/core/Point'
import { edge } from '../../src/node/Edge'
import { path, type Path } from '../../src/path/Path'
import { rideLabel, type RiddenLabel } from '../../src/text/rideLabel'
import type { MathRenderer } from '../../src/render/MathRenderer'

/** Distance from a label's box to the nearest point of a line. */
function gap(p: Path, { at, width, height, rotate = 0 }: RiddenLabel): number {
  let min = Infinity
  for (let i = 0; i <= 4000; i++) {
    const q = p.pointAt(i / 4000).sub(at).rotate(-rotate)
    min = Math.min(min, Math.hypot(Math.max(0, Math.abs(q.x) - width / 2), Math.max(0, Math.abs(q.y) - height / 2)))
  }
  return min
}
/** Which side of the direction of travel a label is on: negative is left. */
const side = (p: Path, f: number, at: Point) => {
  const t = p.tangentAt(f)
  return Math.sign(at.sub(p.pointAt(f)).rotate(-t).y)
}

const line = (angle: number) => path().moveTo(point(0, 0)).lineTo(point(300, 0).rotate(angle))

describe('a label beside a straight line', () => {
  const slopes = [0, 10, 45, 80, 90, 135, 180, 225, 270, 300]
  it.each(slopes)('keeps its gap at %i°, on either side, for any text', (angle) => {
    for (const text of ['x', 'a rather long label', 'two\nlines']) {
      for (const swap of [false, true]) {
        for (const sloped of [false, true]) {
          const p = line(angle)
          const label = rideLabel(p, { text, swap, sloped })
          expect(gap(p, label)).toBeCloseTo(4, 1)
          expect(side(p, 0.5, label.at)).toBe(swap ? 1 : -1)
        }
      }
    }
  })

  it('honours `distance`, down to touching', () => {
    for (const distance of [0, 12]) expect(gap(line(30), rideLabel(line(30), { text: 'abc', distance }))).toBeCloseTo(distance, 1)
  })
})

describe('a label beside a curve', () => {
  it.each([30, 45, 60])('never touches an edge bent by %i°, outside or inside the bend', (bendAngle) => {
    const { path: p } = edge(point(0, 0), point(160, 0), { bendAngle })
    for (const swap of [false, true]) {
      for (const pos of [0.3, 0.5, 0.7]) {
        expect(gap(p, rideLabel(p, { text: 'label', swap, pos })), `${swap} ${pos}`).toBeGreaterThan(1)
      }
    }
  })
})

describe('where along, and which way', () => {
  const corner = path().moveTo(point(0, 0)).lineTo(point(100, 0)).lineTo(point(100, 40))

  it('`pos` is a fraction of the length; `{ t }` is TikZ\'s', () => {
    const at = (pos: number | { t: number }) => rideLabel(corner, { text: 'x', pos, at: 'center' }).at
    expect(at(0.5)).toEqual(point(70, 0))
    expect(at({ t: 0.5 })).toEqual(point(100, 0))
    expect(at({ t: 0.75 })).toEqual(point(100, 20))
  })

  it('`at` is a direction from the point, turned with a sloped label', () => {
    const p = line(90)
    const { at, height } = rideLabel(p, { text: 'x', at: 'south' })
    expect(at.equals(point(0, 150 + 4 + height / 2))).toBe(true)
    const sloped = rideLabel(p, { text: 'x', at: 'north', sloped: true })
    expect(sloped.rotate).toBe(90)
    expect(sloped.at.equals(point(4 + sloped.height / 2, 150))).toBe(true) // above the text, right of the line
  })

  it('a sloped label never reads upside down, and its side does not flip with it', () => {
    for (const angle of [0, 60, 120, 180, 240, 300]) {
      const label = rideLabel(line(angle), { text: 'x', sloped: true })
      expect(Math.abs(label.rotate!)).toBeLessThanOrEqual(90)
      expect(side(line(angle), 0.5, label.at)).toBe(-1)
    }
  })
})

describe('a formula on a line', () => {
  const sized = (width: number, height: number): MathRenderer => ({
    renderToString: (tex) => tex,
    measure: () => ({ width, height }),
  })

  it('is given the room its renderer says it takes', () => {
    const p = line(0)
    const label = rideLabel(p, { text: '$\\sum_{i=0}^n x_i$' }, sized(70, 40))
    expect(label).toMatchObject({ width: 70, height: 40 })
    expect(label.at.equals(point(150, -24))).toBe(true)
  })
})
