import { picture, point } from '@ozan.e/jikz'
import { allShapes } from '@ozan.e/jikz/shapes'

export default function render(container: HTMLElement) {
  const pic = picture({ shapes: allShapes })

  pic.node('A', { at: point(50, 60),  shape: 'circle', width: 36, height: 36, text: 'A' })
  pic.node('B', { at: point(200, 60), shape: 'circle', width: 36, height: 36, text: 'B' })
  pic.node('C', { at: point(360, 60), shape: 'circle', width: 36, height: 36, text: 'C' })

  pic.edge('A', 'B', { arrowEnd: 'stealth', bend: 35, label: 'bend left', style: { stroke: '#2563eb' } })
  pic.edge('B', 'A', { arrowEnd: 'stealth', bend: 35, style: { stroke: '#94a3b8', dash: 'dashed' } })
  pic.edge('B', 'C',
    { arrowEnd: 'stealth', out: 315, in: 225, label: { text: 'out 315 / in 225' }, style: { stroke: '#7c3aed' } })
  pic.edge('C', 'C', { arrowEnd: 'stealth', loop: 'above', style: { stroke: '#dc2626' } })

  pic.mount(container, { fit: true, padding: 14 })
}
