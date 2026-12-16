/** What the built-in shapes share: boxes for figures of fixed proportions, and small sums. */
import { point, type Point } from '../core/Point'
import type { PointLike } from '../core/types'
import type { Path } from '../path/Path'
import { degToRad } from '../utils/math'
import type { ShapeOptions, Size } from './Shape'
import type { ShapeKind } from './ShapeKind'

const DEFAULT_SIDE = 20

/** 1/tan, of an angle in degrees. */
export function cot(angle: number): number {
  const rad = degToRad(angle)
  return Math.cos(rad) / Math.sin(rad)
}

/** The middle of a side. */
export function middle(a: PointLike, b: PointLike): Point {
  return point((a.x + b.x) / 2, (a.y + b.y) / 2)
}

/** `name 1`, `name 2`, … for a list of points. */
export function numbered(name: string, points: readonly PointLike[]): Record<string, PointLike> {
  return Object.fromEntries(points.map((p, i) => [`${name} ${i + 1}`, p]))
}

/** The box of a shape drawn in a circle: as high as it is wide. */
export function squareBox(asked: Partial<Size>): Size {
  const side = Math.max(asked.width ?? 0, asked.height ?? 0) || DEFAULT_SIDE
  return { width: side, height: side }
}

/**
 * The `fit` of a shape drawn in a circle, at least as many px wide as
 * `least` says for the font size, unless a size is asked for. `reach` is
 * how many times as wide that circle is as the one round the text.
 */
export function fitCircle<O extends ShapeOptions>(
  least: (em: number) => number = () => 0,
  reach: (options: O) => number = () => 1
) {
  return (content: Size, options: O, em: number): Size => {
    const { width, height } = options
    if (width || height) return squareBox({ width, height })
    const side = Math.max(least(em), reach(options) * Math.hypot(content.width, content.height))
    return { width: side, height: side }
  }
}

/** A `fit` that comes to no less than a size, which may go with the font size. */
export function atLeast(
  least: (em: number) => Size,
  fit: NonNullable<ShapeKind['fit']> = (content) => content
): NonNullable<ShapeKind['fit']> {
  return (content, options, em) => {
    const size = fit(content, options, em)
    const { width, height } = least(em)
    return { width: Math.max(size.width, width), height: Math.max(size.height, height) }
  }
}

/** How a figure of fixed proportions, drawn at size 1, sits in the middle of a box. */
export function seat(figure: Path, width: number, height: number): { scale: number; origin: Point } {
  const [x0, y0, x1, y1] = figure.bounds
  const scale = Math.min(width / (x1 - x0), height / (y1 - y0))
  return { scale, origin: point((-(x0 + x1) / 2) * scale, (-(y0 + y1) / 2) * scale) }
}

/** The box such a figure takes: as large as fits inside the sides asked for, else at `scale`. */
export function seatBox(figure: Path, asked: Partial<Size>, scale?: number): Size {
  const [x0, y0, x1, y1] = figure.bounds
  const [w, h] = [x1 - x0, y1 - y0]
  const limit = Math.min((asked.width || Infinity) / w, (asked.height || Infinity) / h)
  const k = limit < Infinity ? limit : (scale ?? DEFAULT_SIDE / Math.max(w, h))
  return { width: w * k, height: h * k }
}
