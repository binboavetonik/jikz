import type { Point } from '../core/Point'
import { degToRad, EPSILON } from '../utils/math'
import { Path, polylinePath, type PathSegment } from './Path'
import { toPath, type PathLike } from './PathLike'
import { parallel } from './along'
import { spline } from './spline'
import { Piece, Track, turnBetween } from './Track'

/**
 * A parallel to a path, `distance` px away: to the right of the way it
 * runs, or with a negative distance the left. Lines and circular arcs
 * stay what they are and corners are mitred; a closed path gives a
 * closed one. `distance` is in the path's own coordinates: where those
 * have y up, right and left change places.
 */
export function offsetPath(p: Path, distance: number): Path {
  return parallel(p, -distance)
}

/**
 * A path as `segments` straight lines of equal length; one of several
 * pieces shares them out by length.
 */
export function subdividePath(p: Path, segments: number): Path {
  const { length } = p
  if (length === 0 || segments < 2) return p
  return new Path(
    p.subpaths.flatMap((sub) => {
      const n = Math.max(1, Math.round((segments * sub.length) / length))
      const points = Array.from({ length: n + 1 }, (_, i) => sub.pointAt(i / n))
      const lines = polylinePath(points)
      return (sub.isClosed ? lines.close() : lines).segments
    })
  )
}

/**
 * A smooth curve through the points a path runs through — TikZ's
 * `plot[smooth]`, and for a closed piece `smooth cycle`:
 * `smoothPath(plot(f, …))`. `tension` is TikZ's (default 0.5): 0 for straight lines,
 * 1 for a circle through the corners of a square.
 */
export function smoothPath(guide: PathLike, options: { tension?: number } = {}): Path {
  const { tension = 0.5 } = options
  return new Path(
    toPath(guide).subpaths.flatMap((sub) => {
      const points = sub.segments.flatMap((seg) => seg.points.slice(-1))
      return spline(points, tension, sub.isClosed).segments
    })
  )
}

/** How far the handles of a rounded corner reach, as a share of the inset: a quarter circle on a right angle. */
const ROUND = 0.5523

/**
 * Round the corners of a path — TikZ `rounded corners=<inset>`.
 *
 * `inset` px are cut from both sides of every corner, the closing one of
 * a closed piece too, and the gap is bridged by a curve: between two
 * straight lines a circular arc, so on a right angle the inset is the
 * radius. No more than half of either side is cut, which keeps short
 * ones from turning inside out. Smooth joins are left alone.
 */
export function roundCorners(p: Path, inset: number): Path {
  if (inset <= 0) return p
  return new Path(
    p.subpaths.flatMap((sub): PathSegment[] => {
      const pieces = Track.of(sub).pieces.filter((piece) => piece.length > 1e-9)
      const n = pieces.length
      if (n === 0) return [...sub.segments]
      const ends = sub.isClosed ? n : n - 1
      // The corner at the end of each piece.
      const corners = pieces.map((piece, i) => (i < ends ? cornerOf(piece, pieces[(i + 1) % n]!, inset) : undefined))
      if (!corners.some(Boolean)) return [...sub.segments]
      const cut = (i: number) => corners[(i + n) % n]?.cut ?? 0
      const out: PathSegment[] = []
      pieces.forEach((piece, i) => {
        const [t0, t1] = [piece.timeAt(cut(i - 1)), piece.timeAt(piece.length - cut(i))]
        if (i === 0) out.push({ type: 'M', points: [piece.at(t0)] })
        if (t1 > t0) out.push(piece.slice(t0, t1))
        const corner = corners[i]
        if (corner) out.push(corner.bridge)
      })
      if (sub.isClosed) out.push({ type: 'Z', points: [] })
      return out
    })
  )
}

/** The rounded corner between two pieces: px cut off each, and what bridges the gap. */
function cornerOf(a: Piece, b: Piece, inset: number): { cut: number; bridge: PathSegment } | undefined {
  const lines = a.straight && b.straight
  const [u, v] = [a.direction(1), b.direction(0)]
  const cross = u.x * v.y - u.y * v.x
  // Straight on, or there and back; a curve's direction is less exact.
  if (Math.abs(cross) < (lines ? 1e-9 : 0.01)) return undefined
  const cut = Math.min(inset, a.length / 2, b.length / 2)
  const [from, to] = [a.timeAt(a.length - cut), b.timeAt(cut)]
  const [start, end] = [a.at(from), b.at(to)]
  if (!lines) {
    const points = [start.add(a.direction(from).scale(ROUND * cut)), end.sub(b.direction(to).scale(ROUND * cut)), end]
    return { cut, bridge: { type: 'C', points } }
  }
  const radius = Math.round(cut * Math.tan((Math.PI - degToRad(turnBetween(u, v))) / 2) * 1e9) / 1e9
  return {
    cut,
    bridge: { type: 'A', points: [end], rx: radius, ry: radius, rotation: 0, largeArc: false, sweep: cross > 0 },
  }
}

