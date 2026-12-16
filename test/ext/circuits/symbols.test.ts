/**
 * Circuit extension — milestones 2–5: passives (capacitor, inductor,
 * diode, switch), sources, ground, multi-port op-amp, wiring helpers.
 */
import { describe, it, expect } from 'vitest'
import {
  circuitShapes,
  iecCircuitShapes,
  type CircuitShapeName,
  VOLTAGE_SOURCE_PORTS,
  capacitor,
  inductor,
  diode,
  createSwitch,
  voltageSource,
  currentSource,
  ground,
  opAmp,
  wire,
  junctionDot,
  OpAmp,
} from '../../../src/ext/circuits'
import { AnchorError } from '../../../src/core/Anchor'
import { Node } from '../../../src/node/Node'
import { picture } from '../../../src/picture/Picture'
import { point, type Point } from '../../../src/core/Point'
import { pathFromSVG } from '../../../src/path/svgPath'
import { rotated } from '../../../src/geometry/Rotated'
import type { PortedShape } from '../../../src/geometry/PortedShape'
import { allShapes } from '../../../src/geometry/shapes'
const SHAPES = { ...allShapes, ...circuitShapes }

function expectPt(p: { x: number; y: number }, x: number, y: number, label = '') {
  expect(p.x, `${label} x`).toBeCloseTo(x, 6)
  expect(p.y, `${label} y`).toBeCloseTo(y, 6)
}

describe('capacitor', () => {
  it('two plates + leads; ports at lead tips', () => {
    const c = capacitor({ center: point(100, 50) })
    const d = c.toSVGPath()
    expect(d).toContain('M 70 50 L 97 50') // west lead
    expect(d).toContain('M 97 41 L 97 59') // anode plate (h = 0.9·20)
    expect(d).toContain('M 103 41 L 103 59') // cathode plate
    expect(d).toContain('M 103 50 L 130 50') // east lead
    expectPt(c.anchor('in'), 70, 50, 'in')
    expectPt(c.anchor('out'), 130, 50, 'out')
  })

  it('polarized: the plate at out is curved, nearest to the other where its lead meets it', () => {
    const c = capacitor({ center: point(0, 0), variant: 'polarized' })
    expect(c.variant).toBe('polarized')
    const plate = pathFromSVG(c.toSVGPath().split(/(?=M )/)[2]!)
    expectPt(plate.pointAt(0.5), 3, 0, 'middle')
    expect(plate.startPoint!.x).toBeGreaterThan(3)
    expect(plate.endPoint!.x).toBeCloseTo(plate.startPoint!.x, 6)
    expect(c.toSVGPath()).toContain('M 3 0 L 30 0') // its lead starts there
  })
})

describe('inductor', () => {
  it('four upward semicircle bumps between leads', () => {
    const l = inductor({ center: point(100, 50) })
    const d = l.toSVGPath()
    expect(d.startsWith('M 70 50 L 82 50')).toBe(true)
    expect(d.split(' A ').length - 1).toBe(4) // 4 bumps
    expect(d).toContain('A 4.5 4.5 0 0 1') // r = 36/8, sweep=1 → up
    expect(d.endsWith('L 130 50')).toBe(true)
    expectPt(l.anchor('in'), 70, 50, 'in')
    expectPt(l.anchor('out'), 130, 50, 'out')
  })
})

describe('diode', () => {
  it('standard: closed triangle + cathode bar + leads', () => {
    const s = diode({ center: point(100, 50) })
    const d = s.toSVGPath()
    expect(d).toContain('M 91 41 L 91 59 L 109 50 Z') // triangle
    expect(d).toContain('M 109 41 L 109 59') // bar
    expect(d).toContain('M 70 50 L 91 50')
    expect(d).toContain('M 109 50 L 130 50')
  })

  it('zener: the ends of the cathode bar bend out, away from each other', () => {
    const d = diode({ center: point(100, 50), variant: 'zener' }).toSVGPath()
    expect(d).toContain('M 112.6 39.2 L 109 41 L 109 59 L 105.4 60.8')
  })

  it('led: two light arrows added', () => {
    const d = diode({ center: point(100, 50), variant: 'led' }).toSVGPath()
    // Standard triangle still present, plus 4 extra arrow strokes.
    expect(d).toContain('M 91 41 L 91 59 L 109 50 Z')
    expect(d.split('M ').length - 1).toBe(8) // 4 base + 2 shafts + 2 barbs
  })
})

