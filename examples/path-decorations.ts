import { picture, line, circle, rect, point } from '@ozan.e/jikz'
import { snakePath, zigzagPath, coilPath, randomStepsPath, bumpsPath } from '@ozan.e/jikz/decorations'

// TikZ's `decorate`: every decoration begins and ends where its guide
// does, and on a guide with corners it fits each side by itself.

export default function render(container: HTMLElement) {
  const base = (y: number) => line(point(20, y), point(320, y))

  picture()
    .draw(snakePath(base(40),  { amplitude: 6, segmentLength: 18 }), { style: { stroke: '#2563eb', strokeWidth: 1.5 } })
    .draw(zigzagPath(base(90), { amplitude: 6, segmentLength: 14 }), { style: { stroke: '#16a34a', strokeWidth: 1.5 } })
    .draw(coilPath(base(140),  { amplitude: 8 }),                    { style: { stroke: '#dc2626', strokeWidth: 1.5 } })
    // Round shapes: a cloud of bumps, a wavy ring, and a box as if drawn by hand.
    .filldraw(bumpsPath(rect(26, 188, 78, 50), { amplitude: 9, segmentLength: 36 }), { style: { stroke: '#64748b', fill: '#f1f5f9' } })
    .draw(snakePath(circle(point(170, 213), 28)),                    { style: { stroke: '#9333ea', strokeWidth: 1.5 } })
    .draw(randomStepsPath(rect(236, 188, 78, 50), { amplitude: 2 }), { style: { stroke: '#0f172a', roundedCorners: 3 } })
    .mount(container, { width: 340, height: 264 })
}
