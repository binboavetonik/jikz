/**
 * Logic-gate extension — dogfoods the same public seams as ext/circuits:
 * defineShape, port interception under strict anchors, rotate,
 * anchor-based placement, and typed builders.
 */
import { describe, it, expect } from 'vitest'
import {
  gateShapes,
  iecGateShapes,
  LogicGate,
  UnaryGate,
  NaryGate,
  type GateKind,
  type GatePort,
  type NaryGatePort,
  type UnaryGatePort,
  isUnaryGate,
  gate,
  andGate,
  notGate,
  bufferGate,
  xorGate,
  gates,
  iecGates,
} from '../../../src/ext/gates'
import { AnchorError } from '../../../src/core/Anchor'
import { pathFromSVG } from '../../../src/path/svgPath'
import { Node } from '../../../src/node/Node'
import { picture } from '../../../src/picture/Picture'
import { point } from '../../../src/core/Point'
import { allShapes } from '../../../src/geometry/shapes'
const SHAPES = { ...allShapes, ...gateShapes }

function expectPt(p: { x: number; y: number }, x: number, y: number, label = '') {
  expect(p.x, `${label} x`).toBeCloseTo(x, 6)
  expect(p.y, `${label} y`).toBeCloseTo(y, 6)
}

describe('gateShapes', () => {
  it('carries a kind per gate, none of them text-sizing', () => {
    for (const [name, kind] of Object.entries(gateShapes)) {
      expect(kind.kindName).toBe(name)
      expect(kind.textAutoSize).toBe(false)
    }
  })

  it('resolves by name once handed to a picture', () => {
    const pic = picture({ shapes: gateShapes })
    pic.node('A', { shape: 'nand', at: point(50, 50) })
    expect(pic.toSVG({ width: 100, height: 100 })).toContain('A 5 5 0 0 1')
  })
})

describe('gate symbol', () => {
  it('has an intrinsic default size of 70×50', () => {
    const n = new Node({ shape: SHAPES['and'], at: point(100, 100) })
    expect(n.width).toBeCloseTo(70, 6)
    expect(n.height).toBeCloseTo(50, 6)
  })

  it('honors explicit width/height and standard via shapeOptions', () => {
    const n = new Node({
      shape: SHAPES['and'],
      at: point(0, 0),
      width: 90,
      height: 40,
      shapeOptions: { standard: 'iec' },
    })
    expect(n.width).toBeCloseTo(90, 6)
    expect(n.height).toBeCloseTo(40, 6)
    const shape = n.shape as LogicGate
    expect(shape.standard).toBe('iec')
  })

  it('exposes typed ports for two-input gates', () => {
    const g = andGate()
    expectPt(g.in1, -35, -12.5, 'in1')
    expectPt(g.in2, -35, 12.5, 'in2')
    expectPt(g.out, 35, 0, 'out')
  })

  it('exposes typed in/out ports for not/buffer', () => {
    const n = notGate()
    expectPt(n.in, -35, 0, 'in')
    expectPt(n.out, 35, 0, 'out')
  })

  it('throws AnchorError for ports that do not exist', () => {
    const g = andGate()
    expect(() => g.anchor('in')).toThrow(AnchorError)
    expect(() => g.anchor('outt')).toThrow(AnchorError)
  })

  it('the error names the ports this shape does answer to', () => {
    expect(() => andGate().anchor('outt')).toThrow(/"in1", "in2", "out"/)
    expect(() => notGate().anchor('in1')).toThrow(/"in", "out"/)
  })
})

/**
 * Arity split: a gate's CLASS carries exactly the ports it has, so
 * `andGate().in` is a compile error rather than an AnchorError at
 * render time. The compile half is pinned by assertType guards in
 * ext/gates/index.ts (tests are outside tsconfig's include); this is
 * the runtime half — the classes, the port tables, and the constants
 * that mirror them.
 */
