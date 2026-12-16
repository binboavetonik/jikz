/** Decorations: TikZ's shapes, fitted to the guide. */
import { describe, it, expect } from 'vitest'
import { point } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { line } from '../../src/geometry/Line'
import { rect } from '../../src/geometry/Rectangle'
import { path, polylinePath, type Path } from '../../src/path/Path'
import type { PathLike } from '../../src/path/PathLike'
import { offsetPath } from '../../src/path/PathOperations'
import {
  bracePath,
  bracketPath,
  bumpsPath,
  coilPath,
  decoratePath,
  hasDecoration,
  randomStepsPath,
  registerDecoration,
  registeredDecorations,
  sawPath,
  snakePath,
  zigzagPath,
  type DecorationOptions,
} from '../../src/path/PathDecorations'
import { Transform } from '../../src/core/Transform'
import { picture } from '../../src/picture/Picture'
import { degToRad } from '../../src/utils/math'

const waves = { snakePath, zigzagPath, sawPath, coilPath, bumpsPath, randomStepsPath }
const all: Record<string, (guide: PathLike, options?: DecorationOptions) => Path> = { ...waves, bracePath }
const straight = line(point(0, 0), point(100, 0))
const curve = path().moveTo(point(0, 0)).curveTo(point(25, -50), point(75, 50), point(100, 0))
const corner = polylinePath([point(0, 0), point(60, 0), point(60, 45)])

/** Where the segments end. */
const stops = (p: Path) => p.segments.flatMap((s) => s.points.slice(-1))
const near = (p: Path, x: number, y: number) => stops(p).some((q) => q.distanceTo(point(x, y)) < 1e-6)

describe.each(Object.entries(all))('%s', (_name, decorate) => {
  it.each([
    ['a line', straight],
    ['a curve', curve],
    ['a corner', corner],
    ['a length that no wave fits', line(point(0, 0), point(101.7, 3))],
  ] as const)('begins and ends where %s does', (_guide, guide) => {
    const out = decorate(guide)
    const { start, end } = 'start' in guide ? guide : { start: guide.startPoint!, end: guide.endPoint! }
    expect(out.startPoint!.distanceTo(start)).toBeLessThan(1e-6)
    expect(out.endPoint!.distanceTo(end)).toBeLessThan(1e-6)
    expect(out.subpaths).toHaveLength(1)
  })

  it('stays within its amplitude of the line', () => {
    const [, top, , bottom] = decorate(straight, { amplitude: 6 }).bounds
    expect(top).toBeGreaterThanOrEqual(-6 - 1e-6)
    expect(bottom).toBeLessThanOrEqual(6 + 1e-6)
    expect(top).toBeLessThan(0)
  })

  it('is mirrored to the other side, its raise too', () => {
    const [, top, , bottom] = decorate(straight, { raise: 20 }).bounds
    const [, t, , b] = decorate(straight, { raise: 20, mirror: true }).bounds
    expect(bottom).toBeLessThan(0)
    expect([t, b].map((v) => v.toFixed(6))).toEqual([-bottom, -top].map((v) => v.toFixed(6)))
  })

  it('draws every piece of a guide, and nothing for an empty one', () => {
    const two = polylinePath([point(0, 0), point(50, 0)]).moveTo(point(0, 40)).lineTo(point(50, 40))
    const out = decorate(two)
    expect(out.subpaths).toHaveLength(2)
    expect(out.subpaths[1]!.endPoint!.distanceTo(point(50, 40))).toBeLessThan(1e-6)
    expect(decorate(path().moveTo(point(5, 5))).isEmpty).toBe(true)
    expect(decorate(line(point(5, 5), point(5, 5))).isEmpty).toBe(true)
  })

  it('has px sizes and the same left in a picture with y up', () => {
    const math = picture({ frame: 'math' })
    math.draw(decorate(line(point(0, 0), point(3, 0)), { amplitude: 5 }))
    const px = picture()
    px.draw(decorate(line(point(0, 0), point(math.frame.length(3), 0)), { amplitude: 5 }))
    expect(math.toSVG({ fit: true })).toBe(px.toSVG({ fit: true }))
  })
})

