/**
 * Logic gates — jikz's analogue of TikZ's `shapes.gates.logic.US` /
 * `.IEC`. Built on the public extension seams (shape sets, port
 * anchors, `node({ rotate })`).
 *
 * Usage:
 * ```ts
 * import { picture, point } from '@ozan.e/jikz'
 * import { gates } from '@ozan.e/jikz/gates'
 *
 * const pic = picture()
 *   .node('A', gates.and({ at: point(60, 40), inputs: 3 }))
 *   .node('N', gates.not({ at: point(180, 40) }))
 *   .node('B', gates.or({ at: point(300, 52.5) }))
 *   .edge('A.out', 'N.in')
 *   .edge('N.out', 'B.in1')
 * pic.toSVG({ width: 360, height: 100 })
 * ```
 *
 * The gates come with their ANSI/IEEE shapes ({@link gateShapes},
 * {@link gates}) and as the boxes of IEC 60617 ({@link iecGateShapes},
 * {@link iecGates}), under the same names and with the same ports.
 *
 * Ports: `in1`, `in2`, … and `out`; `in` and `out` for `not`/`buffer` —
 * and the factories hand back the matching class, so a one-input gate's
 * type has no `in1`. Negated gates draw a bubble, and so do the inputs
 * listed in `inverted`.
 */
import type { Point } from '../../core/Point'
import { assertType } from '../../node/Node'
import type { NaryGate, GateKind, UnaryGate } from './gate'
import type { GateShapeName } from './shapes'

export {
  LogicGate,
  UnaryGate,
  NaryGate,
  isUnaryGate,
  gate,
  andGate,
  nandGate,
  orGate,
  norGate,
  xorGate,
  xnorGate,
  notGate,
  bufferGate,
  GATE_DEFAULT_WIDTH,
  GATE_DEFAULT_HEIGHT,
} from './gate'
export type {
  GateKind,
  UnaryGateKind,
  NaryGateKind,
  UnaryGateOptions,
  LogicGateOptions,
} from './gate'
export type { SymbolStandard } from '../../geometry/PortedShape'
export { gateShapes, iecGateShapes } from './shapes'
export type { GateShapeName } from './shapes'
export { gates, iecGates } from './builders'
export type { GateBuilder, GateNodeOptions, UnaryGateNodeOptions } from './builders'

// ─────────────────────────────────────────────────────────────────────────────
// Port names as types, split the way the classes are. Annotate your own
// constants with them so typo'd ports are compile errors:
//   const p: NaryGatePort = 'in1'
//   pic.edge(`A.${p}`, 'N.in')
// A gate lists its own at runtime: `andGate({ inputs: 3 }).portNames`.
// ─────────────────────────────────────────────────────────────────────────────

/** Port names of one-input gates (`not`, `buffer`). */
export type UnaryGatePort = 'in' | 'out'

/** Port names of the other gates: `in1`, `in2`, …, `out`. */
export type NaryGatePort = `in${number}` | 'out'

/** Every gate port name. */
export type GatePort = UnaryGatePort | NaryGatePort

// Compile-time guards: a gate's TYPE exposes the ports it has, so
// reaching for the other class's port is an error at the call site
// rather than an AnchorError at render time.
assertType<UnaryGate extends { in: Point } ? true : false>()
assertType<UnaryGate extends { in1: Point } ? false : true>()
assertType<NaryGate extends { in1: Point; in2: Point } ? true : false>()
assertType<NaryGate extends { in: Point } ? false : true>()

// Compile-time guard: the set must cover every gate kind.
assertType<GateKind extends GateShapeName ? true : false>()