describe('gate arity', () => {
  it('factories return the class matching the gate arity', () => {
    expect(andGate()).toBeInstanceOf(NaryGate)
    expect(xorGate()).toBeInstanceOf(NaryGate)
    expect(notGate()).toBeInstanceOf(UnaryGate)
    expect(bufferGate()).toBeInstanceOf(UnaryGate)
    expect(gate('nor')).toBeInstanceOf(NaryGate)
    expect(gate('not')).toBeInstanceOf(UnaryGate)
    // Both are LogicGates — the shared geometry half.
    expect(andGate()).toBeInstanceOf(LogicGate)
    expect(notGate()).toBeInstanceOf(LogicGate)
  })

  it('builds the right class through the shape registry', () => {
    expect(gateShapes.or({ center: point(0, 0) })).toBeInstanceOf(NaryGate)
    expect(gateShapes.not({ center: point(0, 0) })).toBeInstanceOf(UnaryGate)
    expect(new Node({ shape: SHAPES['buffer'], at: point(0, 0) }).shape).toBeInstanceOf(
      UnaryGate
    )
  })

  it('moveTo/resize preserve the subclass', () => {
    expect(andGate().moveTo(point(10, 10))).toBeInstanceOf(NaryGate)
    expect(andGate().resize(90, 60)).toBeInstanceOf(NaryGate)
    expect(notGate().moveTo(point(10, 10))).toBeInstanceOf(UnaryGate)
    expect(notGate().resize(90, 60)).toBeInstanceOf(UnaryGate)
  })

  it('reports its input count', () => {
    expect(andGate().inputs).toBe(2)
    expect(notGate().inputs).toBe(1)
  })

  it('isUnaryGate matches the classes it picks', () => {
    for (const kind of Object.keys(gateShapes) as (keyof typeof gateShapes)[]) {
      const g = gate(kind)
      expect(isUnaryGate(kind)).toBe(g instanceof UnaryGate)
    }
  })

  it('the port types name the runtime ports', () => {
    const unary: UnaryGatePort[] = ['in', 'out']
    const nary: NaryGatePort[] = ['in1', 'in2', 'in3', 'out']
    const any: GatePort[] = [...unary, ...nary]
    expect(notGate().portNames).toEqual(unary)
    expect(andGate({ inputs: 3 }).portNames).toEqual(nary)
    expect(any).toHaveLength(6)
  })

  it("a gate answers only its own arity's input ports", () => {
    expect(() => andGate().anchor('in')).toThrow(AnchorError)
    expect(() => notGate().anchor('in1')).toThrow(AnchorError)
    expect(() => notGate().anchor('in2')).toThrow(AnchorError)
  })
})

describe('gate geometry', () => {
  it('and/nand draw a D-shape body with two input leads', () => {
    const d = andGate().toSVGPath()
    expect(d).toContain('M -35 -12.5 L -25 -12.5')
    expect(d).toContain('M -35 12.5 L -25 12.5')
    expect(d).toContain('M -25 -25 L -25 25 L 0 25 A 25 25 0 0 0 0 -25 Z')
    expect(d).toContain('M 25 0 L 35 0') // output lead
  })

  it('or/nor draw a concave back and two sides that curve to the tip', () => {
    const d = gate('or').toSVGPath()
    expect(d).toContain(
      'M -25 -25 A 50 50 0 0 1 -25 25 L -6.699 25 A 36.603 50 0 0 0 25 0 A 36.603 50 0 0 0 -6.699 -25 Z'
    )
    // Leads run past x1 (-25) onto the concave back, not short of it.
    expect(d).toContain('M -35 -12.5 L -19.889 -12.5')
    expect(d).toContain('M -35 12.5 L -19.889 12.5')
  })

  it('xor/xnor add the exclusive arc, where their leads stop', () => {
    const d = xorGate().toSVGPath()
    expect(d).toContain('M -33 -25 A 50 50 0 0 1 -33 25 A 50 50 0 0 0 -33 -25')
    expect(d).toContain('M -35 -12.5 L -27.889 -12.5')
  })

  it('not/buffer draw a triangle', () => {
    const d = notGate().toSVGPath()
    expect(d).toContain('M -25 -25 L 25 0 L -25 25 Z')
  })

  it('negated gates draw a bubble at the output', () => {
    const d = notGate().toSVGPath()
    // The bubble is a Circle's own outline — one spelling, shared with
    // the circuit symbols that draw small circles.
    expect(d).toContain('M 35 0 A 5 5 0 0 1 25 0 A 5 5 0 0 1 35 0 Z')
  })
})

