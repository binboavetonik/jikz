import { point, type Point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { boxAnchors, OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions } from '../Shape'
import { cot } from '../figures'

/** A side of an arrow box. */
export type ArrowBoxSide = 'north' | 'east' | 'south' | 'west'

/** Options of the arrow box. */
export interface ArrowBoxOptions extends ShapeOptions {
  /**
   * The sides with an arrow and how far each reaches from the box, px:
   * `{ east: 30, south: 20 }`. Default 20 on every side.
   */
  arrows?: Partial<Record<ArrowBoxSide, number>>
  /** Width of the shafts, px. Default 5. */
  shaftWidth?: number
  /** Angle at the tips, degrees. Default 90. */
  tipAngle?: number
  /** How far the heads stand out from the shafts on either side, px. Default 5. */
  headExtend?: number
  /** How far the backs of the heads are cut in towards the tips, px. Default 0. */
  headIndent?: number
}

const SIDES: readonly ArrowBoxSide[] = ['north', 'east', 'south', 'west']

/**
 * A box with arrows coming out of its sides. Its size is that of the
 * box. Anchors: `'north arrow tip'`, …; the compass points are the box's.
 */
export class ArrowBox extends OutlineShape<ArrowBoxOptions> {
  readonly kind = 'arrow box' as const

  protected draw(width: number, height: number): Drawing {
    const { arrows = { north: 20, east: 20, south: 20, west: 20 } } = this.options
    const { shaftWidth = 5, tipAngle = 90, headExtend = 5, headIndent = 0 } = this.options
    const [x, y] = [width / 2, height / 2]
    const shaft = shaftWidth / 2
    const anchors: Record<string, Point> = boxAnchors(width, height)
    const outline = SIDES.flatMap((side, i) => {
      // As for the north side, then turned into place.
      const [out, over] = i % 2 ? [x, y] : [y, x]
      const turn = (px: number, py: number) => [point(px, py), point(-py, px), point(-px, -py), point(py, -px)][i]!
      const length = arrows[side] ?? 0
      const tip = turn(0, -out - Math.max(0, length))
      anchors[`${side} arrow tip`] = tip
      if (length <= 0) return [turn(-over, -out)]
      const half = shaft + headExtend
      const head = Math.min(half * cot(tipAngle / 2), length)
      const joint = head - Math.min(headIndent, (head * headExtend) / half)
      const edge = [
        [shaft, -out],
        [shaft, joint - length - out],
        [half, head - length - out],
      ] as const
      return [
        turn(-over, -out),
        ...edge.map(([px, py]) => turn(-px, py)),
        tip,
        ...edge.map(([px, py]) => turn(px, py)).reverse(),
      ]
    })
    return { outline: polygonPath(outline), anchors }
  }
}

export function arrowBox(options?: ArrowBoxOptions): ArrowBox {
  return new ArrowBox(options)
}
