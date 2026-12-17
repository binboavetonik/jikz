import { point } from '@ozan.e/jikz'
import { chain } from '@ozan.e/jikz/layout'
import { allShapes } from '@ozan.e/jikz/shapes'
import { SVGRenderer } from '@ozan.e/jikz/svg'

export default function render(container: HTMLElement) {
  const { nodes, edges } = chain({ at: point(40, 50), sep: 46, edgeOptions: { arrowEnd: 'stealth' } })
    .node({ text: 'q0', shape: allShapes['circle'], width: 40, height: 40 })
    .node({ text: 'q1', shape: allShapes['circle'], width: 40, height: 40 })
    .going('below')
    .node({ text: 'q2', shape: allShapes['circle'], width: 40, height: 40 })
    .going('right')
    .node({ text: 'q3', shape: allShapes['circle'], width: 40, height: 40 })
    .build()

  const r = new SVGRenderer()
  for (const e of edges) r.renderEdge(e, { style: { stroke: '#64748b' } })
  for (const n of nodes) r.renderNode(n, { style: { stroke: '#2563eb', fill: '#dbeafe', strokeWidth: 1.5 } })
  r.builder.mount(container, { width: 340, height: 180 })
}
