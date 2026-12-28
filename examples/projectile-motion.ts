import { picture, point, line, arc, circle, plot } from '@ozan.e/jikz'

// A ball thrown at 20 m/s: drag the slider to change the angle. The
// arrows are its velocity at equal times, and the dashed curve is the
// other angle that lands in the same place.

const V = 20 // m/s
const G = 9.81
const SCALE = 8.4 // px per metre
const ARROW = 2.4 // px per m/s

export default function render(container: HTMLElement) {
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = '10'
  slider.max = '80'
  slider.value = '60'
  slider.style.width = '100%'
  slider.setAttribute('aria-label', 'Launch angle')
  const out = document.createElement('div')
  container.append(slider, out)

  const draw = (degrees: number) => {
    out.innerHTML = ''
    const pic = picture()
    const O = point(36, 206)

    const flight = (angle: number) => {
      const vx = V * Math.cos((angle * Math.PI) / 180)
      const vy = V * Math.sin((angle * Math.PI) / 180)
      const time = (2 * vy) / G
      return {
        vx, vy, time,
        range: vx * time,
        at: (t: number) => O.add(point(vx * t * SCALE, -(vy * t - (G * t * t) / 2) * SCALE)),
      }
    }
    const curve = (f: ReturnType<typeof flight>) =>
      plot((x) => -(x * f.vy) / f.vx + (G * x * x) / (2 * f.vx * f.vx), {
        domain: [0, f.range], xScale: SCALE, yScale: SCALE, xOffset: O.x, yOffset: O.y,
      })

    const f = flight(degrees)
    pic.draw(line(point(16, O.y), point(404, O.y)), { style: { stroke: '#334155', strokeWidth: 1.6 } })
    if (degrees !== 45) pic.draw(curve(flight(90 - degrees)), { style: { stroke: '#94a3b8', dash: 'dashed' } })
    pic.draw(curve(f), { style: { stroke: '#2563eb', strokeWidth: 2.4 } })

    for (const share of [0, 0.25, 0.5, 0.75]) {
      const t = share * f.time
      const at = f.at(t)
      pic.edge(at, at.add(point(f.vx * ARROW, -(f.vy - G * t) * ARROW)), {
        arrowEnd: 'stealth', style: { stroke: '#dc2626', strokeWidth: 1.8 },
      })
      pic.filldraw(circle(at, 4.5), { style: { fill: '#fbbf24', stroke: '#b45309' } })
    }
    pic.draw(arc(O, 24, -degrees, 0), { style: { stroke: '#64748b' } })

    const height = (f.vy * f.vy) / (2 * G)
    pic.text(point(210, 226), `at ${degrees}°: ${f.range.toFixed(1)} m far, ${height.toFixed(1)} m high, ${f.time.toFixed(1)} s in the air`,
      { style: { fontSize: 12, fill: '#334155' } })
    pic.mount(out, { width: 420, height: 240 })
  }

  slider.addEventListener('input', () => draw(Number(slider.value)))
  draw(Number(slider.value))
}
