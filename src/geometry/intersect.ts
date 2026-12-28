import { Point, point } from '../core/Point'
import { EPSILON, PIXEL_EPSILON, approxEqual, normalizeAngle } from '../utils/math'
import { Line } from './Line'
import { Circle } from './Circle'
import { Arc } from './Arc'
import { Rectangle } from './Rectangle'
import { meet } from '../path/meet'
import type { Path } from '../path/Path'
import { toPath, type PathLike } from '../path/PathLike'

/**
 * Result of an intersection calculation
 */
export interface IntersectionResult {
  /** Intersection points */
  points: Point[]
  /** Whether the shapes are coincident (infinite intersections) */
  coincident: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Line-Line Intersection
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Find intersection of two infinite lines
 */
export function intersectLineLine(
  line1: Line,
  line2: Line,
  epsilon = EPSILON
): IntersectionResult {
  const d1 = line1.direction
  const d2 = line2.direction

  const cross = d1.x * d2.y - d1.y * d2.x

  if (approxEqual(cross, 0, epsilon)) {
    // Lines are parallel - check if coincident
    const toLine2 = point(line2.start.x - line1.start.x, line2.start.y - line1.start.y)
    const crossToLine2 = d1.x * toLine2.y - d1.y * toLine2.x

    if (approxEqual(crossToLine2, 0, epsilon)) {
      return { points: [], coincident: true }
    }
    return { points: [], coincident: false }
  }

  // Lines intersect at a single point
  const t =
    ((line2.start.x - line1.start.x) * d2.y - (line2.start.y - line1.start.y) * d2.x) / cross

  const intersection = line1.pointAt(t)
  return { points: [intersection], coincident: false }
}

/**
 * Find intersection of two line segments
 */
export function intersectSegmentSegment(
  seg1: Line,
  seg2: Line,
  epsilon = EPSILON
): IntersectionResult {
  const result = intersectLineLine(seg1, seg2, epsilon)

  if (result.coincident) {
    // Segments are on the same line - find overlap
    const t1Start = seg2.parameterOf(seg1.start, epsilon)
    const t1End = seg2.parameterOf(seg1.end, epsilon)
    const t2Start = seg1.parameterOf(seg2.start, epsilon)
    const t2End = seg1.parameterOf(seg2.end, epsilon)

    const points: Point[] = []

    // Check if endpoints of seg1 are on seg2
    if (t1Start !== null && t1Start >= 0 && t1Start <= 1) {
      points.push(seg1.start)
    }
    if (t1End !== null && t1End >= 0 && t1End <= 1) {
      if (!points.some((p) => p.equals(seg1.end, epsilon))) {
        points.push(seg1.end)
      }
    }

    // Check if endpoints of seg2 are on seg1
    if (t2Start !== null && t2Start >= 0 && t2Start <= 1) {
      if (!points.some((p) => p.equals(seg2.start, epsilon))) {
        points.push(seg2.start)
      }
    }
    if (t2End !== null && t2End >= 0 && t2End <= 1) {
      if (!points.some((p) => p.equals(seg2.end, epsilon))) {
        points.push(seg2.end)
      }
    }

    return { points, coincident: points.length > 0 }
  }

  if (result.points.length === 0) {
    return result
  }

  // Check if intersection is within both segments
  const intersection = result.points[0]!
  const t1 = seg1.parameterOf(intersection, epsilon)
  const t2 = seg2.parameterOf(intersection, epsilon)

  if (t1 !== null && t2 !== null && t1 >= -epsilon && t1 <= 1 + epsilon && t2 >= -epsilon && t2 <= 1 + epsilon) {
    return { points: [intersection], coincident: false }
  }

  return { points: [], coincident: false }
}

// ─────────────────────────────────────────────────────────────────────────────
// Line-Circle Intersection
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Find intersection of an infinite line and a circle
 */
export function intersectLineCircle(
  line: Line,
  circle: Circle,
  epsilon = PIXEL_EPSILON
): IntersectionResult {
  // Compare the perpendicular distance from the centre against the radius
  // rather than testing a discriminant. The discriminant scales with the
  // fourth power of the coordinates, so no fixed tolerance classifies it
  // correctly; these are two lengths in the same units at any scale.
  const foot = line.projectPoint(circle.center)
  const dist = foot.distanceTo(circle.center)
  const r = circle.radius

  if (dist > r + epsilon) {
    return { points: [], coincident: false }
  }

  // Tangent - single intersection. Deliberately a wide band: the half-chord
  // below is a cancellation near tangency, and sqrt turns its relative error
  // into the square root of itself, so the foot of the perpendicular is the
  // far more accurate answer for every case that lands in here.
  if (approxEqual(dist, r, epsilon)) {
    return { points: [foot], coincident: false }
  }

  const half = Math.sqrt(Math.max(0, r * r - dist * dist))
  const u = line.unitDirection

  return {
    points: [
      point(foot.x - u.x * half, foot.y - u.y * half),
      point(foot.x + u.x * half, foot.y + u.y * half),
    ],
    coincident: false,
  }
}

/**
 * Find intersection of a line segment and a circle
 */
export function intersectSegmentCircle(
  segment: Line,
  circle: Circle,
  epsilon = PIXEL_EPSILON
): IntersectionResult {
  const result = intersectLineCircle(segment, circle, epsilon)

  const validPoints = result.points.filter((p) => {
    const t = segment.parameterOf(p, epsilon)
    return t !== null && t >= -epsilon && t <= 1 + epsilon
  })

  return { points: validPoints, coincident: false }
}

// ─────────────────────────────────────────────────────────────────────────────
// Circle-Circle Intersection
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Find intersection of two circles
 */
export function intersectCircleCircle(
  circle1: Circle,
  circle2: Circle,
  epsilon = PIXEL_EPSILON
): IntersectionResult {
  const dx = circle2.center.x - circle1.center.x
  const dy = circle2.center.y - circle1.center.y
  const d = Math.sqrt(dx * dx + dy * dy)
  const r1 = circle1.radius
  const r2 = circle2.radius

  // Check for coincident circles. This guard has to stay approximate: `d` is
  // the divisor below, so centres that are merely very close together - not
  // exactly equal - would otherwise blow the offset `a` up to ~1e16 and place
  // the "intersections" thousands of pixels away from the circles.
  if (approxEqual(d, 0, epsilon) && approxEqual(r1, r2, epsilon)) {
    return { points: [], coincident: true }
  }

  // Check for no intersection (too far apart or one inside the other)
  if (d > r1 + r2 + epsilon) {
    return { points: [], coincident: false }
  }

  if (d + epsilon < Math.abs(r1 - r2)) {
    return { points: [], coincident: false }
  }

  // Check for tangent (single intersection). As with the line-circle case the
  // band is wide on purpose: `h` below cancels catastrophically near tangency,
  // so anything close to it is better served by this direct construction.
  if (approxEqual(d, r1 + r2, epsilon) || approxEqual(d, Math.abs(r1 - r2), epsilon)) {
    const t = r1 / d
    const intersection = point(
      circle1.center.x + dx * t,
      circle1.center.y + dy * t
    )
    return { points: [intersection], coincident: false }
  }

  // Two intersections
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d)
  // clamp: just inside the tangent band the radicand can still go negative
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a))

  const px = circle1.center.x + (a * dx) / d
  const py = circle1.center.y + (a * dy) / d

  const intersection1 = point(px + (h * dy) / d, py - (h * dx) / d)
  const intersection2 = point(px - (h * dy) / d, py + (h * dx) / d)

  return { points: [intersection1, intersection2], coincident: false }
}

