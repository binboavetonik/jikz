import { Point, point } from '../../../core/Point'
import type { PointLike } from '../../../core/types'
import { PortedShape, intrinsicSize, type SymbolStandard } from '../../../geometry/PortedShape'
import { sign } from '../../../geometry/signs'
import type { SymbolOptions } from '../ports'

/** Op-amp symbol options. */
export type OpAmpOptions = SymbolOptions

/** Intrinsic symbol width when no width is given. */
export const OPAMP_DEFAULT_WIDTH = 60
/** Intrinsic symbol height when no height is given. */
export const OPAMP_DEFAULT_HEIGHT = 50

/** The body occupies this fraction of the width. */
const BODY_FRACTION = 2 / 3
/** Input pin offset from the center line, as a fraction of height. */
const PIN_OFFSET_FRACTION = 0.32
/** The signs in the body: how high, and how far their middle is from its edge, px. */
const SIGN = 5
const SIGN_INSET = 6

/**
 * Operational amplifier. ANSI: a triangle pointing east with two input
 * pins on the flat (west) side and the output at the east apex. IEC: a
 * box with ▷∞ in it and the same pins. The signs stay upright when the
 * symbol is rotated.
 *
 * Ports: `in-` / `-` (upper input), `in+` / `+` (lower input),
 * `out` (east apex lead tip). Input leads run from the west box edge
 * to the body; the output lead runs from the body to the east edge.
 * This is the multi-port validation of the PortedShape port table:
 * non-compass names on the border, typo'd names throw AnchorError.
 */
export class OpAmp extends PortedShape {
  readonly kind = 'op amp' as const

  constructor(
    center: PointLike,
    width: number,
    height: number,
    readonly standard: SymbolStandard = 'ansi'
  ) {
    super(center, width, height)
  }

  private get pinOffset(): number {
    return this.height * PIN_OFFSET_FRACTION
  }

  /** West edge of the body (flat side x). */
  private get bodyWestX(): number {
    return this.center.x - (this.width * BODY_FRACTION) / 2
  }

  protected portTable(): Record<string, Point> {
    const westX = this.center.x - this.width / 2
    const eastX = this.center.x + this.width / 2
    const cy = this.center.y
    const minus = point(westX, cy - this.pinOffset)
    const plus = point(westX, cy + this.pinOffset)
    const out = point(eastX, cy)
    return {
      'in-': minus,
      '-': minus,
      'in+': plus,
      '+': plus,
      out,
    }
  }

  /** Inverting input (−) lead tip — typed form of `anchor('-')`. */
  get minus(): Point {
    return this.anchor('-')
  }

  /** Non-inverting input (+) lead tip — typed form of `anchor('+')`. */
  get plus(): Point {
    return this.anchor('+')
  }

  /** Output lead tip — typed form of `anchor('out')`. */
  get out(): Point {
    return this.anchor('out')
  }

  toSVGPath(turned?: number): string {
    const cx = this.center.x
    const cy = this.center.y
    const westX = cx - this.width / 2
    const eastX = cx + this.width / 2
    const x1 = this.bodyWestX
    const x2 = cx + (this.width * BODY_FRACTION) / 2
    const halfBody = this.height / 2
    const top = cy - halfBody
    const bottom = cy + halfBody
    const pinUp = cy - this.pinOffset
    const pinDown = cy + this.pinOffset

    const iec = this.standard === 'iec'
    const body = iec
      ? `M ${x1} ${top} L ${x2} ${top} L ${x2} ${bottom} L ${x1} ${bottom} Z`
      : `M ${x1} ${top} L ${x1} ${bottom} L ${x2} ${cy} Z`

    return [
      // input leads
      `M ${westX} ${pinUp} L ${x1} ${pinUp}`,
      `M ${westX} ${pinDown} L ${x1} ${pinDown}`,
      body,
      // output lead
      `M ${x2} ${cy} L ${eastX} ${cy}`,
      sign('-', x1 + SIGN_INSET, pinUp, SIGN, turned),
      sign('+', x1 + SIGN_INSET, pinDown, SIGN, turned),
      ...(iec ? [sign('+', x2 - SIGN_INSET, cy, SIGN, turned), this.gain(top)] : []),
    ].join(' ')
  }

  /** IEC's ▷∞: an amplifier of any gain. */
  private gain(top: number): string {
    const { x } = this.center
    const y = top + this.height * 0.18
    return `M ${x - 4} ${y - 4} L ${x - 4} ${y + 4} L ${x + 3} ${y} Z ${sign('∞', x + 11, y, SIGN)}`
  }

  protected recreate(center: PointLike, width: number, height: number): OpAmp {
    return new OpAmp(center, width, height, this.standard)
  }
}

/** Create an op-amp symbol (intrinsic 60×50 default). */
export function opAmp(options: OpAmpOptions = {}): OpAmp {
  const { width, height } = intrinsicSize(
    options,
    OPAMP_DEFAULT_WIDTH,
    OPAMP_DEFAULT_HEIGHT
  )
  return new OpAmp(options.center ?? { x: 0, y: 0 }, width, height, options.standard)
}
