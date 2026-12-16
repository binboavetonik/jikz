import { Transform } from '../core/Transform'
import type { PointLike } from '../core/types'

/**
 * What `scale()` is given, as a transform: `(factor)` or `(sx, sy)`,
 * and then the point that stays where it is, `about` without one.
 */
export function scaling(sx: number, b: number | PointLike | undefined, c: PointLike | undefined, about: PointLike): Transform {
  const sy = typeof b === 'number' ? b : sx
  const { x, y } = c ?? (typeof b === 'object' ? b : about)
  return new Transform([sx, 0, 0, sy, x * (1 - sx), y * (1 - sy)])
}
