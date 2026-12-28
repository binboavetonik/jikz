import { picture, path, point } from '@ozan.e/jikz'

// Quadratic vs cubic Bézier with the same endpoints: the quadratic's
// single control point pulls the whole curve; the cubic's two let the
// ends aim independently. Control handles drawn dashed — the TikZ
// controls idiom made visible.

export default function render(container: HTMLElement) {
  const pic = picture()
  const A = point(40, 150)
  const B = point(280, 150)

  // quadratic: one control point above the midpoint
  const control = point(160, 30)
  const q = path().moveTo(A).quadraticTo(control, B)
  pic.draw(q, { style: { stroke: '#2563eb', strokeWidth: 2 } })
  pic.pen({ style: { stroke: '#93c5fd', dash: 'dashed' } })
    .moveTo(A).lineTo(control).lineTo(B)
  pic.draw(control, {
    style: { stroke: '#2563eb', strokeWidth: 2.5 },
    label: { text: 'quadratic — 1 control point', at: 'north', style: { fontSize: 10, fill: '#2563eb' } },
  })

  // cubic: two control points, ends aim up and down
  const C = point(40, 240)
  const D = point(280, 240)
  const control1 = point(100, 320)
  const control2 = point(230, 120)
  const cubic = path().moveTo(C).curveTo(control1, control2, D)
  pic.draw(cubic, { style: { stroke: '#dc2626', strokeWidth: 2 } })
  pic.pen({ style: { stroke: '#fca5a5', dash: 'dashed' } })
    .moveTo(C).lineTo(control1)
    .moveTo(D).lineTo(control2)
  pic.draw(control1, {
    style: { stroke: '#dc2626', strokeWidth: 2.5 },
    label: { text: 'cubic — 2 control points, independent ends', at: 'south', style: { fontSize: 10, fill: '#dc2626' } },
  })
  pic.draw(control2, { style: { stroke: '#dc2626', strokeWidth: 2.5 } })

  pic.mount(container, { fit: true, padding: 12 })
}
