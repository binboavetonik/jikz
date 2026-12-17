import { circle, picture, point, type GradientSpec } from '@ozan.e/jikz'
import { star } from '@ozan.e/jikz/shapes'

// Clipping: a gradient burst clipped to a star silhouette, next to the
// unclipped pair. The clip spec is plain data on the style — it
// compiles to a <clipPath> def in the SVG string, so it works in
// Node/SSR output exactly as in the browser.

export default function render(container: HTMLElement) {
  const pic = picture()
  const starAt = (x: number, y: number) => star({ center: point(x, y), width: 160, pointRatio: 80 / 34 })
  const burst: GradientSpec = {
    type: 'radial',
    stops: [
      { offset: 0, color: '#fbbf24' },
      { offset: 1, color: '#dc2626' },
    ],
  }

  // clipped: the gradient circle exists only inside the star
  pic.filldraw(circle(point(120, 110), 80), {
    style: {
      gradient: burst,
      clip: starAt(120, 110),
    },
  })
  pic.draw(starAt(120, 110), { style: { stroke: '#334155', strokeWidth: 1.5 } })
  pic.text(point(120, 215), 'clipped to the star', { style: { fontSize: 10 } })

  // unclipped reference: same gradient circle, star only stroked
  pic.filldraw(circle(point(330, 110), 80), { style: { gradient: burst } })
  pic.draw(starAt(330, 110), { style: { stroke: '#334155', strokeWidth: 1.5 } })
  pic.text(point(330, 215), 'same circle, no clip', { style: { fontSize: 10 } })

  pic.mount(container, { width: 450, height: 235 })
}
