/**
 * A path measured along its length. Lines and circular arcs are exact;
 * curves and elliptical arcs are integrated to well under a thousandth
 * of a px, so half way along a path is half way, however it bends.
 */
import { point, type Point } from '../core/Point'
import { approxEqual, degToRad, EPSILON, radToDeg } from '../utils/math'
import { arcAnglePoint, arcExtremes, endpointToCenter, type ArcCenterParams } from './arcMath'
import type { PathSegment } from './Path'

type Vector = { readonly x: number; readonly y: number }

/** Half of the 8-point Gauss–Legendre rule on [−1, 1]: [node, weight]. */
const GAUSS = [
  [0.1834346424956498, 0.362683783378362],
  [0.525532409916329, 0.3137066458778873],
  [0.7966664774136267, 0.2223810344533745],
  [0.9602898564975363, 0.1012285362903763],
] as const

function integrate(f: (t: number) => number, a: number, b: number): number {
  const half = (b - a) / 2
  const mid = (a + b) / 2
  let sum = 0
  for (const [x, w] of GAUSS) sum += w * (f(mid - half * x) + f(mid + half * x))
  return sum * half
}

/** {@link integrate}, halving the interval until it settles (a cusp needs that). */
function settle(f: (t: number) => number, a: number, b: number, whole = integrate(f, a, b), depth = 0): number {
  const mid = (a + b) / 2
  const left = integrate(f, a, mid)
  const right = integrate(f, mid, b)
  if (depth > 12 || Math.abs(left + right - whole) < 1e-6) return left + right
  return settle(f, a, mid, left, depth + 1) + settle(f, mid, b, right, depth + 1)
}

/** Where a·t² + b·t + c is zero strictly between 0 and 1. */
function roots(a: number, b: number, c: number): number[] {
  let found: number[]
  if (Math.abs(a) < EPSILON) found = [-c / b]
  else {
    const d = b * b - 4 * a * c
    if (d < 0) return []
    found = [(-b + Math.sqrt(d)) / (2 * a), (-b - Math.sqrt(d)) / (2 * a)]
  }
  return found.filter((t) => t > 0 && t < 1)
}

/** The angle between two directions, degrees from 0 to 180. */
export function turnBetween(u: Vector, v: Vector): number {
  return radToDeg(Math.abs(Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y)))
}

/** One drawn segment and where it starts. Its parameter `t` is the curve's own, as in TikZ. */
export class Piece {
  readonly to: Point
  private readonly arc: ArcCenterParams | null
  /** Straight, or a circular arc: distance goes evenly with `t`. */
  private readonly even: boolean
  /** The curve's derivative, as a curve one degree lower. */
  private readonly slope: readonly Vector[]
  private measured?: number

  constructor(
    readonly from: Point,
    readonly seg: PathSegment,
    to: Point = seg.points[seg.points.length - 1]!,
    /** Whether the pen was lifted to get here. */
    readonly begins = false
  ) {
    this.to = to
    this.arc = seg.type === 'A' ? endpointToCenter(from, seg) : null
    const all = [from, ...seg.points]
    const n = all.length - 1
    this.slope = this.curved
      ? seg.points.map((p, i) => ({ x: (p.x - all[i]!.x) * n, y: (p.y - all[i]!.y) * n }))
      : []
    this.even = !this.curved && (!this.arc || approxEqual(this.arc.rx, this.arc.ry))
  }

  private get curved(): boolean {
    return this.seg.type === 'C' || this.seg.type === 'Q'
  }

  get straight(): boolean {
    return !this.curved && !this.arc
  }

  /** The radius of a circular arc. */
  get radius(): number | undefined {
    return this.even ? this.arc?.rx : undefined
  }

  at(t: number): Point {
    if (t === 0) return this.from
    if (t === 1) return this.to
    const { arc } = this
    if (arc) return arcAnglePoint(arc, arc.startAngle + arc.sweepAngle * t)
    if (!this.curved) return this.from.toward(this.to, t)
    return this.split(t)[0]!
  }