describe('switch', () => {
  it('open: contact dots + angled blade', () => {
    const s = createSwitch({ center: point(100, 50) })
    const d = s.toSVGPath()
    expect(d).toContain('A 1.5 1.5') // contact dots
    expect(d).toContain('M 85 50 L 116.5 36') // blade lifted 0.7·20
    expectPt(s.anchor('in'), 70, 50, 'in')
  })

  it('closed: straight blade through', () => {
    const d = createSwitch({ center: point(100, 50), variant: 'closed' }).toSVGPath()
    expect(d).toContain('M 85 50 L 115 50')
  })
})

describe('sources', () => {
  it('voltage source: circle + plus/minus glyphs + leads', () => {
    const v = voltageSource({ center: point(100, 50) })
    expect(v.width).toBeCloseTo(60, 6)
    expect(v.height).toBeCloseTo(36, 6)
    const d = v.toSVGPath()
    expect(d).toContain('M 70 50 L 82 50') // west lead (r = 18)
    expect(d).toContain('M 118 50 L 130 50') // east lead
    expect(d.split('A ').length - 1).toBe(2) // circle = 2 half-arcs
    expectPt(v.anchor('in'), 70, 50, 'in')
    expectPt(v.anchor('out'), 130, 50, 'out')
  })

  it('current source: the arrow goes from in to out', () => {
    const d = currentSource({ center: point(100, 50) }).toSVGPath()
    expect(d).toContain('M 90.1 50 L 109.9 50') // the shaft, 0.55·18 each way
    expect(d).toMatch(/L 109.9 50 L [\d.]+ 54.5$/) // and its head
  })

  it('voltage source: − is in and + is out, as ports and in the drawing', () => {
    const v = voltageSource({ center: point(100, 50) })
    expect([...v.portNames].sort()).toEqual([...VOLTAGE_SOURCE_PORTS].sort())
    expect(v.minus).toEqual(v.in)
    expect(v.plus).toEqual(v.out)
    const d = v.toSVGPath()
    expect(d).toContain('M 86.5 50 L 95.5 50 M 104.5 50 L 113.5 50 M 109 45.5 L 109 54.5')
  })

  it('both drive current the same way, so a branch may have either', () => {
    // Upward: out, and with it + and the arrow's tip, is at the top.
    for (const name of ['voltage source', 'current source'] as const) {
      const n = new Node({ shape: SHAPES[name], at: point(100, 100), rotate: -90 })
      expectPt(n.anchor('out'), 100, 70, name)
    }
    const v = new Node({ shape: SHAPES['voltage source'], at: point(100, 100), rotate: -90 })
    expectPt(v.anchor('+'), 100, 70, '+')
  })

  it('rotate 90 for vertical branches: ports follow', () => {
    const n = new Node({ shape: SHAPES['voltage source'], at: point(100, 100), rotate: 90 })
    // 'out' (local east) → visual south lead tip: height 36 → but box
    // rotates: out is at local (cx+30, cy) → rotated (cx, cy+30).
    expectPt(n.anchor('out'), 100, 130, 'out')
    expectPt(n.anchor('in'), 100, 70, 'in')
  })
})

describe('ground', () => {
  it('single in port at the north edge; three decreasing bars', () => {
    const g = ground({ center: point(100, 50) })
    expectPt(g.anchor('in'), 100, 41, 'in') // top = 50 − 18/2
    const d = g.toSVGPath()
    expect(d).toContain('M 100 41 L 100 48') // stub
    expect(d).toContain('M 88 48 L 112 48') // widest bar (w=24)
    expect(d.split('M ').length - 1).toBe(4) // stub + 3 bars
  })

  it('typo’d single-port names throw', () => {
    const g = ground({ center: point(0, 0) })
    expect(() => g.anchor('gnd')).toThrowError(AnchorError)
  })
})

