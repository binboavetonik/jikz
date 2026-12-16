/**
 * Pen — a fluent TikZ path statement.
 *
 * TikZ threads an implicit pen through `\draw (a) -- (b) node[right]{x}
 * -- cycle`: segments draw, `node[...]` hangs a label on the
 * current coordinate without moving the pen, `pos=` labels ride the
 * operation just drawn. `pic.pen()` is exactly that:
 *
 * ```ts
 * pic.pen({ style: { stroke: '#0f172a' } })
 *   .moveTo(40, 170)  .label('A', { at: 'south west' })
 *   .lineTo(300, 170) .label('B', { at: 'south east' })
 *                     .label('c', { pos: 0.5, swap: true }) // side label
 *   .lineTo(300, 90)  .label('C', { at: 'north east' })
 *   .close()
 * ```
 *
 * Beyond `--` the pen speaks the full path vocabulary: `hvTo`/`vhTo`
 * (TikZ `-|`/`|-`), `curveTo`/`smoothCurveTo`/`quadraticTo` (`..
 * controls ..`), `through`/`bendTo` (smooth curves), `arcTo`/
 * `circularArcTo` (SVG endpoint arcs), and `close` (`-- cycle`).
 *
 * Two more TikZ idioms:
 *   - `coordinate(name)` names the current pen position (TikZ
 *     `coordinate (A)` mid-path); every endpoint argument also accepts
 *     a name string, so `\draw (A) -- (B)` is
 *     `pen.moveTo('A').lineTo('B')`. A line to a bare node name stops
 *     at the node's border and the next one sets off from it again, so
 *     the statement is not one unbroken line there; `'A.center'` draws
 *     through.
 *   - `push(options)` restyles mid-statement (TikZ `[...]` between
 *     coordinates): subsequent segments compile to a NEW path item
 *     whose options inherit and override the current run's — one pen
 *     statement can mix dashed and solid legs, or switch modes.
 *
 * The pen is registered with the picture at `pic.pen()` call time and
 * expands into bare path items plus text items at render time, in
 * registration order — so it interleaves correctly with other picture
 * calls and works with `{ fit: true }` bounds. Label points are
 * resolved when `.label()` is called (same philosophy as node labels:
 * they don't track later mutations).
 *
 * Each operation is drawn in the coordinates the statement is written
 * in and then mapped to screen px (see {@link Frame}), so every verb
 * works alike in a `frame: 'math'` picture and a transformed scope.
 */
import { JikzError } from '../core/errors'
import type { Anchorable } from '../core/Anchor'
import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import { leaving } from '../node/border'
import {
  hasRouting,
  path,
  Path,
  type PenArcOptions,
  type PenCircleOptions,
  type PenGridOptions,
  type PathSegment,
} from '../path/Path'
import { shortenPath } from '../path/PathOperations'
import { bezierControlPoints, type BezierRouteOptions } from '../path/bezier'
import {
  placeText,
  DEFAULT_LABEL_FONT_SIZE,
} from '../text/placeText'
import { rideLabel, ridePoint } from '../text/rideLabel'
import { toLabel, type Label, type PathPosition } from '../text/Label'
import type { MathRenderer } from '../render/MathRenderer'
import { Frame, isRelative, type RelativePoint } from './Frame'
import type { RenderOptions } from '../render/Renderer'
import type { StyleSpec } from '../render/StyleMapper'
import type { PathMode, PictureItem, PictureTextOptions } from './Container'

/**
 * Options for {@link Pen}: renderer {@link RenderOptions} plus the
 * path mode — `'draw'` (default, TikZ `\draw`), `'fill'`, `'filldraw'`,
 * or `'path'` (invisible; useful for hanging labels off a phantom path).
 */
export interface PenOptions extends RenderOptions {
  mode?: PathMode
  /** Trim the statement's first segment by this many px (TikZ `shorten <`). */
  shortenStart?: number
  /** Trim the statement's last segment by this many px (TikZ `shorten >`). */
  shortenEnd?: number
}

