import { picture, point } from '@ozan.e/jikz'
import { tree } from '@ozan.e/jikz/layout'
import { allShapes } from '@ozan.e/jikz/shapes'

export default function render(container: HTMLElement) {
  // tree() computes the layout; the outcomes name their nodes
  const t = tree({
    at: point(60, 120),
    anchor: 'root',
    grow: 'right',
    levelSep: 40, // border to border
    siblingSep: 34,
    nodeOptions: { shape: allShapes['circle'], minWidth: 36, minHeight: 36 },
  })
    .root({ name: 'start' })
      .child({ name: 'H' }).children([{ name: 'HH' }, { name: 'HT' }]).parent()
      .parent()
      .child({ name: 'T' }).children([{ name: 'TH' }, { name: 'TT' }])
    .build()

  const pic = picture({ shapes: allShapes })
  for (const n of t.nodes) {
    pic.node(n.name, { at: n.center, shape: 'circle', minWidth: 36, minHeight: 36, text: n.text, style: { stroke: '#334155', fill: '#f1f5f9', strokeWidth: 1.5 }, textStyle: { fontSize: 11 } })
  }

  const branches: [from: string, to: string][] = [['start', 'H'], ['start', 'T'], ['H', 'HH'], ['H', 'HT'], ['T', 'TH'], ['T', 'TT']]
  for (const [a, b] of branches)
    pic.edge(a, b, { arrowEnd: 'stealth', label: { text: '1/2', pos: 0.62 }, style: { stroke: '#64748b', strokeWidth: 1.2 } })

  pic.mount(container, { width: 340, height: 240 })
}
