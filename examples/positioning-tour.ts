import { picture, point } from '@ozan.e/jikz'
import { allShapes } from '@ozan.e/jikz/shapes'

// TikZ's positioning library: place nodes relative to other nodes —
// no coordinates past the seed. rightOf, below, … are TikZ's right=of,
// and `distance` is its node distance, from border to border.

export default function render(container: HTMLElement) {
  const pic = picture({ shapes: allShapes })
  const st = { stroke: '#334155', fill: '#f1f5f9', strokeWidth: 1.5 }

  // seed + relative placement: each new node derives from the previous
  pic.node('api', { at: point(60, 40), shape: 'rectangle', text: 'api', style: st })
  pic.node('worker', { rightOf: 'api', distance: 40, shape: 'rectangle', text: 'worker', style: st })
  pic.node('queue', { below: 'api', distance: 30, shape: 'cylinder', text: 'queue', width: 54, height: 44, style: st })

  // a whole row, each day right of the one before
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
  days.forEach((day, i) => {
    const place = i === 0 ? { at: point(50, 170) } : { rightOf: days[i - 1]!, distance: 12 }
    pic.node(day, { ...place, shape: 'rounded rectangle', shapeOptions: { cornerRadius: 6 }, text: day, style: st })
  })

  // edges ride the names — positions resolved, wiring by name
  pic.edge('api', 'worker', { arrowEnd: 'stealth', style: { stroke: '#64748b' } })
  pic.edge('api', 'queue', { arrowEnd: 'stealth', style: { stroke: '#64748b' } })
  pic.edge('queue', 'worker', { arrowEnd: 'stealth', bend: -15, style: { stroke: '#94a3b8', dash: 'dashed' } })

  pic.mount(container, { fit: true, padding: 14 })
}