// ─────────────────────────────────────────────────────────────────────────────
// Arc Intersections
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Find intersection of a line and an arc
 */
export function intersectLineArc(
  line: Line,
  arc: Arc,
  epsilon = EPSILON
): IntersectionResult {
  const circleResult = intersectLineCircle(line, arc.circle, epsilon)

  const validPoints = circleResult.points.filter((p) => arc.passesThrough(p, epsilon))

  return { points: validPoints, coincident: false }
}

/**
 * Find intersection of a line segment and an arc
 */
export function intersectSegmentArc(
  segment: Line,
  arc: Arc,
  epsilon = EPSILON
): IntersectionResult {
  const result = intersectLineArc(segment, arc, epsilon)

  const validPoints = result.points.filter((p) => {
    const t = segment.parameterOf(p, epsilon)
    return t !== null && t >= -epsilon && t <= 1 + epsilon
  })

  return { points: validPoints, coincident: false }
}

/**
 * Find intersection of two arcs
 */
export function intersectArcArc(arc1: Arc, arc2: Arc, epsilon = EPSILON): IntersectionResult {
  const circleResult = intersectCircleCircle(arc1.circle, arc2.circle, epsilon)

  if (circleResult.coincident) {
    // Arcs lie on the same circle. Intersect their angular ranges.
    const ranges1 = arcAngleRanges(arc1)
    const ranges2 = arcAngleRanges(arc2)
    const overlaps: Array<[number, number]> = []
    for (const r1 of ranges1) {
      for (const r2 of ranges2) {
        const lo = Math.max(r1[0], r2[0])
        const hi = Math.min(r1[1], r2[1])
        if (hi >= lo - epsilon) overlaps.push([lo, hi])
      }
    }

    // Continuous overlap (sweep > epsilon) means infinite intersection points.
    const hasContinuousOverlap = overlaps.some(([lo, hi]) => hi - lo > epsilon)

    // Collect distinct boundary angles as intersection points.
    const angles: number[] = []
    for (const [lo, hi] of overlaps) {
      for (const a of [lo, hi]) {
        const norm = ((a % 360) + 360) % 360
        if (!angles.some((existing) => approxEqual(existing, norm, epsilon))) {
          angles.push(norm)
        }
      }
    }
    const points = angles.map((a) => arc1.circle.pointAtAngle(a))
    return { points, coincident: hasContinuousOverlap }
  }

  const validPoints = circleResult.points.filter(
    (p) => arc1.passesThrough(p, epsilon) && arc2.passesThrough(p, epsilon)
  )

  return { points: validPoints, coincident: false }
}

