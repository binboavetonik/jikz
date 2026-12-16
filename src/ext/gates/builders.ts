/**
 * Typed node-option builders — the code-first API for logic gates,
 * mirroring `circuit` in ext/circuits. Each returns the options
 * of a node, carrying the gate's shape kind, so they need no
 * shape set; string specs (`node({ shape: 'and' })` against a picture
 * holding {@link gateShapes}) remain the data-driven route.
 */
import { freeze } from '../../core/freeze'
import type { BuilderOptions, BuiltNode } from '../../picture/Container'
import { gateShapes, iecGateShapes } from './shapes'
import type { GateKind, LogicGateOptions, UnaryGateOptions } from './gate'
import type { ShapeOptions } from '../../geometry/Shape'

/** What the builders of one-input gates take: node options plus the gate's own. */
export type UnaryGateNodeOptions = BuilderOptions & Omit<UnaryGateOptions, keyof ShapeOptions>

/** What the other gate builders take: that, and how many `inputs`. */
export type GateNodeOptions = BuilderOptions & Omit<LogicGateOptions, keyof ShapeOptions>

const builders = (shapes: typeof gateShapes) => {
  const build = (kind: GateKind, { standard, inputs, inverted, ...base }: GateNodeOptions): BuiltNode => {
    const own: LogicGateOptions = {
      ...(standard && { standard }),
      ...(inputs !== undefined && { inputs }),
      ...(inverted && { inverted }),
    }
    const node = { ...base, shape: shapes[kind], ...(Object.keys(own).length > 0 && { shapeOptions: own }) }
    return node
  }

  return {
    /** AND gate. */
    and(options: GateNodeOptions = {}): BuiltNode {
      return build('and', options)
    },
    /** NAND gate (negated AND). */
    nand(options: GateNodeOptions = {}): BuiltNode {
      return build('nand', options)
    },
    /** OR gate. */
    or(options: GateNodeOptions = {}): BuiltNode {
      return build('or', options)
    },
    /** NOR gate (negated OR). */
    nor(options: GateNodeOptions = {}): BuiltNode {
      return build('nor', options)
    },
    /** XOR gate. */
    xor(options: GateNodeOptions = {}): BuiltNode {
      return build('xor', options)
    },
    /** XNOR gate (negated XOR). */
    xnor(options: GateNodeOptions = {}): BuiltNode {
      return build('xnor', options)
    },
    /** NOT gate (inverter). */
    not(options: UnaryGateNodeOptions = {}): BuiltNode {
      return build('not', options)
    },
    /** Buffer gate. */
    buffer(options: UnaryGateNodeOptions = {}): BuiltNode {
      return build('buffer', options)
    },
  } as const
}

/** Typed node-option builders, one per gate, drawn as ANSI/IEEE does. */
export const gates = /* @__PURE__ */ freeze(builders(gateShapes))

/** The type of {@link gates} and {@link iecGates} — the typed builder namespace. */
export type GateBuilder = typeof gates

/** {@link gates} with the boxes of IEC 60617. */
export const iecGates: GateBuilder = /* @__PURE__ */ freeze(builders(iecGateShapes))
