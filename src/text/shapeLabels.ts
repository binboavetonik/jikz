/**
 * Labels beside a drawn shape (`pic.draw(shape, { label })`): its
 * anchors, and the point-based placement of `./placeText` from there.
 * Labels with a `pos` ride the shape instead, see `./rideLabel`.
 */
import { JikzError } from '../core/errors'
import { Point, point } from '../core/Point'
import {
  isTextAnchor,
  parseAnchorSpec,
  anchorOnRect,
  type Anchorable,
} from '../core/Anchor'
import { degToRad } from '../utils/math'
import { Rotated } from '../geometry/Rotated'
import type { Renderable } from '../render/Renderer'
import type { MathRenderer } from '../render/MathRenderer'
import type { Label } from './Label'
import { estimateLabelSize, measureFont } from './labelLines'
import { beside, DEFAULT_LABEL_DISTANCE, heading } from './placeText'

/**
 * Anchorable view of a renderable: native anchors when the object has
 * them (every Shape does), a Point anchors to itself, anything else
 * (Path, …) anchors against its bounding box.
 */
export function asAnchorable(obj: Renderable, pointRadius = 0): Anchorable {
  if (typeof (obj as Anchorable).anchor === 'function') return obj as Anchorable
  if (obj instanceof Point) {
    // A bare Point paints as a disc (see `pointMarkerRadius`), so its
    // labels anchor on that disc — otherwise the text lands under the
    // very marker the same draw call painted.
    if (pointRadius <= 0) return { center: obj, anchor: () => obj }
    return {
      center: obj,
      anchor: (spec) => {
        const angle = parseAnchorSpec(spec)
        if (angle === null) return obj
        const rad = degToRad(angle)
        return point(
          obj.x + pointRadius * Math.cos(rad),
          obj.y + pointRadius * Math.sin(rad)
        )
      },
    }
  }
  const b = (obj as { bounds: [number, number, number, number] }).bounds
  const center = point((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
  return {
    center,
    anchor: (spec) => anchorOnRect(center, b[2] - b[0], b[3] - b[1], spec),
  }
}

/**
 * Resolved center for a draw-verb label: `at` selects the shape's
 * anchor, and the text goes `distance` px away from it in the same
 * direction — placeText() from a shape anchor instead of a bare point.
 *
 * Frame semantics (see {@link NodeLabel.frame}):
 *   - 'screen' (default): screen-absolute direction from the shape as
 *     drawn — TikZ's page-frame nodes on `\draw` paths. Named specs
 *     resolve to their screen angle; the reference is the border point
 *     along that ray.
 *   - 'local': meaningful only for Rotated wrapper shapes — anchor and
 *     push ray follow the shape's unrotated frame, like node labels on
 *     a rotated node. Plain geometry carries no rotation state, so
 *     'local' coincides with 'screen' there.
 */
export function shapeLabelPoint(
  obj: Renderable,
  label: Label,
  pointRadius = 0,
  math?: MathRenderer
): Point {
  const spec = label.at ?? 'north'
  if (isTextAnchor(spec)) {
    throw new JikzError('invalid-argument', 
      `draw label: '${spec}' is a text anchor and cannot position a ` +
        `label — use a cardinal name, alias, angle, or 'center'.`
    )
  }
  const angle = parseAnchorSpec(spec)
  const anchorable = asAnchorable(obj, pointRadius)
  if (angle === null) return anchorable.anchor('center')

  // Numeric anchors are screen-absolute border points by convention
  // (Rotated routes them through boundaryPoint; plain shapes too).
  let base = anchorable.anchor(angle)
  let dir = heading(angle)
  if (label.frame === 'local' && obj instanceof Rotated) {
    // Mirror Node.labelPoint's local frame: anchor on the unrotated
    // base shape, then rotate base and push direction by the angle.
    base = obj.base.anchor(spec).rotateAround(obj.center, obj.angle)
    dir = dir.rotate(obj.angle)
  }
  const size = estimateLabelSize(label.text, measureFont(label.style), math)
  return beside(base, dir, label.distance ?? DEFAULT_LABEL_DISTANCE, size)
}