describe.each(Object.entries(waves))('%s round a shape', (_name, decorate) => {
  it('keeps the corners of a box and closes', () => {
    const out = decorate(rect(0, 0, 80, 45))
    for (const [x, y] of [[0, 0], [80, 0], [80, 45], [0, 45]] as const) expect(near(out, x, y)).toBe(true)
    expect(out.isClosed).toBe(true)
    expect(out.subpaths).toHaveLength(1)
  })

  it('closes round a circle', () => {
    const out = decorate(circle(point(0, 0), 30))
    expect(out.isClosed).toBe(true)
    for (const p of stops(out)) expect(Math.abs(p.length - 30)).toBeLessThan(6)
  })

  it('leaves the ends plain, or out', () => {
    const out = decorate(straight, { preLength: 20, postLength: 30 })
    expect(out.toSVGPath()).toMatch(/^M 0 0 L 20 0 /)
    expect(out.toSVGPath()).toMatch(/70 0 L 100 0$/)
    const cut = decorate(straight, { preLength: 20, postLength: 30, pre: 'moveto', post: 'moveto' })
    expect([cut.startPoint!.x, cut.endPoint!.x].map(Math.round)).toEqual([20, 70])
    expect(decorate(straight, { preLength: 60, postLength: 60 }).toSVGPath()).toBe('M 0 0 L 100 0')
  })
})

describe('the shapes', () => {
  const guide = line(point(0, 0), point(40, 0))
  const opts = { amplitude: 4, segmentLength: 20 }

  it('zigzag: peaks a quarter and three quarters into each wave', () => {
    expect(zigzagPath(guide, opts).toSVGPath(6)).toBe('M 0 0 L 5 -4 L 15 4 L 25 -4 L 35 4 L 40 0')
  })

  it('saw: a slope and a sheer drop', () => {
    expect(sawPath(guide, opts).toSVGPath(6)).toBe('M 0 0 L 20 -4 L 20 0 L 40 -4 L 40 0')
  })

  it('bumps: two half-ellipses to a segment, on the left', () => {
    const out = bumpsPath(guide, opts)
    expect(stops(out).map((p) => [p.x, p.y].map((v) => +v.toFixed(6) || 0))).toEqual([
      [0, 0], [5, -4], [10, 0], [15, -4], [20, 0], [25, -4], [30, 0], [35, -4], [40, 0],
    ])
  })

  it('snake: level at the ends and at every crest', () => {
    const out = snakePath(guide, opts)
    for (const t of [0, 1]) expect(Math.sin(degToRad(out.tangentAt(t)))).toBeCloseTo(0)
    const crests = stops(out).slice(1, -1)
    expect(crests.map((p) => Math.round(p.y))).toEqual([-4, 4, -4, 4])
    for (const s of out.segments.slice(1)) expect(s.type).toBe('C')
  })

  it('snake round a circle has no seam', () => {
    const out = snakePath(circle(point(0, 0), 30))
    const last = out.segments[out.segments.length - 2]!
    const first = out.segments[1]!
    const at = out.startPoint!
    expect(last.points[2]!.distanceTo(at)).toBeLessThan(1e-6)
    expect(last.points[1]!.angleTo(at)).toBeCloseTo(at.angleTo(first.points[0]!), 4)
  })

  it('coil: loops back over itself', () => {
    const xs = stops(coilPath(line(point(0, 0), point(100, 0)), { amplitude: 8 })).map((p) => p.x)
    expect(xs.some((x, i) => i > 0 && x < xs[i - 1]!)).toBe(true)
    // Too short for a single turn: a plain line.
    expect(coilPath(line(point(0, 0), point(5, 0)), { amplitude: 8 }).toSVGPath()).toBe('M 0 0 L 5 0')
  })

  it('random steps: the same for the same seed', () => {
    const draw = (seed?: number) => randomStepsPath(straight, { seed }).toSVGPath()
    expect(draw()).toBe(draw())
    expect(draw(3)).toBe(draw(3))
    expect(draw(3)).not.toBe(draw(4))
    for (const s of randomStepsPath(straight).segments.slice(1)) expect(s.type).toBe('L')
  })

  it('a wave takes as many whole turns as fit best', () => {
    const teeth = (length: number) => sawPath(line(point(0, 0), point(length, 0)), opts).segments.length / 2
    expect([38, 49, 51, 4].map((l) => Math.floor(teeth(l)))).toEqual([2, 2, 3, 1])
  })
})

