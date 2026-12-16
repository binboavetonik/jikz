import { polar, origin as ORIGIN } from '../../core/Point'
import { path, type Path } from '../../path/Path'
import { degToRad } from '../../utils/math'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'
import { seat, seatBox } from '../figures'

/** Options of the circular sector. */
export interface CircularSectorOptions extends ShapeOptions {
  /** Where its arc starts, degrees clockwise from the right. Default -60. */
  startAngle?: number
  /** Where its arc ends, clockwise from the start. Default 60. */
  endAngle?: number
}

/** The sector of a circle of radius 1 about the origin, and the directions it spans. */
function read({ startAngle = -60, endAngle = 60 }: CircularSectorOptions) {
  // A whole turn would leave the arc nowhere to go.
  const sweep = Math.min(359.99, ((((endAngle - startAngle) % 360) + 360) % 360) || 360)
  const [start, end] = [polar(startAngle, 1), polar(startAngle + sweep, 1)]
  const figure: Path = path().moveTo(ORIGIN).lineTo(start).arcTo(end, { radius: 1, largeArc: sweep > 180 }).close()
  // The widest circle inside: this far out from the corner, and as wide.
  const spread = Math.sin(degToRad(Math.min(sweep, 180) / 2))
  return { figure, start, end, mid: polar(startAngle + sweep / 2, 1), out: 1 / (1 + spread), inner: spread / (1 + spread) }
}

export function fitSector(content: Size, options: CircularSectorOptions): Size {
  const { figure, inner } = read(options)
  return seatBox(figure, options, Math.hypot(content.width, content.height) / 2 / inner)
}

/**
 * A slice of a pie, as large as fits inside the size asked for.
 * Anchors: `'sector center'` (its corner), `'arc start'`, `'arc end'`
 * and `'arc center'`.
 */
export class CircularSector extends OutlineShape<CircularSectorOptions> {
  readonly kind = 'circular sector' as const

  protected override box(asked: Partial<Size>): Size {
    return seatBox(read(this.options).figure, asked)
  }

  protected draw(width: number, height: number): Drawing {
    const { figure, start, end, mid, out } = read(this.options)
    const { scale: r, origin } = seat(figure, width, height)
    return {
      outline: figure.scale(r).translate(origin.x, origin.y),
      text: origin.add(mid.scale(out * r)),
      anchors: {
        'sector center': origin,
        'arc start': origin.add(start.scale(r)),
        'arc end': origin.add(end.scale(r)),
        'arc center': origin.add(mid.scale(r)),
      },
    }
  }
}

export function circularSector(options?: CircularSectorOptions): CircularSector {
  return new CircularSector(options)
}
