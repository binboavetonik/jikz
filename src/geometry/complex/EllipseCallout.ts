import { origin, point, type Point } from '../../core/Point'
import { ellipsePath, path } from '../../path/Path'
import { OutlineShape, type Drawing } from '../OutlineShape'
import { tipOf, type CalloutOptions } from './Callout'

/** Options of the ellipse callout. */
export type EllipseCalloutOptions = CalloutOptions

/** A round speech bubble. Anchor: `'pointer'`, its tip; the compass points are the bubble's. */
export class EllipseCallout extends OutlineShape<EllipseCalloutOptions> {
  readonly kind = 'ellipse callout' as const

  protected draw(width: number, height: number): Drawing {
    const [a, b] = [width / 2, height / 2]
    const reach = (dir: Point) => 1 / Math.hypot(dir.x / a, dir.y / b)
    const { tip, outside } = tipOf(this.options, this.center, reach)
    const on = (t: number) => point(a * Math.cos(t), b * Math.sin(t))
    const eighths = ['east', 'south east', 'south', 'south west', 'west', 'north west', 'north', 'north east']
    const anchors = {
      ...Object.fromEntries(eighths.map((name, i) => [name, on((i * Math.PI) / 4)])),
      pointer: tip,
    }
    if (!outside) return { outline: ellipsePath(origin, a, b), anchors }
    const at = Math.atan2(tip.y / b, tip.x / a)
    const pace = Math.hypot(a * Math.sin(at), b * Math.cos(at))
    const half = Math.min((this.options.pointerWidth ?? 15) / 2 / pace, Math.PI / 4)
    return {
      outline: path().moveTo(on(at + half)).arcTo(on(at - half), { xRadius: a, yRadius: b, largeArc: true }).lineTo(tip).close(),
      anchors,
    }
  }
}

export function ellipseCallout(options?: EllipseCalloutOptions): EllipseCallout {
  return new EllipseCallout(options)
}
