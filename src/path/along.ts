/**
 * Drawing along a path: a straight line's drawing, bent to follow a
 * guide. What the decorations are made with, and parallel curves.
 */
import { point, type Point } from '../core/Point'
import { degToRad, EPSILON } from '../utils/math'
import { Path, type PathSegment } from './Path'
import { Track, turnBetween, type Piece } from './Track'

/**
 * One stroke of a drawing, its last two numbers where it ends: px along
 * the guide and px to the left of it, as seen. A level `L` runs along
 * the guide; any other is straight.
 */
export type Stroke =
  | readonly ['M' | 'L', number, number]
  | readonly ['C', number, number, number, number, number, number]

/** A turn sharper than this is a corner; gentler ones are a curve drawn with short lines. Degrees. */
const CORNER = 35

const left = (way: Point): Point => point(way.y, -way.x)

/** The drawn pieces, without those that go nowhere. */
const drawn = (p: Path): Piece[] => Track.of(p).pieces.filter((piece) => piece.length > EPSILON)

const pathOf = (pieces: readonly Piece[]): Path =>
  new Path([{ type: 'M', points: [pieces[0]!.from] }, ...pieces.map((piece) => piece.slice(0, 1))])

/** An axis to draw along. */
export class Rail {
  private readonly track: Track

  constructor(
    path: Path,
    /** Whether it ends where it began, without a corner there. */
    readonly loop = false
  ) {
    this.track = Track.of(path)
  }

  get length(): number {
    return this.track.length
  }

  /** The point `x` px along and `y` px to the left, and from there the point a step of `dx`, `dy` away. */
  at(x: number, y: number, dx = 0, dy = 0): Point {
    const s = Math.min(this.length, Math.max(0, x))
    const { at, heading } = this.track.place(s)
    return at.add(heading.scale(x - s + dx)).add(left(heading).scale(y + dy))
  }

  /** The stretch of the guide from `x0` to `x1`. */
  cut(x0: number, x1: number): PathSegment[] {
    return this.track.between(x0, x1)
  }

  /** The segments along the guide from `x0` to `x1`, `y` px to its left. */
  level(x0: number, x1: number, y: number): PathSegment[] {
    const stretch = new Path(this.cut(x0, x1))
    return y === 0 ? stretch.segments.slice(1) : offset(drawn(stretch), y).slice(1)
  }

  /** A drawing laid along the guide, its ground line `raise` px to the left of it; `side` −1 puts it on the right. */
  lay(strokes: readonly Stroke[], raise = 0, side = 1): PathSegment[] {
    let [x, y] = [0, 0]
    return strokes.flatMap((stroke): PathSegment[] => {
      const [fromX, fromY] = [x, y]
      ;[x, y] = stroke.slice(-2) as [number, number]
      const up = (v: number) => side * (raise + v)
      if (stroke[0] === 'C') {
        const [, x1, y1, x2, y2] = stroke
        return [
          {
            type: 'C',
            points: [
              this.at(fromX, up(fromY), x1 - fromX, side * (y1 - fromY)),
              this.at(x, up(y), x2 - x, side * (y2 - y)),
              this.at(x, up(y)),
            ],
          },
        ]
      }
      if (stroke[0] === 'L' && y === fromY && x > fromX) return this.level(fromX, x, up(y))
      return [{ type: stroke[0], points: [this.at(x, up(y))] }]
    })
  }
}

/** A path without lifts as one rail, corners and all. */
export const rail = (p: Path): Rail => new Rail(pathOf(drawn(p)))

/** A path without lifts, parted at its corners. */
export function rails(p: Path): Rail[] {
  const pieces = drawn(p)
  const groups: Piece[][] = []
  pieces.forEach((piece, i) => {
    const before = pieces[i - 1]
    if (!before || turnBetween(before.direction(1), piece.direction(0)) > CORNER) groups.push([])
    groups[groups.length - 1]!.push(piece)
  })
  const smooth = () => turnBetween(pieces[pieces.length - 1]!.direction(1), pieces[0]!.direction(0)) <= CORNER
  return groups.map((group) => new Rail(pathOf(group), groups.length === 1 && p.isClosed && smooth()))
}