describe('bracePath', () => {
  const tip = (p: Path) => stops(p).reduce((a, b) => (Math.abs(b.y) > Math.abs(a.y) ? b : a))

  it('puts its tip over the middle, or where aspect says', () => {
    expect(tip(bracePath(straight, { amplitude: 20 })).toString()).toBe(point(50, -20).toString())
    expect(tip(bracePath(straight, { aspect: 0.25 })).x).toBeCloseTo(25)
    expect(tip(bracePath(straight, { mirror: true })).y).toBeCloseTo(10)
  })

  it('folds its arms into a span too short for them', () => {
    const out = bracePath(line(point(0, 0), point(20, 0)), { amplitude: 40 })
    for (const p of stops(out)) {
      expect(p.x).toBeGreaterThanOrEqual(-1e-9)
      expect(p.x).toBeLessThanOrEqual(20 + 1e-9)
    }
  })

  it('follows a curved guide at half its amplitude', () => {
    const arc = path().moveTo(point(0, 0)).arc(180, 360, 50)
    const out = bracePath(arc, { amplitude: 10 })
    const middle = out.segments.filter((s) => s.type === 'A')
    expect(middle).toHaveLength(2)
    for (const s of middle) expect(s.rx).toBeCloseTo(55)
  })

  it('says what it wants when given two points', () => {
    // @ts-expect-error the signature up to 0.10
    expect(() => bracePath(point(0, 0), point(100, 0), 20)).toThrow(/Expected a path to follow/)
  })
})

describe('bracketPath', () => {
  it('is the guide with a jaw at either end', () => {
    expect(bracketPath(straight, { amplitude: 15 }).toSVGPath(6)).toBe('M 0 -15 L 0 0 L 100 0 L 100 -15')
    expect(bracketPath(straight, { raise: 5, mirror: true }).toSVGPath(6)).toBe('M 0 15 L 0 5 L 100 5 L 100 15')
  })
})

describe('decorations by name', () => {
  it('knows the built-in ones under their TikZ names', () => {
    expect(registeredDecorations()).toEqual(
      expect.arrayContaining(['snake', 'zigzag', 'saw', 'coil', 'bumps', 'random steps', 'brace'])
    )
    expect(decoratePath(straight, 'zigzag', { amplitude: 4 }).toSVGPath()).toBe(
      zigzagPath(straight, { amplitude: 4 }).toSVGPath()
    )
    expect(() => decoratePath(straight, 'unknown')).toThrow(/Unknown decoration: "unknown" \(known: "snake"/)
  })

  it('takes one of your own, drawn in px in any picture', () => {
    registerDecoration('beside', (p) => offsetPath(p, 5))
    expect(hasDecoration('beside')).toBe(true)
    expect(decoratePath(straight, 'beside').toSVGPath()).toBe('M 0 5 L 100 5')
    const svg = picture({ frame: 'math', unit: 10 })
      .draw(decoratePath(line(point(0, 0), point(3, 0)), 'beside'))
      .toSVG({ fit: true })
    expect(svg).toContain('d="M 0 5 L 30 5"')
  })

  it('keeps px sizes in a scaled scope', () => {
    const pic = picture()
    pic.scope({ transform: Transform.scaling(3) }, (s) => {
      s.draw(sawPath(line(point(0, 0), point(20, 0)), { amplitude: 4 }))
    })
    expect(pic.toSVG({ fit: true })).toMatch(/L 12 -4 L 12 0/)
  })
})
