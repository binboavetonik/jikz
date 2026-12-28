/** A closed path as a border: where rays cross it, and what it encloses. */
import { point, type Point } from '../core/Point'
import type { PointLike } from '../core/types'
import { EPSILON } from '../utils/math'
import type { Path } from './Path'
import { Track, type Piece } from './Track'

/** Steps in which a curve is searched for the places a line crosses it. */
const STEPS = 24

/** One place where a ray crosses a path. */
export interface Crossing {
  /** Px from where the ray starts. */
  readonly at: number
  readonly piece: Piece
  /** The piece's own parameter there. */
  readonly t: number
}

/** Where the ray from `from` along the unit vector `dir` crosses the path, nearest first. */
export function crossings(border: Path, from: PointLike, dir: PointLike): Crossing[] {
  const side = (p: PointLike): number => dir.x * (p.y - from.y) - dir.y * (p.x - from.x)
  const found: Crossing[] = []
  for (const piece of Track.of(border).pieces) {
    const at = (t: number): number => side(piece.at(t))
    // Where to look: the ends of a line; a curve in steps, and wherever
    // between two of them it dips to the other side of the ray and back.
    const steps = piece.straight ? 1 : STEPS
    const marks = Array.from({ length: steps + 1 }, (_, k) => [k / steps, at(k / steps)] as const)
    for (const [k, [, here]] of piece.straight ? [] : marks.slice().entries()) {
      const [before = marks[k + 1]!, after = before] = [marks[k - 1], marks[k + 1]]
      const same = here < 0 ? -1 : 1
      if (same * before[1] < same * here || same * after[1] < same * here) continue
      const t = least((u) => same * at(u), Math.max(0, (k - 1) / steps), Math.min(1, (k + 1) / steps))
      if (at(t) < 0 !== here < 0) marks.push([t, at(t)])
    }
    marks.sort((a, b) => a[0] - b[0])
    for (let k = 1; k < marks.length; k++) {
      const [[start, before], [end, after]] = [marks[k - 1]!, marks[k]!]
      // Half open, so that a ray through a corner crosses there once.
      if (before < 0 === after < 0) continue
      let [lo, hi] = [start, end]
      if (piece.straight) lo = hi = before / (before - after)
      for (let i = 0; i < 48 && lo < hi; i++) {
        const mid = (lo + hi) / 2
        if (at(mid) < 0 === before < 0) lo = mid
        else hi = mid
      }
      const hit = piece.at(hi)
      const far = (hit.x - from.x) * dir.x + (hit.y - from.y) * dir.y
      if (far > EPSILON) found.push({ at: far, piece, t: hi })
    }
  }
  return found.sort((a, b) => a.at - b.at)
}

/** Where `f` is least between `lo` and `hi`, when it falls and then rises. */
function least(f: (t: number) => number, lo: number, hi: number): number {
  for (let i = 0; i < 60 && lo < hi; i++) {
    const third = (hi - lo) / 3
    if (f(lo + third) < f(hi - third)) hi -= third
    else lo += third
  }
  return (lo + hi) / 2
}

/**
 * How far the path reaches from `from` along the unit vector `dir`: the
 * last place it is met, a corner the ray just touches included. 0 when
 * it is not met.
 */
export function reach(border: Path, from: PointLike, dir: PointLike): number {
  let far = crossings(border, from, dir).pop()?.at ?? 0
  for (const { from: p } of Track.of(border).pieces) {
    const [x, y] = [p.x - from.x, p.y - from.y]
    if (Math.abs(dir.x * y - dir.y * x) < EPSILON) far = Math.max(far, dir.x * x + dir.y * y)
  }
  return far
}

/** Whether `p` is inside, by the even–odd rule. */
export function encloses(border: Path, p: PointLike): boolean {
  return crossings(border, p, { x: 0.8, y: 0.6 }).length % 2 === 1
}

/** Whether a closed path runs clockwise on the page. */
function clockwise(border: Path): boolean {
  const points = Track.of(border).pieces.flatMap((p) => (p.straight ? [p.from] : [p.from, p.at(1 / 3), p.at(2 / 3)]))
  let area = 0
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!
    area += p.x * q.y - q.x * p.y
  })
  return area > 0
}

/** The place on a piece that is nearest to `p`, and how far off it is, px. */
export function nearest(piece: Piece, p: PointLike): { t: number; miss: number } {
  const miss = (t: number): number => piece.at(t).distanceTo(p)
  let best = 0
  if (piece.straight) {
    const along = piece.to.sub(piece.from)
    best = ((p.x - piece.from.x) * along.x + (p.y - piece.from.y) * along.y) / piece.length ** 2
  } else {
    for (let k = 1; k <= STEPS; k++) if (miss(k / STEPS) < miss(best)) best = k / STEPS
  }
  const t = piece.straight
    ? Math.min(1, Math.max(0, best))
    : least(miss, Math.max(0, best - 1 / STEPS), Math.min(1, best + 1 / STEPS))
  return { t, miss: miss(t) }
}

/**
 * The directions straight out of a closed path where it passes through
 * `p`: two at a corner, none when it passes elsewhere.
 */
export function normalsAt(border: Path, p: PointLike): Point[] {
  const normals: Point[] = []
  const out = clockwise(border) ? 1 : -1
  for (const piece of Track.of(border).pieces) {
    if (piece.length < EPSILON) continue
    const { t, miss } = nearest(piece, p)
    if (miss > 1e-4) continue
    const a = piece.at(Math.max(0, t - 1e-4))
    const b = piece.at(Math.min(1, t + 1e-4))
    const run = out * a.distanceTo(b)
    normals.push(point((b.y - a.y) / run, (a.x - b.x) / run))
  }
  return normals
}
