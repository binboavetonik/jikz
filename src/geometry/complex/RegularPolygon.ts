import { polar } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { degToRad } from '../../utils/math'
import type { Size } from '../Shape'
import { OutlineShape, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import { fitCircle, middle, numbered, squareBox } from '../figures'

/** Options of the regular polygon. */
export interface RegularPolygonOptions extends BorderRotateOptions {
  /** Number of sides. Default 6. */
  sides?: number
}

const sidesOf = ({ sides = 6 }: RegularPolygonOptions): number => Math.max(3, Math.round(sides))

/** The circle round the text touches the sides. */
export const fitPolygon = fitCircle<RegularPolygonOptions>(undefined, (o) => 1 / Math.cos(degToRad(180 / sidesOf(o))))

/**
 * A polygon with equal sides, one of them at the bottom. Its size is
 * that of the circle through its corners. Anchors: `'corner 1'`, … from
 * the top counter-clockwise, and `'side 1'`, …, each the middle of the
 * side that follows the corner.
 */
export class RegularPolygon extends OutlineShape<RegularPolygonOptions> {
  readonly type = 'regular polygon' as const

  protected override box(asked: Partial<Size>): Size {
    return squareBox(asked)
  }

  protected draw(width: number): Drawing {
    const n = sidesOf(this.options)
    const first = n % 2 ? -90 : -90 - 180 / n
    const corners = Array.from({ length: n }, (_, i) => polar(first - (i * 360) / n, width / 2))
    return {
      outline: polygonPath(corners),
      anchors: {
        ...numbered('corner', corners),
        ...numbered('side', corners.map((c, i) => middle(c, corners[(i + 1) % n]!))),
      },
    }
  }
}

export function regularPolygon(options?: RegularPolygonOptions): RegularPolygon {
  return new RegularPolygon(options)
}

/** A regular polygon of three sides. */
export function isoscelesTriangle(options: Omit<RegularPolygonOptions, 'sides'> = {}): RegularPolygon {
  return new RegularPolygon({ ...options, sides: 3 })
}

/** A regular polygon of five sides. */
export function pentagon(options: Omit<RegularPolygonOptions, 'sides'> = {}): RegularPolygon {
  return new RegularPolygon({ ...options, sides: 5 })
}

/** A regular polygon of six sides. */
export function hexagon(options: Omit<RegularPolygonOptions, 'sides'> = {}): RegularPolygon {
  return new RegularPolygon({ ...options, sides: 6 })
}

/** A regular polygon of eight sides. */
export function octagon(options: Omit<RegularPolygonOptions, 'sides'> = {}): RegularPolygon {
  return new RegularPolygon({ ...options, sides: 8 })
}