/**
 * Routing keys for the pen's `to()` verb — TikZ `to[out=…, in=…,
 * bend=…, looseness=…]`. Same shape as {@link BezierRouteOptions}.
 */
export type ToOptions = BezierRouteOptions

/**
 * The picture surface a pen needs: named-coordinate registration
 * (`pen.coordinate`) and string-spec resolution (`lineTo('A')`).
 * `Picture` satisfies this structurally.
 */
export interface PenHost {
  coordinate(name: string, at: PointLike): unknown
  resolve(spec: string): Point
  /** What a name stands for, screen px: a node, whose border lines stop at, or a point. */
  resolveEndpoint?(spec: string): PointLike | Anchorable
  /** The frame the pen's coordinates are written in. */
  readonly frame?: Frame
  /** A label with the container's `every.text` and the label default folded in. */
  labelStyle?(label: Label): Label
  /** The renderer its formulas are measured with. */
  readonly mathRenderer?: MathRenderer
  /** Register a named node (the pen's `node` verb). */
  node?(name: string, options: Record<string, unknown>): unknown
}

/**
 * A point, a named reference — `"A"`, `"A.north"`, `"A.45"` — or a
 * relative step `rel(dx, dy)` (TikZ `++(dx, dy)`) from the pen; as the
 * second control point of a curve, from the curve's end.
 */
export type PenPoint = PointLike | string | RelativePoint

/** One styling run of a pen statement, what is drawn between two `push()` calls, in screen px. */
interface PenRun {
  options: PenOptions
  path: Path
}

/** A place in a statement: a point as written, and the node it is the middle of when named by that. */
interface Place {
  at: Point
  node?: Anchorable
}

/**
 * The fluent pen behind `pic.pen()` — TikZ's threaded `\draw`
 * statement as a chainable object. Accumulates segments (per-run
 * options split by `push()`), mid-statement labels, and named
 * coordinates; compiles to paths on the host picture at flush time.
 */
export class Pen {
  private readonly host?: PenHost
  private runs: PenRun[]
  private texts: { at: Point; text: string; options?: PictureTextOptions }[] = []
  private pen?: Place
  /** Where the piece being drawn began, which `close()` goes back to. */
  private start?: Place
  /** Whether the run's path ends at the pen, to be gone on from. */
  private joined = false
  /** Whether a node has interrupted the piece. */
  private broken = false
  /** The operation just drawn, screen px: what `pos` rides. */
  private drawn?: Path

  /** @internal */
  constructor(options: PenOptions = {}, host?: PenHost) {
    this.host = host
    this.runs = [{ options, path: path() }]
  }

  /** Current pen position as written, undefined before the first moveTo/lineTo. */
  get position(): Point | undefined {
    return this.pen?.at
  }

  /** Lift the pen and move (TikZ pen position after `(a)`). */
  moveTo(p: PenPoint): this
  moveTo(x: number, y: number): this
  moveTo(a: PenPoint | number, b?: number): this {
    this.pen = this.start = this.place(a, b)
    this.joined = this.broken = false
    this.drawn = undefined
    return this
  }

  /** Draw a segment to a point (TikZ `--`). As first verb, acts as moveTo. */
  lineTo(p: PenPoint): this
  lineTo(x: number, y: number): this
  lineTo(a: PenPoint | number, b?: number): this {
    if (!this.pen) return this.moveTo(a as number, b as number)
    return this.line('lineTo', this.place(a, b), (p, to) => p.lineTo(to))
  }

