import {
  AnchoredPolygon,
  defineShape,
  picture,
  point,
  type Point,
  type ShapeOptions,
  type Size,
} from '@ozan.e/jikz'
import { allShapes } from '@ozan.e/jikz/shapes'

// A custom shape, the full TikZ-library workflow: declare the corners,
// and AnchoredPolygon derives anchors, bounds, hit-testing and SVG.
// defineShape turns it into a shape kind; handing that to a picture
// makes 'house' usable by name — including edges that stop at its border
// ('G' -- 'H' ends at the wall).

class House extends AnchoredPolygon {
  readonly kind = 'house'

  get vertices(): Point[] {
    const { x, y } = this.center
    const hw = this.width / 2, hh = this.height / 2
    return [
      point(x - hw, y + hh),  // bottom left
      point(x - hw, y),       // wall left
      point(x, y - hh),       // roof apex
      point(x + hw, y),       // wall right
      point(x + hw, y + hh),  // bottom right
    ]
  }

  /** TikZ-style named anchor: 'H.apex' hits the roof point. */
  protected override customAnchor(name: string): Point | null {
    return name === 'apex' ? this.vertices[2]! : null
  }
}

// The shape as a value. No registration, no module augmentation: the
// picture that receives it knows the name, and misspellings are
// compile errors because the name comes from the object below.
const house = defineShape('house', (o: ShapeOptions) => new House(o), {
  // Without a size, as large as it takes for the text to fit: half of it
  // stands under the roof, where there is half the width.
  fit: ({ width, height }: Size) => ({ width: 2 * width, height: 2 * height }),
})

export default function render(container: HTMLElement) {
  const pic = picture({ shapes: { ...allShapes, house } })
  const st = { stroke: '#b45309', fill: '#fef3c7', strokeWidth: 2 }

  pic.node('H', { shape: 'house', at: point(100, 110), text: 'home', style: st })
  pic.node('G', { shape: 'circle', at: point(280, 130), width: 50, height: 50, text: 'G', style: { stroke: '#334155', fill: '#f1f5f9', strokeWidth: 2 } })

  // edges resolve custom-shape boundaries AND the custom 'apex' anchor
  pic.edge('G', 'H', { arrowEnd: 'stealth', style: { stroke: '#64748b', strokeWidth: 1.4 } })
  pic.edge('G.north', 'H.apex', { arrowEnd: 'stealth', bend: -20, style: { stroke: '#dc2626', dash: 'dashed', strokeWidth: 1.4 } })
  pic.text(point(210, 55), "'H.apex' — the custom anchor", { style: { fontSize: 10, fill: '#dc2626' } })

  pic.mount(container, { fit: true, padding: 14 })
}
