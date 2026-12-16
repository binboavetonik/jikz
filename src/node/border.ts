/** Where a path drawn between node centres meets the nodes' borders. */
import type { Anchorable, AnchorSpec } from '../core/Anchor'
import type { Point } from '../core/Point'
import type { Shape } from '../geometry/Shape'
import { Path } from '../path/Path'
import { Track } from '../path/Track'

/** An anchor `sep` px off the border — TikZ's `outer sep`. */
export function anchorBeyond(shape: Shape, spec: AnchorSpec, sep: number): Point {
  if (sep === 0) return shape.anchor(spec)
  return (
    shape.anchorBeyond?.(spec, sep) ?? shape.resize(shape.width + 2 * sep, shape.height + 2 * sep).anchor(spec)
  )
}

/** Steps in which a curve is searched for the place it crosses a border. */
const STEPS = 24

/**
 * The path from where it first comes out of `node`, which it starts
 * inside — how TikZ clips `(A) -| (B)`. A first leg that ends within the
 * node is skipped with the rest. Unchanged when it starts outside, or
 * never leaves.
 */
export function leaving(p: Path, node: Anchorable): Path {
  const { center } = node
  const outside = (q: Point): boolean => {
    const out = center.distanceTo(q)
    return out > 0 && out >= center.distanceTo(node.anchor(center.angleTo(q))) - 1e-9
  }
  const track = Track.of(p)
  const first = track.pieces[0]
  if (!first || outside(first.from) || node.anchor(0).equals(center)) return p
  for (const [i, piece] of track.pieces.entries()) {
    if (piece.straight && !outside(piece.to)) continue
    if (piece.straight && piece.from.equals(center)) {
      const [, ...rest] = track.cut(i, 0)
      return new Path([{ type: 'M', points: [node.anchor(center.angleTo(piece.to))] }, ...rest])
    }
    let hi = piece.straight ? 1 : 0
    for (let k = 1; k <= STEPS && hi === 0; k++) if (outside(piece.at(k / STEPS))) hi = k / STEPS
    if (hi === 0) continue
    let lo = piece.straight ? 0 : hi - 1 / STEPS
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2
      if (outside(piece.at(mid))) hi = mid
      else lo = mid
    }
    return new Path(track.cut(i, hi))
  }
  return p
}
