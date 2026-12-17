import { picture } from '@ozan.e/jikz'
import { graph } from '@ozan.e/jikz/layout'
import { allShapes } from '@ozan.e/jikz/shapes'

export default function render(container: HTMLElement) {
  const g = graph()
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  for (const n of names) {
    g.node(n, { shape: allShapes['circle'], width: 32, height: 32, text: n.toUpperCase() })
  }

  // A cycle with chords — arbitrary graph, no hierarchy, no DAG. The
  // force engine is the "just make it readable" answer for this shape.
  const links: [string, string][] = [
    ['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e'],
    ['e', 'f'], ['f', 'g'], ['g', 'h'], ['h', 'a'],
    ['a', 'd'], ['b', 'e'], ['c', 'f'], ['d', 'g'],
  ]
  for (const [from, to] of links) g.edge(from, to, { arrowEnd: 'none' })

  const ring = g.force({ seed: 5, width: 280, height: 200, iterations: 200 }).build()

  picture()
    .add(ring, {
      edges: { style: { stroke: '#94a3b8', strokeWidth: 1.2 } },
      nodes: { style: { stroke: '#2563eb', fill: '#dbeafe', strokeWidth: 1.5 } },
    })
    .mount(container, { fit: true, padding: 8 })
}
