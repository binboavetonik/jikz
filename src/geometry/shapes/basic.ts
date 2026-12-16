/**
 * The four geometry primitives as shape kinds.
 *
 * Kept in its own module so `Node`'s default shape pulls in a rectangle
 * and nothing else — importing a shape set must never drag the whole
 * catalogue into a bundle. The `PURE` marks tell bundlers that the kinds
 * no one uses may go.
 */
import { freeze } from '../../core/freeze'
import { Circle } from '../Circle'
import { Rectangle } from '../Rectangle'
import { Ellipse } from '../Ellipse'
import { Diamond } from '../Diamond'
import { fitCircle, squareBox } from '../figures'
import type { ShapeOptions } from '../Shape'
import { defineShape, type ShapeSet } from '../ShapeKind'

const ORIGIN = { x: 0, y: 0 }

const rectangle = /* @__PURE__ */ defineShape('rectangle', (o: ShapeOptions) => {
  const c = o.center ?? ORIGIN
  const w = o.width ?? 0
  const h = o.height ?? 0
  return new Rectangle(c.x - w / 2, c.y - h / 2, w, h)
})

const circle = /* @__PURE__ */ defineShape(
  'circle',
  (o: ShapeOptions) => new Circle(o.center ?? ORIGIN, Math.max(o.width ?? 0, o.height ?? 0) / 2),
  { fit: /* @__PURE__ */ fitCircle() }
)

/** The most a side grows, in lengths of the text, to make up for the other being given and short. */
const MOST = 3

const ellipse = /* @__PURE__ */ defineShape(
  'ellipse',
  (o: ShapeOptions) => new Ellipse(o.center ?? ORIGIN, (o.width ?? 0) / 2, (o.height ?? 0) / 2),
  {
    // Through the corners of the text's box: in its proportions, though
    // never higher than wide, or as a side that is given leaves room for.
    fit: ({ width, height }, o) => {
      if (!o.width && !o.height && width < height) return squareBox({ width: Math.hypot(width, height) })
      const grow = (used: number) => (used < 1 ? Math.min(MOST, 1 / Math.sqrt(1 - used * used)) : MOST)
      return {
        width: width * (o.height ? grow(height / o.height) : Math.SQRT2),
        height: height * (o.width ? grow(width / o.width) : Math.SQRT2),
      }
    },
  }
)

/** Options of the diamond. */
export interface DiamondOptions extends ShapeOptions {
  /**
   * Width over height of a diamond that takes its size from its text.
   * Default: the proportions of the text, but at least 1 and at most 2.
   */
  aspect?: number
}

const diamond = /* @__PURE__ */ defineShape(
  'diamond',
  (o: DiamondOptions) => new Diamond(o.center ?? ORIGIN, o.width ?? 0, o.height ?? 0),
  {
    fit: ({ width, height }, o) => {
      const aspect = o.aspect ?? Math.min(2, Math.max(1, width / (height || 1)))
      const grow = (used: number) => (used < 1 ? Math.min(MOST, 1 / (1 - used)) : MOST)
      return {
        width: o.height ? width * grow(height / o.height) : width + aspect * height,
        height: o.width ? height * grow(width / o.width) : width / aspect + height,
      }
    },
  }
)

/** Rectangle, circle, ellipse, diamond — the TikZ core four. */
export const basicShapes = /* @__PURE__ */ freeze({ rectangle, circle, ellipse, diamond } as const satisfies ShapeSet)

/** The default shape of a node with no `shape` option. */
export const defaultShape = rectangle