  /**
   * Connect to a point — TikZ's `to` operation.
   *
   * With no routing options this is exactly `--` (a straight segment;
   * as the first verb it acts as `moveTo`). With `out`/`in`/`bend`/
   * `looseness` it draws a single cubic Bézier whose control points are
   * derived from those angles — TikZ `to[out=30, in=150]`:
   *
   * ```ts
   * pic.pen()
   *   .moveTo('A')
   *   .to('B', { out: 30, in: 150 })        // curved
   *   .to('C', { bend: 'left' })             // TikZ bend left (= 30°)
   *   .to('D')                               // straight, like `--`
   * ```
   *
   * `pos` labels after a curved `to` ride the Bézier by arc length.
   */
  to(p: PenPoint, options?: ToOptions): this
  to(x: number, y: number, options?: ToOptions): this
  to(a: PenPoint | number, b?: number | ToOptions, c?: ToOptions): this {
    const options = typeof b === 'object' ? b : c
    const end = typeof b === 'number' ? b : undefined
    // Plain `to` (no out/in/bend) is a straight segment — TikZ's `--`.
    if (!options || !hasRouting(options)) return this.lineTo(a as number, end as number)
    return this.curve('to', this.place(a, end), (from, to) => {
      const { frame } = this
      const [p, q] = [this.px(from), this.px(to)]
      const out = options.out === undefined ? undefined : frame.angle(options.out)
      const back = options.in === undefined ? undefined : frame.angle(options.in)
      const asked = options.bend ?? 0
      const bend = frame.bend(asked === 'left' ? 30 : asked === 'right' ? -30 : asked)
      const start = from.node?.anchor(out ?? p.angleTo(q) - bend) ?? p
      const end = to.node?.anchor(back ?? q.angleTo(p) + bend) ?? q
      return [start, ...bezierControlPoints(start, end, { ...options, out, in: back, bend }), end]
    })
  }

  /** Horizontal segment to x (TikZ `… -| (x,y)` horizontal leg). */
  horizontalTo(x: number): this {
    return this.lineTo(x, this.requirePen('horizontalTo').y)
  }

  /** Vertical segment to y. */
  verticalTo(y: number): this {
    return this.lineTo(this.requirePen('verticalTo').x, y)
  }

  /** Relative segment (TikZ `++`). */
  lineBy(dx: number, dy: number): this {
    const p = this.requirePen('lineBy')
    return this.lineTo(p.x + dx, p.y + dy)
  }

  /**
   * Corner operation, horizontal leg then vertical leg (TikZ `-|`).
   * A `pos` label after it rides the whole two-segment operation by
   * arc length — `pos: 0.5` on a square corner lands on the elbow.
   */
  hvTo(p: PenPoint): this
  hvTo(x: number, y: number): this
  hvTo(a: PenPoint | number, b?: number): this {
    return this.line('hvTo', this.place(a, b), (p, to) => p.hvTo(to))
  }

  /** Corner operation, vertical leg then horizontal leg (TikZ `|-`). */
  vhTo(p: PenPoint): this
  vhTo(x: number, y: number): this
  vhTo(a: PenPoint | number, b?: number): this {
    return this.line('vhTo', this.place(a, b), (p, to) => p.vhTo(to))
  }

  /**
   * Cubic Bézier segment (TikZ `.. controls (c1) and (c2) ..`). A
   * relative `cp1` is a step from the pen, a relative `cp2` one from
   * `end`, as in TikZ. `pos` labels ride the curve by arc length.
   */
  curveTo(cp1: PenPoint, cp2: PenPoint, end: PenPoint): this {
    const to = this.place(end)
    return this.controlled('curveTo', to, [this.pt(cp1), this.pt(cp2, undefined, to.at)])
  }

  /**
   * Smooth cubic continuation — the first control point mirrors the
   * previous curve's second control point across the pen position. A
   * relative `cp2` is a step from `end`.
   */
  smoothCurveTo(cp2: PenPoint, end: PenPoint): this {
    const at = this.requirePen('smoothCurveTo')
    const to = this.place(end)
    const before = this.drawn?.segments[this.drawn.segments.length - 1]
    const mirrored = before?.type === 'C' ? this.frame.unmap(before.points[1]!).toward(at, 2) : at
    return this.controlled('smoothCurveTo', to, [mirrored, this.pt(cp2, undefined, to.at)])
  }

  /** Quadratic Bézier segment. */
  quadraticTo(cp: PenPoint, end: PenPoint): this {
    return this.controlled('quadraticTo', this.place(end), [this.pt(cp)])
  }