/**
 * Convert an arc to one or two [lo, hi] angle ranges in degrees,
 * each within [0, 360] (no wrap). A single range is returned when the
 * arc doesn't cross the 0/360 boundary; two ranges otherwise.
 */
function arcAngleRanges(arc: Arc): Array<[number, number]> {
  if (arc.isFullCircle) return [[0, 360]]
  const lo = normalizeAngle(Math.min(arc.startAngle, arc.endAngle))
  const hi = lo + arc.sweep
  return hi <= 360 ? [[lo, hi]] : [[0, hi - 360], [lo, 360]]
}

// ─────────────────────────────────────────────────────────────────────────────
// Rectangle Intersections
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Find intersection of a line and a rectangle boundary
 */
export function intersectLineRect(
  line: Line,
  rect: Rectangle,
  epsilon = EPSILON
): IntersectionResult {
  const points: Point[] = []

  for (const edge of rect.edges) {
    const result = intersectSegmentSegment(line, edge, epsilon)
    for (const p of result.points) {
      if (!points.some((existing) => existing.equals(p, epsilon))) {
        points.push(p)
      }
    }
  }

  return { points, coincident: false }
}

/**
 * Find intersection of a line segment and a rectangle boundary
 */
export function intersectSegmentRect(
  segment: Line,
  rect: Rectangle,
  epsilon = EPSILON
): IntersectionResult {
  const points: Point[] = []

  for (const edge of rect.edges) {
    const result = intersectSegmentSegment(segment, edge, epsilon)
    for (const p of result.points) {
      if (!points.some((existing) => existing.equals(p, epsilon))) {
        points.push(p)
      }
    }
  }

  return { points, coincident: false }
}

/**
 * Find intersection of a circle and a rectangle boundary
 */
export function intersectCircleRect(
  circle: Circle,
  rect: Rectangle,
  epsilon = EPSILON
): IntersectionResult {
  const points: Point[] = []

  for (const edge of rect.edges) {
    const result = intersectSegmentCircle(edge, circle, epsilon)
    for (const p of result.points) {
      if (!points.some((existing) => existing.equals(p, epsilon))) {
        points.push(p)
      }
    }
  }

  return { points, coincident: false }
}

// ─────────────────────────────────────────────────────────────────────────────
// Generic Intersection Helper
// ─────────────────────────────────────────────────────────────────────────────

/** Anything with an outline: a shape, a path, a plot, a node, an edge. */
export type IntersectableShape = PathLike