/**
 * Cut `start` and `end` px off the ends of a path, along it — TikZ
 * `shorten <`/`shorten >`. What is left is the same line: a curve
 * stays on its curve, and a cut longer than the last piece goes on into
 * the one before. A hundredth of the path always stays. Of a path drawn
 * in several pieces the first and the last are cut; one that is closed
 * has no end and is left as it is.
 */
export function shortenPath(p: Path, start: number, end: number): Path {
  const pieces = p.subpaths
  const last = pieces.length - 1
  if (Math.max(start, end) <= 0 || last < 0) return p
  return new Path(
    pieces.flatMap((piece, i) => {
      const { length } = piece
      const s = i === 0 ? Math.max(0, start) : 0
      const e = i === last ? Math.max(0, end) : 0
      if (piece.isClosed || s + e === 0 || length === 0) return piece.segments
      const k = Math.min(1, (length * 0.99) / (s + e))
      return Track.of(piece).between(s * k, length - e * k)
    })
  )
}

function lastPoint(segs: readonly PathSegment[]): Point {
  const points = segs[segs.length - 1]!.points
  return points[points.length - 1]!
}

/** Whether a path turns by more than 45° where segment `i` begins. */
function isCorner(segs: readonly PathSegment[], i: number): boolean {
  const piece = (k: number) => new Piece(lastPoint(segs.slice(0, k)), segs[k]!)
  return turnBetween(piece(i - 1).direction(1), piece(i).direction(0)) > 45
}

/**
 * Cut an open path off `dist` px short of its end, as the crow flies,
 * and leave it heading for where it ended: a tip that long set on the
 * new end reaches the old one, along a curve as well. `cut` is how far
 * the end moved — less than `dist` where the path, or its last leg
 * after a corner, is shorter than that.
 */
export function trimEnd(p: Path, dist: number): { path: Path; cut: number } {
  const segs = p.segments
  const end = p.endPoint
  if (dist <= 0 || !end) return { path: p, cut: 0 }
  const finish = (kept: PathSegment[], cut: number) => ({
    path: new Path([...kept, { type: 'L' as const, points: [end.towardByDistance(lastPoint(kept), cut)] }]),
    cut,
  })
  // A curve's last px is straight, which settles the way it points.
  const far = dist + 1
  for (let i = segs.length - 1; i > 0; i--) {
    const seg = segs[i]!
    const kept = segs.slice(0, i)
    const from = lastPoint(kept)
    const span = from.distanceTo(end)
    if (i === segs.length - 1 && seg.type === 'L' && span > dist + 0.1) return finish(kept, dist)
    // The last stretch to come in from further off. A loop begins beside
    // its own end, so where a curve begins says nothing.
    const piece = new Piece(from, seg)
    const away = (t: number) => piece.at(t).distanceTo(end) > far
    let lo = 15 / 16
    while (lo >= 0 && !away(lo)) lo -= 1 / 16
    if (lo >= 0) {
      for (let step = 1 / 32; step > 1e-7; step /= 2) if (away(lo + step)) lo += step
      return finish([...kept, piece.slice(0, lo)], dist)
    }
    const first = segs[i - 1]!.type === 'M'
    if (span < EPSILON && !first) continue
    if (first || isCorner(segs, i)) {
      return span < EPSILON ? { path: p, cut: 0 } : finish(kept, Math.min(dist, span - Math.min(1, span / 2)))
    }
  }
  return { path: p, cut: 0 }
}

/** The stretch of a path between two fractions of its length, lines, curves and arcs kept as such. */
export function subPath(p: Path, startT: number, endT: number): Path {
  const at = (t: number) => Math.min(1, Math.max(0, t)) * p.length
  return new Path(Track.of(p).between(at(startT), at(endT)))
}

/**
 * Paths drawn one after the other as one line: each begins where the
 * last one ended, with a straight line across where there is a gap.
 * Closed pieces stay apart, as they have no ends to join. `close` runs
 * the whole back to where it began.
 */
export function joinPaths(paths: readonly Path[], options: { close?: boolean } = {}): Path {
  const out: PathSegment[] = []
  let at: Point | null = null
  for (const sub of paths.flatMap((p) => p.subpaths)) {
    const start = sub.startPoint!
    const joins = at !== null && !sub.isClosed
    if (joins && !at!.equals(start)) out.push({ type: 'L', points: [start] })
    out.push(...sub.segments.slice(joins ? 1 : 0))
    at = sub.isClosed ? null : sub.endPoint
  }
  const joined = new Path(out)
  return options.close && !joined.isEmpty ? joined.close() : joined
}
