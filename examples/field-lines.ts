import { picture, point, polar, rect, polylinePath, basicShapes, type Point } from '@ozan.e/jikz'
import { markPath } from '@ozan.e/jikz/decorations'

// The electric field of two charges. Each line starts at the positive
// one and is followed step by step in the direction of the field, which
// is all that a field line is. Change a charge, or add one.

const CHARGES = [
  { at: point(140, 120), q: 1 },
  { at: point(300, 120), q: -1 },
]
const LINES = 18 // for a charge of 1
const RADIUS = 13
const FRAME = rect(0, 0, 440, 240)

/** The direction of the field at p. */
function direction(p: Point): Point {
  let sum = point(0, 0)
  for (const { at, q } of CHARGES) {
    const away = p.sub(at)
    sum = sum.add(away.scale(q / away.length ** 3))
  }
  return sum.scale(1 / sum.length)
}

function follow(start: Point): Point[] {
  const points = [start]
  let p = start
  while (points.length < 600) {
    const near = Math.min(...CHARGES.map(({ at }) => p.distanceTo(at)))
    if (near < RADIUS - 1 || near > 4000) break
    // Short steps where the field turns fast; look half a step ahead
    const step = Math.max(1.5, near / 12)
    p = p.add(direction(p.add(direction(p).scale(step / 2))).scale(step))
    points.push(p)
  }
  return points
}

export default function render(container: HTMLElement) {
  const pic = picture({ shapes: basicShapes })

  pic.scope({ clip: FRAME }, (s) => {
    for (const { at, q } of CHARGES) {
      if (q < 0) continue
      const count = Math.round(LINES * q)
      for (let i = 0; i < count; i++) {
        const path = polylinePath(follow(at.add(polar(((i + 0.5) * 360) / count, RADIUS))))
        // An arrow on the way out, and on a long line one on the way in
        const out = Math.min(0.5, 58 / path.length)
        s.draw(markPath(path, { mark: 'stealth', at: out < 0.2 ? [out, 1 - out] : out }), {
          style: { stroke: '#475569', strokeWidth: 1.2 },
        })
      }
    }
  })
  CHARGES.forEach(({ at, q }, i) => {
    const [fill, stroke] = q > 0 ? ['#fecaca', '#dc2626'] : ['#bfdbfe', '#2563eb']
    pic.node(`charge-${i}`, {
      at, shape: 'circle', width: 2 * RADIUS, height: 2 * RADIUS, text: q > 0 ? '+' : '−',
      style: { fill, stroke, strokeWidth: 1.6 }, textStyle: { fontSize: 18, fill: stroke },
    })
  })

  pic.mount(container, { width: FRAME.width, height: FRAME.height })
}
