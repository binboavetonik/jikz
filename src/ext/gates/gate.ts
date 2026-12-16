/**
 * Logic gates — jikz's analogue of TikZ's `shapes.gates.logic.US` (ANSI)
 * and `.IEC` libraries. Built on the same public seams as ext/circuits:
 * shape sets, port interception, and `node({ rotate })`.
 *
 * In ANSI a gate is told by its body:
 *
 *   - `and`/`nand`   — D-shape (flat left, semicircular right)
 *   - `or`/`nor`     — concave left edge, pointed right
 *   - `xor`/`xnor`   — `or` plus an extra "exclusive" arc on the left
 *   - `not`/`buffer` — a right-pointing triangle
 *
 * In IEC all are boxes, told by the sign at the top: `&`, `≥1`, `=1`, `1`.
 *
 * Negated gates (`nand`, `nor`, `xnor`, `not`) draw a negation bubble at
 * the output, and `inverted` draws one at an input.
 *
 * Ports: `in1`, `in2`, … and `out`; `in` and `out` for `not`/`buffer`.
 * Draw horizontally; rotate with `node({ rotate })`.
 */
import { Point, point } from '../../core/Point'
import { JikzError } from '../../core/errors'
import { circle } from '../../geometry/Circle'
import type { PointLike } from '../../core/types'
import type { ShapeOptions } from '../../geometry/Shape'
import { PortedShape, intrinsicSize, type SymbolStandard } from '../../geometry/PortedShape'
import { sign, type SignName } from '../../geometry/signs'

/** The kinds of gate, which are their names in the shape sets too. */
export type GateKind =
  | 'and'
  | 'nand'
  | 'or'
  | 'nor'
  | 'xor'
  | 'xnor'
  | 'not'
  | 'buffer'

/** Gate kinds with a single input. */
export type UnaryGateKind = 'not' | 'buffer'

/** Gate kinds with two inputs or more. */
export type NaryGateKind = Exclude<GateKind, UnaryGateKind>

/** Whether `kind` is a one-input gate — narrows to {@link UnaryGateKind}. */
export function isUnaryGate(kind: GateKind): kind is UnaryGateKind {
  return GATES[kind].unary
}

/** What every gate takes. */
export interface UnaryGateOptions extends ShapeOptions {
  /** ANSI/IEEE or IEC drawing. Default `'ansi'`, and `'iec'` for a gate from `iecGateShapes` or `iecGates`. */
  standard?: SymbolStandard
  /** The inputs that have a negation bubble, counted from 1. Default none. */
  inverted?: readonly number[]
}

/** Logic-gate shape options. */
export interface LogicGateOptions extends UnaryGateOptions {
  /** How many inputs, 2 or more (TikZ `logic gate inputs`). Default 2. */
  inputs?: number
}

/** Intrinsic gate width (including lead stubs) when no width is given. */
export const GATE_DEFAULT_WIDTH = 70
/** Intrinsic gate height, for up to three inputs, when no height is given. */
export const GATE_DEFAULT_HEIGHT = 50

/** Lead stub length at each input/output. */
const LEAD = 10
/** Negation-bubble radius. */
const BUBBLE_R = 5
/** Extra "exclusive" arc offset (XOR/XNOR). */
const XOR_OFFSET = 8
/** The least from one input to the next, when the height is the gate's own. */
const INPUT_SEP = 16
/** Radius of the OR back, as a fraction of the height. */
const OR_RADIUS = 1
/** The straight part of an OR body's top and bottom, as a fraction of its width (TikZ: 1 of 1 + √3). */
const OR_STRAIGHT = 1 / (1 + Math.sqrt(3))
/** IEC's sign: how high, and how far its middle is below the top, px. */
const SIGN = 10
const SIGN_INSET = 10

/** What distinguishes one gate kind from another. */
interface GateMeta {
  /** One input, and no more. */
  unary: boolean
  /** Draws a negation bubble at the output. */
  negated: boolean
  /** The sign in an IEC body. */
  sign: SignName
}

/**
 * Every per-kind fact in one table: adding a gate means adding a row
 * here and a body in {@link LogicGate.bodyPath}, and nothing else.
 */
