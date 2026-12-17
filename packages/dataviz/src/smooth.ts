/** Smooth curves through data. */
import { Path, smoothPath, type PathSegment, type Point } from '@ozan.e/jikz'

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

/**
 * The curve a chart draws: {@link monotone} where the samples run one
 * way, TikZ's `smooth` curve (jikz's `smoothPath`) where they turn back
 * or close.
 */
export function smoothThrough(points: readonly Point[], closed = false): Path {
  const ahead = (sign: number) => points.every((p, i) => i === 0 || sign * (p.x - points[i - 1]!.x) >= 0)
  if (!closed && (ahead(1) || ahead(-1))) return monotone(points)
  const through: PathSegment[] = points.map((p, i) => ({ type: i ? 'L' : 'M', points: [p] }))
  if (closed) through.push({ type: 'Z', points: [] })
  return smoothPath(new Path(through))
}
