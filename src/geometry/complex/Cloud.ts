import { origin, point, type Point } from '../../core/Point'
import { ellipsePath, Path } from '../../path/Path'
import { Track } from '../../path/Track'
import { degToRad } from '../../utils/math'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'
import { middle, numbered } from '../figures'

/** Options of the cloud. */
export interface CloudOptions extends ShapeOptions {
  /** Number of puffs round it. Default 10. */
  puffs?: number
  /** How far round each puff goes, degrees. Default 135. */
  puffArc?: number
}

/** Puffs of one size round an ellipse, where they start and end, and the middle of each from the top counter-clockwise. */
function puffed(a: number, b: number, { puffs = 10, puffArc = 135 }: CloudOptions): { outline: Path; tops: Point[] } {
  const n = Math.max(3, Math.round(puffs))
  const half = degToRad(Math.min(300, Math.max(10, puffArc)) / 2)
  const ring = Track.of(ellipsePath(origin, a, b)) // clockwise from the right
  const foot = (i: number) => ring.at((0.75 + (i - 0.5) / n) % 1)!
  const tops: Point[] = []
  const arcs = Array.from({ length: n }, (_, i) => {
    const [from, to] = [foot(i), i === n - 1 ? foot(0) : foot(i + 1)]
    const chord = from.distanceTo(to)
    const r = chord / (2 * Math.sin(half))
    const out = point(to.y - from.y, from.x - to.x).scale((r * (1 - Math.cos(half))) / chord)
    tops.push(middle(from, to).add(out))
    return { type: 'A' as const, points: [to], rx: r, ry: r, rotation: 0, largeArc: half > Math.PI / 2, sweep: true }
  })
  return {
    outline: new Path([{ type: 'M', points: [foot(0)] }, ...arcs, { type: 'Z', points: [] }]),
    tops: [tops[0]!, ...tops.slice(1).reverse()],
  }
}

/** The puffs go round the ellipse that goes round the text's box. */
export function fitCloud(content: Size, options: CloudOptions): Size {
  const [x0, y0, x1, y1] = puffed(content.width / Math.SQRT2, content.height / Math.SQRT2, options).outline.bounds
  return { width: x1 - x0, height: y1 - y0 }
}

/** A cloud that fills the box. */
export function drawCloud(width: number, height: number, options: CloudOptions): Drawing {
  let [a, b] = [width / 2.4, height / 2.4]
  let cloud = puffed(a, b, options)
  let [x0, y0, x1, y1] = cloud.outline.bounds
  // The puffs' size depends on both sides of the ellipse: close in on it.
  for (let i = 0; i < 60 && Math.abs(x1 - x0 - width) + Math.abs(y1 - y0 - height) > 1e-9 * (width + height); i++) {
    a = Math.max(width / 10, (a * width) / (x1 - x0))
    b = Math.max(height / 10, (b * height) / (y1 - y0))
    cloud = puffed(a, b, options)
    ;[x0, y0, x1, y1] = cloud.outline.bounds
  }
  // In a box too flat for round puffs they are squeezed.
  const [sx, sy] = [width / (x1 - x0), height / (y1 - y0)]
  const shift = point((-(x0 + x1) / 2) * sx, (-(y0 + y1) / 2) * sy)
  return {
    outline: cloud.outline.scale(sx, sy).translate(shift.x, shift.y),
    text: shift,
    anchors: numbered('puff', cloud.tops.map((p) => p.scale(sx, sy).add(shift))),
  }
}

/** A cloud. Anchors: `'puff 1'`, …, the top of each from the topmost counter-clockwise. */
export class Cloud extends OutlineShape<CloudOptions> {
  readonly kind = 'cloud' as const

  protected draw(width: number, height: number): Drawing {
    return drawCloud(width, height, this.options)
  }
}

export function cloud(options?: CloudOptions): Cloud {
  return new Cloud(options)
}
