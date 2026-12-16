/** Anchors off the border — TikZ's `outer sep`. */
import { anchorAngle, type AnchorSpec } from '../core/Anchor'
import type { Point } from '../core/Point'
import { normalsAt } from '../path/outline'
import type { Path } from '../path/Path'
import type { Shape } from './Shape'

/** How many times the distance asked for a sharp corner may put its anchor off. */
const MITRE = 3

const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y

/**
 * An anchor of a shape with this border, `sep` px off it. Every side
 * keeps that distance: at a corner the anchor goes to where the sides
 * would meet if they were moved out, and in a given direction as far as
 * it takes.
 */
export function beyondOutline(shape: Shape, outline: Path, spec: AnchorSpec, sep: number): Point {
  const { center } = shape
  const at = shape.anchor(spec)
  const far = center.distanceTo(at)
  if (far < 1e-6) return at
  const out = at.sub(center).scale(1 / far)
  const [a = out, b = a] = normalsAt(outline, at)
  const most = MITRE * Math.abs(sep)
  if (anchorAngle(spec) === null) {
    const corner = a.add(b).scale(sep / Math.max(1e-9, 1 + dot(a, b)))
    const reach = corner.distanceTo({ x: 0, y: 0 })
    return at.add(reach > most ? corner.scale(most / reach) : corner)
  }
  const along = Math.max(...[a, b].map((n) => 1 / Math.max(1e-9, dot(out, n))))
  return at.add(out.scale(Math.sign(sep) * Math.min(most, Math.abs(sep) * along)))
}