const GATES: Readonly<Record<GateKind, GateMeta>> = {
  and: { unary: false, negated: false, sign: '&' },
  nand: { unary: false, negated: true, sign: '&' },
  or: { unary: false, negated: false, sign: '≥1' },
  nor: { unary: false, negated: true, sign: '≥1' },
  xor: { unary: false, negated: false, sign: '=1' },
  xnor: { unary: false, negated: true, sign: '=1' },
  not: { unary: true, negated: true, sign: '1' },
  buffer: { unary: true, negated: false, sign: '1' },
}

/**
 * Derived box geometry — the single source of truth for where the leads
 * sit, shared by the port table and the drawing so the two cannot drift.
 */
interface GateGeometry {
  cy: number
  /** West box edge: where input leads start (and the input ports sit). */
  westX: number
  /** East box edge: the `out` port, and the bubble's right edge. */
  eastX: number
  /** Body's left edge — where a flat-backed body meets its leads. */
  x1: number
  /** Body's right extent — where the output lead or bubble begins. */
  x2: number
  top: number
  bot: number
  halfH: number
  /** y of each input lead. */
  inputY: readonly number[]
}

/**
 * A logic gate symbol. Drawn horizontally (inputs west, output east);
 * rotate with `node({ rotate })`. Ports are answered first from the
 * port table, then delegate to the box via {@link PortedShape.anchor}.
 *
 * The shared half: the body drawing and the `out` port every gate has.
 * Input ports differ, so they live on the concrete subclasses —
 * {@link UnaryGate} (`in`) and {@link NaryGate} (`in1`, `in2`, …) — which
 * is what makes a port that no such gate has a COMPILE error rather than
 * a throw. Build gates with {@link gate} or the per-kind factories, which
 * hand back the right subclass for the kind.
 */
export abstract class LogicGate extends PortedShape {
  constructor(
    center: PointLike,
    width: number,
    height: number,
    readonly kind: GateKind,
    /** Number of input ports: 1 for `not`/`buffer`, else 2 or more. */
    readonly inputs: number,
    readonly standard: SymbolStandard = 'ansi',
    /** The inputs with a bubble, counted from 1. */
    readonly inverted: readonly number[] = []
  ) {
    super(center, width, height)
    const { unary } = GATES[kind]
    if (!Number.isInteger(inputs) || (unary ? inputs !== 1 : inputs < 2)) {
      throw new JikzError(
        'invalid-argument',
        `gate: "${kind}" takes ${unary ? 'one input' : 'two inputs or more'} (got ${inputs}).`
      )
    }
    const odd = inverted.find((i) => !Number.isInteger(i) || i < 1 || i > inputs)
    if (odd !== undefined) {
      throw new JikzError(
        'invalid-argument',
        `gate: no input ${odd} to invert; the inputs are ${unary ? '1' : `1 to ${inputs}`}.`
      )
    }
  }

  /** @internal */
  protected geometry(): GateGeometry {
    const cx = this.center.x
    const cy = this.center.y
    const halfW = this.width / 2
    const halfH = this.height / 2
    const sep = this.height / this.inputs
    return {
      cy,
      westX: cx - halfW,
      eastX: cx + halfW,
      x1: cx - halfW + LEAD,
      x2: cx + halfW - LEAD,
      top: cy - halfH,
      bot: cy + halfH,
      halfH,
      inputY: Array.from({ length: this.inputs }, (_, i) => cy - halfH + (i + 0.5) * sep),
    }
  }

  /** The tip of an input's lead, counted from 1 at the top. */
  input(i: number): Point {
    return this.anchor(GATES[this.kind].unary && i === 1 ? 'in' : `in${i}`)
  }

  /** The output lead tip (east box edge) — every gate has one. */
  get out(): Point {
    return this.anchor('out')
  }

  toSVGPath(turned?: number): string {
    const g = this.geometry()
    const parts: string[] = []

    // Input leads, each ending ON the body or on the bubble before it.
    g.inputY.forEach((y, i) => {
      const end = this.leadEndX(g, y)
      const r = this.inverted.includes(i + 1) ? Math.min(BUBBLE_R, (end - g.westX) / 2) : 0
      parts.push(`M ${g.westX} ${y} L ${end - 2 * r} ${y}`)
      if (r) parts.push(circle(point(end - r, y), r).toSVGPath())
    })

    // Body.
    parts.push(this.bodyPath(g))
    if (this.standard === 'iec') {
      const height = Math.min(SIGN, this.height * 0.3)
      const y = g.top + Math.min(SIGN_INSET, this.height * 0.35)
      parts.push(sign(GATES[this.kind].sign, this.center.x, y, height, turned))
    }

    // Negation bubble + output lead. The bubble fills the output lead
    // region — its right edge is the `out` port, so no separate lead.
    if (GATES[this.kind].negated) {
      parts.push(circle(point(g.eastX - BUBBLE_R, g.cy), BUBBLE_R).toSVGPath())
    } else {
      parts.push(`M ${g.x2} ${g.cy} L ${g.eastX} ${g.cy}`)
    }

    return parts.join(' ')
  }

