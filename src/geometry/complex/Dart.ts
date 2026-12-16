import { point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { OutlineShape, turned, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { middle } from '../figures'

/** Options of the dart. */
export interface DartOptions extends BorderRotateOptions {
  /** How deep the notch in its tail is, as a share of its length. Default 0.3. */
  tailIndent?: number
}

const solid = ({ tailIndent = 0.3 }: DartOptions): number => 1 - Math.min(0.9, Math.max(0, tailIndent))

export const fitDart = turned((content: Size, options: DartOptions): Size => {
  const k = 2 / solid(options)
  return { width: k * content.width, height: k * content.height }
})

/**
 * An arrowhead with a notched tail, pointing up: turn it with
 * `borderRotate`. Anchors: `'tip'`, `'left tail'`, `'right tail'`,
 * `'tail center'`, `'left side'` and `'right side'`.
 */
export class Dart extends OutlineShape<DartOptions> {
  readonly kind = 'dart' as const

  protected draw(width: number, height: number): Drawing {
    const body = solid(this.options)
    const tip = point(0, -height / 2)
    const right = point(width / 2, height / 2)
    const notch = point(0, (body - 0.5) * height)
    const left = point(-width / 2, height / 2)
    return {
      outline: polygonPath([tip, right, notch, left]),
      // Between the notch and half way to the tip.
      text: point(0, (0.75 * body - 0.5) * height),
      anchors: {
        tip,
        'left tail': left,
        'right tail': right,
        'tail center': notch,
        'left side': middle(tip, left),
        'right side': middle(tip, right),
      },
    }
  }
}

export function dart(options?: DartOptions): Dart {
  return new Dart(options)
}