  /**
   * SVG-style endpoint arc: ellipse radii `rx`/`ry`, x-axis `rotation`
   * (degrees), `largeArc`/`sweep` flags, to `end`. (TikZ's center-based
   * `arc(start:end:r)` is the `arc()` shape, not this verb.)
   */
  arcTo(
    rx: number,
    ry: number,
    rotation: number,
    largeArc: boolean,
    sweep: boolean,
    end: PenPoint
  ): this {
    return this.line('arcTo', this.place(end), (p, to) => p.arcTo(rx, ry, rotation, largeArc, sweep, to))
  }

  /** Circular endpoint arc — {@link arcTo} with `rx = ry = radius`. */
  circularArcTo(radius: number, largeArc: boolean, sweep: boolean, end: PenPoint): this {
    return this.arcTo(radius, radius, 0, largeArc, sweep, end)
  }

  /** Smooth curve through an intermediate point (TikZ `..` looseness). */
  through(p: PenPoint, end: PenPoint): this {
    const mid = this.pt(p)
    return this.line('through', this.place(end), (b, to) => b.through(mid, to))
  }

  /** Bent curve — TikZ `bend left=<angle>` / `bend right=<angle>`. */
  bendTo(end: PenPoint, angle: number): this {
    return this.to(end, { bend: angle })
  }

  /**
   * TikZ `rectangle (corner)`: the axis-aligned rectangle with the pen
   * position and `corner` as opposite corners, as its own closed
   * subpath. The pen moves to `corner`, as in TikZ.
   */
  rectangle(corner: PenPoint): this
  rectangle(x: number, y: number): this
  rectangle(a: PenPoint | number, b?: number): this {
    const corner = this.pt(a, b)
    return this.figure('rectangle', (p) => p.rectangle(corner))
  }

  /**
   * TikZ `circle[radius]` / `circle (r)`: a circle centred on the pen
   * position, as its own subpath; the pen stays put. Radii are in
   * coordinate units.
   */
  circle(radius: number): this
  circle(options: PenCircleOptions): this
  circle(a: number | PenCircleOptions): this {
    return this.figure('circle', (p) => p.circle(a))
  }

  /** TikZ `ellipse[x radius, y radius]` / `ellipse (a and b)` — see {@link circle}. */
  ellipse(xRadius: number, yRadius: number): this {
    return this.circle({ xRadius, yRadius })
  }

  /**
   * TikZ `arc[start angle=…, end angle=…, radius=…]`: the arc of the
   * circle (or ellipse) on which the pen position sits at `start`,
   * swept to `end` (or by `delta`). Angles are frame angles — in a
   * `frame: 'math'` picture, counter-clockwise from east, as in TikZ.
   * The pen moves to the arc's end.
   */
  arc(options: PenArcOptions): this
  arc(start: number, end: number, radius: number): this
  arc(a: PenArcOptions | number, b?: number, c?: number): this {
    const options = typeof a === 'number' ? { start: a, end: b, radius: c } : a
    return this.line('arc', undefined, (p) => p.arc(options))
  }

  /**
   * TikZ `grid[step] (corner)`: grid lines at the multiples of `step`
   * inside the box between the pen position and `corner`, so they run
   * through the origin wherever the box starts. The pen moves to
   * `corner`.
   */
  grid(corner: PenPoint, options?: PenGridOptions): this
  grid(x: number, y: number, options?: PenGridOptions): this
  grid(a: PenPoint | number, b?: number | PenGridOptions, c?: PenGridOptions): this {
    const [y, options] = typeof b === 'number' ? [b, c] : [undefined, b ?? c]
    const corner = this.pt(a, y)
    return this.figure('grid', (p) => p.grid(corner, options))
  }

  /**
   * TikZ `parabola[bend=(b)] (end)`: a parabola from the pen position
   * to `end`. With no bend the vertex is the pen position; with one,
   * the curve passes through the vertex `bend` on its way. Exact —
   * each half is one quadratic Bézier.
   */
  parabola(end: PenPoint, options: { bend?: PenPoint } = {}): this {
    const bend = options.bend === undefined ? undefined : this.pt(options.bend)
    return this.line('parabola', this.place(end), (p, to) => p.parabola(to, { bend }))
  }

