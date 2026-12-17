import { picture, line, point } from '@ozan.e/jikz'
import { bracePath, bracketPath } from '@ozan.e/jikz/decorations'

// TikZ's `decoration=brace`, and a square bracket. Both follow a path
// and stand on its left — for a line drawn from left to right, above
// it. `raise` keeps them clear of the line itself and `mirror` puts
// them on its other side.

export default function render(container: HTMLElement) {
  const pic = picture()
  const span = line(point(40, 80), point(280, 80))

  pic.draw(span, { style: { stroke: '#334155', strokeWidth: 2 } })

  pic.draw(bracePath(span, { raise: 8 }), {
    style: { stroke: '#2563eb' },
    label: { text: 'bracePath, raise 8', at: 'north', distance: 6, style: { fontSize: 11 } },
  })
  pic.draw(bracketPath(span, { raise: -24 }), {
    style: { stroke: '#dc2626' },
    label: { text: 'bracketPath, raise −24', at: 'south', distance: 6, style: { fontSize: 11 } },
  })

  pic.mount(container, { fit: true, padding: 14 })
}
