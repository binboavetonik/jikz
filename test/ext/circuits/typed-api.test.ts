/**
 * Typed programmer-facing circuit API: circuit.* option builders and
 * typed port accessors — compile-time-checked alternatives to string
 * shape names and string port specs. Both produce/consume the same
 * objects as the string path; these tests pin their equivalence.
 */
import { describe, it, expect } from 'vitest'
import {
  circuit,
  circuitShapes,
  iecCircuit,
  iecCircuitShapes,
  type Diode,
  resistor,
  opAmp,
  ground,
  Resistor,
  OpAmp,
  type CircuitPort,
  type GroundPort,
  type OpAmpPort,
  type TwoTerminalPort,
} from '../../../src/ext/circuits'
import { Node } from '../../../src/node/Node'
import { picture } from '../../../src/picture/Picture'
import { edge } from '../../../src/node/Edge'
import { point } from '../../../src/core/Point'
import { allShapes } from '../../../src/geometry/shapes'
import type { ShapeKind, ShapeSet } from '../../../src/geometry/ShapeKind'
import type { ItemContainer } from '../../../src/picture/Container'
const SHAPES = { ...allShapes, ...circuitShapes }

function expectPt(p: { x: number; y: number }, x: number, y: number, label = '') {
  expect(p.x, `${label} x`).toBeCloseTo(x, 6)
  expect(p.y, `${label} y`).toBeCloseTo(y, 6)
}

describe('circuit.* option builders', () => {
  it('produce NodeOptions with the right shape + shapeOptions', () => {
    const opts = circuit.resistor({ at: point(50, 50), rotate: 90, standard: 'iec' })
    expect(opts.shape).toBe(circuitShapes['resistor'])
    expect(opts).toHaveProperty('shapeOptions', { standard: 'iec' })
    expect(opts.rotate).toBe(90)
    expect(opts.at).toEqual(point(50, 50))
  })

  it('omit shapeOptions when no variant is given', () => {
    expect(circuit.inductor({ at: point(0, 0) })).not.toHaveProperty('shapeOptions')
    expect(circuit.opAmp()).not.toHaveProperty('shapeOptions')
  })

  it('all nine symbols have builders (including switch, a JS keyword)', () => {
    expect(circuit.resistor().shape).toBe(circuitShapes['resistor'])
    expect(circuit.capacitor().shape).toBe(circuitShapes['capacitor'])
    expect(circuit.inductor().shape).toBe(circuitShapes['inductor'])
    expect(circuit.diode().shape).toBe(circuitShapes['diode'])
    expect(circuit.switch().shape).toBe(circuitShapes['switch'])
    expect(circuit.voltageSource().shape).toBe(circuitShapes['voltage source'])
    expect(circuit.currentSource().shape).toBe(circuitShapes['current source'])
    expect(circuit.ground().shape).toBe(circuitShapes['ground'])
    expect(circuit.opAmp().shape).toBe(circuitShapes['op amp'])
  })

  it('iecCircuit has the same builders over the other set', () => {
    expect(Object.keys(iecCircuit)).toEqual(Object.keys(circuit))
    for (const key of Object.keys(circuit) as (keyof typeof circuit)[]) {
      const kind = iecCircuit[key]().shape as ShapeKind
      expect(kind).toBe(iecCircuitShapes[kind.kindName as keyof typeof iecCircuitShapes])
    }
    expect(iecCircuit.diode({ variant: 'zener', standard: 'ansi' })).toMatchObject({ shapeOptions: { variant: 'zener', standard: 'ansi' } })
  })

  it('go into a picture over any shape set, placed and painted', () => {
    const bay = <S extends ShapeSet>(pic: ItemContainer<S>) =>
      pic.node('D', circuit.diode({ variant: 'led', rightOf: 'A', distance: 20, style: { stroke: '#dc2626' } }))
    const pic = picture().coordinate('A', point(0, 0))
    pic.scope({}, (s) => void bay(s))
    expect(pic.getNode('D')!.center.x).toBeGreaterThan(20)
    expect((pic.getNode('D')!.shape as Diode).variant).toBe('led')
    expect(pic.toSVG({ width: 100, height: 50 })).toContain('#dc2626')
  })

  it('variant passthrough: capacitor/diode/switch', () => {
    expect(circuit.capacitor({ variant: 'polarized' })).toMatchObject({ shapeOptions: { variant: 'polarized' } })
    expect(circuit.diode({ variant: 'led' })).toMatchObject({ shapeOptions: { variant: 'led' } })
    expect(circuit.switch({ variant: 'closed' })).toMatchObject({ shapeOptions: { variant: 'closed' } })
  })

  it('builders compose with Picture.node exactly like hand-written options', () => {
    const viaBuilder = picture({ shapes: SHAPES }).node('R1', circuit.resistor({ at: point(100, 50), standard: 'iec' }))
    const viaStrings = picture({ shapes: SHAPES }).node('R1', {
      shape: SHAPES['resistor'],
      at: point(100, 50),
      shapeOptions: { standard: 'iec' },
    })
    const a = viaBuilder.getNode('R1')!.shape as Resistor
    const b = viaStrings.getNode('R1')!.shape as Resistor
    expect(a.standard).toBe('iec')
    expect(a.toSVGPath()).toBe(b.toSVGPath())
  })
})

