import { point } from '../../core/Point'
import { path, rectPath } from '../../path/Path'
import { boxAnchors, OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions } from '../Shape'

/** Options of the strike-out. */
export type StrikeOutOptions = ShapeOptions

/** A line through the middle of a box that is not itself drawn. */
export class StrikeOut extends OutlineShape {
  readonly type = 'strike out' as const

  protected draw(width: number, height: number): Drawing {
    const x = width / 2
    return {
      outline: rectPath(-x, -height / 2, width, height),
      lines: path().moveTo(point(-x, 0)).lineTo(point(x, 0)),
      hidden: true,
      anchors: boxAnchors(width, height),
    }
  }
}

export function strikeOut(options?: StrikeOutOptions): StrikeOut {
  return new StrikeOut(options)
}
