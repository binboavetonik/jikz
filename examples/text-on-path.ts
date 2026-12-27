import { picture, point, arc } from '@ozan.e/jikz'
import { textAlongPath } from '@ozan.e/jikz/decorations'

// TikZ's decorations.text: text rides a path via SVG <textPath>, so it
// stays selectable, crisp type. anchor: 'middle' centers on the path
// midpoint; side: 'right' flips to the other side of the guide.

export default function render(container: HTMLElement) {
  const pic = picture()

  // Around a full circle, from the bottom clockwise, so that its middle
  // is the top.
  const ring = arc(point(120, 110), 70, 90, 450)
  pic.draw(ring, { style: { stroke: '#cbd5e1', dash: 'dashed' } })
  pic.draw(
    textAlongPath(ring, 'text along a circular path', {
      anchor: 'middle',
      fontSize: 13,
      color: '#334155',
    })
  )

  // Along an arc, on the reverse side so it reads inside the bend —
  // the guide accepts any outline (Arc, Circle, shapes), not just Path.
  const bend = arc(point(330, 90), 55, 20, 160)
  pic.draw(bend, { style: { stroke: '#2563eb', strokeWidth: 1.5 } })
  pic.draw(
    textAlongPath(bend, 'inside the bend', {
      anchor: 'middle',
      side: 'right',
      fontSize: 12,
      color: '#2563eb',
    })
  )

  pic.mount(container, { fit: true, padding: 26 })
}
