import { origin, polar } from '../../core/Point'
import { circlePath, path } from '../../path/Path'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'
import { squareBox } from '../figures'

/** Options of the forbidden sign. */
export interface ForbiddenSignOptions extends ShapeOptions {
  /**
   * Which way the bar runs, degrees clockwise from level. Default 45,
   * from the upper left to the lower right; TikZ's `forbidden sign` has
   * -45 and calls this one `correct forbidden sign`.
   */
  slashAngle?: number
}

/** A circle with a bar across it. */
export class ForbiddenSign extends OutlineShape<ForbiddenSignOptions> {
  readonly kind = 'forbidden sign' as const

  protected override box(asked: Partial<Size>): Size {
    return squareBox(asked)
  }

  protected draw(width: number): Drawing {
    const end = polar(this.options.slashAngle ?? 45, width / 2)
    return {
      outline: circlePath(origin, width / 2),
      lines: path().moveTo(end.scale(-1)).lineTo(end),
    }
  }
}

export function forbiddenSign(options?: ForbiddenSignOptions): ForbiddenSign {
  return new ForbiddenSign(options)
}