  /** De Casteljau: the point at `t`, then the control points before it and after it. */
  private split(t: number): [Point, Point[], Point[]] {
    const before: Point[] = []
    const after: Point[] = []
    let row: readonly Point[] = [this.from, ...this.seg.points]
    while (row.length > 1) {
      const last = row
      row = last.slice(1).map((p, i) => last[i]!.toward(p, t))
      before.push(row[0]!)
      after.unshift(row[row.length - 1]!)
    }
    return [row[0]!, before, [...after.slice(1), this.to]]
  }

  /** The direction of travel at `t`, a unit vector; zero for a piece without length. */
  direction(t: number): Point {
    const { arc } = this
    let x = this.to.x - this.from.x
    let y = this.to.y - this.from.y
    if (arc) {
      const a = degToRad(arc.startAngle + arc.sweepAngle * t)
      const turn = point(-arc.rx * Math.sin(a), arc.ry * Math.cos(a)).rotate(arc.rotation)
      ;({ x, y } = arc.sweepAngle < 0 ? turn.neg() : turn)
    } else if (this.curved) {
      // A control point on an end leaves no slope there; a little further in there is one.
      for (const u of [t, t < 0.5 ? t + 1e-4 : t - 1e-4]) {
        ;({ x, y } = this.velocity(u))
        if (Math.hypot(x, y) > 1e-9 * (1 + this.length)) break
      }
    }
    const size = Math.hypot(x, y)
    return size < EPSILON ? point(0, 0) : point(x / size, y / size)
  }

  /** The curve's derivative at `t`. */
  private velocity(t: number): Vector {
    const [a, b, c] = this.slope as [Vector, Vector, Vector?]
    const u = 1 - t
    const k = c ? [u * u, 2 * u * t, t * t] : [u, t, 0]
    const along = (axis: 'x' | 'y') => a[axis] * k[0]! + b[axis] * k[1]! + (c ? c[axis] * k[2]! : 0)
    return { x: along('x'), y: along('y') }
  }

  /** Px per unit of `t`. */
  private speed(t: number): number {
    const { arc } = this
    if (arc) {
      const a = degToRad(arc.startAngle + arc.sweepAngle * t)
      return Math.abs(degToRad(arc.sweepAngle)) * Math.hypot(arc.rx * Math.sin(a), arc.ry * Math.cos(a))
    }
    const { x, y } = this.velocity(t)
    return Math.hypot(x, y)
  }

  get length(): number {
    this.measured ??= this.even
      ? this.arc
        ? this.arc.rx * Math.abs(degToRad(this.arc.sweepAngle))
        : this.from.distanceTo(this.to)
      : this.distanceAt(1)
    return this.measured
  }

  /** Px from the start to `t`. */
  distanceAt(t: number): number {
    return this.even ? this.length * t : settle((u) => this.speed(u), 0, t)
  }

  /** The `t` that lies `s` px in. */
  timeAt(s: number): number {
    if (this.length < EPSILON) return 0
    let t = Math.min(1, Math.max(0, s / this.length))
    if (this.even || t === 0 || t === 1) return t
    let lo = 0
    let hi = 1
    for (let i = 0; i < 40; i++) {
      const miss = this.distanceAt(t) - s
      if (Math.abs(miss) < 1e-6) break
      if (miss > 0) hi = t
      else lo = t
      const next = t - miss / this.speed(t)
      t = next > lo && next < hi ? next : (lo + hi) / 2
    }
    return t
  }

  /** The segment that draws this from `t0` to `t1`. */
  slice(t0: number, t1: number): PathSegment {
    const { arc, seg } = this
    if (t0 <= 0 && t1 >= 1 && seg.type !== 'Z') return seg
    if (arc) {
      const largeArc = Math.abs(arc.sweepAngle) * (t1 - t0) > 180
      return { ...seg, points: [this.at(t1)], largeArc }
    }
    if (!this.curved) return { type: 'L', points: [this.at(t1)] }
    const [at, head] = this.split(t1)
    const points = t1 >= 1 ? seg.points : head
    if (t0 <= 0) return { ...seg, points: [...points] }
    const rest = new Piece(this.from, { ...seg, points: [...points] }, t1 >= 1 ? this.to : at)
    return { ...seg, points: rest.split(t0 / t1)[2] }
  }

