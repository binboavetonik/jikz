import { picture, point, type NodeOptions } from '@ozan.e/jikz'
import { circuit, iecCircuit } from '@ozan.e/jikz/circuits'

export default function render(container: HTMLElement) {
  const pic = picture({ every: { node: { stroke: '#0f172a', strokeWidth: 1.6 }, text: { fontSize: 10 } } })

  // The same builders, names and ports in two standards: `circuit` draws
  // ANSI/IEEE symbols, `iecCircuit` those of IEC 60617. In both, a typo
  // in a name or a variant is a compile error.
  for (const [title, kit, top] of [['ANSI', circuit, 20], ['IEC', iecCircuit, 222]] as const) {
    const cells: [options: NodeOptions, label: string][] = [
      [kit.resistor(), 'resistor'],
      [kit.inductor(), 'inductor'],
      [kit.capacitor(), 'capacitor'],
      [kit.capacitor({ variant: 'polarized' }), 'polarized'],
      [kit.ground(), 'ground'],
      [kit.diode(), 'diode'],
      [kit.diode({ variant: 'zener' }), 'Zener'],
      [kit.diode({ variant: 'led' }), 'LED'],
      [kit.switch(), 'switch'],
      [kit.switch({ variant: 'closed' }), 'closed'],
      [kit.voltageSource(), 'voltage source'],
      [kit.currentSource(), 'current source'],
      [kit.opAmp(), 'op amp'],
    ]
    pic.text(point(20, top), title, { anchor: 'west', style: { fontSize: 13, fontWeight: 'bold' } })
    cells.forEach(([options, label], i) => {
      const at = point(55 + (i % 5) * 90, top + 30 + Math.floor(i / 5) * 55)
      pic.node(`${title}${i}`, { ...options, at })
      pic.text(at, label, { at: 'south', distance: i < 10 ? 13 : 28 })
    })
  }

  pic.mount(container, { width: 470, height: 415 })
}