  /**
   * Where an input lead at height `y` meets the gate. Flat-backed bodies
   * (AND family, IEC box, NOT/buffer triangle) take it to the body's left
   * edge. The OR family's back is an arc through the two corners, so its
   * leads run on to the arc itself; those of XOR/XNOR stop at the first
   * one they come to, the exclusive arc.
   */
  private leadEndX(g: GateGeometry, y: number): number {
    const { kind } = this
    if (this.standard === 'iec' || !/or$/.test(kind)) return g.x1
    const back = kind.startsWith('x') ? g.x1 - XOR_OFFSET : g.x1
    const r = OR_RADIUS * g.halfH * 2
    const arcCx = back - Math.sqrt(r * r - g.halfH * g.halfH)
    const dy = y - g.cy
    return px(arcCx + Math.sqrt(r * r - dy * dy))
  }

  private bodyPath(g: GateGeometry): string {
    const { cy, x1, x2, top, bot, halfH } = g

    if (this.standard === 'iec') {
      return `M ${x1} ${top} L ${x2} ${top} L ${x2} ${bot} L ${x1} ${bot} Z`
    }

    switch (this.kind) {
      case 'and':
      case 'nand': {
        // Half-ellipse nose sweeping RIGHT, so the body meets the output
        // lead (or bubble) at x2. rx shrinks on tall gates — with a plain
        // halfH radius the nose would start left of x1 and the body would
        // double back over its own flat edge.
        const rx = Math.min(halfH, x2 - x1)
        const xflat = x2 - rx
        const flat = xflat > x1 ? ` L ${xflat} ${bot}` : ''
        return `M ${x1} ${top} L ${x1} ${bot}${flat} A ${rx} ${halfH} 0 0 0 ${xflat} ${top} Z`
      }
      case 'or':
      case 'nor':
      case 'xor':
      case 'xnor': {
        const r = OR_RADIUS * halfH * 2
        // Each side is a straight piece and 60° of a circle (TikZ), made
        // to fit: an ellipse where the body is not as wide as that.
        const flat = px(x1 + (x2 - x1) * OR_STRAIGHT)
        const rx = px((x2 - flat) / (Math.sqrt(3) / 2))
        const body =
          `M ${x1} ${top} A ${r} ${r} 0 0 1 ${x1} ${bot} L ${flat} ${bot}` +
          ` A ${rx} ${2 * halfH} 0 0 0 ${x2} ${cy} A ${rx} ${2 * halfH} 0 0 0 ${flat} ${top} Z`
        if (!this.kind.startsWith('x')) return body
        // Traced out and back: the exclusive arc encloses no area, so a
        // filled gate doesn't paint the sliver between it and the body.
        const ex = x1 - XOR_OFFSET
        return (
          `${body} M ${ex} ${top} A ${r} ${r} 0 0 1 ${ex} ${bot}` +
          ` A ${r} ${r} 0 0 0 ${ex} ${top}`
        )
      }
      case 'not':
      case 'buffer':
        return `M ${x1} ${top} L ${x2} ${cy} L ${x1} ${bot} Z`
    }
  }

  protected abstract recreate(
    center: PointLike,
    width: number,
    height: number
  ): LogicGate
}

/** For the irrational coordinates of the path data. */
const px = (v: number) => Number(v.toFixed(3))

/**
 * A one-input gate (`not`, `buffer`): ports `in` and `out`.
 */
export class UnaryGate extends LogicGate {
  declare readonly kind: UnaryGateKind

  constructor(
    center: PointLike,
    width: number,
    height: number,
    kind: UnaryGateKind,
    standard?: SymbolStandard,
    inverted?: readonly number[]
  ) {
    super(center, width, height, kind, 1, standard, inverted)
  }

