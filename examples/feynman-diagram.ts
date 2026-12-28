import { picture, point, line, circle } from '@ozan.e/jikz'
import { snakePath, coilPath, markPath } from '@ozan.e/jikz/decorations'

// An electron and a positron meet, and leave as a quark, an antiquark
// and a gluon. The kinds of line are decorations: a photon is a snake, a
// gluon a coil, and matter a line with an arrow on it, which runs
// backwards in time for antimatter.

const INK = { stroke: '#0f172a', strokeWidth: 1.6 }

export default function render(container: HTMLElement) {
  const pic = picture({ every: { text: { fontSize: 16 } } })

  const electron = point(30, 30)
  const positron = point(30, 190)
  const meet = point(120, 110)
  const part = point(240, 110)
  const quark = point(370, 30)
  const antiquark = point(370, 190)
  const radiate = part.toward(quark, 0.45)
  const gluon = point(370, 118)

  const fermion = (from: typeof meet, to: typeof meet, at = 0.55) =>
    pic.draw(markPath(line(from, to), { mark: 'stealth', at, scale: 1.3 }), { style: INK })

  fermion(electron, meet)
  fermion(meet, positron)
  fermion(part, quark, 0.24)
  fermion(antiquark, part)

  pic.draw(snakePath(line(meet, part), { amplitude: 6, segmentLength: 20 }), { style: { ...INK, stroke: '#2563eb' } })
  pic.draw(coilPath(line(radiate, gluon), { amplitude: 6, segmentLength: 10, aspect: 0.8 }), { style: { ...INK, stroke: '#dc2626' } })
  for (const vertex of [meet, part, radiate]) pic.fill(circle(vertex, 3), { style: { fill: '#0f172a' } })

  pic.text(electron, '$e^-$', { at: 'west' })
  pic.text(positron, '$e^+$', { at: 'west' })
  pic.text(meet.toward(part, 0.5), '$\\gamma$', { at: 'north', distance: 12, style: { fill: '#2563eb' } })
  pic.text(quark, '$q$', { at: 'east' })
  pic.text(gluon, '$g$', { at: 'east', style: { fill: '#dc2626' } })
  pic.text(antiquark, '$\\bar q$', { at: 'east' })

  pic.edge(point(150, 214), point(250, 214), {
    arrowEnd: 'stealth', style: { stroke: '#94a3b8' },
    label: { text: 'time', at: 'south', style: { fontSize: 11, fill: '#64748b' } },
  })

  pic.mount(container, { fit: true, padding: 12 })
}