/** A path moved `y` px to its left as seen, a line and an arc staying what they are, corners mitred. */
export function parallel(p: Path, y: number): Path {
  return new Path(
    p.subpaths.flatMap((sub): PathSegment[] => {
      const pieces = drawn(sub)
      if (pieces.length === 0) return []
      return sub.isClosed ? [...offset(pieces, y, true), { type: 'Z', points: [] }] : offset(pieces, y)
    })
  )
}

/** Where the parallels of two pieces meet: the end of one, what lies between, the start of the other. */
function joint(a: Piece, b: Piece, y: number): [Point, Point[], Point] {
  const [u, v] = [a.direction(1), b.direction(0)]
  const cos = u.x * v.x + u.y * v.y
  const corner = a.to
  const tip = corner.add(left(u).add(left(v)).scale(y / (1 + cos)))
  // Too sharp a corner is cut off.
  const blunt = cos < -0.9
  if (cos > 0.996 || (a.straight && b.straight && !blunt)) return [tip, [], tip]
  const outside = (u.x * v.y - u.y * v.x) * y > 0
  return [corner.add(left(u).scale(y)), outside && !blunt ? [tip] : [], corner.add(left(v).scale(y))]
}

function offset(pieces: readonly Piece[], y: number, closed = false): PathSegment[] {
  const n = pieces.length
  const line = (to: Point): PathSegment => ({ type: 'L', points: [to] })
  const joints = pieces.map((piece, i) => (i < n - 1 || closed ? joint(piece, pieces[(i + 1) % n]!, y) : undefined))
  const beside = (piece: Piece, t: number) => piece.at(t).add(left(piece.direction(t)).scale(y))
  let at = closed ? joints[n - 1]![2] : beside(pieces[0]!, 0)
  const out: PathSegment[] = [{ type: 'M', points: [at] }]
  pieces.forEach((piece, i) => {
    const [end, between, start] = joints[i] ?? [beside(piece, 1), [], undefined]
    out.push(...follow(piece, at, end, y), ...between.map(line))
    if (start && !start.equals(between[between.length - 1] ?? end) && (i < n - 1 || closed)) out.push(line(start))
    at = start ?? end
  })
  return out
}

/** One piece's parallel, from `start` to `end`. */
function follow(piece: Piece, start: Point, end: Point, y: number): PathSegment[] {
  if (piece.straight) return [{ type: 'L', points: [end] }]
  const radius = piece.radius
  if (radius !== undefined) {
    const r = Math.abs(radius + (piece.seg.sweep ? y : -y))
    return [r < EPSILON ? { type: 'L', points: [end] } : { ...piece.slice(0, 1), points: [end], rx: r, ry: r }]
  }
  // A cubic for every 30° or so that the curve turns.
  const looks = Array.from({ length: 17 }, (_, k) => piece.direction(k / 16))
  const turning = looks.reduce((sum, way, k) => (k ? sum + turnBetween(looks[k - 1]!, way) : 0), 0)
  const n = Math.max(2, Math.min(32, Math.ceil(turning / 30)))
  let at = start
  return Array.from({ length: n }, (_, k) => {
    const [u, v] = [piece.direction(k / n), piece.direction((k + 1) / n)]
    const to = k === n - 1 ? end : piece.at((k + 1) / n).add(left(v).scale(y))
    const step = to.sub(at)
    // Inside a bend tighter than `y` the parallel runs backwards.
    const way = step.x * (u.x + v.x) + step.y * (u.y + v.y) < 0 ? -1 : 1
    const reach = (way * step.length) / (3 * Math.cos(degToRad(turnBetween(u, v) / 4)) ** 2)
    const points = [at.add(u.scale(reach)), to.sub(v.scale(reach)), to]
    at = to
    return { type: 'C' as const, points }
  })
}
