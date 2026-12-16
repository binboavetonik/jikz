import { point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { OutlineShape, turned, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { cot, middle } from '../figures'

/** Options of the trapezium. */
export interface TrapeziumOptions extends BorderRotateOptions {
  /**
   * Inside angle at the bottom left corner, degrees. Above 90 the left
   * side leans outwards. Default 60.
   */
  leftAngle?: number
  /** Inside angle at the bottom right corner, degrees. Default 60. */
  rightAngle?: number
}

/** How far each side leans in over the height: negative when it leans out. */
function leans({ leftAngle = 60, rightAngle = 60 }: TrapeziumOptions, height: number): [number, number] {
  return [cot(leftAngle) * height, cot(rightAngle) * height]
}

export function drawTrapezium(width: number, height: number, options: TrapeziumOptions): Drawing {
  let [left, right] = leans(options, height)
  // Where the angles leave less than a tenth of the top or the bottom, the sides get steeper.
  const spare =
    Math.max(Math.max(left, 0) + Math.max(right, 0), Math.max(-left, 0) + Math.max(-right, 0)) / (0.9 * width)
  if (spare > 1) [left, right] = [left / spare, right / spare]
  const [x, y] = [width / 2, height / 2]
  const tl = point(Math.max(left, 0) - x, -y)
  const tr = point(x - Math.max(right, 0), -y)
  const br = point(x - Math.max(-right, 0), y)
  const bl = point(Math.max(-left, 0) - x, y)
  return {
    outline: polygonPath([tl, tr, br, bl]),
    text: point((Math.abs(left) - Math.abs(right)) / 2, 0),
    anchors: {
      'top left corner': tl,
      'top right corner': tr,
      'bottom right corner': br,
      'bottom left corner': bl,
      'top side': middle(tl, tr),
      'right side': middle(tr, br),
      'bottom side': middle(bl, br),
      'left side': middle(tl, bl),
    },
  }
}

/** The text keeps its width between the sloping sides. */
export const fitTrapezium = turned((content: Size, options: TrapeziumOptions): Size => {
  const height = options.height ?? content.height
  const [left, right] = leans(options, height)
  return { width: content.width + Math.abs(left) + Math.abs(right), height }
})

/**
 * A quadrilateral with a level top and bottom, narrower at the top.
 * Anchors: its corners (`'top left corner'`, …) and the middles of its
 * sides (`'left side'`, …).
 */
export class Trapezium extends OutlineShape<TrapeziumOptions> {
  readonly type = 'trapezium' as const

  protected draw(width: number, height: number): Drawing {
    return drawTrapezium(width, height, this.options)
  }
}

export function trapezium(options?: TrapeziumOptions): Trapezium {
  return new Trapezium(options)
}
