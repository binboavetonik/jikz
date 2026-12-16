/**
 * Named shadings — TikZ's `\shade` vocabulary as plain gradient specs.
 *
 * TikZ shadings span the bounding box of the filled path; jikz's
 * gradients are already `objectBoundingBox`-relative, so these builders
 * are just ergonomic spec factories. The `shade()` picture verb and
 * `resolveShading` map the color keys (`left color`, `ball color`, …)
 * onto them.
 */

import {
  type GradientSpec,
  type GradientStop,
  type LinearGradientSpec,
  type RadialGradientSpec,
} from './Gradient'
import { cssColor } from '../core/cssColors'
import { hexToRgb, rgbToHex } from './StyleMapper'

/** Named shading kinds — TikZ `shading=axis|radial|ball`. */
export type ShadingName = 'axis' | 'radial' | 'ball'

/**
 * The shading keys accepted by `shade()` — either an explicit gradient
 * spec, or TikZ's color shorthands. The resolver precedence is:
 * `gradient` → `ballColor` → `inner`/`outerColor` → `left`/`rightColor`
 * → `top`/`bottomColor` → `shading` name → a default axis shading.
 */
export interface ShadingOptions {
  /** Explicit gradient spec — wins over every shorthand below. */
  gradient?: GradientSpec
  /** Named shading: `'axis'`, `'radial'`, or `'ball'`. */
  shading?: ShadingName
  /** `left color` — start of a left→right linear shading. Default gray. */
  leftColor?: string
  /** `right color` — end of a left→right linear shading. Default white. */
  rightColor?: string
  /** `top color` — start of a top→bottom linear shading. Default gray. */
  topColor?: string
  /** `bottom color` — end of a top→bottom linear shading. Default white. */
  bottomColor?: string
  /** `middle color` — optional middle stop for the linear shadings. */
  middleColor?: string
  /** `inner color` — center of a radial shading. Default gray. */
  innerColor?: string
  /** `outer color` — edge of a radial shading. Default white. */
  outerColor?: string
  /** `ball color` — a ball lit from the upper left. A hex colour, `rgb()` or a CSS name. */
  ballColor?: string
}

/**
 * `share` of a colour over another, TikZ's `color!15!white`. A hex
 * colour, an `rgb()` or a CSS name; what only a browser can read,
 * `var(--x)`, stays as it is.
 */
function blend(color: string, share: number, over: 0 | 255): string {
  const name = color.trim().toLowerCase()
  const numbers = name.match(/^rgb\((\d+)[\s,]+(\d+)[\s,]+(\d+)\)$/)
  const rgb = numbers ? numbers.slice(1).map(Number) : Object.values(hexToRgb(cssColor(name) ?? name) ?? {})
  if (rgb.length === 0) return color
  const [r, g, b] = rgb.map((v) => Math.round(v * share + over * (1 - share))) as [number, number, number]
  return rgbToHex(r, g, b)
}

function stops(from: string, to: string, middle?: string): GradientStop[] {
  const list: GradientStop[] = [{ offset: 0, color: from }]
  if (middle !== undefined) list.push({ offset: 0.5, color: middle })
  list.push({ offset: 1, color: to })
  return list
}

/**
 * Linear `axis` shading. `angle` is the gradient direction in the
 * library's screen convention: 0° = left→right (east), 90° = bottom→top
 * (north), 270° = top→bottom (south).
 */
export function axisShading(
  from: string,
  to: string,
  angle = 0,
  middle?: string
): LinearGradientSpec {
  return { type: 'linear', angle, stops: stops(from, to, middle) }
}

/** Radial shading from `inner` (center) to `outer` (edge). */
export function radialShading(inner: string, outer: string): RadialGradientSpec {
  return { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: stops(inner, outer) }
}

/**
 * Ball shading — TikZ's `ball color`: a sphere lit from the upper left,
 * from nearly white where the light falls to half as bright at the rim,
 * and black beyond it, in the corners of a shape that is not round.
 */
export function ballShading(color: string): RadialGradientSpec {
  return {
    type: 'radial',
    cx: 0.5,
    cy: 0.5,
    r: 1,
    fx: 0.3,
    fy: 0.3,
    stops: [
      { offset: 0, color: blend(color, 0.15, 255) },
      { offset: 0.18, color: blend(color, 0.75, 255) },
      { offset: 0.36, color: blend(color, 0.7, 0) },
      { offset: 0.5, color: blend(color, 0.5, 0) },
      { offset: 1, color: '#000000' },
    ],
  }
}

/** TikZ's own colours of a shading, where it is not told another: from gray to white. */
const GRAY = '#808080'
const WHITE = '#ffffff'

/**
 * Turn {@link ShadingOptions} into a concrete {@link GradientSpec},
 * resolving the color-key shorthands in TikZ order. A colour that is
 * missing is TikZ's: gray at the top, the left or inside, white at the
 * other end, and a blue ball.
 */
export function resolveShading(options: ShadingOptions = {}): GradientSpec {
  const { gradient, shading, ballColor, innerColor, outerColor, leftColor, rightColor, topColor, bottomColor, middleColor } = options
  if (gradient) return gradient
  if (ballColor !== undefined) return ballShading(ballColor)
  if (innerColor ?? outerColor) return radialShading(innerColor ?? GRAY, outerColor ?? WHITE)
  if (leftColor ?? rightColor) return axisShading(leftColor ?? GRAY, rightColor ?? WHITE, 0, middleColor)
  if (topColor ?? bottomColor) return axisShading(topColor ?? GRAY, bottomColor ?? WHITE, 270, middleColor)
  if (shading === 'radial') return radialShading(GRAY, WHITE)
  if (shading === 'ball') return ballShading('#0000ff')
  return axisShading(GRAY, WHITE, 270, middleColor)
}