describe('op amp (multi-port)', () => {
  const o = opAmp({ center: point(100, 50) })

  it('ports: − and + on the west edge, out at the east apex lead tip', () => {
    // pinOffset = 0.32·50 = 16
    expectPt(o.anchor('in-'), 70, 34, 'in-')
    expectPt(o.anchor('-'), 70, 34, '-')
    expectPt(o.anchor('in+'), 100 - 30, 66, 'in+')
    expectPt(o.anchor('+'), 70, 66, '+')
    expectPt(o.anchor('out'), 130, 50, 'out')
  })

  it('triangle body + input leads + output lead', () => {
    const d = o.toSVGPath()
    expect(d).toContain('M 80 25 L 80 75 L 120 50 Z') // triangle (body 40 wide)
    expect(d).toContain('M 70 34 L 80 34') // − input lead
    expect(d).toContain('M 70 66 L 80 66') // + input lead
    expect(d).toContain('M 120 50 L 130 50') // output lead
  })

  it('its signs are inside the triangle, clear of the sides', () => {
    for (const rotate of [0, 90, 180, -90]) {
      const body = [point(80, 25), point(80, 75), point(120, 50)].map((p) => p.rotateAround(o.center, rotate))
      const signs = rotated(o, rotate).toSVGPath().split(/(?=M )/).slice(4)
      expect(signs).toHaveLength(3)
      for (const p of signs.flatMap((s) => pathFromSVG(s).allPoints)) {
        body.forEach((a, i) => {
          const b = body[(i + 1) % 3]!
          expect(p.distanceTo(p.project(a, b)), `${rotate}°`).toBeGreaterThan(2)
        })
      }
    }
  })

  it('strict anchors: typo’d port throws, cardinals still work', () => {
    expect(() => o.anchor('in')).toThrowError(AnchorError) // ambiguous on op-amp
    expectPt(o.anchor('north'), 100, 25, 'north') // box cardinal
  })

  it('is a Node-usable registered shape', () => {
    const n = new Node({ shape: SHAPES['op amp'], at: point(100, 50) })
    expect(n.shape).toBeInstanceOf(OpAmp)
    expectPt(n.anchor('out'), 130, 50, 'out')
  })
})

describe('signs', () => {
  const bars = (d: string) =>
    d.split(/(?=M )/).map((s) => pathFromSVG(s)).filter((p) => p.allPoints.length === 2 && p.length < 12)

  it('stay upright when the symbol is turned', () => {
    for (const kind of [circuitShapes['voltage source'], circuitShapes['op amp'], iecCircuitShapes['op amp']]) {
      const flat = (rotate: number) =>
        bars(new Node({ shape: kind, at: point(0, 0), rotate }).toSVGPath()).filter((p) => {
          const [a, b] = p.allPoints as [Point, Point]
          return Math.abs(a.y - b.y) < 0.01
        }).length
      // A − is one level line and a + has another, whichever way the branch goes.
      for (const rotate of [0, 90, 180, -90]) expect(flat(rotate), `${kind.kindName} ${rotate}`).toBeGreaterThanOrEqual(2)
      expect(flat(37)).toBe(2 + Number(kind === iecCircuitShapes['op amp']))
    }
  })

  it('move with it', () => {
    const d = new Node({ shape: circuitShapes['voltage source'], at: point(0, 0), rotate: -90 }).toSVGPath()
    expect(d).toContain('M -4.5 9 L 4.5 9') // − below
    expect(d).toContain('M -4.5 -9 L 4.5 -9') // + above
  })
})