describe('typed port accessors', () => {
  it('the port-name types list the ports there are', () => {
    // A record has to have every name of its union, and no other.
    const twoTerminal: Record<TwoTerminalPort, true> = { in: true, out: true }
    const amp: Record<OpAmpPort, true> = { 'in-': true, '-': true, 'in+': true, '+': true, out: true }
    const earth: Record<GroundPort, true> = { in: true }
    const every: Record<CircuitPort, true> = { ...twoTerminal, ...amp, ...earth }
    const at = { center: point(0, 0) }
    expect([...resistor(at).portNames].sort()).toEqual(Object.keys(twoTerminal).sort())
    expect([...opAmp(at).portNames].sort()).toEqual(Object.keys(amp).sort())
    expect([...ground(at).portNames].sort()).toEqual(Object.keys(earth).sort())
    expect(Object.keys(every)).toHaveLength(6)
  })

  it('two-terminal symbols expose .in / .out as Points', () => {
    const r = resistor({ center: point(100, 50) })
    expectPt(r.in, 70, 50, 'in')
    expectPt(r.out, 130, 50, 'out')
    // Same points as the string path.
    expectPt(r.in, r.anchor('in').x, r.anchor('in').y, 'in === anchor(in)')
  })

  it('op-amp exposes .minus / .plus / .out', () => {
    const u = opAmp({ center: point(200, 120) })
    expect(u).toBeInstanceOf(OpAmp)
    expectPt(u.minus, 170, 104, 'minus')
    expectPt(u.plus, 170, 136, 'plus')
    expectPt(u.out, 230, 120, 'out')
  })

  it('ground exposes .in', () => {
    const g = ground({ center: point(60, 180) })
    expectPt(g.in, 60, 171, 'in')
  })

  it('edges between typed ports need no strings at all', () => {
    const u = opAmp({ center: point(200, 120) })
    const r = resistor({ center: point(95, 104) })
    const e = edge(r.out, u.minus, { arrowEnd: 'none' })
    expectPt(e.from, 125, 104, 'from R.out')
    expectPt(e.to, 170, 104, 'to U.minus')
  })

  it('typed instances still work as Node shapes (mixed workflow)', () => {
    const u = opAmp({ center: point(200, 120) })
    const pic = picture({ shapes: SHAPES }).node('U1', { shape: u })
    // String resolution against the same instance also works.
    expectPt(pic.resolve('U1.out'), 230, 120, 'U1.out')
    // …and the node's shape IS the typed instance.
    expect((pic.getNode('U1') as Node).shape).toBe(u)
  })
})
