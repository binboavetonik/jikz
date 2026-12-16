/**
 * Circuit-specific port vocabulary and the two-terminal base. The shared
 * machinery — the ported-shape base and intrinsic sizing — lives in
 * `geometry/PortedShape`, since logic gates use it too.
 */
import { Point, point } from '../../core/Point'
import type { PointLike } from '../../core/types'
import { PortedShape, type SymbolStandard } from '../../geometry/PortedShape'
import type { ShapeOptions } from '../../geometry/Shape'

/** What every symbol takes that the two standards draw differently. */
export interface SymbolOptions extends ShapeOptions {
  /**
   * ANSI/IEEE or IEC drawing. Default `'ansi'`, and `'iec'` for a symbol
   * from `iecCircuitShapes` or `iecCircuit`.
   */
  standard?: SymbolStandard
}

/**
 * Standard two-terminal port table: `in` at the west box edge, `out` at
 * the east edge (where the leads exit). Cardinals like 'west'/'east'
 * resolve to the same points via anchorOnRect — the table only needs
 * the semantic names.
 */
export function twoTerminalPorts(
  center: PointLike,
  width: number
): Record<string, Point> {
  return {
    in: point(center.x - width / 2, center.y),
    out: point(center.x + width / 2, center.y),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Port names — what `portNames` of a symbol lists, as types. Annotate
// your own constants with them so typo'd ports are compile errors:
//   const p: OpAmpPort = 'out'
//   wire(pic, [`U1.${p}`])
// ─────────────────────────────────────────────────────────────────────────────

/** Port names of two-terminal symbols (resistor, capacitor, …). */
export type TwoTerminalPort = 'in' | 'out'

/** Port names of the voltage source: `-` is `in`, and `+` is `out`. */
export type VoltageSourcePort = TwoTerminalPort | '-' | '+'

/** Port names of the op-amp (`in-`/`-` are aliases, as are `in+`/`+`). */
export type OpAmpPort = 'in-' | '-' | 'in+' | '+' | 'out'

/** Port names of the ground symbol. */
export type GroundPort = 'in'

/** Every circuit port name (ground's `'in'` is the two-terminal one). */
export type CircuitPort = TwoTerminalPort | VoltageSourcePort | OpAmpPort | GroundPort

/**
 * Base class for two-terminal symbols (resistor, capacitor, inductor,
 * diode, switch, sources): wires the standard `in`/`out` port table
 * and adds TYPED port accessors, so code-first users can write
 * `r1.out` (a Point — compile-time checked) instead of the string
 * spec `'R1.out'` (runtime-resolved). Both reference the same lead
 * tips; mix freely.
 */
export abstract class TwoTerminalSymbol extends PortedShape {
  protected portTable(): Record<string, Point> {
    return twoTerminalPorts(this.center, this.width)
  }

  /** West lead tip — typed form of `anchor('in')`. */
  get in(): Point {
    return this.anchor('in')
  }

  /** East lead tip — typed form of `anchor('out')`. */
  get out(): Point {
    return this.anchor('out')
  }
}