  /**
   * TikZ `sin (end)`: a quarter of a sine wave fitted between the pen,
   * where it is steepest, and `end`, where it is level. One cubic
   * Bézier, within 0.2% of the true curve.
   */
  sin(end: PenPoint): this {
    return this.line('sin', this.place(end), (p, to) => p.sin(to))
  }

  /** TikZ `cos (end)`: the same wave from its crest, level at the pen and steepest at `end`. */
  cos(end: PenPoint): this {
    return this.line('cos', this.place(end), (p, to) => p.cos(to))
  }

  /**
   * TikZ `node[…] (name) {text}` on a path: a real, named node placed
   * at the pen position — or on the operation just drawn, at `pos` —
   * taking the same options as `pic.node()`, plus `dx`/`dy`, a
   * screen-px move after placement (TikZ `above=2pt`). Give an `anchor`
   * to stand it beside the line: `anchor: 'south'` is TikZ's `above`.
   * The pen does not move; the node paints after the path, as in TikZ.
   */
  node(name: string, options: Record<string, unknown> & { pos?: PathPosition; dx?: number; dy?: number } = {}): this {
    if (!this.host?.node) {
      throw new JikzError('invalid-argument', 'pen.node(): needs a picture — create pens via pic.pen().')
    }
    const { pos, dx, dy, ...rest } = options
    if (pos !== undefined && !this.drawn) {
      throw new JikzError('invalid-argument', `pen.node(): 'pos' rides the segment just drawn — none yet.`)
    }
    let at = this.frame.point(this.requirePen('node'))
    if (pos !== undefined) at = ridePoint(this.drawn!, pos)
    // `dx`/`dy`: a screen-px move after placement (TikZ `xshift`, `above=2pt` on a path node).
    if (dx || dy) at = at.add(dx ?? 0, dy ?? 0)
    // The host maps `at` through the frame; hand it a frame coordinate.
    this.host.node(name, { ...rest, at: this.frame.unmap(at) })
    return this
  }

  /**
   * Close the subpath (TikZ `-- cycle`): a segment back to the last
   * moveTo (or the last `push()` point — a pushed run is its own
   * statement), which becomes the pen position (so a `pos` label
   * right after close() rides the closing segment). Where a node has
   * interrupted the piece it is a line like any other, to the border
   * of the node the piece began at.
   */
  close(): this {
    const from = this.requirePen('close')
    const start = this.start!
    if (this.broken) return from.equals(start.at) ? this : this.line('close', start, (p, to) => p.lineTo(to))
    if (this.joined) this.run.path = this.run.path.close()
    this.drawn = path().moveTo(this.frame.point(from)).lineTo(this.frame.point(start.at))
    this.pen = start
    this.joined = false
    return this
  }

  /**
   * Name the current pen position (TikZ `coordinate (A)` mid-path).
   * The name registers with the owning picture immediately, so later
   * statements can use it: `pic.edge('A', 'B')`, `pen.lineTo('A')`,
   * `pic.resolve('A')`. The pen does not move. Requires a pen created
   * via `pic.pen()`; throws on duplicate names.
   */
  coordinate(name: string): this {
    const at = this.requirePen('coordinate')
    if (!this.host) {
      throw new JikzError('invalid-argument', 
        'pen.coordinate(): needs a picture — create pens via pic.pen().'
      )
    }
    this.host.coordinate(name, at)
    return this
  }

  /**
   * Restyle mid-statement (TikZ `[...]` between coordinates):
   * subsequent segments compile to a NEW path item whose options
   * inherit the current run's and override with `options` (styles
   * merge; `mode` may switch too). The pen does not move, but the new
   * run is its own subpath — `close()` after `push()` cycles to the
   * push point.
   *
   * ```ts
   * pic.pen({ style: { stroke: '#64748b', dash: 'dashed' } })
   *   .moveTo(0, 0).lineTo(100, 0)           // dashed grey
   *   .push({ style: { stroke: '#dc2626', strokeWidth: 2 } })
   *   .lineTo(200, 0)                         // still dashed, now red & thicker
   * ```
   */
  push(options: PenOptions = {}): this {
    this.requirePen('push')
    const prev = this.run.options
    const merged: PenOptions = {
      ...prev,
      ...options,
      style: mergeStyleSpec(prev.style, options.style),
    }
    this.runs.push({ options: merged, path: path() })
    this.start = this.pen
    this.joined = this.broken = false
    this.drawn = undefined
    return this
  }

