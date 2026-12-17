/**
 * Every built-in decoration on any guide: it begins and ends where an
 * open guide does, closes round a closed one, keeps a polyline's corners
 * where they are, and stays within its amplitude of the guide.
 */
import { describe, expect, it } from 'vitest'
import { point, polar, type Point } from '../../src/core/Point'
import { decoratePath, type DecorationOptions } from '../../src/path/PathDecorations'
import { circlePath, ellipsePath, path, polygonPath, polylinePath, rectPath, type Path } from '../../src/path/Path'
import { random, seeds, type Random } from './random'

const DECORATIONS = ['snake', 'zigzag', 'saw', 'coil', 'bumps', 'random steps', 'brace'] as const
/** Drawn once from end to end, so they round a polyline's corners. */
const ONCE = new Set<string>(['brace'])
/** How far from the guide a decoration may go, in amplitudes. */
const SPREAD: Record<string, number> = { 'random steps': Math.SQRT2 }
/**
 * Drawn in straight strokes between points on the guide, as in TikZ: on
 * a bend a stroke cuts a chord, which may stand out further.
 */
const STRAIGHT = new Set<string>(['zigzag', 'saw', 'random steps'])
/** A turn gentler than this, in degrees, is decorated through as if smooth. */
const CORNER = 35

interface Guide {
  path: Path
  closed: boolean
  /** Its corners, where it turns by more than {@link CORNER}. */
  corners: Point[]
  /** The tightest radius of its bends; Infinity where it has none. */
  radius: number
  what: string
}

/** The corners of a polyline sharper than {@link CORNER}. */
function corners(ps: Point[]): Point[] {
  return ps.slice(1, -1).filter((p, i) => {
    const turn = Math.abs(((p.angleTo(ps[i + 2]!) - ps[i]!.angleTo(p) + 540) % 360) - 180)
    return turn > CORNER + 1
  })
}

/** The tightest radius of a smooth path, from the turn between points 1 px apart. */
function tightest(p: Path): number {
  const n = Math.max(8, Math.ceil(p.length))
  const ps = Array.from({ length: n + 1 }, (_, i) => p.pointAt(i / n))
  let least = Infinity
  for (let i = 1; i < n; i++) {
    const turn = Math.abs(((ps[i]!.angleTo(ps[i + 1]!) - ps[i - 1]!.angleTo(ps[i]!) + 540) % 360) - 180)
    if (turn > 1e-9) least = Math.min(least, (p.length / n / (turn * Math.PI)) * 180)
  }
  return least
}

const at = (r: Random) => point(r.range(-150, 150), r.range(-150, 150))

/** Points at least `min` px apart. */
function apart(r: Random, n: number, min: number): Point[] {
  const out: Point[] = [at(r)]
  while (out.length < n) {
    const p = out[out.length - 1]!.add(polar(r.range(0, 360), r.range(min, 3 * min)))
    out.push(p)
  }
  return out
}

