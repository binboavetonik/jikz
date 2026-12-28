import { picture, point, rect, circle, basicShapes } from '@ozan.e/jikz'

// An LSTM cell. The state C runs along the top, where one gate makes it
// forget and another adds to it; the lower line is the last output
// joined with the new input, which every gate reads.

const TOP = 60
const BUS = 215

export default function render(container: HTMLElement) {
  const wire = { stroke: '#334155', strokeWidth: 1.6, roundedCorners: 8 }
  const pic = picture({ shapes: basicShapes, every: { edge: wire, path: wire, node: { stroke: '#334155', strokeWidth: 1.3 } } })

  pic.filldraw(rect(70, 28, 380, 210), { style: { fill: '#f0fdf4', stroke: '#16a34a', roundedCorners: 16 } })

  // Where the lines come in and go out
  const stateIn = point(30, TOP)
  const stateOut = point(492, TOP)
  const hiddenIn = point(30, BUS)
  const hiddenOut = point(492, BUS)
  const newInput = point(95, 272)

  const layer = (name: string, x: number, y: number, text: string) =>
    pic.node(name, { at: point(x, y), text, shape: 'rectangle', width: 40, height: 24, style: { fill: '#fef08a' }, textStyle: { fontSize: 13 } })
  const pointwise = (name: string, x: number, y: number, text: string) =>
    pic.node(name, { at: point(x, y), text, shape: 'circle', width: 22, height: 22, style: { fill: '#fbcfe8' }, textStyle: { fontSize: 14 } })

  layer('forget', 130, 172, '$\\sigma$')
  layer('input', 195, 172, '$\\sigma$')
  layer('candidate', 255, 172, 'tanh')
  layer('output', 320, 172, '$\\sigma$')
  pointwise('keep', 130, TOP, '×')
  pointwise('scale', 255, 118, '×')
  pointwise('add', 255, TOP, '+')
  pic.node('squash', { at: point(400, 95), text: 'tanh', shape: 'ellipse', width: 44, height: 22, style: { fill: '#fbcfe8' }, textStyle: { fontSize: 12 } })
  pointwise('emit', 400, 140, '×')

  // The state
  pic.edge(stateIn, 'keep', { arrowEnd: 'stealth' })
  pic.edge('keep', 'add', { arrowEnd: 'stealth' })
  pic.edge('add', stateOut, { arrowEnd: 'stealth' })

  // The last output and the new input, read by all four layers
  pic.pen().moveTo(hiddenIn).lineTo(320, BUS).lineTo('output.south')
  pic.pen().moveTo(newInput).lineTo(newInput.x, BUS).lineTo(115, BUS)
  for (const name of ['forget', 'input', 'candidate', 'output']) {
    const { x } = pic.resolve(name)
    pic.edge(point(x, name === 'output' ? BUS - 14 : BUS), name, { arrowEnd: 'stealth' })
    if (name !== 'output') pic.fill(circle(point(x, BUS), 2.6), { style: { fill: '#334155' } })
  }

  // The gates
  pic.edge('forget', 'keep', { arrowEnd: 'stealth', label: { text: '$f_t$', at: 'east' } })
  pic.pen({ style: { arrowEnd: 'stealth' } }).moveTo('input.north').vhTo('scale.west').label('$i_t$', { pos: 0.22, at: 'west' })
  pic.edge('candidate', 'scale', { arrowEnd: 'stealth', label: { text: '$\\tilde C_t$', at: 'east' } })
  pic.edge('scale', 'add', { arrowEnd: 'stealth' })
  pic.pen({ style: { arrowEnd: 'stealth' } }).moveTo('output.north').vhTo('emit.west').label('$o_t$', { pos: 0.15, at: 'west' })

  // The output: a squashed copy of the state, let through by its gate
  const tap = point(400, TOP)
  pic.edge(tap, 'squash', { arrowEnd: 'stealth' })
  pic.fill(circle(tap, 2.6), { style: { fill: '#334155' } })
  pic.edge('squash', 'emit', { arrowEnd: 'stealth' })
  pic.pen({ style: { arrowEnd: 'stealth' } }).moveTo('emit.south').vhTo(hiddenOut)

  const label = { style: { fontSize: 15 } }
  pic.text(stateIn, '$C_{t-1}$', { at: 'west', distance: 5, ...label })
  pic.text(stateOut, '$C_t$', { at: 'east', distance: 5, ...label })
  pic.text(hiddenIn, '$h_{t-1}$', { at: 'west', distance: 5, ...label })
  pic.text(hiddenOut, '$h_t$', { at: 'east', distance: 5, ...label })
  pic.text(newInput, '$x_t$', { at: 'south', distance: 5, ...label })

  pic.mount(container, { fit: true, padding: 12 })
}
