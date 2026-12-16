import { JikzError } from '../core/errors'
import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import { parseAnchorSpec, isTextAnchor, type AnchorSpec } from '../core/Anchor'
import { degToRad } from '../utils/math'
import { DEFAULT_FONT_SIZE } from './measureText'
import { estimateLabelSize } from './labelLines'
import type { MathRenderer } from '../render/MathRenderer'

export { estimateLabelSize } from './labelLines'

/**
 * Default gap between a reference (node boundary, shape anchor) and a
 * label, px. (TikZ's initial `label distance` is 0pt; 4px reads better
 * on screen.) Re-exported from `node/Node` for compatibility.
 */
export const DEFAULT_LABEL_DISTANCE = 4

/** Font size of labels, the same as all other text. */
export const DEFAULT_LABEL_FONT_SIZE = DEFAULT_FONT_SIZE

/**
 * Placement options for {@link placeText} and `Picture.text` — TikZ's
 * `node[<dir>] at <p>` for bare text. Same semantics as
 * {@link NodeLabel}: the direction names where the text GOES relative
 * to the reference point.
 */
export interface TextPlacement {
  /**
   * Direction FROM the reference point TO the text: compass anchor
   * ('north', 'south east', …), alias ('ne'), or degrees (screen
   * convention: 0° = east, 90° = south). Default: 'center' — text
   * centered on the point. Text anchors ('base', 'mid', …) are
   * rejected — they cannot position text relative to a point.
   */
  at?: AnchorSpec
  /**
   * Gap in px between the reference point and the text's own border,
   * measured along `at` (TikZ `label distance=<d>`).
   * Default: {@link DEFAULT_LABEL_DISTANCE} (4).
   */
  distance?: number
  /** Font hints for measuring the text box. */
  fontSize?: number
  fontFamily?: string
}

/** Within this much of a compass direction (sin 15°) the text slides from centred to cornered. */
const SLIDE = 0.2588

/**
 * Where a `width` × `height` box goes beside a point: `gap` px away in
 * the direction `dir` (a unit vector), touching with the side or corner
 * that faces the point. Straight up it stands centred on the point; to
 * the north east its bottom left corner is what is near, as with TikZ's
 * `above right`.
 */
export function beside(
  from: PointLike,
  dir: PointLike,
  gap: number,
  { width, height }: { width: number; height: number }
): Point {
  const lean = (v: number) => Math.max(-1, Math.min(1, v / SLIDE))
  return point(
    from.x + dir.x * gap + (lean(dir.x) * width) / 2,
    from.y + dir.y * gap + (lean(dir.y) * height) / 2
  )
}

/** The unit vector at `angle` degrees. */
export function heading(angle: number): Point {
  const rad = degToRad(angle)
  return point(Math.cos(rad), Math.sin(rad))
}

/**
 * Compute the center of a text label placed next to a reference point —
 * TikZ's `\\node[<dir>] at <p> {<text>}` without a node. `distance` is the
 * gap between the point and the text's box, whose facing side or corner
 * is the part nearest to it.
 *
 * @example
 * ```ts
 * placeText(point(100, 0), '1', { at: 'south east', distance: 4 })
 * ```
 */
export function placeText(
  reference: PointLike,
  text: string,
  placement: TextPlacement = {},
  math?: MathRenderer
): Point {
  const spec = placement.at ?? 'center'
  if (isTextAnchor(spec)) {
    throw new JikzError('invalid-argument', 
      `placeText: '${spec}' is a text anchor and cannot position text — ` +
        `use a cardinal name, alias, angle, or 'center'.`
    )
  }
  const angle = parseAnchorSpec(spec)
  if (angle === null) return point(reference.x, reference.y)
  const { fontSize, fontFamily } = placement
  const size = estimateLabelSize(text, { fontSize, fontFamily }, math)
  return beside(reference, heading(angle), placement.distance ?? DEFAULT_LABEL_DISTANCE, size)
}
