import { point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { OutlineShape, turned, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { middle } from '../figures'

/** Options of the kite. */
export interface KiteOptions extends BorderRotateOptions {
  /** How far down its widest part is: 0 at the top, 1 at the bottom. Default 0.35. */
  vertexPosition?: number
}

export const fitKite = turned(
  (content: Size, _options: KiteOptions): Size => ({ width: 2 * content.width, height: 2 * content.height })
)

/**
 * Four sides, the upper two alike and the lower two alike. Anchors:
 * `'upper vertex'`, `'left vertex'`, `'right vertex'`, `'lower vertex'`
 * and the middles of the sides, `'upper left side'`, ….
 */
export class Kite extends OutlineShape<KiteOptions> {
  readonly kind = 'kite' as const

  protected draw(width: number, height: number): Drawing {
    const at = Math.min(1, Math.max(0, this.options.vertexPosition ?? 0.35))
    const top = point(0, -height / 2)
    const right = point(width / 2, (at - 0.5) * height)
    const bottom = point(0, height / 2)
    const left = point(-width / 2, (at - 0.5) * height)
    return {
      outline: polygonPath([top, right, bottom, left]),
      // The middle of the largest box inside: half as wide, half as high.
      text: point(0, (at / 2 - 0.25) * height),
      anchors: {
        'upper vertex': top,
        'right vertex': right,
        'lower vertex': bottom,
        'left vertex': left,
        'upper left side': middle(top, left),
        'upper right side': middle(top, right),
        'lower left side': middle(bottom, left),
        'lower right side': middle(bottom, right),
      },
    }
  }
}

export function kite(options?: KiteOptions): Kite {
  return new Kite(options)
}