  /**
   * Hang a label on the statement (TikZ `node[...]`):
   *   - default: placed relative to the CURRENT pen position via
   *     placeText — `{ at: 'south east', distance: 4 }`;
   *   - with `pos`: rides the operation just drawn, that far along it
   *     — `{ pos: 0.5 }` beside its middle, on the left of the way the
   *     pen went (TikZ `node[midway, auto]`), `swap: true` on the right.
   *     Works on lines, corners (hvTo/vhTo), curves, arcs, and the
   *     closing segment.
   * The pen does not move.
   */
  label(text: string, spec: Omit<Label, 'text'> = {}): this {
    const pen = this.requirePen('label')
    const raw: Label = { text, ...spec, ...(spec.at === undefined ? {} : { at: this.frame.anchor(spec.at) }) }
    const label = this.host?.labelStyle?.(raw) ?? {
      ...toLabel(raw),
      style: { fontSize: DEFAULT_LABEL_FONT_SIZE, ...raw.style },
    }
    const math = this.host?.mathRenderer
    let at: Point
    let rotate: number | undefined
    if (label.pos !== undefined) {
      if (!this.drawn) {
        throw new JikzError('invalid-argument', 
          `pen.label(): 'pos' rides the segment just drawn — none yet ` +
            `(needs a lineTo/close before it).`
        )
      }
      ;({ at, rotate } = rideLabel(this.drawn, label, math))
    } else {
      const { at: side, distance, style } = label
      const { fontSize, fontFamily } = style ?? {}
      at = placeText(this.frame.point(pen), label.text, { at: side, distance, fontSize, fontFamily }, math)
    }
    this.texts.push({
      at,
      text: label.text,
      options: { style: label.style, ...(rotate === undefined ? {} : { rotate }) },
    })
    return this
  }

  /**
   * Expand into picture items: one bare path per styling run (runs
   * without any drawing segments — a lone moveTo, an untouched push —
   * emit nothing) plus the label text items. Called by Picture at
   * render and bounds time — labels paint right after their paths.
   * @internal
   */
  items(): PictureItem[] {
    const items: PictureItem[] = []
    const runs = this.runs.filter((run) => !run.path.isEmpty)
    for (const run of runs) {
      const { mode = 'draw', shortenStart = 0, shortenEnd = 0, ...options } = run.options
      // `shorten <` applies to the statement's first run, `shorten >` to its last.
      const start = run === runs[0] ? shortenStart : 0
      const end = run === runs[runs.length - 1] ? shortenEnd : 0
      items.push({ kind: 'bare', obj: shortenPath(run.path, start, end), mode, options })
    }
    for (const t of this.texts) {
      items.push({ kind: 'text', at: t.at, text: t.text, options: t.options })
    }
    return items
  }

  /**
   * What the statement has drawn so far as one path, in the picture's
   * coordinates: to decorate, offset or clip to what a pen drew. With
   * `mode: 'path'` the pen itself paints nothing.
   *
   * ```ts
   * const wire = pic.pen({ mode: 'path' }).moveTo('A').hvTo('B')
   * pic.draw(snakePath(wire.toPath()))
   * ```
   */
  toPath(): Path {
    return this.frame.unmapPath(new Path(this.runs.flatMap((run) => run.path.segments)))
  }

  private get run(): PenRun {
    return this.runs[this.runs.length - 1]!
  }

  /** An operation to `to` — or wherever it ends — cut where it leaves and enters a node. */
  private line(verb: string, to: Place | undefined, draw: (p: Path, to: Point) => Path): this {
    const from = this.requirePen(verb)
    const op = draw(path().moveTo(from), to?.at ?? from)
    let drawn = this.frame.path(op)
    if (this.pen!.node) drawn = leaving(drawn, this.pen!.node)
    if (to?.node) drawn = leaving(drawn.reverse(), to.node).reverse()
    return this.add(drawn, to ?? { at: op.currentPoint })
  }

