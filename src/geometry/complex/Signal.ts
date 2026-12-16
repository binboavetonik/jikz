import { point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'
import { cot } from '../figures'

/** A side of a signal. */
export type SignalDirection = 'east' | 'west' | 'north' | 'south' | 'nowhere'

/** Options of the signal. */
export interface SignalOptions extends ShapeOptions {
  /** The side or sides that point outwards. Default `'east'`. */
  to?: SignalDirection | readonly SignalDirection[]
  /** The side or sides with a notch pointing inwards. Default `'nowhere'`. */
  from?: SignalDirection | readonly SignalDirection[]
  /** Angle of the points and notches, degrees. Default 90. */
  pointerAngle?: number
}

/**
 * Which ends point out (1), in (−1) or not at all (0), in the direction
 * the signal runs: up and down when a side it names is north or south.
 */
function read({ to = 'east', from = 'nowhere', pointerAngle = 90 }: SignalOptions) {
  const out = [to].flat()
  const into = [from].flat()
  const upright = [...out, ...into].some((d) => d === 'north' || d === 'south')
  const end = (side: SignalDirection) => (out.includes(side) ? 1 : into.includes(side) ? -1 : 0)
  return {
    upright,
    first: end(upright ? 'north' : 'west'),
    last: end(upright ? 'south' : 'east'),
    slope: cot(pointerAngle / 2) / 2,
  }
}

/** The points and notches add to the length of the text. */
export function fitSignal(content: Size, options: SignalOptions): Size {
  const { upright, first, last, slope } = read(options)
  const ends = (Math.abs(first) + Math.abs(last)) * slope
  if (upright) {
    const width = options.width || content.width
    return { width, height: content.height + ends * width }
  }
  const height = options.height || content.height
  return { width: content.width + ends * height, height }
}

/** A road sign: a rectangle whose ends may point outwards, or inwards. */
export class Signal extends OutlineShape<SignalOptions> {
  readonly type = 'signal' as const

  protected draw(width: number, height: number): Drawing {
    const { upright, first, last, slope } = read(this.options)
    // Worked out lying down, `x` along it.
    const [length, across] = upright ? [height, width] : [width, height]
    const [x, y] = [length / 2, across / 2]
    const ends = Math.abs(first) + Math.abs(last)
    const deep = Math.min(slope * across, ends ? length / ends : 0)
    const put = (along: number, over: number) => (upright ? point(over, along) : point(along, over))
    const corner = (end: number, side: number, over: number) => put(side * (x - (end > 0 ? deep : 0)), over)
    const middle = (end: number, side: number) => (end ? [put(side * (x - (end < 0 ? deep : 0)), 0)] : [])
    return {
      outline: polygonPath([
        corner(first, -1, -y),
        corner(last, 1, -y),
        ...middle(last, 1),
        corner(last, 1, y),
        corner(first, -1, y),
        ...middle(first, -1),
      ]),
      text: put(((Math.abs(first) - Math.abs(last)) * deep) / 2, 0),
    }
  }
}

export function signal(options?: SignalOptions): Signal {
  return new Signal(options)
}
