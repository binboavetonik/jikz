import { picture, point } from '@ozan.e/jikz'
import { allShapes } from '@ozan.e/jikz/shapes'

// Every shape with its own name in it. None is given a size: each is as
// large as it has to be for the text to fit inside.

export default function render(container: HTMLElement) {
  const pic = picture({ shapes: allShapes })
  const cols = 5, cellW = 140, cellH = 124
  const names = Object.keys(allShapes) as (keyof typeof allShapes)[]

  names.forEach((shape, i) => {
    pic.node(shape, {
      at: point((i % cols) * cellW, Math.floor(i / cols) * cellH),
      shape,
      text: shape.replace(' ', '\n'),
      textStyle: { fontSize: 11, fill: '#0f172a' },
      style: { stroke: '#334155', fill: '#e0e7ff', strokeWidth: 1.5 },
    })
  })

  pic.mount(container, { fit: true, padding: 14 })
}
