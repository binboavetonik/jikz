/**
 * Shapes that answer to named ports — the base the circuit and logic-gate
 * extensions are built on, and the seam any domain shape library can use.
 */
import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import { anchorOnRect, AnchorError, type AnchorSpec } from '../core/Anchor'
import { rectPath } from '../path/Path'
import { pathFromSVG } from '../path/svgPath'
import { beyondOutline } from './beyond'
import type { Shape, ShapeOptions, Size } from './Shape'

/** Which standard a symbol is drawn to: ANSI/IEEE, as in the US, or IEC. */
export type SymbolStandard = 'ansi' | 'iec'

/**
 * A shape with named ports.
 *
 * A ported shape is a box (INCLUDING any lead stubs) with:
 *   - a drawing ({@link Shape.toSVGPath}): leads + body, subclass-provided
 *   - a port table: named connection points ({@link PortedShape.portTable})
 *
 * Anchor resolution follows the strict custom-name pattern (see
 * AnchorError): known port names are answered from the port table FIRST;
 * everything else — cardinals, aliases, numeric angles — delegates to
 * {@link anchorOnRect} on the symbol's box, so unknown names (typo'd
 * ports) throw AnchorError instead of silently resolving.
 *
 * Orientation is the library's standard `rotate` mechanism: shapes are
 * drawn horizontally and rotated via `node({ rotate })` / Rotated —
 * ports rotate with the shape, numeric anchors stay screen-absolute.
 *
 * NOTE the typed port accessors a subclass adds (`r1.out`, `g.in1`) read
 * the UNROTATED instance. `node({ shape: r1, rotate: 90 })` rotates a
 * copy, so the instance keeps reporting its pre-rotation points; go
 * through the picture (`pic.resolve('R1.out')`, or a `"R1.out"` edge
 * endpoint) when the node is rotated.
 */
export abstract class PortedShape implements Shape {
  abstract readonly type: string
  readonly center: Point
  readonly width: number
  readonly height: number

  constructor(center: PointLike, width: number, height: number) {
    this.center = point(center.x, center.y)
    this.width = width
    this.height = height
  }

  /**
   * Port name → absolute point. Matched case-insensitively against
   * trimmed anchor specs. Ports usually coincide with box-edge
   * midpoints (where leads exit), but multi-port symbols (op-amp,
   * transistor) place them anywhere on the border.
   */
  protected abstract portTable(): Record<string, Point>

  /** Leads + body outline, subclass-provided. */
  abstract toSVGPath(turned?: number): string

  /** All port names this symbol answers to (for docs/diagnostics). */
  get portNames(): readonly string[] {
    return Object.keys(this.portTable())
  }

  anchor(spec: AnchorSpec): Point {
    if (typeof spec === 'string') {
      const name = spec.toLowerCase().trim()
      const port = Object.entries(this.portTable()).find(([known]) => known.toLowerCase() === name)
      if (port) return port[1]
    }
    try {
      return anchorOnRect(this.center, this.width, this.height, spec)
    } catch (e) {
      // A typo'd port lands here. Say what this shape DOES answer to —
      // the generic message can only list cardinals.
      if (e instanceof AnchorError) throw new AnchorError(spec, this.portNames)
      throw e
    }
  }

  /** An anchor `sep` px off the box: what is drawn is open, and edges stop at the box. */
  anchorBeyond(spec: AnchorSpec, sep: number): Point {
    const [x, y] = this.box
    return beyondOutline(this, rectPath(x, y, this.width, this.height), spec, sep)
  }

  /** The box the anchors are on. */
  private get box(): [number, number, number, number] {
    const { center: c, width, height } = this
    return [c.x - width / 2, c.y - height / 2, c.x + width / 2, c.y + height / 2]
  }

  /** The box, and what is drawn outside it: the arrows of an LED, a switch that is open. */
  get bounds(): [number, number, number, number] {
    const [x0, y0, x1, y1] = this.box
    const [a, b, c, d] = pathFromSVG(this.toSVGPath()).bounds
    return [Math.min(x0, a), Math.min(y0, b), Math.max(x1, c), Math.max(y1, d)]
  }

  boundaryPoint(angle: number): Point {
    return anchorOnRect(this.center, this.width, this.height, angle)
  }

  contains(p: PointLike): boolean {
    const [minX, minY, maxX, maxY] = this.box
    return p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY
  }

  moveTo(center: PointLike): PortedShape {
    return this.recreate(center, this.width, this.height)
  }

  resize(width: number, height: number): PortedShape {
    return this.recreate(this.center, width, height)
  }

  /**
   * Create a copy with new center/dimensions, preserving every
   * shape-specific option (variant, gate kind, …).
   */
  protected abstract recreate(
    center: PointLike,
    width: number,
    height: number
  ): PortedShape
}

/**
 * The size of a domain shape: what was asked for, else its own (a
 * readable resistor is 60×20, a logic gate 70×50).
 */
export function intrinsicSize(o: ShapeOptions, defaultWidth: number, defaultHeight: number): Size {
  return { width: o.width ?? defaultWidth, height: o.height ?? defaultHeight }
}
