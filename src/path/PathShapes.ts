/**
 * Shapes and footprints along a path — TikZ's `decorations.shapes`
 * and `decorations.footprints`: marks that stand in for the path. Draw
 * the guide as well if it is to be seen. A filled mark takes the
 * style's `fill`, outlined in its `stroke`, or without a fill the
 * stroke's colour, as arrow tips always do.
 */
import { markPath, MarkedPath, type MarkSpec, type MarkingSpec } from './MarkedPath'
import { toPath, type PathLike } from './PathLike'
import { pathFromSVG } from './svgPath'
import { cm, pt } from '../core/units'

const bare = (guide: PathLike, ...specs: MarkingSpec[]): MarkedPath => {
  const { path, marks } = markPath(guide, ...specs)
  return new MarkedPath(path, marks, true)
}

export interface ShapesAlongPathOptions {
  /** The shape: an arrow-tip name, a plot mark, or custom artwork (`markPath`'s vocabulary). */
  shape: MarkSpec
  /** Distance between the middles of two shapes, px. Default TikZ's `shape sep`, 2.5mm: about 9.4. */
  sep?: number
  /** Scale of the artwork (TikZ `shape size` relative to the mark's own size). */
  scale?: number
  /** Skip the shapes at the very start and end (TikZ places them; default false). */
  trim?: boolean
}

/**
 * TikZ `decoration={shapes}`: one shape every `sep` px along the
 * guide, from its start to its end.
 */
export function shapesAlongPath(guide: PathLike, options: ShapesAlongPathOptions): MarkedPath {
  const path = toPath(guide)
  const length = path.length
  const sep = options.sep ?? cm(0.25)
  if (length <= 0) return bare(path, { mark: options.shape, at: [0], scale: options.scale })
  const step = sep / length
  const from = options.trim ? step : 0
  const to = options.trim ? 1 - step : 1
  return bare(path, { mark: options.shape, between: [from, to], step, scale: options.scale })
}

export type FootKind = 'human' | 'bird' | 'gnome'

/** Right feet pointing +x, 10 units long, centred on the origin — TikZ's `foot of`. */
export const FOOT_ARTWORK: Record<FootKind, string> = {
  // A sole with a rounded heel and a broader ball, plus a big toe.
  human: 'M -5 -1.6 C -5 -3.2 -3 -3 -1.5 -2.6 C 0.5 -2 2.5 -2.4 3.6 -1.4 C 4.6 -0.4 5 1.2 3.6 2 C 2.4 2.7 0.6 2.4 -1 2.5 C -3 2.6 -5 2 -5 -1.6 Z M 3.7 -2.6 A 1.1 1.1 0 1 1 3.7 -2.61 Z',
  // Three toes and a heel spur.
  bird: 'M -3 0 L 5 0 M -3 0 L 4 -3.5 M -3 0 L 4 3.5 M -3 0 L -5 0',
  // A stubby boot.
  gnome: 'M -5 -2 L 2 -2 C 4.5 -2 5 0 5 1 C 5 2 4 2.4 2 2.4 L -5 2.4 Z',
}

export interface FootprintsOptions {
  /** Foot outline: `'human'` (default), `'bird'`, `'gnome'`, or path data of your own for the right foot, pointing +x. */
  foot?: FootKind | string
  /** Foot length, px (TikZ `foot length`, default 10pt). */
  footLength?: number
  /** Distance between two prints on the same side, px (TikZ `stride length`, default 30pt). */
  stride?: number
  /** Double the distance between a print and the path, px (TikZ `foot sep`, default 4pt). */
  sep?: number
  /** Toe-out angle of each print, degrees (TikZ `foot angle`, default 10). */
  angle?: number
}

/**
 * TikZ `decoration={footprints}`: prints every half stride, alternating
 * left and right of the path, each toed out by `angle`.
 */
export function footprints(guide: PathLike, options: FootprintsOptions = {}): MarkedPath {
  const path = toPath(guide)
  const length = path.length
  const footLength = options.footLength ?? pt(10)
  const stride = options.stride ?? pt(30)
  const sep = options.sep ?? pt(4)
  const angle = options.angle ?? 10
  const d = options.foot === undefined ? FOOT_ARTWORK.human : (FOOT_ARTWORK[options.foot as FootKind] ?? options.foot)
  const filled = !(options.foot === 'bird')
  const scale = footLength / 10
  // Left prints sit at +sep/2 across the path (left of travel is −y in
  // artwork space, since marks rotate with the tangent), right at −sep/2;
  // each is rotated ±angle and the left foot mirrors the right one. The
  // artwork is turned beforehand so one MarkSpec per side suffices.
  const right = pathFromSVG(d).rotate(angle)
  const outline = { left: right.scale(1, -1).toSVGPath(), right: right.toSVGPath() }
  const half = stride / 2 / Math.max(length, 1e-9)
  const positions = (offset: number) => {
    const out: number[] = []
    for (let t = offset; t <= 1 + 1e-9; t += 2 * half) out.push(Math.min(1, t))
    return out
  }
  return bare(
    path,
    { mark: { d: outline.left, filled, strokeWidth: 1, refX: 0, refY: sep / 2 / scale }, at: positions(0), scale },
    { mark: { d: outline.right, filled, strokeWidth: 1, refX: 0, refY: -sep / 2 / scale }, at: positions(half), scale }
  )
}