  protected portTable(): Record<string, Point> {
    const { cy, westX, eastX, inputY } = this.geometry()
    return { in: point(westX, inputY[0]!), out: point(eastX, cy) }
  }

  /** Input lead tip (west box edge) — typed form of `anchor('in')`. */
  get in(): Point {
    return this.anchor('in')
  }

  protected recreate(center: PointLike, width: number, height: number): UnaryGate {
    return new UnaryGate(center, width, height, this.kind, this.standard, this.inverted)
  }
}

/**
 * A gate of two inputs or more (`and`, `nand`, `or`, `nor`, `xor`,
 * `xnor`): ports `in1`, `in2`, … from the top, and `out`.
 */
export class NaryGate extends LogicGate {
  declare readonly kind: NaryGateKind

  constructor(
    center: PointLike,
    width: number,
    height: number,
    kind: NaryGateKind,
    inputs = 2,
    standard?: SymbolStandard,
    inverted?: readonly number[]
  ) {
    super(center, width, height, kind, inputs, standard, inverted)
  }

  protected portTable(): Record<string, Point> {
    const { cy, westX, eastX, inputY } = this.geometry()
    return {
      ...Object.fromEntries(inputY.map((y, i) => [`in${i + 1}`, point(westX, y)])),
      out: point(eastX, cy),
    }
  }

  /** First input lead tip — typed form of `anchor('in1')`. The third is `input(3)`. */
  get in1(): Point {
    return this.anchor('in1')
  }

  /** Second input lead tip — typed form of `anchor('in2')`. */
  get in2(): Point {
    return this.anchor('in2')
  }

  protected recreate(center: PointLike, width: number, height: number): NaryGate {
    return new NaryGate(center, width, height, this.kind, this.inputs, this.standard, this.inverted)
  }
}

/**
 * Create a logic gate. Without a size it is 70×50, and from four inputs
 * on higher, so that they keep apart; an ANSI body grows as a whole.
 *
 * The kind picks the class: `not`/`buffer` give a {@link UnaryGate}
 * (port `in`), the rest a {@link NaryGate} (ports `in1`, `in2`, …), so
 * the ports a gate actually has are the ports its class has.
 */
export function gate(kind: UnaryGateKind, options?: UnaryGateOptions): UnaryGate
export function gate(kind: NaryGateKind, options?: LogicGateOptions): NaryGate
export function gate(kind: GateKind, options?: LogicGateOptions): LogicGate
export function gate(kind: GateKind, options: LogicGateOptions = {}): LogicGate {
  const { standard, inverted, inputs = isUnaryGate(kind) ? 1 : 2 } = options
  const center = options.center ?? point(0, 0)
  const taller = Math.max(0, inputs * INPUT_SEP - GATE_DEFAULT_HEIGHT) || 0
  const { width, height } = intrinsicSize(
    options,
    GATE_DEFAULT_WIDTH + (standard === 'iec' ? 0 : taller),
    GATE_DEFAULT_HEIGHT + taller
  )
  return isUnaryGate(kind) && inputs === 1
    ? new UnaryGate(center, width, height, kind, standard, inverted)
    : new NaryGate(center, width, height, kind as NaryGateKind, inputs, standard, inverted)
}

/** AND gate. */
export function andGate(options: LogicGateOptions = {}): NaryGate {
  return gate('and', options)
}

/** NAND gate. */
export function nandGate(options: LogicGateOptions = {}): NaryGate {
  return gate('nand', options)
}

/** OR gate. */
export function orGate(options: LogicGateOptions = {}): NaryGate {
  return gate('or', options)
}

/** NOR gate. */
export function norGate(options: LogicGateOptions = {}): NaryGate {
  return gate('nor', options)
}

/** XOR gate. */
export function xorGate(options: LogicGateOptions = {}): NaryGate {
  return gate('xor', options)
}

/** XNOR gate. */
export function xnorGate(options: LogicGateOptions = {}): NaryGate {
  return gate('xnor', options)
}

/** NOT gate (inverter). */
export function notGate(options: UnaryGateOptions = {}): UnaryGate {
  return gate('not', options)
}

/** Buffer gate. */
export function bufferGate(options: UnaryGateOptions = {}): UnaryGate {
  return gate('buffer', options)
}