/**
 * Where two shapes meet, whatever they are: lines, circles, conics,
 * polygons, plots, paths with curves in them, nodes (`pic.getNode('a')`)
 * and their borders. TikZ's `name intersections`:
 *
 * ```ts
 * const [a, b] = intersect(ellipse(c, 60, 30), path().moveTo(p).curveTo(q, r, s)).points
 * ```
 *
 * A `Line` goes on for ever, unless `segmentMode` keeps it between its
 * ends. A touch counts as a meeting. Where the two run along each other,
 * `coincident` is true and the points are where the shared stretches of
 * their segments begin and end. Points of anything but lines, circles
 * and arcs come in order along `shape1`.
 */
export function intersect(
  shape1: IntersectableShape,
  shape2: IntersectableShape,
  options: { segmentMode?: boolean; epsilon?: number } = {}
): IntersectionResult {
  const { segmentMode = false, epsilon = EPSILON } = options

  if (shape1 instanceof Line && shape2 instanceof Line) {
    return segmentMode
      ? intersectSegmentSegment(shape1, shape2, epsilon)
      : intersectLineLine(shape1, shape2, epsilon)
  }

  if (shape1 instanceof Line && shape2 instanceof Circle) {
    return segmentMode
      ? intersectSegmentCircle(shape1, shape2, epsilon)
      : intersectLineCircle(shape1, shape2, epsilon)
  }

  if (shape1 instanceof Circle && shape2 instanceof Line) {
    return segmentMode
      ? intersectSegmentCircle(shape2, shape1, epsilon)
      : intersectLineCircle(shape2, shape1, epsilon)
  }

  if (shape1 instanceof Circle && shape2 instanceof Circle) {
    return intersectCircleCircle(shape1, shape2, epsilon)
  }

  if (shape1 instanceof Line && shape2 instanceof Arc) {
    return segmentMode
      ? intersectSegmentArc(shape1, shape2, epsilon)
      : intersectLineArc(shape1, shape2, epsilon)
  }

  if (shape1 instanceof Arc && shape2 instanceof Line) {
    return segmentMode
      ? intersectSegmentArc(shape2, shape1, epsilon)
      : intersectLineArc(shape2, shape1, epsilon)
  }

  if (shape1 instanceof Arc && shape2 instanceof Arc) {
    return intersectArcArc(shape1, shape2, epsilon)
  }

  if (shape1 instanceof Circle && shape2 instanceof Arc) {
    return intersectArcArc(
      new Arc(shape1.center, shape1.radius, 0, 360),
      shape2,
      epsilon
    )
  }

  if (shape1 instanceof Arc && shape2 instanceof Circle) {
    return intersectArcArc(
      shape1,
      new Arc(shape2.center, shape2.radius, 0, 360),
      epsilon
    )
  }

  if (shape1 instanceof Line && shape2 instanceof Rectangle) {
    return segmentMode
      ? intersectSegmentRect(shape1, shape2, epsilon)
      : intersectLineRect(shape1, shape2, epsilon)
  }

  if (shape1 instanceof Rectangle && shape2 instanceof Line) {
    return segmentMode
      ? intersectSegmentRect(shape2, shape1, epsilon)
      : intersectLineRect(shape2, shape1, epsilon)
  }

  if (shape1 instanceof Circle && shape2 instanceof Rectangle) {
    return intersectCircleRect(shape1, shape2, epsilon)
  }

  if (shape1 instanceof Rectangle && shape2 instanceof Circle) {
    return intersectCircleRect(shape2, shape1, epsilon)
  }

  const [path1, path2] = [toPath(shape1), toPath(shape2)]
  const endless = (shape: IntersectableShape, own: Path, other: Path): Path =>
    shape instanceof Line && !segmentMode ? across(shape, other) : own
  return meet(endless(shape1, path1, path2), endless(shape2, path2, path1))
}

/** As much of an endless line as it takes to get past everything in `other`. */
function across(line: Line, other: Path): Path {
  if (other.isEmpty || line.length < EPSILON) return toPath(line)
  const [x0, y0, x1, y1] = other.bounds
  const middle = point((x0 + x1) / 2, (y0 + y1) / 2).project(line.start, line.end)
  const way = line.direction.scale((Math.hypot(x1 - x0, y1 - y0) + 1) / line.direction.length)
  return toPath({ start: middle.sub(way), end: middle.add(way) })
}
