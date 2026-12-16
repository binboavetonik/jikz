import { polar } from '../../core/Point'
import { OutlineShape, turned, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { drawStar, starPoints, starReach } from './Star'

/** Options of the starburst. */
export interface StarburstOptions extends BorderRotateOptions {
  /** Number of points. Default 10. */
  points?: number
  /** How many times as far out the points are as the notches between them. Default 1.5. */
  pointRatio?: number
  /** How uneven the points are, from 0 (all alike) to 1 (some a quarter as high). Default 0. */
  randomness?: number
  /** Which of the uneven bursts it is: the same seed draws the same one. Default 100. */
  seed?: number
}

const read = ({ points = 10, pointRatio = 1.5, randomness = 0 }: StarburstOptions) => ({
  points: Math.max(3, Math.round(points)),
  ratio: Math.max(1, pointRatio),
  dent: 0.75 * Math.min(1, Math.max(0, randomness)),
})

/** The ellipse round the text fits between the notches. */
export const fitStarburst = turned((content: Size, options: StarburstOptions): Size => {
  const { points, ratio, dent } = read(options)
  const lowest = 1 + (ratio - 1) * (1 - dent)
  const reach = Math.SQRT2 * ratio * (starReach(points, lowest) / lowest)
  return { width: content.width * reach, height: content.height * reach }
})

/** A star as wide and as high as you like, its points uneven if you like. Anchors as the star's. */
export class Starburst extends OutlineShape<StarburstOptions> {
  readonly type = 'starburst' as const

  protected draw(width: number, height: number): Drawing {
    const { points, ratio, dent } = read(this.options)
    let state = this.options.seed ?? 100
    const random = () => (state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    return drawStar(
      starPoints(points, (angle, outer) => {
        const out = outer ? 1 + (ratio - 1) * (1 - dent * random()) : 1
        return polar(angle, out / ratio).scale(width / 2, height / 2)
      })
    )
  }
}

export function starburst(options?: StarburstOptions): Starburst {
  return new Starburst(options)
}
