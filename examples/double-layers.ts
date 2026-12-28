import { line, circle, point } from '@ozan.e/jikz'
import { SVGRenderer } from '@ozan.e/jikz/svg'

export default function render(container: HTMLElement) {
  const center = point(150, 80)
  const r = new SVGRenderer()
  r.defineLayers(['background', 'main', 'foreground'])

  r.setLayer('background')
  r.renderCircle(circle(center, 60), { style: { fill: '#fef3c7', stroke: 'none' } })

  // main layer (default): double line through the scene
  r.renderLine(line(point(30, 80), point(270, 80)), {
    style: { stroke: '#334155', strokeWidth: 1.5, doubleLine: { gap: 3.5 } },
  })

  r.onLayer('foreground', () => {
    r.renderCircle(circle(center, 8), { style: { fill: '#dc2626', stroke: 'none' } })
  })

  r.builder.mount(container, { width: 300, height: 160 })
}
