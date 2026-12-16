import { point } from '../../core/Point'
import { path } from '../../path/Path'
import { OutlineShape, turned, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'

/** Options of the cylinder. */
export interface CylinderOptions extends BorderRotateOptions {
  /** How high its round ends are, as a share of their width. Default 0.25. */
  aspect?: number
}

const capOf = ({ aspect = 0.25 }: CylinderOptions, width: number): number => (width * aspect) / 2

/** The text stays below the rim of the lid and above the curve of the base. */
export const fitCylinder = turned((content: Size, options: CylinderOptions): Size => {
  const width = options.width || content.width
  return { width, height: content.height + 3 * capOf(options, width) }
})

/**
 * A standing cylinder: lay it on its side with `borderRotate`. Anchors:
 * `'top'` and `'bottom'`, the middles of its round ends.
 */
export class Cylinder extends OutlineShape<CylinderOptions> {
  readonly kind = 'cylinder' as const

  protected draw(width: number, height: number): Drawing {
    const [x, y] = [width / 2, height / 2]
    const cap = Math.min(capOf(this.options, width), height / 4)
    const [left, right] = [point(-x, cap - y), point(x, cap - y)]
    return {
      outline: path()
        .moveTo(left)
        .arcTo(right, { xRadius: x, yRadius: cap })
        .lineTo(point(x, y - cap))
        .arcTo(point(-x, y - cap), { xRadius: x, yRadius: cap })
        .close(),
      // Right to left, the way round the outline goes: the other would leave the lid unfilled.
      lines: path().moveTo(right).arcTo(left, { xRadius: x, yRadius: cap }),
      text: point(0, cap / 2),
      anchors: { top: point(0, -y), bottom: point(0, y) },
    }
  }
}

export function cylinder(options?: CylinderOptions): Cylinder {
  return new Cylinder(options)
}
