/**
 * Typed node-option builders — the code-first API for circuit symbols.
 *
 * The string path (`node({ shape: 'resistor', shapeOptions: … })`) is
 * the TikZ-familiar, data-driven route: the name resolves against the
 * picture's shape set (`picture({ shapes: circuitShapes })`), and the
 * set types both the name and its shapeOptions.
 *
 * These builders are the programmer-facing route: every option is
 * typed, variants autocomplete, and typos are COMPILE errors. They
 * just produce the options of a node — the same objects the
 * string path consumes — so the two mix freely:
 *
 * ```ts
 * pic.node('R1', circuit.resistor({ at: p, rotate: 90 }))
 * pic.node('U1', circuit.opAmp({ at: q }))
 * wire(pic, ['R1.out', 'U1.-'])          // string specs still work
 * ```
 *
 * They carry the shape itself, so the picture's set has no say in the
 * standard: that is {@link circuit} or {@link iecCircuit}.
 */
import { freeze } from '../../core/freeze'
import type { BuilderOptions, BuiltNode } from '../../picture/Container'
import type { SymbolStandard } from '../../geometry/PortedShape'
import { circuitShapes, iecCircuitShapes, type CircuitShapeName } from './shapes'
import type { CapacitorVariant } from './symbols/capacitor'
import type { DiodeVariant } from './symbols/diode'
import type { SwitchVariant } from './symbols/switch'

/** For a symbol that the standards draw differently: `standard` overrides the builder's. */
export interface SymbolBuilderOptions extends BuilderOptions {
  standard?: SymbolStandard
}

const builders = (shapes: typeof circuitShapes) => {
  const build = (
    name: CircuitShapeName,
    { standard, variant, ...base }: SymbolBuilderOptions & { variant?: string }
  ): BuiltNode => {
    const shape = shapes[name]
    if (!standard && !variant) return { ...base, shape }
    const node = { ...base, shape, shapeOptions: { ...(standard && { standard }), ...(variant && { variant }) } }
    return node
  }

  return {
    /** Resistor node options: a zigzag in ANSI, a box in IEC. */
    resistor(options: SymbolBuilderOptions = {}): BuiltNode {
      return build('resistor', options)
    },

    /** Capacitor node options. `variant`: normal (default) or polarized, + at `in`. */
    capacitor(options: SymbolBuilderOptions & { variant?: CapacitorVariant } = {}): BuiltNode {
      return build('capacitor', options)
    },

    /** Inductor node options. */
    inductor(options: BuilderOptions = {}): BuiltNode {
      return build('inductor', options)
    },

    /** Diode node options. `variant`: standard (default), zener, or led. */
    diode(options: SymbolBuilderOptions & { variant?: DiodeVariant } = {}): BuiltNode {
      return build('diode', options)
    },

    /** Switch node options. `variant`: open (default) or closed. */
    switch(options: SymbolBuilderOptions & { variant?: SwitchVariant } = {}): BuiltNode {
      return build('switch', options)
    },

    /** Voltage source node options: − at `in`, + at `out`. */
    voltageSource(options: SymbolBuilderOptions = {}): BuiltNode {
      return build('voltage source', options)
    },

    /** Current source node options: the arrow goes from `in` to `out`. */
    currentSource(options: SymbolBuilderOptions = {}): BuiltNode {
      return build('current source', options)
    },

    /** Ground node options (single `in` port at the north edge). */
    ground(options: BuilderOptions = {}): BuiltNode {
      return build('ground', options)
    },

    /** Op-amp node options (ports: `-`/`in-`, `+`/`in+`, `out`). */
    opAmp(options: SymbolBuilderOptions = {}): BuiltNode {
      return build('op amp', options)
    },
  } as const
}

/**
 * Typed node-option builders, one per circuit symbol, drawn as ANSI/IEEE
 * does. Each returns the options of a node — compile-checked names
 * and variants that mix freely with the string-spec path.
 */
export const circuit = /* @__PURE__ */ freeze(builders(circuitShapes))

/** The type of {@link circuit} and {@link iecCircuit} — the typed builder namespace. */
export type CircuitBuilder = typeof circuit

/** {@link circuit} with the symbols of IEC 60617. */
export const iecCircuit: CircuitBuilder = /* @__PURE__ */ freeze(builders(iecCircuitShapes))