  /** A curve given by the points of one Bézier in screen px, its ends on the borders. */
  private curve(verb: string, to: Place, points: (from: Place, to: Place) => Point[]): this {
    this.requirePen(verb)
    const [start, ...rest] = points(this.pen!, to)
    const curve: PathSegment = { type: rest.length === 3 ? 'C' : 'Q', points: rest }
    return this.add(new Path([{ type: 'M', points: [start!] }, curve]), to)
  }

  /** A curve with given control points: it meets a node where the nearer one is seen from its middle. */
  private controlled(verb: string, to: Place, controls: Point[]): this {
    const through = controls.map((p) => this.frame.point(p))
    const end = (p: Place, toward: Point) => p.node?.anchor(p.node.center.angleTo(toward)) ?? this.px(p)
    return this.curve(verb, to, (from) => [
      end(from, through[0]!),
      ...through,
      end(to, through[through.length - 1]!),
    ])
  }

  /** A figure of its own round or from the pen, which goes where the path's own pen does. */
  private figure(verb: string, draw: (p: Path) => Path): this {
    const op = draw(path().moveTo(this.requirePen(verb)))
    this.joined = false
    this.add(this.frame.path(op), { at: op.currentPoint })
    this.start = this.pen
    this.joined = this.broken = false
    return this
  }

  /** Add an operation, in screen px, that leaves the pen at `to`. */
  private add(drawn: Path, to: Place): this {
    const { run } = this
    // A node stands in the way of one line.
    const cut = this.pen?.node !== undefined
    run.path = new Path([...run.path.segments, ...drawn.segments.slice(this.joined && !cut ? 1 : 0)])
    this.broken ||= cut || to.node !== undefined
    this.joined = to.node === undefined
    this.pen = to
    this.drawn = drawn
    return this
  }

  private requirePen(verb: string): Point {
    if (!this.pen) {
      throw new JikzError('no-pen-position', `pen.${verb}(): no pen position yet — start with moveTo.`)
    }
    return this.pen.at
  }

  /** The frame this pen's coordinates are written in. */
  private get frame(): Frame {
    return this.host?.frame ?? Frame.SCREEN
  }

  /** Where a place is on screen. */
  private px(p: Place): Point {
    return this.frame.point(p.at)
  }

  /** An argument as a place the pen can stand at: a bare name keeps hold of its node. */
  private place(a: PenPoint | number, b?: number): Place {
    const at = this.pt(a, b)
    const end = typeof a === 'string' ? this.host?.resolveEndpoint?.(a) : undefined
    return end && 'anchor' in end ? { at, node: end } : { at }
  }

  /** Resolve a point argument: literal PointLike, x/y pair, name, or a step from the pen or from `origin`. */
  private pt(a: PenPoint | number, b?: number, origin?: Point): Point {
    if (typeof a === 'string') {
      if (!this.host) {
        throw new JikzError('invalid-argument', 
          `pen: string coordinates ('${a}') need a picture — create pens via pic.pen().`
        )
      }
      return this.host.resolve(a)
    }
    if (isRelative(a)) {
      return (origin ?? this.requirePen('relative coordinate')).add(a.dx, a.dy)
    }
    return typeof a === 'number' ? point(a, b ?? 0) : point(a.x, a.y)
  }
}

/**
 * Inherit a run's style under its overrides. The result stays a RAW
 * {@link StyleSpec} (array form = TikZ option list, later wins) so the
 * path-mode baseline in mergePathMode still applies underneath —
 * unlike mergeStyles, which bakes in DEFAULT_STYLE.
 */
function mergeStyleSpec(
  base: StyleSpec | undefined,
  over: StyleSpec | undefined
): StyleSpec | undefined {
  if (!base) return over
  if (!over) return base
  return [
    ...(Array.isArray(base) ? base : [base]),
    ...(Array.isArray(over) ? over : [over]),
  ]
}
