import { picture, point } from '@ozan.e/jikz'

// vhTo stairs: a step-function outline as ONE pen statement. vhTo is
// TikZ's |- (vertical then horizontal), so a histogram silhouette is
// one vhTo per bin — no corner coordinates computed.

const SAMPLES = [30, 55, 42, 70, 61, 85, 50]

export default function render(container: HTMLElement) {
  const pic = picture()
  const x0 = 40, yBase = 190, binW = 52, yScale = 1.8

  // the step outline: up or down to the bin's height, then across it
  const pen = pic.pen({ style: { stroke: '#2563eb', strokeWidth: 2, fill: '#dbeafe', fillOpacity: 0.6 }, mode: 'filldraw' })
    .moveTo(x0, yBase)
  let x = x0
  for (const v of SAMPLES) {
    pen.vhTo(point(x + binW, yBase - v * yScale))
    x += binW
  }
  pen.lineTo(x, yBase).close() // back down to the axis and close

  // axis + faint bin guides
  pic.edge(point(20, yBase), point(430, yBase), { arrowEnd: 'stealth', style: { stroke: '#334155' } })
  SAMPLES.forEach((_v, i) => {
    pic.text(point(x0 + i * binW + binW / 2, yBase + 14), `b${i + 1}`, { style: { fontSize: 9, fill: '#64748b' } })
  })

  pic.mount(container, { width: 450, height: 220 })
}
