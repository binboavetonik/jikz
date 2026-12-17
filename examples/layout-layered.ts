import { picture } from '@ozan.e/jikz'
import { layered } from '@ozan.e/jikz/layout'
import { allShapes } from '@ozan.e/jikz/shapes'

export default function render(container: HTMLElement) {
  // Layered (Sugiyama) layout for DAGs: unlike tree(), a node may have
  // several parents. Ranks align into columns; `api` below has two.
  const pipeline = layered({
    edgeOptions: { arrowEnd: 'stealth' },
    grow: 'down',
    levelSep: 40,
    siblingSep: 24,
  })
    .node('config', { shape: allShapes['circle'], minWidth: 56, minHeight: 56 })
    .node('db', { shape: allShapes['circle'], minWidth: 40, minHeight: 40 })
    .node('cache', { shape: allShapes['circle'], minWidth: 40, minHeight: 40 })
    .node('api', { shape: allShapes['circle'], minWidth: 40, minHeight: 40 })
    .node('web', { shape: allShapes['circle'], minWidth: 40, minHeight: 40 })
    .edge('config', 'db')
    .edge('config', 'cache')
    .edge('db', 'api')
    .edge('cache', 'api')     // api has two parents
    .edge('api', 'web')
    .build()

  picture()
    .add(pipeline, {
      edges: { style: { stroke: '#94a3b8', strokeWidth: 1.2 } },
      nodes: { style: { stroke: '#2563eb', fill: '#dbeafe', strokeWidth: 1.5 } },
    })
    .mount(container, { fit: true, padding: 12 })
}
