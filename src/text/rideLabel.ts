/**
 * Labels that ride a line: an edge, the pen's last operation, a drawn
 * line, arc or path — TikZ `node[pos=…, auto]`.
 */
import { JikzError } from '../core/errors'
import { isTextAnchor, parseAnchorSpec } from '../core/Anchor'
import type { Point } from '../core/Point'
import type { MathRenderer } from '../render/MathRenderer'
import { estimateLabelSize, measureFont } from './labelLines'
import { readableAngle, type Label, type PathPosition } from './Label'
import { beside, DEFAULT_LABEL_DISTANCE, heading } from './placeText'

/** Something to ride: `pointAt` runs from 0 to 1 by distance. */
export interface Rideable {
  pointAt(t: number): Point
  readonly length: number
  tangentAt?(t: number): number
  fractionAt?(t: number): number
}

/** A label on its line: the centre of its box, the box, and its turn if it is `sloped`. */
export interface RiddenLabel {
  at: Point
  width: number
  height: number
  rotate?: number
}

/** Circles and ellipses have a `pointAt` too, but theirs takes an angle. */
function assertRideable(obj: unknown): asserts obj is Rideable {
  const { pointAt, length, kind, type } = obj as Partial<Rideable> & { kind?: string; type?: string }
  if (typeof pointAt === 'function' && typeof length === 'number') return
  throw new JikzError('invalid-argument',
    `A label's 'pos' needs something to ride — a line, an arc, a path or an edge — ` +
      `and this is a ${type ?? kind ?? 'shape without one'}. Place it with { at: <direction> } instead.`
  )
}

/** A {@link PathPosition} as a fraction of the line's length. */
function fraction(line: Rideable, pos: PathPosition): number {
  return typeof pos === 'number' ? pos : (line.fractionAt?.(pos.t) ?? pos.t)
}

/** The point at a {@link PathPosition}. */
export function ridePoint(line: unknown, pos: PathPosition): Point {
  assertRideable(line)
  return line.pointAt(fraction(line, pos))
}

export function rideLabel(line: unknown, label: Label, math?: MathRenderer): RiddenLabel {
  assertRideable(line)
  const f = fraction(line, label.pos ?? 0.5)
  const p = line.pointAt(f)
  const travel = line.tangentAt?.(f) ?? line.pointAt(Math.max(0, f - 1e-3)).angleTo(line.pointAt(Math.min(1, f + 1e-3)))
  const size = estimateLabelSize(label.text, measureFont(label.style), math)
  const gap = label.distance ?? DEFAULT_LABEL_DISTANCE
  const turn = label.sloped ? readableAngle(travel) : 0
  const out = { ...size, ...(label.sloped ? { rotate: turn } : {}) }

  if (label.at !== undefined) {
    // A sloped label's directions turn with it: `north` is above the line.
    const angle = isTextAnchor(label.at) ? null : parseAnchorSpec(label.at)
    return { ...out, at: angle === null ? p : beside({ x: 0, y: 0 }, heading(angle), gap, size).rotate(turn).add(p) }
  }

  // Straight out from the line until the box is `gap` px clear of it,
  // reckoned in the box's own directions.
  const n = heading(travel + (label.swap ? 90 : -90) - turn)
  const w = size.width / 2 + gap * Math.abs(n.x)
  const h = size.height / 2 + gap * Math.abs(n.y)
  const d = Math.abs(n.x) * w + Math.abs(n.y) * h
  const push = d + clearance(line, f, p, turn, n.scale(d), n, w - 0.01, h - 0.01)
  return { ...out, at: p.add(n.rotate(turn).scale(push)) }
}

/** Px between the points where a curve is checked against a label. */
const STEP = 2

/**
 * How much further along `n` a box (half sizes `w`, `h`, centred on
 * `at`) has to go for the line near `p` to stay out of it: on the inside
 * of a bend the line curls round towards the label. Nothing when more
 * than the box's own height would be needed — inside a tight loop there
 * is no clear place to go.
 */
function clearance(line: Rideable, f: number, p: Point, turn: number, at: Point, n: Point, w: number, h: number): number {
  const { length } = line
  if (length === 0) return 0
  const blocked: [number, number][] = []
  const reach = Math.ceil((2 * (w + h)) / STEP)
  for (let i = -reach; i <= reach; i++) {
    const t = f + (i * STEP) / length
    if (t < 0 || t > 1) continue
    const q = line.pointAt(t).sub(p).rotate(-turn).sub(at)
    const [x0, x1] = span(q.x, n.x, w)
    const [y0, y1] = span(q.y, n.y, h)
    const from = Math.max(x0, y0)
    const to = Math.min(x1, y1)
    if (from < to && to > 0) blocked.push([from, to])
  }
  let push = 0
  for (const [from, to] of blocked.sort((a, b) => a[0] - b[0])) {
    if (from <= push) push = Math.max(push, to)
  }
  return push > 2 * h ? 0 : push
}

/** For which shifts along a component `n` a coordinate `q` lies within `half` of the box. */
function span(q: number, n: number, half: number): [number, number] {
  if (Math.abs(n) < 1e-9) return Math.abs(q) < half ? [-Infinity, Infinity] : [0, 0]
  const a = (q - half) / n
  const b = (q + half) / n
  return a < b ? [a, b] : [b, a]
}
