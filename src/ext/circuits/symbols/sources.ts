import { type Point, point } from '../../../core/Point'
import type { PointLike } from '../../../core/types'
import { circle } from '../../../geometry/Circle'
import { intrinsicSize, type SymbolStandard } from '../../../geometry/PortedShape'
import { sign } from '../../../geometry/signs'
import { TwoTerminalSymbol, type SymbolOptions } from '../ports'

/** Voltage/current source symbol options. */
export type SourceOptions = SymbolOptions

/** Intrinsic symbol width when no width is given. */
export const SOURCE_DEFAULT_WIDTH = 60
/** Intrinsic symbol height when no height is given. */
export const SOURCE_DEFAULT_HEIGHT = 36

/** A circle in the branch, with its leads and what is drawn inside. */
export abstract class SourceSymbol extends TwoTerminalSymbol {
  constructor(
    center: PointLike,
    width: number,
    height: number,
    readonly standard: SymbolStandard = 'ansi'
  ) {
    super(center, width, height)
  }

  toSVGPath(turned?: number): string {
    const { x: cx, y: cy } = this.center
    const r = this.height / 2
    return [
      `M ${this.in.x} ${cy} L ${cx - r} ${cy}`,
      circle(this.center, r).toSVGPath(),
      `M ${cx + r} ${cy} L ${this.out.x} ${cy}`,
      this.inside(cx, cy, r, turned),
    ].join(' ')
  }

  protected abstract inside(cx: number, cy: number, r: number, turned?: number): string
}

/**
 * Independent voltage source, which drives current from `in` to `out`:
 * `-` is where `in` is, and `+` where `out` is. On a branch that goes up
 * the page, `rotate: -90` puts `+` at the top.
 *
 * ANSI: a circle with − and + in it, which stay upright when the symbol
 * is rotated. IEC: a circle with the line going through it, which has no
 * polarity of its own. Ports: `in` and `-` (west lead tip), `out` and
 * `+` (east lead tip).
 */
export class VoltageSource extends SourceSymbol {
  readonly kind = 'voltage source' as const

  protected portTable(): Record<string, Point> {
    const ports = super.portTable()
    return { ...ports, '-': ports.in!, '+': ports.out! }
  }

  /** The − lead tip, which is {@link in}. */
  get minus(): Point {
    return this.in
  }

  /** The + lead tip, which is {@link out}. */
  get plus(): Point {
    return this.out
  }

  protected inside(cx: number, cy: number, r: number, turned?: number): string {
    if (this.standard === 'iec') return `M ${cx - r} ${cy} L ${cx + r} ${cy}`
    return `${sign('-', cx - r / 2, cy, r / 2, turned)} ${sign('+', cx + r / 2, cy, r / 2, turned)}`
  }

  protected recreate(center: PointLike, width: number, height: number): VoltageSource {
    return new VoltageSource(center, width, height, this.standard)
  }
}

/**
 * Independent current source. ANSI: a circle with an arrow in it from
 * `in` to `out`, the way the current goes. IEC: a circle with a line
 * across the branch, which has no direction of its own. Ports: `in`
 * (west lead tip), `out` (east lead tip).
 */
export class CurrentSource extends SourceSymbol {
  readonly kind = 'current source' as const

  protected inside(cx: number, cy: number, r: number): string {
    if (this.standard === 'iec') return `M ${cx} ${cy - r} L ${cx} ${cy + r}`
    const tip = cx + r * 0.55
    const back = tip - r * 0.4
    const half = r * 0.25
    return (
      `M ${cx - r * 0.55} ${cy} L ${tip} ${cy}` +
      ` M ${back} ${cy - half} L ${tip} ${cy} L ${back} ${cy + half}`
    )
  }

  protected recreate(center: PointLike, width: number, height: number): CurrentSource {
    return new CurrentSource(center, width, height, this.standard)
  }
}

/** Create a voltage source symbol (intrinsic 60×36 default). */
export function voltageSource(options: SourceOptions = {}): VoltageSource {
  const { width, height } = intrinsicSize(options, SOURCE_DEFAULT_WIDTH, SOURCE_DEFAULT_HEIGHT)
  return new VoltageSource(options.center ?? point(0, 0), width, height, options.standard)
}

/** Create a current source symbol (intrinsic 60×36 default). */
export function currentSource(options: SourceOptions = {}): CurrentSource {
  const { width, height } = intrinsicSize(options, SOURCE_DEFAULT_WIDTH, SOURCE_DEFAULT_HEIGHT)
  return new CurrentSource(options.center ?? point(0, 0), width, height, options.standard)
}