/**
 * Structural invariants, checked by sampling the emitted path data —
 * the properties that make a gate LOOK like one gate rather than
 * disconnected strokes. These hold for every kind and variant, so they
 * catch geometry regressions the pinned path strings above cannot.
 */
describe('gate geometry invariants', () => {
  type Pt = { x: number; y: number }

  /** Subpaths of a `d` string — one per `M`. */
  function subpaths(d: string): string[] {
    return d.split(/(?=M )/).map((s) => s.trim()).filter(Boolean)
  }

  /** Evenly spaced points along a subpath (pointAt is by arc length). */
  function samples(d: string, n = 400): Pt[] {
    const p = pathFromSVG(d)
    return Array.from({ length: n + 1 }, (_, i) => p.pointAt(i / n))
  }

  function distanceTo(pt: Pt, pts: Pt[]): number {
    return Math.min(...pts.map((q) => Math.hypot(q.x - pt.x, q.y - pt.y)))
  }

  /** toSVGPath emits leads first, then the body, then output/bubble. */
  function bodyOf(g: LogicGate): string {
    return subpaths(g.toSVGPath())[g.inputs]!
  }

  const standards = ['ansi', 'iec'] as const

  for (const standard of standards) {
    for (const kind of Object.keys(gateShapes) as GateKind[]) {
      describe(`${kind} (${standard})`, () => {
        const g = gate(kind, { standard })
        // Box: 70×50 centered on the origin; body spans x1…x2.
        const x1 = -25
        const x2 = 25

        it('every input lead ends on the first outline it comes to', () => {
          const exclusive = standard === 'ansi' && kind.startsWith('x')
          const body = samples(exclusive ? subpaths(g.toSVGPath())[g.inputs + 1]! : bodyOf(g))
          const leads = subpaths(g.toSVGPath()).slice(0, g.inputs)
          for (const lead of leads) {
            const end = pathFromSVG(lead).endPoint!
            expect(distanceTo(end, body)).toBeLessThan(0.5)
          }
        })

        it('the body spans x1…x2, so the output lead/bubble meets it', () => {
          const [minX, , maxX] = pathFromSVG(bodyOf(g)).bounds
          expect(maxX).toBeCloseTo(x2, 6)
          expect(minX).toBeCloseTo(x1, 6)
        })

        it('the body stays inside the node box', () => {
          const [, minY, , maxY] = pathFromSVG(bodyOf(g)).bounds
          expect(minY).toBeCloseTo(-25, 6)
          expect(maxY).toBeCloseTo(25, 6)
        })
      })
    }
  }

  it('holds for gates taller than they are wide', () => {
    // halfH (60) exceeds the body width (50): the nose has to flatten
    // into a half-ellipse, or it starts left of x1 and doubles back.
    const tall = gate('and', { width: 70, height: 120 })
    const [minX, , maxX] = pathFromSVG(bodyOf(tall)).bounds
    expect(maxX).toBeCloseTo(25, 6)
    expect(minX).toBeCloseTo(-25, 6)
  })

  it('the exclusive arc encloses no area, so a filled xor stays clean', () => {
    // Traced out and back: same start and end, zero net winding.
    const extra = subpaths(xorGate().toSVGPath())[3]!
    const p = pathFromSVG(extra)
    expect(p.startPoint!.x).toBeCloseTo(p.endPoint!.x, 6)
    expect(p.startPoint!.y).toBeCloseTo(p.endPoint!.y, 6)
  })
})

