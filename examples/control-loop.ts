import { picture, point, circle, basicShapes } from '@ozan.e/jikz'

// A feedback control loop, the block diagram of every control course.
// Blocks are nodes placed to the right of one another; the way back is
// one pen statement, whose corners the pen works out.

export default function render(container: HTMLElement) {
  const wire = { stroke: '#334155', strokeWidth: 1.5 }
  const pic = picture({
    shapes: basicShapes,
    every: { edge: { ...wire, arrowEnd: 'stealth' }, path: wire, node: { stroke: '#2563eb', fill: '#dbeafe', strokeWidth: 1.5 } },
  })

  const block = { shape: 'rectangle', height: 44, minWidth: 76, textStyle: { fill: '#0f172a', fontSize: 14 } } as const
  const sum = { shape: 'circle', width: 26, height: 26, text: '+', style: { stroke: '#334155', fill: '#ffffff' } } as const

  pic.node('compare', { ...sum, at: point(80, 60), text: '' })
  pic.node('controller', { ...block, rightOf: 'compare', distance: 44, text: '$C(s)$' })
  pic.node('disturb', { ...sum, rightOf: 'controller', distance: 40, text: '' })
  pic.node('plant', { ...block, rightOf: 'disturb', distance: 34, text: '$G(s)$' })
  const { x: plantX } = pic.resolve('plant')
  const tap = point(plantX + 80, 60)
  pic.node('sensor', { ...block, at: point((80 + tap.x) / 2, 145), text: '$H(s)$', style: { stroke: '#16a34a', fill: '#dcfce7' } })

  const label = (text: string) => ({ text, style: { fontSize: 14, fill: '#0f172a' } })
  pic.edge(point(20, 60), 'compare', { label: label('$r$') })
  pic.edge('compare', 'controller', { label: label('$e$') })
  pic.edge('controller', 'disturb', { label: label('$u$') })
  pic.edge('disturb', 'plant')
  pic.edge('plant', point(tap.x + 48, 60), { label: { ...label('$y$'), pos: 0.8 } })
  const { x: disturbX } = pic.resolve('disturb')
  pic.edge(point(disturbX, 8), 'disturb', { label: { ...label('$d$'), at: 'east' } })

  // What the output is, back to be compared
  pic.fill(circle(tap, 3), { style: { fill: '#334155' } })
  pic.pen({ style: { arrowEnd: 'stealth' } }).moveTo(tap).vhTo('sensor.east')
  pic.pen({ style: { arrowEnd: 'stealth' } }).moveTo('sensor.west').hvTo('compare.south')

  // The signs, just outside the circles
  const sign = (at: string, text: string, dx: number, dy: number) =>
    pic.text(pic.resolve(at).add(point(dx, dy)), text, { style: { fontSize: 13, fill: '#0f172a' } })
  sign('compare.west', '+', -8, 10)
  sign('compare.south', '−', 10, 9)
  sign('disturb.west', '+', -8, 10)
  sign('disturb.north', '+', -9, -8)

  const caption = { fontSize: 11, fill: '#64748b' }
  for (const [name, text] of [['controller', 'controller'], ['plant', 'plant'], ['sensor', 'sensor']] as const) {
    pic.text(pic.getNode(name)!.anchor('south'), text, { at: 'south', distance: 5, style: caption })
  }

  pic.mount(container, { fit: true, padding: 12 })
}