  /** Points that bound it, besides its ends. */
  extremes(): Point[] {
    if (this.arc) return arcExtremes(this.arc)
    if (!this.curved) return []
    const all = [this.from, ...this.seg.points]
    return (['x', 'y'] as const)
      .flatMap((k) => {
        const [p, q, r, s] = all.map((v) => v[k]) as [number, number, number, number?]
        return s === undefined
          ? roots(0, p - 2 * q + r, q - p)
          : roots(s - 3 * r + 3 * q - p, 2 * (r - 2 * q + p), q - p)
      })
      .map((t) => this.at(t))
  }
}

/** A path's drawn pieces, in order. A `Z` is the line back to where its own subpath began. */
export class Track {
  readonly pieces: readonly Piece[]
  private measured?: number

  private constructor(segments: readonly PathSegment[]) {
    const pieces: Piece[] = []
    let at = segments[0]?.points[0] ?? point(0, 0)
    let start = at
    let begins = true
    for (const seg of segments) {
      const end = seg.type === 'Z' ? start : seg.points[seg.points.length - 1]
      if (!end) continue
      if (seg.type === 'M') {
        start = end
        begins = true
      } else {
        pieces.push(new Piece(at, seg, end, begins))
        begins = false
      }
      at = end
    }
    this.pieces = pieces
  }

  private static readonly known = new WeakMap<readonly PathSegment[], Track>()

  /** The track of a path's segments, measured once. */
  static of(p: { readonly segments: readonly PathSegment[] }): Track {
    let track = Track.known.get(p.segments)
    if (!track) Track.known.set(p.segments, (track = new Track(p.segments)))
    return track
  }

  get length(): number {
    this.measured ??= this.pieces.reduce((sum, p) => sum + p.length, 0)
    return this.measured
  }

  /** The piece `s` px along, and its `t` there. */
  private locate(s: number): [number, number] {
    let i = 0
    while (i < this.pieces.length - 1 && s > this.pieces[i]!.length) s -= this.pieces[i++]!.length
    return [i, this.pieces[i]!.timeAt(s)]
  }

  /** The point a fraction of the way along. */
  at(fraction: number): Point | undefined {
    if (this.pieces.length === 0) return undefined
    const [i, t] = this.locate(fraction * this.length)
    return this.pieces[i]!.at(t)
  }

  /**
   * The point `s` px along and the direction of travel there, a unit
   * vector; where two pieces meet at an angle, half way round the corner.
   */
  place(s: number): { at: Point; heading: Point } {
    const [i, t] = this.locate(s)
    const piece = this.pieces[i]!
    const next = this.pieces[i + 1]
    const at = piece.at(t)
    const heading = piece.direction(t)
    if (!next || next.begins || piece.length * (1 - t) > 1e-6) return { at, heading }
    const { x, y } = heading.add(next.direction(0))
    const size = Math.hypot(x, y)
    return { at, heading: size < 1e-6 ? heading : point(x / size, y / size) }
  }

  /** How far along, 0–1, the parameter `t` is when every piece takes an equal share of it. */
  fractionAt(t: number): number {
    const n = this.pieces.length
    if (n === 0 || this.length < EPSILON) return t
    const i = Math.min(n - 1, Math.max(0, Math.floor(t * n)))
    const before = this.pieces.slice(0, i).reduce((sum, p) => sum + p.length, 0)
    return (before + this.pieces[i]!.distanceAt(t * n - i)) / this.length
  }

  /** The segments that draw the stretch from `s0` to `s1` px. */
  between(s0: number, s1: number): PathSegment[] {
    if (this.pieces.length === 0) return []
    const [i0, t0] = this.locate(s0)
    const [i1, t1] = this.locate(s1)
    return this.cut(i0, t0, i1, t1)
  }

  /** The segments from `t0` in piece `i0` to `t1` in piece `i1`. */
  cut(i0: number, t0: number, i1 = this.pieces.length - 1, t1 = 1): PathSegment[] {
    const out: PathSegment[] = []
    for (let i = i0; i <= i1; i++) {
      const piece = this.pieces[i]!
      const from = i === i0 ? t0 : 0
      if (i === i0 || piece.begins) out.push({ type: 'M', points: [piece.at(from)] })
      out.push(piece.slice(from, i === i1 ? t1 : 1))
    }
    return out
  }
}