describe('any number of inputs', () => {
  it('are spread over the height, from the top', () => {
    const g = andGate({ inputs: 3 })
    expect(g.inputs).toBe(3)
    expect(g.portNames).toEqual(['in1', 'in2', 'in3', 'out'])
    expectPt(g.in1, -35, -50 / 3, 'in1')
    expectPt(g.input(2), -35, 0, 'in2')
    expectPt(g.input(3), -35, 50 / 3, 'in3')
    expect(() => g.input(4)).toThrow(AnchorError)
    expectPt(notGate().input(1), -35, 0, 'in')
  })

  it('from four on make the gate higher, and an ANSI one as much wider', () => {
    const size = (g: LogicGate) => [g.width, g.height]
    expect(size(gate('or', { inputs: 3 }))).toEqual([70, 50])
    expect(size(gate('or', { inputs: 8 }))).toEqual([148, 128])
    expect(size(gate('or', { inputs: 8, standard: 'iec' }))).toEqual([70, 128])
    expect(size(gate('or', { inputs: 8, width: 60, height: 80 }))).toEqual([60, 80])
  })

  it('all end on the gate, whatever their number', () => {
    for (const kind of ['and', 'or', 'xor'] as const) {
      for (const inputs of [2, 3, 5, 9]) {
        const [first, , ...rest] = gate(kind, { inputs }).toSVGPath().split(/(?=M )/)
        expect(rest.length).toBeGreaterThanOrEqual(inputs - 1)
        // The outer inputs meet a concave back nearest to its corner.
        const end = pathFromSVG(first!).endPoint!
        expect(end.x).toBeGreaterThan(pathFromSVG(first!).startPoint!.x)
      }
    }
  })

  it('may be inverted, with a bubble between the lead and the body', () => {
    const plain = gate('nand', { inputs: 3 }).toSVGPath()
    const d = gate('nand', { inputs: 3, inverted: [1, 3] }).toSVGPath()
    const bubbles = (s: string) => s.split('A 5 5 ').length - 1
    expect(bubbles(plain)).toBe(2) // two arcs: the output's
    expect(bubbles(d)).toBe(6)
    // On an OR the bubble sits on the curved back.
    const or = gate('or', { inverted: [1] }).toSVGPath()
    expect(or).toContain('M -35 -12.5 L -29.889 -12.5 M -19.889 -12.5 A 5 5')
    expect(notGate({ inverted: [1] }).toSVGPath().split('A 5 5 ').length - 1).toBe(4)
  })

  it('survive a move, with the rest of what the gate is', () => {
    const g = gate('or', { inputs: 5, inverted: [2], standard: 'iec' })
    const back = g.moveTo(point(40, 40)).resize(g.width, g.height).moveTo(point(0, 0))
    expect(back.toSVGPath()).toBe(g.toSVGPath())
  })

  it('that make no sense throw', () => {
    expect(() => gate('and', { inputs: 1 })).toThrow(/"and" takes two inputs or more \(got 1\)/)
    expect(() => gate('and', { inputs: 2.5 })).toThrow(/two inputs or more/)
    expect(() => gate('not' as GateKind, { inputs: 2 })).toThrow(/"not" takes one input/)
    expect(() => gate('and', { inverted: [3] })).toThrow(/no input 3 to invert; the inputs are 1 to 2/)
    expect(() => gate('not', { inverted: [0] })).toThrow(/the inputs are 1\./)
  })

  it('are ports of the node in a picture', () => {
    const pic = picture({ shapes: gateShapes }).node('M', {
      shape: 'or',
      shapeOptions: { inputs: 3 },
      at: point(100, 100),
    })
    expectPt(pic.resolve('M.in3'), 65, 100 + 50 / 3, 'M.in3')
  })
})

