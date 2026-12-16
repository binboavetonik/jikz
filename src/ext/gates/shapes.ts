/** The logic gates as shape sets, one per standard. */
import { freeze } from '../../core/freeze'
import { defineShape, type ShapeSet } from '../../geometry/ShapeKind'
import type { SymbolStandard } from '../../geometry/PortedShape'
import { gate, type LogicGateOptions, type UnaryGateOptions } from './gate'

/** Gates have intrinsic sizes; text never stretches them. */
const NO_AUTO = { textAutoSize: false }

const shapes = (standard: SymbolStandard) =>
  ({
    and: defineShape('and', (o: LogicGateOptions) => gate('and', { standard, ...o }), NO_AUTO),
    nand: defineShape('nand', (o: LogicGateOptions) => gate('nand', { standard, ...o }), NO_AUTO),
    or: defineShape('or', (o: LogicGateOptions) => gate('or', { standard, ...o }), NO_AUTO),
    nor: defineShape('nor', (o: LogicGateOptions) => gate('nor', { standard, ...o }), NO_AUTO),
    xor: defineShape('xor', (o: LogicGateOptions) => gate('xor', { standard, ...o }), NO_AUTO),
    xnor: defineShape('xnor', (o: LogicGateOptions) => gate('xnor', { standard, ...o }), NO_AUTO),
    not: defineShape('not', (o: UnaryGateOptions) => gate('not', { standard, ...o }), NO_AUTO),
    buffer: defineShape('buffer', (o: UnaryGateOptions) => gate('buffer', { standard, ...o }), NO_AUTO),
  }) as const satisfies ShapeSet

/**
 * The gates with their ANSI/IEEE shapes — jikz's
 * `\usetikzlibrary{shapes.gates.logic.US}`. Hand the set to a picture
 * (alone or merged with others) and the names below resolve, with
 * `shapeOptions` typed per gate:
 *
 * ```ts
 * const pic = picture({ shapes: { ...basicShapes, ...gateShapes } })
 * pic.node('A', { shape: 'and', shapeOptions: { inputs: 3 } })
 * pic.node('B', { shape: 'not' })
 * ```
 *
 * Every gate opts out of text auto-sizing: they have intrinsic sizes
 * and never stretch to fit text. {@link iecGateShapes} has the same names
 * and ports.
 */
export const gateShapes = /* @__PURE__ */ freeze(shapes('ansi'))

/**
 * The same gates as the boxes of IEC 60617, with the sign at the top —
 * TikZ's `shapes.gates.logic.IEC`. The names and the ports are those of
 * {@link gateShapes}, so a picture changes its standard by changing its
 * set. The middle of the box is free for a text.
 */
export const iecGateShapes: typeof gateShapes = /* @__PURE__ */ freeze(shapes('iec'))

/** Shape names in {@link gateShapes} and {@link iecGateShapes}. */
export type GateShapeName = keyof typeof gateShapes
