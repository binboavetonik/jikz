import { fillPatterns, picture, rect, point } from '@ozan.e/jikz'

export default function render(container: HTMLElement) {
  const pic = picture()
  Object.entries(fillPatterns).forEach(([name, fillPattern], i) => {
    const x = 20 + (i % 4) * 120
    const y = 20 + Math.floor(i / 4) * 92
    pic.filldraw(rect(x, y, 100, 60), { style: { stroke: '#334155', fillPattern } })
    pic.text(point(x + 50, y + 74), name, { style: { fontSize: 10 } })
  })

  pic.mount(container, { fit: true, padding: 12 })
}