describe('the two standards', () => {
  const kinds = Object.keys(gateShapes) as GateKind[]

  it('have the same names and ports', () => {
    expect(Object.keys(iecGateShapes)).toEqual(kinds)
    for (const kind of kinds) {
      const [a, b] = [gateShapes[kind], iecGateShapes[kind]].map((k) => k({}) as LogicGate)
      expect(b!.portNames).toEqual(a!.portNames)
      for (const port of a!.portNames) expect(b!.anchor(port)).toEqual(a!.anchor(port))
    }
  })

  it('IEC writes the sign at the top of the box, upright however it is turned', () => {
    const sign = (kind: GateKind, rotate = 0) => {
      const n = new Node({ shape: iecGateShapes[kind], at: point(0, 0), rotate })
      const parts = n.toSVGPath().split(/(?=M )/)
      const { inputs } = gate(kind)
      const last = parts.length - 1
      return pathFromSVG(parts.slice(inputs + 1, last).join(' ')).bounds
    }
    for (const kind of kinds) {
      const [x0, y0, x1, y1] = sign(kind)
      expect((x0 + x1) / 2, kind).toBeCloseTo(0, 0)
      expect(y1 - y0, kind).toBeGreaterThan(6)
      expect(y0, kind).toBeGreaterThan(-25)
      expect(y1, kind).toBeLessThan(-9) // room for a text in the middle
      const [a0, b0, a1, b1] = sign(kind, 90)
      expect([a1 - a0, b1 - b0].map((v) => v.toFixed(1)), kind).toEqual([x1 - x0, y1 - y0].map((v) => v.toFixed(1)))
    }
  })
})

describe('rotation', () => {
  it('rotates the ports with the shape', () => {
    const n = new Node({ shape: gateShapes.and, at: point(100, 100), rotate: 90 })
    // out sits east when unrotated (135, 100); 90° clockwise puts it south.
    expectPt(n.anchor('out'), 100, 135, 'out')
    expectPt(n.anchor('in1'), 112.5, 65, 'in1')
    expectPt(n.anchor('in2'), 87.5, 65, 'in2')
  })

  it('typed accessors read the UNROTATED instance — go through the picture', () => {
    const g = andGate({ center: point(100, 100) })
    const pic = picture()
    pic.node('A', { shape: g, rotate: 90 })

    // The instance never learns about the rotation: Node rotates a copy.
    expectPt(g.in1, 65, 87.5, 'instance in1')
    // The picture resolves the port on the rotated node.
    expectPt(pic.resolve('A.in1'), 112.5, 65, 'resolved in1')
  })
})

describe('gates.* builders', () => {
  it('carry the gate kind, no shape set needed', () => {
    expect(gates.xnor({ at: point(0, 0) }).shape).toBe(gateShapes.xnor)
  })

  it('pass their own options through as shapeOptions', () => {
    expect(gates.and({ standard: 'iec', inputs: 3, inverted: [2] })).toMatchObject({
      shapeOptions: { standard: 'iec', inputs: 3, inverted: [2] },
    })
    expect(gates.and()).not.toHaveProperty('shapeOptions')
    const n = new Node(gates.nor({ at: point(0, 0), standard: 'iec' }))
    expect((n.shape as LogicGate).standard).toBe('iec')
  })

  it('iecGates has the same builders over the other set', () => {
    expect(Object.keys(iecGates)).toEqual(Object.keys(gates))
    expect(iecGates.xnor().shape).toBe(iecGateShapes.xnor)
  })
})

describe('gates through the picture', () => {
  it('renders gates and wires ports by name', () => {
    const pic = picture({ shapes: SHAPES })
    pic.node('A', gates.and({ at: point(60, 40) }))
    pic.node('N', gates.not({ at: point(160, 40) }))
    pic.edge('A.out', 'N.in', { arrowEnd: 'none' })
    const svg = pic.toSVG({ width: 220, height: 80 })

    expect(svg).toContain('<path') // gate bodies + edge
    expect(svg).toContain('A 25 25 0 0 0') // AND D-shape arc
    expect(svg).toContain('A 5 5 0 0 1') // bubble present
  })

  it('createShape builds gates by name', () => {
    const g = gateShapes.and({ center: point(0, 0) }) as LogicGate
    expect(g.kind).toBe('and')
    expectPt(g.out, 35, 0)
  })
})
