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
