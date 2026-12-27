import { picture, plot, polygon, line, point } from '@ozan.e/jikz'

// The statistics textbook figure: a normal curve with the right tail
// shaded — P(X > 1.5). The tail is a polygon: the density sampled on
// [1.5, 3.5], and the two points on the axis below its ends.

const PHI = (x: number) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI)

export default function render(container: HTMLElement) {
  const pic = picture()
  const xScale = 80, yScale = 220, xOff = 60, yBase = 230

  // axes
  pic.edge(point(20, yBase), point(400, yBase), { arrowEnd: 'stealth', style: { stroke: '#334155' } })
  pic.edge(point(xOff, yBase), point(xOff, 15), { arrowEnd: 'stealth', style: { stroke: '#334155' } })

  // the shaded tail first (under the curve), down to the axis at both ends
  const tail = plot((x) => -PHI(x), { domain: [1.5, 3.5], samples: 60, xScale, yScale, xOffset: xOff, yOffset: yBase })
  pic.filldraw(
    polygon([point(xOff + 1.5 * xScale, yBase), ...tail.points, point(xOff + 3.5 * xScale, yBase)]),
    { style: { stroke: 'none', fill: '#2563eb', fillOpacity: 0.3 } },
  )

  // The full curve on top. The domain is symmetric but xOff only
  // leaves room for 0.75σ to the left of the axis, so the left tail is
  // trimmed to what the frame can actually hold.
  pic.draw(plot((x) => -PHI(x), { domain: [-xOff / xScale + 0.25, 3.5], samples: 120, xScale, yScale, xOffset: xOff, yOffset: yBase }),
    { style: { stroke: '#2563eb', strokeWidth: 2 } })

  // tail boundary marker + area label
  const bx = xOff + 1.5 * xScale
  pic.draw(line(point(bx, yBase), point(bx, yBase - PHI(1.5) * yScale)),
    { style: { stroke: '#1e40af', strokeWidth: 1 } })
  pic.text(point(bx, yBase + 13), '1.5', { style: { fontSize: 10 } })
  pic.text(point(bx + 42, yBase - 40), '$P(X > 1.5)$', { style: { fontSize: 11 } })
  pic.text(point(xOff, yBase + 13), '0', { style: { fontSize: 10 } })

  pic.mount(container, { fit: true, padding: 14 })
}
