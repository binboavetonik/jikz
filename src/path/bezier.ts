import { Point, point } from '../core/Point'
import { degToRad, EPSILON } from '../utils/math'

/**
 * Routing options for a single Bézier segment — the TikZ
 * `to[out=…, in=…, looseness=…]` keys, shared by {@link Edge} routing
 * and the pen's `to()` verb.
 *
 * Angle convention is the library's screen convention: 0° = east,
 * 90° = south (down), 270° = north (up); clockwise positive.
 */
export interface BezierRouteOptions {
  /**
   * Angle (degrees) at which the curve leaves the start point. When
   * omitted it defaults to the straight-line direction toward the end.
   */
  out?: number
  /**
   * The side (degrees) the curve arrives on, seen from the end point —
   * as in TikZ, so `in: 180` comes in from the west. `out: a, in: a`
   * leaves and arrives on the same side.
   */
  in?: number
  /**
   * Symmetric bend. A positive angle (or `'left'`) bends LEFT of travel
   * (TikZ `bend left`); `'right'`/negative bends right. `'left'` and
   * `'right'` use TikZ's default bend angle of 30°.
   */
  bend?: number | 'left' | 'right'
  /** Scales both control-point distances (TikZ `looseness`, default 1). */
  looseness?: number
  /** Looseness for the outgoing control point only (overrides looseness). */
  outLooseness?: number
  /** Looseness for the incoming control point only (overrides looseness). */
  inLooseness?: number
  /** Least distance of either control point from its end, px (TikZ `min distance`, default 0). */
  minDistance?: number
}

/** A bend in degrees: positive, or `'left'` for 30, to the left of travel. */
export function bendDegrees(bend: BezierRouteOptions['bend'] = 0): number {
  return bend === 'left' ? 30 : bend === 'right' ? -30 : bend
}

function ctrl(p: Point, dist: number, angle: number): Point {
  return point(
    p.x + dist * Math.cos(degToRad(angle)),
    p.y + dist * Math.sin(degToRad(angle))
  )
}

/**
 * Compute the two cubic-Bézier control points for a curved segment from
 * `from` to `to`, from TikZ-style `out`/`in`/`bend`/`looseness` options.
 *
 * - `out`/`in` give the absolute angles the curve leaves the start and
 *   the end point at, both seen from the point itself.
 * - `bend` gives a symmetric bend; positive bends LEFT of travel (TikZ
 *   `bend left`), which rotates the outgoing direction by −angle in the
 *   clockwise-positive screen convention.
 * - With no routing keys the control points sit on the chord (a straight
 *   cubic), so a plain `to` is exactly `--`.
 *
 * A zero-length chord (a self-loop) uses a nominal length so `looseness`
 * alone drives the loop size — TikZ's loop opens regardless.
 */
export function bezierControlPoints(
  from: Point,
  to: Point,
  options: BezierRouteOptions = {}
): [Point, Point] {
  const { out, in: inAngle, looseness = 1, outLooseness, inLooseness, minDistance = 0 } = options
  const bend = bendDegrees(options.bend)

  const length = from.distanceTo(to)
  const effectiveLength = length < EPSILON ? 40 : length
  const baseAngle = from.angleTo(to)

  const reach = (own: number | undefined) => Math.max(minDistance, effectiveLength * (own ?? looseness) * 0.4)
  const outDist = reach(outLooseness)
  const inDist = reach(inLooseness)

  if (out !== undefined || inAngle !== undefined) {
    const outAng = out ?? baseAngle
    const inAng = inAngle ?? baseAngle + 180
    return [ctrl(from, outDist, outAng), ctrl(to, inDist, inAng)]
  }

  if (bend !== 0) {
    const outAngle = baseAngle - bend
    const inAngle = baseAngle + 180 + bend
    return [ctrl(from, outDist, outAngle), ctrl(to, inDist, inAngle)]
  }

  // Straight bezier — control points on the chord.
  return [from.toward(to, 0.33), from.toward(to, 0.67)]
}
