import { picture, point } from '@ozan.e/jikz'
import { gates } from '@ozan.e/jikz/gates'
import { junctionDot, wire } from '@ozan.e/jikz/circuits'

export default function render(container: HTMLElement) {
  const pic = picture()

  // Majority of three: AB + BC + AC. `inputs` says how many a gate has;
  // its ports are in1, in2, … from the top.
  const pairs = [['A', 'B'], ['B', 'C'], ['A', 'C']] as const
  pairs.forEach((_, i) => pic.node(`G${i}`, gates.and({ at: point(150, 45 + i * 70) })))
  pic.node('M', gates.or({ at: point(270, 115), inputs: 3 }))

  // One rail per signal, with a tap for each gate that reads it.
  const rails = { A: 30, B: 50, C: 70 }
  for (const [name, x] of Object.entries(rails)) {
    pic.text(point(x, 12), name)
    const taps = pairs.flatMap((pair, i) => pair.flatMap((s, k) => (s === name ? [`G${i}.in${k + 1}`] : [])))
    const last = taps[taps.length - 1]!
    wire(pic, [point(x, 22), point(x, pic.resolve(last).y), last])
    for (const tap of taps.slice(0, -1)) {
      const at = point(x, pic.resolve(tap).y)
      wire(pic, [at, tap])
      pic.fill(junctionDot(at))
    }
  }

  // The products go in from the top, the middle and the bottom.
  for (const i of [0, 2]) {
    const [from, to] = [pic.resolve(`G${i}.out`), pic.resolve(`M.in${i + 1}`)]
    wire(pic, [from, point(210, from.y), point(210, to.y), to])
  }
  wire(pic, ['G1.out', 'M.in2'])
  wire(pic, ['M.out', point(325, 115)])
  pic.text(point(329, 115), 'Majority', { at: 'east' })

  pic.mount(container, { width: 400, height: 215 })
}
