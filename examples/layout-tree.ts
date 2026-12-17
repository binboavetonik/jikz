import { point, picture } from '@ozan.e/jikz'
import { tree } from '@ozan.e/jikz/layout'

export default function render(container: HTMLElement) {
  // A layout joins the picture with add(). The tree's name names its
  // nodes by their place, as in TikZ: 'org' is the CEO, 'org-1' the CTO,
  // 'org-1-2' QA. 'org-1-2.north' and edge('org-1-2', 'org-2') then work
  // as on any node declared with pic.node().
  const org = tree({
    name: 'org',
    at: point(220, 35),
    anchor: 'root', // the CEO goes there; by default, the top left corner
    grow: 'down',
    edgeOptions: { arrowEnd: 'stealth' },
  })
    .root('CEO')
      .child('CTO')
        .children(['Eng', 'QA'])
        .parent()
      .child('CFO')
    .build()

  picture()
    .add(org, {
      nodes: { style: { stroke: '#16a34a', fill: '#dcfce7', strokeWidth: 1.5 } },
      edges: { style: { stroke: '#64748b' } },
    })
    .mount(container, { width: 440, height: 200 })
}
