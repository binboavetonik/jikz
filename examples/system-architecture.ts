import { picture } from '@ozan.e/jikz'
import { layered } from '@ozan.e/jikz/layout'
import { allShapes } from '@ozan.e/jikz/shapes'

// The boxes and arrows of a design document. Only what talks to what is
// written down: the layout places the services, keeps the lines apart
// and draws each group round its members.

const { rectangle, cylinder, cloud, ellipse } = allShapes
const PAINT: [names: string[], fill: string, stroke: string][] = [
  [['web', 'mobile', 'cdn'], '#f1f5f9', '#475569'],
  [['gateway', 'auth', 'orders', 'mailer'], '#dbeafe', '#2563eb'],
  [['users', 'sales'], '#dcfce7', '#16a34a'],
  [['queue'], '#ffedd5', '#ea580c'],
]

export default function render(container: HTMLElement) {
  const service = { shape: rectangle, minWidth: 78, minHeight: 32 }
  const store = { shape: cylinder, minWidth: 74, minHeight: 48 }

  const system = layered({ grow: 'right', levelSep: 46, siblingSep: 26, clusterPadding: 16, edgeOptions: { arrowEnd: 'stealth' } })
    .node('web', { ...service, text: 'Web app' })
    .node('mobile', { ...service, text: 'Mobile app' })
    .node('cdn', { shape: cloud, text: 'CDN', minWidth: 78, minHeight: 50 })
    .node('gateway', { ...service, text: 'API gateway' })
    .node('auth', { ...service, text: 'Auth' })
    .node('orders', { ...service, text: 'Orders' })
    .node('queue', { shape: ellipse, text: 'Queue', minWidth: 78, minHeight: 34 })
    .node('users', { ...store, text: 'Users' })
    .node('sales', { ...store, text: 'Orders DB' })
    .node('mailer', { ...service, text: 'Mailer' })
    .edge('web', 'cdn')
    .edge('web', 'gateway')
    .edge('mobile', 'gateway')
    .edge('gateway', 'auth')
    .edge('gateway', 'orders')
    .edge('auth', 'users')
    .edge('orders', 'sales')
    .edge('orders', 'queue')
    .edge('queue', 'mailer')
    .cluster('services', ['auth', 'orders'], { label: 'services' })
    .cluster('data', ['users', 'sales'], { label: 'data' })
    .build()

  const pic = picture({ every: { edge: { stroke: '#64748b', strokeWidth: 1.3 }, node: { strokeWidth: 1.4 } } })
  // The groups and lines first, then the nodes in their colours
  pic.add({ ...system, nodes: [] }, {
    clusters: {
      style: { fill: '#f8fafc', stroke: '#94a3b8', dash: 'dashed', roundedCorners: 8 },
      textStyle: { fill: '#64748b', fontSize: 11 },
    },
  })
  for (const [names, fill, stroke] of PAINT) {
    pic.add(system.nodes.filter((n) => names.includes(n.name ?? '')), {
      nodes: { style: { fill, stroke }, textStyle: { fontSize: 12, fill: '#0f172a' } },
    })
  }
  pic.mount(container, { fit: true, padding: 12 })
}
