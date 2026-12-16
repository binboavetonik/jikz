/** Shapes that are drawn once, and get everything else from the drawing. */
import { AnchorError, anchorName, parseAnchorSpec, type AnchorSpec } from '../core/Anchor'
import { point, polar, type Point } from '../core/Point'
import type { PointLike } from '../core/types'
import { encloses, reach } from '../path/outline'
import type { Path } from '../path/Path'
import { degToRad } from '../utils/math'
import { beyondOutline } from './beyond'
import type { Shape, ShapeOptions, Size } from './Shape'

/** The side of a shape made without a size. */
const DEFAULT_SIZE = 20

/** A shape as drawn about the origin, x to the right and y down. */
export interface Drawing {
  /** The closed border: what edges stop at and what counts as inside. */
  readonly outline: Path
  /** Lines drawn as well, inside the border or (a callout's bubbles) apart from it. */
  readonly lines?: Path
  /** Draw the {@link lines} alone: a strike-out has a border but does not show it. */
  readonly hidden?: boolean
  /** Where text is centred; the origin when left out. */
  readonly text?: PointLike
  /**
   * Anchors by name, in lower case. A compass name listed here takes the
   * place of the border point in that direction.
   */
  readonly anchors?: Readonly<Record<string, PointLike>>
}

/** For shapes whose border turns on its own, leaving the text upright. */
export interface BorderRotateOptions extends ShapeOptions {
  /**
   * Turn the border this many degrees clockwise and leave the text
   * upright — TikZ's `shape border rotate`. `width` and `height` stay
   * those seen on the page for every quarter turn; in between they are
   * those of the nearest one.
   */
  borderRotate?: number
}

const flip = <T>(size: { width: T; height: T }): { width: T; height: T } => ({ width: size.height, height: size.width })

/** Whether a border turned by `angle` lies on its side. */
const sideways = (angle: number): boolean => Math.round(angle / 90) % 2 !== 0

/**
 * Base class for shapes of any outline. Say how the shape is drawn at a
 * given size and its border points, named anchors, hit-testing, bounds
 * and SVG follow from that, so they cannot disagree:
 *
 * ```ts
 * class Drop extends OutlineShape {
 *   readonly type = 'drop'
 *   protected draw(w: number, h: number) {
 *     const r = w / 2
 *     return {
 *       outline: path().moveTo(point(0, -h / 2)).lineTo(point(r, h / 2 - r))
 *         .arcTo(r, r, 0, false, true, point(-r, h / 2 - r)).close(),
 *       text: point(0, h / 2 - r),
 *       anchors: { tip: point(0, -h / 2) },
 *     }
 *   }
 * }
 * ```
 *
 * The constructor takes one options object, which copies hand on;
 * a subclass with another signature overrides {@link moveTo} and
 * {@link resize}.
 */
export abstract class OutlineShape<O extends ShapeOptions = ShapeOptions> implements Shape {
  abstract readonly type: string
  readonly center: Point
  readonly width: number
  readonly height: number
  protected readonly options: Readonly<O>
  private drawn?: Omit<Drawing, 'anchors'> & {
    anchors: ReadonlyMap<string, Point>
    box: [number, number, number, number]
  }

  constructor(options: O = {} as O) {
    this.options = options
    this.center = point(options.center?.x ?? 0, options.center?.y ?? 0)
    const given = { width: options.width, height: options.height }
    const turned = sideways(this.turn)
    const own = this.box(turned ? flip(given) : given)
    const { width, height } = turned ? flip(own) : own
    this.width = width
    this.height = height
  }

  /** Draw the shape about the origin, `width` wide and `height` high. */
  protected abstract draw(width: number, height: number): Drawing

  /** The box the shape takes when asked for this one; for shapes of fixed proportions. */
  protected box(asked: Partial<Size>): Size {
    return { width: asked.width ?? DEFAULT_SIZE, height: asked.height ?? DEFAULT_SIZE }
  }

  private get turn(): number {
    return (this.options as BorderRotateOptions).borderRotate ?? 0
  }

