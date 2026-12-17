import { picture } from '@ozan.e/jikz'
import { layered } from '@ozan.e/jikz/layout'
import { allShapes } from '@ozan.e/jikz/shapes'

export default function render(container: HTMLElement) {
  const g = layered({ edgeOptions: { arrowEnd: 'stealth' }, grow: 'down', siblingSep: 26, levelSep: 40, clusterPadding: 14 })
    .node('req', { shape: allShapes['rectangle'], text: 'request', minWidth: 74 })
    .node('auth', { shape: allShapes['rectangle'], text: 'auth', minWidth: 66 })
    .node('rate', { shape: allShapes['rectangle'], text: 'rate limit', minWidth: 66 })
    .node('route', { shape: allShapes['rectangle'], text: 'route', minWidth: 66 })
    .node('svc', { shape: allShapes['rectangle'], text: 'service', minWidth: 74 })
    .node('log', { shape: allShapes['rectangle'], text: 'audit log', minWidth: 74 })
    .edge('req', 'auth')
    .edge('auth', 'rate')
    .edge('rate', 'route')
    .edge('route', 'svc')
    .edge('req', 'log') // bypasses the gateway entirely
    .edge('log', 'svc')
    // An endpoint may name a cluster: this one stops at the box.
    .cluster('policy', ['auth', 'rate'], { label: 'policy', grow: 'right' })
    // Clusters nest: name a cluster in another's member list.
    .cluster('gateway', ['policy', 'route'], { label: 'gateway' })
    .build()

  // add() draws the clusters first, outermost at the bottom, each with
  // its label; then the edges, and the nodes on top. A cluster goes by
  // its name like a node: edge('log', 'gateway') would stop at the box.
  picture()
    .add(g, {
      clusters: {
        style: { stroke: '#94a3b8', fill: '#e2e8f0', fillOpacity: 0.5, dash: 'dashed', roundedCorners: 6 },
        textStyle: { fill: '#64748b' },
      },
      edges: { style: { stroke: '#64748b' } },
      nodes: { style: { stroke: '#0f172a', fill: '#ffffff', strokeWidth: 1.4 } },
    })
    .mount(container, { fit: true, padding: 14 })
}
