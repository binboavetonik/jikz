import { point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { degToRad } from '../../utils/math'
import { OutlineShape, turned, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { middle } from '../figures'

/** Options of the isosceles triangle. */
export interface IsoscelesTriangleOptions extends BorderRotateOptions {
  /**
   * Angle at the apex, degrees, for a triangle that takes its size from
   * its text or is given only one side. With both `width` and `height`
   * the angle is what they make it. Default 60.
   */
  apexAngle?: number
}

/** Where the middle of the text is, as a share of the height from the base. */
const TEXT_HEIGHT = 0.3

/** Keeps the apex angle, and the box of the text between the sides. */
export const fitTriangle = turned((content: Size, options: IsoscelesTriangleOptions): Size => {
  const slope = 2 * Math.tan(degToRad((options.apexAngle ?? 60) / 2))
  if (options.width) return { width: options.width, height: options.width / slope }
  const height =
    options.height ||
    Math.max((content.width / slope + content.height / 2) / (1 - TEXT_HEIGHT), content.height / (2 * TEXT_HEIGHT))
  return { width: height * slope, height }
})

/**
 * A triangle with two equal sides, its apex up: turn it with
 * `borderRotate`. Anchors: `'apex'`, `'left corner'`, `'right corner'`,
 * `'left side'`, `'right side'` and `'lower side'`, named for the
 * triangle standing on its base.
 */
export class IsoscelesTriangle extends OutlineShape<IsoscelesTriangleOptions> {
  readonly kind = 'isosceles triangle' as const

  protected draw(width: number, height: number): Drawing {
    const apex = point(0, -height / 2)
    const left = point(-width / 2, height / 2)
    const right = point(width / 2, height / 2)
    return {
      outline: polygonPath([apex, right, left]),
      text: point(0, height * (0.5 - TEXT_HEIGHT)),
      anchors: {
        apex,
        'left corner': left,
        'right corner': right,
        'left side': middle(apex, left),
        'right side': middle(apex, right),
        'lower side': middle(left, right),
      },
    }
  }
}

export function isoscelesTriangle(options?: IsoscelesTriangleOptions): IsoscelesTriangle {
  return new IsoscelesTriangle(options)
}