  /** The drawing in its place on the page. */
  private get placed() {
    if (this.drawn) return this.drawn
    const { turn, center } = this
    const { width, height } = sideways(turn) ? flip(this) : this
    const own = this.draw(width, height)
    const put = (p: PointLike): Point => (turn ? point(p.x, p.y).rotate(turn) : point(p.x, p.y)).add(center)
    const move = (p: Path): Path => (turn ? p.rotate(turn) : p).translate(center.x, center.y)
    const outline = move(own.outline)
    const lines = own.lines && move(own.lines)
    const [a, b, c, d] = outline.bounds
    const [e, f, g, h] = lines?.bounds ?? [a, b, c, d]
    return (this.drawn = {
      outline,
      lines,
      hidden: own.hidden,
      text: own.text && put(own.text),
      anchors: new Map(Object.entries(own.anchors ?? {}).map(([name, p]) => [name, put(p)])),
      box: [Math.min(a, e), Math.min(b, f), Math.max(c, g), Math.max(d, h)],
    })
  }

  /** The closed border, which may not be all that is drawn, or drawn at all. */
  get outline(): Path {
    return this.placed.outline
  }

  get textCenter(): Point {
    return (this.placed.text as Point | undefined) ?? this.center
  }

  get bounds(): [number, number, number, number] {
    return this.placed.box
  }

  anchor(spec: AnchorSpec): Point {
    const named = typeof spec === 'string' && this.placed.anchors.get(anchorName(spec))
    if (named) return named
    let angle: number | null
    try {
      angle = parseAnchorSpec(spec)
    } catch (e) {
      // A typo lands here: say what this shape does answer to.
      throw e instanceof AnchorError ? new AnchorError(spec, [...this.placed.anchors.keys()]) : e
    }
    return angle === null ? this.center : this.boundaryPoint(angle)
  }

  anchorBeyond(spec: AnchorSpec, sep: number): Point {
    return beyondOutline(this, this.outline, spec, sep)
  }

  /** Where a line coming in towards the centre meets the border. */
  boundaryPoint(angle: number): Point {
    const dir = polar(angle, 1)
    return this.center.add(dir.scale(reach(this.outline, this.center, dir)))
  }

  contains(p: PointLike): boolean {
    const { outline } = this
    return encloses(outline, p) || encloses(outline, point(p.x, p.y).towardByDistance(this.center, 1e-6))
  }

  toSVGPath(): string {
    const { outline, lines, hidden } = this.placed
    return [hidden ? undefined : outline, lines].flatMap((p) => p?.toSVGPath(6) ?? []).join(' ')
  }

  moveTo(center: PointLike): OutlineShape<O> {
    return this.with({ center })
  }

  resize(width: number, height: number): OutlineShape<O> {
    return this.with({ width, height })
  }

  private with(changes: ShapeOptions): OutlineShape<O> {
    const { center, width, height } = this
    const Same = this.constructor as new (options: O) => OutlineShape<O>
    return new Same({ ...this.options, center, width, height, ...changes })
  }

  toString(): string {
    return `${this.type}(${this.center}, ${this.width}×${this.height})`
  }
}

/**
 * For a `fit` (see `defineShape`) worked out for the border as drawn:
 * the same for one turned by `borderRotate`, which has to hold the
 * upright text all the same.
 */
export function turned<O extends BorderRotateOptions>(
  fit: (content: Size, options: O) => Size
): (content: Size, options: O) => Size {
  return (content, options) => {
    const turn = options.borderRotate ?? 0
    const [c, s] = [Math.abs(Math.cos(degToRad(turn))), Math.abs(Math.sin(degToRad(turn)))]
    const { width, height } = content
    const room = { width: width * c + height * s, height: width * s + height * c }
    if (!sideways(turn)) return fit(room, options)
    return flip(fit(room, { ...options, width: options.height, height: options.width }))
  }
}

/** The compass points of a box about the origin, corners included. */
export function boxAnchors(width: number, height: number): Record<string, Point> {
  const [x, y] = [width / 2, height / 2]
  return {
    north: point(0, -y),
    'north east': point(x, -y),
    east: point(x, 0),
    'south east': point(x, y),
    south: point(0, y),
    'south west': point(-x, y),
    west: point(-x, 0),
    'north west': point(-x, -y),
  }
}
