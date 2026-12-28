/** Where two paths meet, whatever they are made of. */
import type { Point } from '../core/Point'
import { degToRad } from '../utils/math'
import { endpointToCenter } from './arcMath'
import { nearest } from './outline'
import type { Path } from './Path'
import { Track, type Piece } from './Track'

/** Curves this close meet, px. The centre of an arc is known to about a tenth of it. */
const CLOSE = 1e-5

/** Px below which a stretch is not split further, and may be missed by. */
const SMALL = 0.02

/** Points closer than this are one, px. */
const SAME = 1e-4

/** A piece, and how far it can stray from its chord, px; a stretch of it strays less by the square. */
interface Curve {
  readonly piece: Piece
  readonly stray: number
}

/** The part of a curve from `t0` to `t1`. */
interface Stretch {
  readonly curve: Curve
  readonly t0: number
  readonly t1: number
  readonly from: Point
  readonly to: Point
  readonly stray: number
  readonly length: number
}

const cross = (u: Point, v: Point): number => u.x * v.y - u.y * v.x
const dot = (u: Point, v: Point): number => u.x * v.x + u.y * v.y

/** An eighth of the most the second derivative gets to. */
function strayOf({ from, seg }: Piece): number {
  if (seg.type === 'A') {
    const arc = endpointToCenter(from, seg)
    return arc ? (Math.max(arc.rx, arc.ry) * degToRad(arc.sweepAngle) ** 2) / 8 : 0
  }
  const all = [from, ...seg.points]
  const n = all.length - 1
  return n < 2 ? 0 : (n * (n - 1) * Math.max(...all.slice(2).map((p, i) => p.sub(all[i + 1]!.scale(2)).add(all[i]!).length))) / 8
}

function stretch(curve: Curve, t0: number, t1: number, from = curve.piece.at(t0), to = curve.piece.at(t1)): Stretch {
  return { curve, t0, t1, from, to, stray: curve.stray * (t1 - t0) ** 2, length: from.distanceTo(to) }
}

function halves({ curve, t0, t1, from, to }: Stretch): Stretch[] {
  const mid = (t0 + t1) / 2
  const at = curve.piece.at(mid)
  return [stretch(curve, t0, mid, from, at), stretch(curve, mid, t1, at, to)]
}

/** Whether `b` lies wholly to one side of `a`, or before it, or beyond it. */
function apart(a: Stretch, b: Stretch): boolean {
  const room = a.stray + b.stray + CLOSE
  if (a.length < CLOSE) return b.length >= CLOSE && apart(b, a)
  const way = a.to.sub(a.from).scale(1 / a.length)
  const [p, q] = [b.from.sub(a.from), b.to.sub(a.from)]
  const outside = (u: number, v: number, lo: number, hi: number) =>
    Math.max(u, v) < lo - room || Math.min(u, v) > hi + room
  return outside(cross(way, p), cross(way, q), 0, 0) || outside(dot(way, p), dot(way, q), 0, a.length)
}

/** Newton's method from the middle of two stretches: the parameters where the curves meet. */
function solve(a: Stretch, b: Stretch): [number, number] | undefined {
  const [p, q] = [a.curve.piece, b.curve.piece]
  const slope = (piece: Piece, t: number) => piece.at(t + 1e-5).sub(piece.at(t - 1e-5)).scale(5e4)
  let [s, t] = [(a.t0 + a.t1) / 2, (b.t0 + b.t1) / 2]
  let best: [number, number] = [s, t]
  let miss = Infinity
  // At a touching point each round only halves the error, hence so many.
  for (let i = 0; i < 40 && miss > 1e-12; i++) {
    const gap = q.at(t).sub(p.at(s))
    if (gap.length < miss) [best, miss] = [[s, t], gap.length]
    const [u, v] = [slope(p, s), slope(q, t)]
    const det = cross(u, v)
    if (det === 0) break
    s += cross(gap, v) / det
    t += cross(gap, u) / det
    // Far off, a curve's formula goes anywhere.
    if (!(Math.abs(s - 0.5) < 2 && Math.abs(t - 0.5) < 2)) break
  }
  if (miss > CLOSE) return undefined
  // Another crossing further along is found from where it is; a touch is
  // not known to the last digit, and may seem to be just outside.
  const inside = [a, b].every(({ curve: { piece }, t0, t1 }, i) => {
    const u = best[i]!
    const off = (lo: number, hi: number) => piece.at(Math.min(hi, Math.max(lo, u))).distanceTo(piece.at(u))
    return off(t0, t1) < SMALL && off(0, 1) <= CLOSE
  })
  return inside ? best : undefined
}