function guide(r: Random): Guide {
  switch (r.int(0, 6)) {
    case 0: {
      const [a, b] = apart(r, 2, 60)
      return { path: path().moveTo(a!).lineTo(b!), closed: false, corners: [], radius: Infinity, what: 'a line' }
    }
    case 1: {
      const ps = apart(r, r.int(3, 6), 50)
      return { path: polylinePath(ps), closed: false, corners: corners(ps), radius: Infinity, what: `a polyline ${ps.join(' ')}` }
    }
    case 2: {
      const [a, b, c, d] = apart(r, 4, 50)
      const p = path().moveTo(a!).curveTo(b!, c!, d!)
      return { path: p, closed: false, corners: [], radius: tightest(p), what: `a curve ${[a, b, c, d].join(' ')}` }
    }
    case 3: {
      const [start, end, radius] = [r.range(0, 360), r.range(60, 300), r.range(30, 120)]
      return { path: path().moveTo(at(r)).arc(start, start + end, radius), closed: false, corners: [], radius, what: `an arc ${start}+${end} r ${radius}` }
    }
    case 4: {
      const radius = r.range(25, 120)
      return { path: circlePath(at(r), radius), closed: true, corners: [], radius, what: `a circle r ${radius}` }
    }
    case 5: {
      const [rx, ry] = [r.range(25, 120), r.range(25, 120)]
      const radius = Math.min(rx, ry) ** 2 / Math.max(rx, ry)
      return { path: ellipsePath(at(r), rx, ry), closed: true, corners: [], radius, what: `an ellipse ${rx}×${ry}` }
    }
    default: {
      if (r.chance(0.5)) {
        const [w, h] = [r.range(40, 200), r.range(40, 200)]
        const p = at(r)
        const box = [p, p.add(point(w, 0)), p.add(point(w, h)), p.add(point(0, h))]
        return { path: rectPath(p.x, p.y, w, h), closed: true, corners: box, radius: Infinity, what: `a rectangle ${w}×${h}` }
      }
      // A convex polygon: points round a circle.
      const c = at(r)
      const radius = r.range(40, 120)
      const n = r.int(3, 7)
      const turns = Array.from({ length: n }, (_, i) => (i * 360) / n + r.range(-10, 10))
      const ps = turns.map((t) => c.add(polar(t, radius)))
      const ring = corners([ps[n - 1]!, ...ps, ps[0]!])
      return { path: polygonPath(ps), closed: true, corners: ring, radius: Infinity, what: `a polygon ${ps.join(' ')}` }
    }
  }
}

function options(r: Random, length: number): DecorationOptions {
  return {
    amplitude: r.range(1, 10),
    segmentLength: r.range(5, 30),
    ...(r.chance(0.3) ? { mirror: true } : {}),
    ...(r.chance(0.3) ? { preLength: r.range(0, length / 4) } : {}),
    ...(r.chance(0.3) ? { postLength: r.range(0, length / 4) } : {}),
  }
}

/** The greatest distance from a point of `d` to the guide `g`. */
function spread(g: Path, d: Path): number {
  const along = Array.from({ length: 1201 }, (_, i) => g.pointAt(i / 1200))
  let worst = 0
  for (let i = 0; i <= 240; i++) {
    const p = d.pointAt(i / 240)
    let best = Infinity
    for (const q of along) best = Math.min(best, (q.x - p.x) ** 2 + (q.y - p.y) ** 2)
    worst = Math.max(worst, Math.sqrt(best))
  }
  return worst
}

describe.each(DECORATIONS)('%s', (name) => {
  it.each(seeds(40))('seed %i: sits on its guide', (seed) => {
    const r = random(seed)
    const g = guide(r)
    const o = options(r, g.path.length)
    const d = decoratePath(g.path, name, { ...o, seed })
    const what = `${name} on ${g.what}, ${JSON.stringify(o)}`

    if (g.closed && !ONCE.has(name)) {
      expect(d.startPoint!.distanceTo(d.endPoint!), what).toBeLessThan(1e-6)
    } else {
      expect(d.startPoint!.distanceTo(g.path.startPoint!), what).toBeLessThan(1e-6)
      expect(d.endPoint!.distanceTo(g.path.endPoint!), what).toBeLessThan(1e-6)
    }

    if (!ONCE.has(name)) {
      const ends = d.segments.flatMap((s) => s.points.slice(-1))
      for (const corner of g.corners) {
        expect(Math.min(...ends.map((p) => p.distanceTo(corner))), `${what}: corner ${corner}`).toBeLessThan(1e-6)
      }
    }

    // A stroke is at most about a stretched segment and a half long.
    const a = o.amplitude!
    const chord = STRAIGHT.has(name) ? (1.5 * o.segmentLength!) ** 2 / (8 * g.radius) : 0
    expect(spread(g.path, d), what).toBeLessThanOrEqual(a * (SPREAD[name] ?? 1) * 1.02 + chord + 0.2)
  })
})
