/**
 * Typed node-option builders — the code-first API for logic gates,
 * mirroring `circuit` in ext/circuits. Each returns ordinary
 * {@link NodeOptions} carrying the gate's shape kind, so they need no
 * shape set; string specs (`node({ shape: 'and' })` against a picture
 * holding {@link gateShapes}) remain the data-driven route.
 */
import type { NodeOptions } from '../../node/Node'
import { gateShapes, iecGateShapes } from './shapes'
import type { GateKind, LogicGateOptions, UnaryGateOptions } from './gate'
import type { ShapeOptions } from '../../geometry/Shape'

/** NodeOptions minus the fields a builder fills in for you. */
type BaseOptions = Omit<NodeOptions, 'shape' | 'shapeOptions'>

/** What the builders of one-input gates take: node options plus the gate's own. */
export type UnaryGateNodeOptions = BaseOptions & Omit<UnaryGateOptions, keyof ShapeOptions>

/** What the other gate builders take: that, and how many `inputs`. */
export type GateNodeOptions = BaseOptions & Omit<LogicGateOptions, keyof ShapeOptions>

const builders = (shapes: typeof gateShapes) => {
  const build = (kind: GateKind, { standard, inputs, inverted, ...base }: GateNodeOptions): NodeOptions => {
    const own: LogicGateOptions = {
      ...(standard && { standard }),
      ...(inputs !== undefined && { inputs }),
      ...(inverted && { inverted }),
    }
    const shape = shapes[kind]
    return Object.keys(own).length > 0 ? { ...base, shape, shapeOptions: own } : { ...base, shape }
  }

  return {
    /** AND gate. */
    and(options: GateNodeOptions = {}): NodeOptions {
      return build('and', options)
    },
    /** NAND gate (negated AND). */
    nand(options: GateNodeOptions = {}): NodeOptions {
      return build('nand', options)
    },
    /** OR gate. */
    or(options: GateNodeOptions = {}): NodeOptions {
      return build('or', options)
    },
    /** NOR gate (negated OR). */
    nor(options: GateNodeOptions = {}): NodeOptions {
      return build('nor', options)
    },
    /** XOR gate. */
    xor(options: GateNodeOptions = {}): NodeOptions {
      return build('xor', options)
    },
    /** XNOR gate (negated XOR). */
    xnor(options: GateNodeOptions = {}): NodeOptions {
      return build('xnor', options)
    },
    /** NOT gate (inverter). */
    not(options: UnaryGateNodeOptions = {}): NodeOptions {
      return build('not', options)
    },
    /** Buffer gate. */
    buffer(options: UnaryGateNodeOptions = {}): NodeOptions {
      return build('buffer', options)
    },
  } as const
}

/** Typed node-option builders, one per gate, drawn as ANSI/IEEE does. */
export const gates = builders(gateShapes)

/** The type of {@link gates} and {@link iecGates} — the typed builder namespace. */
export type GateBuilder = typeof gates

/** {@link gates} with the boxes of IEC 60617. */
export const iecGates: GateBuilder = builders(iecGateShapes)
