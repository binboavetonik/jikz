/**
 * `pathFromSVG` reads any way of writing a path — absolute or relative,
 * `H`/`V`/`S`/`T` shorthand, commands left implicit, numbers with
 * exponents or bare decimals, separators left out, arc flags packed —
 * as the path meant; and what `toSVGPath` writes reads back unchanged.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { setWarningHandler } from '../../src/core/errors'
import { point, type Point } from '../../src/core/Point'
import { Path, type PathSegment } from '../../src/path/Path'
import { pathFromSVG } from '../../src/path/svgPath'
import { random, seeds, type Random } from './random'

/** Coordinates in eighths: exact in binary, so relative ones are too. */
const coord = (r: Random) => r.int(-4000, 4000) / 8
const at = (r: Random) => point(coord(r), coord(r))

/** A number as SVG may write it. */
function num(r: Random, n: number): string {
  switch (r.int(0, 3)) {
    case 0:
      return n.toExponential()
    case 1:
      // A bare decimal: .5, -.25
      return Math.abs(n) < 1 && n !== 0 ? String(n).replace('0.', '.') : String(n)
    case 2:
      return r.chance(0.5) && n >= 0 ? `+${n}` : String(n)
    default:
      return String(n)
  }
}

/** Numbers joined as SVG allows: a sign may stand for the separator. */
function join(r: Random, parts: string[]): string {
  if (parts.length === 0) return ''
  let out = parts[0]!
  for (const part of parts.slice(1)) {
    const tight = part.startsWith('-') && r.chance(0.5)
    out += tight ? part : `${r.pick([' ', ',', ', ', '\n', '  '])}${part}`
  }
  return out
}

interface Case {
  /** What the path is, as jikz holds it. */
  segments: PathSegment[]
  /** One way of writing it. */
  d: string
}

/** A random path, and a random way of writing it. */
function randomPath(r: Random): Case {
  const segments: PathSegment[] = []
  const words: string[] = []
  let current = at(r)
  let start = current
  let last: { letter: string; cp?: Point } = { letter: '' }

  const write = (letter: string, numbers: number[], relative: boolean, flags?: [boolean, boolean]) => {
    const l = relative ? letter.toLowerCase() : letter
    let body: string
    if (flags) {
      // rx ry rotation large sweep x y; the flags may be packed together.
      const [rx, ry, rot, x, y] = numbers.map((n) => num(r, n)) as [string, string, string, string, string]
      const f = `${flags[0] ? 1 : 0}${r.chance(0.5) ? '' : ' '}${flags[1] ? 1 : 0}`
      body = `${join(r, [rx, ry, rot])} ${f}${r.chance(0.3) && !x.startsWith('+') ? '' : ' '}${join(r, [x, y])}`
    } else {
      body = join(r, numbers.map((n) => num(r, n)))
    }
    // The letter may be left out after the same one (an M's extra pairs are L's).
    const implicit = l === last.letter && l.toLowerCase() !== 'm' && l.toLowerCase() !== 'z' && r.chance(0.4)
    words.push(implicit ? ` ${body}` : `${r.pick(['', ' ', '\n'])}${l}${r.pick(['', ' '])}${body}`)
    last = { letter: l }
  }
  const rel = (p: Point) => p.sub(current)

  segments.push({ type: 'M', points: [current] })
  write('M', [current.x, current.y], false)
  let prevCubic: Point | undefined
  let prevQuad: Point | undefined

  for (let k = r.int(1, 12); k > 0; k--) {
    const relative = r.chance(0.5)
    const kind = r.int(0, 9)
    const next = at(r)
    let cubic: Point | undefined
    let quad: Point | undefined
    if (kind <= 1) {
      segments.push({ type: 'L', points: [next] })
      write('L', relative ? [rel(next).x, rel(next).y] : [next.x, next.y], relative)
    } else if (kind === 2) {
      const p = point(next.x, current.y)
      segments.push({ type: 'L', points: [p] })
      write('H', [relative ? p.x - current.x : p.x], relative)
      current = p
      prevCubic = prevQuad = undefined
      continue
    } else if (kind === 3) {
      const p = point(current.x, next.y)
      segments.push({ type: 'L', points: [p] })
      write('V', [relative ? p.y - current.y : p.y], relative)
      current = p
      prevCubic = prevQuad = undefined
      continue
    } else if (kind === 4) {
      const [c1, c2] = [at(r), at(r)]
      segments.push({ type: 'C', points: [c1, c2, next] })
      write('C', (relative ? [rel(c1), rel(c2), rel(next)] : [c1, c2, next]).flatMap((p) => [p.x, p.y]), relative)
      cubic = c2
    } else if (kind === 5) {
      // S: the first control point mirrors the last one of a curve just before, or is the current point.
      const c1 = prevCubic ? current.add(current.sub(prevCubic)) : current
      const c2 = at(r)
      segments.push({ type: 'C', points: [c1, c2, next] })
      write('S', (relative ? [rel(c2), rel(next)] : [c2, next]).flatMap((p) => [p.x, p.y]), relative)
      cubic = c2
    } else if (kind === 6) {
      const c = at(r)
      segments.push({ type: 'Q', points: [c, next] })
      write('Q', (relative ? [rel(c), rel(next)] : [c, next]).flatMap((p) => [p.x, p.y]), relative)
      quad = c
    } else if (kind === 7) {
      const c = prevQuad ? current.add(current.sub(prevQuad)) : current
      segments.push({ type: 'Q', points: [c, next] })
      write('T', relative ? [rel(next).x, rel(next).y] : [next.x, next.y], relative)
      quad = c
    } else if (kind === 8) {
      const [rx, ry, rotation] = [r.int(1, 800) / 8, r.int(1, 800) / 8, r.int(-720, 720) / 8]
      const [largeArc, sweep] = [r.chance(0.5), r.chance(0.5)]
      segments.push({ type: 'A', points: [next], rx, ry, rotation, largeArc, sweep })
      const end = relative ? rel(next) : next
      write('A', [rx, ry, rotation, end.x, end.y], relative, [largeArc, sweep])
    } else {
      if (r.chance(0.5)) {
        segments.push({ type: 'Z', points: [] })
        write('Z', [], r.chance(0.5))
        current = start
      }
      // A new piece, by M (relative to where the last one closed, if m).
      const p = at(r)
      segments.push({ type: 'M', points: [p] })
      write('M', relative ? [rel(p).x, rel(p).y] : [p.x, p.y], relative)
      current = start = p
      prevCubic = prevQuad = undefined
      continue
    }
    current = next
    prevCubic = cubic
    prevQuad = quad
  }
  return { segments, d: words.join('').trim() }
}

