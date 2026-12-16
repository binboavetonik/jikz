/** Smooth curves through points. */
import { point, type Point } from '../core/Point'
import type { PointLike } from '../core/types'
import { Path, type PathSegment } from './Path'

/** A handle at tension 1, as a share of the step from one neighbour to the other: quarters of a circle come out round. */
const ROUND = 0.2775

/**
 * TikZ's `smooth` and, closed, `smooth cycle`: at every point the curve
 * runs the way its two neighbours lie. `tension` 0 is straight lines, 1
 * a circle through the corners of a square. A handle is as long as its
 * own side of the point calls for, where TikZ's are alike, so that the
 * curve does not double back next to a short step.
 */
export function spline(through: readonly PointLike[], tension = 0.5, closed = false): Path {
  const points = through.map((p) => point(p.x, p.y)).filter((p, i, all) => i === 0 || !p.equals(all[i - 1]!))
  if (closed && points.length > 1 && points[0]!.equals(points[points.length - 1]!)) points.pop()
  const n = points.length
  if (n === 0) return new Path()
  const handles = points.map((p, i): [Point, Point] => {
    if (n < 3 || (!closed && (i === 0 || i === n - 1))) return [p, p]
    const [a, b] = [points[(i + n - 1) % n]!, points[(i + 1) % n]!]
    const [before, after] = [a.distanceTo(p), p.distanceTo(b)]
    const way = b.sub(a).scale((2 * ROUND * tension) / (before + after))
    return [p.sub(way.scale(before)), p.add(way.scale(after))]
  })
  const segments: PathSegment[] = [{ type: 'M', points: [points[0]!] }]
  for (let i = 1; i < n + (closed ? 1 : 0); i++) {
    segments.push({ type: 'C', points: [handles[i - 1]![1], handles[i % n]![0], points[i % n]!] })
  }
  if (closed) segments.push({ type: 'Z', points: [] })
  return new Path(segments)
}

/**
 * A curve for data whose x only goes one way: between two samples it
 * stays between their values, and it is level at a peak. (Steffen's
 * method, d3's `curveMonotoneX`.)
 */
export function monotone(points: readonly Point[]): Path {
  const steps = points.slice(1).map((p, i) => ({ x: p.x - points[i]!.x, y: p.y - points[i]!.y }))
  const slope = (i: number) => (steps[i]?.x ? steps[i]!.y / steps[i]!.x : undefined)
  const inner = (i: number) => {
    const [a, b] = [slope(i - 1), slope(i)]
    if (a === undefined || b === undefined) return undefined
    const [h, k] = [steps[i - 1]!.x, steps[i]!.x]
    return (Math.sign(a) + Math.sign(b)) * Math.min(Math.abs(a), Math.abs(b), Math.abs((a * k + b * h) / (h + k)) / 2)
  }
  const segments: PathSegment[] = points.length ? [{ type: 'M', points: [points[0]!] }] : []
  steps.forEach(({ x }, i) => {
    const [p, q] = [points[i]!, points[i + 1]!]
    const s = slope(i)
    if (s === undefined) return void segments.push({ type: 'L', points: [q] })
    // At an end of the data the curve bends as evenly as it can.
    const [m, n] = [inner(i), inner(i + 1)]
    const [from, to] = [m ?? (3 * s - (n ?? s)) / 2, n ?? (3 * s - (m ?? s)) / 2]
    const third = x / 3
    segments.push({ type: 'C', points: [p.add(third, third * from), q.sub(third, third * to), q] })
  })
  return new Path(segments)
}

/** The curve a chart draws: {@link monotone} where the samples run one way, a {@link spline} where they turn back. */
export function smoothThrough(points: readonly Point[], closed = false): Path {
  const ahead = (sign: number) => points.every((p, i) => i === 0 || sign * (p.x - points[i - 1]!.x) >= 0)
  return !closed && (ahead(1) || ahead(-1)) ? monotone(points) : spline(points, undefined, closed)
}