/** Curves so alike where they touch that Newton's method finds no way: whether the middle of `a` is on `b`. */
function touch(a: Stretch, b: Stretch): [number, number] | undefined {
  const s = (a.t0 + a.t1) / 2
  const { t, miss } = nearest(b.curve.piece, a.curve.piece.at(s))
  return miss <= CLOSE ? [s, t] : undefined
}

/** Every place two curves meet, by their parameters, and whether they share a stretch. */
function meetPieces(a: Curve, b: Curve): { places: [number, number][]; shared: boolean } {
  const whole = [stretch(a, 0, 1), stretch(b, 0, 1)] as const
  if (apart(...whole) || apart(whole[1], whole[0])) return { places: [], shared: false }

  // An end of the one on the other: exact, and how a shared stretch begins and stops.
  const ends: [number, number][] = []
  for (const t of [0, 1]) {
    const onB = nearest(b.piece, a.piece.at(t))
    if (onB.miss <= CLOSE) ends.push([t, onB.t])
    const onA = nearest(a.piece, b.piece.at(t))
    if (onA.miss <= CLOSE) ends.push([onA.t, t])
  }
  ends.sort((p, q) => p[0] - q[0])
  // Two places between, neither the middle: a curve may cross its own chord there.
  const shared = ends.slice(1).some(([s], i) => {
    const before = ends[i]![0]
    return (
      a.piece.at(s).distanceTo(a.piece.at(before)) > SAME &&
      [0.3, 0.55].every((k) => nearest(b.piece, a.piece.at(before + (s - before) * k)).miss <= CLOSE)
    )
  })
  if (shared) return { places: ends, shared }

  const places = [...ends]
  const pairs: (readonly [Stretch, Stretch])[] = [whole]
  for (let pair = pairs.pop(); pair; pair = pairs.pop()) {
    const [p, q] = pair
    if (apart(p, q) || apart(q, p)) continue
    // Chords at a greater angle than the two curves turn: they meet once at most.
    const angle = Math.abs(cross(p.to.sub(p.from), q.to.sub(q.from)))
    const once = angle > 8 * (p.stray * q.length + q.stray * p.length)
    const small = p.length + p.stray < SMALL && q.length + q.stray < SMALL
    const at = (once || small ? solve(p, q) : undefined) ?? (small ? touch(p, q) : undefined)
    if (at) places.push(at)
    else if (!small && p.stray + q.stray > 0) {
      if (p.length + p.stray > q.length + q.stray) pairs.push(...halves(p).map((h) => [h, q] as const))
      else pairs.push(...halves(q).map((h) => [p, h] as const))
    }
  }

  // Curves that touch are close for a while: that is one place, an end if there is one in it.
  const runs: [number, number][][] = []
  for (const place of places.sort((p, q) => p[0] - q[0])) {
    const run = runs[runs.length - 1]
    const last = run?.[run.length - 1]
    if (last && nearest(b.piece, a.piece.at((last[0] + place[0]) / 2)).miss <= 2 * CLOSE) run!.push(place)
    else runs.push([place])
  }
  return { places: runs.map((run) => run.find((p) => ends.includes(p)) ?? run[run.length >> 1]!), shared: false }
}

/** Where two paths meet, in order along the first, and whether they share a stretch. */
export function meet(first: Path, second: Path): { points: Point[]; coincident: boolean } {
  const [as, bs] = [first, second].map((path) =>
    Track.of(path)
      .pieces.filter((piece) => piece.length > CLOSE)
      .map((piece): Curve => ({ piece, stray: strayOf(piece) }))
  ) as [Curve[], Curve[]]
  const hits: { along: number; at: Point; on: readonly [Curve, Curve] }[] = []
  let coincident = false
  as.forEach((a, i) => {
    for (const b of bs) {
      const { places, shared } = meetPieces(a, b)
      coincident ||= shared
      for (const [s] of places) {
        const at = a.piece.at(s)
        // Found from the next piece as well: at a corner, or touching where two pieces join.
        const known = hits.some((hit) => {
          const apart = hit.at.distanceTo(at)
          const near = (curve: Curve) => nearest(curve.piece, hit.at.toward(at, 0.5)).miss <= 2 * CLOSE
          return apart < SAME || (apart < 0.2 && [a, hit.on[0]].some(near) && [b, hit.on[1]].some(near))
        })
        if (!known) hits.push({ along: i + s, at, on: [a, b] })
      }
    }
  })
  return { points: hits.sort((p, q) => p.along - q.along).map((hit) => hit.at), coincident }
}
