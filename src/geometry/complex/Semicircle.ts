import { point } from '../../core/Point'
import { path } from '../../path/Path'
import { OutlineShape, turned, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { seat, seatBox } from '../figures'

/** Options of the semicircle. */
export type SemicircleOptions = BorderRotateOptions

const HALF_DISC = path().moveTo(point(-1, 0)).arcTo(1, 1, 0, false, true, point(1, 0)).close()

/** Where the middle of the text is, in radii from the flat side. */
const TEXT_HEIGHT = 0.4

/** The corners of the text's box meet the arc. */
export const fitSemicircle = turned(({ width, height }: Size, options: SemicircleOptions): Size => {
  const a = 1 - TEXT_HEIGHT ** 2
  const b = TEXT_HEIGHT * height
  const radius = (b + Math.sqrt(b * b + a * (width ** 2 + height ** 2))) / (2 * a)
  return seatBox(HALF_DISC, options, Math.max(radius, height / (2 * TEXT_HEIGHT)))
})

/**
 * Half a disc, its flat side down: turn it with `borderRotate`. Always
 * twice as wide as high, it takes the largest size that fits inside the
 * one asked for. Anchors: `'apex'`, `'arc start'` (on the right),
 * `'arc end'` and `'chord center'`.
 */
export class Semicircle extends OutlineShape<SemicircleOptions> {
  readonly type = 'semicircle' as const

  protected override box(asked: Partial<Size>): Size {
    return seatBox(HALF_DISC, asked)
  }

  protected draw(width: number, height: number): Drawing {
    const { scale: r, origin } = seat(HALF_DISC, width, height)
    return {
      outline: HALF_DISC.scale(r).translate(origin.x, origin.y),
      text: origin.add(0, -TEXT_HEIGHT * r),
      anchors: {
        apex: origin.add(0, -r),
        'arc start': origin.add(r, 0),
        'arc end': origin.add(-r, 0),
        'chord center': origin,
      },
    }
  }
}

export function semicircle(options?: SemicircleOptions): Semicircle {
  return new Semicircle(options)
}