describe('the two standards', () => {
  const names = Object.keys(circuitShapes) as CircuitShapeName[]

  it('have the same names, ports and leads', () => {
    expect(Object.keys(iecCircuitShapes)).toEqual(names)
    for (const name of names) {
      const [a, b] = [circuitShapes[name], iecCircuitShapes[name]].map((kind) => kind({ center: point(0, 0) }) as PortedShape)
      expect(b!.portNames).toEqual(a!.portNames)
      for (const port of a!.portNames) expect(b!.anchor(port), `${name}.${port}`).toEqual(a!.anchor(port))
      expect(b!.width).toBe(a!.width)
    }
  })

  it('draw the same but for what they draw alike', () => {
    const differs = (options: object) => (name: CircuitShapeName) =>
      circuitShapes[name](options).toSVGPath() !== iecCircuitShapes[name](options).toSVGPath()
    const alike = ['capacitor', 'inductor', 'ground']
    expect(names.filter(differs({}))).toEqual(names.filter((n) => !alike.includes(n)))
    expect(differs({ variant: 'polarized' })('capacitor')).toBe(true)
    expect(differs({ variant: 'closed' })('switch')).toBe(true)
  })

  it('IEC sources have the line through them, or across', () => {
    expect(voltageSource({ standard: 'iec' }).toSVGPath()).toMatch(/M -18 0 L 18 0$/)
    expect(currentSource({ standard: 'iec' }).toSVGPath()).toMatch(/M 0 -18 L 0 18$/)
  })

  it('a symbol may be drawn the other way, and keeps it when moved', () => {
    const own = iecCircuitShapes.resistor({ standard: 'ansi' })
    expect(own.toSVGPath()).toBe(circuitShapes.resistor({ height: 20 }).toSVGPath())
    for (const name of names) {
      const s = iecCircuitShapes[name]({ center: point(5, 5) })
      const back = s.moveTo(point(90, 40)).resize(s.width, s.height).moveTo(point(5, 5))
      expect(back.toSVGPath(), name).toBe(s.toSVGPath())
    }
  })

  it('a picture changes standard by changing its set', () => {
    const draw = (shapes: typeof circuitShapes) =>
      picture({ shapes }).node('R', { shape: 'resistor', at: point(40, 20) }).toSVG({ width: 80, height: 40 })
    expect(draw(circuitShapes)).not.toContain('Z')
    expect(draw(iecCircuitShapes)).toContain('Z')
  })
})

describe('bounds', () => {
  it('take in what sticks out of the box, which the anchors stay on', () => {
    const led = diode({ center: point(0, 0), variant: 'led' })
    const open = createSwitch({ center: point(0, 0) })
    expect(led.bounds[1]).toBeCloseTo(-17.3, 6)
    expect(open.bounds[1]).toBeCloseTo(-14, 6)
    for (const s of [led, open]) {
      expect(s.bounds.filter((_, i) => i !== 1)).toEqual([-30, 30, 10])
      expectPt(s.anchor('north'), 0, -10, 'north')
      expect(s.contains(point(0, -12))).toBe(false)
    }
  })

  it('a ground of another height is drawn at that height', () => {
    for (const height of [9, 18, 60]) {
      const [, y0, , y1] = pathFromSVG(ground({ center: point(0, 0), height }).toSVGPath()).bounds
      expect((y1 - y0) / height).toBeCloseTo(17 / 18, 6)
    }
  })
})

describe('wiring helpers', () => {
  it('wire() chains endpoints with arrows OFF', () => {
    const pic = picture({ shapes: SHAPES })
      .node('R1', { shape: SHAPES['resistor'], at: point(100, 50) })
      .node('R2', { shape: SHAPES['resistor'], at: point(100, 150), rotate: 90 })
    wire(pic, ['R1.out', point(170, 50), point(170, 150), 'R2.out'])
    const svg = pic.toSVG({ width: 240, height: 220 })
    // Three wire segments, none with markers.
    expect(svg).not.toContain('marker-end')
    expect(svg).not.toContain('marker-start')
  })

  it('wire() options can override routing', () => {
    const pic = picture({ shapes: SHAPES })
      .node('A', { shape: SHAPES['resistor'], at: point(50, 50) })
      .node('B', { shape: SHAPES['resistor'], at: point(150, 120), rotate: 90 })
    wire(pic, ['A.out', 'B.in'], { routing: 'horizontal-vertical' })
    expect(pic.toSVG({ width: 200, height: 200 })).toContain('<path')
  })

  it('junctionDot is a small circle for pic.fill()', () => {
    const dot = junctionDot(point(50, 50))
    expect(dot.radius).toBe(2)
    expectPt(dot.center, 50, 50, 'center')
    const pic = picture({ shapes: SHAPES }).fill(junctionDot(point(50, 50)))
    expect(pic.toSVG({ width: 100, height: 100 })).toContain('<circle')
  })
})
