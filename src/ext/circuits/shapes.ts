/** The circuit symbols as shape sets, one per standard. */
import { freeze } from '../../core/freeze'
import { defineShape, type ShapeSet } from '../../geometry/ShapeKind'
import type { SymbolStandard } from '../../geometry/PortedShape'
import { resistor, type ResistorOptions } from './symbols/resistor'
import { capacitor, type CapacitorOptions } from './symbols/capacitor'
import { inductor, type InductorOptions } from './symbols/inductor'
import { diode, type DiodeOptions } from './symbols/diode'
import { switchSymbol, type SwitchOptions } from './symbols/switch'
import { voltageSource, currentSource, type SourceOptions } from './symbols/sources'
import { ground, type GroundOptions } from './symbols/ground'
import { opAmp, type OpAmpOptions } from './symbols/opamp'

/** Symbols have intrinsic sizes; text never stretches them. */
const NO_AUTO = { textAutoSize: false }

const symbols = (standard: SymbolStandard) =>
  ({
    resistor: defineShape('resistor', (o: ResistorOptions) => resistor({ standard, ...o }), NO_AUTO),
    capacitor: defineShape('capacitor', (o: CapacitorOptions) => capacitor({ standard, ...o }), NO_AUTO),
    inductor: defineShape('inductor', (o: InductorOptions) => inductor(o), NO_AUTO),
    diode: defineShape('diode', (o: DiodeOptions) => diode({ standard, ...o }), NO_AUTO),
    switch: defineShape('switch', (o: SwitchOptions) => switchSymbol({ standard, ...o }), NO_AUTO),
    'voltage source': defineShape(
      'voltage source',
      (o: SourceOptions) => voltageSource({ standard, ...o }),
      NO_AUTO
    ),
    'current source': defineShape(
      'current source',
      (o: SourceOptions) => currentSource({ standard, ...o }),
      NO_AUTO
    ),
    ground: defineShape('ground', (o: GroundOptions) => ground(o), NO_AUTO),
    'op amp': defineShape('op amp', (o: OpAmpOptions) => opAmp({ standard, ...o }), NO_AUTO),
  }) as const satisfies ShapeSet

/**
 * The circuit symbols as ANSI/IEEE draws them — jikz's
 * `\usetikzlibrary{circuits.ee}`. Hand the set to a picture and the names
 * below resolve, with `shapeOptions` typed per symbol:
 *
 * ```ts
 * const pic = picture({ shapes: circuitShapes })
 * pic.node('D1', { shape: 'diode', shapeOptions: { variant: 'zener' } })
 * ```
 *
 * {@link iecCircuitShapes} has the same names and ports.
 */
export const circuitShapes = /* @__PURE__ */ freeze(symbols('ansi'))

/**
 * The same symbols as IEC 60617 draws them — TikZ's `circuits.ee.IEC`.
 * The names and the ports are those of {@link circuitShapes}, so a
 * picture changes its standard by changing its set. One symbol is drawn
 * the other way with `shapeOptions: { standard: 'ansi' }`.
 */
export const iecCircuitShapes: typeof circuitShapes = /* @__PURE__ */ freeze(symbols('iec'))

/** Shape names in {@link circuitShapes} and {@link iecCircuitShapes}. */
export type CircuitShapeName = keyof typeof circuitShapes
