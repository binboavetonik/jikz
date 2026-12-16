/**
 * Electrical circuit symbols — jikz's analogue of TikZ's
 * `\usetikzlibrary{circuits.ee}`.
 *
 * Built entirely on the library's public extension seams: shape kinds
 * ({@link defineShape}), the anchor system (port
 * interception + `anchorOn*` delegation), and standard node options
 * (`rotate`, `anchor`, `labels`).
 *
 * Usage:
 * ```ts
 * import { picture, point } from '@ozan.e/jikz'
 * import { circuitShapes, junctionDot, wire } from '@ozan.e/jikz/circuits'
 *
 * const pic = picture({ shapes: circuitShapes })
 *   .node('V1', { shape: 'voltage source', at: point(60, 100), rotate: -90 })
 *   .node('R1', { shape: 'resistor', at: point(140, 40) })
 *   .node('C1', { shape: 'capacitor', at: point(220, 100), rotate: 90 })
 * wire(pic, ['V1.out', point(60, 40), 'R1.in'])
 * wire(pic, ['R1.out', point(220, 40), 'C1.in'])
 * wire(pic, ['C1.out', point(220, 160), point(60, 160), 'V1.in'])
 * pic.fill(junctionDot(point(220, 40)))
 * pic.toSVG({ width: 300, height: 200 })
 * ```
 *
 * The symbols come as ANSI/IEEE draws them ({@link circuitShapes},
 * {@link circuit}) and as IEC 60617 does ({@link iecCircuitShapes},
 * {@link iecCircuit}), under the same names and with the same ports.
 *
 * Symbols have intrinsic default sizes (resistor: 60×20 including lead
 * stubs); pass width/height to scale. Ports are named anchors ('in',
 * 'out', '+', '-', …) sitting at lead tips on the bounding-box edges,
 * so edges between ports continue the wire seamlessly. Rotate symbols
 * with `node({ rotate })`; place them by terminal with
 * `node({ at, anchor: 'in' })`. All symbols opt out of text
 * auto-sizing — annotate with `labels`, never `text`.
 *
 * @module @ozan.e/jikz/circuits
 */
export { circuitShapes, iecCircuitShapes } from './shapes'
export type { CircuitShapeName } from './shapes'
export { TwoTerminalSymbol, twoTerminalPorts } from './ports'
export {
  TWO_TERMINAL_PORTS,
  VOLTAGE_SOURCE_PORTS,
  OPAMP_PORTS,
  GROUND_PORTS,
  CIRCUIT_PORTS,
} from './ports'
export type {
  SymbolOptions,
  TwoTerminalPort,
  VoltageSourcePort,
  OpAmpPort,
  GroundPort,
  CircuitPort,
} from './ports'
export { junctionDot, wire } from './wires'
export { circuit, iecCircuit } from './builders'
export type { CircuitBuilder, SymbolBuilderOptions } from './builders'

export {
  Resistor,
  resistor,
  RESISTOR_DEFAULT_WIDTH,
  RESISTOR_DEFAULT_HEIGHT,
} from './symbols/resistor'
export type { ResistorOptions } from './symbols/resistor'

export {
  Capacitor,
  capacitor,
  CAPACITOR_DEFAULT_WIDTH,
  CAPACITOR_DEFAULT_HEIGHT,
} from './symbols/capacitor'
export type { CapacitorOptions, CapacitorVariant } from './symbols/capacitor'

export {
  Inductor,
  inductor,
  INDUCTOR_DEFAULT_WIDTH,
  INDUCTOR_DEFAULT_HEIGHT,
} from './symbols/inductor'
export type { InductorOptions } from './symbols/inductor'

export { Diode, diode, DIODE_DEFAULT_WIDTH, DIODE_DEFAULT_HEIGHT } from './symbols/diode'
export type { DiodeOptions, DiodeVariant } from './symbols/diode'

export { Switch, createSwitch, SWITCH_DEFAULT_WIDTH, SWITCH_DEFAULT_HEIGHT } from './symbols/switch'
export type { SwitchOptions, SwitchVariant } from './symbols/switch'

export {
  VoltageSource,
  CurrentSource,
  voltageSource,
  currentSource,
  SOURCE_DEFAULT_WIDTH,
  SOURCE_DEFAULT_HEIGHT,
} from './symbols/sources'
export type { SourceOptions, SourceSymbol } from './symbols/sources'

export { Ground, ground, GROUND_DEFAULT_WIDTH, GROUND_DEFAULT_HEIGHT } from './symbols/ground'
export type { GroundOptions } from './symbols/ground'

export { OpAmp, opAmp, OPAMP_DEFAULT_WIDTH, OPAMP_DEFAULT_HEIGHT } from './symbols/opamp'
export type { OpAmpOptions } from './symbols/opamp'
