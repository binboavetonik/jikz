import type { PointLike } from '../../../core/types'
import { intrinsicSize, type SymbolStandard } from '../../../geometry/PortedShape'
import { sign } from '../../../geometry/signs'
import { TwoTerminalSymbol, type SymbolOptions } from '../ports'

/** An ordinary capacitor, or one with a + and a − side (electrolytic). */
export type CapacitorVariant = 'normal' | 'polarized'

/** Capacitor symbol options. */
export interface CapacitorOptions extends SymbolOptions {
  /** Default: 'normal'. */
  variant?: CapacitorVariant
}

/** Intrinsic symbol width (including lead stubs) when no width is given. */
export const CAPACITOR_DEFAULT_WIDTH = 60
/** Intrinsic symbol height when no height is given. */
export const CAPACITOR_DEFAULT_HEIGHT = 20

/** Gap between the plates, px. */
const PLATE_GAP = 6
/** How far the ends of a curved plate bend away from the other, px. */
const PLATE_BEND = 3.5

/**
 * Two-terminal capacitor: leads + two parallel plates. Ports: `in`
 * (west lead tip), `out` (east lead tip). The `polarized` variant has its
 * positive side at `in`: in ANSI the plate at `out` is curved, in IEC
 * there is a + beside the plate at `in`.
 */
export class Capacitor extends TwoTerminalSymbol {
  readonly type = 'capacitor' as const
  readonly variant: CapacitorVariant

  constructor(
    center: PointLike,
    width: number,
    height: number,
    variant: CapacitorVariant = 'normal',
    readonly standard: SymbolStandard = 'ansi'
  ) {
    super(center, width, height)
    this.variant = variant
  }

  toSVGPath(turned?: number): string {
    const cx = this.center.x
    const cy = this.center.y
    const westX = cx - this.width / 2
    const eastX = cx + this.width / 2
    const x1 = cx - PLATE_GAP / 2
    const x2 = cx + PLATE_GAP / 2
    const halfPlate = (this.height * 0.9) / 2
    const top = cy - halfPlate
    const bottom = cy + halfPlate

    const parts = [`M ${westX} ${cy} L ${x1} ${cy}`, `M ${x1} ${top} L ${x1} ${bottom}`]

    const polarized = this.variant === 'polarized'
    if (polarized && this.standard === 'ansi') {
      // Nearest to the other plate where the lead meets it.
      const r = (halfPlate ** 2 + PLATE_BEND ** 2) / (2 * PLATE_BEND)
      parts.push(`M ${x2 + PLATE_BEND} ${top} A ${r} ${r} 0 0 0 ${x2 + PLATE_BEND} ${bottom}`)
    } else {
      parts.push(`M ${x2} ${top} L ${x2} ${bottom}`)
      if (polarized) parts.push(sign('+', x1 - 6, cy - halfPlate * 0.65, 5, turned))
    }

    parts.push(`M ${x2} ${cy} L ${eastX} ${cy}`)
    return parts.join(' ')
  }

  protected recreate(
    center: PointLike,
    width: number,
    height: number
  ): Capacitor {
    return new Capacitor(center, width, height, this.variant, this.standard)
  }
}

/** Create a capacitor symbol (intrinsic 60×20 default). */
export function capacitor(options: CapacitorOptions = {}): Capacitor {
  const { width, height } = intrinsicSize(
    options,
    CAPACITOR_DEFAULT_WIDTH,
    CAPACITOR_DEFAULT_HEIGHT
  )
  return new Capacitor(
    options.center ?? { x: 0, y: 0 },
    width,
    height,
    options.variant,
    options.standard
  )
}
