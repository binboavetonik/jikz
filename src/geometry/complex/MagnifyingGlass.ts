import { polar } from '../../core/Point'
import { path } from '../../path/Path'
import { radToDeg } from '../../utils/math'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'
import { seat, seatBox } from '../figures'

/** Options of the magnifying glass. */
export interface MagnifyingGlassOptions extends ShapeOptions {
  /** Which way the handle points, degrees clockwise from the right. Default 45. */
  handleAngle?: number
  /** Length of the handle, in radii of the lens. Default 0.7. */
  handleLength?: number
  /** Half the thickness of the handle, in radii of the lens. Default 0.15. */
  handleWidth?: number
}

/** The glass with a lens of radius 1 about the origin. */
function read({ handleAngle = 45, handleLength = 0.7, handleWidth = 0.15 }: MagnifyingGlassOptions) {
  const half = Math.min(0.9, Math.max(0.01, handleWidth))
  const open = radToDeg(Math.asin(half))
  const [from, to] = [polar(handleAngle + open, 1), polar(handleAngle - open, 1)]
  const end = polar(handleAngle, 1 + handleLength)
  const side = polar(handleAngle + 90, half)
  return {
    end,
    glass: path().moveTo(from).arcTo(to, { radius: 1, largeArc: true }).lineTo(end.sub(side)).lineTo(end.add(side)).close(),
    rim: path().moveTo(to).arcTo(from, { radius: 1 }),
  }
}

/** The lens goes round the corners of the text's box. */
export function fitMagnifyingGlass(content: Size, options: MagnifyingGlassOptions): Size {
  return seatBox(read(options).glass, options, Math.hypot(content.width, content.height) / 2)
}

/**
 * A lens with a handle, as large as fits inside the size asked for.
 * Text goes in the lens. Anchors: `'lens center'` and `'handle'`, the
 * end of the handle.
 */
export class MagnifyingGlass extends OutlineShape<MagnifyingGlassOptions> {
  readonly kind = 'magnifying glass' as const

  protected override box(asked: Partial<Size>): Size {
    return seatBox(read(this.options).glass, asked)
  }

  protected draw(width: number, height: number): Drawing {
    const { end, glass, rim } = read(this.options)
    const { scale, origin } = seat(glass, width, height)
    return {
      outline: glass.scale(scale).translate(origin.x, origin.y),
      lines: rim.scale(scale).translate(origin.x, origin.y),
      text: origin,
      anchors: { 'lens center': origin, handle: origin.add(end.scale(scale)) },
    }
  }
}

export function magnifyingGlass(options?: MagnifyingGlassOptions): MagnifyingGlass {
  return new MagnifyingGlass(options)
}
