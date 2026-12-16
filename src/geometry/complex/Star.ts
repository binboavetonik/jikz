import { polar, type Point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { degToRad } from '../../utils/math'
import type { Size } from '../Shape'
import { OutlineShape, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import { fitCircle, numbered, squareBox } from '../figures'

/** Options of the star. */
export interface StarOptions extends BorderRotateOptions {
  /** Number of points. Default 5. */
  points?: number
  /** How many times as far out the points are as the notches between them. Default 1.5. */
  pointRatio?: number
}

/**
 * How many times as wide as the circle that fits inside it a star is.
 * That circle touches the notches or, when the points are blunt, the sides.
 */
export function starReach(points: number, ratio: number): number {
  const half = degToRad(180 / points)
  const [x, y] = [ratio * Math.cos(half), ratio * Math.sin(half)]
  return x < 1 ? (ratio * Math.hypot(1 - x, y)) / y : ratio
}

/** A star's points and the notches after them, counter-clockwise from the top. */
export function starPoints(points: number, at: (angle: number, outer: boolean) => Point): { outer: Point[]; inner: Point[] } {
  const ring = (outer: boolean) =>
    Array.from({ length: points }, (_, i) => at(-90 - ((i + (outer ? 0 : 0.5)) * 360) / points, outer))
  return { outer: ring(true), inner: ring(false) }
}

/** Draws through {@link starPoints}. */
export function drawStar({ outer, inner }: { outer: Point[]; inner: Point[] }): Drawing {
  return {
    outline: polygonPath(outer.flatMap((p, i) => [p, inner[i]!])),
    anchors: { ...numbered('outer point', outer), ...numbered('inner point', inner) },
  }
}

const read = ({ points = 5, pointRatio = 1.5 }: StarOptions) => ({
  points: Math.max(3, Math.round(points)),
  ratio: Math.max(1, pointRatio),
})

/** The circle round the text fits between the notches. */
export const fitStar = fitCircle<StarOptions>(undefined, (o) => starReach(read(o).points, read(o).ratio))

/**
 * A star, one point up. Its size is that of the circle through its
 * points. Anchors: `'outer point 1'`, … from the top counter-clockwise,
 * and `'inner point 1'`, …, the notch that follows each.
 */
export class Star extends OutlineShape<StarOptions> {
  readonly kind = 'star' as const

  protected override box(asked: Partial<Size>): Size {
    return squareBox(asked)
  }

  protected draw(width: number): Drawing {
    const { points, ratio } = read(this.options)
    return drawStar(starPoints(points, (angle, outer) => polar(angle, width / 2 / (outer ? 1 : ratio))))
  }
}

export function star(options?: StarOptions): Star {
  return new Star(options)
}