const same = (a: readonly PathSegment[], b: readonly PathSegment[]) => {
  expect(a.map((s) => s.type).join('')).toBe(b.map((s) => s.type).join(''))
  a.forEach((s, i) => {
    const t = b[i]!
    expect(s.points.length, `segment ${i}`).toBe(t.points.length)
    s.points.forEach((p, k) => expect(p.distanceTo(t.points[k]!), `segment ${i} point ${k}`).toBeLessThan(1e-9))
    if (s.type === 'A') {
      expect([s.rx, s.ry, s.rotation, s.largeArc, s.sweep], `arc ${i}`).toEqual([t.rx, t.ry, t.rotation, t.largeArc, t.sweep])
    }
  })
}

describe('pathFromSVG', () => {
  const warnings: string[] = []
  setWarningHandler((message) => warnings.push(message))
  afterEach(() => {
    warnings.length = 0
  })

  it.each(seeds(500))('seed %i: reads a path however it is written', (seed) => {
    const r = random(seed)
    const { segments, d } = randomPath(r)
    const read = pathFromSVG(d)
    expect(warnings, d).toEqual([])
    try {
      same(read.segments, segments)
    } catch (e) {
      throw new Error(`${(e as Error).message}\nd = ${JSON.stringify(d)}`)
    }
  })

  it.each(seeds(500))('seed %i: reads back what toSVGPath writes, at any precision', (seed) => {
    const r = random(seed)
    const path = new Path(randomPath(r).segments)
    const d = path.toSVGPath()
    expect(pathFromSVG(d).toSVGPath()).toBe(d)
    same(pathFromSVG(d).segments, path.segments)
    const rounded = path.toSVGPath(2)
    expect(pathFromSVG(rounded).toSVGPath(2)).toBe(rounded)
  })
})

describe('pathFromSVG on data with an error', () => {
  const warnings: string[] = []
  setWarningHandler((message) => warnings.push(message))
  afterEach(() => {
    warnings.length = 0
  })

  /** What a browser draws, as SVG says: up to the last segment written in full. */
  it.each([
    ['M 0 0 L 10 10 L 20', 'M 0 0 L 10 10', '20'],
    ['M 0 0 L 10 10 20 20 30', 'M 0 0 L 10 10 L 20 20', '30'],
    ['M 0 0 L 10 10 x L 20 20', 'M 0 0 L 10 10', 'x'],
    ['M 0 0 Z 5 5', 'M 0 0 Z', '5 5'],
    ['M 0 0 A 5 5 0 2 0 10 10 L 3 3', 'M 0 0', '5 5 0 2'],
    ['M 0 0 A 5 5 0 1 0 10 10 A 5 5 0 1', 'M 0 0 A 5 5 0 1 0 10 10', '5 5 0 1'],
    ['L 10 10', '', 'L 10 10'],
    ['oops M 0 0 L 1 1', '', 'oops'],
    ['M 0 0 Lundefined M 5 5', 'M 0 0', 'undefined'],
  ] as const)('%j reads as %j, and says it stopped at %j', (d, drawn, there) => {
    expect(pathFromSVG(d).toSVGPath()).toBe(drawn)
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain(`at character ${d.lastIndexOf(there)}, "${there}`)
  })

  it('takes no data as no path, without a word', () => {
    expect(pathFromSVG('').segments).toEqual([])
    expect(pathFromSVG('  \n ').segments).toEqual([])
    expect(warnings).toEqual([])
  })
})
